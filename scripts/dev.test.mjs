import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('Windows development uses the explicit database and never starts Docker when it is unreachable', { skip: process.platform !== 'win32' }, () => {
  const result = spawnSync(process.execPath, ['scripts/dev.mjs'], {
    env: { ...process.env, DATABASE_URL: 'postgres://test:test@127.0.0.1:1/test' },
    encoding: 'utf8', timeout: 15000,
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /postgres not reachable at 127\.0\.0\.1:1/);
  assert.doesNotMatch(result.stdout + result.stderr, /starting it with docker compose/);
});
