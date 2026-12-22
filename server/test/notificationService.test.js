
import test from 'node:test';
import assert from 'node:assert/strict';

import { Notification } from '../src/models/Notification.js';
import {
  createNotification,
  createNotifications,
  notifyWorkspaceMembers,
  notifyWorkspaceManagers
} from '../src/services/notificationService.js';

test('createNotification saves a trimmed notification message', async (t) => {
  let savedDocument;

  t.mock.method(Notification, 'create', async (document) => {
    savedDocument = document;
    return document;
  });

  await createNotification({
    userId: 'user-1',
    workspaceId: 'workspace-1',
    message: '  Task assigned to you  ',
    link: '/tasks/task-1'
  });

  assert.equal(savedDocument.user, 'user-1');
  assert.equal(savedDocument.workspace, 'workspace-1');
  assert.equal(savedDocument.message, 'Task assigned to you');
  assert.equal(savedDocument.link, '/tasks/task-1');
});

test('createNotification rejects missing user or workspace', async () => {
  await assert.rejects(
    createNotification({
      workspaceId: 'workspace-1',
      message: 'Test'
    }),
    /A user and workspace are required/
  );

  await assert.rejects(
    createNotification({
      userId: 'user-1',
      message: 'Test'
    }),
    /A user and workspace are required/
  );
});

test('createNotification rejects an empty message', async () => {
  await assert.rejects(
    createNotification({
      userId: 'user-1',
      workspaceId: 'workspace-1',
      message: '   '
    }),
    /Notification message cannot be empty/
  );
});

test('createNotifications removes duplicate and excluded recipients', async (t) => {
  let savedDocuments;

  t.mock.method(Notification, 'insertMany', async (documents) => {
    savedDocuments = documents;
    return documents;
  });

  await createNotifications({
    userIds: [
      'user-1',
      'user-2',
      'user-1',
      { _id: 'user-3' }
    ],
    workspaceId: 'workspace-1',
    message: 'Project updated',
    excludeUserIds: ['user-2']
  });

  assert.deepEqual(
    savedDocuments.map(document => document.user),
    ['user-1', 'user-3']
  );

  assert.equal(savedDocuments.length, 2);
  assert.equal(savedDocuments[0].workspace, 'workspace-1');
  assert.equal(savedDocuments[0].message, 'Project updated');
});

test('createNotifications returns an empty array when there are no recipients', async () => {
  const result = await createNotifications({
    userIds: [],
    workspaceId: 'workspace-1',
    message: 'Project updated'
  });

  assert.deepEqual(result, []);
});

test('notifyWorkspaceMembers filters roles and excludes the actor', async (t) => {
  let savedDocuments;

  t.mock.method(Notification, 'insertMany', async (documents) => {
    savedDocuments = documents;
    return documents;
  });

  await notifyWorkspaceMembers({
    workspace: {
      _id: 'workspace-1',
      members: [
        { user: 'owner-1', role: 'owner' },
        { user: 'admin-1', role: 'admin' },
        { user: 'member-1', role: 'member' },
        { user: 'viewer-1', role: 'viewer' }
      ]
    },
    actorId: 'owner-1',
    message: 'A new task was created',
    roles: ['owner', 'admin', 'member']
  });

  assert.deepEqual(
    savedDocuments.map(document => document.user),
    ['admin-1', 'member-1']
  );
});

test('notifyWorkspaceManagers sends notifications only to owners and admins', async (t) => {
  let savedDocuments;

  t.mock.method(Notification, 'insertMany', async (documents) => {
    savedDocuments = documents;
    return documents;
  });

  await notifyWorkspaceManagers({
    workspace: {
      _id: 'workspace-1',
      members: [
        { user: 'owner-1', role: 'owner' },
        { user: 'admin-1', role: 'admin' },
        { user: 'member-1', role: 'member' },
        { user: 'viewer-1', role: 'viewer' }
      ]
    },
    actorId: 'member-1',
    message: 'A new issue was reported'
  });

  assert.deepEqual(
    savedDocuments.map(document => document.user),
    ['owner-1', 'admin-1']
  );
});
