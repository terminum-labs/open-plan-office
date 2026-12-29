// listening: a stand-in for the browser's recogniser
import assert from 'node:assert/strict';
import test from 'node:test';
import { atNames, best, ears, tidy } from '../web/ears.js';
import { open } from './office.mjs';
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
const res = (isFinal, ...L) => Object.assign(L.map(([transcript, confidence = .9]) => ({ transcript, confidence })), { isFinal });
function start(o = {}) {
  const made = [], seen = { text: '', ends: [], problems: [] };
  class Rec {
    constructor() {
      made.push(this);
    }
    start() {}
    stop() {
      this.stopped = true;
      setTimeout(() => (this.last?.(), this.onend()), 10);
    }
    abort() {
      this.aborted = true;
    }
  }
  const e = ears({
    Rec,
    lang: 'en-GB',
    pause: 120,
    patience: 250,
    on: { text: (t) => seen.text = t, end: (x) => seen.ends.push(x), problem: (t) => seen.problems.push(t) },
    ...o,
  });
  return { e, made, seen, hear: (...R) => made.at(-1).onresult({ results: R }) };
}
test('a pause in the middle doesn’t send half a sentence', async () => {
  const m = start();
  assert.ok(m.made[0].continuous);
  m.hear(res(true, ['add a button']));
  await nap(70);
  assert.equal(m.seen.ends.length, 0);
  m.hear(res(true, ['add a button']), res(true, [' to the login page']));
  await nap(70);
  assert.equal(m.seen.ends.length, 0);
  await nap(120);
  assert.deepEqual(m.seen.ends, [{ text: 'add a button to the login page', heard: true, sure: true, quiet: false }]);
});
test('goes on when the browser stops by itself, and keeps what was typed before', async () => {
  const m = start({ before: 'Please ' });
  m.hear(res(true, ['fix the header']));
  m.made[0].onend();
  assert.equal(m.made.length, 2);
  m.hear(res(false, ['and the footer']));
  await nap(200);
  assert.equal(m.seen.ends[0].text, 'Please fix the header and the footer');
});
test('the last words still count after you press the button again', async () => {
  const m = start();
  m.hear(res(false, ['stop the']));
  m.made[0].last = () => m.hear(res(true, ['stop the server']));
  m.e.finish();
  await nap(40);
  assert.equal(m.seen.ends[0].text, 'stop the server');
});
test('doubt, silence, trouble and typing', async () => {
  let m = start();
  m.hear(res(true, ['mumble', .3]));
  await nap(200);
  assert.equal(m.seen.ends[0].sure, false);
  m = start();
  await nap(320);
  assert.equal(m.seen.ends[0].heard, false);
  m = start();
  m.made[0].onerror({ error: 'network' });
  assert.match(m.seen.problems[0], /Chrome and Safari/);
  assert.equal(m.seen.ends[0].quiet, true);
  m = start();
  m.hear(res(true, ['hello']));
  m.e.drop();
  await nap(200);
  assert.equal(m.seen.ends.length, 0);
});
test('names', () => {
  assert.equal(tidy('ask  cloud code and grock'), 'ask Claude Code and Grok');
  assert.equal(tidy('the cloud is a grocery'), 'the cloud is a grocery');
  assert.equal(best(res(true, ['tell Laura'], ['tell Nora']), ['Nora']), 'tell Nora');
  assert.equal(best(res(true, ['hello there'], ['yellow there']), ['Nora']), 'hello there');
  assert.equal(atNames('nora, can you look', ['Nora', 'Max']), '@nora, can you look');
  assert.equal(atNames('morning everyone', ['Nora']), '@everyone morning everyone');
  assert.equal(atNames('maximum speed', ['Max']), 'maximum speed');
});
test('agents are told it was spoken, and the page shows only your words', async (t) => {
  const O = await open(t), a = await O.hire('Ann');
  await O.call('say', { id: a.id, text: 'repeat this', spoken: true });
  await O.until(() => a.msgs.some((m) => m.f === 'it'));
  assert.equal(a.msgs.find((m) => m.f === 'me').t, 'repeat this');
  assert.match(a.msgs.find((m) => m.f === 'it').t, /Said out loud[^]*repeat this/);
  await O.call('say', { id: a.id, text: 'repeat this' });
  await O.until(() => a.msgs.filter((m) => m.f === 'it').length === 2);
  assert.doesNotMatch(a.msgs.filter((m) => m.f === 'it')[1].t, /Said out loud/);
});
