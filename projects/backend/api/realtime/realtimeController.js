import { issueRealtimeTicket } from '../../microservices/realtime/ticketService.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  unreadNotificationCount,
} from '../../microservices/realtime/notificationService.js';

export function issueRealtimeTicketController(request, response) {
  response.status(201).json({
    data: {
      ticket: issueRealtimeTicket(request.user),
      expiresIn: 60,
      socketPath: '/socket.io',
    },
  });
}

export async function listNotificationsController(request, response) {
  const result = await listNotifications(request.user._id, {
    cursor: request.query.cursor,
    limit: request.query.limit,
  });
  response.json(result);
}

export async function unreadCountController(request, response) {
  response.json({
    data: {
      unreadCount: await unreadNotificationCount(request.user._id),
    },
  });
}

export async function markReadController(request, response) {
  const updated = await markNotificationRead(
    request.user._id,
    request.params.id,
  );
  response.json({ data: { updated } });
}

export async function markAllReadController(request, response) {
  const updated = await markAllNotificationsRead(request.user._id);
  response.json({ data: { updated } });
}
