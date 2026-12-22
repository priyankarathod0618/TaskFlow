
import test from 'node:test';
import assert from 'node:assert/strict';

import { loadConfig } from '../src/config/env.js';

const ENV_KEYS = [
  'NODE_ENV',
  'MONGODB_URI',
  'JWT_SECRET',
  'CLIENT_URL',
  'PORT',
  'TRUST_PROXY'
];

function withEnv(overrides, callback) {
  const original = {};

  for (const key of ENV_KEYS) {
    original[key] = process.env[key];
    delete process.env[key];
  }

  Object.assign(process.env, overrides);

  try {
    return callback();
  } finally {
    for (const key of ENV_KEYS) {
      if (original[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = original[key];
      }
    }
  }
}

const validEnvironment = {
  NODE_ENV: 'development',
  MONGODB_URI: 'mongodb://localhost:27017/taskflow',
  JWT_SECRET: 'a'.repeat(40)
};

test('loadConfig uses development defaults', () => {
  withEnv(validEnvironment, () => {
    const config = loadConfig();

    assert.equal(config.nodeEnv, 'development');
    assert.equal(config.isProduction, false);
    assert.equal(config.port, 5000);
    assert.deepEqual(config.clientOrigins, []);
    assert.equal(config.trustProxy, false);
  });
});

test('loadConfig rejects missing MongoDB URI', () => {
  withEnv({
    NODE_ENV: 'development',
    JWT_SECRET: 'a'.repeat(40)
  }, () => {
    assert.throws(
      () => loadConfig(),
      /Missing required environment variable: MONGODB_URI/
    );
  });
});

test('loadConfig rejects missing JWT secret', () => {
  withEnv({
    NODE_ENV: 'development',
    MONGODB_URI: 'mongodb://localhost:27017/taskflow'
  }, () => {
    assert.throws(
      () => loadConfig(),
      /Missing required environment variable: JWT_SECRET/
    );
  });
});

test('loadConfig rejects JWT secrets shorter than 32 characters', () => {
  withEnv({
    ...validEnvironment,
    JWT_SECRET: 'short-secret'
  }, () => {
    assert.throws(
      () => loadConfig(),
      /JWT_SECRET must contain at least 32 characters/
    );
  });
});

test('production requires a frontend origin', () => {
  withEnv({
    ...validEnvironment,
    NODE_ENV: 'production'
  }, () => {
    assert.throws(
      () => loadConfig(),
      /CLIENT_URL must contain your deployed frontend origin/
    );
  });
});

test('loadConfig normalizes and deduplicates frontend origins', () => {
  withEnv({
    ...validEnvironment,
    CLIENT_URL: ' https://taskflow.example.com,https://taskflow.example.com/, http://localhost:5173 '
  }, () => {
    const config = loadConfig();

    assert.deepEqual(config.clientOrigins, [
      'https://taskflow.example.com',
      'http://localhost:5173'
    ]);
  });
});

test('loadConfig rejects frontend URLs containing paths', () => {
  withEnv({
    ...validEnvironment,
    CLIENT_URL: 'https://taskflow.example.com/dashboard'
  }, () => {
    assert.throws(
      () => loadConfig(),
      /exact http\(s\) origins without paths/
    );
  });
});

test('loadConfig rejects invalid frontend protocols', () => {
  withEnv({
    ...validEnvironment,
    CLIENT_URL: 'ftp://taskflow.example.com'
  }, () => {
    assert.throws(
      () => loadConfig(),
      /exact http\(s\) origins without paths/
    );
  });
});

test('loadConfig rejects invalid ports', () => {
  for (const port of ['0', '65536', '5000.5', 'invalid']) {
    withEnv({
      ...validEnvironment,
      PORT: port
    }, () => {
      assert.throws(
        () => loadConfig(),
        /PORT must be a valid integer/
      );
    });
  }
});

test('loadConfig accepts a valid custom port and trust proxy setting', () => {
  withEnv({
    ...validEnvironment,
    PORT: '8080',
    TRUST_PROXY: 'true'
  }, () => {
    const config = loadConfig();

    assert.equal(config.port, 8080);
    assert.equal(config.trustProxy, true);
  });
});
