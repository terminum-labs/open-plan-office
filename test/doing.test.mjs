// what somebody is at while nothing has arrived yet: thinking, a file being written, no answer from the service
import assert from 'node:assert/strict';
import test from 'node:test';
import { open } from './office.mjs';
test('quiet is never mistaken for stuck', async (t) => {
  const O = await open(t), a = await O.hire('Ann', { run: 'claude' });
  await O.say(a, 'draft');
  await O.until(() => a.now === 'Thinking');
  assert.equal(a.st, 'free', 'thinking alone is no job');
  await O.until(() => /Trying again, 2 of 10/.test(a.now));
  assert.ok(O.events.some((e) => e.k === 'full' && e.m === a.msgs.at(-1).id), 'what they said is finished, so the page can show that something else goes on');
  await O.until(() => /^Writing chess board\.html, \d+ lines so far$/.test(a.now));
  assert.equal(a.st, 'work', 'at work from the first line, not only when the file is done');
  assert.equal(a.title, 'draft');
  const n = parseInt(a.now.split(', ')[1]);
  await O.until(() => parseInt(a.now.split(', ')[1]) > n);
  await O.done(a);
  assert.equal(a.now, '');
  assert.equal(a.st, 'done');
});
