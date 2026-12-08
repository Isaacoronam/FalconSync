import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config } from '../helpers/env.js';

export const CHECK_IN_TOKEN_BYTES = 32;

const CHECK_IN_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;
const STABLE_TOKEN_CONTEXT = 'falconsync:checkin:v1';

let derivedSecretWarningShown = false;

/**
 * Genera un token opaco de 32 bytes en base64url.
 * Se conserva para los QR emitidos antes del esquema estable y para las
 * pruebas de compatibilidad. El valor en claro solo se devuelve al emitirlo.
 */
export function createCheckInToken() {
  return randomBytes(CHECK_IN_TOKEN_BYTES).toString('base64url');
}

export function hashCheckInToken(token) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Devuelve el secreto dedicado al QR estable. Si no está configurado, deriva
 * una clave del secreto de acceso con separación de dominio. La advertencia
 * se emite una sola vez para no llenar los logs en cada petición.
 */
function stableCheckInSecret() {
  if (config.checkIn.qrSecret) {
    return config.checkIn.qrSecret;
  }

  if (!derivedSecretWarningShown && config.nodeEnv !== 'test') {
    derivedSecretWarningShown = true;
    console.warn(
      '[FalconSync] CHECKIN_QR_SECRET no está definido; se deriva una clave de JWT_ACCESS_SECRET. Define un secreto propio en producción.',
    );
  }

  return createHmac('sha256', config.auth.accessSecret)
    .update('falconsync:checkin-qr:v1')
    .digest('hex');
}

/**
 * Calcula el QR estable de un lugar. El mismo placeId y la misma versión
 * producen siempre el mismo token, de modo que reimprimir no invalida el QR
 * que ya está colocado. La invalidación explícita incrementa la versión.
 */
export function createStableCheckInToken({ locationId, version }) {
  const normalizedLocationId = String(locationId ?? '');
  const normalizedVersion = Number(version);

  if (!normalizedLocationId) {
    throw new Error('locationId es obligatorio para generar el QR estable');
  }

  if (!Number.isInteger(normalizedVersion) || normalizedVersion < 1) {
    throw new Error('La versión del QR debe ser un entero mayor o igual a 1');
  }

  return createHmac('sha256', stableCheckInSecret())
    .update(`${STABLE_TOKEN_CONTEXT}:${normalizedLocationId}:${normalizedVersion}`)
    .digest('base64url');
}

export function verifyStableCheckInToken(
  token,
  { locationId, version } = {},
) {
  const normalizedVersion = Number(version);

  if (
    typeof token !== 'string' ||
    !CHECK_IN_TOKEN_PATTERN.test(token) ||
    !Number.isInteger(normalizedVersion) ||
    normalizedVersion < 1
  ) {
    return false;
  }

  let expected;

  try {
    expected = createStableCheckInToken({ locationId, version: normalizedVersion });
  } catch {
    return false;
  }

  const actual = Buffer.from(hashCheckInToken(token), 'hex');
  const expectedHash = Buffer.from(hashCheckInToken(expected), 'hex');

  return (
    actual.length === expectedHash.length &&
    timingSafeEqual(actual, expectedHash)
  );
}

/**
 * Compara en tiempo constante el hash SHA-256 del token recibido con el hash
 * almacenado. El formato se valida antes para evitar comparar longitudes
 * distintas.
 */
export function verifyCheckInToken(token, expectedHash) {
  if (
    typeof token !== 'string' ||
    !CHECK_IN_TOKEN_PATTERN.test(token) ||
    typeof expectedHash !== 'string' ||
    !SHA256_HEX_PATTERN.test(expectedHash)
  ) {
    return false;
  }

  const actual = Buffer.from(hashCheckInToken(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Acepta el token estable vigente o, durante la transición, el token aleatorio
 * que ya estaba impreso. La comparación del token estable se hace contra el
 * valor calculado y la del legado contra el hash persistido.
 */
export function verifyLocationCheckInToken(
  token,
  { locationId, version, legacyHash } = {},
) {
  if (verifyStableCheckInToken(token, { locationId, version })) {
    return true;
  }

  return verifyCheckInToken(token, legacyHash);
}
