import ConsentAnchor from '../../databases/models/ConsentAnchor.js';
import { HttpError } from '../../helpers/HttpError.js';
import { recordAudit } from '../../microservices/auditService.js';
import {
  createAnchor,
  exportConsentRecords,
  getConsentCertificate,
  listConsentRecords,
  verifyAnchor,
} from '../../microservices/legal/legalService.js';

function parseOptionalDate(value, field) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Los datos enviados no son válidos',
      [`${field} debe ser una fecha válida`],
    );
  }

  return date;
}

export async function listAdminConsentRecords(request, response) {
  const query = request.query ?? {};
  const result = await listConsentRecords({
    email: query.email,
    from: parseOptionalDate(query.from, 'from'),
    to: parseOptionalDate(query.to, 'to'),
    documentSlug: query.documentSlug,
    page: query.page,
    pageSize: query.pageSize,
  });

  response.json({ data: result });
}

export async function getAdminConsentCertificate(request, response) {
  const certificate = await getConsentCertificate(request.params.id);

  await recordAudit({
    request,
    action: 'legal.consent.certificate.read',
    entityType: 'ConsentRecord',
    entityId: certificate.record.id,
    summary: `Constancia de consentimiento consultada para ${certificate.record.subjectEmail}`,
    metadata: {
      documentSlug: certificate.record.documentSlug,
      documentVersion: certificate.record.documentVersion,
    },
  });

  response.json({ data: { certificate } });
}

export async function createAdminConsentAnchor(request, response) {
  const dayKey =
    typeof request.body?.dayKey === 'string' ? request.body.dayKey.trim() : '';
  const anchor = await createAnchor(dayKey);

  await recordAudit({
    request,
    action: 'legal.anchor.created',
    entityType: 'ConsentAnchor',
    entityId: anchor.id,
    summary: `Ancla diaria de consentimientos creada para ${anchor.dayKey}`,
    metadata: {
      recordCount: anchor.recordCount,
      merkleRoot: anchor.merkleRoot,
    },
  });

  response.status(201).json({ data: { anchor } });
}

export async function listAdminConsentAnchors(_request, response) {
  const anchors = await ConsentAnchor.find()
    .sort({ dayKey: -1 })
    .limit(100)
    .lean();

  response.json({
    data: {
      anchors: anchors.map((anchor) => ({
        ...anchor,
        id: anchor._id.toString(),
        _id: undefined,
      })),
    },
  });
}

export async function verifyAdminConsentAnchor(request, response) {
  const verification = await verifyAnchor(request.params.id);

  response.json({ data: { verification } });
}

export async function exportAdminConsentRecords(request, response) {
  const query = request.query ?? {};
  const from = parseOptionalDate(query.from, 'from');
  const to = parseOptionalDate(query.to, 'to');
  const payload = await exportConsentRecords({ from, to });
  const filename = `falconsync-consentimientos-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;

  await recordAudit({
    request,
    action: 'legal.consent.exported',
    entityType: 'ConsentRecord',
    entityId: request.user._id,
    summary: `Exportación de ${payload.records.length} registros de consentimiento`,
    metadata: {
      from: from?.toISOString() ?? null,
      to: to?.toISOString() ?? null,
      recordCount: payload.records.length,
    },
  });

  response.set('Content-Type', 'application/json; charset=utf-8');
  response.set('Content-Disposition', `attachment; filename="${filename}"`);
  response.send(JSON.stringify(payload, null, 2));
}
