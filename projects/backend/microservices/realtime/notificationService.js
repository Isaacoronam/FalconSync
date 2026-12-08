import mongoose from 'mongoose';
import { config } from '../../helpers/env.js';
import HeritageAsset from '../../databases/models/HeritageAsset.js';
import Location from '../../databases/models/Location.js';
import Notification from '../../databases/models/Notification.js';
import User from '../../databases/models/User.js';
import { sendMail } from '../mailService.js';
import { emitNotificationToUser } from './socketServer.js';

export const REPORT_CATEGORY_LABELS = Object.freeze({
  structural: 'Estructural',
  moisture: 'Humedad',
  cracks: 'Grietas',
  material_loss: 'Pérdida de material',
  vandalism: 'Vandalismo',
  vegetation: 'Vegetación',
  fire: 'Fuego',
  collapse_risk: 'Riesgo de colapso',
  other: 'Otro',
});

export const REPORT_STATE_LABELS = Object.freeze({
  received: 'Recibido',
  triaged: 'En triaje',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  converted: 'Convertido en inspección',
  closed: 'Cerrado',
});

const NEW_REPORT_ROLES = Object.freeze(['inspector', 'admin']);

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function reportTargetName(report) {
  if (report.heritageAssetId) {
    const asset = await HeritageAsset.findById(report.heritageAssetId).select(
      'name',
    );
    if (asset?.name) {
      return asset.name;
    }
  }

  if (report.locationId) {
    const location = await Location.findById(report.locationId).select('title');
    if (location?.title) {
      return location.title;
    }
  }

  return 'Activo patrimonial';
}

async function createNotification(userId, payload) {
  const eventId = `${payload.eventId}:${userId}`;

  try {
    const notification = await Notification.create({
      userId,
      eventId,
      type: payload.type,
      title: payload.title,
      body: payload.body,
      link: payload.link,
      metadata: payload.metadata ?? {},
    });
    const dto = notification.toJSON();
    emitNotificationToUser(String(userId), dto);
    return dto;
  } catch (error) {
    if (error?.code === 11000) {
      return null;
    }
    throw error;
  }
}

function reportEmail({ user, report, targetName, reportUrl }) {  const category =
    REPORT_CATEGORY_LABELS[report.category] ?? report.category ?? 'Sin categoría';
  const state = REPORT_STATE_LABELS[report.state] ?? report.state;
  const subject = 'Nuevo reporte de conservación en FalconSync';
  const text = [
    `Hola ${user.name ?? 'equipo'}:`,
    '',
    'Se registró un nuevo reporte de conservación.',
    `Lugar o activo: ${targetName}`,
    `Categoría: ${category}`,
    `Estado: ${state}`,
    '',
    `Revísalo en: ${reportUrl}`,
    '',
    'FalconSync · Santa Ana de Coro',
  ].join('\n');
  const html = `
    <p>Hola ${escapeHtml(user.name ?? 'equipo')}:</p>
    <p>Se registró un nuevo reporte de conservación.</p>
    <ul>
      <li><strong>Lugar o activo:</strong> ${escapeHtml(targetName)}</li>
      <li><strong>Categoría:</strong> ${escapeHtml(category)}</li>
      <li><strong>Estado:</strong> ${escapeHtml(state)}</li>
    </ul>
    <p><a href="${escapeHtml(reportUrl)}">Abrir el reporte en FalconSync</a></p>
    <p>FalconSync · Santa Ana de Coro</p>
  `;

  return { subject, text, html };
}

async function sendReportEmails(jobs) {
  await Promise.all(
    jobs.map(async ({ user, subject, text, html, type }) => {
      try {
        await sendMail({
          to: user.email,
          subject,
          text,
          html,
          type: type ?? 'report-notification',
        });
      } catch (error) {
        console.error(
          `[FalconSync] No se pudo enviar el aviso de reporte a ${user.email}:`,
          error.message,
        );
      }
    }),
  );
}

/**
 * Notifica por Socket.IO, persiste la notificación y envía correo a los roles
 * implicados. El correo es best-effort: un fallo de SMTP nunca revierte el
 * reporte ni la notificación in-app.
 */
export async function notifyNewReport(report, reporterId) {
  const recipients = await User.find({
    role: { $in: NEW_REPORT_ROLES },
    isActive: true,
    _id: { $ne: reporterId },
  })
    .select('_id name email role')
    .lean();

  if (recipients.length === 0) {
    return [];
  }

  const targetName = await reportTargetName(report);
  const category =
    REPORT_CATEGORY_LABELS[report.category] ?? report.category ?? 'Sin categoría';
  const link = `/reportes/${report.id ?? report._id}`;
  const reportUrl = `${config.app.publicWebUrl}${link}`;
  const notifications = [];
  const emailJobs = [];

  for (const user of recipients) {
    const notification = await createNotification(user._id, {
      eventId: `report.created:${report.id ?? report._id}`,
      type: 'report.created',
      title: 'Nuevo reporte de conservación',
      body: `${targetName} · ${category}`,
      link,
      metadata: {
        reportId: String(report.id ?? report._id),
        category: report.category,
      },
    });

    if (notification) {
      notifications.push(notification);
    }

    emailJobs.push({
      user,
      ...reportEmail({ user, report, targetName, reportUrl }),
    });
  }

  if (config.nodeEnv === 'test') {
    await sendReportEmails(emailJobs);
  } else {
    void sendReportEmails(emailJobs);
  }

  return notifications;
}

export function notifyNewReportSafely(report, reporterId) {
  return notifyNewReport(report, reporterId).catch((error) => {
    console.error(
      '[FalconSync] No se pudieron crear las notificaciones del reporte:',
      error.message,
    );
    return [];
  });
}

export async function notifyReportStateChanged(report, actorId) {
  const reporterId = report.reporterId;

  if (!reporterId || String(reporterId) === String(actorId)) {
    return null;
  }

  const state = REPORT_STATE_LABELS[report.state] ?? report.state;
  const notification = await createNotification(reporterId, {
    eventId: `report.state:${report.id}:${report.state}:${report.version}`,
    type: 'report.state_changed',
    title: 'Tu reporte cambió de estado',
    body: `Estado actual: ${state}`,
    link: `/reportes/${report.id}`,
    metadata: { reportId: report.id, state: report.state },
  });

  return notification;
}

export function notifyReportStateChangedSafely(report, actorId) {
  void notifyReportStateChanged(report, actorId).catch((error) => {
    console.error(
      '[FalconSync] No se pudo notificar el cambio de estado:',
      error.message,
    );
  });
}

const CONTENT_STATUS_LABELS = Object.freeze({
  approved: 'Aprobada',
  rejected: 'Rechazada',
});

async function contentTargetName(proposal) {
  if (proposal.location?.title) {
    return proposal.location.title;
  }

  if (proposal.locationId) {
    const location = await Location.findById(proposal.locationId)
      .select('title')
      .lean();

    if (location?.title) {
      return location.title;
    }
  }

  return 'Ficha de punto de interés';
}

function contentAuthorName(proposal) {
  if (proposal.author?.name) {
    return `${proposal.author.name} ${proposal.author.surname ?? ''}`.trim();
  }

  return 'Un historiador';
}

/**
 * Avisa a los historiadores con capacidad de revisión que existe una nueva
 * propuesta editorial. Persiste la notificación y envía correo best-effort.
 */
export async function notifyContentSubmitted(proposal, actorId) {
  const recipients = await User.find({
    role: 'historian',
    isActive: true,
    _id: { $ne: actorId },
  })
    .select('_id name email')
    .lean();

  if (recipients.length === 0) {
    return [];
  }

  const targetName = await contentTargetName(proposal);
  const authorName = contentAuthorName(proposal);
  const link = `/contenido/${proposal.id}`;
  const proposalUrl = `${config.app.publicWebUrl}${link}`;
  const notifications = [];
  const emailJobs = [];

  for (const user of recipients) {
    const notification = await createNotification(user._id, {
      eventId: `content.submitted:${proposal.id}`,
      type: 'content.submitted',
      title: 'Nueva propuesta editorial',
      body: `${targetName} · ${authorName}`,
      link,
      metadata: {
        proposalId: String(proposal.id),
        locationId: proposal.locationId,
      },
    });

    if (notification) {
      notifications.push(notification);
    }

    emailJobs.push({
      user,
      type: 'content-notification',
      subject: 'Nueva propuesta editorial en FalconSync',
      text: [
        `Hola ${user.name ?? 'equipo'}:`,
        '',
        'Hay una nueva propuesta editorial pendiente de revisión.',
        `Ficha: ${targetName}`,
        `Autor: ${authorName}`,
        proposal.changeSummary
          ? `Resumen del cambio: ${proposal.changeSummary}`
          : '',
        '',
        `Revísala en: ${proposalUrl}`,
        '',
        'FalconSync · Santa Ana de Coro',
      ]
        .filter((line) => line !== '')
        .join('\n'),
      html: `
        <p>Hola ${escapeHtml(user.name ?? 'equipo')}:</p>
        <p>Hay una nueva propuesta editorial pendiente de revisión.</p>
        <ul>
          <li><strong>Ficha:</strong> ${escapeHtml(targetName)}</li>
          <li><strong>Autor:</strong> ${escapeHtml(authorName)}</li>
          ${
            proposal.changeSummary
              ? `<li><strong>Resumen:</strong> ${escapeHtml(proposal.changeSummary)}</li>`
              : ''
          }
        </ul>
        <p><a href="${escapeHtml(proposalUrl)}">Revisar la propuesta en FalconSync</a></p>
        <p>FalconSync · Santa Ana de Coro</p>
      `,
    });
  }

  if (config.nodeEnv === 'test') {
    await sendReportEmails(emailJobs);
  } else {
    void sendReportEmails(emailJobs);
  }

  return notifications;
}

export function notifyContentSubmittedSafely(proposal, actorId) {
  return notifyContentSubmitted(proposal, actorId).catch((error) => {
    console.error(
      '[FalconSync] No se pudo notificar la propuesta editorial:',
      error.message,
    );
    return [];
  });
}

/**
 * Avisa al autor de una propuesta editorial que fue aprobada o rechazada.
 */
export async function notifyContentReviewed(proposal, actorId) {
  const authorId = proposal.authorId;

  if (!authorId || String(authorId) === String(actorId)) {
    return null;
  }

  const author = await User.findById(authorId).select('_id name email').lean();

  if (!author) {
    return null;
  }

  const targetName = await contentTargetName(proposal);
  const statusLabel = CONTENT_STATUS_LABELS[proposal.status] ?? proposal.status;
  const link = `/contenido/${proposal.id}`;
  const proposalUrl = `${config.app.publicWebUrl}${link}`;
  const notification = await createNotification(author._id, {
    eventId: `content.reviewed:${proposal.id}:${proposal.status}:${proposal.version}`,
    type: 'content.reviewed',
    title: `Tu propuesta editorial fue ${statusLabel.toLowerCase()}`,
    body: proposal.reviewComment
      ? `${targetName} · ${proposal.reviewComment}`
      : targetName,
    link,
    metadata: {
      proposalId: String(proposal.id),
      locationId: proposal.locationId,
      status: proposal.status,
    },
  });

  const email = {
    user: author,
    type: 'content-notification',
    subject: `Propuesta editorial ${statusLabel.toLowerCase()} en FalconSync`,
    text: [
      `Hola ${author.name ?? 'equipo'}:`,
      '',
      `Tu propuesta editorial para «${targetName}» fue ${statusLabel.toLowerCase()}.`,
      proposal.reviewComment
        ? `Comentario de revisión: ${proposal.reviewComment}`
        : '',
      '',
      `Consulta el detalle en: ${proposalUrl}`,
      '',
      'FalconSync · Santa Ana de Coro',
    ]
      .filter((line) => line !== '')
      .join('\n'),
    html: `
      <p>Hola ${escapeHtml(author.name ?? 'equipo')}:</p>
      <p>Tu propuesta editorial para <strong>${escapeHtml(targetName)}</strong> fue ${escapeHtml(
        statusLabel.toLowerCase(),
      )}.</p>
      ${
        proposal.reviewComment
          ? `<p><strong>Comentario de revisión:</strong> ${escapeHtml(proposal.reviewComment)}</p>`
          : ''
      }
      <p><a href="${escapeHtml(proposalUrl)}">Consultar el detalle en FalconSync</a></p>
      <p>FalconSync · Santa Ana de Coro</p>
    `,
  };

  if (config.nodeEnv === 'test') {
    await sendReportEmails([email]);
  } else {
    void sendReportEmails([email]);
  }

  return notification;
}

export function notifyContentReviewedSafely(proposal, actorId) {
  void notifyContentReviewed(proposal, actorId).catch((error) => {
    console.error(
      '[FalconSync] No se pudo notificar la revisión editorial:',
      error.message,
    );
  });
}

const HISTORICAL_REPORT_CATEGORY_LABELS = Object.freeze({
  missing_source: 'Fuente faltante',
  date: 'Fecha',
  attribution: 'Atribución',
  rights: 'Derechos',
  classification: 'Clasificación',
  other: 'Otra',
});

const HISTORICAL_REPORT_STATUS_LABELS = Object.freeze({
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  resolved: 'Resuelto',
});

async function historicalReportTargetName(report) {
  if (report.location?.title) {
    return report.location.title;
  }

  if (report.locationId) {
    const location = await Location.findById(report.locationId)
      .select('title')
      .lean();

    if (location?.title) {
      return location.title;
    }
  }

  return 'Ficha de punto de interés';
}

async function historicalReportAuthorName(report) {
  if (report.author?.name) {
    return `${report.author.name} ${report.author.surname ?? ''}`.trim();
  }

  if (report.authorId) {
    const author = await User.findById(report.authorId)
      .select('name surname')
      .lean();

    if (author?.name) {
      return `${author.name} ${author.surname ?? ''}`.trim();
    }
  }

  return 'Un historiador';
}

/**
 * Avisa a los demás historiadores de un reporte histórico-documental nuevo o
 * reabierto. Persiste la notificación y envía correo best-effort.
 */
export async function notifyHistoricalReportCreated(report, actorId) {
  const recipients = await User.find({
    role: 'historian',
    isActive: true,
    _id: { $ne: actorId },
  })
    .select('_id name email')
    .lean();

  if (recipients.length === 0) {
    return [];
  }

  const reportId = String(report.id ?? report._id);
  const targetName = await historicalReportTargetName(report);
  const authorName = await historicalReportAuthorName(report);
  const category =
    HISTORICAL_REPORT_CATEGORY_LABELS[report.category] ??
    report.category ??
    'Sin categoría';
  const link = `/contenido/reportes/${reportId}`;
  const reportUrl = `${config.app.publicWebUrl}${link}`;
  const reopened = Number(report.version) > 0;
  const notifications = [];
  const emailJobs = [];

  for (const user of recipients) {
    const notification = await createNotification(user._id, {
      eventId: `historical_report.created:${reportId}:${report.version}`,
      type: 'historical_report.created',
      title: reopened
        ? 'Reporte documental actualizado'
        : 'Nuevo reporte documental',
      body: `${targetName} · ${category}`,
      link,
      metadata: {
        reportId,
        locationId: report.locationId,
        category: report.category,
      },
    });

    if (notification) {
      notifications.push(notification);
    }

    emailJobs.push({
      user,
      type: 'historical-report-notification',
      subject: reopened
        ? 'Reporte documental actualizado en FalconSync'
        : 'Nuevo reporte documental en FalconSync',
      text: [
        `Hola ${user.name ?? 'equipo'}:`,
        '',
        reopened
          ? 'Se actualizó un reporte histórico-documental.'
          : 'Se registró un nuevo reporte histórico-documental.',
        `Ficha: ${targetName}`,
        `Categoría: ${category}`,
        `Autor: ${authorName}`,
        '',
        `Revísalo en: ${reportUrl}`,
        '',
        'FalconSync · Santa Ana de Coro',
      ]
        .filter((line) => line !== '')
        .join('\n'),
      html: `
        <p>Hola ${escapeHtml(user.name ?? 'equipo')}:</p>
        <p>${
          reopened
            ? 'Se actualizó un reporte histórico-documental.'
            : 'Se registró un nuevo reporte histórico-documental.'
        }</p>
        <ul>
          <li><strong>Ficha:</strong> ${escapeHtml(targetName)}</li>
          <li><strong>Categoría:</strong> ${escapeHtml(category)}</li>
          <li><strong>Autor:</strong> ${escapeHtml(authorName)}</li>
        </ul>
        <p><a href="${escapeHtml(reportUrl)}">Revisar el reporte en FalconSync</a></p>
        <p>FalconSync · Santa Ana de Coro</p>
      `,
    });
  }

  if (config.nodeEnv === 'test') {
    await sendReportEmails(emailJobs);
  } else {
    void sendReportEmails(emailJobs);
  }

  return notifications;
}

export function notifyHistoricalReportCreatedSafely(report, actorId) {
  return notifyHistoricalReportCreated(report, actorId).catch((error) => {
    console.error(
      '[FalconSync] No se pudo notificar el reporte histórico-documental:',
      error.message,
    );
    return [];
  });
}

/**
 * Avisa al autor de un reporte histórico-documental que fue aceptado o
 * rechazado por otro historiador.
 */
export async function notifyHistoricalReportReviewed(report, actorId) {
  const authorId = report.authorId;

  if (!authorId || String(authorId) === String(actorId)) {
    return null;
  }

  const author = await User.findById(authorId).select('_id name email').lean();

  if (!author) {
    return null;
  }

  const reportId = String(report.id ?? report._id);
  const targetName = await historicalReportTargetName(report);
  const statusLabel =
    HISTORICAL_REPORT_STATUS_LABELS[report.status] ?? report.status;
  const link = `/contenido/reportes/${reportId}`;
  const reportUrl = `${config.app.publicWebUrl}${link}`;
  const notification = await createNotification(author._id, {
    eventId: `historical_report.reviewed:${reportId}:${report.status}:${report.version}`,
    type: 'historical_report.reviewed',
    title: `Tu reporte documental fue ${statusLabel.toLowerCase()}`,
    body: report.reviewComment
      ? `${targetName} · ${report.reviewComment}`
      : targetName,
    link,
    metadata: {
      reportId,
      locationId: report.locationId,
      status: report.status,
    },
  });

  const email = {
    user: author,
    type: 'historical-report-notification',
    subject: `Reporte documental ${statusLabel.toLowerCase()} en FalconSync`,
    text: [
      `Hola ${author.name ?? 'equipo'}:`,
      '',
      `Tu reporte histórico-documental sobre «${targetName}» fue ${statusLabel.toLowerCase()}.`,
      report.reviewComment
        ? `Comentario de revisión: ${report.reviewComment}`
        : '',
      '',
      `Consulta el detalle en: ${reportUrl}`,
      '',
      'FalconSync · Santa Ana de Coro',
    ]
      .filter((line) => line !== '')
      .join('\n'),
    html: `
      <p>Hola ${escapeHtml(author.name ?? 'equipo')}:</p>
      <p>Tu reporte histórico-documental sobre <strong>${escapeHtml(targetName)}</strong> fue ${escapeHtml(
        statusLabel.toLowerCase(),
      )}.</p>
      ${
        report.reviewComment
          ? `<p><strong>Comentario de revisión:</strong> ${escapeHtml(report.reviewComment)}</p>`
          : ''
      }
      <p><a href="${escapeHtml(reportUrl)}">Consultar el detalle en FalconSync</a></p>
      <p>FalconSync · Santa Ana de Coro</p>
    `,
  };

  if (config.nodeEnv === 'test') {
    await sendReportEmails([email]);
  } else {
    void sendReportEmails([email]);
  }

  return notification;
}

export function notifyHistoricalReportReviewedSafely(report, actorId) {
  void notifyHistoricalReportReviewed(report, actorId).catch((error) => {
    console.error(
      '[FalconSync] No se pudo notificar la revisión del reporte histórico-documental:',
      error.message,
    );
  });
}

/**
 * Avisa al autor que la propuesta editorial vinculada resolvió su reporte.
 */
export async function notifyHistoricalReportResolved(report, actorId) {
  const authorId = report.authorId;

  if (!authorId || String(authorId) === String(actorId)) {
    return null;
  }

  const author = await User.findById(authorId).select('_id name email').lean();

  if (!author) {
    return null;
  }

  const reportId = String(report.id ?? report._id);
  const targetName = await historicalReportTargetName(report);
  const link = `/contenido/reportes/${reportId}`;
  const reportUrl = `${config.app.publicWebUrl}${link}`;
  const notification = await createNotification(author._id, {
    eventId: `historical_report.resolved:${reportId}:${report.version}`,
    type: 'historical_report.resolved',
    title: 'Tu reporte documental fue resuelto',
    body: `${targetName} · La ficha fue actualizada`,
    link,
    metadata: {
      reportId,
      locationId: report.locationId,
      status: report.status,
    },
  });

  const email = {
    user: author,
    type: 'historical-report-notification',
    subject: 'Reporte documental resuelto en FalconSync',
    text: [
      `Hola ${author.name ?? 'equipo'}:`,
      '',
      `Tu reporte histórico-documental sobre «${targetName}» fue resuelto.`,
      'La propuesta editorial vinculada fue aprobada y la ficha quedó actualizada.',
      '',
      `Consulta el detalle en: ${reportUrl}`,
      '',
      'FalconSync · Santa Ana de Coro',
    ]
      .filter((line) => line !== '')
      .join('\n'),
    html: `
      <p>Hola ${escapeHtml(author.name ?? 'equipo')}:</p>
      <p>Tu reporte histórico-documental sobre <strong>${escapeHtml(targetName)}</strong> fue resuelto.</p>
      <p>La propuesta editorial vinculada fue aprobada y la ficha quedó actualizada.</p>
      <p><a href="${escapeHtml(reportUrl)}">Consultar el detalle en FalconSync</a></p>
      <p>FalconSync · Santa Ana de Coro</p>
    `,
  };

  if (config.nodeEnv === 'test') {
    await sendReportEmails([email]);
  } else {
    void sendReportEmails([email]);
  }

  return notification;
}

export function notifyHistoricalReportResolvedSafely(report, actorId) {
  void notifyHistoricalReportResolved(report, actorId).catch((error) => {
    console.error(
      '[FalconSync] No se pudo notificar la resolución del reporte histórico-documental:',
      error.message,
    );
  });
}

export async function listNotifications(userId, { cursor, limit = 20 } = {}) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 50));
  const filter = { userId };

  if (cursor && mongoose.isValidObjectId(cursor)) {
    filter._id = { $lt: cursor };
  }

  const [items, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ _id: -1 })
      .limit(safeLimit + 1),
    Notification.countDocuments({ userId, readAt: null }),
  ]);

  const hasMore = items.length > safeLimit;
  const page = items.slice(0, safeLimit);

  return {
    data: page.map((item) => item.toJSON()),
    meta: {
      limit: safeLimit,
      hasMore,
      nextCursor: hasMore ? page.at(-1).id : null,
      unreadCount,
    },
  };
}

export async function unreadNotificationCount(userId) {
  return Notification.countDocuments({ userId, readAt: null });
}

export async function markNotificationRead(userId, notificationId) {
  if (!mongoose.isValidObjectId(notificationId)) {
    return false;
  }

  const result = await Notification.updateOne(
    { _id: notificationId, userId, readAt: null },
    { $set: { readAt: new Date() } },
  );

  return result.modifiedCount > 0;
}

export async function markAllNotificationsRead(userId) {
  const result = await Notification.updateMany(
    { userId, readAt: null },
    { $set: { readAt: new Date() } },
  );

  return result.modifiedCount;
}
