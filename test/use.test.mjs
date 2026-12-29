import assert from 'node:assert/strict';
import test from 'node:test';
import { add, allow, book, capped, limits, quota, since, today } from '../office/use.mjs';
const T = new Date(2026, 5, 10, 12).getTime(), DAY = 864e5, ann = () => ({ run: 'claude' });
test('counts per person, per program and per day', () => {
  const S = book(), a = ann(), b = { run: 'codex' };
  add(S, a, { n: 100, usd: .5 }, T);
  add(S, a, { n: 50 }, T);
  add(S, b, { n: 7 }, T);
  assert.equal(a.use.n, 150);
  assert.equal(S.use.n, 157);
  assert.deepEqual(S.use.by.codex, { n: 7, usd: 0 });
  add(S, a, { n: 1 }, T + DAY);
  assert.equal(a.use.n, 1);
  assert.equal(S.days[today(T)].claude, 150);
});
test('a limit for one person holds only that person, and only today', () => {
  const S = book({ caps: { agent: 100 } }), a = ann(), b = ann();
  add(S, a, { n: 99 }, T);
  assert.equal(capped(S, a, T), null);
  add(S, a, { n: 1 }, T);
  assert.equal(capped(S, a, T).k, 'agent');
  assert.equal(capped(S, b, T), null);
  assert.equal(capped(S, a, T + DAY), null);
});
test('more for today gets past the limit, however far over it is', () => {
  const S = book({ caps: { agent: 100, day: 100 } }), a = ann();
  add(S, a, { n: 1234 }, T);
  allow(S, a, T);
  assert.equal(capped(S, a, T), null);
  add(S, a, { n: 200 }, T);
  assert.equal(capped(S, a, T).k, 'agent');
});
test('a share of a plan stops only the program it belongs to, until the plan starts again', () => {
  const S = book({ caps: { plan: 80 } }), a = ann(), b = { run: 'codex' };
  quota(S, 'claude', [{ t: 'a week', pct: 81, resets: T + 1000 }], T);
  assert.equal(capped(S, a, T).k, 'plan');
  assert.equal(capped(S, b, T), null);
  assert.equal(capped(S, a, T + 2000), null);
  allow(S, a, T);
  assert.equal(capped(S, a, T), null);
});
test('nonsense for a limit means no limit', () => assert.deepEqual(limits({ agent: -5, day: 'x', plan: 500 }), { agent: 0, day: 0, plan: 100 }));
test('old use of a conversation that is picked up is not counted again', () => {
  assert.deepEqual(since({ n: 1000, usd: 2 }, null, 100, true), { n: 100, usd: .2 });
  assert.deepEqual(since({ n: 1000, usd: 2 }, { n: 900, usd: 1.5 }, 100, true), { n: 100, usd: .5 });
  assert.deepEqual(since({ n: 1000, usd: 2 }, { n: 900, usd: 1.5 }, 0), { n: 100, usd: .5 });
  assert.deepEqual(since({ n: 1000, usd: 2 }, null, 0), { n: 1000, usd: 2 });
});
