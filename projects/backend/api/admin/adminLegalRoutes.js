import { Router } from 'express';
import {
  createAdminConsentAnchor,
  exportAdminConsentRecords,
  getAdminConsentCertificate,
  listAdminConsentAnchors,
  listAdminConsentRecords,
  verifyAdminConsentAnchor,
} from './adminLegalController.js';
import { authenticate, requireRole } from '../../middlewares/auth.js';

const router = Router();

router.use(authenticate, requireRole('admin'));

router.get('/consent-records', listAdminConsentRecords);
router.get('/consent-records/export', exportAdminConsentRecords);
router.get('/consent-records/:id/certificate', getAdminConsentCertificate);
router.get('/anchors', listAdminConsentAnchors);
router.post('/anchors', createAdminConsentAnchor);
router.get('/anchors/:id/verify', verifyAdminConsentAnchor);

export default router;
