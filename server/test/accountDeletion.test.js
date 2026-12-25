
import 'dotenv/config';
import dns from 'node:dns';
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { deleteAccount } from '../src/controllers/accountController.js';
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

test('permanently deletes an account and its exclusively owned workspace', {
  skip: !TEST_URI
}, async () => {
  assert.ok(
    !/\/taskflow(?:\?|$)/i.test(TEST_URI),
    'TEST_MONGODB_URI must point to a separate test database.'
  );

  await mongoose.connect(TEST_URI);

  const email = `deletion-test-${randomUUID()}@example.com`;
  const password = 'TestPassword123!';
  let user;

  try {
    user = await User.create({
      name: 'Deletion Test',
      email,
      passwordHash: await bcrypt.hash(password, 4)
    });

    const workspace = await Workspace.create({
      name: 'Deletion Test Workspace',
      owner: user._id,
      members: []
    });

    const req = {
      user: { _id: user._id },
      body: {
        password,
        confirmPassword: password,
        confirmation: 'DELETE'
      }
    };

    const res = createResponse();

    await deleteAccount(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /permanently deleted/i);

    const deletedUser = await User.findById(user._id);
    const deletedWorkspace = await Workspace.findById(workspace._id);

    assert.equal(deletedUser, null);
    assert.equal(deletedWorkspace, null);
  } finally {
    if (user) {
      await User.deleteOne({ _id: user._id });
      await Workspace.deleteMany({ owner: user._id });
    }

    await mongoose.disconnect();
  }
});

test('incorrect password does not delete the account', {
  skip: !TEST_URI
}, async () => {
  await mongoose.connect(TEST_URI);

  let user;

  try {
    const email = `wrong-password-${randomUUID()}@example.com`;

    user = await User.create({
      name: 'Password Test',
      email,
      passwordHash: await bcrypt.hash('CorrectPassword123!', 4)
    });

    const workspace = await Workspace.create({
      name: 'Password Protection Workspace',
      owner: user._id,
      members: []
    });

    const req = {
      user: { _id: user._id },
      body: {
        password: 'WrongPassword123!',
        confirmPassword: 'WrongPassword123!',
        confirmation: 'DELETE'
      }
    };

    const res = createResponse();

    await deleteAccount(req, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /password is incorrect/i);

    assert.ok(await User.findById(user._id));
    assert.ok(await Workspace.findById(workspace._id));
  } finally {
    if (user) {
      await Workspace.deleteMany({ owner: user._id });
      await User.deleteOne({ _id: user._id });
    }

    await mongoose.disconnect();
  }
});

test('blocks deletion when owned workspace has other members', {
  skip: !TEST_URI
}, async () => {
  await mongoose.connect(TEST_URI);

  let user;
  let otherUser;

  try {
    const suffix = randomUUID();

    user = await User.create({
      name: 'Workspace Owner Test',
      email: `owner-${suffix}@example.com`,
      passwordHash: await bcrypt.hash('TestPassword123!', 4)
    });

    otherUser = await User.create({
      name: 'Other Member Test',
      email: `member-${suffix}@example.com`,
      passwordHash: await bcrypt.hash('TestPassword123!', 4)
    });

    const workspace = await Workspace.create({
      name: 'Shared Workspace Protection Test',
      owner: user._id,
      members: [
        { user: otherUser._id, role: 'member' }
      ]
    });

    const req = {
      user: { _id: user._id },
      body: {
        password: 'TestPassword123!',
        confirmPassword: 'TestPassword123!',
        confirmation: 'DELETE'
      }
    };

    const res = createResponse();

    await deleteAccount(req, res);

    assert.equal(res.statusCode, 409);
    assert.match(res.body.message, /transfer ownership/i);

    assert.ok(await User.findById(user._id));
    assert.ok(await User.findById(otherUser._id));
    assert.ok(await Workspace.findById(workspace._id));
  } finally {
    if (user) {
      await Workspace.deleteMany({ owner: user._id });
      await User.deleteOne({ _id: user._id });
    }

    if (otherUser) {
      await User.deleteOne({ _id: otherUser._id });
    }

    await mongoose.disconnect();
  }
});
