// A room you share with colleagues. Everybody runs their own office, on their own computer and their own subscriptions; what is shared is only who is in,
// what their agents are called and doing, and what people write to each other. Nobody can give work to, or read the files and conversations of, somebody else's agents.
// Off until you switch it on, and off again when the office stops. Everything on the wire is sealed with a key that is in the invite.
import http from 'node:http';
import os from 'node:os';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { FIRST, MORE } from './kinds.mjs';

const BODY = /^[A-Za-z_0-9]{3,40}$/, RUNS = [...Object.keys({ ...FIRST, ...MORE }), 'bot', 'own'], ST = ['free', 'work', 'ask', 'done', 'err'], MOST = 20;
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim().slice(0, n) : '',
  num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0;
/* how a name looks, not how it is written: letters from other alphabets that look the same, and signs nobody sees, make no new name */
const SAME = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', ј: 'j', ѕ: 's', ο: 'o', α: 'a', ν: 'v', ρ: 'p', ι: 'l', і: 'l', ӏ: 'l', ı: 'l', ɩ: 'l', i: 'l', т: 't', τ: 't', к: 'k', κ: 'k', м: 'm', н: 'h', в: 'b', β: 'b', ԁ: 'd', ɡ: 'g', ɑ: 'a', ո: 'n', η: 'n', '0': 'o', '1': 'l', '|': 'l' };
const like = (n) => [...n.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}|]/gu, '')].map((c) => SAME[c] || c).join('');
/* nothing from another computer is used as it comes */
const person = (p) => ({
  name: str(p?.name, 24).replace(/\n/g, ' ') || 'Somebody',
  body: BODY.test(p?.body) ? p.body : 'Male_Adult_11',
  at: [num(p?.at?.[0], -30, 60), num(p?.at?.[1], -12, 12), num(p?.at?.[2], -10, 10)],
  agents: (Array.isArray(p?.agents) ? p.agents : []).slice(0, 24).map((a) => ({
    id: str(a?.id, 12).replace(/\W/g, ''),
    name: str(a?.name, 24).replace(/\n/g, ' ') || 'Agent',
    body: BODY.test(a?.body) ? a.body : 'Male_Adult_11',
    run: RUNS.includes(a?.run) ? a.run : 'own',
    st: ST.includes(a?.st) ? a.st : 'free',
    title: str(a?.title, 90).replace(/\n/g, ' '),
  })).filter((a) => a.id),
});
export const seal = (key, who, o) => {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(who));
  const b = Buffer.concat([c.update(JSON.stringify(o)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64');
};
export const open = (key, who, t) => {
  const b = Buffer.from(String(t), 'base64'), d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  d.setAAD(Buffer.from(who));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString());
};
const pack = (o) => 'openplan:' + Buffer.from(JSON.stringify(o)).toString('base64url');
export const unpack = (t) => {
  try {
    const o = JSON.parse(Buffer.from(String(t).trim().replace(/^openplan:/, ''), 'base64url').toString()), key = Buffer.from(String(o.k), 'base64url');
    const hosts = (Array.isArray(o.h) ? o.h : []).filter((h) => /^[\d.]{7,15}$/.test(h)).slice(0, 6);
    if (key.length !== 32 || !hosts.length || !(o.p > 0 && o.p < 65536)) throw 0;
    return { hosts, port: o.p | 0, key };
  } catch {
    throw new Error('That isn’t an invite. Ask for the whole line, starting with openplan:');
  }
};

/** agents(): yours, as they are now. emit(state): something changed. */
export function makeShared({ agents, emit, port, every = 1200, gone = 9000 }) {
  const G = { mode: 'off', me: { name: '', body: '', at: [0, 0, 0] }, titles: true, people: new Map(), chat: [], n: 0, invite: '', err: '' };
  let server = null, timer = null, line = null, tick = 0, shown = '';
  const mine = () => ({
    ...G.me,
    agents: agents().slice(0, 24).map((a) => ({ id: a.id, name: a.name, body: a.body, run: RUNS.includes(a.run) ? a.run : 'own', st: a.st, title: G.titles ? str(a.title, 90) : '' })),
  });
  const state = () => ({
    mode: G.mode,
    name: G.me.name,
    titles: G.titles,
    invite: G.invite,
    err: G.err,
    people: [...G.people].map(([id, p]) => ({ id, name: p.name, body: p.body, at: p.at, agents: p.agents })),
    chat: G.chat.slice(-200),
  });
  const push = () => {
    const v = state(), s = JSON.stringify(v);
    if (s !== shown) {
      shown = s;
      emit(v);
    }
  };
  const said = (m) => {
    G.chat.push(m);
    if (G.chat.length > 400) G.chat.splice(0, 100);
  };
  let turn = 0; // starting takes a moment: whoever was overtaken in the meantime closes again
  const off = (err = '') => {
    turn++;
    clearInterval(timer);
    server?.close();
    server?.closeAllConnections?.();
    server = line = timer = null;
    Object.assign(G, { mode: 'off', invite: '', err, chat: [], n: 0 });
    G.people.clear();
    push();
  };

  /* the one who invites */
  async function host(name, titles) {
    off();
    const mineNow = turn, key = randomBytes(32), seen = new Map();
    const lines = new Map(), news = new Map();
    const srv = http.createServer({ requestTimeout: 8000, headersTimeout: 5000, connectionsCheckingInterval: 1500 }, async (q, r) => {
      const no = (c) => {
        r.writeHead(c, { connection: 'close' });
        r.end();
      };
      try {
        if (q.method !== 'POST' || q.url !== '/room') return no(404);
        q.setEncoding('latin1');
        let b = '';
        for await (const c of q) if ((b += c).length > 60000) return no(413);
        const m = open(key, 'in', b), id = createHash('sha256').update(String(m.secret)).digest('hex').slice(0, 12), n = +m.n;
        if (String(m.secret).length < 32 || !(n > (seen.get(id) || 0))) return no(409); // the same message twice counts once
        if (!G.people.has(id) && G.people.size >= MOST) return no(429);
        if (!seen.has(id)) {
          /* somebody can't use the room up by coming in again and again as somebody new */
          const from = q.socket.remoteAddress, L = (news.get(from) || []).filter((t) => Date.now() - t < 6e5);
          if (L.length >= 30) return no(429);
          news.set(from, [...L, Date.now()]);
          for (const k of seen.keys()) if (seen.size > 2000 && !G.people.has(k)) seen.delete(k);
        }
        seen.set(id, n);
        if (m.bye) G.people.delete(id);
        else {
          const p = person(m.me), taken = (x) => [G.me.name, ...[...G.people].filter(([k]) => k !== id).map(([, o]) => o.name)].some((o) => like(o) === like(x));
          /* nobody goes by a name that is taken, the host's above all */
          for (let k = 2, base = p.name; taken(p.name); k++) p.name = `${base.slice(0, 19)} (${k})`;
          G.people.set(id, { ...p, last: Date.now() });
          for (const t of (Array.isArray(m.say) ? m.say : []).slice(0, 5)) {
            const w = str(t, 4000);
            if (w) said({ n: ++G.n, by: id, name: G.people.get(id).name, t: w, ts: Date.now() });
          }
        }
        push();
        const since = num(m.since, 0, 1e9), all = [['host', { ...mine() }], ...[...G.people].filter(([k]) => k !== id)];
        r.writeHead(200, { 'content-type': 'text/plain' });
        r.end(seal(key, 'out', { n, you: id, people: all.map(([k, p]) => ({ id: k, name: p.name, body: p.body, at: p.at, agents: p.agents })), chat: G.chat.filter((c) => c.n > since).slice(-60) }));
      } catch {
        no(400);
      }
    });
    srv.maxConnections = 120;
    /* one computer keeps a few lines at most, so that a stranger can't take them all */
    srv.on('connection', (s) => {
      const k = s.remoteAddress, n = (lines.get(k) || 0) + 1;
      lines.set(k, n);
      s.once('close', () => lines.get(k) > 1 ? lines.set(k, lines.get(k) - 1) : lines.delete(k));
      if (n > 6) s.destroy();
      else s.setTimeout(10000, () => s.destroy());
    });
    const only = process.env.OFFICE_SHARE_HOST || '', fixed = +(process.env.OFFICE_SHARE_PORT || 0);
    let P = fixed || port + 1;
    for (const last = fixed || P + 12;; P++) {
      const e = await new Promise((ok) => {
        srv.once('error', ok);
        srv.listen(P, only || '0.0.0.0', () => (srv.off('error', ok), ok(null)));
      });
      if (!e) break;
      if (e.code !== 'EADDRINUSE' || P >= last) throw new Error(e.code === 'EADDRINUSE' ? `Port ${P} is taken by another program.` : e.message);
    }
    if (turn !== mineNow) return srv.close();
    srv.on('error', () => {});
    server = srv;
    const own = only ? [only] : Object.values(os.networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address).slice(0, 6);
    if (!own.length) {
      off();
      throw new Error('This computer isn’t on a network.');
    }
    Object.assign(G, { mode: 'host', titles: titles !== false, invite: pack({ h: own, p: P, k: key.toString('base64url') }) });
    G.me.name = str(name, 24) || 'Host';
    timer = setInterval(() => {
      for (const [id, p] of G.people) if (Date.now() - p.last > gone) G.people.delete(id);
      push();
    }, Math.min(2000, gone / 4));
    push();
  }

  /* the one who comes in */
  async function join(invite, name, titles) {
    const v = unpack(invite);
    off();
    G.me.name = str(name, 24) || 'Guest';
    G.titles = titles !== false;
    const L = line = { ...v, secret: randomBytes(24).toString('hex'), n: 0, since: 0, say: [], bad: 0, at: null };
    const post = async (h, o) => {
      const n = ++L.n, r = await fetch(`http://${h}:${L.port}/room`, { method: 'POST', headers: { 'accept-encoding': 'identity' }, body: seal(L.key, 'in', { ...o, secret: L.secret, n }), signal: AbortSignal.timeout(4000), redirect: 'error' });
      if (!r.ok) throw new Error(r.status === 429 ? 'The room is full.' : 'closed');
      if (r.headers.get('content-encoding')) throw new Error('closed');
      let t = '';
      for await (const c of r.body.pipeThrough(new TextDecoderStream('latin1'))) if ((t += c).length > 2e6) throw new Error('closed');
      const a = open(L.key, 'out', t);
      if (a.n !== n) throw new Error('closed');
      return a;
    };
    const turn = async () => {
      if (line !== L || L.busy) return;
      L.busy = true;
      const say = L.say.splice(0, 5);
      try {
        let a = null;
        for (const h of L.at ? [L.at] : L.hosts) {
          try {
            a = await post(h, { me: mine(), say, since: L.since });
            L.at = h;
            break;
          } catch (e) {
            if (L.at || /full/.test(e.message)) throw e;
          }
        }
        if (!a) throw new Error('closed');
        if (line !== L) return;
        L.bad = 0;
        G.mode = 'guest';
        G.err = '';
        G.people = new Map((Array.isArray(a.people) ? a.people : []).slice(0, MOST + 1).map((p) => [str(p?.id, 12).replace(/\W/g, ''), person(p)]).filter(([id]) => id));
        for (const c of Array.isArray(a.chat) ? a.chat : []) {
          const n = num(c?.n, 0, 1e9);
          if (n <= L.since) continue;
          L.since = n;
          said({ n, by: c.by === a.you ? 'you' : str(c.by, 12), name: str(c.name, 24), t: str(c.t, 4000), ts: num(c.ts, 0, 1e14) });
        }
        push();
      } catch (e) {
        L.say.unshift(...say);
        if (line !== L) return;
        if (++L.bad >= (L.at ? 8 : 1)) {
          const t = /full/.test(e.message) ? e.message : L.at ? 'The shared room has closed.' : 'Nobody answers there. Is their office open, and are you on the same network?';
          off(t);
          throw new Error(t);
        }
      } finally {
        L.busy = false;
      }
    };
    L.turn = turn;
    L.bye = () => L.at && post(L.at, { bye: true }).catch(() => {});
    await turn();
    timer = setInterval(() => turn().catch(() => {}), every);
  }
  return {
    state,
    host,
    join,
    async leave() {
      const b = line?.bye;
      if (b) await Promise.race([b(), new Promise((r) => setTimeout(r, 1200))]);
      off();
    },
    say(t) {
      t = str(t, 4000);
      if (!t || G.mode === 'off') return;
      if (G.mode === 'host') {
        said({ n: ++G.n, by: 'host', name: G.me.name, t, ts: Date.now() });
        push();
      } else {
        line.say.push(t);
        line.turn().catch(() => {});
      }
    },
    at(x, z, yaw, body) {
      G.me.at = [num(x, -30, 60), num(z, -12, 12), num(yaw, -10, 10)];
      if (BODY.test(body)) G.me.body = body;
    },
  };
}
