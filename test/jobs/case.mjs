// One case, in a program of its own, because every office has one room. Started by jobs.test.mjs
Object.defineProperty(process, 'platform', { value: 'linux' });
import { mkdirSync, writeFileSync } from 'node:fs';
const HOME = process.env.OFFICE_HOME || '';
const boot = async (state) => {
  mkdirSync(HOME, { recursive: true });
  if (state) writeFileSync(HOME + '/state.json', JSON.stringify(state));
  const room = await import(HOME + '/office/room.mjs');
  const { W } = await import(HOME + '/office/agents.mjs');
  return { room, W, S: room.S };
};
const nap = (n = 15) => new Promise((k) => setTimeout(k, n));
const fin = async (W, n, text) => {
  const w = W.get(n);
  if (text) w.on('text', text);
  const ok = w.ok;
  w.ok = null;
  ok(true);
  await nap();
};
const meet = (S, acts) => {
  const m = {
    id: 'm1',
    ts: 1,
    topic: 'T',
    who: [],
    msgs: [],
    notes: {
      by: 'x',
      summary: 's',
      decisions: [],
      open: [],
      actions: acts.map((x, i) => ({ id: 'id' + i, name: S.agents.get(x.who).name, what: 'job' + i, ...x })),
    },
  };
  S.meetings.push(m);
  return m;
};
const st = (S) =>
  S.meetings.at(-1).notes.actions.map((x) => `${x.name}:${x.what} given=${!!x.given} waits=${JSON.stringify(x.waits)} asks=${x.asks || ''} done=${!!x.done}`)
    .join('\n  ');
const c = process.argv[2];
let bad = 0;
const act = ['m1', 0];
const old = {
  n: 3,
  agents: [{
    id: 'a1',
    name: 'Ann',
    run: 'claude',
    st: 'free',
    msgs: [],
    steps: [],
    cwd: '/x',
    jobs: [{ id: 'aaaaaaaaaa', title: 'job0', st: 'work', n: 0, files: [], ts: 1, ...(c === 'upgrade' ? { act } : { act: ['m1', 'id0'] }) }],
    ...(c === 'restart' && { owes: [{ act: ['m1', 'id0'], on: 'mate', who: ['a2'], ts: 1 }] }),
  }, { id: 'a2', name: 'Bob', run: 'claude', st: 'free', msgs: [], steps: [], cwd: '/x', jobs: [] }],
  meetings: [{
    id: 'm1',
    ts: 1,
    topic: 'T',
    who: [],
    msgs: [],
    notes: {
      by: 'x',
      summary: 's',
      decisions: [],
      open: [],
      actions: [{ ...(c === 'restart' && { id: 'id0' }), who: 'a1', name: 'Ann', what: 'job0', given: true }, {
        ...(c === 'restart' && { id: 'id1' }),
        who: 'a2',
        name: 'Bob',
        what: 'job1',
        given: true,
        after: [0],
        waits: [0],
      }],
    },
  }],
};
const { room, W, S } = await boot(c === 'upgrade' || c === 'restart' ? old : null), H = (n, run = 'claude') => room.hire({ name: n, run, cwd: HOME });
const X = (i) => S.meetings.find((m) => m.id === 'm1').notes.actions[i],
  ok = (n, v) => {
    if (!v) {
      bad++;
      console.log(
        '  FAIL ' + n + '\n  ' + st(S) + '\n  owes ' + JSON.stringify([...S.agents.values()].map((a) => [
          a.name,
          a.st,
          a.owes,
          a.jobs.map((j) => j.title + ':' + j.st + ':' + !!j.end),
        ])),
      );
    }
  };
const say = async (a, t) => {
    await nap(3);
    room.deliver(a, { text: t });
    await nap();
  },
  started = (n) => !!W.get(n),
  log = (n) => W.get(n)?.log || [];
if (c === 'upgrade') {
  room.carryOn(S.agents.get('a1'), 'aaaaaaaaaa');
  await nap();
  await fin(W, 'Ann', 'All finished.');
  ok('old jobs still count', X(0).done && started('Bob'));
} else if (c === 'restart') {
  ok('it is you now', X(0).asks === 'you');
  await say(S.agents.get('a1'), 'go on without');
  await fin(W, 'Ann', 'Finished.');
  ok('goes on', X(0).done && started('Bob'));
} else {
  const A = H('Ann', c === 'queue' ? 'grok' : 'claude'),
    B = H('Bob'),
    C = H('Cid'),
    D = /^bot/.test(c) ? room.hire({ name: 'Dot', run: 'bot', hook: 'x', key: 'k', token: 't' }) : H('Dot');
  globalThis.fetch = async () => ({ ok: true });
  const run = (...L) => {
      meet(S, L);
      room.handOut('m1', L.map((_, i) => i));
      return nap();
    },
    one = () => run({ who: A.id }, { who: D.id, after: [0] }),
    w = () => W.get('Ann'),
    T = (...L) => L.map((i) => ({ id: i, t: i })),
    item = (i) => w().on('item', { id: i, k: 'run', st: 'ok', t: 'x', cmd: 'x' });
  if (c === 'two') {
    await run({ who: A.id }, { who: A.id }, { who: D.id, after: [0] });
    await fin(W, 'Ann', 'Which folder?');
    ok('second waits', log('Ann').length === 1 && X(0).asks === 'you');
    await say(A, 'folder x');
    await fin(W, 'Ann', 'Done.');
    ok('first done, next started', X(0).done && started('Dot') && log('Ann').length === 3);
    await fin(W, 'Ann', 'Which colour?');
    ok('second asks', X(1).asks === 'you' && !X(1).done);
    await say(A, 'blue');
    await fin(W, 'Ann', 'Done.');
    ok('second done', X(1).done && !A.owes.length);
  }
  if (c === 'queue') {
    await one();
    room.deliver(A, { text: 'Later: tidy the README' });
    await nap();
    await fin(W, 'Ann', 'Which database should I use?');
    await fin(W, 'Ann', 'README is tidy.');
    ok('not the answer', !X(0).done && X(0).asks === 'you' && !started('Dot'));
    await say(A, 'postgres');
    await fin(W, 'Ann', 'Done.');
    ok('now it is', X(0).done && started('Dot'));
  }
  if (c === 'mates') {
    await one();
    await fin(W, 'Ann', 'I need both.\n@Bob check the numbers\n@Cid check the text');
    await fin(W, 'Bob', 'Numbers fine.');
    await fin(W, 'Ann', 'Thanks Bob, now waiting for Cid.');
    ok('still waits for Cid', !X(0).done && X(0).asks === 'mate' && !started('Dot'));
    await fin(W, 'Cid', 'Text fine.');
    await fin(W, 'Ann', 'All good.');
    ok('done after both', X(0).done && started('Dot'));
  }
  if (c === 'lost' || c === 'fired' || c === 'crash') {
    await one();
    await fin(W, 'Ann', 'One check first.\n@Bob check the numbers');
    c === 'lost' ? room.halt(B) : c === 'fired' ? room.fire(B) : W.get('Bob').no(new Error('boom'));
    if (c === 'lost') {
      const b = W.get('Bob');
      b.ok?.(false);
      b.ok = null;
    }
    await nap();
    ok('it is you now', X(0).asks === 'you' && !X(0).done);
    ok('nobody was set to work by it', log('Ann').length === 1);
    await say(A, 'Never mind, finish it');
    await fin(W, 'Ann', 'Finished.');
    ok('done', X(0).done && started('Dot'));
  }
  if (c === 'haltme') {
    await one();
    await fin(W, 'Ann', 'One check first.\n@Bob check');
    room.deliver(A, { text: 'meanwhile tidy up' });
    await nap();
    await fin(W, 'Bob', 'Fine.');
    room.halt(A);
    w().ok?.(false);
    w().ok = null;
    await nap();
    ok('answer dropped: you', X(0).asks === 'you' && !X(0).done);
    await say(A, 'carry on');
    await fin(W, 'Ann', 'Finished.');
    ok('done', X(0).done);
  }
  if (c === 'bot') {
    await run({ who: D.id }, { who: B.id, after: [0] });
    room.botSays('t', 'All done.');
    await nap();
    ok('a bot can finish', X(0).done && started('Bob'));
    S.meetings.length = 0;
    meet(S, [{ who: A.id }]);
    room.handOut('m1', [0]);
    await nap();
    await fin(W, 'Ann', 'Finished, only for your information.\n@Dot take a look');
    ok('asking a bot holds nothing', X(0).done);
  }
  if (c === 'botq') {
    await run({ who: D.id }, { who: B.id, after: [0] });
    room.botSays('t', 'Which one?');
    await nap();
    ok('a question', X(0).asks === 'you' && !started('Bob'));
    await say(D, 'the first');
    room.botSays('t', 'Done.');
    await nap();
    ok('then done', X(0).done && started('Bob'));
    globalThis.fetch = async () => ({ ok: false, status: 500 });
    S.meetings.length = 0;
    meet(S, [{ who: D.id }]);
    room.handOut('m1', [0]);
    await nap(30);
    ok('not reached: back to the notes', !X(0).given && !D.hand.length);
  }
  if (c === 'bg') {
    await one();
    item('i1');
    w().on('tasks', T('t1', 't2'));
    await fin(W, 'Ann', 'Two things running.');
    w().on('tasks', T('t2'));
    w().on('wake', new Promise((k) => w().ok = k));
    await nap();
    await fin(W, 'Ann', 'Tests passed, the build is still going.');
    ok('not done yet', !X(0).done && !started('Dot') && A.st === 'work');
    w().on('tasks', []);
    w().on('wake', new Promise((k) => w().ok = k));
    await nap();
    await fin(W, 'Ann', 'Both fine.');
    ok('done once', X(0).done && X(0).said === 'Both fine.' && started('Dot'));
    await nap(400);
    ok('once', log('Dot').length === 1);
  }
  if (c === 'nowake') {
    await one();
    item('i1');
    w().on('tasks', T('t1'));
    await fin(W, 'Ann', 'Running.');
    w().on('tasks', []);
    await nap(20);
    ok('gives them a moment', !X(0).done);
    await nap(450);
    ok('finished all the same', X(0).done && started('Dot') && A.jobs[0].st === 'done');
  }
  if (c === 'chatbg' || c === 'chatbg2') {
    await one();
    item('i1');
    w().on('tasks', T('t1'));
    await fin(W, 'Ann', 'Tests running.');
    await say(A, 'how is it going?');
    if (c === 'chatbg') {
      await fin(W, 'Ann', 'Fine so far.');
      ok('still at it', A.st === 'work' && !X(0).done);
    }
    w().on('tasks', Object.assign([], { nudge: T('t1') }));
    await nap();
    if (c === 'chatbg2') await fin(W, 'Ann', 'Fine so far.');
    ok('told that it ended', /has ended: t1/.test(log('Ann').at(-1)));
    await fin(W, 'Ann', 'Passed.');
    ok('done', X(0).done && started('Dot') && A.jobs.every((j) => j.end));
  }
  if (c === 'twobg') {
    await one();
    item('i1');
    w().on('tasks', T('t1'));
    await fin(W, 'Ann', 'Tests running.');
    await say(A, 'also build it');
    item('i2');
    w().on('tasks', T('t1', 't2'));
    await fin(W, 'Ann', 'Build running.');
    w().on('tasks', Object.assign(T('t2'), { nudge: T('t1') }));
    await nap();
    ok('told about the first', /has ended: t1\./.test(log('Ann').at(-1)));
    await fin(W, 'Ann', 'Tests passed.');
    ok('first done, second still on', X(0).done && started('Dot') && A.jobs[0].st === 'done' && A.jobs[1].st === 'work');
    w().on('tasks', Object.assign([], { nudge: T('t2') }));
    await nap();
    await fin(W, 'Ann', 'Built.');
    ok('second done', A.jobs[1].st === 'done' && A.st === 'done');
  }
  if (c === 'renew') {
    await one();
    item('i1');
    w().on('tasks', T('t1'));
    await fin(W, 'Ann', 'Tests running.');
    room.change(A, { model: 'z' });
    await say(A, 'hello');
    await fin(W, 'Ann', 'Hi.');
    ok('cut, with Carry on', A.jobs[0].st === 'cut' && A.jobs[0].end && A.msgs.some((m) => m.job === A.jobs[0].id && /Carry on/.test(m.t)));
    room.carryOn(A, A.jobs[0].id);
    await nap();
    await fin(W, 'Ann', 'Done.');
    ok('done', X(0).done && started('Dot'));
  }
  if (c === 'empty') {
    meet(S, [{ who: A.id }, { who: B.id, after: [0] }]);
    room.deliver(A, { text: 'busy' });
    await nap();
    room.handOut('m1', [0, 1]);
    await nap();
    room.unqueue(A, room.pub(A).queue[0].id);
    ok('back in the notes', !X(0).given);
    room.gather('table', [C.id, D.id]);
    const t = room.table();
    S.meetings.at(-1).id = t.id;
    t.msgs.push({ by: 'you', name: 'You', t: 'x' }, { by: C.id, name: 'Cid', t: 'y' });
    const wr = room.writeUp();
    await nap();
    await fin(W, 'Cid', '{"summary":"s2","actions":[{"who":"Dot","what":"new"}]}');
    await wr;
    const L = S.meetings.at(-1).notes.actions;
    ok('stays while somebody waits for it', true);
    if (!(L.length === 3 && L[1].waits[0] === 0 && L[2].what === 'new')) {
      bad++;
      console.log(JSON.stringify(L));
    }
    room.handOut(t.id, [0]);
    await fin(W, 'Ann', 'ok');
    await fin(W, 'Ann', 'Done.');
    if (!started('Bob')) {
      bad++;
      console.log('Bob never started', JSON.stringify(S.meetings.at(-1).notes.actions));
    }
  }
  if (c === 'fresh') {
    await one();
    await fin(W, 'Ann', 'Which one?');
    room.fresh(A);
    ok('back in the notes', !X(0).given && !X(0).asks && !A.owes.length);
    room.handOut('m1', [0]);
    await nap();
    await fin(W, 'Ann', 'Done.');
    ok('done', X(0).done && started('Dot'));
  }
  if (c === 'chain' || c === 'chainlost') {
    await one();
    await fin(W, 'Ann', 'One check.\n@Bob check');
    await fin(W, 'Bob', 'Let me see.\n@Cid is it 4?');
    ok('Ann waits for the real answer', log('Ann').length === 1 && X(0).asks === 'mate');
    if (c === 'chainlost') {
      room.halt(C);
      W.get('Cid').ok?.(false);
      await nap();
      ok('it is you now', X(0).asks === 'you');
    } else {
      await fin(W, 'Cid', 'Yes, 4.');
      await fin(W, 'Bob', '@Ann it is 4.');
      ok('Ann gets it', /it is 4/.test(log('Ann').at(-1)));
      await fin(W, 'Ann', 'Finished.');
      ok('done', X(0).done && started('Dot'));
    }
  }
  const you = (t) => say(A, t),
    sys = (a) => a.msgs.filter((m) => m.f === 'sys').map((m) => m.t).join('|'),
    wake = async (n) => {
      W.get(n).on('wake', new Promise((k) => W.get(n).ok = k));
      await nap();
    };
  if (c === 'signal') {
    await one();
    await fin(W, 'Ann', 'I set up the folder.\n[waiting]');
    ok('waiting holds', X(0).asks === 'you' && !X(0).done && !started('Dot'));
    ok('line is not shown', !/waiting/.test(A.msgs.at(-1).t));
    await you('I’ll tell you tomorrow');
    await fin(W, 'Ann', 'Sure, no rush.\n\n[waiting]');
    ok('still open', !X(0).done && X(0).asks === 'you');
    await you('use postgres');
    await fin(W, 'Ann', 'All set. Shall I also tidy up?\n**[done]**');
    ok('done, whatever the question', X(0).done && started('Dot') && !/\[done/.test(A.msgs.at(-1).t));
    ok('short text clean', !/\[/.test(A.short));
  }
  if (c === 'stream') {
    await one();
    const seen = [];
    for (const d of ['Two things: [a] and *b*.\n', '- [', 'link](x)\n', '[x] ticked\n', '**bo', 'ld**\n[do', 'ne', '] ', '\n']) w().on('text', d);
    await fin(W, 'Ann', '');
    ok('text kept: ' + JSON.stringify(A.msgs.at(-1).t), A.msgs.at(-1).t.trim() === 'Two things: [a] and *b*.\n- [link](x)\n[x] ticked\n**bold**' && X(0).done);
  }
  if (c === 'chain3') {
    await one();
    const E = H('Eve');
    await fin(W, 'Ann', 'One check.\n@Bob check');
    await fin(W, 'Bob', '@Cid is it 4?');
    await fin(W, 'Cid', '@Eve is it 4?');
    await fin(W, 'Eve', 'Yes, 4.');
    await fin(W, 'Cid', 'It is 4.');
    await fin(W, 'Bob', 'It is 4, all fine.');
    ok('answer got back', /all fine/.test(log('Ann').at(-1)));
    await fin(W, 'Ann', 'Finished.\n[done]');
    ok('done', X(0).done);
    S.meetings.length = 0;
    meet(S, [{ who: A.id }]);
    room.handOut('m1', [0]);
    await nap();
    await fin(W, 'Ann', 'One check.\n@Bob check');
    await fin(W, 'Bob', 'Looking into it.');
    await fin(W, 'Ann', 'Thanks.\n@Bob and the text?');
    ok('waits for Bob', X(0).asks === 'mate');
    room.fire(B);
    await nap();
    ok('Bob has left: you', X(0).asks === 'you');
  }
  if (c === 'freshbg') {
    await one();
    item('i1');
    w().on('tasks', T('t1'));
    await fin(W, 'Ann', 'Tests running.');
    room.fresh(A);
    await nap();
    ok('back in the notes, nothing runs', !X(0).given && A.jobs[0].st === 'cut' && A.st === 'free' && !A.bg.length);
  }
  if (c === 'answered') {
    await one();
    await fin(W, 'Ann', 'Which folder?');
    await you('x');
    ok('not asking any more', !X(0).asks);
    room.deliver(A, { text: 'no, use y' });
    await nap();
    ok('correction reaches her', !!w().steered);
    item('i1');
    w().on('tasks', T('t1'));
    await fin(W, 'Ann', 'Tests running.\n[waiting]');
    ok('goes on', !X(0).asks && !X(0).done);
    await you('how is it going?');
    await fin(W, 'Ann', 'Fine so far.');
    ok('small talk', !X(0).done);
    w().on('tasks', []);
    await nap(500);
    ok('over all the same', X(0).done);
  }
  if (c === 'qbg') {
    await one();
    item('i1');
    w().on('tasks', T('t1'));
    await fin(W, 'Ann', 'Tests are running. Meanwhile: which database should I use?');
    ok('asked', X(0).asks === 'you');
    w().on('tasks', []);
    await wake('Ann');
    await fin(W, 'Ann', 'Tests passed.');
    ok('question still open', X(0).asks === 'you' && !X(0).done);
    await you('postgres');
    await fin(W, 'Ann', 'Good, finished.');
    ok('done', X(0).done);
  }
  if (c === 'twice') {
    await one();
    await fin(W, 'Ann', 'Two checks.\n@Bob the numbers\n@Bob the names');
    await fin(W, 'Bob', 'Numbers are fine.');
    await fin(W, 'Ann', 'Good, now the names.\n[done]');
    ok('waits for the second', !X(0).done && X(0).asks === 'mate');
    await fin(W, 'Bob', 'Names too.');
    await fin(W, 'Ann', 'All good.');
    ok('done', X(0).done);
  }
  if (c === 'hops') {
    await one();
    await fin(W, 'Ann', '@Bob is A right?');
    await fin(W, 'Bob', 'Yes.');
    await fin(W, 'Ann', 'Next.\n@Bob is B right?');
    await fin(W, 'Bob', 'No.');
    await fin(W, 'Ann', 'Cid corrects it first.\n@Cid correct B');
    ok('you, not done', !X(0).done && X(0).asks === 'you' && /Left it there with Cid/.test(sys(A)));
  }
  if (c === 'bobbg') {
    await one();
    await fin(W, 'Ann', 'One check.\n@Bob run the tests');
    const b = W.get('Bob');
    b.on('item', { id: 'i1', k: 'run', st: 'ok', t: 'x', cmd: 'x' });
    b.on('tasks', T('t1'));
    await fin(W, 'Bob', 'Running them now, I’ll tell you.');
    await fin(W, 'Ann', 'Thanks.\n[waiting]');
    ok('open', !X(0).done);
    b.on('tasks', []);
    await wake('Bob');
    await fin(W, 'Bob', 'Three tests failed.');
    ok('told', /has more on what you asked.*Three tests failed/s.test(log('Ann').at(-1)));
    await fin(W, 'Ann', 'Fixed them.\n[done]');
    ok('done', X(0).done);
  }
  if (c === 'botchat') {
    await run({ who: D.id }, { who: B.id, after: [0] });
    room.deliver(D, { text: 'how is it going?' });
    await nap();
    room.botSays('t', 'Just started.');
    ok('small talk', !X(0).done);
    room.botSays('t', 'Finished.\n[done]');
    ok('done', X(0).done && !/\[done/.test(D.msgs.at(-1).t));
  }
  if (c === 'slash') {
    await one();
    await fin(W, 'Ann', 'Which database?');
    await you('/compact');
    await fin(W, 'Ann', '');
    ok('not an answer', X(0).asks === 'you');
    ok('sent as typed', log('Ann').at(-1) === '/compact');
    await you('postgres');
    await fin(W, 'Ann', 'Done.');
    ok('done', X(0).done);
  }
  if (c === 'names') {
    const N = H('Anna');
    room.deliver(B, { text: 'go' });
    await nap();
    await fin(W, 'Bob', '@Anna is it 4?');
    ok('Anna, not Ann', started('Anna') && !started('Ann'));
  }
  if (c === 'tick') {
    await one();
    await fin(W, 'Ann', 'Which one?');
    room.tick('m1', 0);
    await nap();
    ok('done by you, next starts', X(0).done && started('Dot') && !A.owes.length);
    await you('hello');
    await fin(W, 'Ann', 'Hi?');
    ok('nothing reopens', X(0).done && !X(0).asks);
    room.tick('m1', 0);
    room.tick('m1', 9);
    room.tick('zz', 0);
  }
  if (c === 'stuck') {
    await one();
    await fin(W, 'Ann', 'I can’t write it yet. I still need a yes or no from you on whether it is vegetarian.');
    ok('stuck is not done', !X(0).done && X(0).asks === 'you' && !started('Dot'));
    await say(A, 'yes');
    item('i1');
    await fin(W, 'Ann', 'Written. You can add a fourth dish once you know the headcount.');
    ok('work was done: that is a result', X(0).done && started('Dot'));
  }
  if (c === 'steer') {
    await one();
    w().steer = async () => {
      w().steered = true;
      return true;
    };
    room.deliver(A, { text: 'later: readme', after: true });
    await nap();
    await fin(W, 'Ann', 'Which one?');
    await say(A, 'the first');
    ok('your answer is not mixed into other work', !w().steered);
    await fin(W, 'Ann', 'Readme done.');
    ok('not yet', !X(0).done);
    await fin(W, 'Ann', 'Done.');
    ok('done', X(0).done);
  }
}
process.exit(bad ? 1 : 0);
