import { Router } from 'express';
import {
  createHistoricalReportController,
  getHistoricalReportController,
  listHistoricalReportsController,
  reviewHistoricalReportController,
  updateHistoricalReportController,
} from './historicalReportController.js';
import { authenticate } from '../../middlewares/auth.js';
import { requireAnyCapability } from '../../microservices/authorizationService.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requireAnyCapability('historical.report.create', 'historical.report.review'),
  listHistoricalReportsController,
);

router.get(
  '/:id',
  requireAnyCapability('historical.report.create', 'historical.report.review'),
  getHistoricalReportController,
);

router.post(
  '/',
  requireAnyCapability('historical.report.create'),
  createHistoricalReportController,
);

router.patch(
  '/:id',
  requireAnyCapability('historical.report.create'),
  updateHistoricalReportController,
);

router.post(
  '/:id/review',
  requireAnyCapability('historical.report.review'),
  reviewHistoricalReportController,
);

export default router;
