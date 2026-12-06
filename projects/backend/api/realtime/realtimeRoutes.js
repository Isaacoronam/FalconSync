import { Router } from 'express';
import {
  issueRealtimeTicketController,
  listNotificationsController,
  markAllReadController,
  markReadController,
  unreadCountController,
} from './realtimeController.js';
import { authenticate } from '../../middlewares/auth.js';
import { requireAnyCapability } from '../../microservices/authorizationService.js';

const router = Router();

router.post(
  '/ticket',
  authenticate,
  requireAnyCapability('realtime.connect'),
  issueRealtimeTicketController,
);

router.get(
  '/notifications',
  authenticate,
  requireAnyCapability('notification.read.own'),
  listNotificationsController,
);

router.get(
  '/notifications/unread-count',
  authenticate,
  requireAnyCapability('notification.read.own'),
  unreadCountController,
);

router.post(
  '/notifications/read-all',
  authenticate,
  requireAnyCapability('notification.read.own'),
  markAllReadController,
);

router.patch(
  '/notifications/:id/read',
  authenticate,
  requireAnyCapability('notification.read.own'),
  markReadController,
);

export default router;
