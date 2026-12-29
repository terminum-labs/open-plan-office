// who gets in: only the page itself, from this computer
import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { open } from './office.mjs';
const ask = (O, p, headers) => new Promise((ok) => http.get({ port: O.port, host: '127.0.0.1', path: p, headers }, (r) => (r.resume(), ok(r))));
test('the door', async (t) => {
  const O = await open(t);
  await t.test('needs the key of this start', async () => {
    assert.equal((await O.raw('room', {}, { 'x-office-key': 'no' })).status, 403);
    assert.equal((await fetch(`${O.url}/api/events?key=no`)).status, 403);
  });
  await t.test('not from another site, nor under another name', async () => {
    assert.equal((await O.raw('room', {}, { origin: 'https://example.com' })).status, 403);
    assert.equal((await ask(O, '/', { host: 'example.com' })).statusCode, 403);
  });
  await t.test('nothing outside its own folder', async () => {
    for (const p of ['/../office.mjs', '/%2e%2e/office.mjs', '/..%2f..%2f..%2fetc/passwd', '/kokoro/../../state.json']) {
      assert.ok((await ask(O, p, { host: `localhost:${O.port}` })).statusCode >= 400, p);
    }
  });
  await t.test('nothing written in the office can run in the page', async () => {
    const csp = (await fetch(O.url)).headers.get('content-security-policy');
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
  });
  await t.test('files only from the folder somebody works in', async () => {
    const a = await O.hire('Ann');
    await assert.rejects(O.call('file', { id: a.id, path: '../home/state.json' }), /outside|there any more/);
  });
  await t.test('keys and conversations are never told to the page', async () => {
    await O.call('voice', { engine: 'eleven', which: 'eleven', key: 'secret-key-123' });
    assert.doesNotMatch(JSON.stringify(await O.call('room')), /secret-key-123|ses-/);
  });
});
