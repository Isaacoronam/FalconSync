import { isInsideFalcon } from '../../helpers/falcon.js';
import Adventure from '../../databases/models/Adventure.js';
import AdventureStop from '../../databases/models/AdventureStop.js';
import AuditLog from '../../databases/models/AuditLog.js';
import Location, {
  LOCATION_CATEGORIES,
  LOCATION_CIRCUITS,
  LOCATION_STATUSES,
  LOCATION_TAGS,
  LOCATION_VERIFICATION_LEVELS,
} from '../../databases/models/Location.js';
import { recordAudit } from '../../microservices/auditService.js';
import {
  createStableCheckInToken,
  hashCheckInToken,
} from '../../microservices/checkInTokenService.js';
import { QR_FORMATS, renderCheckInQr } from '../../microservices/qrService.js';
import { storageAdapter } from '../../microservices/storage/index.js';
import { HttpError } from '../../helpers/HttpError.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_IMAGES = 8;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UPLOADED_IMAGE_PATTERN =
  /^(?:\/api\/uploads\/locations\/|\/images\/locations\/)[A-Za-z0-9._-]+$/;
const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function validationError(details) {
  return new HttpError(
    400,
    'VALIDATION_ERROR',
    'Los datos enviados no son válidos',
    details,
  );
}

function hasOwn(target, key) {
  return Object.prototype.hasOwnProperty.call(target, key);
}

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function readText(body, key, issues, { required = false, min = 0, max = 5000 } = {}) {
  if (!hasOwn(body, key) || body[key] === undefined || body[key] === null) {
    if (required) {
      issues.push(`El campo ${key} es obligatorio`);
    }
    return undefined;
  }

  if (typeof body[key] !== 'string') {
    issues.push(`El campo ${key} debe ser texto`);
    return undefined;
  }

  const value = body[key].trim();

  if (required && value.length === 0) {
    issues.push(`El campo ${key} es obligatorio`);
    return undefined;
  }

  if (value.length > 0 && value.length < min) {
    issues.push(`El campo ${key} debe tener al menos ${min} caracteres`);
  }

  if (value.length > max) {
    issues.push(`El campo ${key} no puede superar ${max} caracteres`);
  }

  return value.length === 0 ? '' : value;
}

function readSlug(body, issues) {
  if (!hasOwn(body, 'slug')) {
    return undefined;
  }

  if (typeof body.slug !== 'string' || body.slug.trim().length === 0) {
    issues.push('El slug debe ser texto y no puede estar vacío');
    return undefined;
  }

  const slug = body.slug.trim().toLowerCase();

  if (!SLUG_PATTERN.test(slug) || slug.length > 100) {
    issues.push('El slug solo admite minúsculas, números y guiones');
    return undefined;
  }

  return slug;
}

function readCoordinates(body, issues, { required }) {
  const hasLatitude = hasOwn(body, 'latitude');
  const hasLongitude = hasOwn(body, 'longitude');
  const nested = body.location?.coordinates;

  if (!hasLatitude && !hasLongitude) {
    if (Array.isArray(nested)) {
      return readCoordinatePair(nested, issues);
    }

    if (required) {
      issues.push('La latitud y la longitud son obligatorias');
    }

    return undefined;
  }

  if (!hasLatitude || !hasLongitude) {
    issues.push('Debes indicar latitud y longitud juntas');
    return undefined;
  }

  return readCoordinatePair([Number(body.longitude), Number(body.latitude)], issues);
}

function readCoordinatePair(coordinates, issues) {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    issues.push('Las coordenadas deben ser [longitud, latitud]');
    return undefined;
  }

  const [longitude, latitude] = coordinates.map(Number);

  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    issues.push('Las coordenadas deben ser números válidos');
    return undefined;
  }

  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
    issues.push('Las coordenadas están fuera de los rangos permitidos');
    return undefined;
  }

  if (!isInsideFalcon(longitude, latitude)) {
    issues.push('Las coordenadas deben estar dentro del estado Falcón');
    return undefined;
  }

  return [longitude, latitude];
}

function readImages(body, issues) {
  if (!hasOwn(body, 'images')) {
    return undefined;
  }

  if (!Array.isArray(body.images)) {
    issues.push('Las imágenes deben enviarse como una lista');
    return undefined;
  }

  if (body.images.length > MAX_IMAGES) {
    issues.push(`No se pueden asociar más de ${MAX_IMAGES} imágenes`);
    return undefined;
  }

  const images = [];

  for (const image of body.images) {
    if (typeof image !== 'string' || !UPLOADED_IMAGE_PATTERN.test(image)) {
      issues.push('Una de las imágenes no tiene una ruta permitida');
      continue;
    }

    if (!images.includes(image)) {
      images.push(image);
    }
  }

  return images;
}

function readStatus(body, issues, { allowArchived = false } = {}) {
  if (!hasOwn(body, 'status')) {
    return undefined;
  }

  const allowed = allowArchived
    ? LOCATION_STATUSES
    : LOCATION_STATUSES.filter((status) => status !== 'archived');

  if (!allowed.includes(body.status)) {
    issues.push(`El estado debe ser uno de: ${allowed.join(', ')}`);
    return undefined;
  }

  return body.status;
}

function readCheckInRadius(body, issues) {
  if (!hasOwn(body, 'checkInRadiusMeters')) {
    return undefined;
  }

  const value = Number(body.checkInRadiusMeters);

  if (!Number.isInteger(value) || value < 10 || value > 500) {
    issues.push('El radio de check-in debe ser un entero entre 10 y 500 metros');
    return undefined;
  }

  return value;
}

function readHttpUrl(body, key, issues) {
  const value = readText(body, key, issues, { max: 500 });

  if (value === undefined || value === '') {
    return value;
  }

  if (!HTTP_URL_PATTERN.test(value)) {
    issues.push(`El campo ${key} debe ser una URL http o https`);
  }

  return value;
}

function readEnumArray(body, key, allowed, issues) {
  if (!hasOwn(body, key)) {
    return undefined;
  }

  if (!Array.isArray(body[key])) {
    issues.push(`El campo ${key} debe enviarse como una lista`);
    return undefined;
  }

  const values = [];

  for (const entry of body[key]) {
    if (typeof entry !== 'string' || !allowed.includes(entry)) {
      issues.push(`El campo ${key} solo admite: ${allowed.join(', ')}`);
      continue;
    }

    if (values.includes(entry)) {
      issues.push(`El campo ${key} no puede repetir valores`);
      continue;
    }

    values.push(entry);
  }

  return values;
}

function readContentArray(
  body,
  key,
  issues,
  { maxItems, maxLength, urls = false },
) {
  if (!hasOwn(body, key)) {
    return undefined;
  }

  if (!Array.isArray(body[key])) {
    issues.push(`El campo ${key} debe enviarse como una lista`);
    return undefined;
  }

  if (body[key].length > maxItems) {
    issues.push(`El campo ${key} no puede tener más de ${maxItems} elementos`);
  }

  const values = [];

  for (const entry of body[key]) {
    if (typeof entry !== 'string') {
      issues.push(`Todos los elementos de ${key} deben ser texto`);
      continue;
    }

    const value = entry.trim();

    if (!value) {
      continue;
    }

    if (value.length > maxLength) {
      issues.push(`Cada elemento de ${key} no puede superar ${maxLength} caracteres`);
      continue;
    }

    if (urls && !HTTP_URL_PATTERN.test(value)) {
      issues.push(`Cada elemento de ${key} debe ser una URL http o https`);
      continue;
    }

    if (values.includes(value)) {
      issues.push(`El campo ${key} no puede repetir valores`);
      continue;
    }

    values.push(value);
  }

  return values;
}

function readVerificationLevel(body, issues) {
  if (!hasOwn(body, 'verificationLevel')) {
    return undefined;
  }

  if (!LOCATION_VERIFICATION_LEVELS.includes(body.verificationLevel)) {
    issues.push(
      `El nivel de verificación debe ser uno de: ${LOCATION_VERIFICATION_LEVELS.join(', ')}`,
    );
    return undefined;
  }

  return body.verificationLevel;
}

function readDate(body, key, issues) {
  if (!hasOwn(body, key)) {
    return undefined;
  }

  if (body[key] === null || body[key] === '') {
    return null;
  }

  const date = new Date(body[key]);

  if (Number.isNaN(date.getTime())) {
    issues.push(`El campo ${key} debe ser una fecha válida o null`);
    return undefined;
  }

  return date;
}

function ensurePublishable(payload, current = {}) {
  const status = payload.status ?? current.status ?? 'draft';

  if (status !== 'published') {
    return;
  }

  const isProvisional =
    payload.isProvisional ?? current.isProvisional ?? false;
  const coordinateVerifiedAt = hasOwn(payload, 'coordinateVerifiedAt')
    ? payload.coordinateVerifiedAt
    : current.coordinateVerifiedAt;
  const issues = [];

  if (isProvisional) {
    issues.push(
      'No se puede publicar un punto de interés provisional. Verifica sus coordenadas y desmarca isProvisional',
    );
  }

  if (!coordinateVerifiedAt) {
    issues.push(
      'No se puede publicar sin fecha de verificación de coordenadas (coordinateVerifiedAt)',
    );
  }

  if (issues.length > 0) {
    throw validationError(issues);
  }
}

function buildPayload(body, { partial = false } = {}) {
  const issues = [];
  const payload = {};

  const title = readText(body, 'title', issues, {
    required: !partial,
    min: 3,
    max: 120,
  });

  if (title !== undefined) {
    payload.title = title;
  }

  if (!partial && !hasOwn(body, 'slug')) {
    payload.slug = slugify(title ?? '');

    if (!payload.slug) {
      issues.push('No se pudo generar un slug a partir del título');
    }
  } else {
    const slug = readSlug(body, issues);

    if (slug !== undefined) {
      payload.slug = slug;
    }
  }

  if (!partial || hasOwn(body, 'category')) {
    if (!LOCATION_CATEGORIES.includes(body.category)) {
      issues.push(`La categoría debe ser una de: ${LOCATION_CATEGORIES.join(', ')}`);
    } else {
      payload.category = body.category;
    }
  }

  const description = readText(body, 'description', issues, {
    required: !partial,
    min: 10,
    max: 5000,
  });

  if (description !== undefined) {
    payload.description = description;
  }

  const address = readText(body, 'address', issues, { max: 240 });

  if (address !== undefined) {
    payload.address = address;
  }

  const circuits = readEnumArray(body, 'circuits', LOCATION_CIRCUITS, issues);

  if (circuits !== undefined) {
    payload.circuits = circuits;
  }

  const tags = readEnumArray(body, 'tags', LOCATION_TAGS, issues);

  if (tags !== undefined) {
    payload.tags = tags;
  }

  const historicalPeriod = readText(body, 'historicalPeriod', issues, {
    max: 120,
  });

  if (historicalPeriod !== undefined) {
    payload.historicalPeriod = historicalPeriod;
  }

  const historicalStory = readText(body, 'historicalStory', issues, {
    max: 10000,
  });

  if (historicalStory !== undefined) {
    payload.historicalStory = historicalStory;
  }

  const whatIs = readText(body, 'whatIs', issues, { max: 5000 });

  if (whatIs !== undefined) {
    payload.whatIs = whatIs;
  }

  const contentReviewedAt = readDate(body, 'contentReviewedAt', issues);

  if (contentReviewedAt !== undefined) {
    payload.contentReviewedAt = contentReviewedAt;
  }

  const interestingFacts = readContentArray(body, 'interestingFacts', issues, {
    maxItems: 8,
    maxLength: 280,
  });

  if (interestingFacts !== undefined) {
    payload.interestingFacts = interestingFacts;
  }

  const visitorInfo = readText(body, 'visitorInfo', issues, { max: 2000 });

  if (visitorInfo !== undefined) {
    payload.visitorInfo = visitorInfo;
  }

  const contentSources = readContentArray(body, 'contentSources', issues, {
    maxItems: 10,
    maxLength: 500,
    urls: true,
  });

  if (contentSources !== undefined) {
    payload.contentSources = contentSources;
  }

  const coordinates = readCoordinates(body, issues, { required: !partial });

  if (coordinates) {
    payload.location = { type: 'Point', coordinates };
  }

  if (hasOwn(body, 'conservationStatus')) {
    issues.push(
      'El estado de conservación solo puede actualizarse desde una inspección verificada',
    );
  }

  const sourceUrl = readHttpUrl(body, 'sourceUrl', issues);

  if (sourceUrl !== undefined) {
    payload.sourceUrl = sourceUrl;
  }

  const coordinateSource = readText(body, 'coordinateSource', issues, {
    max: 500,
  });

  if (coordinateSource !== undefined) {
    payload.coordinateSource = coordinateSource;
  }

  const coordinateVerifiedAt = readDate(body, 'coordinateVerifiedAt', issues);

  if (coordinateVerifiedAt !== undefined) {
    payload.coordinateVerifiedAt = coordinateVerifiedAt;
  }

  const verificationLevel = readVerificationLevel(body, issues);

  if (verificationLevel !== undefined) {
    payload.verificationLevel = verificationLevel;
  }

  const audioGuideUrl = readHttpUrl(body, 'audioGuideUrl', issues);

  if (audioGuideUrl !== undefined) {
    payload.audioGuideUrl = audioGuideUrl;
  }

  const images = readImages(body, issues);

  if (images !== undefined) {
    payload.images = images;
  }

  if (!partial || hasOwn(body, 'isProvisional')) {
    if (typeof body.isProvisional !== 'boolean') {
      issues.push('isProvisional debe ser verdadero o falso');
    } else {
      payload.isProvisional = body.isProvisional;
    }
  }

  if (hasOwn(body, 'isCatalogVisible')) {
    if (typeof body.isCatalogVisible !== 'boolean') {
      issues.push('isCatalogVisible debe ser verdadero o falso');
    } else {
      payload.isCatalogVisible = body.isCatalogVisible;
    }
  } else if (!partial) {
    payload.isCatalogVisible = true;
  }

  const status = readStatus(body, issues);

  if (status !== undefined) {
    payload.status = status;
  }

  const checkInRadiusMeters = readCheckInRadius(body, issues);

  if (checkInRadiusMeters !== undefined) {
    payload.checkInRadiusMeters = checkInRadiusMeters;
  }

  if (issues.length > 0) {
    throw validationError(issues);
  }

  return payload;
}

async function findLocationOrFail(id) {
  const location = await Location.findById(id);

  if (!location) {
    throw new HttpError(
      404,
      'LOCATION_NOT_FOUND',
      'No se encontró el punto de interés',
    );
  }

  return location;
}

function ensureEditable(location) {
  if (location.deletedAt) {
    throw new HttpError(
      409,
      'LOCATION_ARCHIVED',
      'El punto de interés está archivado. Restáuralo antes de editarlo',
    );
  }
}

async function ensureLocationNotInUse(location) {
  const publishedAdventureIds = await Adventure.distinct('_id', {
    status: 'published',
    deletedAt: null,
  });

  if (publishedAdventureIds.length === 0) {
    return;
  }

  const stop = await AdventureStop.exists({
    location: location._id,
    adventure: { $in: publishedAdventureIds },
  });

  if (stop) {
    throw new HttpError(
      409,
      'LOCATION_IN_USE',
      'El punto de interés es parada de una aventura publicada. Retíralo o sustitúyelo antes de archivarlo o retirarlo de publicación',
    );
  }
}

export async function listAdminLocations(request, response) {
  const page = parsePositiveInteger(request.query.page, 1);
  const limit = Math.min(
    parsePositiveInteger(request.query.limit, DEFAULT_PAGE_SIZE),
    MAX_PAGE_SIZE,
  );
  const filter = {};

  if (request.query.status && request.query.status !== 'all') {
    if (!LOCATION_STATUSES.includes(request.query.status)) {
      throw validationError([
        `El estado debe ser all o uno de: ${LOCATION_STATUSES.join(', ')}`,
      ]);
    }

    filter.status = request.query.status;
  }

  if (request.query.category && request.query.category !== 'all') {
    if (!LOCATION_CATEGORIES.includes(request.query.category)) {
      throw validationError([
        `La categoría debe ser all o una de: ${LOCATION_CATEGORIES.join(', ')}`,
      ]);
    }

    filter.category = request.query.category;
  }

  if (request.query.circuit && request.query.circuit !== 'all') {
    if (!LOCATION_CIRCUITS.includes(request.query.circuit)) {
      throw validationError([
        `El circuito debe ser all o uno de: ${LOCATION_CIRCUITS.join(', ')}`,
      ]);
    }

    filter.circuits = request.query.circuit;
  }

  if (request.query.tag && request.query.tag !== 'all') {
    if (!LOCATION_TAGS.includes(request.query.tag)) {
      throw validationError([
        `La etiqueta debe ser all o una de: ${LOCATION_TAGS.join(', ')}`,
      ]);
    }

    filter.tags = request.query.tag;
  }

  if (request.query.q) {
    const search = String(request.query.q).trim().slice(0, 120);

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { slug: { $regex: escaped, $options: 'i' } },
      ];
    }
  }

  const [locations, total] = await Promise.all([
    Location.find(filter)
      .sort({ updatedAt: -1, title: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Location.countDocuments(filter),
  ]);

  response.json({
    data: locations,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function getAdminLocation(request, response) {
  const location = await findLocationOrFail(request.params.id);
  response.json({ data: location });
}

export async function createAdminLocation(request, response) {
  const payload = buildPayload(request.body);
  ensurePublishable(payload);

  const existing = await Location.findOne({ slug: payload.slug });

  if (existing) {
    throw new HttpError(
      409,
      'DUPLICATE_SLUG',
      'Ya existe un punto de interés con ese slug',
    );
  }

  const location = await Location.create({
    ...payload,
    status: payload.status ?? 'draft',
    createdBy: request.user._id,
    updatedBy: request.user._id,
  });

  await recordAudit({
    request,
    action: 'location.created',
    entityId: location._id,
    summary: `Creó el POI «${location.title}»`,
    metadata: { slug: location.slug, status: location.status },
  });

  response.status(201).json({ data: location });
}

export async function updateAdminLocation(request, response) {
  const location = await findLocationOrFail(request.params.id);
  ensureEditable(location);

  const payload = buildPayload(request.body, { partial: true });

  if (Object.keys(payload).length === 0) {
    throw validationError(['No se envió ningún campo editable']);
  }

  ensurePublishable(payload, location);

  if (payload.slug && payload.slug !== location.slug) {
    const duplicate = await Location.findOne({
      slug: payload.slug,
      _id: { $ne: location._id },
    });

    if (duplicate) {
      throw new HttpError(
        409,
        'DUPLICATE_SLUG',
        'Ya existe un punto de interés con ese slug',
      );
    }
  }

  if (
    payload.status !== undefined &&
    payload.status !== 'published' &&
    location.status === 'published'
  ) {
    await ensureLocationNotInUse(location);
  }

  const changedFields = Object.keys(payload);
  Object.assign(location, payload, { updatedBy: request.user._id });
  await location.save();

  await recordAudit({
    request,
    action: 'location.updated',
    entityId: location._id,
    summary: `Actualizó el POI «${location.title}»`,
    metadata: { changedFields },
  });

  response.json({ data: location });
}

export async function deleteAdminLocation(request, response) {
  const location = await findLocationOrFail(request.params.id);

  if (location.deletedAt) {
    throw new HttpError(
      409,
      'LOCATION_ALREADY_ARCHIVED',
      'El punto de interés ya está archivado',
    );
  }

  await ensureLocationNotInUse(location);

  location.status = 'archived';
  location.deletedAt = new Date();
  location.deletedBy = request.user._id;
  location.updatedBy = request.user._id;
  await location.save();

  await recordAudit({
    request,
    action: 'location.deleted',
    entityId: location._id,
    summary: `Archivó el POI «${location.title}»`,
    metadata: { slug: location.slug },
  });

  response.json({ data: location });
}

export async function restoreAdminLocation(request, response) {
  const location = await findLocationOrFail(request.params.id);

  if (!location.deletedAt) {
    throw new HttpError(
      409,
      'LOCATION_NOT_ARCHIVED',
      'El punto de interés no está archivado',
    );
  }

  location.status = 'draft';
  location.deletedAt = null;
  location.deletedBy = null;
  location.updatedBy = request.user._id;
  await location.save();

  await recordAudit({
    request,
    action: 'location.restored',
    entityId: location._id,
    summary: `Restauró el POI «${location.title}»`,
    metadata: { slug: location.slug },
  });

  response.json({ data: location });
}

export async function uploadAdminLocationImage(request, response) {
  const location = await findLocationOrFail(request.params.id);
  ensureEditable(location);

  if (!request.file) {
    throw validationError(['Debes adjuntar una imagen en el campo image']);
  }

  if (location.images.length >= MAX_IMAGES) {
    throw new HttpError(
      409,
      'IMAGE_LIMIT_REACHED',
      `No se pueden asociar más de ${MAX_IMAGES} imágenes`,
    );
  }

  const stored = await storageAdapter.saveLocationImage({
    buffer: request.file.buffer,
    originalName: request.file.originalname,
  });

  try {
    location.images.push(stored.url);
    location.updatedBy = request.user._id;
    await location.save();
  } catch (error) {
    await storageAdapter.removeByUrl(stored.url).catch(() => undefined);
    throw error;
  }

  await recordAudit({
    request,
    action: 'location.image.uploaded',
    entityId: location._id,
    summary: `Añadió una imagen al POI «${location.title}»`,
    metadata: { url: stored.url, mimeType: stored.mimeType, size: stored.size },
  });

  response.status(201).json({ data: location, image: stored });
}

export async function deleteAdminLocationImage(request, response) {
  const location = await findLocationOrFail(request.params.id);
  ensureEditable(location);

  const url = request.body?.url;

  if (typeof url !== 'string' || !location.images.includes(url)) {
    throw new HttpError(
      404,
      'IMAGE_NOT_FOUND',
      'La imagen no está asociada a este punto de interés',
    );
  }

  location.images.pull(url);
  location.updatedBy = request.user._id;
  await location.save();

  await storageAdapter.removeByUrl(url).catch((error) => {
    console.error('[FalconSync] No se pudo borrar el archivo de imagen:', error);
  });

  await recordAudit({
    request,
    action: 'location.image.removed',
    entityId: location._id,
    summary: `Eliminó una imagen del POI «${location.title}»`,
    metadata: { url },
  });

  response.json({ data: location });
}

async function findLocationWithCheckInTokenOrFail(id) {
  const location = await Location.findById(id).select('+checkInTokenHash');

  if (!location) {
    throw new HttpError(
      404,
      'LOCATION_NOT_FOUND',
      'No se encontró el punto de interés',
    );
  }

  return location;
}

function readQrFormat(request) {
  const format =
    typeof request.query.format === 'string'
      ? request.query.format.toLowerCase()
      : 'svg';

  if (!QR_FORMATS.includes(format)) {
    throw new HttpError(
      400,
      'INVALID_QR_FORMAT',
      `El formato del QR debe ser uno de: ${QR_FORMATS.join(', ')}`,
    );
  }

  return format;
}

async function sendCheckInQrResponse(location, token, format, response) {
  const qr = await renderCheckInQr({
    locationId: location._id,
    token,
    format,
  });

  response.set('Cache-Control', 'no-store');
  response.json({
    data: {
      location: location.toJSON(),
      token,
      tokenVersion: location.checkInTokenVersion,
      rotatedAt: location.checkInTokenRotatedAt,
      format,
      stable: true,
      qrDataUrl: qr.dataUrl,
    },
  });
}

/**
 * Genera el QR estable o lo reimprime. Es idempotente: si el lugar ya tiene
 * una versión vigente, devuelve exactamente el mismo QR y no invalida las
 * copias que ya están colocadas.
 */
export async function generateLocationCheckInQr(request, response) {
  const location = await findLocationWithCheckInTokenOrFail(request.params.id);
  ensureEditable(location);

  const format = readQrFormat(request);
  const currentVersion = location.checkInTokenVersion ?? 0;
  const wasConfigured = Boolean(location.checkInTokenHash) || currentVersion > 0;

  if (currentVersion < 1) {
    location.checkInTokenVersion = 1;
    if (!location.checkInTokenHash) {
      location.checkInTokenHash = hashCheckInToken(
        createStableCheckInToken({
          locationId: location._id,
          version: 1,
        }),
      );
    }
    location.checkInTokenRotatedAt = new Date();
    location.updatedBy = request.user._id;
    await location.save();
  } else if (!location.checkInTokenHash) {
    location.checkInTokenHash = hashCheckInToken(
      createStableCheckInToken({
        locationId: location._id,
        version: currentVersion,
      }),
    );
    location.checkInTokenRotatedAt =
      location.checkInTokenRotatedAt ?? new Date();
    location.updatedBy = request.user._id;
    await location.save();
  }

  if (!wasConfigured) {
    await recordAudit({
      request,
      action: 'location.qr.generated',
      entityType: 'Location',
      entityId: location._id,
      summary: `Generó el QR de check-in del POI «${location.title}»`,
      metadata: {
        slug: location.slug,
        tokenVersion: location.checkInTokenVersion,
        format,
        stable: true,
      },
    });
  }

  const token = createStableCheckInToken({
    locationId: location._id,
    version: location.checkInTokenVersion,
  });

  return sendCheckInQrResponse(location, token, format, response);
}

/**
 * Invalida el QR vigente y genera la siguiente versión. Solo esta acción
 * rompe las copias impresas; reimprimir no lo hace.
 */
export async function rotateLocationCheckInToken(request, response) {
  const location = await findLocationWithCheckInTokenOrFail(request.params.id);
  ensureEditable(location);

  const format = readQrFormat(request);
  const currentVersion = location.checkInTokenVersion ?? 0;
  const nextVersion = currentVersion < 1 ? 1 : currentVersion + 1;
  const token = createStableCheckInToken({
    locationId: location._id,
    version: nextVersion,
  });

  location.checkInTokenVersion = nextVersion;
  location.checkInTokenHash = hashCheckInToken(token);
  location.checkInTokenRotatedAt = new Date();
  location.updatedBy = request.user._id;
  await location.save();

  await recordAudit({
    request,
    action: 'location.qr.rotated',
    entityType: 'Location',
    entityId: location._id,
    summary: `Invalidó y regeneró el QR de check-in del POI «${location.title}»`,
    metadata: {
      slug: location.slug,
      tokenVersion: location.checkInTokenVersion,
      format,
      stable: true,
    },
  });

  return sendCheckInQrResponse(location, token, format, response);
}

export async function listAuditLog(request, response) {
  const page = parsePositiveInteger(request.query.page, 1);
  const limit = Math.min(
    parsePositiveInteger(request.query.limit, DEFAULT_PAGE_SIZE),
    MAX_PAGE_SIZE,
  );
  const filter = {};

  if (request.query.action) {
    filter.action = request.query.action;
  }

  if (request.query.entityId) {
    filter.entityId = request.query.entityId;
  }

  const [entries, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  response.json({
    data: entries,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}
