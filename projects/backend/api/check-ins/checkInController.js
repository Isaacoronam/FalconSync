import mongoose from 'mongoose';
import CheckIn from '../../databases/models/CheckIn.js';
import Location from '../../databases/models/Location.js';
import { reconcileAchievementsForLocation } from '../../microservices/achievementService.js';
import { verifyLocationCheckInToken } from '../../microservices/checkInTokenService.js';
import { storageAdapter } from '../../microservices/storage/index.js';
import { HttpError } from '../../helpers/HttpError.js';
import { haversineDistanceMeters } from '../../helpers/geo.js';

function validationError(details) {
  return new HttpError(
    400,
    'VALIDATION_ERROR',
    'Los datos enviados no son válidos',
    details,
  );
}

// Guarda la ubicación del check-in con precisión de barrio (~110 m), no la
// posición exacta del dispositivo. La validación de la geocerca ya ocurrió y
// la distancia recorrida se conserva redondeada como evidencia.
function roundCoordinate(value) {
  return Math.round(value * 1000) / 1000;
}

function readCheckInBody(body) {
  const issues = [];

  if (typeof body.locationId !== 'string' || !mongoose.isValidObjectId(body.locationId)) {
    issues.push('locationId debe ser un identificador válido');
  }

  if (typeof body.token !== 'string' || body.token.length === 0) {
    issues.push('El token del QR es obligatorio');
  }

  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    issues.push('La latitud debe ser un número entre -90 y 90');
  }

  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    issues.push('La longitud debe ser un número entre -180 y 180');
  }

  if (issues.length > 0) {
    throw validationError(issues);
  }

  return {
    locationId: body.locationId,
    token: body.token,
    latitude,
    longitude,
  };
}

function serializeAwards(awards) {
  return awards.map((award) =>
    typeof award.toJSON === 'function' ? award.toJSON() : award,
  );
}

async function awardAchievementsSafely({ userId, location, checkInId }) {
  try {
    return await reconcileAchievementsForLocation({
      userId,
      location,
      checkInId,
    });
  } catch (error) {
    // La visita ya quedó registrada. La reconciliación y el backfill pueden
    // reparar la insignia sin revertir el check-in.
    console.error(
      '[FalconSync] No se pudieron otorgar las insignias del check-in:',
      error,
    );
    return [];
  }
}

export async function createCheckIn(request, response) {
  const { locationId, token, latitude, longitude } = readCheckInBody(
    request.body ?? {},
  );

  const location = await Location.findById(locationId).select(
    '+checkInTokenHash',
  );

  if (!location) {
    throw new HttpError(
      404,
      'LOCATION_NOT_FOUND',
      'No se encontró el punto de interés',
    );
  }

  if (
    location.status !== 'published' ||
    location.deletedAt ||
    location.isProvisional ||
    location.isCatalogVisible === false
  ) {
    throw new HttpError(
      409,
      'LOCATION_NOT_AVAILABLE',
      'El punto de interés no está disponible para check-in',
    );
  }

  const existingCheckIn = await CheckIn.findOne({
    user: request.user._id,
    location: location._id,
  }).select('_id');

  if (existingCheckIn) {
    // Un reintento del cliente no debe dejar la insignia pendiente para
    // siempre si el primer otorgamiento falló. Se responde antes de validar
    // el token para que un usuario con insignia no vea un error de QR viejo.
    await awardAchievementsSafely({
      userId: request.user._id,
      location,
      checkInId: existingCheckIn._id,
    });

    throw new HttpError(
      409,
      'CHECK_IN_ALREADY_EXISTS',
      'Ya registraste un check-in en este punto de interés',
    );
  }

  if (
    !verifyLocationCheckInToken(token, {
      locationId: location._id,
      version: location.checkInTokenVersion,
      legacyHash: location.checkInTokenHash,
    })
  ) {
    throw new HttpError(
      400,
      'INVALID_CHECK_IN_TOKEN',
      'El token del QR no es válido',
    );
  }

  const [locationLongitude, locationLatitude] = location.location.coordinates;
  const distanceMeters = haversineDistanceMeters(
    latitude,
    longitude,
    locationLatitude,
    locationLongitude,
  );
  const radiusMeters = location.checkInRadiusMeters ?? 50;

  if (distanceMeters > radiusMeters) {
    throw new HttpError(
      400,
      'CHECK_IN_OUTSIDE_GEOFENCE',
      'Debes estar dentro del radio permitido del punto de interés para registrarlo',
      {
        distanceMeters: Math.round(distanceMeters),
        radiusMeters,
      },
    );
  }

  let photo = null;

  if (request.file) {
    const saved = await storageAdapter.saveImage({
      buffer: request.file.buffer,
      folder: 'check-ins',
    });

    photo = {
      filename: saved.filename,
      mimeType: saved.mimeType,
      size: saved.size,
      updatedAt: new Date(),
    };
  }

  let checkIn;

  try {
    checkIn = await CheckIn.create({
      user: request.user._id,
      location: location._id,
      coordinates: {
        type: 'Point',
        coordinates: [roundCoordinate(longitude), roundCoordinate(latitude)],
      },
      distanceMeters: Math.round(distanceMeters),
      geofenceRadiusMeters: radiusMeters,
      tokenVersion: location.checkInTokenVersion ?? 0,
      photo,
    });
  } catch (error) {
    if (photo) {
      await storageAdapter
        .removeByFilename('check-ins', photo.filename)
        .catch(() => undefined);
    }

    if (error?.code === 11000) {
      const duplicate = await CheckIn.findOne({
        user: request.user._id,
        location: location._id,
      }).select('_id');

      if (duplicate) {
        await awardAchievementsSafely({
          userId: request.user._id,
          location,
          checkInId: duplicate._id,
        });
      }

      throw new HttpError(
        409,
        'CHECK_IN_ALREADY_EXISTS',
        'Ya registraste un check-in en este punto de interés',
      );
    }

    throw error;
  }

  const achievementsAwarded = await awardAchievementsSafely({
    userId: request.user._id,
    location,
    checkInId: checkIn._id,
  });

  response.status(201).json({
    data: checkIn,
    achievementsAwarded: serializeAwards(achievementsAwarded),
  });
}
