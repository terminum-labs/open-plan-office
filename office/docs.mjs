// Word, Excel and PowerPoint files as plain text, so they can be read in the office. They are zip files with XML inside; nothing is run or fetched.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { inflateRawSync } from 'node:zlib';
const MOST = 12e6, ALL = 4e7;
function unzip(b) {
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  const at = new Map();
  for (let i = 0, p = b.readUInt32LE(e + 16), n = b.readUInt16LE(e + 10); i < n && p + 46 <= b.length && b.readUInt32LE(p) === 0x02014b50; i++) {
    const l = b.readUInt16LE(p + 28);
    at.set(b.toString('utf8', p + 46, p + 46 + l), [b.readUInt16LE(p + 10), b.readUInt32LE(p + 20), b.readUInt32LE(p + 42)]);
    p += 46 + l + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  let left = ALL;
  return {
    names: [...at.keys()].slice(0, 5000),
    get(name) {
      const x = at.get(name);
      if (!x) return '';
      const [how, size, o] = x, from = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28), raw = b.subarray(from, from + size);
      const out = how === 8 ? inflateRawSync(raw, { maxOutputLength: MOST }) : raw;
      if ((left -= out.length) < 0) throw new Error('too much in it');
      return out.toString('utf8');
    },
  };
}
const plain = (t) =>
    t.replace(/&(lt|gt|quot|apos|amp|#x?[0-9a-f]+);/gi, (m, k) =>
      ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[k] ?? (() => {
        const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
      })()),
  all = (x, tag) => x.match(new RegExp(`<${tag}(?: [^>]*)?>[\\s\\S]*?</${tag}>`, 'g')) || [];
/* one paragraph of a Word file */
function para(p) {
  let t = '';
  for (const r of all(p, 'w:r')) {
    const s = plain((r.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>|<w:tab\/>|<w:br[^>]*\/>/g) || []).map((x) => x.startsWith('<w:t>') || x.startsWith('<w:t ') ? x.replace(/<[^>]+>/g, '') : ' ').join(''));
    const bold = /<w:b(?: w:val="(?:1|true)")?\/>/.test(r) && s.trim();
    t += bold ? s.replace(/^(\s*)([\s\S]*?)(\s*)$/, '$1**$2**$3') : s;
  }
  t = t.replace(/\*\*(\s*)\*\*/g, '$1').trim();
  const style = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1] || '', h = /^heading ?([1-6])$/i.exec(style)?.[1] || (/^title$/i.test(style) ? 1 : 0);
  if (!t) return '';
  return h ? '#'.repeat(Math.min(3, +h)) + ' ' + t.replace(/\*\*/g, '') : /<w:numPr>/.test(p) || /^List/i.test(style) ? (/Number/i.test(style) ? '1. ' : '- ') + t : t;
}
const row = (c) => `| ${c.map((x) => x.replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ')).join(' | ')} |`;
function word(z) {
  const x = z.get('word/document.xml'), out = [];
  for (const b of x.match(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p(?: [^>]*)?>[\s\S]*?<\/w:p>/g) || []) {
    if (!b.startsWith('<w:tbl>')) {
      const t = para(b), was = out.at(-1), item = (s) => /^(- |1\. )/.test(s || '');
      if (t && item(t) && item(was?.split('\n').at(-1))) out[out.length - 1] += '\n' + t;
      else if (t) out.push(t);
      continue;
    }
    const R = all(b, 'w:tr').map((r) => all(r, 'w:tc').map((c) => all(c, 'w:p').map((p) => para(p).replace(/^#+ |\*\*/g, '')).filter(Boolean).join(' ')));
    if (R.length) out.push([row(R[0]), row(R[0].map(() => '---')), ...R.slice(1).map(row)].join('\n'));
  }
  return out.join('\n\n');
}
function sheet(z) {
  const S = all(z.get('xl/sharedStrings.xml'), 'si').map((s) => plain((s.match(/<t(?: [^>]*)?>[^<]*<\/t>/g) || []).map((t) => t.replace(/<[^>]+>/g, '')).join(''))),
    first = z.names.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0])[0];
  const col = (r) => [...r].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  let room = 2e6; // one long text can stand in many cells
  return all(z.get(first), 'row').slice(0, 500).map((r) => {
    const out = [];
    for (const m of r.matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const at = col(/r="([A-Z]+)/.exec(m[1])?.[1] || 'A'), kind = /t="(\w+)"/.exec(m[1])?.[1], v = /<v>([^<]*)<\/v>/.exec(m[2] || '')?.[1], f = /<f[^>]*>([^<]*)<\/f>/.exec(m[2] || '')?.[1];
      if (at > 60) continue;
      out[at] = kind === 's' ? S[+v] ?? '' : kind === 'inlineStr' ? plain((m[2].match(/<t(?: [^>]*)?>[^<]*<\/t>/g) || []).map((t) => t.replace(/<[^>]+>/g, '')).join('')) : v ? plain(v) : f ? '=' + plain(f) : '';
    }
    if ((room -= out.reduce((n, c) => n + (c?.length || 0), 0)) < 0) throw new Error('too much in it');
    return Array.from(out, (c) => c ?? '');
  });
}
function slides(z) {
  return z.names.filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]).map((n, i) => {
    const L = all(z.get(n), 'a:p').map((p) => plain((p.match(/<a:t>[^<]*<\/a:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, '')).join('')).trim()).filter(Boolean);
    return `## ${i + 1}. ${L[0] || 'Slide'}\n${L.slice(1).map((t) => '- ' + t).join('\n')}`;
  }).join('\n\n');
}
export const OFFICE = /\.(docx|xlsx|pptx)$/i;
function read(name, b) {
  try {
    const z = unzip(b), k = name.toLowerCase().match(OFFICE)?.[1];
    if (k === 'xlsx') return { rows: sheet(z) };
    const text = k === 'docx' ? word(z) : k === 'pptx' ? slides(z) : '';
    return text ? { text } : null;
  } catch {
    return null;
  }
}
const ME = 'open-plan-docs';
/** { text } in markdown, or { rows } of a table, or null when it can't be read. Somebody else may have made the file so that reading it never
    ends, so it is read beside the office and given up after a few seconds: the office itself never waits for it. */
export const readDoc = (name, b, ms = 4000) =>
  new Promise((ok) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { [ME]: name, b }, env: {}, resourceLimits: { maxOldGenerationSizeMb: 256 } }), end = (v) => {
      clearTimeout(t);
      ok(v);
      w.terminate();
    }, t = setTimeout(() => end(null), ms);
    w.once('message', end).once('error', () => end(null)).once('exit', () => end(null));
  });
if (!isMainThread && workerData?.[ME]) parentPort.postMessage(read(workerData[ME], Buffer.from(workerData.b)));
export const csv = (rows) => rows.map((r) => r.map((c) => /[",\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n');
