// Things to do between two jobs: paper in the bin, a robot that tidies up after you, a team photo to post, and a first day on the public page.
import * as THREE from 'three';
import { CALL, count, HOST, link } from './host.js';

const BIN = { z: 2.6, h: .32, r: .142 }, BALL = .043, LOFT = .73, G = 9.8, EYE = 1.38;
const HIT = ['Nice.', 'Straight in.', 'Clean.', 'Okay, that was good.'],
  RUN = ['Are you even working today?', 'Somebody stop them.', 'I’m telling the others about this.'],
  MISS = ['The bin is over there.', 'So close.', 'I didn’t see that.', 'The intern will get it.'],
  BOT = ['That’s the intern. It does floors.', 'Careful, it’s sensitive about the stairs.', 'It has never missed a day.', 'Best listener in the building.'];

export function makePlay({ S, world, sound, by, kind, esc, note, close, speak, panel, show, shut, free, draw }) {
  const $ = (i) => document.getElementById(i), W = () => world(), P = {}, pick = (L) => L[Math.floor(Math.random() * L.length)], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // ---- what the things are made of
  let made = false, env = null;
  const mats = [], balls = [], dots = [];
  const mat = (o) => {
    const m = new THREE.MeshStandardMaterial(o);
    mats.push(m);
    return m;
  };
  let paper, ballG, bot, blob;
  const shadow = (r) => {
    blob ??= (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      f.addColorStop(0, 'rgba(0,0,0,.62)');
      f.addColorStop(.55, 'rgba(0,0,0,.36)');
      f.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = f;
      g.fillRect(0, 0, 64, 64);
      return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    })();
    const o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), blob);
    o.position.y = .004;
    return o;
  };
  const make = () => {
    if (made) return;
    made = true;
    /* a crumpled sheet: a ball pushed in at random, with hard edges */
    ballG = new THREE.IcosahedronGeometry(BALL, 3);
    const p = ballG.attributes.position, D = Array.from({ length: 26 }, () => new THREE.Vector3().randomDirection()), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let k = 1.08;
      for (const [j, d] of D.entries()) k = Math.min(k, (.86 + (j % 5) * .035) / Math.max(.2, v.dot(d)));
      v.multiplyScalar(BALL * k);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    ballG.computeVertexNormals();
    paper = mat({ color: 0xfff3e2, roughness: .95, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(.011, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 - i * .035 }));
      o.visible = false;
      W().scene.add(o);
      dots.push(o);
    }
    robot();
  };
  // ---- the intern: a robot that does the floor, with a note on its back
  const R = { x: 0, z: 0, yaw: 0, path: null, st: 'dock', wait: 14, spin: 0 };
  const robot = () => {
    bot = new THREE.Group();
    const dark = mat({ color: 0x23242a, roughness: .38, metalness: .1 }), top = mat({ color: 0x33353c, roughness: .3, metalness: .15 }), rim = mat({ color: 0x0f1013, roughness: .6 }),
      lathe = (L, m) => {
        const o = new THREE.Mesh(new THREE.LatheGeometry(L.map((q) => new THREE.Vector2(...q)), 56), m);
        o.castShadow = true;
        bot.add(o);
        return o;
      };
    lathe([[0, .012], [.16, .012], [.172, .02], [.175, .034], [.175, .062], [.17, .076], [.158, .083], [.15, .0845]], dark);
    lathe([[.15, .0845], [.146, .087], [0, .0875]], top);
    lathe([[.04, .087], [.04, .108], [.036, .113], [0, .114]], rim).position.set(0, 0, .055);
    const led = new THREE.Mesh(new THREE.BoxGeometry(.05, .006, .004), new THREE.MeshBasicMaterial({ color: 0x9be7b4 }));
    led.position.set(0, .05, -.1745);
    bot.led = led.material;
    bot.add(led);
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#f6d655';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(0,0,0,.05)';
    g.fillRect(0, 0, 256, 46);
    g.fillStyle = '#26231c';
    g.textAlign = 'center';
    g.font = '700 58px "Schibsted Grotesk", system-ui, sans-serif';
    g.fillText('INTERN', 128, 136);
    g.font = '500 30px "Schibsted Grotesk", system-ui, sans-serif';
    g.fillText('be nice', 128, 186);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const n = new THREE.Mesh(new THREE.PlaneGeometry(.115, .115).rotateX(-Math.PI / 2), mat({ map: t, roughness: .9 }));
    n.position.set(.012, .0895, -.062);
    n.rotation.y = .16;
    bot.add(n, shadow(.27));
    W().scene.add(bot);
    const F = W().floor, home = [[9.4, 5.6], [9, 5.2], [8.4, 5], [10, 4.6]].find(([x, z]) => F.open(x, z)) || [9, 4.6];
    Object.assign(R, { x: home[0], z: home[1], home, yaw: Math.PI });
  };
  P.bot = () => bot && bot.visible ? [R.x, .06, R.z, .2] : null;
  P.pat = () => {
    R.spin = 1.1;
    sound()?.beep?.(Math.hypot(R.x - W().me.x, R.z - W().me.z));
    const a = near(6);
    if (a) speak(a, pick(BOT), 0);
  };
  const roam = (dt) => {
    const F = W().floor, me = W().me;
    bot.visible = W().where === 'office';
    if (!bot.visible) return;
    if (R.spin > 0) {
      R.spin -= dt;
      R.yaw += dt * 5.7;
    } else if (R.path?.length) {
      const [x, z] = R.path[0], dx = x - R.x, dz = z - R.z, d = Math.hypot(dx, dz);
      if (d < .04) {
        R.path.shift();
        if (!R.path.length) arrived();
      } else {
        const turn = wrap(Math.atan2(-dx, -dz) - R.yaw), v = R.st === 'fetch' ? .62 : .34, ahead = [R.x + dx / d * .42, R.z + dz / d * .42],
          blocked = [...W().agents.values()].some((a) => a.st !== 'seat' && Math.hypot(a.p.x - ahead[0], a.p.z - ahead[1]) < .36) || Math.hypot(me.x - ahead[0], me.z - ahead[1]) < .4;
        R.yaw += Math.max(-dt * 3.2, Math.min(dt * 3.2, turn));
        /* it waits for feet, but not for ever */
        R.block = blocked ? (R.block || 0) + dt : 0;
        if (Math.abs(turn) < .3 && (!blocked || R.block > 4)) {
          const s = Math.min(d, v * dt);
          R.x += dx / d * s;
          R.z += dz / d * s;
        }
      }
    } else if ((R.wait -= dt) < 0) {
      const b = balls.find((b) => b.st === 'floor' && b.age > 2.5);
      if (b) go(b.o.position.x, b.o.position.z, 'fetch', b);
      else if (R.st !== 'dock' && R.trips <= 0) go(...R.home, 'home');
      else if (!P.on) {
        const a = Math.random() * 6.28, r = 1 + Math.random() * 4, x = R.x + Math.cos(a) * r, z = R.z + Math.sin(a) * r;
        if (F.open(x, z)) {
          R.trips = R.st === 'dock' ? 5 : R.trips - 1;
          go(x, z, 'roam');
        } else R.wait = .1;
      } else R.wait = .5;
    }
    bot.position.set(R.x, 0, R.z);
    bot.rotation.y = R.yaw;
    bot.led.color.setHex(R.st === 'fetch' ? 0xffb35c : 0x9be7b4);
  };
  const go = (x, z, st, b) => {
      R.st = st;
      R.for = b;
      R.path = W().floor.way(R.x, R.z, x, z, true);
      if (!R.path?.length) arrived();
    },
    arrived = () => {
      R.path = null;
      R.wait = .4 + Math.random();
      if (R.for && balls.includes(R.for)) {
        gone(R.for);
        sound()?.toss?.('floor', Math.hypot(R.x - W().me.x, R.z - W().me.z));
      }
      R.for = null;
      if (R.st === 'home') Object.assign(R, { st: 'dock', wait: 35 + Math.random() * 40 });
    };
  // ---- paper in the bin
  const T = P.toss = { streak: 0, best: +(localStorage.toss || 0), hold: 0, thrown: 0 };
  let bin = null;
  const bins = () => Array.from({ length: W().bays }, (_, b) => [11.72 + b * 4, BIN.z]),
    near = (r) => S.l.filter((a) => !a.away && W().agents.get(a.id) && !a.talk && a.id !== S.sel).map((a) => [a, W().dist(a.id)]).filter(([, d]) => d < r).sort((x, y) => x[1] - y[1])[0]?.[0],
    gone = (b) => {
      W().scene.remove(b.o, b.sh);
      balls.splice(balls.indexOf(b), 1);
    };
  /** A step further back after every hit. */
  const line = () => {
    const F = W().floor, me = W().me, d = Math.min(6.5, 2.1 + T.streak * .36), L = [];
    for (let a = -1.25; a <= 1.25; a += .05) {
      const x = bin[0] + Math.sin(a) * d, z = bin[1] + Math.cos(a) * d;
      if (F.open(x, z) && z > 2.9) L.push([x, z, Math.abs(a) + Math.hypot(x - me.x, z - me.z) * .25]);
    }
    return L.sort((p, q) => p[2] - q[2])[0];
  };
  const face = () => {
    const me = W().me, d = Math.hypot(bin[0] - me.x, bin[1] - me.z);
    T.yaw = Math.atan2(-(bin[0] - me.x), -(bin[1] - me.z));
    T.pit = Math.atan2(.62 - 1.62, d);
    T.turn = 1.3;
  };
  const hud = () => {
    let o = $('toss');
    if (!P.on) return o?.remove();
    if (!o) {
      o = document.createElement('div');
      o.id = 'toss';
      o.innerHTML = `<p id="tossn"></p><div id="tossb"><i></i></div><p id="tossh"></p><button type="button" data-tossout="1">${matchMedia('(pointer: coarse)').matches ? '' : '<kbd>Esc</kbd>'}Done</button>`;
      document.body.append(o);
    }
    $('tossn').textContent = T.streak ? `${T.streak} in a row${T.best > T.streak ? `, best ${T.best}` : T.streak > 1 ? ', your best' : ''}` : T.best ? `Your best is ${T.best} in a row` : 'Paper in the bin';
    $('tossh').textContent = T.wind ? `The air conditioning is on: ${T.wind < 0 ? 'it blows left' : 'it blows right'}` : T.thrown ? 'Hold, then let go' : 'Hold anywhere or press Space, then let go. Drag to aim.';
  };
  P.start = () => {
    if (P.on || S.pub || S.meet || S.moving || S.party) return S.party && note('Not during the party.');
    if (S.view !== 'none') close();
    make();
    if (W().view !== 'walk') document.querySelector('[data-view=walk]')?.click();
    const me = W().me;
    bin = bins().sort((p, q) => Math.hypot(p[0] - me.x, p[1] - me.z) - Math.hypot(q[0] - me.x, q[1] - me.z))[0];
    T.streak = T.thrown = 0;
    T.wind = 0;
    P.on = true;
    document.body.classList.add('tossing');
    count('toss');
    place();
  };
  const place = () => {
    const q = line();
    T.ready = false;
    if (!q) return P.stop();
    if (T.thrown) face();
    W().walk(q[0], q[1], () => {
      if (!P.on) return;
      face();
      T.ready = true;
    }, !!T.thrown);
    hud();
  };
  P.stop = () => {
    if (!P.on) return;
    P.on = false;
    T.hold = 0;
    dots.forEach((o) => o.visible = false);
    document.body.classList.remove('tossing');
    hud();
  };
  P.down = () => {
    if (!P.on || !T.ready) return false;
    T.hold = performance.now();
    T.turn = 0;
    return true;
  };
  const power = () => {
      /* up, and down again if you wait */
      const t = (performance.now() - T.hold) / 1500 % 2;
      return t > 1 ? 2 - t : t;
    },
    from = () => {
      const me = W().me;
      return [me.x + Math.cos(me.yaw) * .16 - Math.sin(me.yaw) * .5, EYE, me.z - Math.sin(me.yaw) * .16 - Math.cos(me.yaw) * .5];
    },
    speed = (p) => 1.5 + p * 6.3,
    /* from the right hand towards the middle of the picture */
    aim = (p) => {
      const me = W().me, f = from(), d = Math.hypot(bin[0] - me.x, bin[1] - me.z), to = [me.x - Math.sin(me.yaw) * d, me.z - Math.cos(me.yaw) * d], a = Math.atan2(-(to[0] - f[0]), -(to[1] - f[2])), v = speed(p);
      return { f, v: [-Math.sin(a) * v * Math.cos(LOFT), v * Math.sin(LOFT), -Math.cos(a) * v * Math.cos(LOFT)], w: [Math.cos(a) * T.wind, -Math.sin(a) * T.wind] };
    },
    /* a close throw is helped a little: the last centimetres are luck on a screen, not skill */
    help = ({ f, v, w }) => {
      const dx = bin[0] - f[0], dz = bin[1] - f[2], d = Math.hypot(dx, dz), h = f[1] - BIN.h, c = Math.cos(LOFT), ideal = Math.sqrt(G * d * d / (2 * c * c * (h + d * Math.tan(LOFT)))),
        t = d / (ideal * c), a = Math.atan2(-(dx - w[0] * t * t / 2), -(dz - w[1] * t * t / 2)), s = Math.hypot(...v), b = Math.atan2(-v[0], -v[2]),
        s1 = Math.abs(s - ideal) < .34 ? ideal + (s - ideal) * .4 : s, off = wrap(b - a), b1 = Math.abs(off) < .12 ? a + off * .4 : b;
      return { f, w, v: [-Math.sin(b1) * s1 * c, s1 * Math.sin(LOFT), -Math.cos(b1) * s1 * c] };
    };
  P.up = () => {
    if (!P.on || !T.hold) return false;
    const { f, v, w } = help(aim(power())), o = new THREE.Mesh(ballG, paper), sh = shadow(.09);
    T.hold = 0;
    T.thrown++;
    T.ready = false;
    o.castShadow = true;
    o.position.set(...f);
    W().scene.add(o, sh);
    balls.push({ o, sh, v, w, st: 'air', age: 0, spin: [Math.random() * 9, Math.random() * 9] });
    while (balls.length > 24) gone(balls[0]);
    sound()?.toss?.('throw', 0);
    dots.forEach((o) => o.visible = false);
    return true;
  };
  const scored = (b) => {
      b.st = 'in';
      b.age = 0;
      const p = b.o.position;
      sound()?.toss?.('in', Math.hypot(p.x - W().me.x, p.z - W().me.z));
      T.streak++;
      if (T.streak > T.best) localStorage.toss = T.best = T.streak;
      did('bin');
      const a = near(9);
      if (a && T.streak % 5 === 0) {
        W().cheer?.(a.id);
        speak(a, pick(RUN), 0);
      } else if (a && (T.streak === 1 || Math.random() < .35)) speak(a, pick(HIT), 0);
      T.wind = T.streak < 4 ? 0 : (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * Math.min(1.1, .12 * T.streak));
      hud();
      setTimeout(() => P.on && place(), 650);
    },
    missed = (b) => {
      if (b.told) return;
      b.told = true;
      const a = near(8), was = T.streak;
      T.streak = 0;
      T.wind = 0;
      if (a && (was > 2 || Math.random() < .3)) speak(a, pick(MISS), 0);
      hud();
      setTimeout(() => P.on && place(), 500);
    };
  const fly = (dt) => {
    for (const b of balls.slice()) {
      const p = b.o.position, F = W().floor;
      b.age += dt;
      b.o.visible = b.sh.visible = W().where === 'office';
      if (b.st === 'floor') continue;
      if (b.st === 'in') {
        /* down the inside, to rest on the bottom */
        b.v[1] -= G * dt;
        p.y = Math.max(BALL + .02, p.y + b.v[1] * dt);
        const c = bin || [p.x, p.z];
        p.x += (c[0] - p.x) * Math.min(1, dt * 6);
        p.z += (c[1] - p.z) * Math.min(1, dt * 6);
        b.sh.visible = false;
        if (b.age > 1.2 && balls.filter((x) => x.st === 'in').length > 3) gone(b);
        continue;
      }
      /* small steps, so nothing passes through the rim */
      for (let n = 0; n < 4; n++) {
        const h = dt / 4, y0 = p.y;
        b.v[1] -= G * h;
        b.v[0] += b.w[0] * h;
        b.v[2] += b.w[1] * h;
        p.x += b.v[0] * h;
        p.y += b.v[1] * h;
        p.z += b.v[2] * h;
        const c = bins().find((q) => Math.hypot(p.x - q[0], p.z - q[1]) < .4);
        if (c) {
          const dx = p.x - c[0], dz = p.z - c[1], d = Math.hypot(dx, dz) || 1e-4;
          if (y0 >= BIN.h && p.y < BIN.h && d < BIN.r - BALL * .35) {
            scored(b);
            break;
          }
          if (Math.abs(p.y - BIN.h) < BALL && Math.abs(d - BIN.r) < BALL * .9 || p.y < BIN.h && d < BIN.r + BALL) {
            const out = d > BIN.r - .01 ? 1 : -1, nx = dx / d * out, nz = dz / d * out, vn = b.v[0] * nx + b.v[2] * nz;
            if (vn < 0) {
              b.v[0] -= 1.5 * vn * nx;
              b.v[2] -= 1.5 * vn * nz;
            }
            if (p.y > BIN.h - .01 && b.v[1] < 0) b.v[1] *= -.32;
            if (!b.rim) sound()?.toss?.('rim', Math.hypot(p.x - W().me.x, p.z - W().me.z));
            b.rim = true;
            p.x = c[0] + dx / d * (out > 0 ? Math.max(d, BIN.r + BALL * .9) : Math.min(d, BIN.r - BALL * .6));
            p.z = c[1] + dz / d * (out > 0 ? Math.max(d, BIN.r + BALL * .9) : Math.min(d, BIN.r - BALL * .6));
          }
        }
        if (Math.abs(p.z) > F.z1 + .3) {
          p.z = Math.sign(p.z) * (F.z1 + .3);
          b.v[2] *= -.3;
        }
        if (p.y < BALL) {
          p.y = BALL;
          if (b.v[1] < -.5) sound()?.toss?.('floor', Math.hypot(p.x - W().me.x, p.z - W().me.z));
          b.v[1] = b.v[1] < -.6 ? -b.v[1] * .28 : 0;
          b.v[0] *= .62;
          b.v[2] *= .62;
          missed(b);
          if (Math.hypot(b.v[0], b.v[2]) < .08 && !b.v[1]) {
            b.st = 'floor';
            b.age = 0;
            /* under a desk the robot can't get to it: somebody will, later */
            if (!F.open(p.x, p.z)) setTimeout(() => balls.includes(b) && gone(b), 20000);
          }
        }
      }
      if (b.st === 'air') {
        b.o.rotation.x += b.spin[0] * dt;
        b.o.rotation.z += b.spin[1] * dt;
      }
      b.sh.position.set(p.x, .004, p.z);
      b.sh.scale.setScalar(Math.max(.35, 1 - p.y * .4));
    }
  };
  // ---- the team photo
  let shot = null, posing = null;
  const tall = () => innerHeight > innerWidth;
  const waitFor = (f, ms) =>
    new Promise((ok) => {
      const t0 = performance.now(), go = () => f() || performance.now() - t0 > ms ? ok() : setTimeout(go, 120);
      go();
    });
  P.photo = async () => {
    if (posing) return;
    if (!S.l.length) return note('Bring somebody in first.');
    if (S.pub || S.meet || S.moving) return note('Come back to the office floor first.');
    if (S.party) return note('Not during the party. Nobody stands still.');
    if (P.on) P.stop();
    if (S.view !== 'none') close();
    make();
    if (W().view !== 'walk') document.querySelector('[data-view=walk]')?.click();
    posing = true;
    document.body.classList.add('posing');
    count('photo');
    const cx = 13.72, L = S.l.filter((a) => !a.away && a.st !== 'ask' && W().agents.get(a.id)).sort((a, b) => W().dist(a.id) - W().dist(b.id)).slice(0, tall() ? 5 : 10), k = tall() ? Math.floor(L.length / 2) || 1 : Math.ceil(L.length / 2), me = W().me;
    if (!L.length) L.push(...S.l.slice(0, 1));
    L.forEach((a, i) => {
      const back = i >= k, n = back ? L.length - k : k, j = back ? i - k : i;
      a.brk = null;
      W().drink(a.id, false);
      /* the ones behind stand in the gaps, as the camera sees them */
      const half = L.length > k && L.length - k === k ? .2 : 0;
      W().pose(a.id, cx + (j - (n - 1) / 2) * (tall() ? (back ? .7 : .62) : back ? .96 : .76) + (back ? half * 1.2 : -half), back ? 2.85 : 3.6);
    });
    if (S.visitor) S.visitor = null;
    let here = false;
    big('Team photo');
    W().walk(cx, 5.95, () => here = true);
    await waitFor(() => here && L.every((a) => W().posed(a.id)), 13000);
    T.yaw = Math.atan2(me.x - cx, me.z - 3.3);
    T.pit = tall() ? -.2 : -.17;
    T.turn = 9;
    const s = L[Math.floor(L.length / 2)];
    speak(s, 'Everybody say “merge conflict”.', 0);
    await waitFor(() => false, 1500);
    for (const n of [3, 2, 1]) {
      big(n);
      if (n === 2) L.forEach((a, i) => (W().smile(a.id, 5), i % 3 === 1 && W().wave(a.id)));
      await waitFor(() => false, 750);
    }
    big('');
    P.snap = { L };
    await waitFor(() => !P.snap, 2000);
    flash();
    sound()?.toss?.('shutter', 0);
    did('photo');
    await waitFor(() => false, 500);
    T.turn = 0;
    posing = null;
    document.body.classList.remove('posing');
    L.forEach((a, i) => setTimeout(() => by(a.id) && S.sel !== a.id && W().home(a.id), 900 + i * 220));
    form();
  };
  P.busy = () => !!posing || !!P.on;
  const big = (t) => {
      let o = $('bign');
      if (!o) {
        o = document.createElement('div');
        o.id = 'bign';
        o.setAttribute('role', 'status');
        document.body.append(o);
      }
      o.textContent = t;
      o.classList.toggle('n', typeof t === 'number');
      if (t === '') o.remove();
    },
    flash = () => {
      const o = document.createElement('div');
      o.id = 'flash';
      document.body.append(o);
      setTimeout(() => o.remove(), 700);
    };
  /* the picture just drawn, with who is on it underneath */
  const develop = ({ L }) => {
    /* upright on a phone, as the picture is */
    const c = $('c'), up = c.height > c.width, X = up ? 1080 : 1600, Y = up ? 1350 : 1000, H = Y - 132, o = Object.assign(document.createElement('canvas'), { width: X, height: Y }), g = o.getContext('2d', { alpha: false }),
      k = Math.max(X / c.width, H / c.height), w = X / k, h = H / k, f = (z, s) => `${z} ${s}px "Schibsted Grotesk", system-ui, sans-serif`;
    g.fillStyle = '#f6f2ea';
    g.fillRect(0, 0, X, Y);
    /* the flash */
    g.filter = 'brightness(1.22) contrast(1.03)';
    g.drawImage(c, (c.width - w) / 2, (c.height - h) * (up ? .42 : .5), w, h, 0, 0, X, H);
    g.filter = 'none';
    g.fillStyle = '#191714';
    g.font = f(700, 40);
    g.fillText(HOST ? 'My AI team' : 'The team', 44, H + 58);
    g.font = f(500, 25);
    g.fillStyle = '#5d564b';
    let t = L.map((a) => a.name).join(', ');
    while (g.measureText(t).width > X * .6) t = t.replace(/(, [^,]+)(…)?$/, '…');
    g.fillText(t, 44, H + 98);
    g.textAlign = 'right';
    g.fillStyle = '#191714';
    g.font = f(700, 30);
    g.fillText('Open Plan', X - 44, H + 58);
    g.fillStyle = '#5d564b';
    g.font = f(500, 25);
    g.fillText(HOST ? location.host : new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), X - 44, H + 98);
    o.toBlob((b) => {
      if (shot) URL.revokeObjectURL(shot.url);
      shot = { url: URL.createObjectURL(b), name: 'open-plan-team.jpg' };
      const i = $('shot');
      if (i) i.src = shot.url, $('shots').href = shot.url;
    }, 'image/jpeg', .93);
  };
  const post = () => {
    const u = new URL('https://x.com/intent/post');
    u.searchParams.set('text', 'Team photo with my AI agents. They have an office now.');
    if (HOST) u.searchParams.set('url', link(location.origin + '/', 'photo'));
    return u.href;
  };
  const form = () => {
    S.sel = null;
    panel.dataset.k = 'photo';
    panel.setAttribute('aria-label', 'Team photo');
    panel.innerHTML = `<header><div><h2>Team photo</h2><p>It stays on this computer until you post it</p></div>${shut}</header><div class="form"><img id="shot" alt="Your agents, lined up in the office" ${shot ? `src="${shot.url}"` : ''}><a class="go" id="shots" download="open-plan-team.jpg" href="${shot?.url || '#'}">Save the photo</a><a class="btn" href="${esc(post())}" target="_blank" rel="noopener">Write a post on X</a><small>Save it first, then add it to your post. X doesn’t let a page attach a picture for you.</small><button type="button" data-photo="1">Take another one</button></div>`;
    show('photo');
  };
  // ---- a first day, on the public page
  const DAY = [['talk', 'Say hello to somebody'], ['ask', 'Settle a decision for them'], ['bin', 'Get paper in the bin'], ['photo', 'Take a team photo']], done = new Set();
  let away = false;
  const day = () => {
    if (!HOST) return;
    let o = $('day');
    if (away) return o?.remove();
    if (!o) {
      o = document.createElement('section');
      o.id = 'day';
      o.setAttribute('aria-label', 'Your first day');
      $('tools').after(o);
    }
    const all = done.size === DAY.length;
    o.innerHTML = `<header><b>${all ? 'You passed your first day' : 'Your first day'}</b><button type="button" data-dayoff="1" aria-label="Hide this list">✕</button></header>${
      all
        ? `<p>${HOST.download || HOST.source ? 'These were practice agents. Now do it with your own Claude Code, Codex and Grok.' : 'These were practice agents. Soon you can do it with your own.'}</p><button type="button" class="go" data-own="day">${CALL}</button>`
        : `<ol>${DAY.map(([k, t]) => `<li class="${done.has(k) ? 'done' : ''}">${done.has(k) || k === 'talk' || k === 'ask' ? `<span>${t}</span>` : `<button type="button" data-${k === 'bin' ? 'tossin' : 'photo'}="1">${t}</button>`}</li>`).join('')}</ol>`
    }`;
  };
  const did = P.did = (k) => {
    if (!HOST || done.has(k)) return;
    done.add(k);
    count('day-' + k);
    if (done.size === DAY.length) {
      count('day');
      sound()?.bell(true);
    }
    day();
  };
  P.click = (d) => {
    if (d.tossin) P.start();
    else if (d.tossout) P.stop();
    else if (d.photo) P.photo();
    else if (d.dayoff) away = true, day();
    else return false;
    return true;
  };
  P.near = () => W().where === 'office' && bins().some((q) => Math.hypot(q[0] - W().me.x, q[1] - W().me.z) < 1.9);
  P.bins = bins;
  /** Every frame, right after the room was drawn. */
  P.frame = (dt) => {
    if (P.snap) {
      develop(P.snap);
      P.snap = null;
    }
    if (!made) {
      if ((P.t = (P.t || 0) + dt) > 3) make();
      return;
    }
    if (env !== W().env) {
      env = W().env;
      for (const m of mats) m.envMap = env, m.needsUpdate = true;
    }
    for (const m of mats) m.envMapIntensity = W().hour === 'dusk' ? .8 : 1;
    roam(dt);
    if (balls.length) fly(dt);
    const me = W().me;
    if (T.turn > 0) {
      const k = 1 - Math.exp(-dt * 5);
      T.turn -= dt;
      me.yaw += wrap(T.yaw - me.yaw) * k;
      me.pit += (T.pit - me.pit) * k;
    }
    if (!P.on) return;
    if (S.view !== 'none' || S.pub || S.party || W().view !== 'walk') return P.stop();
    const bar = $('tossb')?.firstChild;
    if (T.hold) {
      const p = power();
      if (bar) bar.style.width = p * 100 + '%';
      const { f, v, w } = aim(p), show = T.streak < 3;
      dots.forEach((o, i) => {
        const t = .07 + i * .075;
        o.position.set(f[0] + v[0] * t + w[0] * t * t / 2, f[1] + v[1] * t - G * t * t / 2, f[2] + v[2] * t + w[1] * t * t / 2);
        o.visible = show && o.position.y > .03;
      });
    } else if (bar) bar.style.width = '0';
  };
  $('photo').onclick = () => P.photo();
  $('tossb1').onclick = () => P.on ? P.stop() : P.start();
  day();
  return P;
}
