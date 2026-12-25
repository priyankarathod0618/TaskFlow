
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { Issue } from '../models/Issue.js';
import { Milestone } from '../models/Milestone.js';
import { TimeEntry } from '../models/TimeEntry.js';
import { Timesheet } from '../models/Timesheet.js';
import { Notification } from '../models/Notification.js';
import { WorkspaceInvitation } from '../models/WorkspaceInvitation.js';
import { WorkspaceMessage } from '../models/WorkspaceMessage.js';

export async function deleteAccount(req, res) {
  const { password, confirmPassword, confirmation } = req.body || {};

  if (
    typeof password !== 'string' ||
    !password ||
    typeof confirmPassword !== 'string' ||
    !confirmPassword ||
    password !== confirmPassword ||
    confirmation !== 'DELETE'
  ) {
    return res.status(400).json({
      message: 'Enter matching passwords and type DELETE to confirm.'
    });
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const user = await User.findById(req.user._id)
        .select('+passwordHash')
        .session(session);

      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        throw Object.assign(
          new Error('Your password is incorrect.'),
          { status: 400 }
        );
      }

      const ownedWorkspaces = await Workspace.find({
        owner: user._id
      }).session(session);

      // Never delete a workspace containing other members.
      const blocked = ownedWorkspaces.find(workspace =>
        workspace.members.some(
          member => String(member.user?._id || member.user) !== String(user._id)
        )
      );

      if (blocked) {
        throw Object.assign(
          new Error(
            `Transfer ownership of "${blocked.name}" or remove its other members before deleting your account.`
          ),
          { status: 409 }
        );
      }

      const ownedIds = ownedWorkspaces.map(workspace => workspace._id);
      const sharedWorkspaceFilter = {
        workspace: { $nin: ownedIds }
      };

      // Delete all records belonging exclusively to owned workspaces.
      if (ownedIds.length) {
        await Task.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await Issue.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await Milestone.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await TimeEntry.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await Timesheet.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await Project.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await Notification.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await WorkspaceInvitation.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await WorkspaceMessage.deleteMany(
          { workspace: { $in: ownedIds } },
          { session }
        );

        await Workspace.deleteMany(
          { _id: { $in: ownedIds } },
          { session }
        );
      }

      // Remove membership from workspaces owned by other users.
      await Workspace.updateMany(
        {
          owner: { $ne: user._id },
          'members.user': user._id
        },
        {
          $pull: {
            members: { user: user._id }
          }
        },
        { session }
      );

      // Clear task assignments and reporter references.
      await Task.updateMany(
        {
          ...sharedWorkspaceFilter,
          assignee: user._id
        },
        { $set: { assignee: null } },
        { session }
      );

      await Task.updateMany(
        {
          ...sharedWorkspaceFilter,
          reporter: user._id
        },
        { $set: { reporter: null } },
        { session }
      );

      // Remove comments authored by this user.
      await Task.updateMany(
        {
          ...sharedWorkspaceFilter,
          'comments.author': user._id
        },
        {
          $pull: {
            comments: { author: user._id }
          }
        },
        { session }
      );

      // Preserve activity history but anonymize the actor.
      await Task.updateMany(
        {
          ...sharedWorkspaceFilter,
          'activity.actor': user._id
        },
        {
          $set: {
            'activity.$[entry].actor': null
          }
        },
        {
          session,
          arrayFilters: [
            { 'entry.actor': user._id }
          ]
        }
      );

      // Clear issue assignments and reporter references.
      await Issue.updateMany(
        {
          ...sharedWorkspaceFilter,
          assignee: user._id
        },
        { $set: { assignee: null } },
        { session }
      );

      await Issue.updateMany(
        {
          ...sharedWorkspaceFilter,
          reporter: user._id
        },
        { $set: { reporter: null } },
        { session }
      );

      // Preserve shared projects but remove ownership references.
      await Project.updateMany(
        {
          ...sharedWorkspaceFilter,
          owner: user._id
        },
        {
          $unset: { owner: 1 }
        },
        { session }
      );

      // Remove messages authored by this user.
      await WorkspaceMessage.deleteMany(
        {
          ...sharedWorkspaceFilter,
          author: user._id
        },
        { session }
      );

      // Remove mentions of this user from remaining messages.
      await WorkspaceMessage.updateMany(
        {
          ...sharedWorkspaceFilter,
          mentions: user._id
        },
        {
          $pull: {
            mentions: user._id
          }
        },
        { session }
      );

      // Delete only this user's time entries and timesheets.
      await TimeEntry.deleteMany(
        { user: user._id },
        { session }
      );

      await Timesheet.deleteMany(
        { user: user._id },
        { session }
      );

      // Clear reviewer references in other members' timesheets.
      await Timesheet.updateMany(
        {
          ...sharedWorkspaceFilter,
          reviewedBy: user._id
        },
        {
          $set: { reviewedBy: null }
        },
        { session }
      );

      // Preserve timesheet history but anonymize the actor.
      await Timesheet.updateMany(
        {
          ...sharedWorkspaceFilter,
          'history.actor': user._id
        },
        {
          $set: {
            'history.$[entry].actor': null
          }
        },
        {
          session,
          arrayFilters: [
            { 'entry.actor': user._id }
          ]
        }
      );

      // Remove invitations created by this user.
      await WorkspaceInvitation.deleteMany(
        { invitedBy: user._id },
        { session }
      );

      // Delete notifications received by this user.
      await Notification.deleteMany(
        { user: user._id },
        { session }
      );

      // Preserve other users' notifications but clear actor references.
      await Notification.updateMany(
        { actor: user._id },
        {
          $set: { actor: null }
        },
        { session }
      );

      // Finally remove the account.
      await User.deleteOne(
        { _id: user._id },
        { session }
      );
    });

    return res.json({
      message: 'Your account has been permanently deleted.'
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        message: error.message
      });
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

export async function deactivateAccount(req, res) {
  const { password, confirmPassword } = req.body || {};

  if (
    typeof password !== 'string' ||
    !password ||
    typeof confirmPassword !== 'string' ||
    !confirmPassword ||
    password !== confirmPassword
  ) {
    return res.status(400).json({
      message: 'Both password fields must match.'
    });
  }

  const user = await User.findById(req.user._id)
    .select('+passwordHash');

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(400).json({
      message: 'Your password is incorrect.'
    });
  }

  user.isDeactivated = true;
  user.deactivatedAt = new Date();
  user.tokenVersion = (user.tokenVersion || 0) + 1;

  await user.save();

  return res.json({
    message: 'Your account has been deactivated.'
  });
}
