
import { z } from 'zod';
import { Task } from '../models/Task.js';
import { TimeEntry } from '../models/TimeEntry.js';
import { Timesheet } from '../models/Timesheet.js';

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

export async function getMyWorkHistory(req, res) {
  const workspaceId = req.workspace._id;
  const userId = req.user._id;

  const [tasks, timeEntries, timesheets, workTotals] = await Promise.all([
    Task.find({
      workspace: workspaceId,
      $or: [
        { assignee: userId },
        { reporter: userId },
        { 'activity.actor': userId },
        { 'comments.author': userId }
      ]
    })
      .select('title status priority dueDate createdAt updatedAt assignee reporter activity comments')
      .populate('project', 'name code')
      .populate('assignee', 'name')
      .sort({ updatedAt: -1 })
      .limit(30)
      .lean(),

    TimeEntry.find({
      workspace: workspaceId,
      user: userId
    })
      .select('project task date hours note billable')
      .populate('project', 'name code')
      .populate('task', 'title')
      .sort({ date: -1 })
      .limit(30)
      .lean(),

    Timesheet.find({
      workspace: workspaceId,
      user: userId
    })
      .select('weekStart weekEnd totalHours status submittedAt reviewedAt reviewNote')
      .sort({ weekStart: -1 })
      .limit(12)
      .lean(),

    TimeEntry.aggregate([
      {
        $match: {
          workspace: workspaceId,
          user: userId
        }
      },
      {
        $group: {
          _id: null,
          totalHours: { $sum: '$hours' },
          billableHours: {
            $sum: {
              $cond: ['$billable', '$hours', 0]
            }
          },
          entryCount: { $sum: 1 }
        }
      }
    ])
  ]);

  const activity = [];

  for (const task of tasks) {
    if (task.reporter && String(task.reporter) === String(userId)) {
      activity.push({
        id: `created-${task._id}`,
        type: 'task_created',
        title: 'Created a task',
        detail: task.title,
        date: task.createdAt,
        taskId: task._id,
        project: task.project?.name || ''
      });
    }

    for (const item of task.activity || []) {
      if (item.actor && String(item.actor) === String(userId)) {
        activity.push({
          id: `activity-${task._id}-${item.createdAt?.getTime?.() || activity.length}`,
          type: 'task_update',
          title: item.action || 'Updated a task',
          detail: item.detail || task.title,
          date: item.createdAt,
          taskId: task._id,
          project: task.project?.name || ''
        });
      }
    }

    for (const comment of task.comments || []) {
      if (comment.author && String(comment.author) === String(userId)) {
        activity.push({
          id: `comment-${task._id}-${comment._id || comment.createdAt?.getTime?.()}`,
          type: 'comment',
          title: 'Commented on a task',
          detail: comment.body,
          date: comment.createdAt,
          taskId: task._id,
          project: task.project?.name || ''
        });
      }
    }
  }

  for (const entry of timeEntries) {
    activity.push({
      id: `time-${entry._id}`,
      type: 'time_logged',
      title: `Logged ${entry.hours} ${entry.hours === 1 ? 'hour' : 'hours'}`,
      detail: entry.task?.title || entry.project?.name || 'Work record',
      date: entry.date,
      project: entry.project?.name || ''
    });
  }

  activity.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

  const taskHistory = tasks.map(({ activity: _activity, comments: _comments, reporter: _reporter, ...task }) => task);

  res.json({
    workHistory: {
      tasks: taskHistory,
      timeEntries,
      timesheets,
      activity: activity.slice(0, 40),
      summary: {
        totalHours: workTotals[0]?.totalHours || 0,
        billableHours: workTotals[0]?.billableHours || 0,
        entryCount: workTotals[0]?.entryCount || 0
      }
    }
  });
}
