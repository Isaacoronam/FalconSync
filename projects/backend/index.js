import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './helpers/env.js';
import { isDatabaseReady } from './databases/db.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { databaseGuard } from './middlewares/databaseGuard.js';
import { globalLimiter } from './middlewares/rateLimiters.js';
import { requestContext } from './middlewares/requestContext.js';
import adminRoutes from './api/admin/adminRoutes.js';
import adminPanoramaRoutes from './api/admin/adminPanoramaRoutes.js';
import adventureRoutes from './api/adventures/adventureRoutes.js';
import assistantRoutes from './api/assistant/assistantRoutes.js';
import authRoutes from './api/auth/authRoutes.js';
import checkInRoutes from './api/check-ins/checkInRoutes.js';
import channelRoutes from './api/channels/telegramRoutes.js';
import conservationRoutes from './api/conservation/conservationRoutes.js';
import contentRoutes from './api/content/contentRoutes.js';
import evidenceRoutes from './api/evidence/evidenceRoutes.js';
import heritageAssetRoutes from './api/heritage-assets/heritageAssetRoutes.js';
import historicalReportRoutes from './api/historical-reports/historicalReportRoutes.js';
import locationRoutes from './api/locations/locationRoutes.js';
import panoramaRoutes from './api/panoramas/panoramaRoutes.js';
import realtimeRoutes from './api/realtime/realtimeRoutes.js';
import sourceRoutes from './api/sources/sourceRoutes.js';
import uploadsRoutes from './api/uploads/uploadsRoutes.js';
import profileRoutes from './api/users/profileRoutes.js';
import legalRoutes from './api/legal/legalRoutes.js';
import adminLegalRoutes from './api/admin/adminLegalRoutes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestContext());

  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
    }),
  );
  app.use('/api', globalLimiter);
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_request, response) => {
    const connected = isDatabaseReady();

    if (!connected) {
      response.set('Retry-After', '5');
    }

    response.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'degraded',
      database: connected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.use(config.uploads.publicPrefix, uploadsRoutes);
  app.use(config.uploads.publicPrefix, notFoundHandler);
  app.use('/api', databaseGuard);

  app.use('/api/auth', authRoutes);
  app.use('/api/legal', legalRoutes);
  app.use('/api/admin/legal', adminLegalRoutes);
  app.use('/api/admin/panoramas', adminPanoramaRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/adventures', adventureRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/check-ins', checkInRoutes);
  app.use('/api/channels', channelRoutes);
  app.use('/api/content', contentRoutes);
  app.use('/api/historical-reports', historicalReportRoutes);
  app.use('/api/heritage-assets', heritageAssetRoutes);
  app.use('/api', conservationRoutes);
  app.use('/api/evidence', evidenceRoutes);
  app.use('/api/locations', locationRoutes);
  app.use('/api/panoramas', panoramaRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/realtime', realtimeRoutes);
  app.use('/api/sources', sourceRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
