
import { Router } from 'express';

import {
  register,
  login,
  me,
  forgotPassword,
  resetPassword,
  changePassword
} from '../controllers/authController.js';

import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));

router.get('/me', requireAuth, asyncHandler(me));

router.post('/forgot-password', asyncHandler(forgotPassword));
router.post('/reset-password', asyncHandler(resetPassword));

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(changePassword)
);

export default router;
