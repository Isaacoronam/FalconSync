import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../../helpers/env.js';
import { HttpError } from '../../helpers/HttpError.js';
import User from '../../databases/models/User.js';

const TOKEN_ISSUER = 'falconsync-api';
const TOKEN_AUDIENCE = 'falconsync-web';
const TICKET_TTL_SECONDS = 60;
const MAX_TRACKED_TICKETS = 5000;

// Los tickets son de un solo uso. El mapa se limpia por expiración para que
// no crezca sin límite en una instancia de larga vida.
const consumedTickets = new Map();

function cleanupConsumedTickets() {
  const now = Date.now();

  for (const [ticketId, expiresAt] of consumedTickets) {
    if (expiresAt <= now) {
      consumedTickets.delete(ticketId);
    }
  }

  if (consumedTickets.size > MAX_TRACKED_TICKETS) {
    consumedTickets.clear();
  }
}

export function issueRealtimeTicket(user) {
  return jwt.sign(
    {
      type: 'realtime',
      scope: 'realtime',
      role: user.role,
      ver: user.tokenVersion,
    },
    config.auth.accessSecret,
    {
      subject: user.id,
      jwtid: randomUUID(),
      expiresIn: TICKET_TTL_SECONDS,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      algorithm: 'HS256',
    },
  );
}

export async function verifyRealtimeTicket(token) {
  if (typeof token !== 'string' || token.length < 20) {
    throw new HttpError(401, 'INVALID_REALTIME_TICKET', 'El ticket no es válido');
  }

  let payload;

  try {
    payload = jwt.verify(token, config.auth.accessSecret, {
      algorithms: ['HS256'],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
  } catch {
    throw new HttpError(
      401,
      'INVALID_REALTIME_TICKET',
      'El ticket no es válido o ha expirado',
    );
  }

  if (
    payload.type !== 'realtime' ||
    payload.scope !== 'realtime' ||
    typeof payload.sub !== 'string' ||
    typeof payload.jti !== 'string'
  ) {
    throw new HttpError(401, 'INVALID_REALTIME_TICKET', 'El ticket no es válido');
  }

  cleanupConsumedTickets();

  if (consumedTickets.has(payload.jti)) {
    throw new HttpError(401, 'INVALID_REALTIME_TICKET', 'El ticket ya se usó');
  }

  const user = await User.findOne({
    _id: payload.sub,
    isActive: true,
  }).select('_id role tokenVersion mustChangePassword');

  if (
    !user ||
    user.tokenVersion !== payload.ver ||
    user.mustChangePassword
  ) {
    throw new HttpError(
      401,
      'INVALID_REALTIME_TICKET',
      'La sesión no es válida o ha expirado',
    );
  }

  consumedTickets.set(payload.jti, Date.now() + TICKET_TTL_SECONDS * 1000);

  return {
    id: user.id,
    role: user.role,
  };
}
