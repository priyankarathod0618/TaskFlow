
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes, createHash } from 'node:crypto';
import { Resend } from 'resend';
import { z } from 'zod';
import { User } from '../models/User.js';
import { ensureWorkspace } from '../services/workspaceService.js';

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(100)
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(100)
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254)
});

const resetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/i),
  password: z.string().min(8).max(100)
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(100),
  newPassword: z.string().min(8).max(100)
});

function issue(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      ver: user.tokenVersion || 0
    },
    process.env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: '7d'
    }
  );
}

export async function register(req, res) {
  const input = registerSchema.parse(req.body || {});
  const email = input.email.toLowerCase();

  const existing = await User.findOne({ email }).select('_id');

  if (existing) {
    return res.status(409).json({
      message: 'An account with this email already exists.'
    });
  }

  try {
    const user = await User.create({
      name: input.name,
      email,
      passwordHash: await bcrypt.hash(input.password, 12)
    });

    await ensureWorkspace(user);

    res.status(201).json({
      token: issue(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      });
    }

    throw error;
  }
}

export async function login(req, res) {
  const input = loginSchema.parse(req.body || {});

  const user = await User.findOne({
    email: input.email.toLowerCase()
  }).select('+passwordHash');

  if (
    !user ||
    !(await bcrypt.compare(input.password, user.passwordHash))
  ) {
    return res.status(401).json({
      message: 'Email or password is incorrect.'
    });
  }

  if (user.isDeactivated) {
    return res.status(403).json({
      code: 'ACCOUNT_DEACTIVATED',
      message: 'This account is deactivated. Reactivate it to sign in.'
    });
  }

  await ensureWorkspace(user);

  return res.json({
    token: issue(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email
    }
  });
}

export async function reactivateAccount(req, res) {
  const input = loginSchema.parse(req.body || {});

  const user = await User.findOne({
    email: input.email.toLowerCase()
  }).select('+passwordHash');

  if (
    !user ||
    !(await bcrypt.compare(input.password, user.passwordHash))
  ) {
    return res.status(401).json({
      message: 'Email or password is incorrect.'
    });
  }

  if (!user.isDeactivated) {
    return res.status(400).json({
      message: 'This account is not deactivated.'
    });
  }

  user.isDeactivated = false;
  user.deactivatedAt = null;
  user.tokenVersion = (user.tokenVersion || 0) + 1;

  await user.save();
  await ensureWorkspace(user);

  return res.json({
    token: issue(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email
    },
    message: 'Your account has been reactivated.'
  });
}

export async function me(req, res) {
  const createdAt =
    req.user.createdAt || req.user._id.getTimestamp();

  return res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      title: req.user.title || 'Workspace member',
      bio: req.user.bio || '',
      location: req.user.location || '',
      website: req.user.website || '',
      avatarUrl: req.user.avatarUrl || '',
      avatarColor: req.user.avatarColor || '#5b6ee1',
      createdAt: createdAt.toISOString()
    }
  });
}

export async function forgotPassword(req, res) {
  const input = forgotPasswordSchema.parse(req.body || {});
  const email = input.email.toLowerCase();

  const genericMessage =
    'If an account exists with this email, a password reset link will be sent.';

  const user = await User.findOne({ email });

  if (!user) {
    return res.json({ message: genericMessage });
  }

  const token = randomBytes(32).toString('hex');

  user.passwordResetTokenHash = createHash('sha256')
    .update(token)
    .digest('hex');

  user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);

  await user.save();

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const resetUrl =
      `${process.env.CLIENT_URL}/reset-password?token=${token}`;

    await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: 'Reset your TaskFlow Pro password',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
          <h2>Reset your password</h2>
          <p>We received a request to reset your TaskFlow Pro password.</p>
          <p>
            <a href="${resetUrl}"
               style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px">
              Reset password
            </a>
          </p>
          <p>This link expires in 15 minutes.</p>
          <p>If you did not request this, you can ignore this email.</p>
        </div>
      `,
      text: `Reset your TaskFlow Pro password using this link: ${resetUrl}. This link expires in 15 minutes.`
    });
  } catch (error) {
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    await user.save();

    console.error('Password reset email delivery failed.');
  }

  return res.json({ message: genericMessage });
}

export async function resetPassword(req, res) {
  const input = resetPasswordSchema.parse(req.body || {});

  const tokenHash = createHash('sha256')
    .update(input.token)
    .digest('hex');

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() }
  }).select('+passwordResetTokenHash +passwordResetExpires +passwordHash');

  if (!user) {
    return res.status(400).json({
      message: 'This password reset link is invalid or has expired.'
    });
  }

  user.passwordHash = await bcrypt.hash(input.password, 12);
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  user.tokenVersion = (user.tokenVersion || 0) + 1;

  await user.save();

  return res.json({
    message: 'Password reset successfully. Please sign in again.'
  });
}

export async function changePassword(req, res) {
  const input = changePasswordSchema.parse(req.body || {});

  const user = await User.findById(req.user._id)
    .select('+passwordHash');

  if (
    !user ||
    !(await bcrypt.compare(input.currentPassword, user.passwordHash))
  ) {
    return res.status(400).json({
      message: 'Current password is incorrect.'
    });
  }

  if (input.currentPassword === input.newPassword) {
    return res.status(400).json({
      message: 'New password must be different from your current password.'
    });
  }

  user.passwordHash = await bcrypt.hash(input.newPassword, 12);
  user.tokenVersion = (user.tokenVersion || 0) + 1;

  await user.save();

  return res.json({
    message: 'Password changed successfully. Please sign in again.'
  });
}
