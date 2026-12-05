import { Router } from 'express';
import {
  acceptLegalDocuments,
  getLegalDocument,
  getMyLegalStatus,
  listLegalDocuments,
} from './legalController.js';
import { authenticate } from '../../middlewares/auth.js';
import { requireTrustedOrigin } from '../../middlewares/origin.js';
import { consentLimiter } from '../../middlewares/rateLimiters.js';

const router = Router();

router.get('/documents', listLegalDocuments);
router.get('/documents/:slug', getLegalDocument);
router.get('/status', authenticate, getMyLegalStatus);
router.post(
  '/accept',
  requireTrustedOrigin,
  authenticate,
  consentLimiter,
  acceptLegalDocuments,
);

export default router;
