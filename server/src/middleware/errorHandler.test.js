
import test from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from './errorHandler.js';

function runErrorHandler(error) {
  const res = {
    statusCode: null,
    body: null,
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };

  let nextError = null;

  errorHandler(error, {
    method: 'POST',
    path: '/api/test'
  }, res, (nextErr) => {
    nextError = nextErr;
  });

  return { res, nextError };
}

test('returns 413 for oversized uploads', () => {
  const error = new Error('File too large');
  error.name = 'MulterError';
  error.code = 'LIMIT_FILE_SIZE';

  const { res } = runErrorHandler(error);

  assert.equal(res.statusCode, 413);
  assert.match(res.body.message, /5 MB/i);
});

test('returns 400 when too many files are uploaded', () => {
  const error = new Error('Too many files');
  error.name = 'MulterError';
  error.code = 'LIMIT_FILE_COUNT';

  const { res } = runErrorHandler(error);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /maximum of 5/i);
});

test('returns 413 for oversized request bodies', () => {
  const error = new Error('Payload too large');
  error.type = 'entity.too.large';

  const { res } = runErrorHandler(error);

  assert.equal(res.statusCode, 413);
});

test('returns 400 for invalid JSON', () => {
  const error = new SyntaxError('Unexpected token');
  error.body = '{invalid}';

  const { res } = runErrorHandler(error);

  assert.equal(res.statusCode, 400);
});

test('hides internal server error details', () => {
  const error = new Error('Database password leaked');

  const { res } = runErrorHandler(error);

  assert.equal(res.statusCode, 500);
  assert.equal(
    res.body.message,
    'Something went wrong on the server.'
  );
  assert.equal(
    JSON.stringify(res.body).includes('Database password'),
    false
  );
});

test('passes errors onward if headers were already sent', () => {
  const error = new Error('Already sent');

  const res = { headersSent: true };
  let receivedError;

  errorHandler(error, {}, res, (nextError) => {
    receivedError = nextError;
  });

  assert.equal(receivedError, error);
});
