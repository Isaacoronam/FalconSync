import { Server } from 'socket.io';
import { config } from '../../helpers/env.js';
import { verifyRealtimeTicket } from './ticketService.js';

const MAX_CONNECTIONS_PER_USER = 5;

let io = null;
const connectionsByUser = new Map();

/**
 * Adjunta Socket.IO al servidor HTTP. En pruebas no se crea porque la app se
 * importa sin escuchar; la API y las notificaciones persistidas funcionan igual.
 */
export function createRealtimeServer(httpServer) {
  if (io) {
    return io;
  }

  io = new Server(httpServer, {
    path: '/socket.io',
    serveClient: false,
    cors: {
      origin: config.corsOrigins,
      credentials: true,
    },
    maxHttpBufferSize: 100_000,
    pingInterval: 25_000,
    pingTimeout: 20_000,
    connectTimeout: 10_000,
  });

  io.use(async (socket, next) => {
    try {
      socket.data.user = await verifyRealtimeTicket(
        socket.handshake.auth?.token,
      );
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    const activeConnections = connectionsByUser.get(user.id) ?? 0;

    if (activeConnections >= MAX_CONNECTIONS_PER_USER) {
      socket.disconnect(true);
      return;
    }

    connectionsByUser.set(user.id, activeConnections + 1);
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    socket.emit('realtime.ready', { userId: user.id, role: user.role });

    socket.on('disconnect', () => {
      const remaining = (connectionsByUser.get(user.id) ?? 1) - 1;

      if (remaining <= 0) {
        connectionsByUser.delete(user.id);
      } else {
        connectionsByUser.set(user.id, remaining);
      }
    });
  });

  return io;
}

export function emitNotificationToUser(userId, notification) {
  if (!io) {
    return false;
  }

  io.to(`user:${userId}`).emit('notification.created', notification);
  return true;
}

export function closeRealtimeServer() {
  if (!io) {
    return;
  }

  io.close();
  io = null;
  connectionsByUser.clear();
}
