// Best answer wins, in the pub: asked at once, nobody hears the others first, and you give the points.
import assert from 'node:assert/strict';
import test from 'node:test';
import { best, draw, QUESTIONS } from '../office/game.mjs';
import { open } from './office.mjs';
const now = (O) => O.events.findLast((e) => e.k === 'game')?.game;
const at = (O, state) => O.until(() => now(O)?.state === state && now(O));
test('questions don’t come twice until all have been asked', () => {
  const used = new Set(), L = QUESTIONS.map(() => draw(used));
  assert.equal(new Set(L).size, QUESTIONS.length);
  assert.ok(QUESTIONS.includes(draw(used)));
});
test('the most points win, and a tie is shared', () => {
  assert.deepEqual(best({ a: 2, b: 1 }), ['a']);
  assert.deepEqual(best({ a: 1, b: 1 }), ['a', 'b']);
  assert.deepEqual(best({}), []);
});
test('a whole game', async (t) => {
  const O = await open(t), a = await O.hire('Ann'), b = await O.hire('Bob');
  await assert.rejects(O.call('play', {}), /in the pub/);
  await O.call('gather', { place: 'pub', ids: [a.id, b.id] });
  await O.call('play', { rounds: 2 });
  await assert.rejects(O.call('play', {}), /still answering/);
  let g = await at(O, 'pick');
  assert.equal(g.round, 1);
  assert.ok(QUESTIONS.includes(g.q));
  assert.deepEqual(g.answers.map((x) => x.name).sort(), ['Ann', 'Bob']);
  await assert.rejects(O.call('play', {}), /Pick the best/);
  await O.call('point', { id: 'nobody' });
  assert.equal(now(O).state, 'pick');
  await O.call('point', { id: a.id });
  g = await at(O, 'next');
  assert.deepEqual(g.score, { [a.id]: 1 });
  await O.call('play', { q: 'repeat my own question?' });
  g = await at(O, 'pick');
  assert.equal(g.q, 'repeat my own question?');
  /* what each was told: the rules and the question, but never this round's other answer */
  for (const x of g.answers) assert.match(x.t, /Best answer wins/);
  await O.call('point', { id: a.id });
  g = await at(O, 'end');
  assert.deepEqual(g.won, [a.id]);
  await O.call('endGame');
  await O.until(() => now(O) === null);
});
test('it takes two', async (t) => {
  const O = await open(t), a = await O.hire('Ann');
  await O.call('gather', { place: 'pub', ids: [a.id] });
  await assert.rejects(O.call('play', {}), /at least two/);
});
