// The party: a mirror ball, four moving lights, a dance floor, and the music. The lights are worked out in film.js, where every surface in the picture is known.
import * as THREE from 'three';
export const BPM = 126;
const BEAT = 60 / BPM, HUES = [[1, .16, .5], [.1, .55, 1], [1, .5, .08], [.45, .18, 1]];

export function makeLights(sc, env) {
  const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.27, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .12, flatShading: true, envMapIntensity: 2.2 })),
    cord = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1.2, 6), new THREE.MeshBasicMaterial({ color: 0x0a0a0a }));
  cord.position.y = .85;
  g.add(ball, cord);
  const LEN = 5, cone = new THREE.ConeGeometry(.95, LEN, 48, 1, true).translate(0, -LEN / 2, 0),
    beams = HUES.map((h) => {
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Vector3(...h) }, k: { value: 0 } },
        vertexShader: 'varying float d, e; void main() { d = -position.y / 5.; vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); e = abs(dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'varying float d, e; uniform vec3 c; uniform float k; void main() { gl_FragColor = vec4(c * k * pow(max(e, 0.), 2.2) * (1. - smoothstep(.15, 1., d)) * smoothstep(0., .03, d), 1.); }',
      });
      const o = new THREE.Mesh(cone, m);
      o.frustumCulled = false;
      sc.add(o);
      return o;
    });
  g.visible = false;
  sc.add(g);
  const DOWN = new THREE.Vector3(0, -1, 0), v = new THREE.Vector3(),
    U = { on: 0, t: 0, pulse: 0, ball: new THREE.Vector3(), at: HUES.map(() => new THREE.Vector3()), dir: HUES.map(() => new THREE.Vector3(0, -1, 0)), hue: HUES.map((h) => new THREE.Vector3(...h)) };
  let want = 0;
  return {
    U,
    set(on, x = 0, z = 0) {
      want = on ? 1 : 0;
      if (!on) return;
      ball.material.envMap = env();
      g.position.set(x, 2.95, z);
      U.ball.copy(g.position);
      [[-2.6, -1.9], [2.6, -1.9], [2.6, 1.9], [-2.6, 1.9]].forEach(([a, b], i) => U.at[i].set(x + a, 3.45, z + b));
    },
    /** beat: how many beats the music has played, or time when there is none */
    tick(dt, beat) {
      U.on += (want - U.on) * (1 - Math.exp(-dt * 2.2));
      if (!want && U.on < .004) U.on = 0;
      g.visible = U.on > 0;
      beams.forEach((o) => o.visible = U.on > 0);
      if (!U.on) return;
      U.t += dt;
      U.pulse = Math.exp(-(beat % 1) * 4.5);
      ball.rotation.y = U.t * .35;
      const bar = Math.floor(beat / 16) % 4;
      beams.forEach((o, i) => {
        const s = U.t * .8 + i * 1.7, in_ = Math.atan2(U.ball.z - U.at[i].z, U.ball.x - U.at[i].x);
        /* they sweep across the floor, and change how every sixteen beats */
        const a = in_ + Math.sin(s * (bar & 1 ? 1.5 : .8)) * .7, tilt = .62 + Math.sin(s * 1.13 + i) * .26;
        v.set(Math.cos(a) * Math.sin(tilt), -Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).normalize();
        U.dir[i].copy(v);
        o.position.copy(U.at[i]);
        o.quaternion.setFromUnitVectors(DOWN, v);
        /* two at a time on the beat, all four now and then */
        const lit = bar === 3 ? 1 : (Math.floor(beat / 2) + i) % 2 ? .35 : 1;
        U.hue[i].set(...HUES[(i + Math.floor(beat / 32)) % 4]).multiplyScalar(lit * (.65 + .35 * U.pulse));
        o.material.uniforms.c.value.copy(U.hue[i]);
        o.material.uniforms.k.value = .16 * U.on;
      });
    },
  };
}

/** Places to dance: the emptiest part of the room first, everybody at arm's length from the next. */
export function floorSpots(open, n, lo, hi) {
  const P = [];
  for (let x = lo + .6; x < hi - .6; x += .3) {
    for (let z = -6.2; z < 6.2; z += .3) {
      let r = 0;
      for (const d of [.4, .8, 1.2, 1.6, 2]) {
        if (![0, 1, 2, 3, 4, 5, 6, 7].every((k) => open(x + Math.cos(k * .785) * d, z + Math.sin(k * .785) * d))) break;
        r = d;
      }
      if (r) P.push({ x, z, r });
    }
  }
  if (!P.length) return { mid: [lo + 3, 0], at: [] };
  const near = (p, m) => Math.hypot(p.x - m.x, p.z - m.z),
    /* most room within three steps, not only the widest single point */
    mid = P.map((p) => ({ ...p, s: P.reduce((s, q) => s + (near(p, q) < 2.6 ? q.r : 0), 0) - p.x * .6 })).sort((a, b) => b.s - a.s)[0],
    at = [];
  for (const p of P.sort((a, b) => near(a, mid) - near(b, mid))) {
    if (at.length >= n) break;
    if (at.every((q) => Math.hypot(p.x - q[0], p.z - q[1]) > 1.05)) at.push([p.x + (Math.random() - .5) * .16, p.z + (Math.random() - .5) * .16]);
  }
  return { mid: [mid.x, mid.z], at };
}

/** The music, made here note by note: a house beat with a bass line and warm chords. tap() gives the audio context and where sound goes. */
export function makeMusic(tap) {
  let C = null, bus = null, duck = null, n = 0, next = 0, t0 = 0, timer = 0, noise = null;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12),
    /* Am9, Fmaj9, Cmaj9, G6 */
    CH = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [48, 55, 59, 62, 64], [55, 59, 62, 64, 69]], LOW = [33, 29, 36, 31],
    env = (at, a, d, v) => {
      const g = C.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(v, at + a);
      g.gain.exponentialRampToValueAtTime(.0001, at + a + d);
      return g;
    },
    tone = (type, f, at, a, d, v, to, cut) => {
      const o = C.createOscillator(), g = env(at, a, d, v);
      o.type = type;
      o.frequency.value = f;
      if (cut) {
        const q = C.createBiquadFilter();
        q.type = 'lowpass';
        q.frequency.setValueAtTime(cut, at);
        q.frequency.exponentialRampToValueAtTime(cut * .35, at + a + d);
        o.connect(q).connect(g).connect(to);
      } else o.connect(g).connect(to);
      o.start(at);
      o.stop(at + a + d + .05);
      return o;
    },
    hiss = (at, d, v, f, type = 'highpass') => {
      const s = C.createBufferSource(), q = C.createBiquadFilter(), g = env(at, .001, d, v);
      s.buffer = noise;
      q.type = type;
      q.frequency.value = f;
      s.connect(q).connect(g).connect(bus);
      s.start(at, Math.random(), d + .05);
    };
  /* one sixteenth */
  function step(i, at) {
    const s = i % 16, bar = Math.floor(i / 16), c = Math.floor(bar / 2) % 4, part = Math.floor(bar / 8) % 4, full = bar >= 4, drop = part === 3 && bar % 8 >= 6;
    if (s % 4 === 0 && !drop) {
      const o = tone('sine', 150, at, .001, .26, .85, bus);
      o.frequency.setValueAtTime(150, at);
      o.frequency.exponentialRampToValueAtTime(44, at + .09);
      duck.gain.cancelScheduledValues(at);
      duck.gain.setValueAtTime(.32, at);
      duck.gain.linearRampToValueAtTime(1, at + BEAT * .8);
    }
    if (s % 4 === 2) hiss(at, .07, .13, 8200);
    if (full && s % 2) hiss(at, .025, .035, 9800);
    if (bar >= 2 && (s === 4 || s === 12)) for (const k of [0, .011, .024]) hiss(at + k, k === .024 ? .16 : .02, .16, 1500, 'bandpass');
    if (drop && s % 2 === 0) hiss(at, .04, .05 + .012 * s, 3000 + s * 260, 'bandpass');
    if (bar >= 2 && [2, 3, 6, 10, 11, 14].includes(s)) tone('sawtooth', hz(LOW[c] + (s === 11 || s === 3 ? 12 : 0)), at, .004, BEAT * .42, .34, duck, 520);
    if ((full && [3, 6, 11].includes(s)) || (!full && s === 0)) for (const m of CH[c]) tone('sawtooth', hz(m + 12) * (1 + (Math.random() - .5) * .004), at, .006, full ? .24 : 1.4, .045, duck, full ? 2600 : 1300);
    if (part >= 1 && [0, 3, 6, 8, 11, 14].includes(s)) tone('triangle', hz(CH[c][[0, 2, 4, 3, 1, 2][[0, 3, 6, 8, 11, 14].indexOf(s)]] + 24), at, .003, .19, .06, duck);
  }
  const M = {
    on: false,
    start() {
      const t = tap();
      if (!t?.C || M.on) return;
      C = t.C;
      M.on = true;
      bus = C.createGain();
      duck = C.createGain();
      const lim = C.createDynamicsCompressor();
      lim.threshold.value = -10;
      lim.ratio.value = 6;
      bus.gain.setValueAtTime(0, C.currentTime);
      bus.gain.linearRampToValueAtTime(.9, C.currentTime + .8);
      duck.connect(bus);
      bus.connect(lim).connect(t.out);
      const len = C.sampleRate * 2, b = C.createBuffer(1, len, C.sampleRate), x = b.getChannelData(0);
      for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1;
      noise = b;
      n = 0;
      t0 = next = C.currentTime + .12;
      /* a second ahead, so a hidden or busy page doesn't stumble */
      const run = () => {
        while (next < C.currentTime + 1.2) {
          step(n++, next);
          next += BEAT / 4;
        }
      };
      run();
      timer = setInterval(run, 200);
    },
    stop() {
      if (!M.on) return;
      M.on = false;
      clearInterval(timer);
      const b = bus;
      b.gain.cancelScheduledValues(C.currentTime);
      b.gain.setTargetAtTime(0, C.currentTime, .35);
      setTimeout(() => b.disconnect(), 2500);
    },
    /** quieter while somebody speaks */
    soft(q) {
      if (M.on && q !== M.q) bus.gain.setTargetAtTime((M.q = q) ? .2 : .9, C.currentTime, .25);
    },
    beat: () => M.on && C.state === 'running' ? Math.max(0, (C.currentTime - t0) / BEAT) : performance.now() / 1000 / BEAT,
    /** for tests: this much of it as plain numbers */
    async render(s, rate = 44100) {
      const O = new OfflineAudioContext(1, s * rate, rate), keep = [C, bus, duck, noise];
      C = O;
      bus = O.createGain();
      duck = O.createGain();
      bus.gain.value = .9;
      duck.connect(bus);
      const lim = O.createDynamicsCompressor();
      lim.threshold.value = -10;
      lim.ratio.value = 6;
      bus.connect(lim).connect(O.destination);
      const b = O.createBuffer(1, rate * 2, rate), x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
      noise = b;
      for (let i = 0; i * BEAT / 4 < s; i++) step(i, i * BEAT / 4);
      [C, bus, duck, noise] = keep;
      return O.startRendering();
    },
  };
  return M;
}
