// How people sound. Speech starts with the first sentence while the rest is still being written; one person speaks at a time, louder when near, from the side they stand on.
import { HOST } from './host.js';
import { SAID, said } from './said.js';
export const ENGINES = {
  ...(HOST && { said: ['Ready-made voices', 'What the practice agents say, recorded with Kokoro. They speak at once.'] }),
  /* not on the public page: it would bring in code and files from other companies */
  ...(!HOST && { kokoro: ['Kokoro', 'Free, and what people say never leaves this computer. A download of 100 to 340 MB, once.'] }),
  eleven: ['ElevenLabs', 'The most lifelike. About 4 cents for 1,000 characters, roughly a minute of speech. Needs your own key.'],
  grok: ['Grok voices', 'From xAI, about 1.5 cents for 1,000 characters. Needs an xAI API key; your Grok sign-in isn’t enough.'],
  mac: ['This computer’s voices', 'Nothing to set up, but they sound like a computer.'],
};
const KOKORO = [
    ['af_heart', 'f', 'Heart'],
    ['af_bella', 'f', 'Bella'],
    ['bf_emma', 'f', 'Emma'],
    ['af_nova', 'f', 'Nova'],
    ['bf_lily', 'f', 'Lily'],
    ['af_sky', 'f', 'Sky'],
    ['af_sarah', 'f', 'Sarah'],
    ['am_michael', 'm', 'Michael'],
    ['am_fenrir', 'm', 'Fenrir'],
    ['am_puck', 'm', 'Puck'],
    ['am_eric', 'm', 'Eric'],
    ['am_liam', 'm', 'Liam'],
    ['bm_daniel', 'm', 'Daniel'],
    ['bm_george', 'm', 'George'],
  ].map(([id, sex, name]) => ({ id, sex, name })),
  ODD =
    /(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Zarvox|Junior|Ralph|Kathy|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)/i,
  FEM =
    /Samantha|Karen|Moira|Tessa|Fiona|Serena|Kate|Martha|Catherine|Susan|Zira|Hazel|Female|Allison|Ava|Victoria|Veena|Isha|Matilda|Stephanie|Nicky|Libby|Sonia|Jenny|Aria/i,
  MAL = /Daniel|Alex|Oliver|Arthur|Gordon|Aaron|Rishi|Tom|David|Mark|George|Male|Lee|Guy|Ryan/i;
/* how it should be read out, where that differs from how it is written: files, symbols, versions */
const EXT = { py: 'pie', js: 'J S', ts: 'T S', md: 'M D', csv: 'C S V', json: 'jason', html: 'H T M L', css: 'C S S', txt: 'text', sh: 'S H', yml: 'yammel', yaml: 'yammel', mjs: 'M J S', tsx: 'T S X', jsx: 'J S X', sql: 'sequel', pdf: 'P D F', png: 'P N G', xlsx: 'Excel' };
export const aloud = (t) =>
  t.replace(/\bREADME(\.md)?\b/g, 'read-me')
    .replace(/(?:[\w@~.-]+\/)+([\w-]+\.\w{1,5})\b/g, '$1')
    .replace(/\b([\w-]+)\.(py|m?js|tsx?|jsx|md|csv|json|html|css|txt|sh|ya?ml|sql|pdf|png|xlsx)\b/g, (_, n, x) => `${n.replace(/[_-]+/g, ' ')} dot ${EXT[x] || x}`)
    .replace(/\b(\w+)\(\)/g, '$1').replace(/([a-z])([A-Z][a-z])/g, '$1 $2').replace(/(\w)_(?=\w)/g, '$1 ')
    .replace(/\s*[—–]\s*/g, ', ').replace(/\s*→\s*/g, ' to ').replace(/(\d)\s*-\s*(\d)/g, '$1 to $2').replace(/\be\.g\./g, 'for example').replace(/\bi\.e\./g, 'that is')
    .replace(/\s*&\s*/g, ' and ').replace(/(\d)x\b/g, '$1 times').replace(/~(?=\d)/g, 'about ').replace(/[“”"()\[\]{}<>|]/g, ' ').replace(/\s+/g, ' ').trim();
export const plain = (t) =>
  t.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, 'a link').replace(
    /^\s*(?:[-*•]|\d+\.)\s+/gm,
    '',
  ).replace(/[`*#_]{1,3}/g, '').replace(/\s+/g, ' ').trim();
/* the part that is said: up to the line with --- , and not what is addressed to a coworker */
const LISTED = /^\s*(?:[-*•](?:\s|$)|\d+[.)](?:\s|$)|#{1,6}(?:\s|$)|\|)/;
export const spoken = (t) => {
  const L = t.split(/^---\s*$/m)[0].split('\n').filter((l) => !/^@\w/.test(l)), first = L.find((l) => l.trim());
  /* lists, headings and tables after the first words are for reading; the sentences round them are still said */
  let list = false;
  return plain((!first || LISTED.test(first) ? L : L.filter((l) => {
    if (LISTED.test(l)) return list = true, false;
    if (list && /^\s+\S/.test(l)) return false;
    return list = false, true;
  })).join('\n'));
};
/* the public page: recorded lines, ready at once */
const READY = SAID.map(([id, sex, name]) => ({ id, sex, name }));
export function makeVoice({ world, on, bubble, fetchSpeech, problem, silent }) {
  const synth = window.speechSynthesis, V = { engine: HOST ? 'said' : 'mac', list: [], load: null, gpu: false, base: '' };
  let mac = [], ctx = null, open = false, now = null, line = [], worker = null, n = 0, told = false, echo = null, main = null;
  const wait = new Map(), hash = (s) => [...s].reduce((h, c) => h * 31 + c.charCodeAt(0) | 0, 7) >>> 0;
  const loadMac = () => {
    mac = (synth?.getVoices() || []).filter((v) => /^en/i.test(v.lang) && !ODD.test(v.name));
  };
  loadMac();
  synth?.addEventListener?.('voiceschanged', loadMac);
  const unlock = () => {
    open = true;
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      /* the room answers: a short, soft echo off brick, glass and oak, stronger the further away somebody is */
      const n = Math.floor(ctx.sampleRate * .55), b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const x = b.getChannelData(c);
        let l = 0;
        for (let i = 0; i < n; i++) {
          const t = i / ctx.sampleRate, dull = Math.min(.9, .35 + t * 1.6);
          l = l * dull + (Math.random() * 2 - 1) * (1 - dull);
          x[i] = i < ctx.sampleRate * .007 ? 0 : l * Math.exp(-t * 11) * (1 + 2.2 * (Math.random() < .004 ? 1 : 0) * Math.exp(-t * 30));
        }
      }
      echo = ctx.createConvolver();
      echo.buffer = b;
      main = ctx.createGain();
      main.connect(ctx.destination);
      echo.connect(main);
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  /* where everything said comes together, for filming */
  V.tap = () => ctx && { C: ctx, out: main };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);
  const sexOf = (a) => /Female/.test(a.body) ? 'f' : 'm',
    of = (a) => {
      const L = V.engine === 'said' ? READY : V.engine === 'kokoro' ? KOKORO : V.list;
      if (a.voice && L.some((v) => v.id === a.voice)) return a.voice;
      const fit = L.filter((v) => v.sex === sexOf(a)), M = fit.length ? fit : L;
      return M.length ? M[(+a.id.replace(/\D/g, '') || hash(a.id)) % M.length].id : null;
    };
  const kok = (msg) => {
    if (!worker) {
      worker = new Worker(new URL('./kokoro.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: d }) => {
        if (d.load != null) {
          V.load = d.load;
          on();
        } else if (d.ready) {
          V.load = 1;
          V.ready = true;
          on();
        } else {
          const w = wait.get(d.id);
          wait.delete(d.id);
          if (d.error) {
            if (!w) {
              V.begun = false;
              V.load = null;
              V.fail = d.error;
              on();
            } else w.no(new Error(d.error));
          } else w?.ok(d);
        }
      };
      worker.onerror = (e) => {
        V.begun = false;
        V.load = null;
        V.fail = e.message || 'It could not start.';
        for (const w of wait.values()) w.no(new Error(V.fail));
        wait.clear();
        on();
      };
    }
    worker.postMessage({ gpu: V.gpu, base: V.base, ...msg });
  };
  V.start = () => {
    if (V.ready || V.begun) return;
    V.begun = true;
    V.load = V.load ?? 0;
    V.fail = '';
    kok({ start: true });
    on();
  };
  /* turns a sentence into sound, ahead of time */
  const get = async (a, text) => {
    const v = of(a);
    if (!v) return null;
    if (V.engine === 'kokoro') {
      /* still warming up: a few seconds late is better than not at all */
      for (let i = 0; i < 60 && V.begun && !V.ready; i++) await new Promise((ok) => setTimeout(ok, 100));
      if (!V.ready) return null;
      const d = await new Promise((ok, no) => {
          const id = ++n;
          wait.set(id, { ok, no });
          kok({ id, text: aloud(text), voice: v, speed: .97 + (hash(a.id) % 5) * .015 });
        }),
        b = ctx.createBuffer(1, d.pcm.length, d.rate);
      b.copyToChannel(d.pcm, 0);
      return b;
    }
    if (V.engine === 'said') {
      const b = await said(v, text);
      return b && ctx.decodeAudioData(b);
    }
    return ctx.decodeAudioData(await fetchSpeech(aloud(text), v));
  };
  /* loudness fifty times a second, so the mouth can follow it */
  const envelope = (b) => {
    const x = b.getChannelData(0), n = Math.floor(b.sampleRate / 50), out = [];
    let top = 1e-4;
    for (let i = 0; i < x.length; i += n) {
      let e = 0;
      for (let j = i; j < Math.min(x.length, i + n); j += 4) e += x[j] * x[j];
      e = Math.sqrt(e / (n / 4));
      top = Math.max(top, e);
      out.push(e);
    }
    return out.map((e) => Math.min(1, e / top * 1.5));
  };
  const loud = (d) => Math.max(.06, Math.min(1, 1.5 / (1 + d * .45)));
  async function play(job, item) {
    const a = job.a, [d, pan] = world().ear(a.id), quiet = !V.on || V.hush || !open || d > 14;
    bubble(a, item.t);
    if (!quiet && V.engine !== 'mac') {
      let b = null;
      try {
        b = await item.sound;
      } catch (e) {
        if (!told) {
          told = true;
          problem(e.message);
        }
      }
      if (job.over) return;
      if (b) {
        const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createPanner(), f = ctx.createBiquadFilter(), w = ctx.createGain();
        s.buffer = b;
        g.gain.value = loud(d) * 1.25;
        /* where they are, as two ears would hear it */
        p.panningModel = 'HRTF';
        p.rolloffFactor = 0;
        p.positionX.value = pan;
        p.positionZ.value = -Math.sqrt(1 - pan * pan);
        f.type = 'lowpass';
        f.frequency.value = Math.max(3200, 15000 - d * 1300);
        w.gain.value = Math.min(.5, .1 + d * .055);
        s.connect(g).connect(f).connect(p).connect(main);
        f.connect(w).connect(echo);
        job.src = s;
        const len = world().say(a.id, item.t, 1, b.duration, envelope(b));
        bubble(a, item.t, len);
        return new Promise((ok) => {
          /* a breath between sentences, longer after a question or a full stop than after a short aside */
          s.onended = () => job.t = setTimeout(ok, /\?["”’)]?$/.test(item.t) ? 260 : item.t.length < 22 ? 90 : 150);
          s.start();
        });
      }
    }
    if (!quiet && V.engine !== 'mac') silent?.();
    const len = world().say(a.id, item.t, 1.02);
    bubble(a, item.t, len);
    if (quiet || !synth || V.engine !== 'mac') return new Promise((ok) => job.t = setTimeout(ok, len * 1000 + 150));
    return new Promise((ok) => {
      const u = new SpeechSynthesisUtterance(item.t),
        L = mac.filter((v) => (sexOf(a) === 'f' ? FEM : MAL).test(v.name)),
        M = L.length ? L : mac,
        h = hash(a.id);
      if (M.length) u.voice = M[h % M.length];
      u.pitch = .88 + h % 7 * .04;
      u.rate = 1.06;
      u.volume = loud(d);
      job.u = u;
      u.onend = u.onerror = ok;
      job.t = setTimeout(ok, len * 1600 + 4000);
      synth.speak(u);
    });
  }
  async function run(job) {
    now = job;
    for (;;) {
      const it = job.q.shift();
      if (!it) {
        if (job.done) break;
        await new Promise((ok) => job.wake = ok);
        if (job.over) return;
        continue;
      }
      await play(job, it);
      clearTimeout(job.t);
      if (job.over) return;
    }
    end(job);
  }
  function end(job) {
    if (job.over) return;
    job.over = true;
    world().hush(job.a.id);
    if (now === job) now = null;
    job.then?.();
    const nx = line.shift();
    if (nx && !now) run(nx);
  }
  function stopNow() {
    const j = now;
    if (!j) return;
    j.over = true;
    now = null;
    clearTimeout(j.t);
    synth?.cancel();
    try {
      j.src?.stop();
    } catch {}
    world().hush(j.a.id);
    bubble(j.a, '');
    j.wake?.();
    j.then?.();
  }
  const add = (job, t) => {
    t = t.trim();
    if (!t || !/[\p{L}\p{N}]/u.test(t)) return;
    const it = { t };
    if (V.on && open && V.engine !== 'mac' && world().ear(job.a.id)[0] <= 14) {
      it.sound = get(job.a, t);
      it.sound.catch(() => {});
    }
    job.q.push(it);
    job.wake?.();
  };
  /* cuts at the end of a sentence, never inside "hello.txt" or "e.g."; short ones ride along with the next */
  const cutup = (job, all) => {
    const t = spoken(job.raw);
    let rest = t.slice(job.at || 0);
    for (;;) {
      const least = job.n ? 45 : 14;
      let i = -1;
      for (const m of rest.matchAll(/[.!?…]["”’)]?(?=\s+\S)/g)) {
        if (m.index + m[0].length >= least && !/\b(e\.g|i\.e|Mr|Mrs|Ms|Dr|vs|etc)\.$/i.test(rest.slice(0, m.index + 1))) {
          i = m.index + m[0].length;
          break;
        }
      }
      if (i < 0) break;
      add(job, rest.slice(0, i));
      job.n = (job.n || 0) + 1;
      job.at = (job.at || 0) + i;
      rest = rest.slice(i);
    }
    if (all && rest.trim()) {
      add(job, rest);
      job.at = t.length;
    }
  };
  /** Says something. level 0 small talk, 1 wants you, 2 in conversation. False when somebody more important is speaking. */
  V.say = (a, t, level = 1, then) => {
    if (now && now.level >= level && now.a !== a) return false;
    stopNow();
    line = [];
    const job = { a, level, q: [], raw: t, then };
    cutup(job, true);
    job.done = true;
    run(job);
    return true;
  };
  /** Says it when the others have finished. */ V.queue = (a, t, then) => {
    const job = { a, level: 1, q: [], raw: t, then };
    cutup(job, true);
    job.done = true;
    if (now) line.push(job);
    else run(job);
  };
  /** Speaks along while the words arrive. */ V.feed = (a, m, d, level = 2) => {
    if (V.late(m, d)) return;
    if (now?.m !== m) {
      if (a.mute === m) return;
      if (now && now.a !== a && now.level >= level) {
        a.mute = m;
        return;
      }
      if (now?.a === a && now.m) {
        now.done = true;
        now.wake?.();
        const w = { a, level, q: [], raw: '', m };
        line = [w];
        w.raw = d;
        cutup(w);
        return;
      }
      stopNow();
      line = [];
      const job = { a, level, q: [], raw: '', m };
      run(job);
    }
    now.raw += d;
    cutup(now);
  };
  V.flush = (m) => {
    for (const j of [now, ...line]) {
      if (j?.m === m) {
        cutup(j, true);
        j.done = true;
        j.wake?.();
      }
    }
  };
  V.late = (m, d) => {
    const j = line.find((x) => x.m === m);
    if (!j) return false;
    j.raw += d;
    cutup(j);
    return true;
  };
  V.stop = () => {
    line = [];
    stopNow();
  };
  V.busy = (a) => now?.a === a;
  V.idle = () => !now && !line.length;
  V.choices = () => V.engine === 'said' ? READY : V.engine === 'kokoro' ? KOKORO : V.list;
  V.pick = of;
  return V;
}
