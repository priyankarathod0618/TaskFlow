
import { Router } from 'express';

import {
  deleteAccount,
  deactivateAccount
} from '../controllers/accountController.js';

import {
  register,
  login,
  me,
  forgotPassword,
  resetPassword,
  changePassword,
  reactivateAccount
} from '../controllers/authController.js';

import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));
router.post('/reactivate', asyncHandler(reactivateAccount));

router.get('/me', requireAuth, asyncHandler(me));

router.post(
  '/deactivate',
  requireAuth,
  asyncHandler(deactivateAccount)
);

router.delete(
  '/account',
  requireAuth,
  asyncHandler(deleteAccount)
);

router.post('/forgot-password', asyncHandler(forgotPassword));
router.post('/reset-password', asyncHandler(resetPassword));

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(changePassword)
);

export default router;
