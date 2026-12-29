// What the agents use, and the limits you set. Counted in new tokens: what they read for the first time and what they write.
// Text they read again from the provider's memory costs a fraction of that and is left out.
const two = (n) => String(n).padStart(2, '0');
/** Days are yours, not Greenwich's. */
export const today = (t = Date.now()) => ((d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`)(new Date(t));
const num = (v, max) => Number.isFinite(+v) && +v > 0 ? Math.min(Math.round(+v), max) : 0;
export const limits = (c = {}) => ({ agent: num(c.agent, 1e9), day: num(c.day, 1e9), plan: num(c.plan, 100) });

const roll = (u, now) => u?.day === today(now) ? u : { day: today(now), n: 0, usd: 0, extra: 0, by: {}, free: {} };
/** Everything about use, as far as it was kept from last time. */
export const book = (saved = {}) => ({ use: saved.use || roll(null, Date.now()), days: saved.days || {}, caps: limits(saved.caps), quota: saved.quota || {} });

/** v: { n: new tokens, usd: what that would cost at API prices, if the program says so }. It may be a small correction downwards. */
export function add(S, a, v, now = Date.now()) {
  const n = +v.n || 0, usd = +v.usd || 0;
  S.use = roll(S.use, now);
  a.use = roll(a.use, now);
  const by = S.use.by[a.run] ??= { n: 0, usd: 0 }, old = (S.days[S.use.day] ??= {});
  for (const u of [S.use, a.use, by]) u.n = Math.max(0, u.n + n), u.usd = Math.max(0, u.usd + usd);
  old[a.run] = by.n;
  for (const d of Object.keys(S.days).sort().slice(0, -60)) delete S.days[d];
}
/** L: [{ t: 'week', pct: 42, resets: ms }], as the program itself reports it. */
export function quota(S, run, L, now = Date.now()) {
  S.quota[run] = L.filter((q) => Number.isFinite(q.pct)).map((q) => ({ t: q.t, pct: Math.round(q.pct * 10) / 10, resets: +q.resets || 0, at: now }));
}
/** Why somebody may not go on for now, or null. */
export function capped(S, a, now = Date.now()) {
  if (a.run === 'bot') return null;
  const { caps } = S, mine = roll(a.use, now), all = roll(S.use, now);
  if (caps.agent && mine.n >= caps.agent + mine.extra) return { k: 'agent', max: caps.agent + mine.extra };
  if (caps.day && all.n >= caps.day + all.extra) return { k: 'day', max: caps.day + all.extra };
  const q = caps.plan && !all.free[a.run] && (S.quota[a.run] || []).find((x) => x.pct >= caps.plan && (!x.resets || x.resets > now));
  return q ? { k: 'plan', max: caps.plan, t: q.t, resets: q.resets } : null;
}
/** More for today: as much again as the limit, as often as it takes to get past it. For a plan: today it doesn't count. */
export function allow(S, a, now = Date.now()) {
  S.use = roll(S.use, now);
  a.use = roll(a.use, now);
  for (let c; (c = capped(S, a, now));) {
    if (c.k === 'plan') S.use.free[a.run] = true;
    else {
      const u = c.k === 'agent' ? a.use : S.use, max = S.caps[c.k];
      u.extra += max * (Math.floor((u.n - max - u.extra) / max) + 1);
    }
  }
}
export const count = (n) => n >= 999500 ? `${+(n / 1e6).toFixed(1)} million` : n >= 1000 ? `${Math.round(n / 1000)},000` : String(n);
export function why(c, name, kind) {
  if (c.k === 'agent') return `${name} has reached your limit of ${count(c.max)} new tokens a day for one agent.`;
  if (c.k === 'day') return `The office has reached your limit of ${count(c.max)} new tokens a day for everybody together.`;
  return `${kind} has used ${c.max}% or more of what your plan gives you for ${c.t}, where you wanted to stop.`;
}

/** The use since last time, for programs that only say what a conversation came to so far.
 *  total and prev: { n, usd }; seen: what was counted while it went on; again: the conversation was picked up, so its total starts with old use */
export function since(total, prev, seen, again) {
  const more = prev && total.n >= prev.n && total.usd >= prev.usd;
  if (again) return { n: Math.min(seen, total.n), usd: more ? total.usd - prev.usd : total.n ? total.usd * Math.min(1, seen / total.n) : 0 };
  return more ? { n: total.n - prev.n, usd: total.usd - prev.usd } : total;
}
