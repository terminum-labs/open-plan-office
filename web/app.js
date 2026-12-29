// Who works here, what they are doing, and how they speak up. Drawing and walking are in world.js; real agents come through link.js.
import { open, PEOPLE } from './world.js';
import { connect } from './link.js';
import { ENGINES, makeVoice, spoken } from './voice.js';
import { atNames, ears } from './ears.js';
import { drawDesk, program, reckon } from './desk.js';
import { makeFun } from './fun.js';
import { makePlay } from './play.js';
import { makeMates } from './mates.js';
import { makeSound } from './sound.js';
import { practice } from './practice.js';
import { SAID as RECORDED } from './said.js';
import { again, badge, CALL, count, form as hostForm, HOST, nudge, unlock } from './host.js';
import { practice as practiceWork, SAMPLES } from './samples.js';
import { diffHtml, doing, esc, md, step, summary } from './text.js';
const $ = (i) => document.getElementById(i),
  pick = (L) => L[Math.floor(Math.random() * L.length)],
  face = (b) => `style="background-image:url(./data/faces/${b}.webp)"`,
  wait = (s) => new Promise((r) => setTimeout(r, s * 1000)),
  plain = (t) => t.replace(/```[\s\S]*?```/g, ' ').replace(/[`*#]+/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim(),
  short = (t, n = 60) => t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t,
  low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const NAMES = [
  'Nora',
  'Theo',
  'Priya',
  'Sam',
  'Ines',
  'Leo',
  'Ada',
  'Omar',
  'Maya',
  'Jonas',
  'Lina',
  'Felix',
  'Rosa',
  'Hugo',
  'Esme',
  'Tariq',
  'Clara',
  'Arlo',
  'Mina',
  'Ravi',
  'Freya',
  'Milo',
  'Zara',
  'Otis',
  'Greta',
  'Kofi',
  'Alma',
  'Idris',
  'Vera',
  'Dev',
  'Juno',
  'Emil',
  'Leila',
  'Noah',
  'Suki',
  'Bruno',
  'Anya',
  'Cyrus',
  'Wren',
  'Luca',
];
/* a body for a name: only so that voice and body fit together */
const S = {
    l: [],
    n: 1,
    sel: null,
    view: 'none',
    voice: true,
    visitor: null,
    meet: null,
    run: 'sample',
    link: null,
    engaged: false,
    quiet: 0,
    q: '',
    chat: [],
    heard: 0,
    more: false,
    old: {},
    models: {},
    meetings: [],
    open: new Set(),
    files: [],
    wide: localStorage.wide === '1',
  },
  by = (id) => S.l.find((a) => a.id === id);
let W, V, A = null, X = null, FUN = null, PLAY = null, claude = null;
/* what each person runs on: name and colour, the same everywhere in the room */
const KIND = {
    claude: ['Claude Code', '#e58a6a'],
    codex: ['Codex', '#7fd1b9'],
    grok: ['Grok', '#e9e6df'],
    bot: ['Grok bot', '#b7a6ff'],
    sample: ['Practice', '#a39c90'],
    mate: ['Colleague', '#f0c674'],
    own: ['Own agent', '#cfc6b8'],
  },
  /* the office program says what else is possible: other programs, and ones you added yourself */
  MORE = new Map(),
  kinds = (L) => {
    for (const k of MORE.keys()) delete KIND[k];
    MORE.clear();
    for (const o of L || []) {
      MORE.set(o.id, o);
      KIND[o.id] = [o.name, o.color || '#cfc6b8'];
    }
  },
  /* on the public page nobody may pass for a real Claude Code, Codex or Grok */
  kind = (a) => KIND[!HOST && a.as || a.run] || KIND.own,
  chip = (a) => `<small class="chip" style="--c:${kind(a)[1]}">${esc(kind(a)[0])}</small>`,
  real = (a) => a.run !== 'sample',
  api = (p, b) =>
    S.link.call(p, b).catch((e) => {
      note(e.message);
      return null;
    });
let noteT = 0;
function note(t) {
  const n = $('note');
  n.textContent = t;
  n.hidden = false;
  clearTimeout(noteT);
  noteT = setTimeout(() => n.hidden = true, 6500);
}

// ---- things people say
/* nobody says what somebody else has just said */
const SAID = [];
function fresh(L) {
  const l = L.filter((t) => !SAID.includes(t)), t = pick(l.length ? l : L);
  SAID.push(t);
  if (SAID.length > 14) SAID.shift();
  return t;
}
const SAY = {
  ready: (a) => fresh(['Hey, I’m ready. What’s the job?', 'Hi, I’m ready when you are.', 'Ready. Where do you want me to start?']),
  start: (a) => fresh(['On it.', 'Got it. I’ll come and find you when it’s done.', 'Sure, starting now.', 'Leave it with me.']),
  ask: (a) =>
    real(a) ? fresh(['Hey, quick one.', 'Hey, got a second?', 'I need you for a moment.']) : fresh([
      'Hey, got a second? I need your decision.',
      'Hey, quick one. I need a decision from you.',
      'Sorry to interrupt. This one’s your call.',
    ]),
  done: (a) =>
    real(a) ? `${fresh(['Hey!', 'Hi, me again.', 'Hey, got something for you.'])} ${a.short || 'I’m done.'}` : a.job
      ? fresh([
        `Hey, I’m done. ${a.short || 'Have a look when you can.'}`,
        `Done! ${a.short || 'It’s ready for you.'}`,
        `Finished. ${a.short || 'Want to see it?'}`,
      ])
      : 'Hey, I’m done.',
  over: (a) => fresh(['Over here when you have a minute.', 'Hey! I need you for a second.', 'Can you look at this?', 'I’m stuck until you decide.']),
  pass: (a) =>
    a.st === 'work'
      ? real(a)
        ? fresh(['Hey. Still on it.', 'Hi. Not done yet.', 'Hey, working on it.', 'Hi. In the middle of it.', 'Hey. I’ll tell you when it’s done.'])
        : fresh([`Hey. Still on this one: ${low(short(a.title, 44))}.`, 'Hi. Going well, not done yet.', 'Hey, nearly there.', 'Hi. Don’t mind me.'])
      : a.st === 'done'
      ? fresh([
        'Hey, that’s finished, by the way.',
        'It’s ready when you want to look.',
        'All done here. Have a look when you can.',
        'That one’s finished. Want to go through it?',
        'Hi. Mine’s done, whenever you’re ready.',
      ])
      : a.st === 'ask'
      ? fresh(['Ah, good, you’re here. I need a decision.', 'There you are. Quick question.'])
      : fresh(['Hey. I’m free if you need something.', 'Hi! Got anything for me?', 'Hey, how’s it going?', 'Hi. Nothing on my desk right now.', 'Hey. I could take something on.']),
  bye: (a) => fresh(['No rush. I’ll be at my desk.', 'I’ll be at my desk when you’re ready.']),
  thanks: (a) => fresh(['Thanks, that’s all I needed.', 'Great, carrying on.', 'Perfect, thanks.']),
};
// ---- agents
function make(o) {
  const used = new Set(S.l.map((a) => a.body)),
    a = {
      id: 'p' + S.n++,
      name: 'Nora',
      body: PEOPLE.find((b) => !used.has(b)) || pick(PEOPLE),
      run: 'sample',
      st: 'free',
      title: '',
      msgs: [],
      steps: [],
      at: 0,
      unread: 0,
      said: 0,
      ...o,
    };
  S.l.push(a);
  return a;
}
const set = (a, st) => {
  a.st = st;
  W?.busy(a.id, st === 'work');
  W?.mood(a.id, st === 'done' ? 1 : st === 'ask' ? -1 : 0);
  if (st !== 'ask' && st !== 'done') W?.raise(a.id, false);
  if (st === 'work') a.since ||= Date.now();
  else a.since = 0;
  draw();
};
const tell = (a, t, f = 'it') => {
  const m = { id: 'm' + S.n++, ts: Date.now(), f, t };
  a.msgs.push(m);
  if (f === 'it' && S.sel !== a.id) a.unread++;
  draw();
  return m;
};
function give(a, text) {
  Object.assign(a, { title: short(text.split('\n')[0], 80), job: text, steps: ['Read the request', 'Work out what’s needed', 'Do the work', 'Check it'], at: 0, ask: null });
  a.short = 'It was a practice run, so there’s nothing real to open.';
  a.yours = true;
  count('job');
  a.work = practiceWork(text);
  a.wi = 0;
  a.log = [...(a.log || []).slice(-30)];
  a.since = 0;
  a.t0 = Date.now();
  set(a, 'work');
}
const ASKS = [
  ['Do you want the quick version first, or the thorough one?', ['Quick version first', 'Go thorough']],
  ['Who is this for: you, or the whole team?', ['Just me', 'The whole team']],
  ['Two sources disagree. Which one do I trust?', ['The newer one', 'The original', 'Show me both']],
  ['This could take a while. Shall I split it into parts?', ['Split it', 'Keep it whole']],
  ['I found something outside the job. Do I look into it?', ['Yes, take a look', 'Stick to the job']],
];
/* people who asked exactly the same thing can get one answer. Never for real agents: each of their requests is its own decision */
const same = (a) => a?.ask && a.run === 'sample' ? S.l.filter((b) => b !== a && b.run === 'sample' && b.ask?.q === a.ask.q) : [];
/* the practice run: pieces of work on a clock, sometimes a question, never a made-up result */
function clock(dt) {
  for (const a of S.l) {
    if (a.run !== 'sample' || a.st !== 'work' || !a.work) continue;
    a.in = (a.in ?? 0) - dt;
    if (a.in > 0) continue;
    const old = a.log.at(-1);
    if (old?.st === 'run') {
      Object.assign(old, { st: old.bad ? 'bad' : 'ok', end: Date.now() });
      a.in = 1 + Math.random() * 2.5;
      a.now = '';
      draw();
      continue;
    }
    let v = a.work[a.wi++];
    if (v?.maybe) {
      if (Math.random() < .35) {
        const [q, o] = pick(ASKS);
        v = { ask: q, o };
      } else v = a.work[a.wi++];
    }
    if (!v) {
      a.at = a.steps.length;
      a.jobs = [...(a.jobs || []), { id: 's' + S.n++, title: a.title, ts: a.t0 || Date.now(), end: Date.now(), st: 'done', n: a.log.length, files: [...new Set(a.log.filter((x) => x.path && x.k !== 'read').map((x) => x.path))].map((path) => ({ path })) }];
      tell(a, `Done: ${low(a.title)}. ${a.short || ''}`.trim());
      raiseIt(a, 'done');
      FUN?.cheer(a);
    } else if (v.ask) {
      a.ask = { id: 'q' + S.n++, q: v.ask, o: v.o.map((t, i) => ({ id: i, t })) };
      tell(a, a.ask.q, 'ask');
      raiseIt(a, 'ask');
    } else {
      a.at = v.s;
      a.in = v.d;
      a.log.push({ ...v, id: a.id + '-' + S.n++, st: 'run', ts: Date.now(), out: '', later: v.out, fresh: true });
      const x = a.log.at(-1);
      a.now = doing(x);
      if (v.out) setTimeout(() => (x.out = x.later, draw()), v.k === 'run' ? v.d * 350 : 900);
      draw();
    }
  }
}
function raiseIt(a, k) {
  set(a, k);
  a.need = k;
  a.needAt = performance.now();
  if (k === 'ask' && S.sel !== a.id) W.raise(a.id, true);
  if (S.sel !== a.id && !(a.belled > performance.now() - 20000)) {
    a.belled = performance.now();
    A?.bell(k === 'ask');
  }
  if (S.sel === a.id && S.engaged) {
    a.need = null;
    speak(a, k === 'ask' ? a.ask.q : SAY.done(a), 2);
  }
}
/* You can allow only what you have had in front of you: something short says all in the question; anything else is read in the conversation, to its end */
function unread(a, o) {
  if (!real(a) || !a.ask.d && !a.ask.diff || /^(no|decline|reject)/i.test(o.id) || o.t === 'Don’t allow') return false;
  const P = S.view === 'talk' && S.sel === a.id ? [...panel.querySelectorAll(`.card[data-ask="${CSS.escape(a.ask.id)}"] pre`)] : [];
  if (!P.length) {
    engage(a);
    note('Here is exactly what they want to do. Read it, then answer.');
    return true;
  }
  const p = P.find((x) => !x.dataset.read && x.scrollHeight - x.scrollTop - x.clientHeight > 12);
  if (!p) return false;
  note('There is more to read. Scroll to the end first.');
  p.focus();
  return true;
}
function answer(a, i, quiet) {
  if (!a?.ask) return;
  const o = a.ask.o[i];
  if (!o || unread(a, o)) return;
  PLAY?.did('ask');
  if (real(a)) {
    const k = a.ask;
    a.ask = null;
    a.need = null;
    V.stop();
    api('answer', { id: a.id, ask: k.id, option: o.id });
    set(a, 'work');
    if (S.visitor?.id === a.id) dismiss(.6);
    return;
  }
  if (!quiet && S.all) {
    const L = same(a);
    S.all = false;
    L.forEach((b) => {
      answer(b, i, true);
      b.unread = 0;
    });
  }
  const k = a.ask;
  a.ask = null;
  a.need = null;
  tell(a, o.t, 'me').pick = true;
  if (!quiet) speak(a, SAY.thanks(a), 2);
  a.in = 2;
  set(a, 'work');
  if (S.visitor?.id === a.id) dismiss(1.6);
}

// ---- speaking up
const bubble = (a, t, s = 0) => {
  if (t && inC(a.id)) {
    reveal(a);
    W.heed(a.id);
    const h = W.agents.get(a.id)?.p.head;
    const O = C.ids.filter((i) => i !== a.id);
    O.forEach((i) => {
      W.look(i, h);
      by(i).said = 0; // one person speaks at a time, so one bubble shows
    });
    /* talk to the one you answer, then to the table */
    const last = O.find((i) => i === C.spoke), named = O.find((i) => t.includes(by(i)?.name)), to = named || (C.talk?.on ? last : null);
    W.look(a.id, (to && W.agents.get(to)?.p.head) || 'you');
    if (to && C.spoke !== a.id) setTimeout(() => inC(a.id) && a.said > performance.now() && !named && W.look(a.id, 'you'), 2200);
    C.spoke = a.id;
    /* somebody nods along now and then */
    const nods = O[Math.floor(Math.random() * O.length * 1.6)];
    if (nods) setTimeout(() => inC(nods) && W.nod(nods), 900 + Math.random() * 1500);
  }
  a.line = t;
  a.said = t ? performance.now() + Math.max(2200, s * 1000 + 700) : 0;
};
/** level 0: small talk, 1: wants you, 2: in conversation. Returns false when somebody else is talking. */
function speak(a, t, level = 1) {
  return !!a && !!W.agents.get(a.id) && V.say(a, t, level);
}

// ---- who comes over, who calls out, who waits
const free = () => !PLAY?.busy() && S.view === 'none' && !S.meet && !S.pub && !S.moving && !typing();
const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
/* what their hands do follows what is on their screen */
const HANDS = { term: 'watch', web: 'read', find: 'read', app: 'watch', none: 'watch' };
function hands() {
  for (const a of S.l) {
    if (a.st !== 'work') continue;
    const v = itemsOf(a).at(-1);
    W.how(a.id, !v ? 'watch' : v.st !== 'run' ? (Date.now() - (v.end || v.ts || 0) < 2500 ? 'type' : 'watch') : v.k === 'write' || v.k === 'edit' ? 'type' : v.k === 'read' ? 'read' : v.k === 'run' && Date.now() - (v.ts || 0) < 2500 ? 'type' : HANDS[program(v)] || 'read');
  }
}
/* people with nothing to do don't sit still all day: a coffee, a look out of the window, a word with somebody */
const SPOTS = [
    { k: 'coffee', at: [[4.75, 5.95], [5.45, 5.7]], see: [4.75, 1.2, 6.7] },
    { k: 'coffee', at: [[6.5, 5.85], [7.2, 5.7]], see: [6.6, 1.2, 6.7] },
    { k: 'coffee', table: true, at: [[4.55, 3.92], [5.5, 3.95]], see: [5.1, 1.15, 2.4] },
    { k: 'coffee', table: true, at: [[3.42, 3.35], [4.05, 3.94]], see: [5.2, 1.1, 3] },
    { k: 'view', at: [[3.35, -6.3], [2.7, -6.35]], see: [3, 1.7, -20] },
    { k: 'art', at: [[1.15, -3.4], [1.2, -2.7]], see: [0, 1.7, -3.55] },
  ],
  /* small talk: k is where it fits, h which light */
  CHAT = [
    { h: 'two', l: ['Did you see the light on the dome this morning?', 'I did. Best desk in London, this.'] },
    { h: 'two', l: ['Have you had lunch yet?', 'Not yet. Soon, I hope.'] },
    { h: 'gold', l: ['Look at that light.', 'I know. Nobody gets anything done at this hour.'] },
    { h: 'gold', l: ['Nearly time to go.', 'Don’t say that out loud.'] },
    { h: 'dusk', l: ['Dark already.', 'It suits the place, though.'] },
    { h: 'dusk', l: ['Still here?', 'Just finishing up. You?'] },
    { k: 'coffee', l: ['Is this the good coffee?', 'It’s the only coffee. So, yes.'] },
    { k: 'coffee', l: ['Whose mug is this?', 'Yours now.'] },
    { k: 'coffee', l: ['Is there any milk left?', 'Check behind the oat one.'] },
    { k: 'view', l: ['Do you ever just look out of the window?', 'Only when I’m thinking. So, often.'] },
    { k: 'view', l: ['How old is it, the cathedral?', 'Over three hundred years. Looks good on it.'] },
    { k: 'art', l: ['Is it hanging straight?', 'It is now that you’ve asked.'] },
    { k: 'art', l: ['What do you think it is?', 'A very calm egg.'] },
    { l: ['How’s your day going?', 'Quiet, for once. Yours?'] },
    { l: ['I’d take a second monitor over a second cup.', 'I’d take both.'] },
  ];
const sideW = () => innerWidth > 760 ? $('side').getBoundingClientRect().right : 0;
let lifeT = 14;
function life(dt) {
  for (const a of S.l) {
    const b = a.brk;
    if (!b) continue;
    const off = S.sel === a.id || S.visitor?.id === a.id || S.meet?.includes(a.id) || S.pub?.includes(a.id) || a.away;
    if (off) {
      a.brk = null;
      W.drink(a.id, false);
    } else if (['work', 'ask'].includes(a.st) || a.need === 'ask' || a.need === 'done' || a.talk || (b.t -= dt) < 0) {
      a.brk = null;
      W.drink(a.id, false);
      W.home(a.id);
    }
  }
  if ((lifeT -= dt) > 0 || S.pub || S.moving || S.party) return;
  lifeT = 9 + Math.random() * 16;
  const out = S.l.filter((a) => a.brk).length,
    L = S.l.filter((a) => !a.brk && !a.need && !a.talk && !a.away && (a.st === 'free' || a.st === 'done') && W.state(a.id) === 'seat' && S.sel !== a.id && S.visitor?.id !== a.id && !S.meet?.includes(a.id) && W.me.peek !== a.id && !(a.rest > performance.now()))
      .sort(() => Math.random() - .5);
  if (!L.length || out >= Math.max(2, Math.ceil(S.l.length / 6))) return;
  const spot = pick(SPOTS.filter((s) => !(S.meet && s.k !== 'coffee' && s.at[0][0] > 3.9) && s.at.every(([x, z]) => W.free(x, z)) && (!s.table || SPOTS[0].at.every(([x, z]) => W.free(x, z)))));
  if (!spot) return;
  const two = L.length > 1 && out + 2 <= Math.max(2, Math.ceil(S.l.length / 6)) && Math.random() < .6 ? L.slice(0, 2) : L.slice(0, 1);
  pause(two, spot, 28 + Math.random() * 34);
}
function pause(two, spot, t) {
  let here = 0;
  two.forEach((a, i) => {
    const [x, z] = spot.at[i], b = a.brk = { t: t + 22 + i * 3 + (spot.table ? 16 : 0) }, m = two[1 - i], yaw = Math.atan2(-(spot.see[0] - x), -(spot.see[2] - z));
    a.rest = performance.now() + 90000 + Math.random() * 120000;
    const arrive = () => {
      if (a.brk !== b) return;
      W.look(a.id, spot.see);
      const sip = () => {
        if (a.brk !== b) return;
        if (spot.k === 'coffee') W.drink(a.id);
        if (m?.brk) {
          const q = W.agents.get(m.id)?.p;
          if (q && here === 2) {
            W.agents.get(a.id).turn = Math.atan2(-(q.x - x), -(q.z - z)) * .75 + yaw * .25;
            W.look(a.id, q.head);
          }
        }
      };
      if (spot.k === 'coffee' && !spot.table && !i) A?.coffee(...W.ear(a.id));
      setTimeout(sip, spot.k === 'coffee' && !spot.table ? 5200 + i * 1800 : 900);
      if (++here === 2 && m) {
        setTimeout(() => {
          if (!two.every((q) => q.brk) || W.dist(a.id) > 9 || S.view !== 'none') return;
          const [q, r] = fresh(CHAT.filter((c) => (!c.k || c.k === spot.k) && (!c.h || c.h === W.hour))).l;
          V.say(a, q, 0, () => m.brk && setTimeout(() => m.brk && V.say(m, r, 0), 350));
        }, 8000);
      }
    };
    if (!spot.table) return W.stand(a.id, x, z, yaw, arrive);
    /* a coffee from the machine first, then over to the table with it */
    const [mx, mz] = SPOTS[0].at[i], see = SPOTS[0].see;
    W.stand(a.id, mx, mz, Math.atan2(-(see[0] - mx), -(see[2] - mz)), () => {
      if (a.brk !== b) return;
      W.look(a.id, see);
      if (!i) A?.coffee(...W.ear(a.id));
      setTimeout(() => a.brk === b && W.stand(a.id, x, z, yaw, arrive), 5200 + i * 1800);
    });
  });
}
/* nobody with a job stays standing about */
/* a long silence before an answer is somebody thinking: you can see it, and after a while they say so, once */
const hush = (a) => !a.msgs.at(-1)?.live || performance.now() - (a.wordAt || 0) > 2500;
/* what they are at right now, and for how long, so that quiet never looks like stuck */
const atNow = (a) => {
  if (!a.talk) return '';
  if (a.nowT !== a.now) a.nowT = a.now, a.nowAt = performance.now();
  const s = performance.now() - (a.nowAt || 0);
  return a.now && a.now !== 'Thinking' || a.st === 'work' ? (a.now || 'Working') + (a.nowAt && s > 5000 ? `, ${dur(s)}` : '') : mulls(a);
};
const mulls = (a) => a.th && performance.now() - a.th > 3500 ? `Thinking, ${dur(performance.now() - a.th)}` : '';
function mull() {
  for (const a of S.l) {
    if (!(a.talk && !['work', 'ask'].includes(a.st) && hush(a))) {
      if (a.th) {
        a.th = 0;
        W.think(a.id, false);
      }
      continue;
    }
    if (!a.th) {
      a.th = performance.now();
      a.hm = false;
    }
    if (!mulls(a)) continue;
    if (!W.agents.get(a.id)?.think) draw();
    W.think(a.id, true);
    if (!a.hm && a.msgs.at(-1)?.f !== 'it' && performance.now() - a.th > 12000 && S.view === 'talk' && S.sel === a.id && !V.busy(a)) {
      a.hm = true;
      V.say(a, fresh(['Hm. Let me think about that.', 'Good question. Give me a moment.', 'One second, I want to get this right.', 'Bear with me, I’m still thinking.']), 0);
    }
  }
}
function backToWork() {
  if (S.party) return;
  for (const a of S.l) {
    const w = W.agents.get(a.id), ok = a.st === 'work' && w?.st === 'stand' && !a.brk && !a.talk && !a.away && !a.with && !w.with && S.sel !== a.id && S.visitor?.id !== a.id && !S.meet?.includes(a.id) && !S.pub?.includes(a.id);
    a.astray = ok ? (a.astray || 0) + 1 : 0;
    if (a.astray > 200) {
      a.astray = 0;
      W.home(a.id);
    }
  }
}
/* you hand somebody a job and stay: they answer, then get on with it, and turn to you again when there is something to say */
let calmT = 0, onjob = null;
function together(dt) {
  const a = S.view === 'talk' && S.engaged && by(S.sel), w = a && W.agents.get(a.id);
  if (onjob && onjob !== a?.id) onjob = null;
  if (!w || W.me.face !== a.id || S.visitor?.id === a.id) return calmT = 0;
  const on = a.st === 'work' && !a.ask && !V.busy(a);
  if (onjob) {
    if (!on && !['walk', 'rise', 'sit'].includes(w.st)) {
      onjob = null;
      calmT = 0;
      W.attend(a.id);
    }
    return;
  }
  calmT = on && ['stand', 'seat'].includes(w.st) ? calmT + dt : 0;
  if (calmT > 2.6) {
    onjob = a.id;
    W.settle(a.id);
  }
}
let callT = 6, comeT = 7;
function direct(dt) {
  clock(dt);
  hands();
  life(dt);
  together(dt);
  backToWork();
  mull();
  const now = performance.now();
  callT -= dt;
  comeT -= dt;
  const need = S.l.filter((a) => a.need && !a.away && a.id !== S.sel && W.agents.get(a.id) && !['walk', 'rise', 'sit'].includes(W.state(a.id)));
  if (S.visitor) {
    const v = S.visitor, a = by(v.id);
    if (!a) S.visitor = null;
    else if (v.here && now - v.here > 30000 && S.sel !== a.id) {
      speak(a, SAY.bye(a));
      a.later = now + 60000;
      dismiss(1.2, true);
    }
  }
  if (!S.visitor && comeT < 0 && free() && !W.me.path) {
    const a = need.filter((a) =>
      !(a.later > now) && W.dist(a.id) < 30
    ).sort((x, y) =>
      (x.need === 'ask' ? 0 : x.need === 'ready' ? 8 : 14) + W.dist(x.id) - (y.need === 'ask' ? 0 : y.need === 'ready' ? 8 : 14) - W.dist(y.id)
    )[0];
    if (a) {
      S.visitor = { id: a.id };
      W.raise(a.id, false);
      W.come(a.id, () => {
        if (S.visitor?.id !== a.id) return;
        S.visitor.here = performance.now();
        if (!W.head(a.id) || W.head(a.id)[0] < sideW() + 90 || W.head(a.id)[0] > innerWidth) W.watch(a.id);
        greet(a);
        hint();
      });
    }
  }
  if (callT < 0 && free()) {
    const a = need.filter((a) => a.id !== S.visitor?.id && W.dist(a.id) < 9 && W.head(a.id)).sort((x, y) => (x.called || 0) - (y.called || 0))[0];
    if (a) {
      if (speak(a, a.need === 'ask' ? SAY.over(a) : a.need === 'done' ? SAY.done(a) : SAY.ready(a), 0)) {
        a.called = now;
        if (a.need !== 'ask') a.need = null;
        callT = 10 + Math.random() * 8;
      } else callT = 2;
    }
  }
}
/* you come in: whoever is free and in sight looks round and says hello. Not after every reload */
const back = !(Date.now() - (+localStorage.seenAt || 0) < 12e5);
let hello = back ? 0 : 3;
function arrive(dt) {
  if (hello >= 3 || seen < 3) return;
  hello += dt;
  if (hello < 1.6 || !free() || S.visitor) return;
  const a = S.l.filter((a) => !a.need && !a.talk && !a.away && !a.brk && (a.st === 'free' || a.st === 'done') && W.dist(a.id) < 13 && (W.head(a.id)?.[0] || 0) > sideW() + 60 && W.head(a.id)[0] < innerWidth - 60)
    .sort((x, y) => W.dist(x.id) - W.dist(y.id)).find((a) => W.hail(a.id));
  hello = 3;
  if (!a) return;
  const h = new Date().getHours();
  a.greeted = performance.now();
  setTimeout(() => by(a.id) && speak(a, h < 5 ? 'Hey. You’re up late.' : h < 7 ? 'Morning. You’re early.' : h < 12 ? pick(['Morning!', 'Good morning.']) : h < 18 ? pick(['Hey, good afternoon.', 'Hi, there you are.']) : 'Evening!', 0), 700);
}
function greet(a) {
  const k = a.need;
  a.need = null;
  W.wave(a.id);
  W.smile(a.id, 2.6);
  if (k === 'ask') speak(a, `${SAY.ask(a)} ${a.ask.q}`);
  else speak(a, k === 'done' ? SAY.done(a) : SAY.ready(a));
}
function dismiss(after = 0, keep) {
  const v = S.visitor;
  S.visitor = null;
  S.all = false;
  comeT = 9 + Math.random() * 5;
  hint();
  if (!v) return;
  if (!S.sel) W.leave();
  const a = by(v.id);
  if (keep && a?.ask) a.need = 'ask';
  setTimeout(() => {
    if (S.sel !== v.id) {
      W.home(v.id, () => {
        if (by(v.id)?.st === 'ask') W.raise(v.id, true);
      });
    }
  }, after * 1000);
}

// ---- the list on the left
const ORDER = [['ask', 'Needs you'], ['work', 'Working'], ['next', 'Up next'], ['done', 'Finished'], ['err', 'Stopped'], ['free', 'Free']];
let pend = false;
/* has a job, but as many as this computer takes on at once are busy already */
const waits = (a) => !!a.queue?.length && !a.talk && !a.held && a.st !== 'ask' && a.st !== 'work', lot = (a) => waits(a) ? 'next' : a.st,
  waiting = (a) => a.cap ? 'Reached your limit for now' : a.limit ? `Waits for ${KIND[a.run][0]}’s limit, tries again at ${new Date(a.limit).toTimeString().slice(0, 5)}` : 'Starts when someone else is done';
const last = (a) =>
  a.ask
    ? a.ask.q
    : waits(a)
    ? waiting(a)
    : a.typing || (a.talk && a.st !== 'work')
    ? a.now || (a.th && mulls(a) ? 'Thinking' : 'Typing…')
    : a.st === 'work'
    ? (a.steps[a.at] || a.now || a.title || 'Working')
    : lastMsg(a)
    ? (lastMsg(a).f === 'me' ? 'You: ' : '') + lastMsg(a).t.replace(/\s+/g, ' ')
    : a.title || 'Waiting for a job';
/* a lone dash is somebody passing on their turn in a meeting */
const passed = (m) => m.room && !m.live && /^\s*[-–—]?\s*$/.test(m.t);
/* searching: the line it was said in, with the words marked */
const hitIn = (a, q) => q.length > 2 ? a.msgs.findLast((m) => !passed(m) && ['me', 'it'].includes(m.f) && m.t.toLowerCase().includes(q)) : null;
const around = (t, q) => {
  t = t.replace(/[*`#]/g, '').replace(/\s+/g, ' ');
  const i = t.toLowerCase().indexOf(q);
  if (i < 0) return esc(short(t, 90));
  const s = Math.max(0, i - 14);
  return `${s ? '…' : ''}${esc(t.slice(s, i))}<mark>${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length, i + 80))}`;
};
const lastMsg = (a) => a.msgs.findLast((m) => !passed(m) && !(m.room && m.f === 'me'));
function draw() {
  if (pend) return;
  pend = true;
  requestAnimationFrame(() => {
    pend = false;
    const q = S.q.toLowerCase(), L = S.l.filter((a) => !q || (a.name + ' ' + a.title + ' ' + kind(a)[0]).toLowerCase().includes(q) || q.length > 2 && a.msgs.some((m) => m.t.toLowerCase().includes(q)));
    $('list').innerHTML =
      (q ? '' : `<button class="row${S.view === 'room' ? ' on' : ''}" data-room="1"><span class="pic all">#</span><span><b>Everyone</b><span>${
        esc(
          S.chat.length
            ? short((S.chat.at(-1).by === 'you' ? 'You: ' : S.chat.at(-1).name + ': ') + S.chat.at(-1).t.replace(/\s+/g, ' '), 80)
            : 'Say something to the whole room',
        )
      }</span></span>${S.chat.length > S.heard && S.view !== 'room' ? `<em class="done">${S.chat.length - S.heard}</em>` : ''}</button>`) + (L.length
        ? ORDER.map(([k, t]) => {
          const l = L.filter((a) => lot(a) === k);
          return l.length
            ? `<h2><span>${t} ${l.length}</span>${k === 'work' ? '<button type="button" data-allstop="1">Stop all</button>' : ''}</h2>` + l.map((a) =>
              { const hit = q && hitIn(a, q); return `<button class="row${S.sel === a.id ? ' on' : ''}" data-id="${a.id}"${hit ? ` data-hit="${esc(hit.id || '')}"` : ''}><span class="pic" ${
                face(a.body)
              }><i class="${a.st}"></i></span><span><b>${esc(a.name)}${chip(a)}</b><span>${hit ? around(hit.t, q) : esc(short(plain(last(a).slice(0, 400)).replace(/\s*\|[\s|:-]*/g, ' ').trim(), 90))}</span></span>${
                a.st === 'ask' ? '<em>?</em>' : a.unread && a.st !== 'work' ? `<em class="done">${a.unread}</em>` : ''
              }</button>`; }
            ).join('')
            : '';
        }).join('')
        : q ? '<p class="sys" style="padding:20px 10px">Nothing found.</p>' : NOBODY) + (q ? '' : X?.rows() || '');
    const n = S.l.filter((a) => a.st === 'ask').length;
    $('badge').hidden = !n;
    $('badge').textContent = n;
    document.title = (n ? `(${n}) ` : '') + 'Open Plan';
    if (S.view === 'talk') talk();
    if (S.view === 'room') roomDraw();
    if (S.view === 'meet' || S.view === 'pub') tableDraw();
    board();
    whiteboard();
  });
}
function board() {
  W?.wallDraw((g, w, h) => {
    g.fillStyle = '#191715';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f0e8';
    g.font = '700 74px "Schibsted Grotesk", sans-serif';
    g.textBaseline = 'alphabetic';
    g.fillText('Who’s in', 70, 130);
    g.font = '500 40px "Schibsted Grotesk", sans-serif';
    g.fillStyle = '#aea79b';
    const c = (k) => S.l.filter((a) => a.st === k).length;
    g.fillText(`${S.l.length} ${S.l.length === 1 ? 'agent' : 'agents'}, ${c('work')} working, ${c('ask')} waiting for you`, 70, 192);
    g.fillStyle = '#f4f0e8';
    g.beginPath();
    g.roundRect(w - 440, 62, 370, 116, 28);
    g.fill();
    g.fillStyle = '#191714';
    g.font = '700 46px "Schibsted Grotesk", sans-serif';
    g.fillText('New agent', w - 370, 136);
    const C = { ask: '#ff9d5c', work: '#9cc3e6', done: '#8fce9d', err: '#e2675a', free: '#8b857a' },
      L = [...S.l].sort((a, b) => ORDER.findIndex((o) => o[0] === a.st) - ORDER.findIndex((o) => o[0] === b.st)),
      many = L.length > 12,
      cols = many ? 5 : 2,
      rh = many ? 62 : 104;
    L.slice(0, many ? 50 : 12).forEach((a, i) => {
      const x = 70 + (i % cols) * ((w - 140) / cols), y = 290 + Math.floor(i / cols) * rh;
      g.fillStyle = C[a.st];
      g.beginPath();
      g.arc(x + 12, y - 12, many ? 9 : 12, 0, 7);
      g.fill();
      g.fillStyle = '#f4f0e8';
      g.font = `600 ${many ? 34 : 42}px "Schibsted Grotesk", sans-serif`;
      g.fillText(a.name, x + 42, y);
      {
        const w0 = g.measureText(a.name).width;
        g.font = `600 ${many ? 22 : 27}px "Schibsted Grotesk", sans-serif`;
        g.fillStyle = kind(a)[1];
        if (!many || w0 < 150) g.fillText(kind(a)[0], x + 42 + w0 + 14, y);
      }
      if (!many) {
        g.fillStyle = '#aea79b';
        g.font = '400 31px "Schibsted Grotesk", sans-serif';
        g.fillText(S.filming && S.hide ? { work: 'Working', ask: 'Has a question', done: 'Finished', err: 'Stopped' }[a.st] || 'Free' : short(a.title || 'Free', 36), x + 42, y + 40);
      }
    });
  });
}
/* what is on somebody's screen: the last thing they did or are doing, for real */
const LOG = new Map(), asked = new Set();
const jobLog = (id) => {
  if (LOG.has(id) || !S.link) return LOG.get(id) || [];
  if (!asked.has(id)) {
    asked.add(id);
    S.link.call('log', { job: id }).then((r) => {
      const live = LOG.get(id) || [];
      LOG.set(id, [...r.list.filter((v) => !live.some((x) => x.id === v.id)), ...live]);
      draw();
    }, () => asked.delete(id));
  }
  return [];
};
const itemsOf = (a) => real(a) ? (a.jobs?.length ? jobLog(a.jobs.at(-1).id) : []) : a.log || [];
/* a finished job leaves what was made open on the screen: the document, not the last check in the terminal */
const PAPER = /\.(docx|xlsx|pptx|csv|tsv|md|txt|rtf)$/i;
const left = (a, L) => {
  const d = ['free', 'done'].includes(a.st) && !a.talk && L.findLast((v) => (v.k === 'write' || v.k === 'edit') && v.st === 'ok' && PAPER.test(v.path || ''));
  return d && d !== L.at(-1) ? [...L.slice(-13).filter((v) => v !== d), d] : L.slice(-14);
};
function screen(id, g, t) {
  const a = by(id), f = !a && X?.get(id);
  if (f && !f.person) return drawDesk(g, t, { name: f.name, kind: kind(f), st: f.st, title: f.title || `${f.owner}’s agent`, items: [], steps: [], at: 0, now: `${f.owner}’s agent. ${X.word[f.st]}`, cwd: '~', since: 0 });
  if (!a) return false;
  if (S.filming && S.hide) return drawDesk(g, t, { name: a.name, kind: kind(a), st: a.st === 'free' ? 'free' : 'work', now: '', cwd: '~/office', since: 0, ...FUN.stand(a, t) });
  const j = a.jobs?.at(-1);
  if (a.st !== a.was) {
    a.was = a.st;
    a.from0 = t;
  }
  return drawDesk(g, t, {
    name: a.name,
    kind: kind(a),
    st: a.st,
    title: a.title,
    ask: a.ask,
    items: left(a, itemsOf(a)),
    steps: a.steps.length ? a.steps : (a.st !== 'free' && j?.plan || []).map((x) => x.t),
    at: a.steps.length ? a.at : (j?.plan || []).filter((x) => x.done).length,
    now: a.now,
    talk: a.talk,
    cwd: (a.cwd || '~/office').replace(/^\/Users\/[^/]+/, '~'),
    since: a.from0,
  });
}

// ---- names and speech over heads
const tags = new Map();
function labels() {
  const now = performance.now(), L = [], faces = [], plan = W.view === 'plan';
  for (const a of X?.far.size ? [...S.l, ...X.list()] : S.l) {
    const h = W.head(a.id), f = h && innerHeight * .9 / h[2];
    /* where the faces are: the name of somebody further back never covers one */
    if (h) faces.push([h[0] - f * .12, h[0] + f * .12, h[1] + f * .03, h[1] + f * .34, h[2]]);
    const talkh = a.said > now, need = a.st === 'ask' || S.visitor?.id === a.id;
    if (
      !h || W.me.lean > .4 || (!plan && S.view === 'talk' && S.sel === a.id) ||
      (!talkh && (h[0] < 0 || h[0] > innerWidth || (innerWidth > 820 && (h[0] < 300 || (S.view !== 'none' && h[0] > innerWidth - panel.offsetWidth - 16))))) ||
      (!plan && h[2] > (need ? 16 : 6.5) && !(talkh && h[2] < 12))
    ) continue;
    L.push([a, h, talkh]);
  }
  L.sort((x, y) => (y[2] - x[2]) || x[1][2] - y[1][2]);
  const keep = new Set(), put = [], said = [];
  /* from above: who needs you comes first, then who is working */
  if (plan) L.sort((x, y) => (y[2] - x[2]) || (y[0].st === 'ask') - (x[0].st === 'ask') || (y[0].st === 'work') - (x[0].st === 'work'));
  L.slice(0, plan ? 60 : 24).forEach(([a, h, talkh]) => {
    /* names never lie on top of each other: the one further away moves up, or waits */
    const doing = plan && !talkh ? a.st === 'work' ? short((a.now || a.title || 'Working').replace(/[^\s"']*\/(?=[^\s/])/g, ''), 30) : a.st === 'ask' ? 'Needs you' : '' : '',
      tall = doing ? 36 : 21,
      tight = () => put.find((p) => Math.abs(p[0] - h[0]) < 104 && h[1] > p[1] - p[2] && h[1] - tall < p[1]);
    if (plan && !talkh) {
      /* from above everybody is named: the nearest free place up or down, clear of other names and of what is being said */
      const free = (y) => !put.some((p) => Math.abs(p[0] - h[0]) < 104 && y > p[1] - p[2] && y - tall < p[1]) && !said.some((b) => h[0] > b[0] - 54 && h[0] < b[1] + 54 && y > b[2] - 2 && y - tall < b[3] + 2);
      let d = 0;
      while (Math.abs(d) < 190 && !free(h[1] + d)) d = d < 0 ? -d : -d - 6;
      h[1] += d;
    } else { for (let i = 0, p; !talkh && i < 2 && (p = tight()); i++) h[1] = p[1] - p[2] - 1; }
    const w = 60 * Math.max(.72, Math.min(1, 3.4 / h[2]));
    if (!talkh && (!plan && faces.some((b) => b[4] < h[2] - .3 && h[0] + w > b[0] && h[0] - w < b[1] && h[1] > b[2] && h[1] - 20 < b[3]) || tight() || said.some((b) => h[0] > b[0] - 50 && h[0] < b[1] + 50 && h[1] > b[2] && h[1] - 20 < b[3]))) return;
    put.push([h[0], h[1], tall]);
    keep.add(a.id);
    let t = tags.get(a.id);
    if (!t) {
      t = document.createElement('div');
      t.className = 'tag';
      t.innerHTML = '<div class="say" hidden></div><div class="nm"><i></i><span></span><small></small><b hidden></b></div>';
      $('tags').append(t);
      tags.set(a.id, t);
      t.k = '';
    }
    const line = talkh ? a.line : '', k = a.st + a.name + line + doing + plan + (S.sel === a.id);
    if (t.k !== k) {
      t.k = k;
      t.children[0].hidden = !line;
      t.children[0].textContent = short(line || '', 220);
      t.children[1].children[0].className = a.st;
      t.children[1].children[1].textContent = a.name;
      t.children[1].children[2].textContent = a.owner ? `${a.owner}’s, ${kind(a)[0]}` : kind(a)[0];
      t.children[1].children[2].style.color = kind(a)[1];
      plan ? t.dataset.talk = a.id : delete t.dataset.talk;
      t.classList.toggle('on', plan && S.sel === a.id);
      t.children[1].children[2].hidden = !!doing;
      t.children[1].style.boxShadow = plan ? `inset 3px 0 0 ${kind(a)[1]}` : '';
      t.children[1].children[3].hidden = !doing;
      t.children[1].children[3].textContent = doing;
    }
    const s = plan ? .9 : Math.max(.72, Math.min(1, 3.4 / h[2])),
      left = innerWidth > 820 ? 306 : 6,
      right = innerWidth > 820 && S.view !== 'none' ? innerWidth - panel.offsetWidth - 20 : innerWidth - 6,
      half = line ? 150 * s : 62 * s,
      x = Math.max(left + half, Math.min(right - half, h[0]));
    t.style.transform = `translate(${x.toFixed(1)}px,${Math.max(line ? 130 : 40, h[1]).toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(3)})`;
    t.style.zIndex = line ? 4 : 2;
    if (line) {
      if (t.of !== k) t.of = k, t.box = [t.offsetWidth, t.offsetHeight];
      const y = Math.max(130, h[1]);
      said.push([x - t.box[0] * s / 2, x + t.box[0] * s / 2, y - t.box[1] * s, y]);
    }
  });
  for (const [id, t] of tags) {
    if (!keep.has(id)) {
      t.remove();
      tags.delete(id);
    }
  }
}
const allB = (a) => {
  const n = same(a).length;
  return n ? `<button data-all="1" aria-pressed="${!!S.all}">Same answer for all ${n + 1}</button>` : '';
};
let hk = '', nearest = null;
function hint() {
  const v = S.visitor?.here && by(S.visitor.id);
  let h = '';
  nearest = null;
  const k = W.me.peek && by(W.me.peek);
  if (S.moving || PLAY?.busy()) h = '';
  else if (W.me.peek && !k) h = `<button data-peek="${W.me.peek}"><kbd>Esc</kbd>Step back</button>`;
  else if (k) h = `<button data-peek="${k.id}"><kbd>Esc</kbd>Step back</button><button data-talk="${k.id}"><kbd>E</kbd>Talk to ${esc(k.name)}</button>`;
  else if (S.pub && S.view !== 'pub') {
    h = `<button data-join="1"><kbd>E</kbd>Join the table</button><button data-out="1"><kbd>P</kbd>Back to the office</button>`;
  } else if (S.view === 'none' && !S.meet && !S.pub) {
    if (v) {
      h = (v.ask ? v.ask.o.map((o, i) => `<button data-ans="${i}"><kbd>${i + 1}</kbd>${esc(o.t)}</button>`).join('') + allB(v) : '') +
        `<button data-talk="${v.id}"><kbd>E</kbd>Talk to ${esc(v.name)}</button>${v.ask ? '' : '<button data-later="1"><kbd>1</kbd>Later</button>'}`;
    } else {
      let d = 2.6; // whoever is close, and rather the one you are looking at
      for (const a of W.view === 'plan' ? [] : S.l) {
        const q = W.dist(a.id), p = W.agents.get(a.id)?.p;
        if (!p || q > 2.6) continue;
        const f = -(p.x - W.me.x) * Math.sin(W.me.yaw) - (p.z - W.me.z) * Math.cos(W.me.yaw);
        const off = q > .01 ? Math.acos(Math.min(1, Math.max(-1, f / Math.max(q, .01)))) : 0, k = q * (.35 + off * 1.3);
        if (f > .2 && k < d) {
          d = k;
          nearest = a;
        }
      }
      const wd = Math.hypot(W.me.x - W.wallAt[0], W.me.z - W.wallAt[1]);
      const col = X?.on() && !nearest && X.near();
      h = col
        ? `<button data-mates="1"><kbd>E</kbd>Write to ${esc(col.name)}</button>`
        : !S.l.length && !X?.on()
        ? '<button data-new="1"><kbd>N</kbd>Bring in your first agent</button>'
        : W.view === 'plan'
        ? S.l.length ? '<p>Click anyone to talk</p>' : ''
        : !nearest && W.doorAt < 2
        ? '<button data-pub="1"><kbd>P</kbd>Go to the pub</button>'
        : nearest
        ? `<button data-talk="${nearest.id}"><kbd>E</kbd>Talk to ${esc(nearest.name)}</button>${W.state(nearest.id) === 'seat' ? `<button data-peek="${nearest.id}"><kbd>R</kbd>Read the screen</button>` : ''}`
        : wd < 2.6
        ? '<button data-new="1"><kbd>N</kbd>New agent</button>'
        : PLAY?.near()
        ? '<button data-tossin="1"><kbd>T</kbd>Paper in the bin</button>'
        : S.walked
        ? ''
        : '<p>WASD to walk, drag to look around, click anyone to talk</p>';
    }
  }
  if (h !== hk) {
    hk = h;
    $('hint').innerHTML = h;
  }
}

// ---- panels
const panel = $('panel'),
  shut =
    '<button class="round" data-shut="1" aria-label="Close"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button>';
function show(v) {
  if (ear && !earBox?.isConnected) deaf();
  S.view = v;
  panel.hidden = v === 'none';
  panel.classList.toggle('tall', v !== 'talk' && v !== 'meet' && v !== 'pub');
  document.body.classList.toggle('talking', v !== 'none');
  fit();
  $('side').classList.remove('show');
  hint();
}
/* how much of the window the panels take, so the person you talk to stays in the free part */
function fit() {
  const v = S.view, wide = innerWidth > 820, big = S.wide && ['talk', 'room', 'meet', 'past'].includes(v) && innerWidth > 1100;
  panel.classList.toggle('wide', big);
  document.body.classList.toggle('bigpanel', big);
  if (W) W.me.low = !wide && v !== 'none';
  W?.inset(wide ? 296 : 0, v !== 'none' && wide ? (big ? Math.min(760, innerWidth - 560) + 12 : 412) : 0);
}
addEventListener('resize', () => W && fit());
function close() {
  const a = by(S.sel), meet = S.meet;
  S.engaged = false;
  if (S.view === 'talk') V.stop();
  if (S.view === 'meet' && meet) endMeet();
  if (S.view === 'pub') V.stop();
  S.sel = null;
  W.leave();
  panel.dataset.k = '';
  show('none');
  if (a && W.state(a.id) !== 'seat') {
    S.visitor = null;
    W.home(a.id, () => {
      if (a.st === 'ask') W.raise(a.id, true);
    });
  }
  comeT = Math.max(comeT, 7);
  document.activeElement?.blur();
  draw();
}
const toMsg = (k) =>
  setTimeout(() => {
    const n = panel.querySelector(`[data-e="${CSS.escape(k)}"]`);
    if (!n) return;
    n.scrollIntoView({ block: 'center' });
    n.classList.add('here');
    setTimeout(() => n.classList.remove('here'), 2400);
  }, 120);
function engage(a, said) {
  if (!a || S.moving) return;
  if (S.pub?.includes(a.id)) return joinPub();
  if (S.sel && S.sel !== a.id) close();
  if (S.visitor && S.visitor.id !== a.id) dismiss(0, true);
  S.sel = a.id;
  S.more = false;
  a.unread = 0;
  const k = a.need;
  a.need = null;
  W.raise(a.id, false);
  show('talk');
  talk();
  const hi = () => {
    if (S.sel !== a.id) return;
    S.engaged = true;
    PLAY?.did('talk');
    if (said || V.busy(a) || a.talk && !a.ask) return;
    if (a.ask) speak(a, S.visitor?.id === a.id ? a.ask.q : `${SAY.ask(a)} ${a.ask.q}`, 2);
    else if (k || a.st === 'free' && !a.msgs.length) speak(a, k === 'done' ? SAY.done(a) : SAY.ready(a), 2);
    else if (!real(a)) speak(a, SAY.pass(a), 2);
  };
  if (S.visitor?.id === a.id && S.visitor.here) {
    W.watch(a.id);
    hi();
  } else W.visit(a.id, hi);
  draw();
  if (innerWidth > 820) setTimeout(() => $('msg')?.focus({ preventScroll: true }), 60);
}
// ---- a conversation, with the work that was done in it
const nameOf = (id) => by(id)?.name || 'A coworker',
  dur = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min${s < 600 && s % 60 ? ` ${s % 60} s` : ''}` : `${Math.floor(s / 3600)} h${s % 3600 > 59 ? ` ${Math.floor(s % 3600 / 60)} min` : ''}`;
  },
  clockAt = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  dayAt = (t) => {
    const d = new Date(t), n = new Date(), k = Math.round((new Date(n).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
    return k === 0 ? 'Today' : k === 1 ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  },
  svg = (d) =>
    `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
  PEN = svg('<path d="M4 16l1-4 8-8 3 3-8 8z"/>'),
  COPY = svg('<rect x="7" y="7" width="9" height="9" rx="2"/><path d="M4 13V6a2 2 0 0 1 2-2h7"/>');
const TRUST = {
    ask: ['Asks first', 'Asks before changing anything or running a command that could.'],
    edits: ['Edits files', 'Changes files in the folder. Asks before other commands.'],
    auto: ['Decides alone', ''],
  },
  AUTO = {
    claude: 'Claude Code’s auto mode: it blocks what looks risky and doesn’t stop for the rest.',
    codex: 'Never stops to ask, but can’t change anything outside the folder.',
    grok: 'Runs everything without asking, with nothing to hold it back. Only for a folder you can afford to lose.',
  };
/* the other programs decide themselves when they ask; the office can only pass it on */
const trustText = (run, t) => {
  const m = MORE.get(run), n = m && KIND[run][0];
  if (!m) return t === 'auto' ? AUTO[run] : TRUST[t][1];
  if (t === 'auto') return `Says yes to everything ${n} asks, with nothing to hold it back. Only for a folder you can afford to lose.`;
  return `${t === 'edits' ? `Says yes when ${n} asks to change a file in the folder. ` : ''}${t === 'edits' ? 'Everything else it asks' : `What ${n} asks`} comes to you. When it asks is up to its own settings.`;
}, sure = (run, t) => t !== 'auto' || run !== 'grok' && !MORE.has(run);
/* keeps what is already on the page, so text stays selected and open steps stay open while words arrive */
function fill(M, E) {
  const end = M.scrollHeight - M.scrollTop - M.clientHeight < 90, had = M.childElementCount, have = new Map([...M.children].map((n) => [n.dataset.e, n]));
  let prev = null;
  for (const [k, h] of E) {
    let n = have.get(k);
    if (!n) {
      n = document.createElement('div');
      n.className = 'e';
      n.dataset.e = k;
    }
    have.delete(k);
    if (n.h !== h) n.innerHTML = n.h = h;
    const next = prev ? prev.nextSibling : M.firstChild;
    if (next !== n) M.insertBefore(n, next);
    prev = n;
  }
  have.forEach((n) => n.remove());
  if (end || !had) M.scrollTop = 1e7;
  const b = panel.querySelector('#latest');
  if (b) b.hidden = M.scrollHeight - M.scrollTop - M.clientHeight < 140;
}
const pics = (m) => (m.files || []).map((f) => `<span class="file">${svg('<path d="M12 5l-5 5a2 2 0 0 0 3 3l6-6a3.5 3.5 0 0 0-5-5L5 8a5 5 0 0 0 7 7l4-4"/>')}${esc(f.name)}</span>`).join('');
/* what somebody wrote: what they say, then what is there to read, then whom they turned to */
const words = (m) => {
  const [said, ...rest] = m.t.split(/^---\s*$/m), to = [], own = said.split('\n').filter((l) => !(/^@\w/.test(l) && to.push(l))).join('\n').trim(), more = rest.join('---').trim();
  return (own ? md(own) : '') + (more ? `<div class="read">${md(more)}</div>` : '') + to.map((l) => `<p class="to">${esc(l)}</p>`).join('');
};
function bit(m, next, a) {
  if (m.f === 'sys') return `<p class="sys">${esc(m.t)}</p>${m.cap && a?.cap && m === a.msgs.findLast((x) => x.cap) ? '<div class="job"><button type="button" class="go" data-allow="1">Allow more today</button></div>' : ''}`;
  if (m.f === 'me') return `<div class="m me">${m.reg ? `<small>${esc(m.reg)}</small>` : ''}${esc(m.t)}${pics(m)}</div>${
      m.reg || !m.id ? '' : `<div class="acts mine"><time>${m.ts ? clockAt(m.ts) : ''}</time><button type="button" class="tool" data-copym="${m.id}" aria-label="Copy" title="Copy">${COPY}</button><button type="button" class="tool" data-reuse="${m.id}" aria-label="Change it and send it again" title="Change it and send it again">${PEN}</button></div>`
    }`;
  if (m.f === 'mate') return `<div class="m mate"><b>${esc(nameOf(m.by))}</b>${words(m)}</div>`;
  if (m.f === 'ask') {
    if (a?.ask && !next) return '';
    return `<p class="askd">${esc(m.t)}${m.d ? ` <code class="in">${esc(short(m.d.split('\n')[0], 90))}</code>` : ''}${next?.pick ? ` <b>${esc(next.t)}</b>` : ''}</p>`;
  }
  const h = words(m);
  return h ? `<div class="it">${h}${m.live ? '' : `<div class="acts"><button type="button" class="tool" data-copym="${m.id}" aria-label="Copy" title="Copy">${COPY}</button><time>${m.ts ? clockAt(m.ts) : ''}</time></div>`}</div>` : '';
}
const worksOf = (a) => real(a) ? (a.jobs || []).flatMap((j) => jobLog(j.id).map((v) => ({ v, j: j.id }))) : (a.log || []).map((v) => ({ v, j: 0 }));
/* what a job did to one file: every step that wrote to it, and how many lines came and went */
const onFile = (v, path) => v.path === path || v.path?.[0] === '/' && v.path.endsWith('/' + path);
const changesOf = (j, path) => jobLog(j).filter((v) => ['edit', 'write'].includes(v.k) && v.st !== 'bad' && (v.diff || v.text) && onFile(v, path));
const tally = (L) => {
  let p = 0, m = 0;
  for (const v of L) {
    for (const l of (v.diff || '').split('\n')) l[0] === '+' ? p++ : l[0] === '-' && m++;
    if (!v.diff) p += v.text.trimEnd().split('\n').length;
  }
  return p || m ? `<small>${p ? `<ins>+${p}</ins>` : ''}${m ? `<del>−${m}</del>` : ''}</small>` : '';
};
/* where a job ended: how long it took, what it left behind, and a way to pick it up again */
const foot = (a, j) => {
  const F = j.files || [], again = ['stopped', 'cut', 'err'].includes(j.st), last = j === a.jobs.at(-1) || j.st === 'cut' && Date.now() - j.end < 1728e5, t = dur((j.end || Date.now()) - j.ts - (j.gap || 0));
  if (!F.length && !(again && last) && j.end - j.ts < 20000) return '';
  return `<div class="job ${j.st}"><p>${{ done: 'Finished in', stopped: 'Stopped after', cut: 'Interrupted after', err: 'Stopped on a problem after', work: 'Still running,' }[j.st]} ${t}</p>${
    F.length ? `<div class="made">${F.slice(0, 12).map((f) => `<button type="button" data-file="${esc(f.path)}" data-job="${j.id}">${svg('<path d="M5 3h7l3 3v11H5zM12 3v3h3"/>')}<span>${esc(f.path)}</span>${tally(changesOf(j.id, f.path))}</button>`).join('')}${F.length > 12 ? `<p>and ${F.length - 12} more</p>` : ''}</div>` : ''
  }${again && last && a.st !== 'work' && !a.talk ? `<button type="button" class="go" data-carry="${j.id}">Carry on</button>` : ''}</div>`;
};
function thread(a) {
  const said = a.msgs.filter((m) => !passed(m)), L = [...said.map((m, i) => ({ t: m.ts || 0, m, next: said[i + 1] })), ...worksOf(a).map(({ v, j }) => ({ t: v.ts || 0, v, j }))].sort((x, y) => x.t - y.t), E = [];
  const ends = (a.jobs || []).filter((j) => j.end).map((j) => ({ j, at: 0 }));
  let run = null, day = 0, about = '';
  const close = () => {
    if (!run) return;
    const live = run.L.at(-1).st === 'run' || (run === lastRun && a.st === 'work'), k = 'g' + run.L[0].id, open = S.open.has(k);
    E.push([k, `<div class="work"><button type="button" class="sum" data-group="${esc(k)}" aria-expanded="${open}">${esc(summary(run.L))}${svg('<path d="M7 5l5 5-5 5"/>')}</button>${(open ? run.L : live ? run.L.slice(-2) : []).map((v) => step(v, S.open.has(v.id))).join('')}</div>`, run.t]);
    run = null;
  };
  let lastRun = null;
  for (let i = 0; i < L.length; i++) {
    const x = L[i];
    if (x.v) {
      if (!run) run = lastRun = { L: [], t: x.t };
      run.L.push(x.v);
      run.t = x.t;
      lastRun = L.slice(i + 1).some((y) => y.v) ? null : run;
      continue;
    }
    const h = bit(x.m, x.next, a);
    if (x.m.pick && x.m.f === 'me' || !h) continue;
    /* what was said to a whole table: named once, not repeated for every turn they took */
    if (x.m.f === 'me' && (x.m.at === 'table' || x.m.at === 'pub')) {
      const k = x.m.at + x.m.t;
      if (k === about) continue;
      about = k;
      close();
      E.push(['m' + (x.m.id || i), `<p class="when">${x.m.at === 'pub' ? 'In the pub' : 'In a meeting'}, you: ${esc(short(x.m.t, 160))}</p>`, x.t]);
      if (x.t) day = x.t;
      continue;
    }
    /* a question about a step belongs with that step */
    if (x.m.f === 'ask' && x.next?.pick && /^Allow/.test(x.next.t)) continue;
    close();
    if (x.t && x.t - day > 18e5) E.push(['d' + x.m.id, `<p class="when">${dayAt(x.t)} ${clockAt(x.t)}</p>`, x.t]);
    if (x.t) day = x.t;
    E.push(['m' + (x.m.id || i), h, x.t]);
  }
  close();
  for (const { j } of ends) {
    const h = foot(a, j);
    if (!h) continue;
    let i = E.length;
    while (i > 0 && E[i - 1][2] > j.end + 1500) i--;
    E.splice(i, 0, ['j' + j.id, h, j.end]);
  }
  return E;
}
const askCard = (a) =>
  `<div class="card" data-ask="${esc(a.ask.id || '')}"><p><b>${esc(a.ask.q)}</b>${a.more ? ` <span class="soft">${a.more} more after this</span>` : ''}</p>${a.ask.d ? `<pre tabindex="0">${esc(a.ask.d)}</pre>` : ''}${a.ask.diff ? diffHtml(a.ask.diff, a.ask.d) : ''}${a.ask.o.map((o, i) => `<button type="button" data-ans="${i}"><kbd>${i + 1}</kbd><span>${esc(o.t)}</span></button>`).join('')}${allB(a)}</div>`;
const mic = window.webkitSpeechRecognition || window.SpeechRecognition,
  micB = mic
    ? `<button type="button" class="tool" data-mic="1" aria-label="Speak instead of typing" title="Speak instead of typing. Your browser turns speech into text and may send it to its maker to do so.">${svg('<rect x="7.3" y="2.5" width="5.4" height="9" rx="2.7"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5"/>')}</button>`
    : '';
/* one box to write in, the same everywhere */
const composer = (id, hint, left = '') =>
  `<form id="${id}" class="write"><div id="sugg" role="listbox" aria-label="Suggestions" hidden></div><div id="clips"></div><small id="hearing" role="status" hidden></small><textarea id="msg" rows="1" aria-controls="sugg" autocomplete="off" placeholder="${esc(hint)}" aria-label="${esc(hint)}"></textarea><div class="bar">${left}<i></i>${micB}<button type="button" class="stop" data-halt="1" hidden>Stop</button><button type="button" class="stop" data-next="1" title="They start on it when this job is done" hidden>Next job</button><button class="go">Send</button></div></form>`;
/* what fits while you type: / for what an agent's own program can do, @ for people */
const SG = { L: [], at: 0, from: 0, off: '', cmds: new Map() };
function suggest(i) {
  const v = i.value.slice(0, i.selectionStart), a = S.view === 'talk' && by(S.sel), c = a && real(a) && a.run !== 'bot' && /^[/$]([\w:.-]*)$/.exec(v), w = !c && S.view !== 'visit' && /(^|\s)@([\p{L}\p{N}_'’-]*)$/u.exec(v);
  let L = [];
  if (c) {
    const k = a.id, h = SG.cmds.get(k);
    if (!h || Date.now() - h.at > 6e5) {
      SG.cmds.set(k, { at: Date.now(), list: h?.list });
      api('commands', { id: k }).then((r) => {
        SG.cmds.set(k, { at: r?.list?.length > 1 ? Date.now() : 0, list: r?.list || [] });
        if ($('msg') === i && document.activeElement === i) suggest(i);
      });
    }
    const q = c[1].toLowerCase(), n = (x) => x.id.slice(1).toLowerCase();
    L = (h?.list || []).filter((x) => n(x).includes(q)).sort((x, y) => (n(y).startsWith(q) || n(y).split(':').at(-1).startsWith(q)) - (n(x).startsWith(q) || n(x).split(':').at(-1).startsWith(q)));
    if (!h?.list) L = [{ wait: true, id: '', about: `Asking ${a.name} what they can do` }];
    SG.from = 0;
  } else if (w) {
    const q = w[2].toLowerCase(), all = S.view === 'room' ? [{ id: '@everyone', about: 'Up to eight people at once' }] : [];
    L = [...all, ...S.l.filter((b) => b !== a && (!(S.meet || S.pub) || (S.meet || S.pub).includes(b.id))).map((b) => ({ id: '@' + b.name, about: b.title ? short(b.title, 60) : status(b), who: b }))].filter((x) => x.id.slice(1).toLowerCase().startsWith(q));
    SG.from = v.length - w[2].length - 1;
  }
  L = L.slice(0, 40);
  if (SG.off && v.startsWith(SG.off)) L = [];
  else SG.off = '';
  if (L.length === 1 && L[0].id && L[0].id.toLowerCase() === v.slice(SG.from).toLowerCase()) L = [];
  SG.L = L;
  SG.at = 0;
  drawSugg();
}
function drawSugg() {
  const b = $('sugg');
  if (!b) return;
  b.hidden = !SG.L.length;
  b.innerHTML = SG.L.map((x, n) => x.wait ? `<p>${esc(x.about)}…</p>` : `<button type="button" role="option" id="sg${n}" data-sugg="${n}" aria-selected="${n === SG.at}">${x.who ? `<span class="pic" ${face(x.who.body)}></span>` : ''}<b>${esc(x.id)}</b><span>${esc(x.about)}</span></button>`).join('');
  $('msg').setAttribute('aria-expanded', String(!b.hidden));
  b.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
}
function choose(n) {
  const x = SG.L[n], i = $('msg');
  if (!x?.id || !i) return;
  const end = i.selectionStart, t = i.value;
  i.value = t.slice(0, SG.from) + x.id + ' ' + t.slice(end).replace(/^ /, '');
  const at = SG.from + x.id.length + 1;
  SG.L = [];
  drawSugg();
  i.focus();
  i.setSelectionRange(at, at);
  if (x.hint) i.placeholder = x.hint;
  i.dispatchEvent(new Event('input', { bubbles: true }));
}
const runs3 = (a) => ['claude', 'codex', 'grok'].includes(a.run) || MORE.has(a.run);
const status = (a) => {
  const t = a.since && (a.st === 'work' || a.st === 'ask') ? dur(Date.now() - a.since) : '';
  return { free: a.talk ? atNow(a) || 'Typing…' : waits(a) ? waiting(a) : 'Free', work: `${t ? t + ', ' : ''}${low(a.now || a.title || 'working')}`, ask: 'Waiting for your decision', done: 'Finished', err: 'Stopped on a problem' }[a.st];
};
function talk() {
  const a = by(S.sel);
  if (!a) return;
  if (panel.dataset.k !== 'talk' + a.id) {
    panel.dataset.k = 'talk' + a.id;
    panel.setAttribute('aria-label', 'Conversation with ' + a.name);
    S.files = [];
    panel.innerHTML = `<header><span class="pic" ${face(a.body)}><i></i></span><div><h2>${esc(a.name)}${chip(a)}</h2><p id="ps"></p></div>
<button class="tool" data-peek="${a.id}" aria-label="Look at ${esc(a.name)}’s screen" title="Look at the screen">${svg('<rect x="3" y="4" width="14" height="9.5" rx="1.5"/><path d="M7.5 17h5M10 13.5V17"/>')}</button>
<button class="tool wideb" data-wide="1" aria-label="Wider or narrower" title="Wider or narrower">${svg('<path d="M8 4H4v4M12 16h4v-4M4 4l5 5M16 16l-5-5"/>')}</button>
<button class="tool" data-more="1" aria-label="More about ${esc(a.name)}" title="More">${svg('<circle cx="4.5" cy="10" r=".8"/><circle cx="10" cy="10" r=".8"/><circle cx="15.5" cy="10" r=".8"/>')}</button>${shut}</header>
<div id="more" hidden></div><div id="msgs"></div><button type="button" id="latest" data-latest="1" hidden>Latest</button><div id="next"></div>${composer(
      'say',
      `Talk to ${a.name}`,
      runs3(a)
        ? `<button type="button" class="tool" data-clip-in="1" aria-label="Attach a file" title="Attach a file">${svg('<path d="M10 4v12M4 10h12"/>')}</button><input id="pickfile" type="file" multiple hidden><select data-set="trust" aria-label="What ${esc(a.name)} may do alone" title="What ${esc(a.name)} may do alone">${Object.entries(TRUST).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select>`
        : '',
    )}`;
    $('msgs').addEventListener('scroll', () => {
      const M = $('msgs');
      if (M) $('latest').hidden = M.scrollHeight - M.scrollTop - M.clientHeight < 140;
    }, { passive: true });
  }
  panel.querySelector('.pic i').className = a.st;
  if (runs3(a)) panel.querySelector('[data-set=trust]').value = a.trust || 'ask';
  const more = $('more');
  if (more.hidden === S.more) {
    more.hidden = !S.more;
    if (S.more) about(a);
  }
  $('ps').textContent = status(a);
  const going = (real(a) ? a.run !== 'bot' && (a.talk || a.bg?.length) : a.st === 'work' || a.st === 'ask') || (a.queue?.length && !a.held);
  panel.querySelector('[data-halt]').hidden = !going;
  const has = !!$('msg').value.trim() || S.files.length > 0, next = !!going && has && runs3(a) && !!a.talk;
  panel.querySelector('#say .go').hidden = going && !has;
  panel.querySelector('[data-next]').hidden = !next;
  panel.querySelector('#say .go').textContent = next ? 'Say now' : 'Send';
  if (panel.querySelector('#say select')) panel.querySelector('#say select').hidden = next;
  const E = thread(a);
  if (!a.msgs.length) E.push(['hi', `<p class="sys">${a.run === 'bot' ? 'This is your own bot. It answers here when Grok lets it run a command on this computer.' : 'Say hello, ask something, or hand over a job.'}</p>`]);
  if (a.copy && (a.copy.n || a.copy.clash || a.copy.more) && !a.talk && !['work', 'ask'].includes(a.st)) {
    const c = a.copy, L = c.clash, M = c.more, bring = (t, all = '') => `<button type="button" class="go" data-bring="${a.id}" data-all1="${esc(all)}">${t}</button>`;
    E.push(['copy', `<div class="job copy"><p>${
      M ? `${esc(c.name)} is on ${esc(M.into)}, without ${M.n > 1 ? `${M.n} commits` : 'a commit'} this copy started from. ${M.n > 1 ? 'They' : 'It'} would come along.`
        : L ? (c.half ? `Still two versions in ${esc(fewOf(L))}` : `Overlaps with other changes in ${esc(fewOf(L))}`)
        : `${c.n} ${c.n > 1 ? 'files' : 'file'} changed in ${esc(a.name)}’s own copy`
    }</p>${L ? '' : `<button type="button" data-look="${a.id}">See what changed</button>`}${M ? bring(`Bring in with ${M.n > 1 ? 'them' : 'it'}`, M.into) + bring('Try again') : (L ? `<button type="button" class="go" data-sort="${a.id}">Let ${esc(a.name)} sort it out</button>` : '') + (!L || c.half ? bring(L ? 'Try again' : `Bring into ${esc(c.name)}`) : '')}</div>`]);
  }
  if (a.st === 'work' && a.steps.length) {
    E.push(['plan', `<div class="steps">${a.steps.map((s, i) => `<div class="${i < a.at ? 'ok' : i === a.at ? 'now' : ''}"><i></i><span>${esc(s)}</span></div>`).join('')}</div>`]);
  }
  if (HOST && a.yours && a.st === 'done') E.push(['yours', nudge(esc(a.name))]);
  if (a.ask) E.push(['ask', askCard(a)]);
  else if (a.typing || (a.talk && hush(a))) E.push(['dots', `<div class="dots" role="status" aria-label="${esc(a.name)} is ${a.st === 'work' ? 'working' : 'answering'}"><i></i><i></i><i></i><span></span></div>`]);
  fill($('msgs'), E);
  atDots(a);
  const Q = (a.bg || []).map((b) => `<div><span>${esc(b.t)}<small>Running in the background, ${dur(Date.now() - b.since)}</small></span><button type="button" data-kill="${esc(b.id)}">Stop</button></div>`).join('') +
    (a.queue || []).map((q) => `<div><span>${esc(q.t)}<small>${a.held && !a.talk ? 'Not started' : 'Waiting its turn'}</small></span>${a.talk || a.held ? `<button type="button" data-hurry="${q.id}">${a.talk ? 'Do it now' : 'Start'}</button>` : ''}<button type="button" class="tool" data-unq="${q.id}" aria-label="Take it back">${svg('<path d="M6 6l8 8M14 6l-8 8"/>')}</button></div>`).join('');
  if ($('next').dataset.h !== Q) $('next').innerHTML = $('next').dataset.h = Q;
}
const MODEL = (a, k, L, v) => `<select data-set="${k}">${L.map(([id, n]) => `<option value="${esc(id)}" ${v === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
const modelsFor = (run, then) => {
  if (S.models[run] || !S.link) return S.models[run] || [];
  S.models[run] = [];
  S.link.call('models', { run }).then((r) => {
    S.models[run] = r.list;
    then?.();
  }, () => delete S.models[run]);
  return [];
};
const effortsFor = (run, model) => {
  const M = S.models[run] || [];
  return (M.find((m) => m.id === model) || M[0])?.effort || [];
};
/* claude-fable-5-2 is Fable 5.2 to everybody else */
const plainModel = (t) => { const m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(t); return m ? `${cap(m[1])} ${m[2]}${m[3] ? '.' + m[3] : ''}` : t; };
const cap = (t) => ({ xhigh: 'Extra high' }[t] || t.charAt(0).toUpperCase() + t.slice(1));
/* the same job every so often. What is half typed stays while the rest is drawn again */
const G = { on: '', text: '', every: 'week', at: '09:00' },
  REG = [['week', 'Weekdays'], ['day', 'Every day'], ['1h', 'Every hour'], ['30m', 'Every 30 minutes']],
  regWhen = (g) => REG.find((x) => x[0] === g.every)?.[1] + (g.at ? ' at ' + g.at : '');
const regHtml = (a) =>
  `<div class="regs"><b>Regular jobs</b>${
    (a.reg || []).map((g) => `<div><span>${esc(g.text)}<small>${esc(regWhen(g))}. Next: ${new Date(g.next).toLocaleString([], g.at ? { weekday: 'long' } : { hour: '2-digit', minute: '2-digit' })}</small></span><button type="button" class="tool" data-unreg="${g.id}" aria-label="Remove this regular job">${svg('<path d="M6 6l8 8M14 6l-8 8"/>')}</button></div>`).join('')
  }${
    G.on === a.id
      ? `<textarea id="gt" rows="2" aria-label="What to do" placeholder="Check for new issues and tell me what matters">${esc(G.text)}</textarea><div class="pair"><select id="ge" aria-label="How often">${REG.map(([v, n]) => `<option value="${v}" ${G.every === v ? 'selected' : ''}>${n}</option>`).join('')}</select>${/m|h/.test(G.every) ? '' : `<input id="gat" type="time" aria-label="At" value="${G.at}">`}</div><p>Happens only while the office is running, and uses your ${esc(KIND[a.run][0])} allowance each time.</p><div class="pair"><button type="button" data-regoff="1">Cancel</button><button type="button" class="go" data-regadd="1">Add</button></div>`
      : `<button type="button" data-regon="1">Add a regular job</button>`
  }</div>`;
function about(a) {
  const M = runs3(a) ? modelsFor(a.run, () => S.more && by(S.sel) === a && about(a)) : [], J = (a.jobs || []).slice(-8).reverse();
  $('more').innerHTML = `${a.copy ? `<p title="${esc(a.copy.at)}">Own copy of ${esc(a.copy.name)}, on the branch <span>${esc(a.copy.branch)}</span></p>` : a.cwd ? `<p>Works in <span>${esc(a.cwd)}</span></p>` : ''}${
    runs3(a)
      ? `<div class="pair"><label>Model${MODEL(a, 'model', [['', a.model || !a.using ? 'Your usual' : `Your usual (${M.find((m) => m.id === a.using)?.name || plainModel(a.using)})`], ...M.map((m) => [m.id, m.name])], a.model || '')}</label><label>Effort${MODEL(a, 'effort', [['', 'Your usual'], ...effortsFor(a.run, a.model).map((e) => [e, cap(e)])], a.effort || '')}</label></div><p>${esc(trustText(a.run, a.trust || 'ask'))}</p>`
      : ''
  }${V.choices().length ? `<label>Voice<select data-voice="${a.id}">${V.choices().map((v) => `<option value="${esc(v.id)}" ${V.pick(a) === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>` : ''}${runs3(a) && real(a) ? regHtml(a) : ''}${usedBy(a.use)?.n ? `<p>Used today: ${tokens(a.use.n)} new tokens${usd(a.use.usd)}</p>` : usedBy(a.use)?.usd >= .005 ? `<p>Used today${usd(a.use.usd)}</p>` : ''}${
    J.length ? `<div class="jobs"><b>Jobs</b>${J.map((j) => `<button type="button" data-goto="${j.id}"><span>${esc(j.title)}</span><small>${{ done: 'Finished', stopped: 'Stopped', cut: 'Interrupted', err: 'Problem', work: 'Working', ask: 'Waiting' }[j.st] || ''}, ${ago(j.ts)}</small></button>`).join('')}</div>` : ''
  }<div class="pair">${runs3(a) ? '<button type="button" data-fresh="1">Start fresh</button>' : ''}<button type="button" data-go="${a.id}">Let ${esc(a.name)} go</button></div>`;
}
let pdfAt = '';
const pdfUrl = (b) => {
  URL.revokeObjectURL(pdfAt);
  return pdfAt = URL.createObjectURL(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'application/pdf' }));
};
/* a file they made, without leaving the room */
async function openFile(a, path, job, changes) {
  let r = null;
  const C = job ? changesOf(job, path) : [], sel = panel.dataset.k;
  if (S.link && real(a)) r = await api('file', { id: a.id, path });
  else {
    const v = [...(a.log || [])].reverse().find((x) => x.path === path);
    r = v && { text: v.text || v.diff.split('\n').filter((l) => l[0] !== '-').map((l) => l.slice(1)).join('\n') };
  }
  /* gone since, or moved: what was done to it can still be read */
  if (!r && C.length) changes = true;
  if (!r && !C.length || panel.dataset.k !== sel) return;
  r ||= { gone: true };
  let o = $('file');
  if (!o) {
    o = document.createElement('div');
    o.id = 'file';
    panel.append(o);
  }
  const ext = path.split('.').pop().toLowerCase(), rows = r.rows?.length ? r.rows.slice(0, 300) : /^(csv|tsv)$/.test(ext) && r.text ? r.text.trim().split('\n').slice(0, 300).map((l) => l.match(/("([^"]|"")*"|[^,\t]*)(,|\t|$)/g).slice(0, -1).map((c) => c.replace(/[,\t]$/, '').replace(/^"|"$/g, ''))) : null;
  o.innerHTML = `<header><h2>${esc(path.split('/').pop())}</h2>${r.text != null || r.rows ? `<button type="button" data-copyfile="1">Copy</button>` : ''}${S.link?.room.mac && real(a) ? `<button type="button" data-reveal="${esc(path)}">Show in Finder</button>` : ''}<button type="button" class="tool" data-unfile="1" aria-label="Back to the conversation">${svg('<path d="M5 5l10 10M15 5L5 15"/>')}</button></header>${
    C.length && !r.gone ? `<div class="seg">${[['The file', ''], ['What changed', '1']].map(([t, k]) => `<button type="button" data-file="${esc(path)}" data-job="${esc(job)}" data-changes="${k}" aria-pressed="${!!changes === !!k}">${t}</button>`).join('')}</div>` : ''
  }<div class="body">${
    changes ? C.map((v) => `<div class="chg">${diffHtml(v.diff || v.text.trimEnd().split('\n').map((l) => '+' + l).join('\n'), path)}</div>`).join('') :
    r.pic ? `<img alt="${esc(path)}" src="${r.pic}">` : r.pdf ? `<iframe class="pdf" title="${esc(path)}" src="${pdfUrl(r.pdf)}"></iframe>` : r.big != null ? `<p class="sys">This file is ${r.big > 1e6 ? (r.big / 1e6).toFixed(1) + ' MB' : Math.ceil(r.big / 1000) + ' KB'} and can’t be shown here.</p>` : rows ? `<div class="table"><table><thead><tr>${rows[0].map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((x) => `<tr>${x.map((c) => {
    const n = reckon(c, rows);
    return n === String(c ?? '').trim() ? `<td>${esc(c)}</td>` : `<td title="${esc(c)}">${esc(n)}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>` : r.doc || /^(md|markdown)$/.test(ext) ? `<div class="it${r.doc ? ' page' : ''}">${md(r.text)}</div>` : `<pre>${esc(r.text)}</pre>`
  }</div>`;
  o.text = r.text ?? r.rows?.map((l) => l.join('\t')).join('\n');
}
/* everything in their own copy that is different from the project, before it is brought in */
async function openCopy(a) {
  const sel = panel.dataset.k, r = await api('look', { id: a.id });
  if (!r || panel.dataset.k !== sel) return;
  a.copy.n = r.n;
  $('file')?.remove();
  const o = document.createElement('div'), HOW = { A: 'new', D: 'deleted' };
  o.id = 'file';
  panel.append(o);
  o.innerHTML = `<header><h2>${r.n} ${r.n === 1 ? 'file' : 'files'} changed</h2>${a.talk || a.copy.clash || a.copy.more ? '' : `<button type="button" class="go" data-bring="${a.id}" data-all1="">Bring into ${esc(a.copy.name)}</button>`}<button type="button" class="tool" data-unfile="1" aria-label="Back to the conversation">${svg('<path d="M5 5l10 10M15 5L5 15"/>')}</button></header><div class="body">${
    r.list.map((f, i) => `<details class="chg" ${i < 8 && !(f.add + f.del > 400) ? 'open' : ''}><summary><b>${esc(f.path)}</b>${HOW[f.how] ? ` ${HOW[f.how]}` : ''}${f.add ? ` <i class="p">+${f.add}</i>` : ''}${f.del ? ` <i class="m">−${f.del}</i>` : ''}</summary>${f.blank ? '<p class="sys">This one can’t be shown here.</p>' : diffHtml(f.diff, f.path)}</details>`).join('') || '<p class="sys">Nothing is different from the project.</p>'
  }${r.n > r.list.length ? `<p class="sys">And ${r.n - r.list.length} more.</p>` : ''}</div>`;
}
/* files dropped, pasted or picked wait above the box until the next message */
async function attach(list) {
  const a = by(S.sel);
  if (!a || !runs3(a)) return note('Files can go to agents that run on this computer.');
  for (const f of [...list].slice(0, 8 - S.files.length)) {
    if (f.size > 12e6) {
      note(`${f.name} is larger than 12 MB.`);
      continue;
    }
    const x = { name: f.name || 'picture.png', type: f.type, busy: true };
    S.files.push(x);
    clips();
    const data = await new Promise((ok) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(',')[1] || '');
      r.readAsDataURL(f);
    }), got = await api('attach', { name: x.name, type: x.type, data });
    if (got) Object.assign(x, got, { busy: false });
    else S.files.splice(S.files.indexOf(x), 1);
    clips();
  }
}
const clips = () => {
  if (!$('clips')) return;
  $('clips').innerHTML = S.files.map((f, i) => `<span class="file${f.busy ? ' busy' : ''}">${esc(short(f.name, 34))}<button type="button" data-unclip="${i}" aria-label="Remove ${esc(f.name)}">${svg('<path d="M6 6l8 8M14 6l-8 8"/>')}</button></span>`).join('');
  draw();
};
const atDots = (a) => {
  const s = $('msgs')?.querySelector('.dots span');
  if (s) s.textContent = atNow(a);
};
setInterval(() => {
  const a = S.view === 'talk' && by(S.sel);
  if (a?.talk && !a.ask) {
    if (hush(a) !== !!$('msgs')?.querySelector('.dots')) draw();
    atDots(a);
  }
  if (a && (a.st === 'work' || a.bg?.length || a.th) && $('ps')) $('ps').textContent = status(a);
}, 1000);
/* the whole room: everyone hears it, whoever is named with @ answers */
function roomForm() {
  S.sel = null;
  W.leave();
  if (S.visitor) dismiss(0, true);
  show('room');
  roomDraw();
  draw();
  if (innerWidth > 820) $('msg').focus();
}
const whoB = (id, name) => `<b>${esc(name)}${by(id) ? chip(by(id)) : ''}</b>`;
function roomDraw() {
  S.heard = S.chat.length;
  if (panel.dataset.k !== 'room') {
    panel.dataset.k = 'room';
    panel.setAttribute('aria-label', 'Everyone');
    panel.innerHTML = `<header><span class="pic all">#</span><div><h2>Everyone</h2><p id="ps"></p></div><button class="tool wideb" data-wide="1" aria-label="Wider or narrower" title="Wider or narrower">${svg('<path d="M8 4H4v4M12 16h4v-4M4 4l5 5M16 16l-5-5"/>')}</button>${shut}</header><div id="msgs"></div><div id="names"></div>${composer('rsay', '@name to get an answer')}`;
  }
  $('ps').textContent = S.l.length ? `${S.l.length} in the office` : 'Nobody here yet';
  const N = S.l.filter(real).slice(0, 12).map((a) => `<button data-at="${esc(a.name)}">@${esc(a.name)}</button>`).join('') + (S.l.filter(real).length > 1 ? '<button data-at="everyone">@everyone</button>' : '');
  if ($('names').dataset.h !== N) $('names').innerHTML = $('names').dataset.h = N;
  let day = 0;
  const E = S.chat.slice(-200).flatMap((m, i) => {
    const o = [];
    if (m.ts && m.ts - day > 18e5) o.push(['d' + (m.id || i), `<p class="when">${dayAt(m.ts)} ${clockAt(m.ts)}</p>`]);
    if (m.ts) day = m.ts;
    o.push(['m' + (m.id || i), m.by === 'you' ? `<div class="m me">${esc(m.t)}</div>` : m.by ? `<div class="it">${whoB(m.by, m.name)}${words(m)}</div>` : `<p class="sys">${esc(m.t)}</p>`]);
    return o;
  });
  if (!E.length) E.push(['hi', '<p class="sys">Everyone in the office sees what is said here. Name someone with @ and they answer, up to eight at a time.</p>']);
  for (const a of S.l) if (a.inRoom && a.talk) E.push(['t' + a.id, `<p class="sys">${esc(a.name)} is typing…</p>`]);
  fill($('msgs'), E);
}
async function roomSay(t, spoken) {
  V.stop();
  if (spoken) t = atNames(t, S.l.map((a) => a.name));
  if (S.link) {
    const r = await api('chat', { text: t, spoken });
    if (r && !r.asked && (spoken || /@/.test(t))) note(/@/.test(t) ? 'Nobody here has that name.' : 'It’s in the chat. Say a name, or “everyone”, to get an answer.');
    return;
  }
  S.chat.push({ id: 'c' + S.n++, ts: Date.now(), by: 'you', t });
  const named = S.l.filter((a) => new RegExp('@(everyone|' + a.name + ')\\b', 'i').test(t)),
    /* the practice agents answer without being named, so a first hello isn't met with silence */
    L = (named.length ? named : [...S.l].sort((a, b) => (a.st !== 'free') - (b.st !== 'free')).slice(0, 2)).slice(0, 4);
  roomDraw();
  for (const a of L) {
    await wait(1);
    const chat = practice(t.replace(/@\w+/g, ''), a.st);
    const r = chat ? L.indexOf(a) && chat.startsWith('Hey!') ? 'Hello!' : chat : a.st === 'ask' ? `I’m waiting for you on one thing. ${a.ask.q}` : a.st === 'work' ? `I’m on ${low(a.title)}.` : 'I’m free if you need me.';
    S.chat.push({ id: 'c' + S.n++, ts: Date.now(), by: a.id, name: a.name, t: r });
    V.queue(a, r);
    draw();
  }
}
const RULE =
  'This is a design prototype: you play one of several people in an office who are AI agents, with sample work. Answer in one or two short spoken sentences, no markdown, no lists. Use only the facts given. Never claim to have done or finished anything that is not listed as finished; if asked for something real, say this is a sample run.';
const facts = (a) =>
  `Name ${a.name}. State: ${
    { free: 'free, no job yet', work: 'working', ask: 'waiting for a decision', done: 'finished', err: 'stopped' }[a.st]
  }. Job: ${a.title || 'none'}. Steps: ${
    a.steps.map((s, i) => s + (i < a.at ? ' (done)' : i === a.at && a.st === 'work' ? ' (now)' : '')).join('; ') || 'none'
  }.${a.ask ? ` Open question: ${a.ask.q} Options: ${a.ask.o.map((o) => o.t).join(', ')}.` : ''}`;
async function send(a, t, after, spoken) {
  V.stop();
  setTimeout(() => W.nod(a.id), 350);
  if (real(a)) {
    if (a.ask) {
      /* a yes has to be nothing but a yes. Anything more is passed on in your words, and never counts as permission */
      const k = /^(?=\w)(?:(?:y|yes|yeah|yep|sure|ok|okay)\b[,.!]*\s*)?(?:go ahead|do it|allow(?: it)?(?: once)?|please)?[.!\s]*$/i.test(t)
          ? 'Allow once'
          : /^(?:n|no|nope|don.?t|stop|no thanks|don.?t (?:allow|do)(?: it| that)?)[.!\s]*$/i.test(t)
          ? 'Don’t allow'
          : t,
        i = a.ask.o.findIndex((o) => o.t.toLowerCase() === k.toLowerCase());
      if (i >= 0) return answer(a, i);
      const q = a.ask;
      a.ask = a.need = null;
      api('answer', { id: a.id, ask: q.id, words: t, spoken });
      if (S.visitor?.id === a.id) dismiss(.6);
      draw();
      return;
    }
    a.heard = null;
    const files = S.files.filter((f) => f.id).map((f) => f.id);
    S.files = [];
    clips();
    api('say', { id: a.id, text: t, ...(files.length && { files }), ...(after && { after }), ...(spoken && { spoken }) });
    return;
  }
  tell(a, t, 'me');
  if (a.ask) {
    const i = a.ask.o.findIndex((o) => o.t.toLowerCase() === t.toLowerCase());
    if (i >= 0) {
      a.msgs.pop();
      return answer(a, i);
    }
  }
  const chat = claude ? null : practice(t, a.st);
  if (!chat && (a.st === 'free' || (a.st === 'done' && !/\?\s*$/.test(t)))) {
    const r = SAY.start(a);
    give(a, t);
    await wait(.5);
    tell(a, r);
    speak(a, r, 2);
    return;
  }
  a.typing = true;
  draw();
  let r = chat && !a.ask ? (await wait(.5), chat) : null;
  if (claude) {
    try {
      r = (await claude(
        `${RULE}\nYou are: ${facts(a)}\nConversation:\n${
          a.msgs.slice(-8).map((m) => (m.f === 'me' ? 'Person: ' : 'You: ') + m.t).join('\n')
        }\nReply as yourself to the last message.`,
        { cache: false },
      )).text.trim();
    } catch (e) {
      if (e.code === 'not_granted') claude = null;
    }
  }
  if (!r) {
    await wait(.7);
    r = a.ask
      ? 'I can’t go on until you pick one of those.'
      : a.st === 'work'
      ? `Noted. I’m on step ${Math.min(a.at + 1, a.steps.length)} of ${a.steps.length}: ${
        low(a.steps[Math.min(a.at, a.steps.length - 1)] || 'the job')
      }.`
      : `${a.short || 'It’s finished.'} Give me something new and I’ll start.`;
  }
  a.typing = false;
  tell(a, r);
  if (S.sel === a.id) speak(a, r, 2);
}

// ---- bringing somebody in
const D = { name: '', body: null, count: 1, job: '', cwd: '', hook: '', key: '', token: '', setup: '', resume: '' };
/* both lists take turns the same way, so a suggested name suits the look */
const suits = (b) => (n, i) => i % 2 === Math.max(0, PEOPLE.indexOf(b)) % 2;
const freeName = (b, u = new Set(S.l.map((a) => a.name))) => {
    const L = NAMES.filter(suits(b));
    return L.find((n) => !u.has(n)) || pick(L) + ' ' + (S.n);
  },
  freeBody = () => {
    const c = {};
    S.l.forEach((a) => c[a.body] = (c[a.body] || 0) + 1);
    return [...PEOPLE].sort((x, y) => (c[x] || 0) - (c[y] || 0))[0];
  };
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 6e4);
  return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};
/* a first job for somebody who doesn't know yet what to ask */
const FIRST = [
  ['Explain this project', 'Have a look around this folder and explain in plain words what it is, how it is put together, and where I should start. Don’t change anything.'],
  ['Find a bug', 'Look through this folder for a real bug: something that gives a wrong result or breaks. Show me where it is, how it goes wrong, and how you would fix it. Don’t change anything yet.'],
  ['Suggest what’s next', 'Look at this folder and suggest the three most useful things to do next, with a sentence on why for each. Don’t change anything.'],
];
function hireForm(keep) {
  if (!keep) Object.assign(D, { name: '', body: freeBody(), count: 1, job: '', hook: '', key: '', resume: '', trust: localStorage.trust || 'ask', model: '', effort: '', apart: undefined, repo: null, repoAt: '' }), D.hint = freeName(D.body);
  const top = keep && panel.querySelector('.form')?.scrollTop || 0;
  S.sel = null;
  if (S.meet) endMeet();
  W.leave();
  if (S.visitor) dismiss(0, true);
  panel.dataset.k = 'hire';
  panel.setAttribute('aria-label', 'New agent');
  const r = S.link?.runs,
    off = (k) =>
      !S.link
        ? HOST ? 'In your own office' : 'Needs the office running on your computer'
        : !r?.[k]
        ? 'Looking for it…'
        : { missing: 'Not installed yet. See Connect', signin: 'Not signed in yet. See Connect', ready: '' }[r[k]],
    R = [['claude', 'Uses your own Claude Code'], ['codex', 'Uses your own Codex'], ['grok', 'Uses your own Grok Build'], ...[...MORE.values()].filter((m) => ['ready', 'signin'].includes(r?.[m.id])).map((m) => [m.id, m.away ? 'Works on a computer of its own in the cloud, not in your folder' : m.own ? 'A program you added' : `Uses your own ${m.name}`]), [
      'bot',
      'One you already have in the Grok app',
    ], ['sample', 'Moves and talks, does no real work']].map(([k, d]) => {
      const w = k === 'sample' ? '' : k === 'bot' ? (S.link ? '' : off(k)) : off(k);
      return [k, w || d, !!w];
    });
  if (!S.run || R.find((x) => x[0] === S.run)[2]) S.run = R.find((x) => !x[2])[0];
  const own = runs3({ run: S.run }),
    bot = S.run === 'bot',
    old = own && S.old[S.run],
    models = own ? modelsFor(S.run, () => {
      if (S.view !== 'hire' || panel.contains(document.activeElement) && typing()) return;
      readForm();
      hireForm(true);
    }) : [],
    dirs = [...new Set([S.link?.room.home, ...S.l.map((a) => a.copy?.from || a.cwd), ...(old || []).map((o) => o.cwd)].filter(Boolean))].slice(0, 12);
  const extra = () => `${
        models.length
          ? `<div class="pair"><label>Model<select id="dm"><option value="">Your usual</option>${models.map((m) => `<option value="${esc(m.id)}" ${D.model === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>${
            effortsFor(S.run, D.model).length
              ? `<label>Effort<select id="de"><option value="">Your usual</option>${effortsFor(S.run, D.model).map((x) => `<option value="${esc(x)}" ${D.effort === x ? 'selected' : ''}>${esc(cap(x))}</option>`).join('')}</select></label>`
              : ''
          }</div>`
          : ''
      }<label>Start from<select id="dr"><option value="">A fresh conversation</option>${
        (old || []).map((o, i) =>
          `<option value="${i}" ${D.resume === String(i) ? 'selected' : ''}>${esc(short(o.title, 52))}, ${ago(o.when)}</option>`
        ).join('')
      }</select><small>${
        old
          ? (S.run === 'claude' ? 'An earlier one is copied, so the original stays as it was.' : 'An earlier one is carried on here.')
          : 'Looking for earlier conversations…'
      }</small></label>`;
  const job = bot ? '' : `<label>What should they do?<textarea id="dj" rows="4" placeholder="Describe the job, or leave it empty and talk when they arrive">${esc(D.job)}</textarea><small id="dh"></small></label>${D.job || !own ? '' : `<div class="presets">${FIRST.map(([t], i) => `<button type="button" data-first="${i}">${t}</button>`).join('')}</div>`}`,
    more = own ? `<details class="more" ${D.more || D.model || D.effort || D.resume ? 'open' : ''}><summary>More options</summary>${extra()}</details>` : '';
  panel.innerHTML = `<header><div><h2>New agent</h2></div>${shut}</header><div class="form">${job}<div class="lab">Runs on<div class="runs kinds">${
    R.map(([k, , no]) => `<button data-run="${k}" aria-pressed="${S.run === k}" ${no ? 'disabled' : ''} style="--c:${KIND[k][1]}"><span><i></i>${esc(KIND[k][0])}</span></button>`).join('')
  }${S.link ? '<button type="button" data-addkind="1"><span>Another…</span></button>' : ''}</div><small>${esc(R.find((x) => x[0] === S.run)[1])}.${[...new Set(R.filter((x) => x[2]).map((x) => x[1]))].map((why) => {
      const w = R.filter((x) => x[2] && x[1] === why).map((x) => KIND[x[0]][0]);
      return `<br>${esc(w.length > 1 ? w.slice(0, -1).join(', ') + ' and ' + w.at(-1) : w[0])}: ${esc(w.length > 1 ? low(why).replace(/^needs /, 'need ') : low(why))}.`;
    }).join('')}</small></div>${
    bot
      ? `<div class="lab">1. Send this to your bot in the Grok app<small>It makes a way in for the office, and tells you an address and a key.</small><button data-copy="1">Copy the message</button></div><label>2. The address it gives you<input id="dk" value="${
        esc(D.hook)
      }" placeholder="https://" autocomplete="off"></label><label>3. The key<input id="dy" type="password" value="${
        esc(D.key)
      }" autocomplete="off"><small>Kept in a file only you can read, on this computer. Grok will ask you before the bot runs its first command here.</small></label>`
      : ''
  }${
    own
      ? `<label>Folder to work in<span class="pickf"><input id="dw" list="dirs" value="${
        esc(D.cwd || localStorage.folder || dirs[0] || '')
      }" placeholder="For example ~/projects/shop">${
        S.link.room.mac ? '<button type="button" data-pick="1">Choose…</button>' : ''
      }</span><datalist id="dirs">${dirs.map((d) => `<option value="${esc(d)}">`).join('')}</datalist></label><div id="apart"></div><div class="lab">What they may do alone<div class="seg">${
        Object.entries(TRUST).map(([k, [t]]) => `<button type="button" data-trust="${k}" aria-pressed="${D.trust === k}">${t}</button>`).join('')
      }</div><small>${esc(trustText(S.run, D.trust))}</small></div>`
      : ''
  }<div class="two"><label>Name<input id="dn" maxlength="24" placeholder="${esc(D.hint)}" value="${esc(D.name)}"></label>${
    bot ? '' : `<label>How many<input id="dc" type="number" min="1" max="100" value="${D.count}"></label>`
  }</div><div class="lab">Person<div class="who">${
    PEOPLE.map((b, i) =>
      `<button data-body="${b}" aria-label="${/Female/.test(b) ? 'Woman' : 'Man'}, look ${i + 1}" aria-pressed="${D.body === b}" ${face(b)}></button>`
    ).join('')
  }</div></div>${more}<button class="go" id="dgo">Bring them in</button></div>`;
  if ($('dw')) {
    /* the end of the path is the part that tells folders apart */
    const tail = () => $('dw').scrollLeft = 1e5;
    tail();
    $('dw').onblur = tail;
    $('dw').onchange = () => (tail(), apart());
    apart();
  }
  panel.querySelector('details.more')?.addEventListener('toggle', (e) => D.more = e.target.open);
  const hints = () => {
    if (!$('dc')) return;
    const n = +$('dc').value || 1, lines = $('dj').value.split('\n').filter((x) => x.trim()).length;
    $('dh').textContent = n > 1
      ? (lines > 1
        ? `One line each: ${Math.min(lines, n)} different jobs.`
        : `They all get the same job. Write one job per line to split the work.${
          own && n > 8 ? ' Eight work at once; the others wait their turn.' : ''
        }`)
      : '';
    $('dgo').textContent = n > 1 ? `Bring in ${n}` : 'Bring them in';
    drawApart();
  };
  if ($('dc')) $('dc').oninput = $('dj').oninput = hints;
  hints();
  if ($('dr')) {
    $('dr').onchange = (e) => {
      readForm();
      const o = old?.[+e.target.value];
      if (e.target.value && o) {
        D.cwd = o.cwd;
        hireForm(true);
      }
    };
  }
  if ($('dm')) {
    $('dm').onchange = () => {
      readForm();
      if (!effortsFor(S.run, D.model).includes(D.effort)) D.effort = '';
      hireForm(true);
    };
  }
  show('hire');
  panel.querySelector('.form').scrollTop = top;
  if (own && !old) {
    const k = S.run;
    S.link.call('recent', { run: k }).then((j) => j.list, () => []).then((l) => {
      S.old[k] = l;
      if (S.view === 'hire' && S.run === k) {
        readForm();
        const f = panel.querySelector('.form').scrollTop;
        hireForm(true);
        panel.querySelector('.form').scrollTop = f;
      }
    });
  }
}
/* a project more than one of them works in: everybody can have a copy of their own */
const wantApart = (n) => D.apart ?? (n > 1 || !!D.repo?.names.length);
function drawApart() {
  const o = $('apart'), r = D.repo;
  if (!o) return;
  if (!r?.git || r.empty || $('dr')?.value) return void (o.innerHTML = '');
  const n = +$('dc')?.value || 1, on = wantApart(n), who = r.names.slice(0, 3).join(', ') + (r.names.length > 3 ? ` and ${r.names.length - 3} more` : '');
  o.innerHTML = `<label class="check"><input type="checkbox" id="da0" ${on ? 'checked' : ''}><span>Own copy of ${esc(r.name)}${n > 1 ? ' for each' : ''}<small>${
    on
      ? `On a branch of its own, so nobody writes over anybody. You bring the work in when you like it.${r.open ? ` What isn’t committed yet (${r.open} ${r.open > 1 ? 'files' : 'file'}) won’t be in it.` : ''}`
      : `They work right in the folder${who ? `, like ${esc(who)}` : ''}.${n > 1 || who ? ' They could write over each other’s changes.' : ''}`
  }</small></span></label>`;
  $('da0').onchange = (e) => {
    D.apart = e.target.checked;
    drawApart();
  };
}
async function apart() {
  const f = $('dw')?.value.trim();
  if (!f) return D.repo = null, drawApart();
  if (D.repoAt === f && D.repo) return drawApart();
  D.repoAt = f;
  D.repo = null;
  drawApart();
  const r = await S.link.call('repo', { cwd: f }).catch(() => null);
  if (D.repoAt !== f) return;
  D.repo = r;
  drawApart();
}
const readForm = () => {
  if (!$('dn')) return;
  D.name = $('dn').value.trim();
  D.count = $('dc') ? Math.max(1, Math.min(100, +$('dc').value || 1)) : 1;
  if ($('dj')) D.job = $('dj').value;
  if ($('dw')) D.cwd = $('dw').value.trim();
  if ($('dr')) D.resume = $('dr').value;
  if ($('dm')) D.model = $('dm').value;
  if ($('de')) D.effort = $('de').value;
  if ($('dk')) {
    D.hook = $('dk').value.trim();
    D.key = $('dy').value.trim();
  }
};
async function bring() {
  readForm();
  const own = runs3({ run: S.run });
  if (own && !D.cwd) return $('dw').focus();
  if (own) localStorage.folder = D.cwd;
  if (S.run === 'bot') {
    if (!D.token) return note('Copy the message and send it to your bot first.');
    if (!D.hook) return $('dk').focus();
    if (!D.key) return $('dy').focus();
  }
  const n = Math.min(D.resume !== '' ? 1 : D.count, 110 - S.l.length);
  if (n < 1) return;
  const lines = D.job.split('\n').map((x) => x.trim()).filter(Boolean),
    jobs = n > 1 && lines.length > 1 ? lines : [D.job.trim()],
    d = { ...D },
    run = S.run,
    old = own && d.resume !== '' ? S.old[run][+d.resume] : null,
    used = new Set(S.l.map((a) => a.name)),
    nameAt = (i, b) => {
      let x = n > 1 && d.name ? `${d.name} ${i + 1}` : i ? freeName(b, used) : d.name || d.hint;
      used.add(x);
      return x;
    };
  if (real({ run })) {
    S.fresh = { n, job: !!jobs[0], i: 0 };
    const one = (i) => {
      const body = i ? freeBody() : d.body;
      return S.link.call('hire', {
        name: nameAt(i, body),
        body,
        run,
        cwd: d.cwd,
        job: jobs[i % jobs.length],
        ...(own && { trust: d.trust, model: d.model, effort: d.effort }),
        ...(old ? { resume: old.id, title: old.title } : own && D.repo?.git && wantApart(n) && { apart: true }),
        ...(run === 'bot' && { hook: d.hook, key: d.key, token: d.token }),
      });
    };
    try {
      await one(0);
    } catch (e) {
      note(e.message);
      return;
    }
    D.token = D.setup = '';
    if (S.view === 'hire') close();
    for (let i = 1; i < n; i++) {
      await wait(n > 20 ? .32 : .8);
      try {
        await one(i);
      } catch (e) {
        note(e.message);
        break;
      }
    }
    return;
  }
  close();
  const need = Math.ceil((S.l.length + n) / 10);
  if (need > W.bays) W.grow(need);
  for (let i = 0; i < n; i++) {
    const body = i ? freeBody() : d.body, a = make({ name: nameAt(i, body), body, run });
    draw();
    enter(a, jobs[i % jobs.length], i, n);
    if (n > 1) await wait(n > 20 ? .32 : .8);
  }
}
async function enter(a, job, i, n) {
  const alone = n === 1 && !job && !S.pub && !S.moving;
  const need = Math.ceil(S.l.length / 10);
  if (need > W.bays) W.grow(need);
  await W.hire(a.id, a.body, { i, wait: alone });
  W.busy(a.id, a.st === 'work');
  if (job && !i) {
    note(n > 1 ? `${n} new people are coming in.` : `${a.name} is coming in.`);
    if (S.view === 'none' && !S.pub && !typing()) W.notice(a.id);
  }
  if (job) {
    if (!real(a)) {
      tell(a, job, 'me');
      a.unread = 0;
      const line = SAY.start(a);
      give(a, job);
      if (i < 2) setTimeout(() => speak(a, line, 1), 900);
    }
    return;
  }
  if (alone) {
    S.visitor = { id: a.id };
    W.come(a.id, () => {
      if (S.visitor?.id !== a.id) return;
      S.visitor.here = performance.now();
      const hi = `${HOST ? 'Hey, good to meet you.' : `Hey, I’m ${a.name}.`} ${pick(['What are we working on?', 'Good to be here. What do you need?'])}`;
      if (!real(a)) tell(a, hi);
      speak(a, hi, 1);
      W.wave(a.id);
      if (S.view === 'none' && !typing()) engage(a, true);
    });
  } else a.need = 'ready';
}
function letGo(a) {
  if (!a) return;
  if (real(a)) return api('fire', { id: a.id }).then((r) => r?.kept && note(`${a.name}’s copy may hold work that isn’t in the project yet, so it stays in ${r.kept.at}, on the branch ${r.kept.branch}.`));
  gone(a);
}
function gone(a) {
  speak(a, pick(['See you.', 'Thanks, bye!']), 2);
  if (S.sel === a.id) {
    S.sel = null;
    S.engaged = false;
    W.leave();
    panel.dataset.k = '';
    show('none');
  }
  if (S.visitor?.id === a.id) S.visitor = null;
  S.l = S.l.filter((b) => b !== a);
  C.ids = C.ids.filter((i) => i !== a.id);
  if (S.pub) S.pub = S.pub.filter((i) => i !== a.id);
  if (S.meet) S.meet = S.meet.filter((i) => i !== a.id);
  W.fire(a.id);
  draw();
}

const fewOf = (L) => L.slice(0, 3).join(', ') + (L.length > 3 ? ` and ${L.length - 3} more` : '');
const NOBODY = '<div class="nobody"><p>Nobody here yet.</p><button type="button" data-new="1">Bring in your first agent</button></div>';
// ---- a table with several of them: the meeting room, and the pub
const C = { place: '', ids: [], msgs: [], picked: new Set() }, inC = (id) => C.ids.includes(id) && !!(S.meet || S.pub), KEEN = { table: 7, pub: 5 };
let formOf = 'table';
const NONE = /^[\s\-–—.…]*$/, busyNow = (a) => !!a.talk || a.st === 'work' || a.st === 'ask';
const TOPICS = [
  ['Round-up', 'Let’s go round: what did each of you get done, what is next, and what is in your way?'],
  ['Plan the week', 'What are the most important things to do this week, in what order, and who takes what?'],
  ['Find the flaws', 'Look hard at what we are doing right now. What is most likely to go wrong, and what do we do about it first?'],
];
function tableForm(place = formOf) {
  formOf = place;
  const pub = place === 'pub', max = KEEN[place], old = $('mt')?.value ?? C.topic ?? '', top = panel.querySelector('.form')?.scrollTop || 0;
  C.topic = old;
  for (const id of C.picked) if (!by(id) || busyNow(by(id))) C.picked.delete(id);
  while (C.picked.size > max) C.picked.delete([...C.picked].pop());
  S.sel = null;
  W.leave();
  const n = C.picked.size;
  panel.dataset.k = 'mf';
  panel.setAttribute('aria-label', pub ? 'The pub' : 'Meeting');
  panel.innerHTML = `<header><div><h2>${pub ? 'The Rubber Duck' : 'Meeting room'}</h2><p>${pub ? 'Who’s coming for a drink? Up to five' : 'Who should join? Up to seven'}</p></div>${shut}</header><div class="form"><div class="pickl">${
    [...S.l].sort((a, b) => busyNow(a) - busyNow(b)).map((a) => {
      const no = busyNow(a);
      return `<button class="row" data-m="${a.id}" aria-pressed="${C.picked.has(a.id)}" ${no ? 'disabled' : ''}><span class="pic" ${face(a.body)}><i class="${a.st}"></i></span><span><b>${esc(a.name)}${chip(a)}</b><span>${no ? esc(a.st === 'ask' ? 'Waiting for your answer' : short('Busy: ' + (a.now || a.jobs?.at(-1)?.title || 'talking'), 60)) : esc(short(a.title || 'Free', 60))}</span></span><i class="pick"></i></button>`;
    }).join('') || NOBODY
  }</div>${
    pub || !S.l.length ? '' : `<label>What should they discuss?<textarea id="mt" rows="3" placeholder="Leave this empty to lead it yourself">${esc(old)}</textarea></label><div class="presets">${TOPICS.map(([t], i) => `<button type="button" data-topic="${i}">${t}</button>`).join('')}</div>${
      S.meetings.length ? `<div class="jobs"><b>Earlier meetings</b>${[...S.meetings].reverse().slice(0, 12).map((m) => `<button type="button" data-past="${esc(m.id)}"><span>${esc(short(m.topic, 70))}</span><small>${ago(m.ts)}</small></button>`).join('')}</div>` : ''
    }`
  }</div><form id="mgo" ${S.l.length ? '' : 'hidden'}><button class="go" style="flex:1" ${n ? '' : 'disabled'}>${pub ? (n > 1 ? `Take ${n} to the pub` : 'Go to the pub') : n > 1 && old.trim() ? `Let ${n} of them discuss it` : `Call ${n || ''} in`}</button></form>`;
  show('mf');
  panel.querySelector('.form').scrollTop = top;
  if ($('mt')) {
    $('mt').oninput = (e) => {
      C.topic = e.target.value;
      const k = C.picked.size;
      panel.querySelector('#mgo .go').textContent = k > 1 && C.topic.trim() ? `Let ${k} of them discuss it` : `Call ${k || ''} in`;
    };
  }
}
function tableStart() {
  const ids = [...C.picked].filter(by), topic = formOf === 'pub' ? '' : ($('mt')?.value || '').trim();
  if (!ids.length) return;
  C.picked.clear();
  C.topic = '';
  if (S.visitor) dismiss(0);
  ids.forEach((id) => {
    by(id).need = null;
    W.raise(id, false);
  });
  if (S.party) FUN.party(false);
  Object.assign(C, { game: null, place: formOf, ids, msgs: [], id: '', talk: null, notes: null, told: -1, gave: false });
  if (S.link) api('gather', { place: formOf, ids: ids.filter((i) => real(by(i))) });
  formOf === 'pub' ? goPub(ids) : meetStart(ids, topic);
}
const opener = (L) => {
  const a = by(C.ids[0]);
  if (!a || C.msgs.length) return;
  const t = pick(L);
  C.msgs.push({ by: a.id, name: a.name, t, ts: Date.now() });
  speak(a, t, 2);
  tableDraw();
};
function meetStart(ids, topic) {
  S.meet = ids;
  W.meet(ids, () => {
    if (S.meet !== ids) return;
    if (!topic) opener(['We’re all here. What’s up?', 'Right, everyone’s in. Where do you want to start?']);
  }, () => S.meet === ids && topic && discuss(topic));
  panel.dataset.k = '';
  show('meet');
  tableDraw();
}
/* they talk it through among themselves, and you can step in */
async function discuss(topic) {
  const L = C.ids.map(by).filter(Boolean), ids = C.ids;
  if (L.some(real)) return api('discuss', { topic });
  C.msgs.push({ by: 'you', t: topic, ts: Date.now() });
  C.talk = { on: true, topic, turn: 0, of: claude ? L.length * 2 : L.length + Math.min(3, L.length) };
  C.notes = null;
  const lines = ['I’d start with the smallest piece and look again tomorrow.', 'Agreed. We’re only practising here, so a real agent would argue with me now.', 'That works for me. Shall we leave it there?'];
  const going = () => C.ids === ids && C.talk?.on;
  for (let i = 0; i < C.talk.of && going(); i++) {
    const a = L[i % L.length], b = L[(i + 1) % L.length];
    C.talk.turn = i + 1;
    a.typing = true;
    tableDraw();
    let t = '';
    if (claude) {
      try {
        t = (await claude(`${RULE}\nYou are in a meeting, discussing among yourselves: ${topic}\nYou are: ${facts(a)}\nThe others: ${L.filter((x) => x !== a).map(facts).join('; ')}\nSaid so far:\n${C.msgs.slice(-10).map((m) => (m.by === 'you' ? 'Person' : m.name) + ': ' + m.t).join('\n')}\nSay the next thing, to the group, in one or two sentences. Answer the last point and bring one new one.`, { cache: false })).text.trim();
      } catch (e) {
        if (e.code === 'not_granted') claude = null;
      }
    }
    if (!t) {
      await wait(1.1);
      t = i < L.length
        ? `${a.title ? a.st === 'done' ? `My job is finished: ${low(a.title)}.` : `Still going on my job: ${low(a.title)}.` : ['Nothing on my desk, so I can take something on.', 'I’m free too. Give me the part nobody wants.', 'Same here, I’ve got time this week.'][i % 3]} ${b !== a && i + 1 < L.length ? `${b.name}, what about you?` : ''}`.trim()
        : lines[i - L.length] || lines[1];
    }
    a.typing = false;
    if (!going()) break;
    C.msgs.push({ by: a.id, name: a.name, t, ts: Date.now() });
    tableDraw();
    await new Promise((ok) => {
      V.queue(a, t, ok);
      setTimeout(ok, 16000);
    });
  }
  L.forEach((a) => a.typing = false);
  if (C.ids !== ids) return;
  if (C.talk) C.talk.on = false;
  C.notes = { by: L[0].name, summary: 'This was a practice meeting. Real agents write down what they decided and who does what.', decisions: [], actions: [], open: [] };
  tableDraw();
}
/* in a discussion a line appears when it is said, so you read along with the voices */
const reveal = (a) => {
  const i = C.msgs.findIndex((m) => m.hid && m.by === a.id);
  if (i < 0) return;
  for (let k = 0; k <= i; k++) C.msgs[k].hid = 0;
  tableDraw();
};
setInterval(() => {
  if ((S.meet || S.pub) && !S.moving && V?.idle()) W?.behold();
  if (!C.ids.length || !C.msgs.length) return;
  const now = Date.now(), old = V.idle() ? C.msgs.find((m) => m.hid && now - m.hid > 2500) : null;
  if (old) {
    old.hid = 0;
    tableDraw();
  }
  if (!S.link || !C.talk?.on) return;
  let n = C.msgs.findIndex((m) => m.hid);
  if (n < 0) n = C.msgs.length;
  if (!V.idle()) n--;
  if (n > C.told) api('heard', { n: C.told = n });
}, 400);
function endMeet() {
  V.stop();
  S.meet = null;
  C.ids = [];
  C.talk = C.notes = null;
  if (S.link) api('part', { place: 'table' });
  W.unmeet();
  memo();
}
const cover = (word) => async (on) => {
  const f = $('fade');
  if (on) {
    f.textContent = word;
    f.hidden = false;
    f.offsetWidth;
    f.classList.add('on');
    await wait(.75);
  } else {
    document.body.classList.toggle('inpub', W.where === 'pub');
    await wait(.55);
    f.classList.remove('on');
    setTimeout(() => f.hidden = true, 700);
  }
};
async function goPub(ids) {
  S.moving = true;
  close();
  hint();
  $('fade').dataset.w = 'pub';
  try {
    await W.toPub(ids, cover('The Rubber Duck'));
    S.pub = ids;
    count('pub');
    press('view', W.view);
    await wait(4 + ids.length * .45);
    S.moving = false;
    joinPub(true);
    setTimeout(
      () =>
        S.pub === ids &&
        opener([
          'Cheers! Right, no laptops. What’s on your mind?',
          'Ah, this is better than my desk. So, how are you, really?',
          'Cheers. First one to mention a deadline buys the next round.',
        ]),
      3200,
    );
  } catch (e) {
    S.moving = false;
    note('The pub couldn’t be opened: ' + e.message);
    ids.forEach((i) => W.home(i));
  }
}
function joinPub(seated) {
  if (!S.pub || S.moving) return;
  S.sel = null;
  W.leave();
  if (!seated && !W.me.sit) W.sitDown();
  panel.dataset.k = '';
  show('pub');
  tableDraw();
  if (innerWidth > 820) $('msg')?.focus({ preventScroll: true });
}
async function leavePub() {
  if (!S.pub || S.moving) return;
  S.moving = true;
  V.stop();
  S.sel = null;
  panel.dataset.k = '';
  show('none');
  if (S.link) api('part', { place: 'pub' });
  C.ids = [];
  await W.toOffice(cover('Back to the office'));
  S.pub = null;
  S.moving = false;
  comeT = 6;
  hint();
  draw();
}
/* a job that builds on somebody else's says whom it waits for */
const after = (n, x) => {
  if (x.asks === 'you' && !x.done && by(x.who)) return '<small>Has a question for you</small>';
  const L = x.done || x.given && !x.waits ? [] : (x.waits || x.after || []).filter((k) => n.actions[k] && !n.actions[k].done && !n.actions[k].left).map((k) => esc(n.actions[k].name));
  return L.length ? `<small>${x.waits ? 'Waits for' : 'After'} ${[...new Set(L)].join(' and ')}</small>` : '';
};
const notesHtml = (n, id, gave) => {
  if (!n) return '';
  if (n.busy) return `<div class="card notes"><p><b>Notes</b></p><p class="soft">${esc(n.by)} is writing them up…</p></div>`;
  const li = (t, L) => L?.length ? `<b>${t}</b><ul>${L.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '', give = n.actions.filter((x) => by(x.who) && !x.given).length;
  return `<div class="card notes"><p><b>Notes</b> <span class="soft">by ${esc(n.by)}</span></p><p>${esc(n.summary)}</p>${li('Decided', n.decisions)}${
    n.actions.length
      ? `<b>Who does what</b>${n.actions.map((x, i) => `<div class="act"><span><b>${esc(x.who === 'you' ? 'You' : x.name)}</b> ${esc(x.what)}</span><span class="end">${x.done ? '<em class="ok">Done</em>' : x.left && x.given ? '<em>Left</em>' : x.given && !x.waits ? x.asks === 'you' && by(x.who) ? `<button type="button" class="ask" data-id="${x.who}">Answer</button>` : `<em>${x.asks ? 'Asking' : 'Given'}</em>` : by(x.who) ? `<button type="button" data-hand="${i}"${x.waits ? ' data-now="1"' : ''} data-meeting="${esc(id)}">${x.waits ? 'Start now' : 'Start'}</button>` : ''}${!x.done && (x.who === 'you' || x.given && !x.waits) ? `<button type="button" class="tick" data-tick="${i}" data-meeting="${esc(id)}" aria-label="Mark as done" title="Mark as done">${svg('<path d="M4.5 10.5l3.6 3.6 7.4-8"/>')}</button>` : ''}</span>${after(n, x)}</div>`).join('')}`
      : ''
  }${li('Still open', n.open)}<div class="pair">${give > 1 ? `<button type="button" class="go" data-hand="all" data-meeting="${esc(id)}">Start all ${give}</button>` : ''}<button type="button" data-notecopy="${esc(id)}">Copy notes</button></div></div>`;
};
const lines = (L) => {
  const E = [];
  L.forEach((m, i) => {
    if (m.hid || m.game && C.game?.round === m.game && L === C.msgs) return;
    if (m.card) return void E.push(['c' + i, `<p class="sys">${esc(m.t)}</p>`]);
    E.push(['c' + i, m.by && m.by !== 'you' ? `<div class="it">${whoB(m.by, m.name)}${words(m)}</div>` : `<div class="m me">${esc(m.t)}</div>`]);
  });
  return E;
};
function tableDraw() {
  const pub = S.view === 'pub';
  if (S.view !== 'meet' && !pub) return memo();
  if (panel.dataset.k !== S.view) {
    panel.dataset.k = S.view;
    panel.setAttribute('aria-label', pub ? 'At the pub' : 'Meeting');
    panel.innerHTML = `<header><div><h2>${pub ? 'The Rubber Duck' : 'Meeting'}</h2><p id="ps"></p></div>${pub ? '' : `<button class="tool wideb" data-wide="1" aria-label="Wider or narrower" title="Wider or narrower">${svg('<path d="M8 4H4v4M12 16h4v-4M4 4l5 5M16 16l-5-5"/>')}</button>`}${shut}</header><div id="msgs" aria-live="polite"></div>${
      pub ? '<div id="names"><button data-play="1" id="playb">Best answer wins</button><button data-round="1">Another round</button><button data-out="1">Back to the office</button></div>' : '<div id="names" class="turns"></div>'
    }${composer('msay', pub ? 'Say something' : 'Talk to everyone')}`;
  }
  $('ps').textContent = C.ids.map((i) => by(i)?.name).filter(Boolean).join(', ');
  const T = C.talk, E = lines(C.msgs), typ = C.ids.map(by).filter((a) => a && (a.typing || a.talk && a.inC));
  if (!E.length) E.push(['hi', `<p class="sys">${pub ? 'They’re finding their seats.' : 'They’re on their way in.'}</p>`]);
  if (!C.notes?.busy) for (const a of typ) E.push(['t' + a.id, `<p class="sys">${esc(a.name)} is ${pub ? 'about to say something' : T?.on ? 'thinking' : 'typing'}…</p>`]);
  if (C.notes) E.push(['notes', notesHtml(C.notes, C.id)]);
  if (pub && C.game) E.push(['game', FUN.card(C.game)]);
  if ($('playb')) $('playb').hidden = !!C.game || C.ids.length < 2;
  if (pub && $('msg')) $('msg').placeholder = C.game && ['next', 'end'].includes(C.game.state) ? 'Or ask your own question' : 'Say something';
  fill($('msgs'), E);
  if (!pub) {
    const h = T?.on
      ? `<span>They’re discussing it. Say something any time.</span><button data-endtalk="1">Stop there</button>`
      : (C.ids.length > 1 && !C.notes?.busy ? '<button data-discuss="1">Let them discuss</button>' : '') + (C.msgs.length > 2 && !C.notes && C.ids.some((i) => real(by(i))) ? '<button data-writeup="1">Write notes</button>' : '');
    if ($('names').dataset.h !== h) $('names').innerHTML = $('names').dataset.h = h;
    $('msg').placeholder = 'Talk to everyone';
  }
  memo();
}
/* an earlier meeting: what was said and what came of it */
function pastForm(id) {
  const m = S.meetings.find((x) => x.id === id);
  if (!m) return;
  S.sel = null;
  C.past = id;
  panel.dataset.k = 'past';
  panel.setAttribute('aria-label', 'Earlier meeting');
  panel.innerHTML = `<header><div><h2>${esc(short(m.topic, 80))}</h2><p>${dayAt(m.ts)} ${clockAt(m.ts)}, ${esc(m.names?.join(', ') || [...new Set(m.msgs.filter((x) => x.by !== 'you').map((x) => x.name))].join(', '))}</p></div>${shut}</header><div id="msgs"></div>`;
  show('past');
  fill($('msgs'), [...(m.notes ? [['notes', notesHtml(m.notes, m.id)]] : []), ...lines(m.msgs)]);
  $('msgs').scrollTop = 0;
}
/* the whiteboard: what the last meeting decided and how far everybody is, or else what is on this week */
let onBoard = '';
function whiteboard() {
  const done = (a, t, ts) => a?.jobs?.findLast((j) => j.ts >= ts - 1000 && j.title.slice(0, 40) === t.slice(0, 40))?.st === 'done',
    m = S.meetings.findLast((x) => x.notes?.actions?.length || x.notes?.decisions?.length), n = m?.notes, L = [];
  if (n && Date.now() - m.ts < 6048e5) {
    L.push(['h', m.topic || 'Last meeting']);
    for (const d of n.decisions.slice(0, 3)) L.push(['-', d]);
    if (n.actions.length) L.push(['s', 'Who does what']);
    for (const x of n.actions.slice(0, 5)) L.push([x.done || !x.id && done(by(x.who), x.what, m.ts) ? 'x' : 'o', x.what, x.who === 'you' ? 'You' : x.name]);
  } else {
    const J = S.l.flatMap((a) => (a.jobs || []).filter((j) => Date.now() - (j.end || Date.now()) < 6048e5).map((j) => ({ t: j.title, w: a.name, at: j.end || Infinity, x: j.st === 'done' }))
      .concat(a.run === 'sample' && a.title && ['work', 'ask'].includes(a.st) ? [{ t: a.title, w: a.name, at: Infinity }] : []));
    if (!J.length) L.push(['h', 'Nothing planned yet']);
    else {
      L.push(['h', 'This week']);
      const go = J.filter((j) => !j.x).slice(-4), ok = J.filter((j) => j.x).sort((p, q) => q.at - p.at).slice(0, 8 - go.length);
      for (const j of [...go, ...ok]) L.push([j.x ? 'x' : 'o', j.t, j.w]);
    }
  }
  if (S.filming && S.hide) L.splice(0, 9, ['h', 'This week'], ['x', 'Water the plant'], ['o', 'Ask a person, not a channel'], ['o', 'Ship something']);
  const key = JSON.stringify(L);
  if (key === onBoard || !W) return;
  onBoard = key;
  W.whiteDraw((g, w, h) => {
    const hand = '"Marker Felt","Bradley Hand","Segoe Print","Comic Sans MS",cursive', f = (z) => g.font = `${z}px ${hand}`,
      fit = (t, ww) => {
        if (g.measureText(t).width <= ww) return t;
        while (t && g.measureText(t + '…').width > ww) t = t.slice(0, -1);
        return t.trimEnd() + '…';
      }, line = (pts, c, k = 7) => {
        g.strokeStyle = c;
        g.lineWidth = k;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
        g.stroke();
      }, blue = '#1c3f86', ink = '#23252b', red = '#b3372b', green = '#23754a';
    g.clearRect(0, 0, w, h);
    let y = 112;
    const long = L.some(([k, t]) => k !== 'h' && t.length > 46);
    L.forEach(([k, t, who], i) => {
      if (y > h - 40) return;
      const tilt = ((i * 37) % 7 - 3) * .0016;
      g.save();
      g.translate(76, y);
      g.rotate(tilt);
      if (k === 'h') {
        f(t.length > 34 ? 60 : 88);
        g.fillStyle = blue;
        const s = fit(t, w - 170);
        g.fillText(s, 0, 0);
        line([[0, 26], [g.measureText(s).width * .5, 21], [g.measureText(s).width + 14, 27]], blue, 6);
        y += long ? 100 : 122;
      } else if (k === 's') {
        f(56);
        g.fillStyle = red;
        g.fillText(t, 0, 6);
        y += 78;
      } else {
        const box = k !== '-';
        if (box) line([[2, -38], [42, -40], [44, 2], [1, 3], [3, -40]], ink, 5);
        else line([[8, -17], [34, -18]], red, 8);
        if (k === 'x') line([[9, -20], [21, -4], [56, -56]], green, 9);
        f(long ? 45 : 54);
        const ww = who ? g.measureText(who).width + 34 : 0;
        g.fillStyle = k === 'x' ? '#5b6069' : ink;
        const rows = [''], room = w - 250 - ww;
        for (const q of t.split(' ')) {
          const r = rows.at(-1), n = r ? r + ' ' + q : q;
          if (g.measureText(n).width <= room || rows.length > 1 || !r) rows[rows.length - 1] = n;
          else rows.push(q);
        }
        rows.forEach((r, n) => g.fillText(fit(r, room), 74, n * 50));
        if (who) {
          g.fillStyle = blue;
          g.fillText(who, w - 152 - ww + 34, 0);
        }
        y += long ? (rows.length > 1 ? 122 : 76) : 88;
      }
      g.restore();
    });
  });
}
/* the screen in the meeting room: what they talk about, then the notes */
function memo() {
  W?.memoDraw((g, w, h) => {
    const f = (z, k = 500) => g.font = `${k} ${z}px "Schibsted Grotesk", sans-serif`, wrap = (t, ww) => {
      const L = [];
      let l = '';
      for (const q of String(t).split(' ')) {
        if (l && g.measureText(l + q).width > ww) {
          L.push(l);
          l = '';
        }
        l += q + ' ';
      }
      L.push(l);
      return L;
    };
    g.textBaseline = 'alphabetic';
    if (S.filming && S.hide) {
      g.fillStyle = '#191715';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f0e8';
      f(76, 700);
      return g.fillText('Open Plan', 60, h / 2 + 24);
    }
    const N = S.meet && C.notes && !C.notes.busy ? C.notes : null;
    g.fillStyle = N ? '#fbfaf7' : '#191715';
    g.fillRect(0, 0, w, h);
    const ink = N ? '#26221e' : '#f4f0e8', soft = N ? '#7d766a' : '#aea79b';
    g.fillStyle = ink;
    if (!S.meet) {
      f(52, 700);
      g.fillText('Meeting room', 52, 92);
      f(27);
      g.fillStyle = soft;
      g.fillText('Free', 52, 136);
      return;
    }
    f(C.talk?.topic ? 34 : 46, 700);
    const T = C.talk?.topic ? wrap(C.talk.topic, w - 104).slice(0, 2) : ['Meeting'];
    T.forEach((q, i) => g.fillText(i && T.length > 1 && C.talk.topic.length > 110 ? q.trimEnd() + '…' : q, 52, 74 + i * 42));
    let top = 74 + (T.length - 1) * 42 + 44;
    if (N) {
      let y = top + 6;
      const put = (t, z, k, c, x = 52) => {
        f(z, k);
        for (const q of wrap(t, w - x - 52)) {
          if (y > h - 24) return;
          g.fillStyle = c;
          g.fillText(q, x, y);
          y += z * 1.36;
        }
      };
      put(N.summary, 25, 500, ink);
      y += 14;
      for (const x of N.actions.slice(0, 6)) {
        const c = x.who === 'you' ? '#c2622a' : '#2f6da3', nm = x.who === 'you' ? 'You' : x.name;
        if (y > h - 24) break;
        f(23, 700);
        g.fillStyle = c;
        g.fillText(nm, 52, y);
        put(x.what, 23, 500, ink, 190);
        y += 6;
      }
      for (const x of N.decisions.slice(0, N.actions.length > 3 ? 0 : 4)) put('• ' + x, 23, 500, ink);
      return;
    }
    f(25);
    g.fillStyle = soft;
    g.fillText(short(S.meet.map((i) => by(i)?.name).filter(Boolean).join(', '), 60), 52, top);
    let y = h - 44;
    for (const m of C.msgs.filter((m) => !m.hid && !(C.talk?.topic && m.by === 'you' && m.t === C.talk.topic)).slice(-5).reverse()) {
      f(28);
      const L = wrap(spoken(m.t).slice(0, 260), w - 110), hh = L.length * 36 + 34;
      if (y - hh < top + 16) break;
      y -= hh;
      f(22, 700);
      g.fillStyle = m.by === 'you' ? '#ff9d5c' : by(m.by) ? kind(by(m.by))[1] : soft;
      g.fillText(m.by === 'you' ? 'You' : m.name, 52, y + 20);
      f(28);
      g.fillStyle = ink;
      L.forEach((t, i) => g.fillText(t, 52, y + 54 + i * 36));
      y -= 14;
    }
  });
}
const PUBRULE =
  'You are off work, in a pub with the person and the others. Be relaxed, warm and a bit funny, one or two short sentences, no work talk unless they start it. You are an AI and everybody knows it: never invent a childhood or a weekend.';
async function tableSay(t, spoken) {
  if (S.pub && C.game && ['next', 'end'].includes(C.game.state)) return FUN.play(t);
  V.stop();
  const L = C.ids.map(by).filter(Boolean),
    low1 = t.toLowerCase(),
    pub = !!S.pub,
    named = L.filter((a) => new RegExp('\\b' + a.name.split(' ')[0] + '\\b', 'i').test(t)),
    who = named.length ? named : L,
    sam = who.filter((a) => !real(a));
  if (pub) W.sip();
  if (L.some(real)) {
    if (who.some(real) || !sam.length) api('table', { text: t, spoken });
    else C.msgs.push({ by: 'you', t });
  } else C.msgs.push({ by: 'you', t });
  tableDraw();
  if (!sam.length) return;
  let out = null;
  const ids = C.ids;
  sam.forEach((a) => a.typing = true);
  tableDraw();
  if (claude) {
    try {
      const v = await claude.json(
        `${pub ? RULE + ' ' + PUBRULE : RULE}\nPeople at the table:\n${
          sam.map((a) => a.id + ': ' + (pub ? 'Name ' + a.name : facts(a))).join('\n')
        }\nConversation:\n${
          C.msgs.slice(-12).map((m) => (m.by === 'you' ? 'Person' : m.name) + ': ' + m.t).join('\n')
        }\nReturn only JSON [{"id":"...","t":"reply"}], only for people who have something to add, at most three${
          pub ? ', picking up on each other' : ''
        }.`,
        { cache: false },
      );
      if (Array.isArray(v)) out = v.map((x) => [by(x.id), String(x.t)]).filter((x) => x[0]);
    } catch (e) {
      if (e.code === 'not_granted') claude = null;
    }
  }
  if (!out) {
    await wait(.8);
    const P = [
      'I’m only a practice agent, but I do like the fire.',
      'I’d have an opinion if I were real. Still, good choice of table.',
      'The duck over there has been staring at me since we came in.',
      'I can’t drink this, but I respect it.',
      'Somebody should have a go at the darts.',
    ].sort(() => Math.random() - .5);
    out = sam.slice(0, pub ? 2 : 3).map((
      a,
      i,
    ) => [
      a,
      pub
        ? P[i]
        : a.st === 'ask'
        ? `I’m waiting for you on one thing. ${a.ask.q}`
        : a.st === 'work'
        ? `I’m on ${low(a.title)}, step ${Math.min(a.at + 1, a.steps.length)} of ${a.steps.length}.`
        : a.st === 'done'
        ? `I’m done with my job: ${low(a.title)}. ${a.short || ''}`.trim()
        : 'I’m free, so I can take something.',
    ]);
  }
  sam.forEach((a) => a.typing = false);
  for (const [a, r] of out) {
    if (C.ids !== ids) break;
    C.msgs.push({ by: a.id, name: a.name, t: r });
    tableDraw();
    V.queue(a, r);
    if (pub) W.sip();
    await wait(Math.min(5, .8 + r.length * .03));
  }
}

// ---- you, and what is connected
function youForm() {
  S.sel = null;
  W.leave();
  panel.dataset.k = 'you';
  panel.setAttribute('aria-label', 'You');
  panel.innerHTML =
    `<header><div><h2>You</h2><p>How you look from behind and from above</p></div>${shut}</header><div class="form"><div class="who" style="grid-template-columns:repeat(4,1fr);gap:12px">${
      PEOPLE.map((b) => `<button data-me="${b}" aria-label="${b.replace(/_/g, ' ')}" aria-pressed="${W.me.body === b}" ${face(b)}></button>`).join('')
    }</div><div class="lab">Celebrations<small>When somebody finishes a job, the people nearby look round and clap.</small></div><button data-cheers="1">${localStorage.cheers === '0' ? 'Turn celebrations on' : 'Turn celebrations off'}</button></div>`;
  show('you');
}
// ---- what happened while you were out: every job that ended, and whoever is waiting for you
let lastHere = +localStorage.seenAt || 0;
function here() {
  const now = Date.now(), was = lastHere;
  if (!S.link || !document.getElementById('load')?.classList.contains('gone')) return;
  if (now - was < 5000) return;
  localStorage.seenAt = lastHere = now;
  if (was && now - was > 12e5 && S.view === 'none' && !S.meet && !S.pub && !S.moving) awayForm(was);
}
for (const k of ['pointermove', 'pointerdown', 'keydown']) addEventListener(k, here, { passive: true });
function awayForm(since) {
  const L = S.l.filter(real).map((a) => ({ a, J: (a.jobs || []).filter((j) => j.end > since && j.st !== 'work') })).filter(({ a, J }) => J.length || a.ask || a.st === 'work'),
    ask = L.filter((x) => x.a.ask), bad = L.filter((x) => !x.a.ask && x.J.some((j) => j.st !== 'done')), good = L.filter((x) => !ask.includes(x) && !bad.includes(x) && x.J.length), on = L.filter((x) => !x.a.ask && x.a.st === 'work' && !x.J.length),
    n = L.reduce((s, x) => s + x.J.filter((j) => j.st === 'done').length, 0);
  if (!ask.length && !bad.length && !good.length) return;
  const part = (t, X, say) =>
    X.length
      ? `<div class="part">${t}</div>${X.map((x) => `<button class="row" data-id="${x.a.id}"><span class="pic" ${face(x.a.body)}><i class="${x.a.st}"></i></span><span><b>${esc(x.a.name)}${chip(x.a)}</b>${say(x)}</span></button>`).join('')}`
      : '',
    ended = (x) => x.J.slice(-3).reverse().map((j) => `<span>${esc(j.title)}</span>${j.short ? `<small>${esc(short(j.short, 160))}</small>` : ''}`).join('') + (x.J.length > 3 ? `<small>and ${x.J.length - 3} more</small>` : '');
  S.sel = null;
  panel.dataset.k = 'away';
  panel.setAttribute('aria-label', 'While you were away');
  panel.innerHTML = `<header><div><h2>While you were away</h2><p>${dur(Date.now() - since)}, ${n === 1 ? 'one job finished' : `${n || 'no'} jobs finished`}</p></div>${shut}</header><div class="away">${
    part('Waiting for you', ask, (x) => `<span>${esc(x.a.ask.q)}</span>`)
  }${part('Didn’t finish', bad, ended)}${part('Finished', good, ended)}${part('Still working', on, (x) => `<span>${esc(x.a.title || '')}</span>`)}</div>`;
  show('away');
}
const HOW = {
  claude: ['curl -fsSL https://claude.ai/install.sh | bash', 'claude', 'Then sign in when it asks.'],
  codex: ['curl -fsSL https://chatgpt.com/codex/install.sh | sh', 'codex login', 'The ChatGPT app for Mac already includes it.'],
  grok: ['curl -fsSL https://x.ai/cli/unified/install.sh | bash', 'grok login', ''],
};
/* what they used, in new tokens, and where you want them to stop */
const tokens = (n) => n >= 999500 ? `${+(n / 1e6).toFixed(1)} million` : n >= 1000 ? `${Math.round(n / 1000)},000` : String(Math.round(n)),
  usd = (v) => v >= .005 ? `, about $${v.toFixed(2)} at API prices` : '';
const dayNow = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const usedBy = (u) => u?.day === dayNow() ? u : null;
const backAt = (t) => new Date(t).toLocaleString([], t - Date.now() < 72e6 ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'long', hour: '2-digit', minute: '2-digit' });
const useLine = (k) => {
  const u = usedBy(S.use?.use)?.by[k], Q = (S.use?.quota[k] || []).filter((q) => !q.resets || q.resets > Date.now());
  return `<small>${u?.n ? `Today: ${tokens(u.n)} new tokens${usd(u.usd)}.` : u?.usd >= .005 ? `Today${usd(u.usd)}.` : MORE.has(k) ? 'Nothing counted here today.' : 'Nothing used here today.'}${Q.map((q) => ` Of your plan for ${esc(q.t)}, ${Math.round(q.pct)}% is used${q.resets ? `; it starts again ${backAt(q.resets)}` : ''}.`).join('')}</small>`;
};
const LIMITS = {
  agent: ['One agent, a day', [5e4, 1e5, 25e4, 5e5, 1e6, 2e6, 5e6]],
  day: ['Everybody together, a day', [25e4, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7]],
  plan: ['Share of a plan', [50, 70, 80, 90]],
};
const limitsHtml = () => `<div class="lab">Limits<small>Whoever reaches one stops where they are. Nothing is lost, and you can allow more.</small>${
  Object.entries(LIMITS).map(([k, [t, L]]) => {
    const now = S.use?.caps[k] || 0;
    return `<label>${t}<select data-limit="${k}"><option value="0">No limit</option>${[...new Set([...L, ...(now ? [now] : [])])].sort((a, b) => a - b).map((v) => `<option value="${v}" ${v === now ? 'selected' : ''}>${k === 'plan' ? `Stop at ${v}%` : `${tokens(v)} new tokens`}</option>`).join('')}</select></label>`;
  }).join('')
}<small>New tokens are what they read for the first time and what they write. A small job takes about 10,000 to 40,000. Grok says what it used only after each answer, and not how much of the plan is left. Some of the other agents don’t say at all, and then a limit can’t stop them.</small></div>`;
const footer = () => {
  const n = S.link && Object.values(S.link.runs).filter((v) => v === 'ready').length;
  $('dot').className = S.link?.lost ? 'off' : n ? 'on' : '';
  $('cont').textContent = S.link?.lost ? 'Stopped' : S.link ? 'Connect' : HOST ? 'About' : 'Sample';
};
/* everything else that speaks the shared protocol: what is here, what could be, and your own */
const moreHtml = (r) => {
  const L = [...MORE.values()], here = L.filter((m) => m.own || ['ready', 'signin'].includes(r[m.id])), not = L.filter((m) => m.get && r[m.id] === 'missing');
  return `${here.map((m) =>
    `<div class="lab"><span>${esc(m.name)}${chip({ run: m.id }).replace(/>[^<]*</, `>${{ ready: 'Ready', signin: 'Not signed in', missing: 'Not found' }[r[m.id]] || 'Looking…'}<`)}</span>${r[m.id] === 'ready' ? useLine(m.id) : r[m.id] === 'signin' && !m.own ? `<code>${esc(m.login)}</code>` : m.own ? '<small>Sign in with the program itself, in a terminal.</small>' : ''}${m.own ? `<button type="button" data-dropkind="${esc(m.id)}">Remove</button>` : ''}</div>`
  ).join('')}<details class="more" id="morek" ${S.moreOpen ? 'open' : ''}><summary>More agents</summary>${not.map((m) => `<div class="lab">${esc(m.name)}<code>${esc(m.get)}</code><code>${esc(m.login)}</code></div>`).join('')}<div class="lab">Your own<small>Any program that speaks the Agent Client Protocol, with the command that starts it. It runs on this computer with your rights, so only add one you trust.</small><label>Name<input id="kn" maxlength="24" autocomplete="off" placeholder="My agent"></label><label>Command<input id="kc" maxlength="400" autocomplete="off" spellcheck="false" placeholder="my-agent acp"></label><small id="ke" class="bad" role="alert" hidden></small><button type="button" class="go" data-savekind="1">Try it and add it</button></div></details>`;
};
function ownForm() {
  S.sel = null;
  W.leave();
  panel.dataset.k = 'own';
  panel.setAttribute('aria-label', CALL);
  panel.innerHTML = hostForm(shut);
  panel.querySelector('#early')?.addEventListener('submit', () => {
    count('email');
    panel.querySelector('#earlyok').hidden = false;
    if (!HOST.download) return;
    unlock();
    /* a moment later: a form that is taken away while it is being sent is not sent */
    setTimeout(() => panel.dataset.k === 'own' && (ownForm(), panel.querySelector('#got')?.focus()), 400);
  });
  count('own');
  show('own');
}
if (HOST) {
  badge();
  document.body.classList.add('hosted');
  const b = document.createElement('button');
  Object.assign(b, { id: 'own', type: 'button', className: 'go', textContent: CALL });
  b.dataset.own = 'top';
  $('tools').append(b);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-own]')) ownForm();
    if (e.target.closest('[data-again]')) again(), ownForm();
    const copied = e.target.closest('#got [data-copy]');
    if (copied) clip(copied.dataset.copy);
    const c = e.target.closest('[data-count]');
    if (c) count(c.dataset.count);
  });
}
function connectForm(keep) {
  if (HOST) return ownForm();
  const top = keep && panel.querySelector('.form')?.scrollTop || 0;
  S.sel = null;
  if (!keep) W.leave();
  panel.dataset.k = 'con';
  panel.setAttribute('aria-label', 'Connect');
  const r = S.link?.runs || {};
  panel.innerHTML = `<header><div><h2>Connect</h2><p>${
    S.link ? 'The office is running on your computer' : 'This page is a sample'
  }</p></div>${shut}</header><div class="form">${
    S.link
      ? ''
      : '<div class="lab">Bring in real agents<small>Everyone here is a sample. Run the office on your own computer and they become your own agents, on the sign-ins you already have:</small><code>open-plan</code></div>'
  }${
    ['claude', 'codex', 'grok'].map((k) =>
      `<div class="lab"><span>${KIND[k][0]}${
        chip({ run: k }).replace(/>[^<]*</, `>${{ ready: 'Ready', signin: 'Not signed in', missing: 'Not installed' }[r[k]] || 'On your computer'}<`)
      }</span>${
        r[k] === 'ready'
          ? useLine(k)
          : `${r[k] === 'signin' ? '' : `<code>${HOW[k][0]}</code>`}<code>${HOW[k][1]}</code>${HOW[k][2] ? `<small>${HOW[k][2]}</small>` : ''}`
      }</div>`
    ).join('')
  }${S.link ? moreHtml(r) + limitsHtml() : ''}<div class="lab">Colleagues<small>Let people on your network into the room, each with their own agents. Off unless you turn it on.</small><button type="button" data-col="1">Share the office</button></div><div class="lab">Grok bots<small>Bots from your Grok app can have a desk here too. Choose “Grok bot” for a new agent: you send your bot one message, and it answers in the room. New bots are still made in the Grok app.</small></div><small>The office never sees your passwords. Agents run as programs on this computer, under your own accounts and their limits.</small>${
    S.link ? '<button id="again">Check again</button>' : ''
  }<div class="lab">Made with<small>People from Microsoft Rocketbox. Furniture and materials from Poly Haven. The view from Boris Bikes, with map data © OpenStreetMap contributors. <a href="CREDITS.txt" target="_blank" rel="noopener">Everyone to thank</a></small></div></div>`;
  $('morek')?.addEventListener('toggle', (e) => S.moreOpen = e.target.open);
  show('con');
  if (top) panel.querySelector('.form').scrollTop = top;
}
const vs = { has: {} };
/* a silent office says why: on the button, and once in words when somebody speaks */
const unheard = () => S.voice && (V.engine === 'kokoro' ? !V.ready : ['eleven', 'grok'].includes(V.engine) && !vs.has[V.engine]);
let toldQuiet = false;
function voiceTag() {
  $('voice').textContent = !S.voice ? 'Voices off' : !unheard() ? 'Voices' : V.begun ? 'Voices are loading' : 'Set up voices';
}
function whyQuiet() {
  if (toldQuiet || !unheard() || V.begun) return;
  toldQuiet = true;
  note('You can’t hear them yet. Press “Set up voices” at the top.');
}
async function voiceSet(v) {
  const was = V.engine;
  Object.assign(vs, v);
  if (v.engine) V.engine = v.engine === 'off' ? 'mac' : v.engine;
  if (V.engine === 'kokoro' && !V.ready) { if (S.link ? vs.kokoro?.[V.gpu ? 'gpu' : 'cpu'] : localStorage.kokoro) V.start(); }
  if (V.engine === 'eleven' || V.engine === 'grok') {
    V.list = [];
    if (vs.has[V.engine]) {
      V.list = await S.link.call('voices').then((j) => j.list, (e) => {
        vs.err = e.message;
        return [];
      });
    }
  }
  voiceTag();
  if (S.view === 'voi') voiceForm();
  return was;
}
const noVoice = (k) => !S.link && (k === 'eleven' || k === 'grok' || (k === 'kokoro' && window.top !== window));
function voiceForm() {
  S.sel = null;
  W.leave();
  panel.dataset.k = 'voi';
  panel.setAttribute('aria-label', 'Voices');
  const e = V.engine;
  panel.innerHTML = `<header><div><h2>Voices</h2><p>${
    S.voice ? `Speaking with ${ENGINES[e][0]}` : 'Off'
  }</p></div>${shut}</header><div class="form"><button data-von="1">${S.voice ? 'Turn voices off' : 'Turn voices on'}</button><div class="runs">${
    Object.entries(ENGINES).map(([k, [t, d]]) =>
      `<button data-eng="${k}" aria-pressed="${e === k}" ${noVoice(k) ? 'disabled' : ''}>${t}<small>${
        noVoice(k) ? 'Needs the office running on your computer' : d
      }</small></button>`
    ).join('')
  }</div>${
    e === 'eleven' || e === 'grok'
      ? (vs.has[e]
        ? `<div class="lab">${
          vs.err
            ? `<small class="bad">${esc(vs.err)}</small>`
            : '<small>Your key is in place. Each person has a voice of their own; change it under ⋯ in their conversation.</small>'
        }<button data-delkey="${e}">Use another key</button></div>`
        : `<label>${
          e === 'eleven' ? 'ElevenLabs' : 'xAI'
        } API key<input id="vk" type="password" autocomplete="off"><small>Kept in a file only you can read, on this computer. It is sent only to ${
          e === 'eleven' ? 'ElevenLabs' : 'xAI'
        }, with the words people say.</small></label><button class="go" data-savekey="${e}">Save key</button>`)
      : ''
  }${
    e === 'kokoro' && !V.ready
      ? (V.begun || vs.kokoro?.load != null
        ? ((l) =>
          `<div class="lab"><small>${
            S.link && V.begun ? 'Warming up. This takes a few seconds.' : `Downloading… ${Math.round(l * 100)}%`
          }</small><div id="vb"><i style="width:${l * 100}%"></i></div></div>`)(V.begun ? V.load || 0 : vs.kokoro.load)
        : `${
          V.fail || vs.kokoro?.error ? `<small class="bad">It didn’t start: ${esc(short(V.fail || vs.kokoro.error, 160))}</small>` : ''
        }<button class="go" data-kok="1">Download and use (${V.gpu ? '340' : '100'} MB, from huggingface.co)</button>`)
      : ''
  }<button data-hear="1">Hear a sample</button>${mic ? `<label>You speak<select id="tongue">${[...(TONGUES.some((x) => x[0] === tongue()) ? [] : [[tongue(), tongue()]]), ...TONGUES].map(([k, n]) => `<option value="${esc(k)}" ${k === tongue() ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><small>For the microphone. Your browser turns speech into text and may send it to its maker to do so.</small></label>` : ''}<button data-sound="1">${A?.on ? 'Turn office sounds off' : 'Turn office sounds on'}</button><small>Keys, footsteps, the coffee machine, the fire in the pub.</small></div>`;
  show('voi');
}

// ---- what comes in from the office program
const join = (a) => ({ msgs: [], ...a, body: PEOPLE.includes(a.body) ? a.body : PEOPLE[(+a.id.replace(/\D/g, '') || 0) % PEOPLE.length], unread: 0, said: 0, steps: a.steps || [], at: a.at || 0 });
/* who is heard while they write: the one you are talking to, or somebody close by who is answering you */
const near = (a) => S.sel === a.id ? S.engaged || W.dist(a.id) < 4 : S.view === 'none' && !S.meet && !S.pub && W.dist(a.id) < 4.5;
function onEvent(e) {
  const a = e.id && by(e.id);
  switch (e.k) {
    case 'lost':
      footer();
      return note('The office program has stopped. Start it again and open the new link it gives you.');
    case 'back': {
      /* who you were with and what you were typing survive the page opening again */
      const t = $('msg')?.value || '';
      if (S.view === 'talk' && S.sel) sessionStorage.back = JSON.stringify({ id: S.sel, t });
      return;
    }
    case 'runs':
      footer();
      if (S.view === 'con') $('kn')?.value || $('kc')?.value ? 0 : connectForm(true);
      else if (S.view === 'hire') {
        readForm();
        hireForm(true);
      }
      break;
    case 'shared':
      X?.take(e.v);
      draw();
      break;
    case 'voice':
      voiceSet(e.v);
      break;
    case 'kokoro':
      vs.kokoro = e.v;
      if (e.v[V.gpu ? 'gpu' : 'cpu'] && V.engine === 'kokoro') V.start();
      if (S.view === 'voi') voiceForm();
      break;
    case 'circle':
      if (e.place !== C.place || !C.ids.length) break;
      {
        const b = by(e.m.by), m = { ...e.m };
        if (C.talk?.on && b && !b.fed) m.hid = Date.now();
        if (b) b.fed = false;
        C.msgs.push(m);
      }
      if (S.pub) W.sip();
      tableDraw();
      break;
    case 'game':
      if (C.place !== 'pub' || !C.ids.length) break;
      C.game = e.game;
      if (e.game?.best) FUN.scored(e.game);
      tableDraw();
      break;
    case 'talk':
      if (C.place !== 'table' || !S.meet) break;
      C.id = e.id;
      C.talk = e.talk;
      C.notes = e.notes;
      tableDraw();
      break;
    case 'meeting': {
      const i = S.meetings.findIndex((m) => m.id === e.m.id);
      i < 0 ? S.meetings.push(e.m) : S.meetings[i] = e.m;
      if (S.view === 'past' && C.past === e.m.id) pastForm(e.m.id);
      if (S.view === 'mf' && formOf === 'table' && !typing()) tableForm();
      break;
    }
    case 'item': {
      const L = LOG.get(e.job) || jobLog(e.job), i = L.findIndex((v) => v.id === e.it.id);
      if (i < 0) L.push({ ...e.it, fresh: true });
      else L[i] = { ...e.it, fresh: L[i].fresh };
      LOG.set(e.job, L);
      draw();
      break;
    }
    case 'kinds':
      kinds(e.list);
      break;
    case 'offers':
      S.models[e.run] = e.list;
      if (S.view === 'talk' && S.more && by(S.sel)?.run === e.run && !panel.contains(document.activeElement)) about(by(S.sel));
      break;
    case 'use':
      S.use = e.v;
      if (S.view === 'con' && !panel.contains(document.activeElement)) connectForm(true);
      break;
    case 'full-up':
      note(e.t);
      break;
    case 'signin':
      note(`${KIND[e.run][0]} needs you to sign in again. See Connect.`);
      break;
    case 'new': {
      if (by(e.a.id)) break;
      const f = S.fresh || { n: 2, job: false, i: 0 }, b = join(e.a);
      S.l.push(b);
      draw();
      enter(b, f.job ? 'job' : '', f.i++, f.n);
      break;
    }
    case 'gone':
      if (a) gone(a);
      break;
    case 'agent': {
      const b = by(e.a.id);
      if (!b) break;
      const was = b.st, had = b.ask?.id, regs = (b.reg || []).length;
      Object.assign(b, e.a, { body: b.body });
      if (S.more && S.sel === b.id && G.on !== b.id && (b.reg || []).length !== regs) about(b);
      if (b.st !== was) {
        W.busy(b.id, b.st === 'work');
        W.mood(b.id, b.st === 'done' ? 1 : b.st === 'ask' ? -1 : 0);
        if (was === 'work' && b.st === 'done') FUN?.cheer(b);
      }
      if (b.ask && b.ask.id !== had) V.busy(b) ? setTimeout(() => b.ask && raiseIt(b, 'ask'), 1200) : raiseIt(b, 'ask');
      else if (!b.ask) {
        if (b.need === 'ask') b.need = null;
        W.raise(b.id, false);
        if (had && S.visitor?.id === b.id && S.sel !== b.id) dismiss(.4);
      }
      draw();
      break;
    }
    case 'msg':
      if (a && !a.msgs.some((m) => m.id === e.m.id)) {
        a.msgs.push(e.m);
        /* one job counts once, however often they say how it is going */
        if (e.m.f === 'it' && S.sel !== a.id && !e.m.room && (!a.unread || !e.m.job || e.m.job !== a.unjob)) {
          a.unread++;
          a.unjob = e.m.job;
        }
        if (e.m.at === 'room') a.inRoom = true;
        else if (e.m.at) a.inC = true;
        draw();
        tableDraw();
      }
      break;
    case 'text': {
      const m = a?.msgs.findLast((m) => m.id === e.m);
      if (!m) break;
      m.t += e.d;
      a.wordAt = performance.now();
      if (m.at && m.at === C.place && inC(a.id)) {
        if (a.heard === m.id || V.idle()) {
          a.heard = m.id;
          a.fed = true;
          V.feed(a, m.id, e.d);
        }
      } else if (a.from === 'you' && !m.room && near(a)) {
        a.heard = m.id;
        /* a whole report at once, as /context gives, is for reading */
        if (e.d.length > 300 && (/^\s*(#|\|)/.test(e.d) || e.d.split('\n').length > 6)) V.say(a, fresh(['Here you go.', 'There you are.', 'It’s all on the page.']), 2);
        else V.feed(a, m.id, e.d);
      }
      draw();
      break;
    }
    case 'fix': {
      const m = a?.msgs.find((m) => m.id === e.m);
      if (m) {
        m.t = e.t;
        draw();
      }
      break;
    }
    case 'full': {
      const m = a?.msgs.findLast((m) => m.id === e.m);
      if (m) {
        delete m.live;
        V.flush(m.id);
        draw();
      }
      break;
    }
    case 'end': {
      if (!a) break;
      const m = a.msgs.findLast((m) => m.f === 'it'), t = m ? m.t : '';
      for (const x of a.msgs) if (x.live) delete x.live;
      if (m) V.flush(m.id);
      a.short = short(spoken(t), 220);
      if (e.at === 'table' || e.at === 'pub') {
        a.inC = false;
        if (inC(a.id) && m && a.heard !== m.id && !NONE.test(t)) V.queue(a, t);
        tableDraw();
      } else if (e.from === 'you' && !e.room && m && a.heard !== m.id && e.st !== 'err') {
        if (S.sel === a.id && S.engaged) V.queue(a, t);
        else a.need = 'done';
      }
      if (e.room) a.inRoom = false;
      draw();
      break;
    }
    case 'pass': {
      const f = by(e.from), b = by(e.to);
      if (!f || !b) break;
      const idle = () => S.sel !== f.id && S.visitor?.id !== f.id && !S.meet?.includes(f.id) && !S.pub?.includes(f.id);
      if (e.back) {
        V.queue(f, e.t, () => {
          if (b.away) {
            b.away = false;
            W.part(b.id);
          }
        });
        break;
      }
      if (!idle() || W.dist(f.id) > 30) {
        V.queue(f, `${b.name}, ${e.t}`);
        break;
      }
      f.away = true;
      clearTimeout(f.awayT);
      f.awayT = setTimeout(() => {
        if (f.away) {
          f.away = false;
          if (idle()) W.part(f.id);
        }
      }, 60000);
      W.goto(f.id, b.id, () => V.queue(f, e.t));
      break;
    }
    case 'chat':
      S.chat.push(e.m);
      if (e.m.by !== 'you') {
        const b = by(e.m.by);
        if (b) V.queue(b, e.m.t);
      }
      draw();
      break;
  }
}

// ---- buttons and keys
document.addEventListener('click', (e) => {
  const t = e.target.closest('button,[data-id],.tag[data-talk]');
  if (!t) return;
  const d = t.dataset;
  if (PLAY?.click(d)) return;
  const f = FUN.click(d);
  if (f === 'you') youForm();
  if (f) return;
  if (X.is(d)) X.click(d);
  else if (d.room) roomForm();
  else if (d.id) {
    engage(by(d.id));
    if (d.hit) toMsg('m' + d.hit);
  }
  else if (d.more) {
    S.more = !S.more;
    talk();
  } else if (d.next) {
    nextUp = true;
    $('msg').form.requestSubmit();
    nextUp = false;
  } else if (d.halt) {
    V.stop();
    halt(by(S.sel));
  } else if (d.allstop) {
    V.stop();
    S.l.filter((a) => !real(a)).forEach(halt);
    if (S.link) api('haltAll');
  } else if (d.wide) {
    S.wide = !S.wide;
    localStorage.wide = S.wide ? '1' : '';
    show(S.view);
  } else if (d.latest) $('msgs').scrollTo({ top: 1e7, behavior: 'smooth' });
  else if (d.peek) W.peek(W.me.peek === d.peek ? null : d.peek);
  else if (d.step || d.group) {
    const k = d.step || d.group;
    S.open.has(k) ? S.open.delete(k) : S.open.add(k);
    draw();
  } else if (d.file) openFile(by(S.sel), d.file, d.job, d.changes);
  else if (d.unfile) $('file').remove();
  else if (d.reveal) api('file', { id: S.sel, path: d.reveal, show: true });
  else if (d.copyfile) clip($('file').text);
  else if (d.clip) clip(t.closest('.code').querySelector('pre').textContent);
  else if (d.sugg) choose(+d.sugg);
  else if (d.reuse) {
    const m = by(S.sel)?.msgs.find((m) => m.id === d.reuse), i = $('msg');
    if (!m || !i) return;
    /* what you were already writing stays, below it */
    i.value = m.t + (i.value.trim() ? '\n\n' + i.value : '');
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.focus();
    i.setSelectionRange(m.t.length, m.t.length);
  } else if (d.copym) clip(by(S.sel)?.msgs.find((m) => m.id === d.copym)?.t.replace(/^---\s*$/m, '').trim() || '');
  else if (d.allow) api('allowMore', { id: S.sel });
  else if (d.carry) api('carryOn', { id: S.sel, job: d.carry });
  else if (d.regon) {
    Object.assign(G, { on: S.sel, text: '' });
    about(by(S.sel));
    $('gt').scrollIntoView({ block: 'nearest' });
    $('gt').focus();
  } else if (d.regoff) {
    G.on = '';
    about(by(S.sel));
  } else if (d.regadd) {
    const a = by(S.sel), at = $('gat')?.value;
    G.text = $('gt').value.trim();
    if (!G.text) return $('gt').focus();
    api('regular', { id: a.id, text: G.text, every: G.every, ...(at && { at }) }).then((r) => {
      if (!r) return;
      G.on = '';
      note(`${a.name} will do that ${regWhen({ every: G.every, at }).toLowerCase()}.`);
      if (S.more && S.sel === a.id) about(a);
    });
  } else if (d.unreg) api('irregular', { id: S.sel, reg: d.unreg });
  else if (d.unq) api('unqueue', { id: S.sel, q: d.unq });
  else if (d.hurry) api('hurry', { id: S.sel, q: d.hurry });
  else if (d.kill) api('stopTask', { id: S.sel, task: d.kill });
  else if (d.fresh) {
    api('fresh', { id: S.sel }).then((r) => r && note('Starting fresh. What was said before is no longer remembered.'));
    S.more = false;
    draw();
  } else if (d.goto) {
    S.more = false;
    draw();
    toMsg('j' + d.goto);
  } else if (d.clipIn) $('pickfile').click();
  else if (d.unclip) {
    S.files.splice(+d.unclip, 1);
    clips();
  } else if (d.topic) {
    $('mt').value = TOPICS[+d.topic][1];
    tableForm();
  } else if (d.past) pastForm(d.past);
  else if (d.endtalk) {
    if (C.ids.some((i) => real(by(i)))) api('endTalk');
    else C.talk.on = false;
  } else if (d.discuss) {
    const t = $('msg').value.trim();
    $('msg').value = '';
    discuss(t || C.msgs.findLast((m) => m.by === 'you')?.t || TOPICS[0][1]);
  } else if (d.writeup) api('writeUp');
  else if (d.hand) {
    const m = d.meeting, L = (m === C.id && C.notes || S.meetings.find((x) => x.id === m)?.notes)?.actions || [];
    api('handOut', { id: m, picks: d.hand === 'all' ? L.map((x, i) => i).filter((i) => by(L[i].who) && !L[i].given) : [+d.hand], now: !!d.now }).then((r) => r && note(S.meet ? 'Given. They start once the meeting is over.' : d.hand === 'all' && L.some((x) => x.after?.length) ? 'Given. Whoever has to wait starts by themselves.' : 'Given. They’re on it.'));
  } else if (d.look) openCopy(by(d.look));
  else if (d.bring) {
    t.disabled = true;
    $('file')?.remove();
    api('bringIn', { id: d.bring, all: d.all1 }).finally(() => t.disabled = false);
  } else if (d.sort) {
    t.disabled = true;
    api('sortOut', { id: d.sort }).finally(() => t.disabled = false);
  } else if (d.tick) api('tick', { id: d.meeting, i: +d.tick });
  else if (d.notecopy) {
    const m = S.meetings.find((x) => x.id === d.notecopy), n = m?.notes || C.notes, li = (t, L) => L?.length ? `\n## ${t}\n${L.map((x) => '- ' + x).join('\n')}\n` : '';
    clip(`# ${m?.topic || C.talk?.topic || 'Meeting'}\n\n${n.summary}\n${li('Decided', n.decisions)}${li('Who does what', n.actions.map((x) => `${x.name}: ${x.what}`))}${li('Still open', n.open)}`);
  } else if (d.at) {
    const m = $('msg');
    m.value = (m.value ? m.value.trimEnd() + ' ' : '') + '@' + d.at + ' ';
    m.focus();
  } else if (d.mic) listen(t);
  else if (d.copy) {
    api('bot').then(async (j) => {
      if (!j) return;
      readForm();
      D.token = j.token;
      D.setup = j.text;
      try {
        await navigator.clipboard.writeText(j.text);
        note('Copied. Paste it to your bot in the Grok app.');
      } catch {
        note('Your browser blocked copying. Click the button again.');
      }
    });
  } else if (d.pick) {
    t.disabled = true;
    api('pick').then((j) => {
      t.disabled = false;
      if (j?.path) $('dw').value = j.path;
    });
  } else if (d.von) {
    S.voice = V.on = !S.voice;
    if (!S.voice) V.stop();
    voiceTag();
    voiceForm();
  } else if (d.sound) {
    A.set(!A.on);
    voiceForm();
  } else if (d.eng) {
    V.stop();
    vs.err = '';
    S.link ? api('voice', { engine: d.eng }) : voiceSet({ engine: d.eng });
  } else if (d.savekey) {
    const k = $('vk').value.trim();
    if (k) api('voice', { which: d.savekey, key: k });
  } else if (d.delkey) {
    vs.err = '';
    api('voice', { which: d.delkey, key: '' });
  } else if (d.kok) {
    V.fail = '';
    if (S.link && !vs.kokoro?.[V.gpu ? 'gpu' : 'cpu']) {
      api('kokoro', { gpu: V.gpu }).then((k) => {
        if (k) vs.kokoro = k;
        voiceForm();
      });
    } else {
      localStorage.kokoro = 1;
      V.start();
    }
  } else if (d.hear) {
    const a = S.l[Math.floor(Math.random() * S.l.length)];
    if (a) {
      S.voice = V.on = true;
      voiceTag();
      V.say(a, `Hi, I’m ${a.name}. This is what I sound like. Come and find me when you need a hand.`, 2);
    } else note('Bring somebody in first.');
  } else if (d.shut) close();
  else if (d.pub) tableForm('pub');
  else if (d.out) leavePub();
  else if (d.join) joinPub();
  else if (d.round) {
    W.refill();
    const a = by(pick(C.ids));
    if (a) speak(a, pick(['Cheers!', 'Go on, then. Cheers.', 'You’re very kind. Cheers!']), 2);
  } else if (d.all) {
    S.all = !S.all;
    hint();
    draw();
  } else if (d.ans != null) answer(S.view === 'talk' ? by(S.sel) : by(S.visitor?.id), +d.ans);
  else if (d.talk) engage(by(d.talk));
  else if (d.later) {
    const a = by(S.visitor?.id);
    if (a) speak(a, SAY.bye(a));
    dismiss(1);
  } else if (d.first) {
    readForm();
    D.job = FIRST[+d.first][1];
    hireForm(true);
  } else if (d.addkind) {
    S.moreOpen = true;
    connectForm();
    $('morek').scrollIntoView({ block: 'end' });
    $('kn').focus();
  } else if (d.savekind) {
    const n = $('kn').value.trim(), c = $('kc').value.trim(), say = (x) => { if ($('ke')) $('ke').textContent = x, $('ke').hidden = !x; };
    if (!n) return $('kn').focus();
    if (!c) return $('kc').focus();
    t.disabled = true;
    t.textContent = 'Trying it…';
    say('');
    S.link.call('addKind', { name: n, cmd: c }).then(() => {
      if ($('kn')) $('kn').value = $('kc').value = '';
      if (S.view === 'con') connectForm(true);
      note(`${n} can work here now.`);
    }, (e) => {
      say(e.message);
      t.disabled = false;
      t.textContent = 'Try it and add it';
    });
  } else if (d.dropkind) api('dropKind', { id: d.dropkind }).then((x) => x && S.view === 'con' && connectForm(true));
  else if (d.new) hireForm();
  else if (d.go) letGo(by(d.go));
  else if (d.body) {
    readForm();
    D.body = d.body;
    D.hint = freeName(D.body);
    if ($('dn')) $('dn').placeholder = D.hint;
    hireForm(true);
  } else if (d.trust) {
    readForm();
    if (!sure(S.run, d.trust) && !confirm(`${trustText(S.run, d.trust)}\n\nUse this anyway?`)) return;
    localStorage.trust = d.trust === 'auto' ? 'edits' : d.trust;
    D.trust = d.trust;
    hireForm(true);
  } else if (d.run) {
    readForm();
    S.run = d.run;
    D.resume = D.model = D.effort = '';
    if (!sure(d.run, D.trust)) D.trust = 'edits';
    hireForm(true);
  } else if (d.me) W.you(d.me).then(youForm);
  else if (d.m) {
    C.picked.has(d.m) ? C.picked.delete(d.m) : C.picked.size < KEEN[formOf] && C.picked.add(d.m);
    const s = panel.querySelector('.form').scrollTop;
    tableForm();
    panel.querySelector('.form').scrollTop = s;
  } else if (d.view) {
    W.mode(d.view);
    press('view', d.view);
  } else if (d.hour) W.setHour(d.hour);
  else if (t.id === 'dgo') bring();
  else if (t.id === 'again') {
    t.textContent = 'Checking…';
    api('check').then(() => connectForm());
  }
});
document.addEventListener('change', (e) => {
  const id = e.target.dataset?.voice, set = e.target.dataset?.set, lim = e.target.dataset?.limit;
  if (lim) {
    api('limits', { ...S.use.caps, [lim]: +e.target.value }).then((u) => {
      if (u) S.use = u;
      if (S.view === 'con') connectForm(true);
    });
  }
  if (e.target.id === 'tongue') localStorage.tongue = e.target.value;
  if (e.target.id === 'ge' || e.target.id === 'gat') {
    G.text = $('gt').value;
    G[e.target.id === 'ge' ? 'every' : 'at'] = e.target.value;
    if (e.target.id === 'ge') about(by(S.sel));
  }
  if (e.target.id === 'pickfile') {
    attach(e.target.files);
    e.target.value = '';
  }
  if (set) {
    const a = by(S.sel), was = a[set];
    if (set === 'trust' && !sure(a.run, e.target.value) && !confirm(`${trustText(a.run, 'auto')}\n\nLet ${a.name} work like that?`)) {
      e.target.value = a.trust || 'ask';
      return;
    }
    a[set] = e.target.value;
    if (set === 'model') a.effort = effortsFor(a.run, a.model).includes(a.effort) ? a.effort : '';
    api('change', { id: a.id, [set]: a[set], ...(set === 'model' && { effort: a.effort }) }).then((r) => {
      if (!r) a[set] = was;
      if (S.more) about(a);
      draw();
    });
  }
  if (id) {
    const a = by(id);
    a.voice = e.target.value;
    if (real(a)) api('change', { id, voice: a.voice });
    V.say(a, `This is my voice now. How’s that?`, 2);
  }
});
let ear = null, earBox = null;
const TONGUES = [['en-GB', 'English (UK)'], ['en-US', 'English (US)'], ['tr-TR', 'Türkçe'], ['de-DE', 'Deutsch'], ['es-ES', 'Español'], ['fr-FR', 'Français'], ['it-IT', 'Italiano'], ['nl-NL', 'Nederlands'], ['pl-PL', 'Polski'], ['pt-BR', 'Português'], ['hi-IN', 'हिन्दी'], ['ja-JP', '日本語'], ['ko-KR', '한국어'], ['zh-CN', '中文']],
  tongue = () => localStorage.tongue || navigator.language || 'en-GB';
function deaf() {
  /* whatever went wrong with the microphone: they may speak again */
  V.hush = false;
  if (ear) ear.drop();
  ear = null;
  document.querySelectorAll('.rec').forEach((b) => b.classList.remove('rec'));
  if ($('hearing')) $('hearing').hidden = true;
}
function listen(b) {
  if (ear) return ear.finish();
  const box = $('msg'), tip = $('hearing'), say = (t) => (tip.textContent = t, tip.hidden = !t), grow = () => {
    box.style.height = 'auto';
    box.style.height = Math.min(130, box.scrollHeight + 2) + 'px';
    if (S.view === 'talk') draw();
  };
  earBox = box;
  /* nobody talks over you, and the microphone doesn't hear them */
  V.stop();
  V.hush = true;
  b.classList.add('rec');
  say('Listening. Take your time; it goes off when you stop talking.');
  try {
    ear = ears({
      Rec: mic,
      lang: tongue(),
      names: S.l.map((a) => a.name),
      before: box.value,
      on: {
        text(t) {
          if (!box.isConnected) return deaf();
          box.value = t;
          box.dataset.spoken = '1';
          grow();
        },
        problem: (t) => note(t),
        end({ text, heard, sure, quiet }) {
          const there = box.isConnected;
          deaf();
          if (!there || quiet) return;
          if (!heard) return note('I didn’t hear anything. Is the right microphone chosen in your browser?');
          box.value = text;
          grow();
          /* a permission is only given by what you have seen */
          const asked = S.view === 'talk' && by(S.sel)?.ask;
          if (sure && !asked) return box.form.requestSubmit();
          say(asked ? 'Check it before you send it.' : 'I’m not sure I heard that right. Check it before you send it.');
          box.focus();
        },
      },
    });
  } catch {
    deaf();
    note('The microphone didn’t start. Try again.');
  }
}
const press = (k, v) => document.querySelectorAll(`[data-${k}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset[k] === v));
$('plus').onclick = () => hireForm();
$('meetb').onclick = () => {
  if (S.moving) return;
  if (S.pub) return note('Go back to the office first.');
  close();
  tableForm('table');
};
$('pubb').onclick = () => {
  if (S.moving) return;
  if (S.pub) return joinPub();
  close();
  tableForm('pub');
};
$('conb').onclick = () => {
  close();
  connectForm();
};
$('youb').onclick = () => {
  close();
  youForm();
};
$('open').onclick = () => $('side').classList.toggle('show');
$('find').oninput = (e) => {
  S.q = e.target.value;
  draw();
};
$('voice').onclick = () => {
  close();
  voiceForm();
};
panel.addEventListener('scroll', ({ target: p }) => {
  if (p.matches?.('.card pre') && p.scrollHeight - p.scrollTop - p.clientHeight < 13) p.dataset.read = '1';
}, true);
let nextUp = false;
panel.addEventListener('submit', (e) => {
  if (e.target.id === 'early') return; // this one really goes out, to Terminum
  e.preventDefault();
  if (e.target.id === 'mgo') return tableStart();
  const later = nextUp;
  nextUp = false;
  const i = $('msg'), n = e.target.id === 'say' ? S.files.length : 0, t = i?.value.trim() || (n ? (n > 1 ? 'Have a look at these.' : 'Have a look at this.') : '');
  if (!t) return;
  const spoken = i.dataset.spoken === '1';
  if (n && S.files.some((f) => f.busy)) return note('Still reading the file. Try again in a moment.');
  deaf();
  if ($('hearing')) $('hearing').hidden = true;
  delete i.dataset.spoken;
  i.value = '';
  SG.L = [];
  drawSugg();
  i.style.height = '';
  e.target.id === 'say' ? send(by(S.sel), t, later, spoken) : e.target.id === 'rsay' ? roomSay(t, spoken) : e.target.id === 'csay' ? X.say(t) : tableSay(t, spoken);
});
panel.addEventListener('keydown', (e) => {
  if (e.target.id === 'msg' && SG.L.length && !$('sugg')?.hidden && !e.isComposing) {
    const n = SG.L.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      SG.at = (SG.at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      return drawSugg();
    }
    if ((e.key === 'Enter' && !e.shiftKey || e.key === 'Tab') && SG.L[SG.at].id) {
      e.preventDefault();
      return choose(SG.at);
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      SG.off = e.target.value.slice(0, e.target.selectionStart);
      SG.L = [];
      return drawSugg();
    }
  }
  if (e.target.id === 'msg' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    e.target.form.requestSubmit();
  }
});
panel.addEventListener('input', (e) => {
  if (e.target.id === 'msg') {
    /* you type: the microphone leaves the box to you */
    deaf();
    delete e.target.dataset.spoken;
    suggest(e.target);
    if (S.view === 'talk') draw();
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(130, e.target.scrollHeight + 2) + 'px';
  }
});
panel.addEventListener('paste', (e) => {
  if (e.target.id === 'msg' && S.view === 'talk' && e.clipboardData.files.length) {
    e.preventDefault();
    attach(e.clipboardData.files);
  }
});
addEventListener('dragover', (e) => {
  e.preventDefault();
  if (S.view === 'talk') panel.classList.add('drop');
});
addEventListener('dragleave', (e) => !e.relatedTarget && panel.classList.remove('drop'));
addEventListener('drop', (e) => {
  e.preventDefault();
  panel.classList.remove('drop');
  if (!e.dataTransfer.files.length) return;
  S.view === 'talk' ? attach(e.dataTransfer.files) : note('Open a conversation first, then drop the file.');
});
const clip = (t) => navigator.clipboard.writeText(t).then(() => note('Copied.'), () => note('Your browser blocked copying.'));
/* stops what they are doing right now, and leaves them where they are */
function halt(a) {
  if (!a) return;
  if (real(a)) return api('halt', { id: a.id });
  if (a.st !== 'work' && a.st !== 'ask') return;
  a.ask = a.need = null;
  a.work = null;
  const v = a.log?.at(-1);
  if (v?.st === 'run') v.st = 'ok';
  tell(a, 'Stopped.', 'sys');
  set(a, 'free');
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if ($('file')) return $('file').remove();
    if (W.me.peek) return W.peek(null);
    if (PLAY?.on) return PLAY.stop();
    if (S.view !== 'none') close();
    return;
  }
  const box = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'checkbox', empty = box && e.target.id === 'msg' && !e.target.value;
  if (/^[1-4]$/.test(e.key) && (!box || empty) && !e.metaKey) {
    const a = S.view === 'talk' ? by(S.sel) : by(S.visitor?.id);
    if (a?.ask) {
      e.preventDefault();
      return answer(a, +e.key - 1);
    }
    if (a && S.view === 'none' && e.key === '1') {
      speak(a, SAY.bye(a));
      return dismiss(1);
    }
  }
  if (box || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyP' && !S.moving) {
    e.preventDefault();
    return S.pub ? leavePub() : tableForm('pub');
  }
  if (e.code === 'KeyE' && S.pub) {
    e.preventDefault();
    return joinPub();
  }
  if (e.code === 'KeyE') {
    const a = W.me.peek ? by(W.me.peek) : S.visitor?.here ? by(S.visitor.id) : nearest;
    if (!a && S.view === 'none' && X?.on() && X.near()) {
      e.preventDefault();
      X.open();
    }
    if (a) {
      e.preventDefault();
      engage(a);
    }
  }
  if (e.code === 'KeyR' && !S.pub && !S.meet) {
    if (W.me.peek) W.peek(null);
    else if (nearest) W.peek(nearest.id);
  }
  if (e.code === 'KeyT' && !e.repeat) {
    e.preventDefault();
    PLAY?.on ? PLAY.stop() : PLAY?.start();
  }
  if (e.code === 'KeyN') {
    e.preventDefault();
    hireForm();
  }
  if (/Key[WASD]|Arrow/.test(e.code)) {
    S.walked = true;
    if (!/Left|Right/.test(e.code)) PLAY?.stop();
  }
  if (e.code === 'Space' && PLAY?.on) {
    e.preventDefault();
    if (!e.repeat) PLAY.down();
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space' && PLAY?.on) PLAY.up();
});

// ---- open the doors
const LONDON = () => {
  const h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/London' }).format(new Date());
  return h >= 10 && h < 15 ? 'two' : h >= 7 && h < 17 ? 'gold' : 'dusk';
};
let ht = 0, dtS = 0;
const q = new URLSearchParams(location.search), first = ['two', 'gold', 'dusk'].includes(q.get('light')) ? q.get('light') : LONDON();
V = makeVoice({
  world: () => W,
  on: () => {
    voiceTag();
    if (S.view === 'voi') voiceForm();
  },
  silent: whyQuiet,
  bubble,
  fetchSpeech: (t, v) => S.link.speech(t, v),
  problem: note,
});
A = makeSound();
FUN = makeFun({
  S, C, by, real, api, note, kind, esc, chip, face, panel, show, shut, close, speak, draw, tableDraw,
  world: () => W,
  sound: () => A,
  voice: () => V,
  hour: (h) => press('hour', h),
  boards: () => {
    board();
    onBoard = '';
    whiteboard();
    memo();
  },
});
V.on = true;
V.gpu = !!await navigator.gpu?.requestAdapter?.().catch(() => null);
let seen = 0;
W = await open($('c'), {
  hour: first,
  bays: 2,
  load: (f) => $('bar').style.width = f * 100 + '%',
  hourSet: (h) => press('hour', h),
  down: () => PLAY?.down(),
  up: () => PLAY?.up(),
  things: () => PLAY ? [...PLAY.bins().map(([x, z]) => ['bin', [x, .16, z, .2]]), ...(PLAY.bot() ? [['bot', PLAY.bot()]] : [])] : [],
  pick: (h) => {
    const f = !by(h.id) && X.get(h.id);
    if (f && h.k === 'agent') f.person ? X.open() : note(`${f.name} is ${f.owner}’s agent and works on ${f.owner}’s computer. Ask ${f.owner} if you need something.`);
    else if (h.k === 'agent') engage(by(h.id));
    else if (h.k === 'screen') W.peek(W.me.peek === h.id ? null : h.id);
    else if (h.k === 'bin') PLAY?.start();
    else if (h.k === 'bot') PLAY?.pat();
    else if (h.k === 'board') S.view === 'none' && !S.pub && tableForm('table');
    else if (h.k === 'wall') hireForm();
  },
  leave: () => {
    if (S.view === 'talk') close();
  },
  pass: (id) => {
    const a = by(id);
    if (a && S.view === 'none' && !S.pub && !S.meet && !S.moving && S.visitor?.id !== id && !(a.greeted > performance.now() - 45000)) {
      if (speak(a, SAY.pass(a), 0)) {
        a.greeted = performance.now();
        if (a.need === 'done') {
          a.need = null;
        }
      }
    }
  },
  screen,
  beat: () => FUN.beat(),
  peek: () => hint(),
  chair: (id) => A?.chair(...W.ear(id)),
  frame: (dt) => {
    X?.tick(performance.now());
    if (seen < 3 && ++seen === 3) {
      $('load').classList.add('gone');
      setTimeout(() => $('load').hidden = true, 900);
    }
    arrive(dt);
    FUN.frame(dt);
    PLAY?.frame(dt);
    labels();
    A?.tick(dt, S.l.map((a) => {
      const w = W.agents.get(a.id), [d, pan] = W.ear(a.id);
      a.ears ??= { seed: w?.p.row || 0 };
      return Object.assign(a.ears, { d, pan, walk: w?.st === 'walk', how: w?.st === 'seat' && w.busy && w.p.type > .6 ? (w.p.tap > .5 ? 'type' : 'read') : '' });
    }), { moving: Math.hypot(W.me.vx, W.me.vz) > .5, run: Math.hypot(W.me.vx, W.me.vz) > 3 }, !!S.pub);
    ht += dt;
    dtS += dt;
    if (ht > .15) {
      ht = 0;
      hint();
    }
    if (dtS > .5) {
      FUN.tick(dtS);
      direct(dtS);
      dtS = 0;
    }
  },
}).catch((e) => {
  $('loadt').textContent = document.createElement('canvas').getContext('webgl2')
    ? 'Something went wrong while opening the office. Reload the page to try again.'
    : 'The office could not open in this browser. It needs WebGL 2; Chrome, Edge or Safari on a computer works best.';
  $('barbox').hidden = true;
  console.error(e);
  throw e;
});
window.office = {
  W,
  S,
  V,
  onEvent,
  voiceForm,
  pastForm,
  discuss,
  LOG,
  roomForm,
  connectForm,
  by,
  engage,
  make,
  enter,
  hireForm,
  answer,
  close,
  direct,
  C,
  tableForm,
  tableStart,
  tableSay,
  joinPub,
  leavePub,
  FUN,
  get PLAY() {
    return PLAY;
  },
};
S.link = await connect(onEvent);
footer();
if (S.link) V.base = '/kokoro/';
memo();
if (S.link) {
  const R = S.link.room;
  S.run = '';
  S.chat = R.chat;
  S.heard = R.chat.length;
  S.meetings = R.meetings || [];
  S.use = R.use;
  kinds(R.kinds);
  for (const a of R.agents) S.l.push(join(a));
  W.grow(Math.max(W.bays, Math.ceil(S.l.length / 10)));
  voiceSet(R.voice);
} else for (const s of HOST ? SAMPLES.slice(0, 4) : SAMPLES) sample(s);
function sample(s) {
    const a = make({
      name: s.name,
      as: s.as,
      ...(HOST && { voice: RECORDED[SAMPLES.indexOf(s)][0] }),
      title: s.title || '',
      job: s.title || '',
      st: s.st,
      steps: s.steps || [],
      at: s.st === 'done' ? 9 : 0,
      short: s.end || '',
    });
    /* what they did before you came in, then the rest of it at their own pace */
    if (s.work) {
      const n = s.st === 'done' ? s.work.length : Math.min(s.from, s.work.length);
      let t0 = Date.now() - 60000 * (n + 2);
      a.since = t0;
      a.t0 = t0;
      a.log = s.work.slice(0, n).filter((v) => v.k).map((v, i) => ({ ...v, id: `${a.id}-p${i}`, st: v.bad ? 'bad' : 'ok', ts: t0 + 60000 * (i + .5) }));
      a.work = s.work;
      a.wi = n;
      a.at = s.st === 'done' ? 9 : a.log.at(-1)?.s || 0;
      a.in = 1 + Math.random() * 5;
    }
    if (s.st === 'done') {
      a.msgs = [{ id: a.id + 'q', ts: a.t0, f: 'me', t: s.title }, { id: a.id + 'e', ts: Date.now() - 60000, f: 'it', t: `Done: ${low(s.title)}. ${s.end}` }];
      a.jobs = [{ id: a.id + 'j', title: s.title, ts: a.t0, end: Date.now() - 59000, st: 'done', n: a.log.length, files: a.log.filter((v) => v.path && v.k !== 'read').map((v) => ({ path: v.path })) }];
      a.need = 'done';
      a.later = performance.now() + 50000;
    } else if (s.title) a.msgs = [{ id: a.id + 'q', ts: a.t0, f: 'me', t: s.title }];
    return a;
}
PLAY = makePlay({ S, by, kind, esc, note, close, speak, panel, show, shut, free, draw, world: () => W, sound: () => A });
await Promise.all(S.l.map((a) => W.hire(a.id, a.body, { now: true, busy: a.st === 'work' })));
for (const a of S.l) {
  if (a.ask && real(a)) {
    a.need = 'ask';
    W.raise(a.id, true);
  }
}
W.you('Male_Adult_11').catch(() => {});
X = makeMates({ S, world: () => W, face, note, api, show, fill, composer, panel, shut, clockAt, dayAt, kind, short, svg, bubble, body: (b) => PEOPLE.includes(b) ? b : PEOPLE[b.length % PEOPLE.length] });
if (S.link?.room?.shared?.mode && S.link.room.shared.mode !== 'off') X.take(S.link.room.shared);
draw();
show('none');
{
  const [a, b] = S.l.filter((x) => x.st === 'free');
  if (a && b) pause([a, b], SPOTS[2], 40);
}
document.fonts?.ready.then(() => {
  board();
  memo();
});
$('loadt').textContent = 'Turning on the lights';
W.start();
count('open');
/* on the public page the rest of the team comes in while you look around, so the doors open sooner */
if (HOST) {
  wait(2.5).then(async () => {
    for (const [i, s] of SAMPLES.slice(4).entries()) {
      const a = sample(s);
      draw();
      await W.hire(a.id, a.body, { busy: a.st === 'work', i });
      await wait(2);
    }
  });
}
if (sessionStorage.back) {
  const { id, t } = JSON.parse(sessionStorage.back);
  delete sessionStorage.back;
  if (by(id)) {
    setTimeout(() => {
      if (S.view !== 'none') return;
      engage(by(id), true);
      if (t && $('msg')) $('msg').value = t, $('msg').dispatchEvent(new Event('input', { bubbles: true }));
    }, 700);
  }
}
window.claude?.use?.('sample').then((s) => claude = s).catch(() => {});
