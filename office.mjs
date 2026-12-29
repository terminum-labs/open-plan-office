#!/usr/bin/env node
// Opens the office on your own computer and turns the people in it into real agents: Claude Code, Codex, Grok, and bots from your Grok app.
//   node office.mjs            then open the address it prints
// Listens only on this computer. Agents use the sign-ins you already have; this program never sees them.
import http from 'node:http';
import { execFile } from 'node:child_process';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { check, commands, KIND, models, recent, tryOut } from './office/agents.mjs';
import * as copies from './office/copies.mjs';
import { OFFICE, readDoc } from './office/docs.mjs';
import { lines } from './office/doctor.mjs';
import { cards, spec } from './office/kinds.mjs';
import * as room from './office/room.mjs';
import * as voice from './office/voices.mjs';
import { makeShared } from './office/shared.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)),
  WEB = path.join(HERE, process.env.OFFICE_WEB || 'web'),
  PORT = +(process.env.PORT || 4180),
  KEY = randomBytes(24).toString('hex'),
  MAX = 100,
  { S } = room;
const TYPE = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.txt': 'text/plain',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.mp3': 'audio/mpeg',
  },
  pages = new Set();
let runs = {};
const emit = (e) => {
  const s = `data: ${JSON.stringify(e)}\n\n`;
  for (const p of pages) p.write(s);
};
const shared = makeShared({ agents: () => [...S.agents.values()].map(room.pub), emit: (v) => emit({ k: 'shared', v }), port: PORT });
room.onEvent((e) => {
  if (e.k === 'signin') {
    runs[e.run] = 'signin';
    emit({ k: 'runs', runs });
  } else emit(e);
});
const same = (k, want) => {
    const a = Buffer.from(String(k || '')), b = Buffer.from(want);
    return a.length === b.length && timingSafeEqual(a, b);
  },
  no = (t) => {
    throw new Error(t);
  },
  str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '',
  name = (v) => /^[\w.:\[\]-]{1,60}$/.test(v || '') ? v : '',
  proof = (key, n) => createHmac('sha256', key).update('open-plan ' + String(n || '').slice(0, 64)).digest('hex'),
  heard = (t, spoken) => spoken === true && !/^[/$]/.test(t) ? `${room.HEARD} ${t}` : t,
  one = (id) => S.agents.get(id) || no('They have already left.');
const folder = async (f) => {
  if (!f) no('Choose a folder for them to work in.');
  const p = path.resolve(String(f).replace(/^~(?=\/|$)/, os.homedir()));
  if (!(await stat(p).catch(() => null))?.isDirectory()) no('That folder doesn’t exist: ' + p);
  return p;
};
const VOICE = (host) => `default-src 'none'; script-src 'self' blob: https://cdn.jsdelivr.net/npm/ 'wasm-unsafe-eval'; connect-src http://${host}/kokoro/ blob: data: https://cdn.jsdelivr.net/npm/`;
const cmds = new Map(), had = {},
  kept = async (L) => {
    const out = [];
    for (const f of (Array.isArray(L) ? L : []).slice(0, 8)) {
      const id = path.basename(String(f?.id || f || '')), p = path.join(room.FILES, id), ext = path.extname(id).slice(1).toLowerCase();
      if (!id || !await stat(p).then((s) => s.isFile(), () => false)) no('That file isn’t there any more. Attach it again.');
      out.push({ path: p, name: id.replace(/^[0-9a-f]{10}-/, ''), type: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }[ext] || '' });
    }
    return out;
  };
const API = {
  async room() {
    return {
      runs,
      kinds: cards(),
      home: process.env.OFFICE_FOLDER || ([os.homedir(), HERE, '/'].includes(process.cwd()) ? '' : process.cwd()),
      mac: process.platform === 'darwin',
      agents: [...S.agents.values()].map((a) => ({ ...room.pub(a), msgs: a.msgs })),
      chat: S.chat,
      meetings: S.meetings,
      table: room.table(),
      voice: voice.state(),
      shared: shared.state(),
      use: room.useState(),
    };
  },
  /* a room shared with colleagues. Nothing listens on the network until somebody presses the button */
  async share({ name: n, titles }) {
    await shared.host(n, titles);
    return {};
  },
  async enter({ invite, name: n, titles }) {
    await shared.join(str(invite, 2000), n, titles);
    return {};
  },
  async unshare() {
    await shared.leave();
    return {};
  },
  async mateSay({ text }) {
    shared.say(text);
    return {};
  },
  async whereAmI({ x, z, yaw, body: b }) {
    shared.at(x, z, yaw, b);
    return {};
  },
  async check() {
    runs = await check();
    emit({ k: 'runs', runs });
    return { runs };
  },
  /* a program of your own that speaks the shared protocol. Tried first, so that a mistake shows now and not at somebody's first job */
  async addKind({ name: n, cmd }) {
    n = str(n, 24).replace(/\s+/g, ' ');
    cmd = str(cmd, 400);
    if (!n) no('Give it a name.');
    if (Object.values(KIND).some((k) => k.toLowerCase() === n.toLowerCase())) no(`There already is a “${n}”.`);
    if (S.own.length >= 20) no('Twenty of your own is the most.');
    const h = await tryOut(cmd), id = room.addKind(n, cmd);
    runs[id] = h.out ? 'signin' : 'ready';
    emit({ k: 'kinds', list: cards() });
    emit({ k: 'runs', runs });
    return { id };
  },
  async dropKind({ id }) {
    if (!S.own.some((o) => o.id === id)) no('It is already gone.');
    const L = [...S.agents.values()].filter((a) => a.run === id).map((a) => a.name);
    if (L.length) no(`${L.slice(0, 3).join(', ')} still ${L.length > 1 ? 'run' : 'runs'} on it. Let them go first.`);
    room.dropKind(id);
    delete runs[id];
    emit({ k: 'kinds', list: cards() });
    emit({ k: 'runs', runs });
    return {};
  },
  async hire(b) {
    if (S.agents.size >= MAX) no('The office is full.');
    if (!KIND[b.run]) no('Choose what they run on.');
    if (!/^[A-Za-z_0-9]{3,40}$/.test(b.body)) no('Choose a person.');
    const o = {
      trust: str(b.trust, 10),
      model: spec(b.run) ? room.fits(b.run, 'model', b.model) ? str(b.model, 200) : '' : name(b.model),
      effort: spec(b.run) ? room.fits(b.run, 'effort', b.effort) ? str(b.effort, 60) : '' : name(b.effort),
      name: str(b.name, 24).replace(/[@\n]/g, '') || 'Agent',
      body: b.body,
      run: b.run,
    };
    let n = 2;
    const taken = (x) => [...S.agents.values()].some((a) => a.name.toLowerCase() === x.toLowerCase()), base = o.name;
    while (taken(o.name)) o.name = `${base} ${n++}`;
    if (b.run === 'bot') {
      const u = URL.canParse(str(b.hook, 2000)) && new URL(str(b.hook, 2000));
      if (!u || (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname))) {
        no('Paste the webhook address from Grok. It starts with https://');
      }
      if (!/^b[0-9a-f]{32}$/.test(b.token)) no('Reload the page.');
      Object.assign(o, {
        hook: u.href,
        key: str(b.key, 500).replace(/^(Authorization:\s*)?Bearer\s+/i, '') || no('Paste the key too.'),
        token: b.token,
      });
    } else {
      if (runs[b.run] !== 'ready') no(`${KIND[b.run]} isn’t ready on this computer. See Connect.`);
      o.cwd = await folder(b.cwd);
      if (b.resume) {
        if (!/^[\w-]{8,80}$/.test(b.resume)) no('That conversation can’t be opened.');
        o.resume = b.resume;
        o.title = str(b.title, 90);
      } else if (b.apart === true) Object.assign(o, await copies.make(o.cwd, o.name, path.join(room.DATA, 'copies')));
    }
    const a = room.hire(o), job = str(b.job, 40000);
    if (job) room.deliver(a, { text: job, files: await kept(b.files) });
    return { id: a.id };
  },
  async say({ id, text, files, after, spoken }) {
    const L = await kept(files);
    text = str(text, 40000);
    if (!text && !L.length) no('Nothing to send.');
    if (/^\/(clear|new)$/.test(text) && one(id).run !== 'bot') return room.fresh(one(id)), {};
    const t = text || 'Have a look at this.';
    room.deliver(one(id), { text: heard(t, spoken), shown: t, files: L, after: after === true });
    return {};
  },
  /* something you drop into a conversation: kept next to the office's own notes, where the agents may read it */
  async attach({ name: n, type, data }) {
    const clean = str(n, 120).replace(/[^\p{L}\p{N}._ -]/gu, '').replace(/^\.+/, '') || 'file', id = randomBytes(5).toString('hex');
    await writeFile(path.join(room.FILES, `${id}-${clean}`), Buffer.from(String(data || ''), 'base64'), { mode: 0o600 });
    return { id: `${id}-${clean}`, name: clean, type: str(type, 80) };
  },
  async models({ run }) {
    if (spec(run)) return { list: S.offers[run] || [] };
    return { list: ['claude', 'codex', 'grok'].includes(run) ? had[run] ??= await models(run) : [] };
  },
  async commands({ id }) {
    const a = one(id), k = a.run + a.cwd, h = cmds.get(k);
    if (a.run === 'bot') return { list: [] };
    if (!h || Date.now() - h.at > 6e5) cmds.set(k, { at: Date.now(), list: ['claude', 'codex'].includes(a.run) ? commands(a.run, a.cwd) : null });
    return { list: [...(await cmds.get(k).list || room.typed.get(id) || []), { id: '/clear', about: 'A fresh start: they forget what was said so far' }] };
  },
  async log({ job }) {
    return { list: room.log(String(job)) };
  },
  /* a file from the folder they work in, to read here or to find in the Finder. Nothing outside that folder */
  async file({ id, path: f, show }) {
    const a = one(id),
      root = await realpath(a.cwd),
      p = await realpath(path.resolve(root, String(f || ''))).catch(() => no('That file isn’t there any more.'));
    if (path.relative(root, p).startsWith('..')) no('That file is outside their folder.');
    if (show) {
      if (process.platform === 'darwin') execFile('open', ['-R', p], () => {});
      return {};
    }
    const s = await stat(p),
      ext = path.extname(p).slice(1).toLowerCase(),
      pic = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }[ext];
    if (!s.isFile()) no('That isn’t a file.');
    if (s.size > (pic ? 6e6 : OFFICE.test(p) || ext === 'pdf' ? 12e6 : 4e5)) return { big: s.size };
    const b = await readFile(p);
    if (OFFICE.test(p)) return { ...await readDoc(p, b) ?? { big: s.size }, doc: true };
    if (ext === 'pdf') return { pdf: b.toString('base64') };
    if (pic) return { pic: `data:${pic};base64,${b.toString('base64')}` };
    return b.subarray(0, 8000).includes(0) ? { big: s.size } : { text: b.toString() };
  },
  /* to everyone: people hear it; an agent only takes it up when named, so nobody's allowance is spent by accident */
  async chat({ text, spoken }) {
    text = str(text, 8000) || no('Nothing to send.');
    room.chat({ by: 'you', name: 'You', t: text });
    const t = text.toLowerCase(),
      all = [...S.agents.values()],
      L = /@(everyone|all)\b/.test(t) ? all.slice(0, 8) : all.filter((a) => t.includes('@' + a.name.toLowerCase())).slice(0, 8);
    for (const a of L) room.deliver(a, { text: heard(text, spoken), shown: text, kind: 'room' });
    return { asked: L.length };
  },
  /* the meeting room and the pub: who sits there, and what is said */
  async gather({ place, ids }) {
    if (!['table', 'pub'].includes(place)) no('No such place.');
    room.gather(place, (Array.isArray(ids) ? ids : []).map(String).slice(0, 7));
    return {};
  },
  async part({ place }) {
    room.part(place);
    return {};
  },
  async table({ text, spoken }) {
    text = str(text, 8000) || no('Nothing to send.');
    room.toTable(text, spoken === true).catch(() => {});
    return {};
  },
  async discuss({ topic, rounds }) {
    topic = str(topic, 4000) || no('What should they talk about?');
    room.discuss(topic, Math.max(1, Math.min(10, +rounds || 4))).catch((e) => console.error(e.message));
    return {};
  },
  /* best answer wins, in the pub */
  async play({ rounds, q }) {
    room.play({ rounds: +rounds || 3, q: str(q, 300) });
    return {};
  },
  async point({ id }) {
    room.point(String(id));
    return {};
  },
  async endGame() {
    room.endGame();
    return {};
  },
  async heard({ n }) {
    room.heard(n);
    return {};
  },
  async endTalk() {
    room.stopTalk();
    return {};
  },
  async writeUp() {
    room.writeUp().catch((e) => console.error(e.message));
    return {};
  },
  async tick({ id, i }) {
    room.tick(String(id), Number(i));
    return {};
  },
  async handOut({ id, picks, now }) {
    return { n: room.handOut(String(id), (Array.isArray(picks) ? picks : []).map(Number), now === true) };
  },
  /* the free voice: kept on this computer, so the page never has to fetch it again */
  async kokoro({ gpu }) {
    voice.fetchKokoro(gpu !== false, (v) => emit({ k: 'kokoro', v }));
    return voice.kokoro();
  },
  async answer({ id, ask, option, words, spoken }) {
    room.answer(one(id), String(ask), String(option), typeof words === 'string' ? words : '', spoken === true);
    return {};
  },
  async halt({ id }) {
    room.halt(one(id));
    return {};
  },
  async haltAll() {
    return { n: room.haltAll() };
  },
  async limits({ agent, day, plan }) {
    room.setLimits({ agent, day, plan });
    return room.useState();
  },
  async allowMore({ id }) {
    room.allowMore(one(id));
    return {};
  },
  async stopTask({ id, task }) {
    room.stopTask(one(id), String(task));
    return {};
  },
  async carryOn({ id, job }) {
    room.carryOn(one(id), String(job || ''));
    return {};
  },
  async regular({ id, text, every, at }) {
    room.regular(one(id), { text: str(text, 40000), every: String(every), at: String(at || '') });
    return {};
  },
  async irregular({ id, reg }) {
    room.irregular(one(id), String(reg));
    return {};
  },
  async unqueue({ id, q }) {
    room.unqueue(one(id), String(q));
    return {};
  },
  async hurry({ id, q }) {
    room.hurry(one(id), String(q));
    return {};
  },
  async fresh({ id }) {
    room.fresh(one(id));
    return {};
  },
  async fire({ id }) {
    const c = one(id).copy;
    if (one(id).moving) no('One moment, their work is just being brought in.');
    room.fire(one(id));
    if (!c) return {};
    /* their program needs a moment to close */
    await new Promise((ok) => setTimeout(ok, 1500));
    return await copies.clear(c) ? {} : { kept: c };
  },
  /* the folder they are about to work in: is it a project, and who is in it already? */
  async repo({ cwd }) {
    const p = path.resolve(str(cwd, 2000).replace(/^~(?=\/|$)/, os.homedir())), r = await stat(p).then((s) => s.isDirectory(), () => false) && await copies.repo(p);
    if (!r) return { git: false };
    const names = [];
    for (const a of S.agents.values()) if (a.cwd && !a.copy && (a.cwd + path.sep).startsWith(r.top + path.sep)) names.push(a.name);
    return { git: true, name: r.name, branch: r.branch, open: r.open, empty: r.empty, names };
  },
  async bringIn({ id, all }) {
    const a = one(id);
    if (!a.copy) no('They work right in the folder.');
    return room.bringIn(a, typeof all === 'string' && all ? all : undefined);
  },
  async look({ id }) {
    const a = one(id);
    if (!a.copy) no('They work right in the folder.');
    return copies.look(a.copy);
  },
  async sortOut({ id }) {
    const a = one(id);
    if (!a.copy?.clash) no('There is nothing to sort out.');
    return room.sortOut(a);
  },
  async change({ id, ...o }) {
    room.change(one(id), o);
    return {};
  },
  async recent({ run }) {
    if (!['claude', 'codex', 'grok'].includes(run) && !spec(run)) return { list: [] };
    /* a folder that has gone since, such as a cleared copy, can't be worked in */
    const L = await recent(run), there = await Promise.all(L.map((o) => stat(o.cwd).then((s) => s.isDirectory(), () => false)));
    return { list: L.filter((o, i) => there[i]) };
  },
  /* the Mac's own folder window */
  async pick() {
    return new Promise((ok) =>
      execFile(
        'osascript',
        ['-e', 'activate', '-e', 'POSIX path of (choose folder with prompt "Where should they work?")'],
        { timeout: 120000 },
        (e, out) => ok({ path: e ? '' : out.trim().replace(/(.)\/$/, '$1') }),
      )
    );
  },
  async bot() {
    /* the code goes into a file only you can read, and the bot gets the file's name: what stands in a command can be read by everybody on this computer */
    const token = 'b' + randomBytes(16).toString('hex'), file = randomBytes(4).toString('hex');
    await mkdir(path.join(room.DATA, 'bots'), { recursive: true, mode: 0o700 });
    await writeFile(path.join(room.DATA, 'bots', file), token, { mode: 0o600 });
    return {
      token,
      text:
        `Please set yourself up to talk with me in my office app.\n\n1. Make a routine called “Open Plan” with a webhook trigger. Each run gets a JSON body with "from" and "message".\n2. When it runs, treat "message" as me talking to you in person. Answer as yourself in one to three short spoken sentences. If there is something to read, add a line with only --- and the detail after it.\n3. Give your answer by running this command on my computer, with the answer in the middle:\n\n${(process.env.OFFICE_HOME || '') ? `OFFICE_HOME="${room.DATA}" ` : ''}node "${
          path.join(HERE, 'office/reply.mjs')
        }" ${file} <<'END'\nyour answer\nEND\n\nUse the same command when a longer job finishes. Then tell me the webhook address and key.`,
    };
  },
  async voice({ engine, key, which }) {
    if (engine) {
      if (!['off', 'mac', 'kokoro', 'eleven', 'grok'].includes(engine)) no('No such voices.');
      room.setVoice({ engine });
    }
    if (which && ['eleven', 'grok'].includes(which)) {
      room.setVoice({ keys: { ...S.voice.keys, [which]: str(key, 300) } });
      voice.forget();
    }
    const s = voice.state();
    emit({ k: 'voice', v: s });
    return s;
  },
  async voices() {
    return { list: await voice.voices() };
  },
};
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`]),
  body = async (q, max) => {
    const b = [];
    let n = 0;
    for await (const c of q) {
      b.push(c);
      if ((n += c.length) > max) no('Too long.');
    }
    return JSON.parse(Buffer.concat(b).toString() || '{}');
  };
const visit = async (q, r) => {
  const done = (c, b, t = 'application/json', more = {}) => {
    r.writeHead(c, { 'content-type': t, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more });
    r.end(typeof b === 'string' || Buffer.isBuffer(b) ? b : JSON.stringify(b));
  };
  try {
    if (!HOSTS.has(q.headers.host)) return done(403, { error: 'Open the office at localhost.' });
    if (q.headers.origin && !HOSTS.has(q.headers.origin.replace(/^http:\/\//, ''))) return done(403, { error: 'Not from here.' });
    const u = new URL(q.url, 'http://localhost');
    /* proves to a second start of the program that this is the office with the same notes, and not something else that took its place */
    if (u.pathname === '/who') return done(200, proof(KEY, u.searchParams.get('n')), 'text/plain');
    if (u.pathname === '/bot') {
      if (q.method !== 'POST' || q.headers.origin) return done(403, { error: 'No.' });
      const b = await body(q, 1e5);
      return room.botSays(String(b.token), String(b.text || '')) ? done(200, {}) : done(404, { error: 'Nobody here has that code.' });
    }
    if (u.pathname === '/api/events') {
      if (!same(u.searchParams.get('key'), KEY)) return done(403, { error: 'Reload the page.', door: true });
      r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      r.write(': hi\n\n');
      pages.add(r);
      q.on('close', () => pages.delete(r));
      return;
    }
    if (u.pathname.startsWith('/api/')) {
      if (q.method !== 'POST' || !same(q.headers['x-office-key'], KEY)) return done(403, { error: 'Reload the page.', door: true });
      const n = u.pathname.slice(5);
      if (n === 'speech') {
        const b = await body(q, 1e4), a = await voice.speech(String(b.text || ''), String(b.voice || ''));
        return done(200, a.data, a.type);
      }
      const f = Object.hasOwn(API, n) && API[n];
      if (!f) return done(404, { error: 'No such thing.' });
      return done(200, await f(await body(q, n === 'attach' ? 2e7 : 2e5)));
    }
    if (q.method !== 'GET' && q.method !== 'HEAD') return done(405, { error: 'No.' });
    if (u.pathname.startsWith('/kokoro/')) {
      const f = voice.kokoroFile(u.pathname.slice(8)), s = f && await stat(f).catch(() => null);
      if (!s) return done(404, { error: 'Not found' });
      r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-store' });
      return q.method === 'HEAD' ? r.end() : createReadStream(f).pipe(r);
    }
    const f = path.join(WEB, path.normalize(decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)));
    if (!f.startsWith(WEB + path.sep)) return done(403, { error: 'No.' });
    let b = await readFile(f).catch(() => null);
    if (!b) return done(404, { error: 'Not found' });
    if (f.endsWith('index.html')) {
      const once = randomBytes(16).toString('base64');
      /* everybody on this computer can ask for this page, so the key isn't in it: it comes with the link the program opens */
      b = b.toString().replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="office" content="here">').replace('<script type="importmap"', `<script type="importmap" nonce="${once}"`);
      /* whatever an agent or a colleague writes, it can never run in the page; and no other site can put the office in a frame */
      return done(200, b, TYPE['.html'], { 'content-security-policy': `default-src 'none'; script-src 'self' 'nonce-${once}'; worker-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; frame-src 'self' blob:; object-src 'self' blob:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` });
    }
    /* the free voice is the one thing that runs code from elsewhere. It works on its own, has no key, and can reach its files here and the place its code is from, nothing else */
    done(200, b, TYPE[path.extname(f)] || 'application/octet-stream', f === path.join(WEB, 'kokoro.js') ? { 'content-security-policy': VOICE(q.headers.host) } : {});
  } catch (e) {
    done(400, { error: e.message });
  }
};
const server = http.createServer(visit), six = http.createServer(visit);
/* in the browser, when it was started with the command open-plan */
const link = (port, key) => `http://localhost:${port}/#door=${key}`,
  display = (port, key) =>
    new Promise((ok) => {
      console.log(`Your link in. Keep it to yourself:\n${link(port, key)}`);
      if ((process.env.OFFICE_SHOW || 'no') !== 'yes' || process.platform !== 'darwin') return ok();
      /* told through its input, because everybody on this computer can read the words a program was started with */
      const p = execFile('osascript', ['-'], { timeout: 8000 }, () => ok());
      p.stdin.on('error', () => {});
      p.stdin.end(`open location "${link(port, key)}"`);
    });
/* one office at a time on the same notes: two would overwrite each other */
const DOOR = path.join(room.DATA, 'door'), was = (await readFile(DOOR, 'utf8').catch(() => '')).trim(),
  knock = async (port) => {
    const n = randomBytes(16).toString('hex'), a = was && await fetch(`http://127.0.0.1:${port}/who?n=${n}`, { signal: AbortSignal.timeout(1500), redirect: 'error' }).then((r) => r.text(), () => '');
    return !!a && same(a, proof(was, n));
  },
  already = async (port) => {
    console.log(`Open Plan is already open: http://localhost:${port}`);
    await display(port, was);
    process.exit(0);
  };
const taken = async (e) => {
  if (e.code !== 'EADDRINUSE') console.error(e.message);
  else if (await knock(PORT)) await already(PORT);
  else console.error(`Another program is using port ${PORT}. Try: ${(process.env.OFFICE_SHOW || '') ? `open-plan --port ${PORT + 1}` : `PORT=${PORT + 1} node office.mjs`}`);
  process.exit(1);
};
server.on('error', taken);
/* a fault in one agent's program is written down here and never closes the office for everybody */
process.on('uncaughtException', (e) => console.error('Something went wrong, the office stays open:', e));
process.on('unhandledRejection', (e) => console.error('Something went wrong, the office stays open:', e));
const open = +await readFile(path.join(room.DATA, 'port'), 'utf8').catch(() => 0);
if (open && await knock(open)) await already(open);
/* "localhost" can mean either of two addresses. The office takes both, so that nobody else on this computer can stand at the other one and be taken for it */
await new Promise((ok, no) => six.once('error', (e) => e.code === 'EADDRINUSE' ? no(e) : ok()).listen({ port: PORT, host: '::1', ipv6Only: true }, ok)).catch(taken);
server.listen(PORT, '127.0.0.1', async () => {
  for (const [f, t] of [['door', KEY], ['port', String(PORT)]]) {
    await rm(path.join(room.DATA, f), { force: true });
    await writeFile(path.join(room.DATA, f), t, { mode: 0o600, flag: 'wx' });
  }
  console.log(`Open Plan is open: http://localhost:${PORT}`);
  await display(PORT, KEY);
  runs = await check();
  emit({ k: 'runs', runs });
  console.log(lines(runs).join('\n'));
});
let leaving = false;
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(s, () => {
    if (leaving) return;
    leaving = true;
    shared.leave();
    /* until every agent's program is gone, and never longer than a few seconds */
    Promise.race([room.close(), new Promise((ok) => setTimeout(ok, 4000))]).finally(() => setTimeout(() => process.exit(0), 200));
  });
}
