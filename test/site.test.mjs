// The public copy: only the page gets out, it says who hosts it, and it is honest about its people.
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { build } from '../site/build.mjs';
import { settings, site } from '../site/serve.mjs';
import { unshape } from '../web/unshape.js';

const root = new URL('../', import.meta.url);
let dir, made, server, base;
const logs = [];
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'open-plan-site-'));
  made = await build(join(dir, 'out'));
  server = await site(made.to, { env: { SITE_URL: 'https://office.example', SITE_OFFER: '<b>x</b>' }, log: (x) => logs.push(x), every: 50 });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  server?.closeAllConnections();
  server?.close();
  await rm(dir, { recursive: true, force: true });
});
/* fetch tidies an address before sending it; this sends it as written */
const raw = (path, o = {}) =>
  new Promise((ok, no) =>
    http.request(base, { path, ...o }, (r) => {
      const b = [];
      r.on('data', (c) => b.push(c)).on('end', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(b) }));
    }).on('error', no).end(o.body)
  );

test('the page carries the host, a description for posts, and the version', async () => {
  const r = await fetch(base), t = await r.text();
  assert.equal(r.status, 200);
  assert.match(t, /<script type="application\/json" id="host">/);
  assert.match(t, new RegExp(`<base href="/v/${made.v}/">`));
  assert.match(t, /property="og:url" content="https:\/\/office\.example\/"/);
  assert.match(t, /property="og:image" content="https:\/\/office\.example\/card\.jpg"/);
  assert.equal((await fetch(base + '/card.jpg')).headers.get('content-type'), 'image/jpeg');
  assert.equal(t.includes('<b>x</b>'), false, 'a setting must not become part of the page');
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
  assert.match(r.headers.get('content-security-policy'), /form-action https:\/\/www\.terminum\.ai;/);
});
test('files are kept for good, sent small, and still found by a page from before', async () => {
  const r = await raw(`/v/${made.v}/app.js`, { headers: { 'accept-encoding': 'gzip, br' } });
  assert.equal(r.headers['content-encoding'], 'br');
  assert.match(r.headers['cache-control'], /immutable/);
  const plain = await raw(`/v/${made.v}/app.js`), old = await raw('/v/0123456789ab/app.js');
  assert.equal(plain.headers['content-encoding'], undefined);
  assert.ok(r.body.length < plain.body.length / 3);
  assert.equal(old.status, 200);
  assert.equal(old.headers['cache-control'], 'no-store');
});
test('nothing outside the page can be reached', async () => {
  for (
    const p of [
      '/office.mjs',
      '/office/agents.mjs',
      `/v/${made.v}/../serve.mjs`,
      `/v/${made.v}/%2e%2e/version`,
      `/v/${made.v}/../../../../etc/passwd`,
      `/v/${made.v}/version`,
      '/version',
      '/.env',
      '/api/room',
      '/api/say',
      `/v/${made.v}/app.js.br`,
      '/%zz',
    ]
  ) {
    const r = await raw(p);
    assert.ok([400, 404].includes(r.status), `${p} answered ${r.status}`);
  }
  assert.equal((await raw('/', { method: 'POST' })).status, 405);
});
test('what goes online has the program only packed, never ready to run', async () => {
  const d = await readFile(new URL('Dockerfile', root), 'utf8'), online = d.slice(d.lastIndexOf('\nFROM '));
  assert.deepEqual([...online.matchAll(/^COPY (.+)$/gm)].map((m) => m[1]), ['site/serve.mjs ./', '--from=made /app/dist dist']);
  assert.match(online, /CMD \["node", "serve\.mjs", "dist"\]/);
  assert.equal(made.names.some((n) => /^(office|bin|site)\b|\.tgz$/.test(n)), false);
});
test('the program is given out only when the host says so', async () => {
  for (const p of ['/open-plan.tgz', `/v/${made.v}/open-plan.tgz`]) assert.equal((await raw(p)).status, 404, p);
  assert.equal((await (await fetch(base)).text()).includes('"download":false'), true);
  assert.throws(() => settings({ SITE_DOWNLOAD: 'maybe' }), /yes or no/);
  const said = [], s = await site(made.to, { env: { SITE_DOWNLOAD: 'yes' }, log: (x) => said.push(x), every: 1e6 });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const at = 'http://127.0.0.1:' + s.address().port, r = await fetch(at + '/open-plan.tgz'), b = Buffer.from(await r.arrayBuffer());
  assert.equal(r.status, 200);
  assert.ok(b.equals(await readFile(join(made.to, 'open-plan.tgz'))));
  /* Cloud Run refuses an answer over 32 MB that says its length first */
  assert.equal(r.headers.get('content-length'), null);
  assert.equal((await fetch(at + '/open-plan.tgz', { method: 'HEAD' })).status, 200);
  assert.equal((await raw(`/v/${made.v}/open-plan.tgz`)).status, 404);
  assert.ok((await (await fetch(at)).text()).includes('"download":true'));
  s.closeAllConnections();
  await new Promise((ok) => s.close(ok));
  assert.deepEqual(said.map((l) => JSON.parse(l)), [{ counts: { download: 1 } }]);
});
test('the packed program is whole, and holds nothing private', async () => {
  for (const f of ['bin/open-plan.mjs', 'office.mjs', 'office/agents.mjs', 'web/index.html', 'LICENSE', 'README.md', 'package.json']) assert.ok(made.program.includes(f), f);
  assert.deepEqual(made.program.filter((f) => !/^(bin|office|web)\/|^(office\.mjs|LICENSE|README\.md|package\.json)$/.test(f) || /(^|\/)\./.test(f)), []);
});
test('a visit asks nobody else for anything', async () => {
  const csp = (await fetch(base)).headers.get('content-security-policy');
  assert.deepEqual([...csp.matchAll(/https?:\/\/[^\s;]+/g)].map((m) => m[0]), ['https://www.terminum.ai'], 'only the sign-up form leads out');
  for (const f of made.names.filter((n) => /\.(html|css|js)$/.test(n) && !n.startsWith('lib/'))) {
    const t = await readFile(join(made.to, f), 'utf8');
    assert.doesNotMatch(t, /(import|from|src=|url\(|fetch\()\s*\(?["'`]?https?:/, f);
  }
  assert.equal(made.names.some((n) => /kokoro\.js$|(^|\/)\./.test(n)), false);
});
test('the sign-up form is let through to Terminum', async () => {
  const app = await readFile(new URL('web/app.js', root), 'utf8'), h = app.slice(app.indexOf("panel.addEventListener('submit'")).split('\n');
  assert.match(h[1], /'early'\) return/, 'before anything can hold it back');
});
test('leaving halfway, many times over, costs nothing', async () => {
  const big = made.names.find((n) => /RB\.bin$/.test(n)), was = process.getActiveResourcesInfo().length;
  await Promise.all(Array.from({ length: 200 }, () =>
    new Promise((ok) => {
      const q = http.get(base + `/v/${made.v}/${big}`, (r) => r.once('data', () => (r.destroy(), ok())));
      q.on('error', ok);
    })));
  await new Promise((ok) => setTimeout(ok, 200));
  assert.ok(process.getActiveResourcesInfo().length < was + 20);
  assert.equal((await fetch(base + '/healthz')).status, 200);
});
test('it counts what happened and nothing about who', async () => {
  const send = (body, headers = { 'sec-fetch-site': 'same-origin' }) => raw('/count', { method: 'POST', body, headers });
  assert.equal((await send('open')).status, 204);
  assert.equal((await send('open')).status, 204);
  assert.equal((await send('someone@example.com')).status, 400);
  assert.equal((await send('open', { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await send('open', {})).status, 403);
  assert.equal((await raw('/count')).status, 405);
  await new Promise((ok) => setTimeout(ok, 120));
  assert.deepEqual(logs.map((l) => JSON.parse(l)), [{ counts: { open: 2 } }]);
});
test('the room comes back exactly as it was', async () => {
  for (const k of ['RB', 'PB']) {
    const j = JSON.parse(await readFile(new URL(`web/data/room/${k}.b64.json`, root), 'utf8')),
      was = gunzipSync(Buffer.from(j.b, 'base64')),
      b = await readFile(join(made.to, `data/room/${k}.bin`));
    const { A } = unshape(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    for (const [n, , , o] of j.h.a) assert.ok(Buffer.from(A[n].buffer).equals(was.subarray(o, o + A[n].byteLength)), `${k} ${n}`);
  }
});
test('the office on your own computer has no host and no badge', async () => {
  assert.equal((await readFile(new URL('web/index.html', root), 'utf8')).includes('id="host"'), false);
  assert.equal((await import('../web/host.js')).HOST, null);
});
test('it will not clear a folder that holds something else', async () => {
  await writeFile(join(dir, 'mine.txt'), 'mine');
  await assert.rejects(build(dir), /other things in it/);
  assert.equal(await readFile(join(dir, 'mine.txt'), 'utf8'), 'mine');
  assert.throws(() => settings({ SITE_SOURCE: 'javascript:alert(1)' }), /https/);
  assert.throws(() => settings({ SITE_SIGNUP: 'free' }), /waitlist or open/);
});
test('what the practice agents say is recorded, and the recordings fit their files', async () => {
  const { SAID } = await import('../web/said.js'),
    { lines } = await import('../site/lines.mjs'),
    index = JSON.parse(await readFile(new URL('web/data/said/index.json', root), 'utf8'));
  const missing = (await lines()).filter(([v, t]) => !index[v]?.[t]);
  assert.deepEqual(missing, [], 'run site/record.mjs again');
  for (const [v] of SAID) {
    const b = await readFile(new URL(`web/data/said/${v}.mp3`, root));
    assert.equal(Object.values(index[v]).reduce((n, [, l]) => n + l, 0), b.length);
    for (const [o] of Object.values(index[v])) assert.equal(b[o], 0xff, 'each recording starts with sound');
  }
});

test('the server knows every word the page counts', async () => {
  const { EVENTS } = await import('../site/serve.mjs'), dir = new URL('../web/', import.meta.url), said = new Set();
  for (const f of await readdir(dir)) if (f.endsWith('.js')) for (const m of (await readFile(new URL(f, dir), 'utf8')).matchAll(/\bcount\('([\w-]+)'\)/g)) said.add(m[1]);
  /* the first day's four steps are put together in play.js */
  for (const k of ['talk', 'ask', 'bin', 'photo']) said.add('day-' + k);
  assert.deepEqual([...said].filter((w) => !EVENTS.includes(w)), []);
});
