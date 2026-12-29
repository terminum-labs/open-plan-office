// Opens an office of its own for a test: a fresh folder for its notes, stand-in agents, a free port. Nobody's account is used.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
const HERE = import.meta.dirname, ROOT = path.dirname(HERE);
export const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const free = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
export async function open(t, env = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'openplan-')), O = { dir, home: path.join(dir, 'home'), A: new Map(), events: [] };
  mkdirSync(O.home);
  O.until = async (f, s = 15) => {
    for (let i = 0; i < s * 20; i++) {
      const v = await f();
      if (v) return v;
      await wait(50);
    }
    throw new Error('It never happened: ' + f + '\n' + O.log);
  };
  O.start = async () => {
    O.port = await free();
    O.url = `http://localhost:${O.port}`;
    O.log = '';
    O.p = spawn(process.execPath, [path.join(ROOT, 'bin/open-plan.mjs'), '--no-open'], {
      env: {
        ...process.env,
        OFFICE_HOME: O.home,
        PORT: O.port,
        CLAUDE_BIN: path.join(HERE, 'agent.mjs'),
        CODEX_BIN: path.join(HERE, 'none'),
        GROK_BIN: path.join(HERE, 'none'),
        ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const s of [O.p.stdout, O.p.stderr]) s.on('data', (d) => O.log += d);
    await O.until(() => /Grok:/.test(O.log));
    O.page = await (await fetch(O.url)).text();
    O.key = readFileSync(path.join(O.home, 'door'), 'utf8');
    O.room = await O.call('room');
    O.A.clear();
    for (const a of O.room.agents) O.A.set(a.id, a);
    const es = await fetch(`${O.url}/api/events?key=${O.key}`);
    (async () => {
      let b = '';
      const d = new TextDecoder();
      for await (const c of es.body) {
        b += d.decode(c, { stream: true });
        for (let i; (i = b.indexOf('\n\n')) >= 0; b = b.slice(i + 2)) if (b.startsWith('data: ')) hear(JSON.parse(b.slice(6, i)));
      }
    })().catch(() => {});
  };
  const hear = (e) => {
    O.events.push(e);
    if (e.k === 'new') O.A.set(e.a.id, { msgs: [], ...e.a });
    const a = O.A.get(e.id || e.a?.id);
    if (e.k === 'agent' && a) Object.assign(a, e.a);
    if (e.k === 'msg') a?.msgs.push(e.m);
    if (e.k === 'text') {
      const m = a?.msgs.find((x) => x.id === e.m);
      if (m) m.t += e.d;
    }
  };
  O.raw = (p, b, head = {}) =>
    fetch(`${O.url}/api/${p}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-office-key': O.key, ...head },
      body: JSON.stringify(b || {}),
    });
  O.call = async (p, b) => {
    const r = await O.raw(p, b), j = await r.json();
    if (!r.ok) throw new Error(`${p}: ${j.error}`);
    return j;
  };
  O.hire = async (name, o = {}) => {
    const cwd = path.join(dir, 'work-' + name);
    mkdirSync(cwd, { recursive: true });
    const { id } = await O.call('hire', { name, run: 'claude', body: 'Male_Adult_08', cwd, ...o });
    return O.until(() => O.A.get(id));
  };
  O.say = (a, text) => O.call('say', { id: a.id, text });
  O.done = (a, n = 1) => O.until(() => !a.talk && !a.queue.length && a.msgs.filter((m) => m.f === 'it' && /Done with it/.test(m.t)).length >= n);
  O.stop = () => new Promise((ok) => O.p.exitCode !== null ? ok() : (O.p.once('exit', ok), O.p.kill('SIGTERM')));
  t.after(async () => {
    await O.stop();
    rmSync(dir, { recursive: true, force: true });
  });
  await O.start();
  return O;
}
