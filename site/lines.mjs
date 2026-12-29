// Everything the practice agents can say on the public page, sentence by sentence, for site/record.mjs. It reads the lines out of web/app.js, web/fun.js and web/play.js, so they are only written once.
import { readFileSync } from 'node:fs';
import { SAMPLES } from '../web/samples.js';
import { LINES } from '../web/practice.js';
import { SAID } from '../web/said.js';
const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8'), fun = readFileSync(new URL('../web/fun.js', import.meta.url), 'utf8'),
  play = readFileSync(new URL('../web/play.js', import.meta.url), 'utf8');
const cut = (s, a, b) => {
  const i = s.indexOf(a), j = s.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('Not found any more: ' + a);
  return s.slice(i + a.length, j);
};
/* the sentences as the voice cuts them */
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
const { makeVoice } = await import('../web/voice.js');
const split = async (t) => {
  const L = [],
    V = makeVoice({ world: () => ({ ear: () => [1, 0], say: (_, x) => (L.push(x), 0), hush() {} }), on() {}, bubble() {}, problem() {}, silent() {} });
  V.on = false;
  await new Promise((ok) => V.say({ id: 'x', body: '' }, t, 2, ok));
  return L;
};
export async function lines() {
  const all = new Set(), own = SAMPLES.map(() => new Set()), low = (t) => t[0].toLowerCase() + t.slice(1), short = (t) => t;
  const every = (s) => new Function('return ' + s)();
  const say = (a) => {
    const got = [],
      fresh = (L) => (got.push(...L), L[0]),
      SAY = new Function('real', 'fresh', 'low', 'short', `return {${cut(app, 'const SAY = {', '\n};')}}`)(() => false, fresh, low, short);
    for (const k in SAY) {
      const r = SAY[k](a);
      if (typeof r === 'string') got.push(r);
    }
    return got;
  };
  const RUN = 'It was a practice run, so there’s nothing real to open.',
    asks = say({ st: 'ask', title: '§', short: '§', job: '' }).filter((t) => /decision from|your decision|your call/.test(t));
  for (const st of ['free', 'ask', 'done', 'work']) for (const t of say({ st, title: '§', short: '§', job: 'x' })) if (!t.includes('§')) all.add(t);
  for (const t of say({ st: 'done', title: '§', short: RUN, job: 'x' })) if (t.includes(RUN)) all.add(t);
  all.add(`${RUN} Give me something new and I’ll start.`).add('It’s finished. Give me something new and I’ll start.').add(
    'Hey, good to meet you. What are we working on?',
  ).add('Hey, good to meet you. Good to be here. What do you need?').add('I can’t go on until you pick one of those.');
  for (const [q] of every(`[${cut(app, 'const ASKS = [', '\n];')}]`)) for (const t of ['', ...asks]) all.add(`${t} ${q}`);
  for (const c of every(`[${cut(app, '  CHAT = [', '\n  ];')}]`)) c.l.forEach((t) => all.add(t));
  for (const [, L] of every(`[${cut(fun, 'const DEMO = [', '\n];')}]`)) L.forEach((t) => all.add(t));
  all.add('I’m only a practice agent. A real one would have won with this.');
  for (const m of app.matchAll(/opener\((\[[\s\S]*?\])\)/g)) every(m[1]).forEach((t) => all.add(t));
  every(`[${cut(app, 'const P = [', ']')}]`).forEach((t) => all.add(t));
  every(`['I’d start${cut(app, "const lines = ['I’d start", ';\n')}`).forEach((t) => all.add(t));
  every(cut(app, 'Still going on my job: ${low(a.title)}.` : ', '[i % 3]')).forEach((t) => all.add(t));
  for (const x of SAMPLES) all.add(`Nothing on my desk, so I can take something on. ${x.name}, what about you?`);
  LINES.forEach((t) => all.add(t));
  for (const k of ['HIT', 'RUN', 'MISS', 'BOT']) every(`[${cut(play, k + ' = [', ']')}]`).forEach((t) => all.add(t));
  all.add('Everybody say “merge conflict”.');
  for (const [n, x] of ['read the request', 'work out what’s needed', 'do the work', 'check it'].entries()) all.add(`Noted. I’m on step ${n + 1} of 4: ${x}.`);
  [
    'Hello!',
    'Hey. You’re up late.',
    'Morning. You’re early.',
    'Morning!',
    'Good morning.',
    'Hey, good afternoon.',
    'Hi, there you are.',
    'Evening!',
    'See you.',
    'Thanks, bye!',
    'Cheers!',
    'Go on, then. Cheers.',
    'You’re very kind. Cheers!',
    'I’m free, so I can take something.',
    'I’m free if you need me.',
    'Hm. Let me think about that.',
    'Good question. Give me a moment.',
    'One second, I want to get this right.',
    'Bear with me, I’m still thinking.',
  ].forEach((t) => all.add(t));
  /* each one's own job, said only in their own voice */
  SAMPLES.forEach((s, i) => {
    const add = (t) => own[i].add(t), T = s.title && low(s.title);
    if (!T) return;
    add(s.end);
    for (const w of s.work || []) if (w.ask) { for (const t of ['', 'I’m waiting for you on one thing.', ...asks]) add(`${t} ${w.ask}`); }
    for (const t of say({ st: 'done', title: s.title, short: s.end, job: s.title })) if (t.includes(s.end)) add(t);
    add(`${s.end} Give me something new and I’ll start.`);
    add(`Hey. Still on this one: ${T}.`),
      add(`I’m on ${T}.`),
      add(`I’m done with my job: ${T}. ${s.end}`),
      add(`My job is finished: ${T}.`),
      add(`Still going on my job: ${T}.`);
    s.steps.forEach((x, n) => (add(`Noted. I’m on step ${n + 1} of ${s.steps.length}: ${low(x)}.`), add(`I’m on ${T}, step ${n + 1} of ${s.steps.length}.`)));
  });
  const texts = [...new Set([...all, ...own.flatMap((x) => [...x])])],
    cutUp = new Map(await Promise.all(texts.map(async (t) => [t, await split(t)]))),
    out = [];
  for (const [v] of SAID) for (const t of all) for (const x of cutUp.get(t)) out.push([v, x]);
  own.forEach((L, i) => L.forEach((t) => cutUp.get(t).forEach((x) => out.push([SAID[i][0], x]))));
  return [...new Set(out.map((x) => x.join('|')))].map((x) => [x.slice(0, x.indexOf('|')), x.slice(x.indexOf('|') + 1)]);
}
if (process.argv[1]?.endsWith('lines.mjs')) {
  const L = await lines(), n = new Set(L.map((x) => x[1]));
  console.log(L.length + ' recordings of ' + n.size + ' sentences');
  if (process.argv[2]) console.log([...n].join('\n'));
}
