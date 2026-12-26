
import test from 'node:test';
import assert from 'node:assert/strict';

import { validateImageContent } from './upload.js';

function createResponse() {
  const res = {
    statusCode: null,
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

  return res;
}

function createImage(type) {
  if (type === 'image/jpeg') {
    return Buffer.from([0xff, 0xd8, 0xff, 0xdb]);
  }

  if (type === 'image/png') {
    return Buffer.from([
      137, 80, 78, 71, 13, 10, 26, 10
    ]);
  }

  if (type === 'image/webp') {
    const buffer = Buffer.alloc(12);
    buffer.write('RIFF', 0);
    buffer.write('WEBP', 8);
    return buffer;
  }

  return Buffer.from('not an image');
}

function runMiddleware(req) {
  const res = createResponse();
  let nextCalled = false;

  validateImageContent(req, res, () => {
    nextCalled = true;
  });

  return { res, nextCalled };
}

for (const type of [
  'image/jpeg',
  'image/png',
  'image/webp'
]) {
  test(`accepts genuine ${type} image`, () => {
    const { nextCalled, res } = runMiddleware({
      files: [{
        mimetype: type,
        buffer: createImage(type)
      }]
    });

    assert.equal(nextCalled, true);
    assert.equal(res.statusCode, null);
  });
}

test('rejects a fake image with a JPG MIME type', () => {
  const { nextCalled, res } = runMiddleware({
    files: [{
      mimetype: 'image/jpeg',
      buffer: createImage('invalid')
    }]
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /Invalid image file/i);
});

test('rejects a mismatched image MIME type', () => {
  const { nextCalled, res } = runMiddleware({
    files: [{
      mimetype: 'image/jpeg',
      buffer: createImage('image/png')
    }]
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
});

test('supports single-file uploads', () => {
  const { nextCalled, res } = runMiddleware({
    file: {
      mimetype: 'image/png',
      buffer: createImage('image/png')
    }
  });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, null);
});

test('allows requests without uploaded files', () => {
  const { nextCalled, res } = runMiddleware({});

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, null);
});
