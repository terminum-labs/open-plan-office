// What an agent is doing, in one shape whichever program it runs on, so a screen in the room can show it.
// { id, k, t, st: 'run' | 'ok' | 'bad', cmd, out, path, diff, text, q, url }
//   k: run (a command), write, edit, read, find, search (the web), page (one web page), help (a helper of its own), other
const MAX = { out: 9000, text: 14000, diff: 14000 };
export const cut = (s, n) => {
  s = String(s ?? '');
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};
/* output is read from the end, files from the beginning */
export const tail = (s, n = MAX.out) => {
  s = String(s ?? '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/[^\n]*\r(?!\n)/g, '');
  return s.length > n ? '…' + s.slice(1 - n) : s;
};
export const body = (s) => cut(s, MAX.text);
/** The lines that changed, with two around them: ' same', '-old', '+new'. */
export function diff(a, b, most = MAX.diff) {
  const x = a ? String(a).split('\n') : [], y = b ? String(b).split('\n') : [];
  let s = 0, e = 0;
  while (s < x.length && s < y.length && x[s] === y[s]) s++;
  while (e < x.length - s && e < y.length - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++;
  return cut(
    [
      ...x.slice(Math.max(0, s - 2), s).map((l) => ' ' + l),
      ...x.slice(s, x.length - e).map((l) => '-' + l),
      ...y.slice(s, y.length - e).map((l) => '+' + l),
      ...x.slice(x.length - e, x.length - e + 2).map((l) => ' ' + l),
    ].join('\n'),
    most,
  );
}
export const added = (t, most = MAX.diff) => cut(String(t ?? '').replace(/\n$/, '').split('\n').map((l) => '+' + l).join('\n'), most);
export const hunks = (t, most = MAX.diff) =>
  cut(String(t ?? '').split('\n').filter((l, i, L) => l[0] !== '\\' && (L.findIndex((x) => x.startsWith('@@')) <= i || !/^(--- |\+\+\+ |diff |index )/.test(l))).join('\n').trimEnd(), most);
export const text = (c) =>
  typeof c === 'string'
    ? c
    : Array.isArray(c)
    ? c.map((x) => typeof x === 'string' ? x : x?.text ?? x?.content?.text ?? '').filter(Boolean).join('\n')
    : '';

/* ---- what a question about permission shows. It has to be what will happen, to the letter: what can't be seen is made visible, and what doesn't fit is said */
const MUCH = 60000;
/** Text as it really is: signs that are invisible, or that turn the order of the others around, are named; a gap that pushes the rest out of sight is counted. */
export const exact = (t) => {
  t = String(t ?? '').replace(/\r\n/g, '\n').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0\ufe00-\ufe0e\u{e0100}-\u{e01ef}]/gu, (c) => c === '\n' || c === '\t' ? c : `⟨U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}⟩`)
    .replace(/[^\S\n]{60,}/g, (x) => ` ⟨${x.length} spaces⟩ `).replace(/\n(?:[^\S\n]*\n){3,}/g, (x) => `\n⟨${x.split('\n').length - 2} empty lines⟩\n`);
  return t.length > MUCH ? `⟨Too long to show: ${(t.length - MUCH).toLocaleString('en')} more characters come after the end of this⟩\n${t.slice(0, MUCH)}` : t;
};
/** A list of words as a command, each one whole. */
export const command = (c) => Array.isArray(c) ? c.map((x) => /^[\w@%+=:,./-]+$/.test(x) ? x : `'${String(x).replace(/'/g, `'\\''`)}'`).join(' ') : String(c ?? '');
/** Everything in a request that hasn't been shown yet, so that nothing rides along unseen. */
export const besides = (o, shown = []) => {
  const L = Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => !shown.includes(k) && v !== undefined && v !== null && v !== '' && v !== false);
  return L.length ? `\n\nAlso in the request:\n${JSON.stringify(Object.fromEntries(L), null, 1)}` : '';
};
export const whole = { diff: (a, b) => diff(a, b, Infinity), added: (t) => added(t, Infinity), hunks: (t) => hunks(t, Infinity) };
/** Several changed files, each under its name. */
export const several = (L) => L.length > 1 ? L.map(([p, d]) => `@ ${p}\n${d}`).join('\n') : L[0]?.[1] || '';
