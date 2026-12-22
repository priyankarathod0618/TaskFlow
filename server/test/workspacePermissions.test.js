
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  canInviteWorkspaceRole,
  canManageWorkspaceMemberRole,
  canRemoveWorkspaceMember,
  canEditWorkspaceRecord,
  isWorkspaceManager
} from '../src/utils/workspacePermissions.js';

test('only owners and admins are workspace managers', () => {
  assert.equal(isWorkspaceManager('owner'), true);
  assert.equal(isWorkspaceManager('admin'), true);
  assert.equal(isWorkspaceManager('member'), false);
  assert.equal(isWorkspaceManager('viewer'), false);
});

test('owner can invite admins, members, and viewers', () => {
  assert.equal(canInviteWorkspaceRole('owner', 'admin'), true);
  assert.equal(canInviteWorkspaceRole('owner', 'member'), true);
  assert.equal(canInviteWorkspaceRole('owner', 'viewer'), true);
});

test('admin cannot invite another admin or an owner', () => {
  assert.equal(canInviteWorkspaceRole('admin', 'admin'), false);
  assert.equal(canInviteWorkspaceRole('admin', 'owner'), false);
});

test('admin can invite members and viewers', () => {
  assert.equal(canInviteWorkspaceRole('admin', 'member'), true);
  assert.equal(canInviteWorkspaceRole('admin', 'viewer'), true);
});

test('members and viewers cannot invite workspace members', () => {
  assert.equal(canInviteWorkspaceRole('member', 'viewer'), false);
  assert.equal(canInviteWorkspaceRole('viewer', 'member'), false);
});

test('owner can change non-owner member roles', () => {
  assert.equal(canManageWorkspaceMemberRole('owner', 'member', 'admin'), true);
  assert.equal(canManageWorkspaceMemberRole('owner', 'admin', 'viewer'), true);
});

test('workspace owner role cannot be changed', () => {
  assert.equal(canManageWorkspaceMemberRole('owner', 'owner', 'member'), false);
  assert.equal(canManageWorkspaceMemberRole('owner', 'member', 'owner'), false);
});

test('admin cannot manage another admin role', () => {
  assert.equal(canManageWorkspaceMemberRole('admin', 'admin', 'member'), false);
  assert.equal(canManageWorkspaceMemberRole('admin', 'member', 'admin'), false);
});

test('admin can change a regular member role', () => {
  assert.equal(canManageWorkspaceMemberRole('admin', 'member', 'viewer'), true);
  assert.equal(canManageWorkspaceMemberRole('admin', 'viewer', 'member'), true);
});

test('owner can remove non-owner members', () => {
  assert.equal(canRemoveWorkspaceMember('owner', 'admin'), true);
  assert.equal(canRemoveWorkspaceMember('owner', 'member'), true);
});

test('admin cannot remove another admin or the owner', () => {
  assert.equal(canRemoveWorkspaceMember('admin', 'admin'), false);
  assert.equal(canRemoveWorkspaceMember('admin', 'owner'), false);
});

test('admin can remove regular members and viewers', () => {
  assert.equal(canRemoveWorkspaceMember('admin', 'member'), true);
  assert.equal(canRemoveWorkspaceMember('admin', 'viewer'), true);
});

test('members cannot remove workspace members', () => {
  assert.equal(canRemoveWorkspaceMember('member', 'viewer'), false);
});

test('managers can edit any workspace record', () => {
  const record = { reporter: 'user-1', assignee: 'user-2' };

  assert.equal(canEditWorkspaceRecord('owner', 'user-3', record), true);
  assert.equal(canEditWorkspaceRecord('admin', 'user-3', record), true);
});

test('members can edit records they reported or are assigned', () => {
  const record = { reporter: 'user-1', assignee: 'user-2' };

  assert.equal(canEditWorkspaceRecord('member', 'user-1', record), true);
  assert.equal(canEditWorkspaceRecord('member', 'user-2', record), true);
});

test('members cannot edit unrelated records and viewers cannot edit records', () => {
  const record = { reporter: 'user-1', assignee: 'user-2' };

  assert.equal(canEditWorkspaceRecord('member', 'user-3', record), false);
  assert.equal(canEditWorkspaceRecord('viewer', 'user-1', record), false);
});
