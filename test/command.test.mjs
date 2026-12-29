// the command itself, as somebody new to it would use it
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { open } from './office.mjs';
const BIN = path.join(import.meta.dirname, '../bin/open-plan.mjs'),
  run = (args, env) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', timeout: 20000, env: { ...process.env, ...env } });
test('version, help, and what it does not know', () => {
  assert.match(run(['--version']).stdout, /^\d+\.\d+\.\d+\n$/);
  assert.match(run(['--help']).stdout, /open-plan check/);
  for (const a of [['dance'], ['--dance'], ['--port', '80'], ['--port', 'x'], ['--port', '4190']]) assert.equal(run(a).status, 1, a.join(' '));
});
test('a second start points to the first', async (t) => {
  const O = await open(t), r = run(['--no-open', '--port', '4999'], { OFFICE_HOME: O.home });
  assert.equal(r.status, 0);
  assert.match(r.stdout, new RegExp('already open: ' + O.url));
});
test('a port in use is said in plain words', async (t) => {
  const O = await open(t), r = run(['--no-open', '--port', String(O.port)], { OFFICE_HOME: O.dir });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Another program is using port \d+\. Try: open-plan --port \d+/);
});
