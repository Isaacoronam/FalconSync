import net from 'node:net';
import { createServer } from 'node:http';
import { createApp } from '../index.js';
import { connectDB, disconnectDB } from '../databases/db.js';
import { config } from '../helpers/env.js';
import { ensureLegalDocuments } from '../microservices/legal/legalService.js';
import {
  closeRealtimeServer,
  createRealtimeServer,
} from '../microservices/realtime/socketServer.js';

function isPortInUse(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const finish = (inUse) => {
      socket.destroy();
      resolve(inUse);
    };

    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(1000, () => finish(false));
  });
}

function describeMailTransport() {
  if (config.mail.transport === 'smtp') {
    return `smtp (${config.mail.smtp.host}:${config.mail.smtp.port})`;
  }

  return `outbox de desarrollo (${config.mail.outboxFile}); no envía correos reales`;
}

async function connectDatabase() {
  try {
    await connectDB();
    await ensureLegalDocuments();
    console.log('[FalconSync] Base de datos lista.');
    return true;
  } catch (error) {
    console.error(
      '[FalconSync] MongoDB no está disponible:',
      error?.message ?? error,
    );
    return false;
  }
}

async function startServer() {
  if (await isPortInUse(config.port)) {
    throw new Error(
      `El puerto ${config.port} ya está en uso. Detén la instancia anterior antes de iniciar FalconSync.`,
    );
  }

  const DATABASE_RETRY_INITIAL_MS = 2000;
  const DATABASE_RETRY_MAX_MS = 30000;
  let databaseReady = await connectDatabase();
  let databaseRetry = null;
  let retryDelay = DATABASE_RETRY_INITIAL_MS;

  const scheduleDatabaseRetry = () => {
    if (databaseReady || databaseRetry) {
      return;
    }

    databaseRetry = setTimeout(async () => {
      databaseRetry = null;
      databaseReady = await connectDatabase();

      if (databaseReady) {
        console.log(
          '[FalconSync] La API ya puede acceder a la base de datos.',
        );
        return;
      }

      retryDelay = Math.min(retryDelay * 2, DATABASE_RETRY_MAX_MS);
      scheduleDatabaseRetry();
    }, retryDelay);
    databaseRetry.unref?.();
  };

  if (!databaseReady) {
    console.warn(
      `[FalconSync] La API arrancará en modo degradado y reintentará MongoDB en ${Math.round(retryDelay / 1000)} s.`,
    );
    scheduleDatabaseRetry();
  }

  const app = createApp();
  const server = createServer(app);
  createRealtimeServer(server);

  server.listen(config.port, () => {
    console.log(
      `[FalconSync] API escuchando en http://localhost:${config.port} (PID ${process.pid})`,
    );
    console.log(`[FalconSync] Correo: ${describeMailTransport()}`);
    console.log(`[FalconSync] URL pública de la web: ${config.app.publicWebUrl}`);
    console.log('[FalconSync] Socket.IO activo en /socket.io');

    if (!databaseReady) {
      console.warn(
        '[FalconSync] Base de datos no disponible: /api/health responderá 503 y las rutas con datos devolverán DATABASE_UNAVAILABLE.',
      );
    }
  });

  server.on('error', (error) => {
    console.error('[FalconSync] Error del servidor HTTP:', error.message);
    process.exit(1);
  });

  const shutdown = (signal) => {
    console.log(`[FalconSync] Cerrando por ${signal}...`);

    if (databaseRetry) {
      clearTimeout(databaseRetry);
      databaseRetry = null;
    }

    closeRealtimeServer();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });

    // Cierra keep-alive ociosos de inmediato y fuerza el resto tras 5 s para
    // que un reinicio no deje el puerto ocupado.
    server.closeIdleConnections?.();
    setTimeout(() => server.closeAllConnections?.(), 5000).unref();
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('[FalconSync] No se pudo iniciar la API:', error);
  process.exit(1);
});
