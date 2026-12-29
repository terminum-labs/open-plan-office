// Kokoro, a free voice that runs in this page. With the office program running, its files come from this computer; otherwise from huggingface.co, once somebody chooses it.
const HUB = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/';
let tts = null;
/* Kokoro's best-rated voices, and mixes of them. A mix goes by the name of a voice that isn't offered on its own. */
const MIX = {
  af_nova: { af_heart: .55, af_bella: .45 },
  bf_lily: { bf_emma: .6, af_heart: .4 },
  af_sky: { af_heart: .5, af_sarah: .5 },
  am_eric: { am_michael: .55, am_fenrir: .45 },
  am_liam: { am_puck: .55, am_michael: .45 },
  bm_daniel: { bm_george: .45, am_michael: .55 },
};
const ready = async ({ gpu, base }) => {
  const real = self.fetch.bind(self),
    get = (u, o) => {
      const s = String(u?.url || u);
      return base && s.startsWith(HUB) ? real(new URL(base + s.slice(HUB.length).split('?')[0], location.origin)) : real(u, o);
    };
  self.fetch = async (u, o) => {
    const m = MIX[String(u?.url || u).match(/voices\/(\w+)\.bin/)?.[1]];
    if (!m) return get(u, o);
    let out = null;
    for (const [id, k] of Object.entries(m)) {
      const r = await get(HUB + 'voices/' + id + '.bin');
      if (!r.ok) return r;
      const x = new Float32Array(await r.arrayBuffer());
      out ??= new Float32Array(x.length);
      for (let i = 0; i < x.length; i++) out[i] += x[i] * k;
    }
    return new Response(out.buffer);
  };
  if (base) {
    Object.defineProperty(self, 'caches', {
      configurable: true,
      value: { open: async () => ({ match: async () => undefined, put: async () => {} }) },
    });
  }
  const { KokoroTTS } = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js');
  const t = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
    dtype: gpu ? 'fp32' : 'q8',
    device: gpu ? 'webgpu' : 'wasm',
    progress_callback: (p) => {
      if (p.status === 'progress' && p.total > 1e6) postMessage({ load: p.loaded / p.total });
    },
  });
  await t.generate('Hello there.', { voice: 'af_heart' });
  return t;
}; // the first sentence is slow, so it is said to nobody
const level = (p) => {
  let k = 0, e = 0;
  for (const x of p) {
    k = Math.max(k, Math.abs(x));
    e += x * x;
  }
  const g = Math.min(.95 / (k || 1), .085 / (Math.sqrt(e / p.length) || 1));
  for (let i = 0; i < p.length; i++) p[i] *= g;
}; // every voice equally loud, none of them clipped
/* the silence Kokoro leaves before and after a sentence is uneven; keep a little, and fade so nothing clicks */
const trim = (p, rate) => {
  const n = Math.floor(rate / 100), hot = (i) => {
    let e = 0;
    for (let j = i; j < Math.min(p.length, i + n); j++) e += p[j] * p[j];
    return Math.sqrt(e / n) > .0045;
  };
  let a = 0, b = p.length - n;
  while (a < b && !hot(a)) a += n;
  while (b > a && !hot(b)) b -= n;
  a = Math.max(0, a - n * 3);
  b = Math.min(p.length, b + n * 9);
  const o = p.slice(a, b), f = Math.min(n, o.length >> 1);
  for (let i = 0; i < f; i++) o[i] *= i / f, o[o.length - 1 - i] *= i / f;
  return o;
};
let line = Promise.resolve();
onmessage = ({ data: d }) => {
  line = line.then(async () => {
    try {
      tts ??= await ready(d);
      if (d.start) return postMessage({ ready: true });
      const a = await tts.generate(d.text, { voice: d.voice, speed: d.speed || 1 });
      level(a.audio);
      const pcm = trim(a.audio, a.sampling_rate);
      postMessage({ id: d.id, pcm, rate: a.sampling_rate }, [pcm.buffer]);
    } catch (e) {
      postMessage({ id: d.id, error: String(e?.message || e) });
    }
  });
};
