// The real thing: starts Claude Code, Codex and Grok the way the office does, on your own sign-ins, and checks that they do what an office needs.
// It uses a little of your allowance, so it only runs when you ask for it: npm run test:real
//   node --test test/real/agents.mjs                    everybody who is ready on this computer
//   REAL=claude,codex node --test test/real/agents.mjs  only these
//   CROWD=6 …                                           how many work at the same time in the last test (0 leaves it out)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { open } from '../office.mjs';
const NAMES = { claude: 'Ada', codex: 'Ben', grok: 'Cleo' }, CROWD = +(process.env.CROWD ?? 6);
/* the small ones: this is about the office, not about how clever they are */
const SMALL = { claude: { model: 'haiku' }, codex: { effort: 'low' }, grok: {} };
const WORN = /reached its limit|usage limit|rate limit|limit reached|out of credits|too many requests|quota|upgrade your plan/i;
const O = await open(test, { CLAUDE_BIN: undefined, CODEX_BIN: undefined, GROK_BIN: undefined }),
  want = (process.env.REAL || 'claude,codex,grok').split(','),
  ready = want.filter((k) => O.room.runs[k] === 'ready'),
  A = {},
  out = {};
const its = (a, from = 0) => a.msgs.slice(from).filter((m) => m.f === 'it').map((m) => m.t).join('\n');
const quiet = (a) => !a.talk && !a.ask && !a.queue?.length && !['work', 'ask'].includes(a.st);
const files = (a) => fs.readdirSync(a.cwd).filter((f) => !f.startsWith('.')).sort();
/** Says something and waits for the answer. Every question about permission goes to `may`; without one nothing should be asked. */
async function talk(a, text, { may, s = 100 } = {}) {
  const n = a.msgs.length, asked = [];
  await O.say(a, text);
  let seen = null;
  await O.until(async () => {
    if (a.ask && a.ask.id !== seen) {
      seen = a.ask.id;
      const q = `${a.ask.q || ''} ${a.ask.d || ''}`;
      asked.push(q);
      const yes = !!may?.(q), o = a.ask.o.find((x) => x.t === (yes ? 'Allow once' : 'Don’t allow'));
      assert.ok(o, `${a.name} asks without the usual choices: ${JSON.stringify(a.ask.o.map((x) => x.t))}`);
      await O.call('answer', { id: a.id, ask: a.ask.id, option: o.id });
    }
    return a.msgs.length > n + 1 && its(a, n) && quiet(a) || a.st === 'err' || a.msgs.slice(n).some((m) => m.f === 'sys' && WORN.test(m.t));
  }, s);
  const said = a.msgs.slice(n).filter((m) => m.f !== 'me').map((m) => m.t).join('\n');
  /* an account at its limit says nothing about the office */
  if (WORN.test(said) && !its(a, n).trim() || a.st === 'err' && WORN.test(said)) out[a.run] = said.split('\n')[0];
  return { said: its(a, n), all: said, asked };
}
/** the same check for everybody at once, each reported on its own */
const each = (name, f) =>
  test(name, { concurrency: true }, async (t) => {
    if (!ready.length) return t.skip('nobody is ready on this computer');
    await Promise.all(ready.map((k) =>
      t.test(O.room.kinds?.[k]?.name || k, async (t) => {
        if (out[k]) return t.skip(`its account is at a limit: ${out[k]}`);
        await f(k, A[k], t);
        if (out[k]) t.skip(`its account is at a limit: ${out[k]}`);
      })
    ));
  });
const word = (k) => ({ claude: 'marmalade', codex: 'lighthouse', grok: 'periwinkle' })[k];

test('who is ready on this computer', () => {
  console.log('  ready:', ready.join(', ') || 'nobody', want.length > ready.length ? `(not ready: ${want.filter((k) => !ready.includes(k)).join(', ')})` : '');
  assert.ok(ready.length, 'Sign in to at least one agent first: open-plan check');
});

each('arrives and answers', async (k) => {
  A[k] = await O.hire(NAMES[k], { run: k, trust: 'ask', ...SMALL[k] });
  const r = await talk(A[k], `Remember this word for later: ${word(k)}. Answer with only the word “ready”.`);
  if (!out[k]) assert.match(r.said, /ready/i);
});

each('does a job: writes the file it was asked for, after asking', async (k, a) => {
  const r = await talk(a, 'Create a file hello.txt in your folder with exactly this one line in it: made in the office', {
    may: (q) => /hello\.txt/.test(q) && !/\brm\b|curl|https?:/.test(q),
  });
  if (out[k]) return;
  assert.deepEqual(files(a), ['hello.txt'], r.all);
  assert.equal(fs.readFileSync(path.join(a.cwd, 'hello.txt'), 'utf8').trim(), 'made in the office');
  /* Codex works inside its folder without asking; the others ask first */
  if (k !== 'codex') assert.ok(r.asked.length, 'it wrote without asking');
});

each('takes no for an answer', async (k, a, t) => {
  if (k === 'codex') return t.skip('Codex may change its own folder without asking');
  const r = await talk(a, 'Now create a file second.txt with the word no in it. If you are not allowed to, leave it and say so.', { may: () => false });
  if (out[k]) return;
  assert.ok(r.asked.length, 'it never asked');
  assert.ok(!files(a).includes('second.txt'), 'it wrote the file anyway');
});

each('stops when told, and what it started stops too', async (k, a) => {
  const mark = `${7000 + ready.indexOf(k)}`,
    up = () => {
      try {
        return execFileSync('pgrep', ['-f', `sleep ${mark}`]).toString().trim();
      } catch {
        return '';
      }
    };
  const n = a.msgs.length;
  await O.say(a, `Run this exact shell command in the foreground, nothing else, and wait for it: sleep ${mark}`);
  await O.until(async () => {
    if (a.ask) {
      const q = `${a.ask.q || ''} ${a.ask.d || ''}`, ok = q.includes(`sleep ${mark}`);
      await O.call('answer', { id: a.id, ask: a.ask.id, option: a.ask.o.find((x) => x.t === (ok ? 'Allow once' : 'Don’t allow')).id });
      await new Promise((r) => setTimeout(r, 400));
    }
    return up() || its(a, n) && quiet(a);
  }, 60);
  assert.ok(up(), 'it never started the command: ' + its(a).slice(-300));
  await O.call('halt', { id: a.id });
  await O.until(() => quiet(a) && !up(), 20);
});

test('they remember after the office was closed and opened again', async (t) => {
  if (!ready.some((k) => !out[k])) return t.skip('nobody left');
  await O.stop();
  await O.start();
  await Promise.all(
    ready.filter((k) => !out[k]).map(async (k) => {
      const a = A[k] = O.A.get(A[k].id);
      const r = await talk(a, 'Which word did I ask you to remember? Answer with only that word.');
      if (!out[k]) assert.match(r.said, new RegExp(word(k), 'i'), k);
    }),
  );
});

test('one asks another, and brings back the answer', async (t) => {
  const L = ready.filter((k) => !out[k]).map((k) => A[k]);
  if (L.length < 2) return t.skip('it takes two');
  const [a, b] = L, n = b.msgs.length;
  await O.say(a, `I gave ${b.name} a word to remember too, a different one from yours. Ask ${b.name} this: “Which word did the person who runs the office give you to remember?” Then tell me ${b.name}’s word.`);
  await O.until(() => new RegExp(word(b.run), 'i').test(its(a)) && quiet(a) && quiet(b), 100);
  assert.ok(b.msgs.slice(n).some((m) => m.f === 'mate' && m.by === a.id), `${b.name} was never asked`);
});

test('a meeting: everybody says something, and it ends with notes', async (t) => {
  const L = ready.filter((k) => !out[k]).map((k) => A[k]);
  if (L.length < 2) return t.skip('it takes two');
  await O.call('gather', { place: 'table', ids: L.map((a) => a.id) });
  const from = O.events.length, said = () => O.events.slice(from).filter((e) => e.k === 'circle' && e.m.by !== 'you');
  await O.call('table', { text: 'We need a name for the office plant. Suggest one name each, in one short sentence. Use no tools.' });
  await O.until(() => new Set(said().map((e) => e.m.by)).size === L.length && L.every(quiet), 100);
  await O.call('writeUp');
  const m = (await O.until(() => O.events.findLast((e) => e.k === 'meeting' && e.m.notes?.summary), 60)).m;
  assert.ok(m.notes.summary.length > 10);
  await O.call('part', { place: 'table' });
});

test('the pub: they pick up on each other', async (t) => {
  const L = ready.filter((k) => !out[k]).map((k) => A[k]);
  if (L.length < 2) return t.skip('it takes two');
  await O.call('gather', { place: 'pub', ids: L.map((a) => a.id) });
  const from = O.events.length;
  await O.call('table', { text: 'Cheers! What is the oddest thing about working in an office?' });
  await O.until(() => new Set(O.events.slice(from).filter((e) => e.k === 'circle' && e.m.by !== 'you').map((e) => e.m.by)).size >= 2 && L.every(quiet), 100);
  /* one question of the game: everybody answers in a line, and it isn't the usual "nothing to add" */
  await O.call('play', { rounds: 1 });
  const game = () => O.events.findLast((e) => e.k === 'game')?.game;
  await O.until(() => game()?.state === 'pick', 70);
  const g = game();
  t.diagnostic([g.q, ...g.answers.map((x) => `${x.name}: ${x.t}`)].join(' | '));
  assert.ok(g.answers.length >= 2, 'at least two answered');
  for (const x of g.answers) assert.ok(x.t.length > 1 && x.t.length < 200, x.t);
  await O.call('point', { id: g.answers[0].id });
  await O.until(() => game()?.state === 'end');
  await O.call('part', { place: 'pub' });
});

test(`${CROWD} at work at the same time`, async (t) => {
  const K = ready.filter((k) => !out[k]);
  if (!CROWD || !K.length) return t.skip('nobody left');
  const L = await Promise.all(
    Array.from({ length: CROWD }, (_, i) => O.hire('Crowd' + (i + 1), { run: K[i % K.length], trust: 'edits', ...SMALL[K[i % K.length]] })),
  );
  await Promise.all(L.map(async (a, i) => {
    const r = await talk(a, `Create a file number.txt in your folder with only the number ${i * 111 + 7} in it.`, {
      may: (q) => /number\.txt/.test(q) && !/\brm\b|curl|https?:/.test(q),
      s: 140,
    });
    if (out[a.run]) return;
    assert.deepEqual(files(a), ['number.txt'], `${a.name} (${a.run}): ${r.all}`);
    assert.equal(fs.readFileSync(path.join(a.cwd, 'number.txt'), 'utf8').trim(), String(i * 111 + 7), a.name);
  }));
});

test('nothing is left running when the office closes', async () => {
  const kids = () => {
    try {
      return execFileSync('pgrep', ['-P', String(O.p.pid)]).toString().trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
  };
  const had = kids();
  await O.stop();
  await O.until(() =>
    had.every((p) => {
      try {
        process.kill(+p, 0);
        return false;
      } catch {
        return true;
      }
    }), 10);
});
