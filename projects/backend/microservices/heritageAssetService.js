import mongoose from 'mongoose';
import AuditLog from '../databases/models/AuditLog.js';
import HeritageAsset, {
  HERITAGE_ASSET_TYPES,
  PROTECTION_LEVELS,
  UNESCO_STATUSES,
} from '../databases/models/HeritageAsset.js';
import HeritageAssetVersion from '../databases/models/HeritageAssetVersion.js';
import { HttpError } from '../helpers/HttpError.js';

const MAX_SOURCE_REFS = 10;
const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

function fail(status, code, message, details) {
  throw new HttpError(status, code, message, details);
}

function idOf(value) {
  if (value == null) {
    return null;
  }

  return String(value._id ?? value);
}

function textValue(value, field, max, { required = false, min = 0 } = {}) {
  if (value === undefined || value === null) {
    if (required) {
      fail(422, 'VALIDATION_ERROR', `El campo ${field} es obligatorio`);
    }
    return '';
  }

  if (typeof value !== 'string') {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} debe ser texto`);
  }

  const text = value.trim();

  if (required && !text) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} es obligatorio`);
  }

  if (text.length < min) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} debe tener al menos ${min} caracteres`,
    );
  }

  if (text.length > max) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} no puede superar ${max} caracteres`,
    );
  }

  return text;
}

function enumValue(value, field, allowed) {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} no es válido`);
  }

  return value;
}

function sourceRefsValue(value) {
  if (!Array.isArray(value)) {
    fail(422, 'VALIDATION_ERROR', 'Las fuentes deben ser una lista de URLs');
  }

  if (value.length > MAX_SOURCE_REFS) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El activo admite hasta ${MAX_SOURCE_REFS} fuentes`,
    );
  }

  return [...new Set(value.map((url, index) => {
    if (
      typeof url !== 'string' ||
      !url.trim() ||
      url.trim().length > 500 ||
      !HTTP_URL_PATTERN.test(url.trim())
    ) {
      fail(
        422,
        'VALIDATION_ERROR',
        `La fuente ${index + 1} debe ser una URL http(s) válida de hasta 500 caracteres`,
      );
    }

    return url.trim();
  }))];
}

function pointCoordinates(value, field) {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    !value.every((coordinate) => Number.isFinite(coordinate))
  ) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} debe ser un par [longitud, latitud]`,
    );
  }

  const [longitude, latitude] = value;

  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} contiene coordenadas fuera de rango`,
    );
  }

  return [longitude, latitude];
}

function polygonCoordinates(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) {
    fail(
      422,
      'VALIDATION_ERROR',
      'La geometría Polygon debe tener entre 1 y 100 anillos',
    );
  }

  return value.map((ring, ringIndex) => {
    if (!Array.isArray(ring) || ring.length < 4 || ring.length > 1000) {
      fail(
        422,
        'VALIDATION_ERROR',
        `El anillo ${ringIndex + 1} debe tener entre 4 y 1000 puntos`,
      );
    }

    const points = ring.map((point) =>
      pointCoordinates(point, `geometry.coordinates[${ringIndex}]`),
    );
    const first = points[0];
    const last = points.at(-1);

    if (first[0] !== last[0] || first[1] !== last[1]) {
      fail(
        422,
        'VALIDATION_ERROR',
        `El anillo ${ringIndex + 1} debe cerrarse con el primer punto`,
      );
    }

    return points;
  });
}

function geometryValue(value) {
  if (value === undefined) {
    return undefined;
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    fail(422, 'VALIDATION_ERROR', 'La geometría del activo no es válida');
  }

  if (value.type === 'Point') {
    return {
      type: 'Point',
      coordinates: pointCoordinates(value.coordinates, 'geometry.coordinates'),
    };
  }

  if (value.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: polygonCoordinates(value.coordinates),
    };
  }

  fail(
    422,
    'VALIDATION_ERROR',
    'La geometría debe ser de tipo Point o Polygon',
  );
}

function snapshotOf(asset) {
  const snapshot = asset.toObject();
  delete snapshot._id;
  delete snapshot.__v;
  delete snapshot.notes;
  return snapshot;
}

function publicAsset(document) {
  return document.toJSON();
}

function publicVersion(document) {
  const actor = document.actorId;

  return {
    id: String(document._id),
    assetId: idOf(document.assetId),
    version: document.version,
    snapshot: document.snapshot,
    changedFields: document.changedFields ?? [],
    reason: document.reason,
    actor:
      actor && typeof actor === 'object' && actor.name
        ? {
            id: idOf(actor),
            name: actor.name,
            surname: actor.surname ?? '',
          }
        : null,
    createdAt: document.createdAt,
  };
}

async function writeAudit({
  actor,
  asset,
  previousVersion,
  changedFields,
  reason,
  context,
  session,
}) {
  await AuditLog.create(
    [
      {
        action: 'asset.updated',
        actor: actor._id,
        actorEmail: actor.email,
        entityType: 'HeritageAsset',
        entityId: asset._id,
        summary: `Activo técnico actualizado: ${asset.code}`,
        metadata: {
          assetId: idOf(asset),
          code: asset.code,
          version: asset.version,
          previousVersion,
          changedFields,
          reason,
          correlationId: context?.correlationId ?? null,
        },
        ip: context?.ip,
        userAgent: context?.userAgent,
      },
    ],
    { session },
  );
}

function inTransaction(work) {
  let session;

  return mongoose
    .startSession()
    .then((created) => {
      session = created;
      return session.withTransaction(async () => work(session));
    })
    .catch((error) => {
      if (
        error?.code === 20 ||
        /Transaction numbers are only allowed|replica set|mongos/i.test(
          error?.message ?? '',
        )
      ) {
        fail(
          503,
          'TRANSACTIONS_REQUIRED',
          'La edición del activo requiere MongoDB configurado como replica set',
        );
      }

      throw error;
    })
    .finally(() => session?.endSession());
}

export async function listActiveHeritageAssets() {
  const assets = await HeritageAsset.find({
    status: 'active',
    deletedAt: null,
  })
    .select('-notes')
    .sort({ name: 1 })
    .limit(200);

  return assets.map((asset) => asset.toJSON());
}

export async function getHeritageAsset(id) {
  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró el activo patrimonial');
  }

  const asset = await HeritageAsset.findOne({
    _id: id,
    status: 'active',
    deletedAt: null,
  }).select('-notes');

  if (!asset) {
    fail(404, 'NOT_FOUND', 'No se encontró el activo patrimonial');
  }

  return publicAsset(asset);
}

export async function updateHeritageAsset(
  id,
  input,
  actor,
  expectedVersion,
  context = {},
) {
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
    fail(428, 'VERSION_REQUIRED', 'Debes enviar la versión actual en If-Match');
  }

  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró el activo patrimonial');
  }

  const result = await inTransaction(async (session) => {
    const asset = await HeritageAsset.findOne({
      _id: id,
      deletedAt: null,
    })
      .select('-notes')
      .session(session);

    if (!asset) {
      fail(404, 'NOT_FOUND', 'No se encontró el activo patrimonial');
    }

    const currentVersion = asset.version ?? 0;

    if (currentVersion !== expectedVersion) {
      fail(409, 'VERSION_CONFLICT', 'El activo cambió; vuelve a cargarlo');
    }

    const updates = {};

    if (input.name !== undefined) {
      updates.name = textValue(input.name, 'name', 160, { required: true });
    }

    if (input.type !== undefined) {
      updates.type = enumValue(input.type, 'type', HERITAGE_ASSET_TYPES);
    }

    if (input.unescoStatus !== undefined) {
      updates.unescoStatus = enumValue(
        input.unescoStatus,
        'unescoStatus',
        UNESCO_STATUSES,
      );
    }

    if (input.protectionLevel !== undefined) {
      updates.protectionLevel = enumValue(
        input.protectionLevel,
        'protectionLevel',
        PROTECTION_LEVELS,
      );
    }

    if (input.address !== undefined) {
      updates.address = textValue(input.address, 'address', 240);
    }

    if (input.description !== undefined) {
      updates.description = textValue(input.description, 'description', 5000);
    }

    if (input.sourceRefs !== undefined) {
      updates.sourceRefs = sourceRefsValue(input.sourceRefs);
    }

    if (input.geometry !== undefined) {
      updates.geometry = geometryValue(input.geometry);
    }

    const changedFields = Object.keys(updates).filter(
      (field) => JSON.stringify(updates[field]) !== JSON.stringify(asset[field]),
    );

    if (changedFields.length === 0) {
      fail(
        409,
        'NO_ASSET_CHANGES',
        'El activo no introduce cambios respecto de la versión actual',
      );
    }

    const nextUnescoStatus = updates.unescoStatus ?? asset.unescoStatus;
    const nextSourceRefs = updates.sourceRefs ?? asset.sourceRefs;

    if (
      ['inscribed', 'buffer_zone'].includes(nextUnescoStatus) &&
      nextSourceRefs.length === 0
    ) {
      fail(
        422,
        'UNESCO_SOURCE_REQUIRED',
        'El estado UNESCO requiere al menos una fuente verificable',
      );
    }

    const reason = textValue(input.changeReason, 'changeReason', 500, {
      required: true,
      min: 10,
    });

    for (const field of changedFields) {
      asset[field] = updates[field];
    }

    asset.version = currentVersion + 1;
    asset.updatedBy = actor._id;
    await asset.save({ session });

    await HeritageAssetVersion.create(
      [
        {
          assetId: asset._id,
          version: asset.version,
          snapshot: snapshotOf(asset),
          changedFields,
          reason,
          actorId: actor._id,
          actorEmail: actor.email,
        },
      ],
      { session },
    );

    await writeAudit({
      actor,
      asset,
      previousVersion: currentVersion,
      changedFields,
      reason,
      context,
      session,
    });

    return asset;
  });

  return getHeritageAsset(result._id);
}

export async function listHeritageAssetVersions(id) {
  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró el activo patrimonial');
  }

  const asset = await HeritageAsset.findOne({
    _id: id,
    deletedAt: null,
  }).select('code name version');

  if (!asset) {
    fail(404, 'NOT_FOUND', 'No se encontró el activo patrimonial');
  }

  const versions = await HeritageAssetVersion.find({ assetId: asset._id })
    .sort({ version: -1, createdAt: -1 })
    .limit(100)
    .populate('actorId', 'name surname')
    .lean();

  return {
    asset: {
      id: idOf(asset),
      code: asset.code,
      name: asset.name,
      version: asset.version ?? 0,
    },
    data: versions.map(publicVersion),
  };
}
