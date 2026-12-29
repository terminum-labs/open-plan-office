// Listens to you. The browser turns speech into text; this decides when you have finished, keeps what you typed before, and puts right the names a recogniser can't know.
const TERMS = [[/\b(?:cloud|clod|clawed|claud|clyde|clause) code\b/gi, 'Claude Code'], [/\bco[ -]dex\b/gi, 'Codex'], [/\bgro(?:ck|c|kk)\b/gi, 'Grok']],
  WORDS = ['Claude Code', 'Codex', 'Grok', 'Devin', 'Copilot', 'Gemini', 'GitHub'],
  has = (t, w) => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(t);
export const tidy = (t) => TERMS.reduce((t, [a, b]) => t.replace(a, b), t).replace(/\s+/g, ' ').trim();
/** Of the ways it may have been meant, the first one with a name in it, or else the most likely one. */
export const best = (R, names = []) => {
  const L = [...R], w = [...names, ...WORDS];
  return (L.find((x) => w.some((n) => has(tidy(x.transcript), n))) || L[0])?.transcript || '';
};
/** Nobody can say “@”: whoever is named in the room is meant. */
export const atNames = (t, names) => {
  if (/@/.test(t)) return t;
  const L = names.filter((n) => has(t, n));
  if (L.length) return L.reduce((t, n) => t.replace(new RegExp(`(^|[^\\p{L}\\p{N}])(${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}\\p{N}])`, 'iu'), '$1@$2'), t);
  return /\b(everyone|everybody|all of you|you all|you guys|team|folks)\b/i.test(t) ? '@everyone ' + t : t;
};
export const PAUSE = 2500;
const WHY = {
  'not-allowed': 'Allow the microphone for this page in your browser, then try again.',
  'audio-capture': 'I can’t find a microphone.',
  network: 'This browser can’t turn speech into text here. Chrome and Safari can. Or press your Mac’s dictation key in the text box.',
  'language-not-supported': 'This browser can’t turn that language into text. Choose another under Voices.',
};
WHY['service-not-allowed'] = WHY.network;
/** on: text(t) as you speak, problem(t), and once end({ text, heard, sure, quiet }). sure is false when the browser itself was in doubt. */
export function ears({ Rec, lang, names = [], before = '', on, pause = PAUSE, patience = 9000 }) {
  let kept = '', now = '', low = 1, rec = null, over = false, closing = false, timer = 0, empty = 0, quiet = false;
  const all = () => tidy([kept, now].filter(Boolean).join(' ')), full = () => [before.trim(), all()].filter(Boolean).join(' '),
    end = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      on.end({ text: full(), heard: !!all(), sure: low >= .6, quiet });
    },
    finish = () => {
      if (closing || over) return;
      closing = true;
      clearTimeout(timer);
      /* the last words may still be on their way */
      timer = setTimeout(end, 1500);
      try {
        rec.stop();
      } catch {
        end();
      }
    },
    later = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(finish, ms);
    },
    begin = () => {
      rec = new Rec();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 4;
      rec.onresult = (e) => {
        if (over) return;
        const L = [...e.results];
        now = L.map((r) => best(r, names).trim()).filter(Boolean).join(' ');
        for (const r of L) if (r.isFinal && r[0].confidence > 0) low = Math.min(low, r[0].confidence);
        empty = 0;
        on.text(full());
        if (!closing) later(pause);
      };
      rec.onerror = (e) => {
        if (over || e.error === 'no-speech' || e.error === 'aborted') return;
        quiet = true;
        on.problem(WHY[e.error] || 'The microphone stopped. Try again.');
        end();
      };
      /* some browsers stop by themselves after a while; you decide when you have finished */
      rec.onend = () => {
        if (over) return;
        kept = all();
        now = '';
        if (closing || ++empty > 3) return end();
        begin();
      };
      rec.start();
    };
  begin();
  later(patience);
  return {
    finish,
    /** Stops at once and leaves the text as it is. */
    drop() {
      over = true;
      clearTimeout(timer);
      try {
        rec.abort();
      } catch {}
    },
  };
}
