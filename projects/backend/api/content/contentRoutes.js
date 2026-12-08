import { Router } from 'express';
import {
  createContentController,
  getContentController,
  getContentTargetController,
  listContentController,
  listContentTargetsController,
  reviewContentController,
  submitContentController,
  updateContentController,
} from './contentController.js';
import { authenticate } from '../../middlewares/auth.js';
import { requireAnyCapability } from '../../microservices/authorizationService.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requireAnyCapability('content.edit', 'content.review'),
  listContentController,
);

router.get(
  '/targets',
  requireAnyCapability('content.edit'),
  listContentTargetsController,
);

router.get(
  '/targets/:id',
  requireAnyCapability('content.edit'),
  getContentTargetController,
);

router.get(
  '/:id',
  requireAnyCapability('content.edit', 'content.review'),
  getContentController,
);

router.post(
  '/',
  requireAnyCapability('content.edit'),
  createContentController,
);

router.patch(
  '/:id',
  requireAnyCapability('content.edit'),
  updateContentController,
);

router.post(
  '/:id/submit',
  requireAnyCapability('content.edit'),
  submitContentController,
);

router.post(
  '/:id/review',
  requireAnyCapability('content.review'),
  reviewContentController,
);

export default router;
