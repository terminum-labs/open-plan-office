// Text people read: a safe slice of markdown, and work as it is shown in a conversation.
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inline = (t) => {
  const keep = [], hold = (h) => `\u0001${keep.push(h) - 1}\u0002`;
  t = esc(t.replace(/[\u0001\u0002]/g, ''))
    .replace(/`([^`\n]+)`/g, (_, c) => hold(`<code class="in">${c}</code>`))
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s\u0001\u0002]+)\)/g, (_, a, u) => hold(`<a href="${u}" target="_blank" rel="noreferrer noopener">${a}</a>`))
    .replace(
      /(^|[\s(])(https?:\/\/[^\s<)\u0001\u0002]+[^\s<).,;:!?\u0001\u0002])/g,
      (_, s, u) => s + hold(`<a href="${u}" target="_blank" rel="noreferrer noopener">${u.replace(/^https?:\/\/(www\.)?/, '')}</a>`),
    )
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,;:!?]|$)/g, '$1<em>$2</em>').replace(
      /~~([^~\n]+)~~/g,
      '<del>$1</del>',
    );
  for (let i = 0; i < 3; i++) t = t.replace(/\u0001(\d+)\u0002/g, (_, n) => keep[n]);
  return t;
};
export const block = (code, lang = '') =>
  `<figure class="code"><figcaption><span>${esc(lang || 'Text')}</span><button type="button" data-clip="1">Copy</button></figcaption><pre>${
    esc(code)
  }</pre></figure>`;
export function md(src) {
  const L = String(src).replace(/\r/g, '').split('\n'), out = [];
  let i = 0;
  const list = (ind) => {
    const first = L[i].match(/^(\s*)([-*+•]|\d+[.)])\s+/), num = /\d/.test(first[2]), items = [];
    while (i < L.length) {
      const m = L[i].match(/^(\s*)([-*+•]|\d+[.)])\s+(.*)/);
      if (!m) {
        if (L[i].trim() && /^\s{2,}/.test(L[i]) && items.length) {
          items[items.length - 1] += '<br>' + inline(L[i++].trim());
          continue;
        }
        if (!L[i].trim() && /^\s*([-*+•]|\d+[.)])\s+/.test(L[i + 1] || '')) {
          i++;
          continue;
        }
        break;
      }
      if (m[1].length < ind || (m[1].length === ind && /\d/.test(m[2]) !== num)) break;
      if (m[1].length > ind + 1 && items.length) {
        items[items.length - 1] += list(m[1].length);
        continue;
      }
      const box = m[3].match(/^\[([ xX])\]\s+(.*)/);
      items.push(box ? `<span class="tick${box[1] === ' ' ? '' : ' on'}"></span>${inline(box[2])}` : inline(m[3]));
      i++;
    }
    return `<${num ? `ol start="${parseInt(first[2])}"` : 'ul'}>${items.map((x) => `<li>${x}</li>`).join('')}</${num ? 'ol' : 'ul'}>`;
  };
  while (i < L.length) {
    const l = L[i], fence = l.match(/^\s*(```+|~~~+)\s*([\w+.#-]*)/);
    if (fence) {
      const b = [];
      i++;
      while (i < L.length && !L[i].trim().startsWith(fence[1])) b.push(L[i++]);
      i++;
      out.push(block(b.join('\n'), fence[2]));
    } else if (!l.trim()) i++;
    else if (/^#{1,6}\s/.test(l)) {
      const n = l.match(/^#+/)[0].length;
      out.push(`<h${Math.min(6, n + 2)}>${inline(l.replace(/^#+\s+/, ''))}</h${Math.min(6, n + 2)}>`);
      i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) out.push('<hr>'), i++;
    else if (/^\s*>/.test(l)) {
      const b = [];
      while (i < L.length && /^\s*>/.test(L[i])) b.push(L[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${md(b.join('\n'))}</blockquote>`);
    } else if (/\|/.test(l) && /^\s*\|?\s*:?-{2,}/.test(L[i + 1] || '')) {
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim())), head = cells(l), rows = [];
      i += 2;
      while (i < L.length && /\|/.test(L[i])) rows.push(cells(L[i++]));
      out.push(
        `<div class="table"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${
          rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')
        }</tbody></table></div>`,
      );
    } else if (/^(\s*)([-*+•]|\d+[.)])\s+/.test(l)) out.push(list(l.match(/^\s*/)[0].length));
    else {
      const b = [];
      while (i < L.length && L[i].trim() && !/^\s*(```|~~~|#{1,6}\s|>|([-*+•]|\d+[.)])\s)/.test(L[i])) b.push(inline(L[i++].trim()));
      if (!b.length) b.push(inline(L[i++]));
      out.push(`<p>${b.join('<br>')}</p>`);
    }
  }
  return out.join('');
}

// ---- work
const base = (p) => String(p || '').split('/').pop(), s = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const doing = (v) =>
  ({
    run: v.t || v.cmd,
    write: (v.st === 'run' ? 'Writing ' : 'Wrote ') + base(v.path),
    edit: (v.st === 'run' ? 'Editing ' : 'Edited ') + base(v.path),
    read: (v.st === 'run' ? 'Reading ' : 'Read ') + base(v.path),
    find: v.q ? `Looked for ${v.q}` : v.t || v.cmd || 'Looked through the files',
    search: `Searched the web for ${v.q || 'something'}`,
    page: `Opened ${String(v.url || 'a web page').replace(/^https?:\/\/(www\.)?/, '')}`,
    help: v.t || 'Asked a helper',
  })[v.k] || v.t || 'Used a tool';
/** One line for a whole run of steps: "Ran 4 commands, edited 2 files". */
export function summary(L) {
  const c = (k) => L.filter((v) => k.includes(v.k)).length,
    files = (k) => new Set(L.filter((v) => v.k === k).map((v) => v.path)).size,
    wrote = files('write'),
    edited = new Set(L.filter((v) => v.k === 'edit' && !L.some((x) => x.k === 'write' && x.path === v.path)).map((v) => v.path)).size;
  const P = [
    wrote && `wrote ${s(wrote, 'file')}`,
    edited && `edited ${s(edited, 'file')}`,
    c('run') && `ran ${s(c('run'), 'command')}`,
    c('read') && `read ${s(files('read'), 'file')}`,
    c('find') && 'looked through files',
    (c('search') || c('page')) && `looked at the web`,
    c('help') && `used ${s(c('help'), 'helper')}`,
    c('other') && `used ${s(c('other'), 'tool')}`,
  ].filter(Boolean);
  const t = P.slice(0, 3).join(', ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export const diffHtml = (d, path) =>
  `<pre class="diff${/\.(md|txt|markdown|rst|html)$/i.test(path || '') ? ' doc' : ''}">${
    String(d || '').split('\n').map((l) =>
      `<span class="${l[0] === '+' ? 'add' : l[0] === '-' ? 'del' : l[0] === '@' ? 'gap' : ''}">${l.startsWith('@ ') ? esc(l.slice(2)) : l[0] === '@' ? '⋯' : esc(l) || ' '}</span>`
    ).join('')
  }</pre>`;
const ICON = {
  run: '<path d="M4 6l4 4-4 4M10 14h6"/>',
  write: '<path d="M5 3h7l3 3v11H5zM8 10h4M8 13h4"/>',
  edit: '<path d="M4 16l1-4 8-8 3 3-8 8z"/>',
  read: '<path d="M5 3h7l3 3v11H5zM12 3v3h3"/>',
  find: '<circle cx="9" cy="9" r="5"/><path d="M13 13l4 4"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c-5 5-5 9 0 14M10 3c5 5 5 9 0 14"/>',
  page: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c-5 5-5 9 0 14M10 3c5 5 5 9 0 14"/>',
  help: '<circle cx="10" cy="7" r="3"/><path d="M4 17c0-4 12-4 12 0"/>',
  other: '<path d="M10 3v4M10 13v4M3 10h4M13 10h4"/><circle cx="10" cy="10" r="3"/>',
};
export const icon = (k) =>
  `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${
    ICON[k] || ICON.other
  }</svg>`;
/** One step, closed until you open it. */
export function step(v, open) {
  const body = v.k === 'run'
    ? `<pre class="term">$ ${esc(v.cmd || '')}${v.out ? '\n' + esc(v.out) : ''}</pre>`
    : v.diff
    ? diffHtml(v.diff, v.path)
    : v.text
    ? `<pre>${esc(v.text)}</pre>`
    : v.out
    ? `<pre>${esc(v.out)}</pre>`
    : '';
  return `<div class="step ${v.st}"><button type="button" data-step="${esc(v.id)}" aria-expanded="${!!open}" ${body ? '' : 'disabled'}>${
    icon(v.k)
  }<span>${esc(doing(v))}</span>${
    v.st === 'run' ? '<i class="spin" role="img" aria-label="Running"></i>' : v.st === 'bad' ? '<em>Didn’t work</em>' : ''
  }</button>${open && body ? body : ''}</div>`;
}
