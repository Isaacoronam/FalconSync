import { Router } from 'express';
import {
  getHeritageAssetController,
  listHeritageAssetVersionsController,
  listHeritageAssetsController,
  updateHeritageAssetController,
} from './heritageAssetController.js';
import { authenticate } from '../../middlewares/auth.js';
import { requireAnyCapability } from '../../microservices/authorizationService.js';

const router = Router();

router.get('/', listHeritageAssetsController);

router.get(
  '/:id/versions',
  authenticate,
  requireAnyCapability('asset.edit', 'audit.read'),
  listHeritageAssetVersionsController,
);

router.get('/:id', getHeritageAssetController);

router.patch(
  '/:id',
  authenticate,
  requireAnyCapability('asset.edit'),
  updateHeritageAssetController,
);

export default router;
