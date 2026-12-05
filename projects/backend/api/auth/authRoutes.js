import { Router } from 'express';
import {
  changePassword,
  consent,
  deleteAccount,
  login,
  logout,
  me,
  refresh,
  register,
  resendVerification,
  verifyEmail,
} from './authController.js';
import { authenticate } from '../../middlewares/auth.js';
import { requireTrustedOrigin } from '../../middlewares/origin.js';
import {
  accountDeletionLimiter,
  consentLimiter,
  loginLimiter,
  passwordLimiter,
  refreshLimiter,
  registerLimiter,
  resendVerificationLimiter,
  verifyEmailLimiter,
} from '../../middlewares/rateLimiters.js';

const router = Router();

router.post('/register', requireTrustedOrigin, registerLimiter, register);
router.post(
  '/resend-verification',
  requireTrustedOrigin,
  resendVerificationLimiter,
  resendVerification,
);
router.post(
  '/verify-email',
  requireTrustedOrigin,
  verifyEmailLimiter,
  verifyEmail,
);
router.post('/consent', requireTrustedOrigin, consentLimiter, consent);
router.post('/login', requireTrustedOrigin, loginLimiter, login);
router.post('/refresh', requireTrustedOrigin, refreshLimiter, refresh);
router.post('/logout', requireTrustedOrigin, logout);
router.get('/me', authenticate, me);
router.post(
  '/change-password',
  authenticate,
  passwordLimiter,
  changePassword,
);
router.post(
  '/delete-account',
  authenticate,
  requireTrustedOrigin,
  accountDeletionLimiter,
  deleteAccount,
);

export default router;
