import mongoose from 'mongoose';
import { config } from '../helpers/env.js';

const SERVER_SELECTION_TIMEOUT_MS = 5000;
const DATABASE_ERROR_NAMES = new Set([
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNotConnectedError',
  'MongooseServerSelectionError',
]);
const DATABASE_ERROR_PATTERN =
  /before initial connection|buffering timed out|Client must be connected|server selection/i;

let listenersRegistered = false;

mongoose.set('strictQuery', true);

function registerConnectionListeners() {
  if (listenersRegistered) {
    return;
  }

  listenersRegistered = true;
  const connection = mongoose.connection;

  connection.on('connected', () => {
    console.log('[FalconSync] MongoDB conectado.');
  });

  connection.on('disconnected', () => {
    console.warn(
      '[FalconSync] MongoDB desconectado. La API sigue en línea; las rutas que dependen de la base responderán 503 hasta que vuelva la conexión.',
    );
  });

  connection.on('reconnected', () => {
    console.log('[FalconSync] MongoDB reconectado.');
  });

  connection.on('error', (error) => {
    console.error(
      '[FalconSync] Error de conexión con MongoDB:',
      error?.message ?? error,
    );
  });
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export function isDatabaseUnavailableError(error) {
  if (!error) {
    return false;
  }

  if (DATABASE_ERROR_NAMES.has(error.name)) {
    return true;
  }

  const message = typeof error.message === 'string' ? error.message : '';

  if (DATABASE_ERROR_PATTERN.test(message)) {
    return true;
  }

  return !isDatabaseReady() && /ECONNREFUSED|ECONNRESET/i.test(message);
}

export async function connectDB(uri = config.mongoUri) {
  registerConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  });

  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
