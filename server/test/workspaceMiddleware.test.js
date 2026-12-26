
import 'dotenv/config';
import dns from 'node:dns';
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

import { Workspace } from '../src/models/Workspace.js';
import { attachWorkspace } from '../src/middleware/workspace.js';

dns.setServers(['8.8.8.8', '1.1.1.1']);

const TEST_URI = process.env.TEST_MONGODB_URI;

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
}

test('workspace middleware enforces membership and owner identity', {
  skip: !TEST_URI
}, async () => {
  await mongoose.connect(TEST_URI);

  const ownerId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const outsiderId = new mongoose.Types.ObjectId();

  let workspace;

  try {
    workspace = await Workspace.create({
      name: `Access Test ${randomUUID()}`,
      owner: ownerId,
      members: [
        { user: ownerId, role: 'admin' },
        { user: memberId, role: 'member' }
      ]
    });

    // An active member should get access.
    const memberReq = {
      user: { _id: memberId },
      get: () => String(workspace._id)
    };

    const memberRes = createResponse();
    let memberNextCalled = false;

    await attachWorkspace(
      memberReq,
      memberRes,
      () => {
        memberNextCalled = true;
      }
    );

    assert.equal(memberNextCalled, true);
    assert.equal(memberReq.workspaceRole, 'member');

    // The actual workspace owner must be treated as owner,
    // even if the stored membership role is incorrect.
    const ownerReq = {
      user: { _id: ownerId },
      get: () => String(workspace._id)
    };

    const ownerRes = createResponse();
    let ownerNextCalled = false;

    await attachWorkspace(
      ownerReq,
      ownerRes,
      () => {
        ownerNextCalled = true;
      }
    );

    assert.equal(ownerNextCalled, true);
    assert.equal(ownerReq.workspaceRole, 'owner');

    // A non-member must be denied.
    const outsiderReq = {
      user: { _id: outsiderId },
      get: () => String(workspace._id)
    };

    const outsiderRes = createResponse();

    await attachWorkspace(
      outsiderReq,
      outsiderRes,
      () => assert.fail('Outsider must not get access.')
    );

    assert.equal(outsiderRes.statusCode, 403);

    // Invalid workspace IDs must be rejected.
    const invalidReq = {
      user: { _id: memberId },
      get: () => 'invalid-id'
    };

    const invalidRes = createResponse();

    await attachWorkspace(
      invalidReq,
      invalidRes,
      () => assert.fail('Invalid workspace ID must be rejected.')
    );

    assert.equal(invalidRes.statusCode, 400);
  } finally {
    if (workspace) {
      await Workspace.deleteOne({ _id: workspace._id });
    }

    await mongoose.disconnect();
  }
});
