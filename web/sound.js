// What the room sounds like: keys, mice, footsteps, the ventilation, the fire in the pub. Everything is made here, nothing is a recording.
export function makeSound(world) {
  const S = { on: localStorage.sound !== '0', level: 1 }, rnd = (a, b) => a + Math.random() * (b - a);
  let C = null, out = null, noise = null, brown = null, bed = null, fire = null, talkers = null, t = 0;
  const open = () => {
    if (C) return C.state === 'suspended' && C.resume();
    C = new (window.AudioContext || window.webkitAudioContext)();
    build(C, C.destination);
  };
  function build(ctx, to) {
    C = ctx;
    out = C.createGain();
    out.gain.value = S.on ? S.level : 0;
    out.connect(to);
    const n = C.sampleRate * 4, a = C.createBuffer(1, n, C.sampleRate), b = C.createBuffer(1, n, C.sampleRate), x = a.getChannelData(0), y = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < n; i++) {
      x[i] = Math.random() * 2 - 1;
      y[i] = (l = (l + .02 * x[i]) / 1.02) * 3.5;
    }
    for (let i = 0; i < 4000; i++) y[i] = y[i] * (i / 4000) + y[n - 4000 + i] * (1 - i / 4000); // no click where the loop joins
    noise = a;
    brown = b;
    bed = loop(brown, 260, .05);
    const city = loop(brown, 900, .012, 240);
    bed.city = city;
    fire = loop(brown, 420, 0);
    talkers = [0, 1, 2, 3].map((i) => {
      const g = loop(noise, 520 + i * 170, 0, 260 + i * 60);
      g.at = 0;
      return g;
    });
  }
  function loop(buf, high, vol, low) {
    const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain();
    s.buffer = buf;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = high;
    g.gain.value = vol;
    let k = s.connect(f);
    if (low) {
      const h = C.createBiquadFilter();
      h.type = 'highpass';
      h.frequency.value = low;
      k = k.connect(h);
    }
    k.connect(g).connect(out);
    s.start(0, Math.random() * 3);
    return g;
  }
  /* one short sound: filtered noise that dies away */
  function hit(at, { f, q = 1, len, vol, pan = 0, type = 'bandpass', slide = 0 }) {
    const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(), p = C.createStereoPanner();
    s.buffer = noise;
    b.type = type;
    b.frequency.setValueAtTime(f, at);
    if (slide) b.frequency.exponentialRampToValueAtTime(slide, at + len);
    b.Q.value = q;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + Math.min(.004, len * .2));
    g.gain.exponentialRampToValueAtTime(vol * .001 + 1e-6, at + len);
    p.pan.value = pan;
    s.connect(b).connect(g).connect(p).connect(out);
    s.start(at, Math.random() * 3.5, len + .02);
  }
  const near = (d, r = 1.4) => 1 / (1 + (d / r) ** 2),
    key = (at, d, pan) => {
      const k = near(d), soft = rnd(.6, 1);
      hit(at, { f: rnd(2600, 4600), q: 1.1, len: rnd(.012, .022), vol: .1 * k * soft, pan });
      hit(at + .002, { f: rnd(300, 460), q: 1.6, len: .035, vol: .09 * k * soft, pan });
      if (Math.random() < .7) hit(at + rnd(.05, .085), { f: rnd(3400, 5400), q: 1.4, len: .01, vol: .035 * k, pan });
    },
    click = (at, d, pan) => {
      hit(at, { f: 3300, q: 2.5, len: .01, vol: .08 * near(d), pan });
      hit(at + rnd(.07, .1), { f: 4200, q: 2.5, len: .008, vol: .05 * near(d), pan });
    },
    step = (at, d, pan, wood = 1) => {
      const k = near(d, 2) * rnd(.75, 1);
      hit(at, { f: 150 * wood, q: .8, len: .09, vol: .3 * k, pan, type: 'lowpass' });
      hit(at + .008, { f: rnd(700, 1100), q: .7, len: .03, vol: .05 * k, pan });
      hit(at + rnd(.07, .1), { f: rnd(1200, 1900), q: .8, len: .035, vol: .02 * k, pan });
    };
  /** Called every frame with who does what: L = [{ d, pan, how, walk, seed }], you = { moving, run }, pub */
  S.tick = (dt, L, you, pub) => {
    if (!C || !S.on || C.state !== 'running') return;
    const now = C.currentTime, set = (g, v) => g.gain.setTargetAtTime(v, now, .6);
    t += dt;
    set(bed, pub ? .02 : .05);
    set(bed.city, pub ? .002 : .012 + .006 * Math.sin(t * .11));
    set(fire, pub ? .035 : 0);
    talkers.forEach((g, i) => {
      if (!pub) return set(g, 0);
      if ((g.at -= dt) > 0) return;
      /* far-off talk: syllables you can't make out */
      const quiet = Math.random() < .22;
      g.at = quiet ? rnd(.5, 1.6) : rnd(.1, .24);
      g.gain.setTargetAtTime(quiet ? 0 : rnd(.004, .013), now, .05);
    });
    if (pub && Math.random() < dt * 5) hit(now + .02, { f: rnd(1500, 5200), q: 2, len: rnd(.004, .02), vol: rnd(.01, .06), pan: -.4 });
    let keys = 0;
    for (const a of L) {
      const s = a.sound ??= { at: now, step: 0, burst: 0 };
      if (a.how === 'type' && a.d < 8 && keys++ < 5) {
        while (s.at < now + .12) {
          if (s.at < now) s.at = now + rnd(0, .1);
          if (s.burst-- > 0) {
            key(s.at, a.d, a.pan);
            s.at += rnd(.075, .19);
          } else {
            s.burst = Math.floor(rnd(4, 26));
            s.at += rnd(.35, 1.7);
          }
        }
      } else if (a.how === 'read' && a.d < 6 && Math.random() < dt * .22) click(now + .02, a.d, a.pan);
      if (a.walk && a.d < 11) {
        s.step -= dt;
        if (s.step <= 0) {
          s.step = .54;
          step(now + .01, a.d, a.pan, a.seed % 2 ? 1 : 1.25);
        }
      }
    }
    if (you.moving) {
      S.you = (S.you ?? 0) - dt;
      if (S.you <= 0) {
        S.you = you.run ? .36 : .52;
        step(now + .01, 1.5, (S.foot = -(S.foot || 1)) * .08);
      }
    } else S.you = .1;
  };
  S.chair = (d, pan) => C && S.on && d < 9 && (hit(C.currentTime + .1, { f: 240, q: 1.2, len: .5, vol: .07 * near(d, 2), pan, slide: 170 }), hit(C.currentTime + .5, { f: 900, q: 6, len: .12, vol: .03 * near(d, 2), pan, slide: 700 }));
  /* the coffee machine: pump, then milk */
  S.coffee = (d, pan) => {
    if (!C || !S.on || d > 14) return;
    const at = C.currentTime + .4, v = near(d, 3);
    for (let i = 0; i < 70; i++) hit(at + i * .05, { f: 130, q: 5, len: .05, vol: .12 * v, pan });
    hit(at + 3.6, { f: 4200, q: .5, len: 2.4, vol: .07 * v, pan, slide: 6500 });
  };
  /* somebody needs you: two soft notes */
  S.bell = (high) => {
    if (!C || !S.on) return;
    [high ? 659 : 523, high ? 880 : 784].forEach((f, i) => {
      const o = C.createOscillator(), g = C.createGain(), at = C.currentTime + i * .13;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(.05, at + .012);
      g.gain.exponentialRampToValueAtTime(1e-5, at + .9);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + 1);
    });
  };
  /** Where other sound can join in: the music. */
  S.tap = () => (open(), C && { C, out });
  /* hands clapping, for as long as they do */
  S.clap = (d, pan, s) => {
    if (!C || !S.on || C.state !== 'running' || d > 16) return;
    const v = near(d, 2.5), f = rnd(900, 1500);
    for (let at = C.currentTime + .1, end = at + s; at < end; at += rnd(.2, .27)) {
      hit(at, { f: f * rnd(.92, 1.08), q: 1.3, len: .055, vol: .2 * v, pan });
      hit(at + .004, { f: f * 2.4, q: .8, len: .025, vol: .07 * v, pan });
    }
  };
  /* paper: thrown, on the rim, in the bin, on the floor; and the click of a camera */
  S.toss = (k, d = 0) => {
    if (!C || !S.on || C.state !== 'running') return;
    const at = C.currentTime + .01, v = 3.6 * near(d, 4);
    if (k === 'throw') hit(at, { f: 700, q: .6, len: .16, vol: .4, slide: 1900 });
    else if (k === 'rim') hit(at, { f: 1850, q: 14, len: .12, vol: .22 * v }), hit(at, { f: 420, q: 3, len: .06, vol: .2 * v });
    else if (k === 'in') {
      hit(at, { f: 210, q: 2.2, len: .13, vol: .5 * v });
      hit(at + .015, { f: 940, q: 9, len: .16, vol: .16 * v });
      for (let i = 0; i < 4; i++) hit(at + .07 + i * rnd(.03, .06), { f: rnd(2600, 4800), q: .8, len: .03, vol: .06 * v });
    } else if (k === 'floor') hit(at, { f: rnd(1900, 2600), q: .7, len: .045, vol: .1 * v }), hit(at, { f: 260, q: 1.2, len: .05, vol: .1 * v });
    else if (k === 'shutter') hit(at, { f: 2600, q: 1.4, len: .03, vol: 1.1 }), hit(at + .07, { f: 1700, q: 1.4, len: .045, vol: .9 });
  };
  /* the robot answers */
  S.beep = (d = 0) => {
    if (!C || !S.on) return;
    [880, 1175, 988].forEach((f, i) => {
      const o = C.createOscillator(), g = C.createGain(), at = C.currentTime + i * .11;
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(.05 * near(d, 3), at + .01);
      g.gain.exponentialRampToValueAtTime(1e-5, at + .1);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + .12);
    });
  };
  S.set = (on) => {
    S.on = on;
    localStorage.sound = on ? '1' : '0';
    if (on) open();
    if (out) out.gain.setTargetAtTime(on ? S.level : 0, C.currentTime, .15);
  };
  S.build = build;
  addEventListener('pointerdown', open);
  addEventListener('keydown', open);
  return S;
}
