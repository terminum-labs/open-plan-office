// Serves the public copy of the office, and nothing else: node site/serve.mjs [folder]. It cannot start an agent or read any other file.
//   GET  /              the page
//   GET  /v/<version>/… its files, which a browser may keep for good
//   GET  /open-plan.tgz the program itself, for npm install -g. Only with SITE_DOWNLOAD=yes
//   POST /count         one word: that something happened. Added up in memory and written to the log once a minute, with nothing about the visitor
//   GET  /healthz       for the host
// Settings, all optional:
//   SITE_URL      the address it has, for the picture and title that posts show
//   SITE_SOURCE   where people can get Open Plan themselves (the public repository)
//   SITE_DOWNLOAD yes: people can get the program here, once they leave an email. Whoever has it has the code, so it is off until you say so
//   SITE_SIGNUP   'waitlist' (an email form) or 'open' (straight to Terminum's own sign-in)
//   SITE_OFFER    one sentence about free credit. Set it only once Terminum really gives that credit
import { Readable, pipeline } from 'node:stream';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import http from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, brotliDecompressSync } from 'node:zlib';

const TYPE = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
};
export const EVENTS = ['visit', 'open', 'job', 'party', 'pub', 'film', 'own', 'source', 'signup', 'email', 'badge', 'toss', 'photo', 'day', 'day-talk', 'day-ask', 'day-bin', 'day-photo'], PROGRAM = 'open-plan.tgz';
const ROOT_FILES = ['card.jpg', 'icon.svg', 'CREDITS.txt'];

const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const web = (u, what) => {
  if (!u) return '';
  const x = new URL(u);
  if (x.protocol !== 'https:' && x.hostname !== 'localhost') throw new Error(`${what} has to start with https://`);
  return esc(x.href.replace(/\/$/, ''));
};
/** What the host decides, as it goes into the page. */
export function settings(env, card) {
  const url = web(env.SITE_URL, 'SITE_URL'), source = web(env.SITE_SOURCE, 'SITE_SOURCE'), signup = env.SITE_SIGNUP || 'waitlist';
  if (!['waitlist', 'open'].includes(signup)) throw new Error('SITE_SIGNUP is waitlist or open');
  if (!['', 'yes', 'no'].includes(env.SITE_DOWNLOAD || '')) throw new Error('SITE_DOWNLOAD is yes or no');
  const host = JSON.stringify({ by: 'terminum', signup, source, download: env.SITE_DOWNLOAD === 'yes', offer: esc(env.SITE_OFFER || '') }).replace(/</g, '\\u003c');
  return `${url ? `<meta property="og:url" content="${url}/"><link rel="canonical" href="${url}/">` : ''}${
    url && card
      ? `<meta property="og:image" content="${url}/card.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:image" content="${url}/card.jpg">`
      : ''
  }<script type="application/json" id="host">${host}</script>`;
}

export async function site(dir, { log = console.log, every = 60000, env = {} } = {}) {
  dir = resolve(dir);
  /* Everything is read once, here. An address that is not on the list does not exist, whatever it says; and since a visit never opens a
     file, nobody can use them up by asking a lot and leaving. What has a packed copy is kept only packed */
  const F = new Map();
  for (const e of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const p = join(e.parentPath, e.name);
    F.set(relative(dir, p).split(sep).join('/'), p);
  }
  const gives = env.SITE_DOWNLOAD === 'yes';
  if (gives && !F.has(PROGRAM)) throw new Error('There is no program to give out. Make the page again with site/build.mjs');
  if (!gives) F.delete(PROGRAM);
  for (const [n, p] of F) F.set(n, F.has(n + '.br') ? null : await readFile(p));
  /* for the rare program that can't read the packed copy: unpacked the first time, then kept */
  const plain = (n) => F.get(n) || F.set(n, brotliDecompressSync(F.get(n + '.br'))).get(n);
  const v = (await readFile(join(dir, 'version'), 'utf8')).trim(), made = await readFile(join(dir, 'index.html'), 'utf8');
  if (!made.includes('<!--host-->')) throw new Error('Make the page again with site/build.mjs');
  const page = made.replace('<!--host-->', () => settings(env, F.has('card.jpg'))), small = brotliCompressSync(page);
  /* the only scripts written into the page are the map to three.js and our settings */
  const inline = [...page.matchAll(/<script[^>]*type="importmap"[^>]*>([\s\S]*?)<\/script>/g)].map((m) =>
    `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`
  ).join(' ');
  const etag = `"${createHash('sha256').update(page).digest('hex').slice(0, 16)}"`;
  const SAFE = {
    'content-security-policy': [
      "default-src 'none'",
      `script-src 'self' ${inline}`,
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self'",
      "img-src 'self' blob: data:",
      "media-src 'self' blob: data:",
      "connect-src 'self' blob: data:",
      'form-action https://www.terminum.ai',
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
    'permissions-policy': 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-content-type-options': 'nosniff',
    'cross-origin-opener-policy': 'same-origin',
    'strict-transport-security': 'max-age=31536000',
  };
  let tally = {};
  /* so much at once, and so much more each second */
  const few = (most, per) => {
    let room = most, at = Date.now();
    return () => {
      const t = Date.now();
      room = Math.min(most, room + (t - at) / 1000 * per);
      at = t;
      return room >= 1 && (room--, true);
    };
  };
  /* the program is large, and what is sent is paid for: 500 at once, then 1,000 an hour */
  const spare = few(600, 100), copy = few(500, 1000 / 3600);
  const say = () => {
    if (Object.keys(tally).length) log(JSON.stringify({ counts: tally }));
    tally = {};
  };
  const timer = setInterval(say, every);
  timer.unref();

  const server = http.createServer((q, r) => {
    const end = (code, text = '', head = {}) => {
      r.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...SAFE, ...head });
      r.end(q.method === 'HEAD' ? '' : text);
    };
    let path;
    try {
      path = decodeURIComponent(q.url.split('?')[0]);
    } catch {
      return end(400, 'Bad address');
    }
    if (path === '/count') {
      if (q.method !== 'POST') return end(405, '', { allow: 'POST' });
      if (q.headers['sec-fetch-site'] !== 'same-origin') return end(403);
      let s = '';
      q.setEncoding('utf8');
      q.on('data', (c) => {
        s += c;
        if (s.length > 20) q.destroy();
      });
      q.on('error', () => {});
      return q.on('end', () => {
        if (!EVENTS.includes(s)) return end(400);
        if (!spare()) return end(429);
        tally[s] = (tally[s] || 0) + 1;
        end(204);
      });
    }
    if (q.method !== 'GET' && q.method !== 'HEAD') return end(405, '', { allow: 'GET, HEAD' });
    if (path === '/healthz') return end(200, 'ok');
    if (path === '/robots.txt') return end(200, 'User-agent: *\nAllow: /\n');
    if (path === '/' + PROGRAM && gives) {
      const b = F.get(PROGRAM), get = q.method === 'GET';
      if (get && !copy()) return end(503, 'Very many people are getting Open Plan right now. Please try again in a few minutes.', { 'retry-after': '120' });
      if (get) tally.download = (tally.download || 0) + 1;
      /* in pieces and without its length: Cloud Run refuses an answer over 32 MB that says how long it is */
      r.writeHead(200, { 'content-type': 'application/gzip', 'cache-control': 'no-cache', ...SAFE });
      if (!get) return r.end();
      const piece = 1 << 18;
      return pipeline(
        Readable.from((function* () {
          for (let i = 0; i < b.length; i += piece) yield b.subarray(i, i + piece);
        })()),
        r,
        () => {},
      );
    }
    const m = path.match(/^\/v\/([0-9a-f]{12})\/(.+)$/),
      home = path === '/' || path === '/index.html',
      name = home ? 'index.html' : m ? m[2] : ROOT_FILES.includes(path.slice(1)) ? path.slice(1) : '';
    const f = name && !name.endsWith('.br') && name !== 'version' && name !== PROGRAM && (home || name !== 'index.html') && F.has(name);
    if (!f) return end(404, 'There is nothing here. The office is at /');
    if (home && q.headers['if-none-match'] === etag) return end(304, '', { etag, 'cache-control': 'no-cache' });
    if (home) {
      const b = /(^|[ ,])br\b/.test(q.headers['accept-encoding'] || '');
      r.writeHead(200, {
        'content-type': TYPE['.html'],
        'content-length': b ? small.length : Buffer.byteLength(page),
        vary: 'accept-encoding',
        ...(b && { 'content-encoding': 'br' }),
        etag,
        'cache-control': 'no-cache',
        ...SAFE,
      });
      return r.end(q.method === 'HEAD' ? '' : b ? small : page);
    }
    const z = /(^|[ ,])br\b/.test(q.headers['accept-encoding'] || '') && F.get(name + '.br'), b = z || plain(name);
    r.writeHead(200, {
      'content-type': TYPE[extname(name)] || 'application/octet-stream',
      'content-length': b.length,
      ...(F.has(name + '.br') && { vary: 'accept-encoding' }),
      ...(z && { 'content-encoding': 'br' }),
      /* a page left open while a new version arrives still finds its files, only without keeping them */
      'cache-control': m?.[1] === v ? 'public, max-age=31536000, immutable' : m ? 'no-store' : 'public, max-age=3600',
      ...SAFE,
    });
    r.end(q.method === 'HEAD' ? '' : b);
  });
  /* nobody holds a line for long: 15 seconds to ask, and 30 without any movement while being answered. Lines at rest stay a little longer
     than a host in front keeps them, so that it never sends something down one that is just closing */
  Object.assign(server, { headersTimeout: 10000, requestTimeout: 15000, timeout: 30000, keepAliveTimeout: 75000, maxConnections: 2000 });
  server.on('close', () => (clearInterval(timer), say()));
  return server;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { PORT = 8080, HOST = '0.0.0.0' } = process.env,
    s = await site(process.argv[2] || join(fileURLToPath(import.meta.url), '../dist'), { env: process.env });
  s.listen(+PORT, HOST, () => console.log('The public office is open on port ' + PORT));
  process.on('SIGTERM', () => {
    s.close(() => process.exit(0));
    s.closeIdleConnections();
    setTimeout(() => process.exit(0), 8000).unref();
  });
}
