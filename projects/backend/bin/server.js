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

async function startServer() {
  await connectDB();
  await ensureLegalDocuments();

  if (await isPortInUse(config.port)) {
    throw new Error(
      `El puerto ${config.port} ya está en uso. Detén la instancia anterior antes de iniciar FalconSync.`,
    );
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
  });

  server.on('error', (error) => {
    console.error('[FalconSync] Error del servidor HTTP:', error.message);
    process.exit(1);
  });

  const shutdown = (signal) => {
    console.log(`[FalconSync] Cerrando por ${signal}...`);

    closeRealtimeServer();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });

    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('[FalconSync] No se pudo iniciar la API:', error);
  process.exit(1);
});
