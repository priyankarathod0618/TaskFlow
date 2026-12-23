
import { z } from 'zod';
import { Task } from '../models/Task.js';

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  title: z.string().trim().max(100).default('Workspace member'),
  bio: z.string().trim().max(500).default(''),
  location: z.string().trim().max(120).default(''),
  website: z.string().trim().max(250).default(''),
  avatarUrl: z.string().trim().max(1000).default('')
}).strict();

function publicProfile(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    title: user.title,
    bio: user.bio || '',
    location: user.location || '',
    website: user.website || '',
    avatarUrl: user.avatarUrl || '',
    avatarColor: user.avatarColor,
    createdAt: user.createdAt
  };
}

export async function getMyProfile(req, res) {
  res.json({ profile: publicProfile(req.user) });
}

export async function updateMyProfile(req, res) {
  const input = profileSchema.parse(req.body || {});

  if (input.website) {
    try {
      const url = new URL(input.website);
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Invalid protocol');
      }
    } catch {
      return res.status(400).json({
        message: 'Enter a valid website URL starting with https:// or http://.'
      });
    }
  }

  if (input.avatarUrl) {
    try {
      const url = new URL(input.avatarUrl);
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Invalid protocol');
      }
    } catch {
      return res.status(400).json({
        message: 'Profile photo must use a valid HTTP or HTTPS URL.'
      });
    }
  }

  Object.assign(req.user, input);
  await req.user.save();

  res.json({
    message: 'Profile updated successfully.',
    profile: publicProfile(req.user)
  });
}

export async function getMyTaskStats(req, res) {
  const userId = req.user._id;
  const workspaceId = req.workspace._id;
  const now = new Date();

  const baseFilter = {
    workspace: workspaceId,
    assignee: userId
  };

  const [
    totalTasks,
    completedTasks,
    inProgressTasks,
    pendingTasks,
    overdueTasks
  ] = await Promise.all([
    Task.countDocuments(baseFilter),

    Task.countDocuments({
      ...baseFilter,
      status: 'Done'
    }),

    Task.countDocuments({
      ...baseFilter,
      status: { $in: ['In progress', 'In review'] }
    }),

    Task.countDocuments({
      ...baseFilter,
      status: { $in: ['Backlog', 'To do'] }
    }),

    Task.countDocuments({
      ...baseFilter,
      dueDate: { $lt: now, $ne: null },
      status: { $ne: 'Done' }
    })
  ]);

  const completionRate = totalTasks === 0
    ? 0
    : Math.round((completedTasks / totalTasks) * 100);

  res.json({
    stats: {
      totalTasks,
      completedTasks,
      inProgressTasks,
      pendingTasks,
      overdueTasks,
      completionRate
    }
  });
}
