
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

const forgotPasswordMessage =
  'If an account exists with that email, a password reset link has been sent.';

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

function hashResetToken(token) {
  return createHash('sha256').update(token).digest('hex');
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

  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    return res.status(401).json({
      message: 'Email or password is incorrect.'
    });
  }

  await ensureWorkspace(user);

  res.json({
    token: issue(user),
    user: {
      id: user._id,
      name: user.name,
      email: user.email
    }
  });
}

export async function forgotPassword(req, res) {
  const input = forgotPasswordSchema.parse(req.body || {});
  const email = input.email.toLowerCase();

  const user = await User.findOne({ email });

  if (!user) {
    return res.json({ message: forgotPasswordMessage });
  }

  const token = randomBytes(32).toString('hex');

  user.passwordResetTokenHash = hashResetToken(token);
  user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);

  await user.save();

  try {
    if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.CLIENT_URL) {
      throw new Error('Password recovery email configuration is incomplete.');
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    const resetUrl = new URL(
      '/reset-password',
      process.env.CLIENT_URL.split(',')[0].trim()
    );

    resetUrl.searchParams.set('token', token);

    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: 'Reset your TaskFlow Pro password',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px">
          <h2>Reset your password</h2>
          <p>We received a request to reset your TaskFlow Pro password.</p>
          <p>
            <a href="${resetUrl.toString()}"
              style="display:inline-block;padding:12px 20px;background:#5b6ee1;color:white;text-decoration:none;border-radius:6px">
              Reset password
            </a>
          </p>
          <p>This link expires in 15 minutes and can only be used once.</p>
          <p>If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
      text: `Reset your TaskFlow Pro password using this link: ${resetUrl.toString()}. This link expires in 15 minutes and can only be used once.`
    });

    if (error) {
      throw new Error(error.message || 'Email delivery failed.');
    }
  } catch (error) {
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    await user.save();

    console.error('Password recovery email delivery failed:', error.message);
  }

  return res.json({ message: forgotPasswordMessage });
}

export async function resetPassword(req, res) {
  const input = resetPasswordSchema.parse(req.body || {});
  const tokenHash = hashResetToken(input.token);

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() }
  });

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
    message: 'Your password has been reset successfully. Please sign in.'
  });
}

export async function me(req, res) {
  res.json({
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
      createdAt: req.user.createdAt
    }
  });
}
