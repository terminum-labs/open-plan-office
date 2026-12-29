// What is on somebody's screen: the program that fits the work, with the real command, file or page in it. Drawn at 1280 x 720; world.js scales it.
const UI = '"Schibsted Grotesk", sans-serif', MONO = 'ui-monospace, Menlo, Consolas, monospace', W = 1280, H = 720;
const CODE =
    /\.(m?[jt]sx?|c?js|py|rb|go|rs|java|kt|swift|c|cc|cpp|h|hpp|cs|php|sh|zsh|sql|css|scss|html?|vue|svelte|json|ya?ml|toml|xml|lock|env|gitignore|dockerfile)$/i,
  SHEET = /\.(csv|tsv|xlsx?|numbers)$/i;
/** Which program a piece of work belongs in. */
export const program = (v) =>
  !v
    ? 'none'
    : v.k === 'run'
    ? 'term'
    : v.k === 'search' || v.k === 'page'
    ? 'web'
    : v.k === 'find'
    ? 'find'
    : v.k === 'write' || v.k === 'edit' || v.k === 'read'
    ? SHEET.test(v.path || '') ? 'sheet' : CODE.test(v.path || '') || !/\./.test((v.path || '').split('/').pop()) ? 'code' : 'doc'
    : 'app';
const born = new Map(); // when a piece of work was first seen on a screen, so it is typed rather than appearing
const age = (v, t) => {
  if (!born.has(v.id)) {
    if (born.size > 600) born.clear();
    born.set(v.id, v.st === 'run' || v.fresh ? t : t - 99);
  }
  return t - born.get(v.id);
};
const KEY =
  /^(import|from|export|default|const|let|var|function|return|if|else|elif|for|while|in|of|new|class|extends|async|await|def|print|try|except|catch|finally|throw|raise|with|as|pass|and|or|not|is|None|True|False|true|false|null|undefined|self|this|type|interface|struct|enum|fn|func|pub|use|package|switch|case|break|continue|lambda|yield|SELECT|FROM|WHERE|JOIN|GROUP|ORDER|BY|INSERT|UPDATE|echo|do|done|then|fi)$/;
const paint = (g, line, x, y, room) => {
  let used = 0;
  for (const m of line.matchAll(/(\/\/.*|#(?!\w{3,8}\b).*|\/\*.*?\*\/)|(["'`])(?:\\.|(?!\2).)*\2?|[A-Za-z_$][\w$]*|\d[\d.]*|\s+|[^\w\s]/g)) {
    const w = m[0];
    if (used + w.length > room) break;
    g.fillStyle = m[1]
      ? '#7f8a80'
      : m[2]
      ? '#b9d08b'
      : /^\d/.test(w)
      ? '#e3b27a'
      : KEY.test(w)
      ? '#d99ab8'
      : /^[A-Za-z_$]/.test(w) && line[m.index + w.length] === '('
      ? '#8fc1e8'
      : /^\W/.test(w)
      ? '#a8a294'
      : '#e6e1d6';
    if (w.trim()) g.fillText(w, x + used * g.cw, y);
    used += w.length;
  }
};
const strip = (d) => String(d || '').split('\n').filter((l) => !/^(-|@@)/.test(l)).map((l) => l.slice(1));
const wrap = (g, t, w) => {
  const L = [];
  let l = '';
  for (const q of String(t).split(' ')) {
    if (l && g.measureText(l + q).width > w) {
      L.push(l);
      l = '';
    }
    l += q + ' ';
  }
  L.push(l);
  return L;
};
const row = (l, sep) => {
  const o = [];
  let c = '', q = false;
  for (const x of l) {
    if (x === '"') q = !q;
    else if (x === sep && !q) o.push(c), c = '';
    else c += x;
  }
  o.push(c);
  return o;
};
/* what a formula comes to: sums, the few common functions and plain arithmetic. Anything else stays as it was written */
export const reckon = (s, R, deep = 0) => {
  s = String(s ?? '').trim();
  if (s[0] !== '=' || deep > 20) return s;
  const cell = (c, r) => {
      const q = reckon(R[r - 1]?.[c.toUpperCase().charCodeAt(0) - 65] ?? '', R, deep + 1).replace(/[£$€,\s]/g, '');
      return q === '' ? null : /%$/.test(q) ? parseFloat(q) / 100 : Number(q);
    },
    T = s.slice(1).replace(/\$/g, '').match(/[A-Za-z]+\d+|[A-Za-z]+|\d*\.?\d+|[-+*/():,]/g) || [];
  if (T.join('') !== s.slice(1).replace(/[$\s]/g, '')) return s;
  let i = 0;
  const ref = (q) => q?.match(/^([A-Za-z])(\d+)$/),
    sum = () => {
      let x = mul();
      while (T[i] === '+' || T[i] === '-') x = T[i++] === '+' ? x + mul() : x - mul();
      return x;
    },
    mul = () => {
      let x = one();
      while (T[i] === '*' || T[i] === '/') x = T[i++] === '*' ? x * one() : x / one();
      return x;
    },
    one = () => {
      const q = T[i++];
      if (q === '-') return -one();
      if (q === '(') {
        const x = sum();
        return T[i++] === ')' ? x : NaN;
      }
      if (ref(q)) return cell(ref(q)[1], +ref(q)[2]) ?? 0;
      if (/^[\d.]/.test(q || '')) return +q;
      const F = { SUM: (L) => L.reduce((a, b) => a + b, 0), AVERAGE: (L) => L.reduce((a, b) => a + b, 0) / L.length, MIN: (L) => Math.min(...L), MAX: (L) => Math.max(...L), COUNT: (L) => L.length }[q?.toUpperCase()];
      if (!F || T[i++] !== '(') return NaN;
      const L = [];
      do {
        const a = ref(T[i]), b = T[i + 1] === ':' && ref(T[i + 2]);
        if (a && b) {
          i += 3;
          if (+b[2] - +a[2] > 5000) return NaN;
          for (let r = +a[2]; r <= +b[2]; r++) {
            for (let c = a[1].toUpperCase().charCodeAt(0); c <= b[1].toUpperCase().charCodeAt(0); c++) {
              const x = cell(String.fromCharCode(c), r);
              if (Number.isFinite(x)) L.push(x);
            }
          }
        } else L.push(sum());
      } while (T[i++] === ',');
      return T[i - 1] === ')' && L.length ? F(L) : NaN;
    },
    x = sum();
  return i === T.length && Number.isFinite(x) ? String(Math.round(x * 100) / 100) : s;
};
const base = (p) => String(p || '').split('/').pop();

/** m: { name, kind: [label, colour], st, title, ask, items, steps, at, now, talk, cwd } */
export function drawDesk(g, t, m) {
  const f = (s, k = 500, mono) => g.font = `${k} ${s}px ${mono ? MONO : UI}`,
    box = (x, y, w, h, r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();
    },
    text = (s, x, y, c, w) => {
      g.fillStyle = c;
      s = String(s);
      if (w && g.measureText(s).width > w) {
        while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -Math.max(1, s.length >> 5));
        s += '…';
      }
      g.fillText(s, x, y);
    };
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  // the desktop
  const hue = [...m.name].reduce((a, c) => a + c.charCodeAt(0) * 37, 0) % 5,
    sky = [['#2c3f4c', '#7d8f8a'], ['#3b3a4f', '#a48b86'], ['#28433f', '#8fa07c'], ['#47382f', '#b39a78'], ['#33404f', '#8a9ab0']][hue];
  const G = g.createLinearGradient(0, 0, W * .4, H);
  G.addColorStop(0, sky[0]);
  G.addColorStop(1, sky[1]);
  g.fillStyle = G;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffff0d';
  g.beginPath();
  g.moveTo(0, 520);
  g.bezierCurveTo(300, 380, 520, 640, 820, 500);
  g.bezierCurveTo(1000, 420, 1140, 470, W, 400);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fill();
  const v = m.items?.at(-1), P = program(v), now = new Date();
  g.fillStyle = '#12100ecc';
  g.fillRect(0, 0, W, 38);
  f(20, 700);
  text(
    { none: m.name, term: 'Terminal', web: 'Browser', find: 'Files', sheet: 'Sheets', code: 'Code', doc: 'Write', app: 'Tools' }[P],
    22,
    26,
    '#f4f0e8',
  );
  g.textAlign = 'right';
  f(19, 500);
  text(now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), W - 22, 26, '#f4f0e8');
  f(19, 700);
  text(m.kind[0], W - 92, 26, m.kind[1]);
  g.textAlign = 'left';

  if (P === 'none' || (m.st === 'free' && !m.talk && P !== 'none' && !v.keep && t - (m.since || 0) > 60)) {
    f(120, 600);
    g.textAlign = 'center';
    text(now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), W / 2, 350, '#fffffff0');
    f(30, 500);
    text(m.talk ? 'Listening' : now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 402, '#ffffffc8');
    g.textAlign = 'left';
  } else {
    const plan = m.steps?.length > 0 && m.st !== 'free', x = 34, y = 60, w = plan ? 890 : W - 68, h = H - 92, a = age(v, t);
    g.save();
    g.shadowColor = '#0009';
    g.shadowBlur = 34;
    g.shadowOffsetY = 12;
    box(x, y, w, h, 13, P === 'term' ? '#171614' : P === 'code' ? '#1e1d1a' : '#fbfaf7');
    g.restore();
    const dark = P === 'term' || P === 'code', bar = dark ? '#2a2825' : '#ebe7df', ink = dark ? '#d8d2c6' : '#2a2622';
    g.fillStyle = bar;
    g.beginPath();
    g.roundRect(x, y, w, 44, [13, 13, 0, 0]);
    g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = dark ? '#57534c' : '#c6bfb3';
      g.beginPath();
      g.arc(x + 24 + i * 22, y + 22, 7, 0, 7);
      g.fill();
    }
    f(19, 600);
    const name =
      { term: (m.cwd || 'office') + ' ', web: '', find: 'Search', sheet: base(v.path), code: base(v.path), doc: base(v.path), app: v.t }[P];
    if (P === 'web') {
      box(x + 100, y + 7, w - 130, 30, 9, '#fff');
      f(18, 500);
      text(v.url ? v.url.replace(/^https?:\/\/(www\.)?/, '') : 'Search: ' + (v.q || ''), x + 116, y + 28, '#6b645a', w - 170);
    } else text(name, x + 98, y + 29, ink, w - 240);
    if (v.st === 'run' && P !== 'web') {
      f(17, 500);
      g.textAlign = 'right';
      text(P === 'term' ? 'running' : v.k === 'read' ? 'reading' : 'editing', x + w - 20, y + 28, dark ? '#9cc3e6' : '#3f7fb5');
      g.textAlign = 'left';
    }
    g.save();
    g.beginPath();
    g.roundRect(x, y + 44, w, h - 44, [0, 0, 13, 13]);
    g.clip();
    const top = y + 44, high = h - 44;
    const typed = (n) => v.k === 'read' ? 1e9 : Math.floor(n * Math.min(1, a / Math.max(1, Math.min(7, n / 260))));

    if (P === 'term') {
      f(20, 500, 1);
      const cw = g.measureText('m').width, cols = Math.floor((w - 48) / cw), rows = Math.floor((high - 24) / 28), L = [];
      const push = (s, c) => {
        s = String(s).replace(/\t/g, '  ');
        do L.push([s.slice(0, cols), c]); while ((s = s.slice(cols)));
      };
      for (const i of m.items.filter((i) => i.k === 'run').slice(-5)) {
        const live = i === v, cmd = i.cmd || i.t || '', n = live ? Math.floor(a * 60) : 1e9;
        cmd.split('\n').slice(0, 14).forEach((l, k) => push((k ? '  ' : '$ ') + (live ? l.slice(0, Math.max(0, n)) : l), '#f4f0e8'));
        if (n > cmd.length) {
          for (const l of (i.out || '').trimEnd().split('\n').slice(-60)) {
            if (l || i.out) {
              push(l, /[✓✔]|\b(pass|passed|ok|success)\b/i.test(l) && !/fail/i.test(l) ? '#a5d3a0' : i.st === 'bad' || /\b(fail|failed|error)\b/i.test(l) ? '#f0a596' : '#aaa498');
            }
          }
        }
        push('', '');
      }
      if (v.st !== 'run') L[L.length - 1] = ['$ ', '#f4f0e8'];
      const S = L.slice(-rows);
      S.forEach(([s, c], i) => text(s, x + 24, top + 34 + i * 28, c));
      if (t % 1 < .55) {
        const last = S.at(-1);
        g.fillStyle = '#f4f0e8';
        g.fillRect(x + 24 + last[0].length * cw, top + 15 + (S.length - 1) * 28, cw, 24);
      }
    } else if (P === 'code') {
      const side = 210;
      g.fillStyle = '#191815';
      g.fillRect(x, top, side, high);
      f(17, 500);
      const files = [...new Set([...m.items].reverse().filter((i) => i.path).map((i) => i.path))].slice(0, 14);
      files.sort().forEach((p, i) => {
        if (p === v.path) box(x + 8, top + 12 + i * 32, side - 16, 30, 7, '#33302b');
        text(base(p), x + 20, top + 33 + i * 32, p === v.path ? '#f4f0e8' : '#9a9388', side - 36);
      });
      f(20, 500, 1);
      g.cw = g.measureText('m').width;
      const D = v.k === 'read' || !v.diff ? (v.text || '').split('\n').map((l) => ' ' + l) : v.diff.split('\n'),
        all = D.join('\n').length,
        n = typed(all),
        rows = Math.floor((high - 20) / 28),
        cols = Math.floor((w - side - 90) / g.cw);
      let used = 0, end = 0;
      for (const l of D) {
        if (used > n) break;
        used += l.length + 1;
        end++;
      }
      const from = v.k === 'read' ? Math.max(0, Math.min(D.length - rows, Math.floor(a * 5))) : Math.max(0, end - rows);
      let no = from + 1;
      D.slice(from, from + rows).forEach((l, i) => {
        if (from + i >= end && v.k !== 'read') return;
        const yy = top + 34 + i * 28, s = l[0], last = from + i === end - 1;
        if (s === '@') {
          text('⋯', x + side + 60, yy, '#7f7a70');
          return;
        }
        if (v.k === 'edit' && (s === '+' || s === '-')) {
          g.fillStyle = s === '+' ? '#2f4a33' : '#54302c';
          g.fillRect(x + side, yy - 21, w - side, 28);
        }
        g.textAlign = 'right';
        text(s === '-' ? '' : no++, x + side + 48, yy, '#6f6a60');
        g.textAlign = 'left';
        const body = l.slice(1).replace(/\t/g, '  '), cut = last && n < all ? body.slice(0, Math.max(0, body.length - (used - n))) : body;
        paint(g, cut, x + side + 66, yy, cols);
        if (last && v.k !== 'read' && t % 1 < .6) {
          g.fillStyle = '#f4f0e8';
          g.fillRect(x + side + 67 + Math.min(cut.length, cols) * g.cw, yy - 19, 2.5, 25);
        }
      });
    } else if (P === 'sheet') {
      const src = v.text || strip(v.diff).join('\n'),
        sep = /\.tsv$/i.test(v.path) ? '\t' : ',',
        R = src.split('\n').filter(Boolean).slice(0, 200).map((l) => row(l, sep)),
        cols = Math.min(8, Math.max(1, ...R.map((r) => r.length)));
      const n = Math.max(1, Math.floor(R.length * (v.k === 'read' ? 1 : Math.min(1, a / Math.min(6, .4 * R.length))))),
        rows = Math.floor((high - 74) / 34),
        from = Math.max(0, n - rows),
        cw = (w - 54) / cols;
      g.fillStyle = '#f1eee7';
      g.fillRect(x, top, w, 40);
      f(17, 500);
      text(R[n - 1]?.at(-1) || '', x + 66, top + 27, '#5d574d', w - 100);
      f(18, 700, 0);
      text('fx', x + 20, top + 27, '#9a9388');
      g.fillStyle = '#e9e5dc';
      g.fillRect(x, top + 40, w, 30);
      f(16, 600);
      for (let c = 0; c < cols; c++) text(String.fromCharCode(65 + c), x + 54 + c * cw + cw / 2 - 6, top + 61, '#8b857a');
      R.slice(from, Math.min(n, from + rows)).forEach((r, i) => {
        const yy = top + 70 + i * 34, no = from + i;
        g.fillStyle = '#e9e5dc';
        g.fillRect(x, yy, 54, 34);
        if (!no) {
          g.fillStyle = '#eef3ea';
          g.fillRect(x + 54, yy, w, 34);
        }
        f(16, 500);
        text(no + 1, x + 18, yy + 23, '#8b857a');
        f(18, no ? 500 : 700);
        r.slice(0, cols).forEach((s, c) => {
          s = reckon(s, R);
          const num = /^[£$€-]?[\d.,]+%?$/.test(s.trim());
          g.textAlign = num ? 'right' : 'left';
          text(s.trim(), x + 54 + c * cw + (num ? cw - 12 : 12), yy + 24, '#2a2622', cw - 20);
          g.textAlign = 'left';
        });
        g.fillStyle = '#e3ded4';
        g.fillRect(x, yy + 33, w, 1);
        if (no === n - 1 && v.k !== 'read') {
          g.strokeStyle = '#3f7fb5';
          g.lineWidth = 2.5;
          g.strokeRect(x + 55 + (cols - 1) * cw, yy, cw - 2, 33);
        }
      });
      g.fillStyle = '#e3ded4';
      for (let c = 0; c <= cols; c++) g.fillRect(x + 54 + c * cw, top + 40, 1, high);
    } else if (P === 'doc') {
      g.fillStyle = '#e6e2d9';
      g.fillRect(x, top, w, high);
      const pw = Math.min(760, w - 90), px = x + (w - pw) / 2;
      g.fillStyle = '#fff';
      g.fillRect(px, top + 20, pw, high);
      const src = v.text || strip(v.diff).join('\n'), n = typed(src.length), s = src.slice(0, n), L = [];
      for (const raw of s.split('\n')) {
        const h = raw.match(/^(#{1,4})\s+(.*)/),
          li = raw.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/), num = raw.match(/^\s*(\d+)[.)]\s/),
          clean = (q) => q.replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
        const z = h ? [34, 27, 23, 21][h[1].length - 1] : 20;
        f(z, h ? 700 : 500);
        if (!raw.trim()) {
          L.push(['', 20, 500, 0, 16]);
          continue;
        }
        if (/^\s*\|.*\|\s*$/.test(raw)) {
          if (/^[\s|:-]+$/.test(raw)) L.at(-1)?.[6] && (L.at(-1)[7] = true);
          else L.push(['', 19, 500, 0, 36, null, raw.trim().slice(1, -1).split('|').map((q) => clean(q.trim()))]);
          continue;
        }
        wrap(g, clean(h ? h[2] : li ? li[1] : raw), pw - 130 - (li ? 26 : 0)).forEach((q, i) =>
          L.push([q, z, h ? 700 : 500, li ? 26 : 0, z * 1.5, li && !i && (num ? num[1] + '.' : '•')])
        );
      }
      const still = v.st === 'ok' && !m.talk && (m.st === 'free' || m.st === 'done');
      let sum = 0, k = L.length;
      if (v.k === 'read') k = Math.min(L.length, 18 + Math.floor(a * 1.2));
      let from = k;
      /* done with it: back to the first page */
      if (still) {
        from = k = 0;
        while (k < L.length && sum < high - 62) sum += L[k++][4];
      } else while (from > 0 && sum + L[from - 1][4] < high - 70) sum += L[--from][4];
      let yy = top + 62;
      L.slice(from, k).forEach(([q, z, wgt, ind, hh, dot, cells, head], i, all) => {
        f(z, head ? 700 : wgt);
        yy += hh;
        if (cells) {
          const tw = (pw - 130) / cells.length;
          if (head) {
            g.fillStyle = '#efece5';
            g.fillRect(px + 65, yy - hh, pw - 130, hh);
          }
          g.strokeStyle = '#cfc9bd';
          g.lineWidth = 1.2;
          cells.forEach((s, c) => {
            g.strokeRect(px + 65 + c * tw, yy - hh, tw, hh);
            text(s, px + 76 + c * tw, yy - 12, '#26221e', tw - 20);
          });
          return;
        }
        text(q, px + 65 + ind, yy - z * .35, '#26221e');
        if (dot) text(dot, px + (dot === '•' ? 70 : 62), yy - z * .35, '#26221e');
        if (i === all.length - 1 && v.k !== 'read' && !still && t % 1 < .6) {
          g.fillRect(px + 66 + ind + g.measureText(q.trimEnd()).width, yy - z * 1.15, 2.5, z * 1.15);
        }
      });
    } else if (P === 'web') {
      const pw = w - 120;
      let yy = top + 52;
      f(28, 700);
      if (v.url) {
        text(v.t || v.url.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0], x + 60, yy, '#26221e', pw);
        yy += 14;
      } else {
        box(x + 60, top + 24, pw, 50, 25, '#f1eee7');
        f(21, 500);
        text(v.q || '', x + 86, top + 56, '#26221e', pw - 60);
        yy = top + 90;
      }
      if (v.st === 'run' && !v.out) {
        g.fillStyle = '#e6e2d9';
        for (let i = 0; i < 9; i++) g.fillRect(x + 60, yy + 22 + i * 38, pw * (.55 + (i * 37 % 40) / 100), 16);
        g.fillStyle = '#3f7fb5';
        g.fillRect(x, top, w * (1 - Math.exp(-a * .6)), 4);
      } else {
        const go = Math.max(0, a - 1.2) * 26;
        g.save();
        g.beginPath();
        g.rect(x, yy, w, H);
        g.clip();
        let y2 = yy + 34, i = 0;
        const paras = String(v.out || '').split('\n').map((l) => l.replace(/[#*`>]|\[|\]\([^)]*\)/g, '').trim()).filter(Boolean).slice(0, 60),
          full = [];
        for (const p of paras) {
          const link = !v.url && i++ % 2 === 0;
          f(link ? 23 : 20, link ? 700 : 500);
          for (const q of wrap(g, p.slice(0, 400), pw)) full.push([q, link]);
          full.push(['', 0]);
        }
        const over = Math.max(0, full.length * 29 - (high - 150)), s = Math.min(over, go);
        for (const [q, link] of full) {
          if (y2 - s > yy && y2 - s < H) {
            f(link ? 23 : 20, link ? 700 : 500);
            text(q, x + 60, y2 - s, link ? '#2f6da3' : '#3a352f');
          }
          y2 += q ? 29 : 16;
        }
        g.restore();
      }
    } else {
      f(26, 700);
      text(v.q ? `“${v.q}”` : v.t || (P === 'find' ? 'Looking through the files' : 'Working'), x + 40, top + 56, '#26221e', w - 80);
      f(18, 500, 1);
      const L = String(v.out || '').split('\n').filter(Boolean).slice(0, 17);
      if (!L.length) {
        f(20, 500);
        text(v.st === 'run' ? 'Working…' : v.st === 'bad' ? 'That didn’t work.' : 'Done.', x + 40, top + 100, '#8b857a');
      }
      L.slice(0, Math.floor(a * 14) + 1).forEach((l, i) => {
        if (i % 2 === 0) {
          g.fillStyle = '#f3f0ea';
          g.fillRect(x, top + 80 + i * 30, w, 30);
        }
        text(l, x + 40, top + 101 + i * 30, '#3a352f', w - 80);
      });
    }
    g.restore();
    if (plan) {
      const px = x + w + 20, pw = W - px - 26, L = m.steps, first = Math.max(0, Math.min(L.length - 11, m.at - 5));
      box(px, y, pw, Math.min(h, 74 + Math.min(11, L.length) * 50), 13, '#f6f1dcf5');
      f(20, 700);
      text('Plan', px + 20, y + 34, '#2a2622');
      f(18, 500);
      text(`${Math.min(m.at, L.length)} of ${L.length}`, px + pw - 78, y + 34, '#857d6b');
      L.slice(first, first + 11).forEach((s, i) => {
        const k = first + i, ok = k < m.at || m.st === 'done', on = k === m.at && !ok, yy = y + 76 + i * 50;
        g.strokeStyle = ok ? '#4f9a63' : on ? '#3f7fb5' : '#b9b09a';
        g.lineWidth = 2.5;
        g.beginPath();
        g.roundRect(px + 20, yy - 15, 18, 18, 5);
        ok ? (g.fillStyle = '#4f9a63', g.fill()) : g.stroke();
        if (ok) {
          g.strokeStyle = '#fff';
          g.beginPath();
          g.moveTo(px + 24, yy - 6);
          g.lineTo(px + 28, yy - 2);
          g.lineTo(px + 35, yy - 11);
          g.stroke();
        }
        f(18, on ? 700 : 500);
        wrap(g, s, pw - 66).slice(0, 2).forEach((q, j, all) =>
          text(j && all.length > 1 ? q : q, px + 50, yy + j * 21, ok ? '#857d6b' : '#2a2622', pw - 62)
        );
      });
    }
  }
  // what needs saying over the top of everything
  if (m.st === 'ask' && m.ask) {
    g.fillStyle = '#0a090888';
    g.fillRect(0, 38, W, H);
    const w = 760, x = (W - w) / 2;
    f(27, 600);
    const L = wrap(g, m.ask.q, w - 80).slice(0, 4),
      d = m.ask.d ? 1 : 0,
      h = 110 + L.length * 36 + d * 56 + m.ask.o.length * 58,
      y = Math.max(60, (H - h) / 2);
    box(x, y, w, h, 18, '#fbfaf7');
    text(m.name + ' needs you', x + 40, y + 50, '#c2622a');
    L.forEach((q, i) => text(q, x + 40, y + 92 + i * 36, '#26221e'));
    if (d) {
      box(x + 40, y + 74 + L.length * 36, w - 80, 46, 9, '#1e1d1a');
      f(18, 500, 1);
      text(m.ask.d.split('\n')[0], x + 56, y + 103 + L.length * 36, '#e6e1d6', w - 112);
    }
    m.ask.o.forEach((o, i) => {
      const yy = y + 84 + L.length * 36 + d * 56 + i * 58;
      box(x + 40, yy, w - 80, 48, 10, i ? '#ebe7df' : '#26221e');
      f(21, 600);
      text(`${i + 1}   ${o.t}`, x + 60, yy + 31, i ? '#26221e' : '#fbfaf7', w - 120);
    });
  } else if ((m.st === 'done' || m.st === 'err') && v) {
    box(W - 470, 56, 444, 82, 14, '#fbfaf7f7');
    g.fillStyle = m.st === 'err' ? '#c9463a' : '#4f9a63';
    g.beginPath();
    g.arc(W - 438, 97, 11, 0, 7);
    g.fill();
    f(20, 700);
    text(m.st === 'err' ? 'Stopped on a problem' : 'Finished', W - 412, 91, '#26221e');
    f(18, 500);
    text(m.title || '', W - 412, 117, '#6b645a', 370);
  } else if (m.st === 'work' && v && v.st !== 'run') {
    f(18, 600);
    const s = m.now || 'Thinking', w = Math.min(560, g.measureText(s).width + 70);
    box(W / 2 - w / 2, H - 52, w, 36, 18, '#12100ee6');
    for (let i = 0; i < 3; i++) {
      g.fillStyle = `rgba(156,195,230,${.35 + .65 * Math.max(0, Math.sin(t * 5 - i * .8))})`;
      g.beginPath();
      g.arc(W / 2 - w / 2 + 20 + i * 11, H - 34, 3.6, 0, 7);
      g.fill();
    }
    text(s, W / 2 - w / 2 + 56, H - 28, '#f4f0e8', w - 70);
  }
  return true;
}
