import { config } from '../../helpers/env.js';
import User from '../../databases/models/User.js';
import {
  createSession,
  hashPassword,
  publicUser,
  revokeAllUserSessions,
  revokeRefreshSession,
  rotateRefreshSession,
  verifyDummyPassword,
  verifyPassword,
} from '../../microservices/authService.js';
import { HttpError } from '../../helpers/HttpError.js';
import { generateUniqueUsername } from '../../microservices/usernameService.js';
import {
  normalizeEmail,
  normalizePersonName,
  validateEmail,
  validatePassword,
  validatePersonName,
} from '../../helpers/validation.js';
import {
  acceptCurrentDocuments,
  consumeChallenge,
  createChallenge,
  getRequiredConsentProfile,
} from '../../microservices/legal/legalService.js';
import { sendMail } from '../../microservices/mailService.js';
import { renderVerificationEmail } from '../../microservices/email/verificationEmail.js';
import { deleteOwnAccount } from '../../microservices/accountDeletionService.js';
import { recordAudit } from '../../microservices/auditService.js';
import {
  clearLoginFailures,
  getLoginLock,
  registerLoginFailure,
} from '../../microservices/loginThrottleService.js';

function refreshCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: 'strict',
    path: '/api/auth',
    expires: expiresAt,
  };
}

function setRefreshCookie(response, refreshToken, expiresAt) {
  response.cookie(
    config.auth.cookieName,
    refreshToken,
    refreshCookieOptions(expiresAt),
  );
}

function clearRefreshCookie(response) {
  response.clearCookie(
    config.auth.cookieName,
    refreshCookieOptions(new Date(0)),
  );
}

function sessionContext(request) {
  return {
    userAgent: request.get('user-agent'),
    ip: request.ip,
  };
}

function authResponse(user, session) {
  return {
    data: {
      user: publicUser(user),
      accessToken: session.accessToken,
      tokenType: 'Bearer',
      expiresIn: session.accessExpiresIn,
    },
  };
}

function assertNoIssues(issues) {
  if (issues.length > 0) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Los datos enviados no son válidos',
      issues,
    );
  }
}

async function sendVerificationEmail(user, request) {
  const { token, expiresAt } = await createChallenge({
    user,
    purpose: 'email_verification',
    email: user.email,
    request,
    ttlMinutes: config.legal.emailVerificationTtlMinutes,
  });
  const link = `${config.app.publicWebUrl}/verificar-correo?token=${encodeURIComponent(
    token,
  )}`;
  const expiresHours = Math.round(
    config.legal.emailVerificationTtlMinutes / 60,
  );
  const template = renderVerificationEmail({
    name: user.name,
    link,
    expiresHours,
  });

  await sendMail({
    to: user.email,
    ...template,
  });

  await User.updateOne(
    { _id: user._id },
    { $set: { emailVerificationSentAt: new Date() } },
  );

  return { expiresAt };
}

async function createConsentTicket(user, request) {
  const [challenge, profile] = await Promise.all([
    createChallenge({
      user,
      purpose: 'consent',
      email: user.email,
      request,
      ttlMinutes: config.legal.consentTtlMinutes,
    }),
    getRequiredConsentProfile(),
  ]);

  return {
    token: challenge.token,
    expiresIn: Math.max(
      0,
      Math.round((challenge.expiresAt.getTime() - Date.now()) / 1000),
    ),
    documents: profile.documents,
  };
}

export async function register(request, response) {
  const body = request.body ?? {};
  const name = normalizePersonName(body.name);
  const surname = normalizePersonName(body.surname);
  const email = normalizeEmail(body.email);

  assertNoIssues([
    ...validatePersonName(name, { field: 'El nombre' }),
    ...validatePersonName(surname, { field: 'El apellido' }),
    ...validateEmail(email),
    ...validatePassword(body.password),
  ]);

  const existing = await User.exists({ email });

  if (existing) {
    throw new HttpError(
      409,
      'EMAIL_IN_USE',
      'Ya existe una cuenta con ese correo electrónico',
    );
  }

  const passwordHash = await hashPassword(body.password);
  const username = await generateUniqueUsername({ name, surname, email });
  const user = await User.create({
    name,
    surname,
    email,
    username,
    passwordHash,
    role: 'user',
    accountStatus: 'pending_email',
  });

  let emailSent = true;

  try {
    await sendVerificationEmail(user, request);
  } catch (error) {
    emailSent = false;
    console.error(
      '[FalconSync] La cuenta se creó, pero no se pudo enviar la verificación:',
      error.message,
    );
  }

  response.status(201).json({
    data: {
      user: publicUser(user),
      requiresEmailVerification: true,
      emailSent,
      verificationExpiresInSeconds:
        config.legal.emailVerificationTtlMinutes * 60,
    },
  });
}

export async function resendVerification(request, response) {
  const body = request.body ?? {};
  const email = normalizeEmail(body.email);

  assertNoIssues([...validateEmail(email)]);

  const user = await User.findOne({ email });

  if (user && user.accountStatus === 'pending_email' && user.isActive) {
    try {
      await sendVerificationEmail(user, request);
    } catch (error) {
      // La respuesta es genérica para no revelar si el correo existe.
      console.error(
        '[FalconSync] No se pudo reenviar la verificación:',
        error.message,
      );
    }
  }

  response.status(202).json({ data: { accepted: true } });
}

export async function verifyEmail(request, response) {
  const body = request.body ?? {};
  const token = typeof body.token === 'string' ? body.token.trim() : '';

  if (!token) {
    throw new HttpError(
      400,
      'INVALID_OR_EXPIRED_TOKEN',
      'El enlace no es válido o ha expirado. Solicita uno nuevo.',
    );
  }

  const challenge = await consumeChallenge({
    token,
    purpose: 'email_verification',
  });
  const user = await User.findById(challenge.user);

  if (!user || !user.isActive || user.email !== challenge.email) {
    throw new HttpError(
      400,
      'INVALID_OR_EXPIRED_TOKEN',
      'El enlace no es válido o ha expirado. Solicita uno nuevo.',
    );
  }

  if (user.accountStatus === 'active') {
    throw new HttpError(
      409,
      'EMAIL_ALREADY_VERIFIED',
      'Este correo ya fue verificado. Inicia sesión para continuar.',
    );
  }

  const emailVerifiedAt = user.emailVerifiedAt ?? new Date();

  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        emailVerifiedAt,
        accountStatus: 'pending_consent',
      },
    },
  );

  user.emailVerifiedAt = emailVerifiedAt;
  user.accountStatus = 'pending_consent';

  const consent = await createConsentTicket(user, request);

  response.json({
    data: {
      status: 'pending_consent',
      consentTicket: consent.token,
      expiresIn: consent.expiresIn,
      documents: consent.documents,
      user: publicUser(user),
    },
  });
}

export async function consent(request, response) {
  const body = request.body ?? {};
  const ticket =
    typeof body.ticket === 'string' ? body.ticket.trim() : '';

  if (!ticket) {
    throw new HttpError(
      400,
      'INVALID_OR_EXPIRED_TOKEN',
      'El consentimiento no es válido o ha expirado. Inicia sesión de nuevo.',
    );
  }

  const challenge = await consumeChallenge({
    token: ticket,
    purpose: 'consent',
  });
  const user = await User.findById(challenge.user);

  if (!user || !user.isActive || user.email !== challenge.email) {
    throw new HttpError(
      400,
      'INVALID_OR_EXPIRED_TOKEN',
      'El consentimiento no es válido o ha expirado. Inicia sesión de nuevo.',
    );
  }

  const method =
    user.accountStatus === 'pending_consent'
      ? 'registration'
      : 'login_reconsent';
  const result = await acceptCurrentDocuments({
    user,
    acceptedTerms: body.acceptedTerms === true,
    acceptedPrivacy: body.acceptedPrivacy === true,
    termsVersion:
      typeof body.termsVersion === 'string' ? body.termsVersion : '',
    privacyVersion:
      typeof body.privacyVersion === 'string' ? body.privacyVersion : '',
    request,
    method,
    challenge,
  });

  const lastLoginAt = new Date();
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt } });
  user.lastLoginAt = lastLoginAt;

  const session = await createSession(user, sessionContext(request));
  setRefreshCookie(response, session.refreshToken, session.refreshExpiresAt);

  const payload = authResponse(user, session);

  response.json({
    data: {
      ...payload.data,
      consent: {
        acceptedAt: user.legalConsentAt,
        documents: result.documents.map((document) => ({
          slug: document.slug,
          version: document.version,
          contentHash: document.contentHash,
        })),
      },
    },
  });
}

export async function login(request, response) {
  const body = request.body ?? {};
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  assertNoIssues([
    ...validateEmail(email),
    ...(password ? [] : ['La contraseña es obligatoria']),
  ]);

  if (password.length > 128) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Los datos enviados no son válidos',
      ['La contraseña no puede superar 128 caracteres'],
    );
  }

  const lock = await getLoginLock(email);

  if (lock.locked) {
    response.set('Retry-After', String(lock.retryAfterSeconds));
    throw new HttpError(
      429,
      'LOGIN_THROTTLED',
      'Demasiados intentos de acceso. Espera antes de volver a intentarlo.',
      undefined,
      { retryAfterSeconds: lock.retryAfterSeconds },
    );
  }

  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user) {
    await verifyDummyPassword(password);
    await registerLoginFailure(email);
    throw new HttpError(
      401,
      'INVALID_CREDENTIALS',
      'Correo o contraseña incorrectos',
    );
  }

  const validPassword = await verifyPassword(password, user.passwordHash);

  if (!validPassword) {
    await registerLoginFailure(email);
    throw new HttpError(
      401,
      'INVALID_CREDENTIALS',
      'Correo o contraseña incorrectos',
    );
  }

  await clearLoginFailures(email);

  if (!user.isActive) {
    throw new HttpError(
      403,
      'ACCOUNT_DISABLED',
      'La cuenta está desactivada. Contacta a un administrador',
    );
  }

  if (user.accountStatus === 'pending_email') {
    throw new HttpError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Verifica tu correo electrónico antes de iniciar sesión.',
      undefined,
      {
        email: user.email,
        canResend: true,
      },
    );
  }

  if (user.accountStatus === 'pending_consent') {
    const consent = await createConsentTicket(user, request);

    throw new HttpError(
      403,
      'CONSENT_REQUIRED',
      'Debes aceptar los Términos y la Política de Privacidad para continuar.',
      undefined,
      {
        email: user.email,
        consentTicket: consent.token,
        expiresIn: consent.expiresIn,
        documents: consent.documents,
      },
    );
  }

  const lastLoginAt = new Date();
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt } });
  user.lastLoginAt = lastLoginAt;

  const session = await createSession(user, sessionContext(request));
  setRefreshCookie(response, session.refreshToken, session.refreshExpiresAt);

  response.json(authResponse(user, session));
}

export async function refresh(request, response) {
  const refreshToken = request.cookies?.[config.auth.cookieName];

  if (!refreshToken) {
    throw new HttpError(
      401,
      'SESSION_REQUIRED',
      'No hay una sesión de renovación activa',
    );
  }

  try {
    const session = await rotateRefreshSession(
      refreshToken,
      sessionContext(request),
    );

    setRefreshCookie(
      response,
      session.refreshToken,
      session.refreshExpiresAt,
    );

    response.json(authResponse(session.user, session));
  } catch (error) {
    clearRefreshCookie(response);
    throw error;
  }
}

export async function logout(request, response) {
  const refreshToken = request.cookies?.[config.auth.cookieName];

  if (refreshToken) {
    await revokeRefreshSession(refreshToken);
  }

  clearRefreshCookie(response);
  response.status(204).end();
}

export async function me(request, response) {
  response.json({ data: { user: publicUser(request.user) } });
}

export async function changePassword(request, response) {
  const body = request.body ?? {};
  const currentPassword =
    typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword =
    typeof body.newPassword === 'string' ? body.newPassword : '';

  assertNoIssues([
    ...(currentPassword ? [] : ['La contraseña actual es obligatoria']),
    ...validatePassword(newPassword),
  ]);

  const user = await User.findById(request.user._id).select('+passwordHash');

  if (!user || !user.isActive) {
    throw new HttpError(
      401,
      'ACCOUNT_UNAVAILABLE',
      'La cuenta no existe o está desactivada',
    );
  }

  const validCurrentPassword = await verifyPassword(
    currentPassword,
    user.passwordHash,
  );

  if (!validCurrentPassword) {
    throw new HttpError(
      400,
      'INVALID_CURRENT_PASSWORD',
      'La contraseña actual no es correcta',
    );
  }

  if (await verifyPassword(newPassword, user.passwordHash)) {
    throw new HttpError(
      400,
      'PASSWORD_REUSED',
      'La nueva contraseña debe ser distinta a la actual',
    );
  }

  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion += 1;
  user.mustChangePassword = false;
  await user.save();

  await revokeAllUserSessions(user._id);
  const session = await createSession(user, sessionContext(request));
  setRefreshCookie(response, session.refreshToken, session.refreshExpiresAt);

  response.json(authResponse(user, session));
}

export async function deleteAccount(request, response) {
  const body = request.body ?? {};
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmation =
    typeof body.confirmation === 'string'
      ? body.confirmation.trim().toUpperCase()
      : '';

  assertNoIssues([
    ...(password ? [] : ['La contraseña actual es obligatoria']),
    ...(confirmation === 'ELIMINAR'
      ? []
      : ['Escribe ELIMINAR para confirmar la eliminación']),
  ]);

  const user = await User.findById(request.user._id).select(
    '+passwordHash +avatarFilename +avatarMimeType +avatarSize +avatarUpdatedAt',
  );

  if (!user || !user.isActive) {
    throw new HttpError(
      401,
      'ACCOUNT_UNAVAILABLE',
      'La cuenta no existe o está desactivada',
    );
  }

  const validPassword = await verifyPassword(password, user.passwordHash);

  if (!validPassword) {
    throw new HttpError(
      400,
      'INVALID_CURRENT_PASSWORD',
      'La contraseña actual no es correcta',
    );
  }

  const result = await deleteOwnAccount(user);

  await recordAudit({
    request,
    action: 'account.deleted',
    entityType: 'User',
    entityId: user._id,
    summary: 'El titular eliminó su cuenta',
    metadata: {
      removedCheckIns: result.removedCheckIns,
      removedConversations: result.removedConversations,
      consentEvidenceRetained: true,
    },
  });

  clearRefreshCookie(response);
  response.json({
    data: { deleted: true, deletedAt: result.deletedAt },
  });
}
