// The people: photographed bodies (Microsoft Rocketbox) that sit, type, walk, talk and look at you. One draw per body and detail level, however many are in.
import * as THREE from 'three';
import { late, later } from './late.js';
const NB = 54, MO = 10, W = NB * 3 + 6 + 4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
export const SHAPES = ['aa', 'E', 'O', 'U', 'PP', 'SS', 'blink', 'smile', 'brow', 'frown'];
const raw = (s) => {
  const t = atob(s), o = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i);
  return o.buffer;
};
// small quaternion and vector kit on plain arrays
const qmul = (o, k, a, i, b, j) => {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  o[k] = aw * bx + ax * bw + ay * bz - az * by;
  o[k + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[k + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
const rot = (q, i, x, y, z, o) => {
  const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x);
  o[0] = x + w * u + b * t - c * v;
  o[1] = y + w * v + c * u - a * t;
  o[2] = z + w * t + a * v - b * u;
  return o;
};
const axis = (x, y, z, a) => {
  const s = Math.sin(a / 2);
  return [x * s, y * s, z * s, Math.cos(a / 2)];
};
const fromTo = (a, b) => {
  const la = Math.hypot(...a) || 1,
    lb = Math.hypot(...b) || 1,
    d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / la / lb,
    q = [(a[1] * b[2] - a[2] * b[1]) / la / lb, (a[2] * b[0] - a[0] * b[2]) / la / lb, (a[0] * b[1] - a[1] * b[0]) / la / lb, 1 + d],
    n = Math.hypot(...q) || 1;
  return q.map((v) => v / n);
};

const SKIN = `
uniform sampler2D bones, morphs; uniform float lod; attribute float row; attribute vec4 bj, bw; attribute float mi; flat varying int vRow; varying vec3 vWorld;
vec4 bt(int c) { return texelFetch(bones, ivec2(c, int(row + .5)), 0); }
vec3 bp, bn; void skin() { bp = position; bn = normal;
 if (lod < .5 && mi > -.5) { vec4 a = bt(${NB * 3 + 6}), b = bt(${NB * 3 + 7}), c = bt(${
  NB * 3 + 8
}); float w[10] = float[10](a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w, c.x, c.y); int k = int(mi + .5) * 10; for (int i = 0; i < 10; i++) if (w[i] > .004) bp += w[i] * texelFetch(morphs, ivec2((k + i) & 255, (k + i) >> 8), 0).xyz; }
 vec4 A = vec4(0.), B = A, C = A; for (int i = 0; i < 4; i++) { int j = int(bj[i] + .5) * 3; A += bw[i] * bt(j); B += bw[i] * bt(j + 1); C += bw[i] * bt(j + 2); }
 vec4 p = vec4(bp, 1.); bp = vec3(dot(A, p), dot(B, p), dot(C, p)); bn = normalize(vec3(dot(A.xyz, bn), dot(B.xyz, bn), dot(C.xyz, bn))); vRow = int(row + .5); vWorld = bp; }`;

export class People extends THREE.Group {
  constructor(R, cap = 128) {
    super();
    this.cap = cap;
    this.rows = [];
    this.bodies = {};
    this.loading = {};
    this.data = new Float32Array(cap * W * 4);
    const t = this.tex = new THREE.DataTexture(this.data, W, cap, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    this.aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
    this.mats = [];
    this.env = null;
    this.frustumCulled = false;
    this.fr = new THREE.Frustum();
    this.pv = new THREE.Matrix4();
    this.sph = new THREE.Sphere(new THREE.Vector3(), 1.15);
    this.tick = 0;
    this.now = 0;
    this.G = new Float32Array(NB * 4);
    this.X = new Float32Array(NB * 3);
    this.Q = new Float32Array(NB * 4);
    this.Q2 = new Float32Array(NB * 4);
  }
  async open() {
    const J = await (await fetch('./data/people/moves.json')).json();
    this.par = J.parent;
    this.ix = Object.fromEntries(J.bones.map((b, i) => [b, i]));
    this.rest = {};
    for (const s of 'mf') {
      const r = J.rest[s], RI = new Float32Array(NB * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion();
      r.rot.forEach((v, i) => {
        m.set(v[0], v[1], v[2], 0, v[3], v[4], v[5], 0, v[6], v[7], v[8], 0, 0, 0, 0, 1);
        q.setFromRotationMatrix(m).toArray(RI, i * 4);
        RI[i * 4] *= -1;
        RI[i * 4 + 1] *= -1;
        RI[i * 4 + 2] *= -1;
      });
      this.rest[s] = { off: new Float32Array(r.off.flat()), pos: new Float32Array(r.pos.flat()), RI };
    }
    this.clips = {};
    for (const k in J.clips) {
      const c = J.clips[k],
        q = new Int16Array(raw(c.q)),
        h = new Int16Array(raw(c.h)),
        F = new Float32Array(q.length),
        H = new Float32Array(h.length);
      for (let i = 0; i < q.length; i++) F[i] = q[i] / 32767;
      for (let i = 0; i < h.length; i++) H[i] = h[i] / 8000;
      this.clips[k] = { n: c.n, q: F, h: H, once: c.once, speed: c.speed, len: c.n / J.fps };
    }
    this.fps = J.fps;
    this.take = (L) => {
      for (const k in L) {
        const c = L[k], q = new Int16Array(raw(c.q)), h = new Int16Array(raw(c.h));
        this.clips[k] = { n: c.n, q: Float32Array.from(q, (v) => v / 32767), h: Float32Array.from(h, (v) => v / 8000), once: c.once, bpm: c.bpm, len: c.n / J.fps };
      }
    };
    this.chain = {};
    for (const s of 'LR') {
      const root = this.ix[s + ' UpperArm'];
      this.chain[s] = [];
      for (let i = root; i < NB; i++) {
        let p = i;
        while (p > root) p = this.par[p];
        if (p === root) this.chain[s].push(i);
      }
    }
    this.headSet = [4, 5, 6, 7];
  }
  /** Dancing, clapping, cheering: fetched once the room is open. */
  more() {
    return this.extra ??= fetch('./data/people/party.json').then((r) => r.json()).then((j) => this.take(j.clips)).catch((e) => {
      this.extra = null;
      throw e;
    });
  }
  /** Both arms do something else for a while, whatever the rest of the body is at: clapping on a chair, cheering while dancing. */
  arms(p, name, s, at = 0) {
    const c = this.clips[`${p.s}_${name}`];
    if (!c) return this.more().then(() => this.clips[`${p.s}_${name}`] && this.arms(p, name, s, at)).catch(() => {});
    p.over = { c, t: at, w: p.over?.w || 0, left: s };
  }
  pic(u, raw) {
    return new Promise((ok, no) =>
      new THREE.TextureLoader().load(
        './data/people/' + u,
        (t) => {
          t.flipY = true;
          t.colorSpace = raw ? THREE.NoColorSpace : THREE.SRGBColorSpace;
          t.anisotropy = this.aniso;
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          ok(t);
        },
        undefined,
        no,
      )
    );
  }
  load(id) {
    return this.loading[id] ??= this.#load(id);
  }
  async #load(id) {
    const J = await (await fetch(`./data/people/${id}.json`)).json(),
      [map, nr, hair] = await Promise.all([this.pic(id + '.webp'), late ? later(`people/${id}`, () => this.pic(id + '_n.webp', 1)) : this.pic(id + '_n.webp', 1), J.hair ? this.pic(id + '_h.webp') : null]);
    const L0 = J.lod[0],
      mi = new Uint16Array(raw(L0.mi)),
      md = new Int16Array(raw(L0.m)),
      mh = Math.ceil(mi.length * MO / 256),
      mt = new Float32Array(256 * mh * 4);
    for (let i = 0; i < mi.length * MO; i++) for (let k = 0; k < 3; k++) mt[i * 4 + k] = md[i * 3 + k] / 30000;
    const morphs = new THREE.DataTexture(mt, 256, mh, THREE.RGBAFormat, THREE.FloatType);
    morphs.needsUpdate = true;
    const B = { id, sex: J.sex, map, lods: [], hi: false };
    const make = (hairy, lod) => {
      const m = new THREE.MeshStandardMaterial({
        map: hairy ? hair : map,
        normalMap: hairy ? null : nr,
        side: hairy ? THREE.DoubleSide : THREE.FrontSide,
        roughness: hairy ? .62 : 1,
        envMap: this.env,
        alphaTest: hairy ? .35 : 0,
        alphaToCoverage: hairy,
      });
      const U = { bones: { value: this.tex }, morphs: { value: morphs }, lod: { value: lod }, soft: { value: 1 } };
      m.userData.U = U;
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace(
          '#include <beginnormal_vertex>',
          'skin(); vec3 objectNormal = bn;',
        ).replace('#include <begin_vertex>', 'vec3 transformed = bp;');
        const nm = THREE.ShaderChunk.normal_fragment_maps.replace(
          'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0',
          'vec3 mapN = vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.); mapN.xy *= vMapUv.x > .5 ? .8 : 1.; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)))',
        );
        if (nm === THREE.ShaderChunk.normal_fragment_maps) throw new Error('people normals');
        const lm = THREE.ShaderChunk.lights_fragment_maps.replace(
          'irradiance += getIBLIrradiance( geometryNormal );',
          'irradiance += air(geometryNormal, vWorld) * PI;',
        );
        if (lm === THREE.ShaderChunk.lights_fragment_maps) throw new Error('people light');
        s.fragmentShader = s.fragmentShader.replace(
          '#include <common>',
          `#include <common>\nuniform sampler2D bones; flat varying int vRow; varying vec3 vWorld;
vec3 air(vec3 nv, vec3 w) { vec3 n = transformNormalByInverseViewMatrix(nv, viewMatrix), q = n * n; return q.x * texelFetch(bones, ivec2(${
            NB * 3
          } + (n.x < 0. ? 1 : 0), vRow), 0).rgb + q.y * texelFetch(bones, ivec2(${
            NB * 3 + 2
          } + (n.y < 0. ? 1 : 0), vRow), 0).rgb + q.z * texelFetch(bones, ivec2(${NB * 3 + 4} + (n.z < 0. ? 1 : 0), vRow), 0).rgb; }`,
        )
          .replace('#include <normal_fragment_maps>', nm).replace(
            '#include <roughnessmap_fragment>',
            hairy
              ? 'float roughnessFactor = roughness;'
              : 'float roughnessFactor = clamp(texture2D(normalMap, vNormalMapUv).b, .3, 1.); if (vMapUv.x > .5) roughnessFactor = .36 + roughnessFactor * .42;',
          ).replace('#include <lights_fragment_maps>', lm)
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>\n{ float l = clamp(dot(irradiance, vec3(.25)), .05, 1.6); reflectedLight.indirectSpecular *= l * ${
              hairy ? '.5' : '(vMapUv.x > .5 ? .55 : .7)'
            }; ${
              hairy ? '' : `
 float skin = step(.5, vMapUv.x) * smoothstep(.02, .12, diffuseColor.r - diffuseColor.b); vec3 vn = normalize(vViewPosition); float rim = pow(1. - clamp(dot(normal, vn), 0., 1.), 3.); // light that travels through skin
 reflectedLight.indirectDiffuse += skin * diffuseColor.rgb * vec3(.11, .05, .03) * l * (.5 + rim * 1.5); reflectedLight.directDiffuse *= mix(vec3(1.), vec3(1.02, .985, .97), skin);`
            } }`,
          );
      };
      m.customProgramCacheKey = () => 'person' + hairy;
      this.mats.push(m);
      return m;
    };
    const depth = (hairy, lod) => {
      const m = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: hairy ? hair : null,
          alphaTest: hairy ? .4 : 0,
          side: THREE.DoubleSide,
        }),
        U = { bones: { value: this.tex }, morphs: { value: morphs }, lod: { value: 1 } };
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace(
          '#include <common>',
          '#include <common>\n' + SKIN.replace('flat varying int vRow; varying vec3 vWorld;', '').replace('vRow = int(row + .5); vWorld = bp;', ''),
        ).replace('#include <begin_vertex>', 'skin(); vec3 transformed = bp;');
      };
      m.customProgramCacheKey = () => 'personshade' + hairy;
      return m;
    };
    J.lod.forEach((L, lod) => {
      const n = L.n,
        P = new Int16Array(raw(L.p)),
        F = new Float32Array(n * 3),
        at = (a, k, z) => new THREE.BufferAttribute(a, k, z),
        M = new Float32Array(n).fill(-1);
      for (let i = 0; i < n * 3; i++) F[i] = P[i] / 8000;
      if (!lod) mi.forEach((v, i) => M[v] = i);
      const A = {
          position: at(F, 3),
          normal: at(new Int8Array(raw(L.nr)), 3, true),
          uv: at(new Uint16Array(raw(L.uv)), 2, true),
          bj: at(new Uint8Array(raw(L.j)), 4),
          bw: at(new Uint8Array(raw(L.w)), 4, true),
          mi: at(M, 1),
        },
        row = new THREE.InstancedBufferAttribute(new Float32Array(this.cap), 1);
      row.setUsage(THREE.DynamicDrawUsage);
      const set = { row, n: 0, g: [] };
      for (const [k, h] of [['t', false], ['th', true]]) {
        const ix = new Uint16Array(raw(L[k]));
        if (!ix.length || (h && !hair)) continue;
        const g = new THREE.InstancedBufferGeometry();
        for (const a in A) g.setAttribute(a, A[a]);
        g.setAttribute('row', row);
        g.setIndex(at(ix, 1));
        g.instanceCount = 0;
        const o = new THREE.Mesh(g, make(h, lod));
        o.customDepthMaterial = depth(h, lod);
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = true;
        o.renderOrder = h ? 2 : 1;
        this.add(o);
        set.g.push(g);
      }
      B.lods.push(set);
    });
    this.bodies[id] = B;
    return B;
  }
  sharp(B) {
    if (B.hi) return;
    B.hi = true;
    this.pic(B.id + '_hi.webp').then((t) => {
      const old = B.map;
      this.mats.forEach((m) => {
        if (m.map === old) m.map = t;
      });
      B.map = t;
      old.dispose();
    }).catch(() => {});
  }
  setEnv(t) {
    this.env = t;
    this.mats.forEach((m) => {
      m.envMap = t;
      m.needsUpdate = true;
    });
  }
  /** A new person. x, z on the floor; yaw 0 looks towards the windows (-z). */
  put(id, x, z, yaw) {
    const B = this.bodies[id], s = B.sex;
    let row = 0;
    while (this.rows[row]) row++;
    if (row >= this.cap) return null;
    return this.rows[row] = {
      row,
      B,
      s,
      x,
      z,
      yaw,
      y: 0,
      clip: this.clips[s + '_idle_neutral_01'],
      t: Math.random() * 9,
      from: null,
      k: 1,
      dur: .3,
      rate: 1,
      type: 0,
      typeTo: 0,
      mouse: 0,
      raise: 0,
      raiseTo: 0,
      look: null,
      lk: [0, 0],
      face: new Float32Array(MO),
      mood: 0,
      blink: 1 + Math.random() * 4,
      say: null,
      tap: 1,
      tapTo: 1,
      nod: 0,
      seed: Math.random() * 99,
      ox: 0,
      oz: 0,
      air: new Float32Array(18),
      hidden: false,
      head: [x, 1.6, z],
      hf: [0, 0, -1],
    };
  }
  drop(p) {
    this.rows[p.row] = null;
  }
  /** Start a movement, blending from whatever they were doing. */
  play(p, name, o = {}) {
    const c = this.clips[`${p.s}_${name}`];
    if (!c || (p.clip === c && !o.again && !c.once)) return c;
    p.from = { c: p.clip, t: p.t, ox: p.ox, oz: p.oz };
    p.clip = c;
    p.t = o.at ?? (c.once ? 0 : Math.random() * c.len);
    p.k = 0;
    p.dur = o.blend ?? .35;
    p.rate = o.rate ?? 1;
    p.done = o.done || null;
    p.name = name;
    return c;
  }
  #sample(c, t, Q, h) {
    let f = t * this.fps;
    const n = c.n;
    if (c.once) f = clamp(f, 0, n - 1.001);
    else f = ((f % n) + n) % n;
    const a = Math.floor(f), b = c.once ? Math.min(n - 1, a + 1) : (a + 1) % n, k = f - a, A = a * NB * 4, B = b * NB * 4;
    for (let i = 0; i < NB * 4; i += 4) {
      const q = c.q;
      let d = q[A + i] * q[B + i] + q[A + i + 1] * q[B + i + 1] + q[A + i + 2] * q[B + i + 2] + q[A + i + 3] * q[B + i + 3],
        s = d < 0 ? -k : k,
        r = 1 - k,
        x = q[A + i] * r + q[B + i] * s,
        y = q[A + i + 1] * r + q[B + i + 1] * s,
        z = q[A + i + 2] * r + q[B + i + 2] * s,
        w = q[A + i + 3] * r + q[B + i + 3] * s,
        l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
      Q[i] = x * l;
      Q[i + 1] = y * l;
      Q[i + 2] = z * l;
      Q[i + 3] = w * l;
    }
    for (let j = 0; j < 3; j++) h[j] = c.h[a * 3 + j] * (1 - k) + c.h[b * 3 + j] * k;
  }
  pose(p, dt, eye) {
    const { Q, Q2, G, X, ix } = this,
      r = this.rest[p.s],
      h = [0, 0, 0],
      v = [0, 0, 0],
      S = Math.sin(p.yaw),
      C = Math.cos(p.yaw),
      T = p.seed + this.now;
    if (!isFinite(p.mouse)) p.mouse = 0; // one bad number here would stay, and take the whole body with it
    if (!isFinite(p.tap)) p.tap = 0;
    p.t += dt * p.rate;
    if (p.clip.once && p.t >= p.clip.len - .07) {
      const d = p.done;
      p.done = null;
      if (d) d();
    }
    this.#sample(p.clip, p.t, Q, h);
    h[0] += p.ox;
    h[2] += p.oz;
    if (p.from) {
      p.k += dt / p.dur;
      if (p.k >= 1) p.from = null;
      else {
        const g = [0, 0, 0], k = ease(p.k), f = p.from;
        f.t += dt;
        this.#sample(f.c, f.t, Q2, g);
        g[0] += f.ox;
        g[2] += f.oz;
        if (f.dy != null) {
          const c = Math.cos(f.dy), n = Math.sin(f.dy), x = g[0] * c + g[2] * n, o = [0, 0, 0, 0];
          g[2] = -g[0] * n + g[2] * c + f.dz;
          g[0] = x + f.dx;
          qmul(o, 0, axis(0, 1, 0, f.dy), 0, Q2, 0);
          Q2.set(o);
        }
        for (let i = 0; i < NB * 4; i += 4) {
          const d = Q[i] * Q2[i] + Q[i + 1] * Q2[i + 1] + Q[i + 2] * Q2[i + 2] + Q[i + 3] * Q2[i + 3], a = d < 0 ? k - 1 : 1 - k;
          let l = 0;
          for (let j = 0; j < 4; j++) {
            Q[i + j] = Q[i + j] * k + Q2[i + j] * a;
            l += Q[i + j] ** 2;
          }
          l = 1 / Math.sqrt(l);
          for (let j = 0; j < 4; j++) Q[i + j] *= l;
        }
        for (let j = 0; j < 3; j++) h[j] = h[j] * k + g[j] * (1 - k);
      }
    }
    const mix = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt * s));
    p.type = mix(p.type, p.typeTo, 5);
    p.raise = mix(p.raise, p.raiseTo, 5);
    p.tap = mix(p.tap, p.tapTo, 6);
    p.nod = Math.max(0, p.nod - dt);
    /* a sip now and then: up to the mouth, a moment there, and down again */
    p.hold = mix(p.hold || 0, p.holds ? 1 : 0, 4);
    if (p.holds && !p.say) {
      p.sipIn = (p.sipIn ?? 1.5 + Math.random() * 3) - dt;
      if (p.sipIn < 0) {
        p.sipT = 0;
        p.sipIn = 9 + Math.random() * 12;
      }
    }
    if (p.sipT != null && (p.sipT += dt / 3.4) >= 1) p.sipT = null;
    p.sip = p.sipT == null ? 0 : ease(clamp(p.sipT / .32, 0, 1)) * ease(clamp((1 - p.sipT) / .34, 0, 1));
    /* a glass on the table: the hand goes to it, up to the mouth, back again, and lets go */
    let gw = 0;
    if (p.glassT != null) {
      if ((p.glassT += dt / 5.2) >= 1) p.glassT = null;
      else {
        const u = p.glassT, go = (a, b) => ease(clamp((u - a) / (b - a), 0, 1));
        gw = go(0, .2) * (1 - go(.84, 1));
        p.lift = go(.2, .42) * (1 - go(.62, .84));
        p.tip = go(.36, .48) * (1 - go(.56, .68));
      }
    }
    p.carry = p.glassT != null && p.glassT > .19 && p.glassT < .85;
    for (const [amount, clip, at] of [[p.raise, '_wave_01', .42], [gw, '_drink_idle', .3]]) {
      if (amount < .01) continue;
      const w = this.clips[p.s + clip], f = w.n * at + (clip === '_wave_01' ? Math.sin(T * 1.7) * w.n * .035 : 0);
      this.#sample(w, f / this.fps, Q2, v);
      for (const i of [ix['R Clavicle'], ...this.chain.R]) {
        let l = 0;
        const o = i * 4, d = Q[o] * Q2[o] + Q[o + 1] * Q2[o + 1] + Q[o + 2] * Q2[o + 2] + Q[o + 3] * Q2[o + 3], s = d < 0 ? -1 : 1;
        for (let j = 0; j < 4; j++) {
          Q[o + j] = Q[o + j] * (1 - amount) + Q2[o + j] * s * amount;
          l += Q[o + j] ** 2;
        }
        l = 1 / Math.sqrt(l);
        for (let j = 0; j < 4; j++) Q[o + j] *= l;
      }
    }
    if (p.over) {
      const o = p.over;
      o.left -= dt;
      o.t += dt;
      o.w = clamp(o.w + (o.left > 0 ? dt : -dt) / .32, 0, 1);
      if (o.left < 0 && !o.w) p.over = null;
      else {
        /* hands off the keyboard for it */
        p.type *= 1 - o.w;
        const k0 = ease(o.w);
        this.#sample(o.c, o.t, Q2, v);
        for (const i of [ix['L Clavicle'], ix['R Clavicle'], ...this.chain.L, ...this.chain.R]) {
          let l = 0;
          const e = i * 4, d = Q[e] * Q2[e] + Q[e + 1] * Q2[e + 1] + Q[e + 2] * Q2[e + 2] + Q[e + 3] * Q2[e + 3], s = d < 0 ? -1 : 1;
          for (let j = 0; j < 4; j++) {
            Q[e + j] = Q[e + j] * (1 - k0) + Q2[e + j] * s * k0;
            l += Q[e + j] ** 2;
          }
          l = 1 / Math.sqrt(l);
          for (let j = 0; j < 4; j++) Q[e + j] *= l;
        }
      }
    }
    const curl = Math.max(p.hold * .9, gw * 1.6);
    if (curl > .02) { // the hand closes round the mug or the glass
      for (let f = 1; f < 5; f++) {
        for (const [b, k] of [['', .06], ['1', .14], ['2', .1]]) {
          const i = ix[`R Finger${f}${b}`] * 4, o = [0, 0, 0, 0];
          qmul(o, 0, Q, i, axis(0, 0, 1, k * curl), 0);
          Q.set(o, i);
        }
      }
    }
    if (p.type > .02) {
      for (const s of 'LR') {
        for (let f = 1; f < 5; f++) {
          const i = ix[`${s} Finger${f}`] * 4,
            n = Math.max(0, Math.sin(T * (9 + f * 2.3) + f * 2.1 + (s === 'L' ? 1.3 : 4))) *
              Math.max(0, Math.sin(T * 1.9 + (s === 'L' ? 0 : 2)) + .55),
            a = axis(0, 0, 1, -.26 * n * p.type * p.tap),
            o = [0, 0, 0, 0];
          qmul(o, 0, Q, i, a, 0);
          Q.set(o, i);
        }
      }
    }
    // where the head wants to turn
    let yaw = 0, pit = 0;
    if (p.look) {
      const d = [p.look[0] - p.head[0], p.look[1] - p.head[1], p.look[2] - p.head[2]],
        a = Math.atan2(-d[0], -d[2]),
        b = Math.atan2(-p.hf[0], -p.hf[2]),
        e = Math.atan2(d[1], Math.hypot(d[0], d[2])),
        g = Math.asin(clamp(p.hf[1], -1, 1));
      yaw = ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(yaw) > 2.2) yaw = 0;
      yaw = clamp(yaw, -1.15, 1.15);
      pit = clamp(e - g, -.6, .5);
    }
    p.lk[0] = mix(p.lk[0], yaw, 5);
    p.tw = mix(p.tw || 0, p.twTo || 0, 3);
    p.lk[1] = mix(p.lk[1], pit, 5);
    const R0 = axis(0, 1, 0, p.yaw), par = this.par, tmp = [0, 0, 0, 0], nod = (p.say ? Math.sin(T * 5.1) * .025 * (.4 + (p.loud ?? 1)) + Math.sin(T * 2.3) * .03 : 0) - (p.nod > 0 ? Math.sin(Math.min(1, p.nod) * Math.PI) * (.5 + .5 * Math.sin(p.nod * 11)) * .11 : 0);
    const hp = -S, hq = -C; // which way the body faces
    const turn = (share, extra = 0) => {
      const a = axis(0, 1, 0, p.lk[0] * share),
        f = p.yaw + p.lk[0],
        b = axis(Math.cos(f), 0, -Math.sin(f), p.lk[1] * share + extra),
        o = [0, 0, 0, 0];
      qmul(o, 0, b, 0, a, 0);
      return o;
    };
    for (let i = 0; i < NB; i++) {
      const o = i * 4, j = i * 3, u = par[i];
      if (u < 0) {
        qmul(G, o, R0, 0, Q, o);
        X[j] = p.x + h[0] * C + h[2] * S;
        X[j + 1] = p.y + h[1];
        X[j + 2] = p.z - h[0] * S + h[2] * C;
        continue;
      }
      rot(G, u * 4, r.off[j], r.off[j + 1], r.off[j + 2], v);
      X[j] = X[u * 3] + v[0];
      X[j + 1] = X[u * 3 + 1] + v[1];
      X[j + 2] = X[u * 3 + 2] + v[2];
      qmul(G, o, G, u * 4, Q, o);
      if (i > 0 && i < 4 && Math.abs(p.tw) > .004) {
        const o2 = [0, 0, 0, 0];
        qmul(o2, 0, axis(0, 1, 0, p.tw / 3), 0, G, o);
        G.set(o2, o);
      }
      if (i === 5) {
        qmul(tmp, 0, G, o, r.RI, o);
        rot(tmp, 0, 0, 0, -1, p.hf);
        const a = -p.lk[0] * .45, f = p.hf, x = f[0] * Math.cos(a) + f[2] * Math.sin(a);
        f[2] = -f[0] * Math.sin(a) + f[2] * Math.cos(a);
        f[0] = x;
        f[1] = Math.sin(Math.asin(clamp(f[1], -1, 1)) - p.lk[1] * .35);
      }
      if (i === 4) {
        qmul(tmp, 0, turn(.45), 0, G, o);
        if (Math.abs(p.lk[1]) + Math.abs(p.lk[0]) > .001) tmp[3] = tmp[3];
        const t2 = [0, 0, 0, 0];
        qmul(t2, 0, turn(0), 0, tmp, 0);
        G.set(t2, o);
      } else if (i === 5) {
        qmul(tmp, 0, turn(.42, nod + ((p.sip || 0) + (p.glassT != null ? p.tip : 0)) * .15), 0, G, o);
        G.set(tmp, o);
        p.head = [X[j], X[j + 1] + .07, X[j + 2]];
      } else if (i === 6 || i === 7) {
        const sx = Math.sin(Math.floor(T * .9) * 12.99) * .06;
        qmul(tmp, 0, axis(0, 1, 0, p.lk[0] * .1 + sx), 0, G, o);
        G.set(tmp, o);
      }
    }
    if (p.type > .02) { for (const s of 'LR') this.#reach(p, s, r, S, C, T); }
    if (p.sip > .01) {
      /* where the wrist has to be for the rim to touch the lips */
      const f = p.sipYaw = p.yaw + p.lk[0] * .8, s = Math.sin(f), c = Math.cos(f), m = p.head, a = ix['R Hand'] * 3, b = ix['R Finger2'] * 3, F = .175;
      this.#reach(p, 'R', r, S, C, T, [
        m[0] - s * F - (X[b] - X[a]) / 2 + S * .03,
        m[1] - .12 - (X[b + 1] - X[a + 1]) / 2 + .05,
        m[2] - c * F - (X[b + 2] - X[a + 2]) / 2 + C * .03,
      ], p.sip);
    }
    if (gw > .01) {
      const f = p.sipYaw = p.yaw + p.lk[0] * .8, s = Math.sin(f), c = Math.cos(f), m = p.head, a = ix['R Hand'] * 3, b = ix['R Finger2'] * 3, F = .188, k = p.lift, g = p.glass;
      const w = [m[0] - s * F, m[1] - .125, m[2] - c * F].map((q, i) => g[i] + (q - g[i]) * k);
      w[1] += Math.sin(k * Math.PI) * .03;
      this.#reach(p, 'R', r, S, C, T, [
        w[0] - (X[b] - X[a]) / 2 + S * .03,
        w[1] - (X[b + 1] - X[a + 1]) / 2 + .075,
        w[2] - (X[b + 2] - X[a + 2]) / 2 + C * .03,
      ], gw);
    }
    // out to the picture the graphics card reads
    const D = this.data, k = p.row * W * 4, M = tmp;
    for (let i = 0; i < NB; i++) {
      const o = i * 4, j = i * 3, w = k + i * 12;
      qmul(M, 0, G, o, r.RI, o);
      const x = M[0],
        y = M[1],
        z = M[2],
        q = M[3],
        a = r.pos[j],
        b = r.pos[j + 1],
        c = r.pos[j + 2],
        m0 = 1 - 2 * (y * y + z * z),
        m1 = 2 * (x * y - z * q),
        m2 = 2 * (x * z + y * q),
        m3 = 2 * (x * y + z * q),
        m4 = 1 - 2 * (x * x + z * z),
        m5 = 2 * (y * z - x * q),
        m6 = 2 * (x * z - y * q),
        m7 = 2 * (y * z + x * q),
        m8 = 1 - 2 * (x * x + y * y);
      D[w] = m0;
      D[w + 1] = m1;
      D[w + 2] = m2;
      D[w + 3] = X[j] - m0 * a - m1 * b - m2 * c;
      D[w + 4] = m3;
      D[w + 5] = m4;
      D[w + 6] = m5;
      D[w + 7] = X[j + 1] - m3 * a - m4 * b - m5 * c;
      D[w + 8] = m6;
      D[w + 9] = m7;
      D[w + 10] = m8;
      D[w + 11] = X[j + 2] - m6 * a - m7 * b - m8 * c;
    }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) D[k + (NB * 3 + i) * 4 + j] = p.air[i * 3 + j];
    this.#face(p, dt);
    D.set(p.face, k + (NB * 3 + 6) * 4);
    if (p.holds || p.carry) {
      const i = ix['R Hand'], f = ix['R Finger2'];
      p.grip = { x: X[i * 3], y: X[i * 3 + 1], z: X[i * 3 + 2], q: [G[i * 4], G[i * 4 + 1], G[i * 4 + 2], G[i * 4 + 3]], f: [X[f * 3], X[f * 3 + 1], X[f * 3 + 2]] };
    }
    p.at = [X[0], X[1], X[2]];
    p.feet = [(X[ix['L Foot'] * 3] + X[ix['R Foot'] * 3]) / 2, (X[ix['L Foot'] * 3 + 2] + X[ix['R Foot'] * 3 + 2]) / 2];
  }
  #reach(p, s, r, S, C, T, to = null, w = p.type) { // a hand to the keyboard or mouse; the recorded wrist angle is kept
    const { G, X, ix } = this,
      a = ix[s + ' UpperArm'],
      b = ix[s + ' Forearm'],
      c = ix[s + ' Hand'],
      sg = s === 'L' ? -1 : 1,
      g = (i) => [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]],
      A = g(a),
      E = g(b),
      H = g(c),
      ms = s === 'R' ? p.mouse : 0,
      lx = sg * .1 * (1 - ms) + .3 * ms + Math.sin(T * .8 + sg) * .012,
      lz = -.385 + Math.sin(T * 1.1 + sg * 2) * .008,
      ly = .795 + Math.max(0, Math.sin(T * 7 + sg)) * .004 * p.tap;
    const t = to || [p.x + p.ox * C + lx * C + lz * S, ly, p.z - lx * S + lz * C],
      W2 = H.map((q, i) => q + (t[i] - q) * w),
      l1 = Math.hypot(E[0] - A[0], E[1] - A[1], E[2] - A[2]),
      l2 = Math.hypot(H[0] - E[0], H[1] - E[1], H[2] - E[2]),
      d = W2.map((q, i) => q - A[i]);
    let L = Math.hypot(...d);
    const m = Math.min(L, (l1 + l2) * .995),
      n = d.map((q) => q / L),
      x = (l1 * l1 - l2 * l2 + m * m) / (2 * m),
      y = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
      pole = [E[0] - A[0] + sg * C * .08, E[1] - A[1] - .12, E[2] - A[2] - sg * S * .08],
      pd = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2],
      pp = pole.map((q, i) => q - n[i] * pd),
      pl = Math.hypot(...pp) || 1,
      E2 = A.map((q, i) => q + n[i] * x + pp[i] / pl * y),
      H2 = A.map((q, i) => q + n[i] * m);
    const q1 = fromTo(E.map((q, i) => q - A[i]), E2.map((q, i) => q - A[i])),
      q2 = fromTo(H.map((q, i) => q - E[i]), H2.map((q, i) => q - E2[i])),
      o = [0, 0, 0, 0];
    qmul(o, 0, q1, 0, G, a * 4);
    G.set(o, a * 4);
    qmul(o, 0, q2, 0, G, b * 4);
    G.set(o, b * 4);
    X.set(E2, b * 3);
    const v = H2.map((q, i) => q - H[i]);
    for (const i of this.chain[s]) if (i >= c) { for (let j = 0; j < 3; j++) X[i * 3 + j] += v[j]; }
  }
  /** Say something: the mouth follows the letters. Returns how long it takes. */
  talk(p, text, rate = 1, dur = 0, env = null) {
    const t = text.toLowerCase().replace(/[^a-z .,?!]/g, ''), L = [];
    let at = 0;
    for (const ch of t) {
      const k = 'a'.includes(ch)
          ? 0
          : 'ei'.includes(ch)
          ? 1
          : 'o'.includes(ch)
          ? 2
          : 'uwq'.includes(ch)
          ? 3
          : 'bmp'.includes(ch)
          ? 4
          : 'fvszcjxt'.includes(ch)
          ? 5
          : -1,
        d = ch === ' ' ? .035 : ',.?!'.includes(ch) ? .3 : k >= 0 && k < 4 ? .082 : .056;
      L.push([at, k, d]);
      at += d / rate;
    }
    if (dur && at) {
      const k = dur / at;
      for (const l of L) {
        l[0] *= k;
        l[2] *= k;
      }
      at = dur;
    }
    p.say = { L, i: 0, t: 0, end: at, env };
    return at;
  }
  hush(p) {
    p.say = null;
  }
  #face(p, dt) {
    const F = p.face, T = [0, 0, 0, 0, 0, 0];
    if (p.say) {
      const s = p.say;
      s.t += dt;
      while (s.i < s.L.length - 1 && s.L[s.i + 1][0] <= s.t) s.i++;
      const k = s.L[s.i][1];
      /* how far the mouth opens follows how loud the voice is at that moment */
      const v = s.env ? s.env[Math.min(s.env.length - 1, Math.floor(s.t * 50))] ?? 0 : 1;
      p.loud = v;
      if (k >= 0) T[k] = k < 4 ? .2 * Math.min(1, v * 4) + .62 * v : .8 * Math.min(1, v * 2 + (k === 4 ? .5 : 0));
      else if (s.L[s.i][2] < .3) T[1] = .22 * v;
      if (s.t > s.end) p.say = null;
    }
    const e = 1 - Math.exp(-dt * 20);
    for (let i = 0; i < 6; i++) F[i] += (T[i] - F[i]) * e;
    p.blink -= dt;
    F[6] = p.blink < .14 ? Math.sin(clamp(p.blink / .14, 0, 1) * Math.PI) : 0;
    if (p.blink < 0) p.blink = Math.random() < .12 ? .26 : 1.8 + Math.random() * 4.5;
    const m = p.mood, f = 1 - Math.exp(-dt * 4);
    p.smile = Math.max(0, (p.smile || 0) - dt);
    F[7] += ((p.smile > 3 ? .9 : p.smile > 0 ? .55 : m > 0 ? m * .5 : p.warm ? (m < 0 ? .17 : .24) + .07 * Math.sin(this.now * .43 + p.seed) : p.say ? .12 : 0) - F[7]) * f;
    F[8] += ((p.say ? .25 + .25 * Math.sin(this.now * 1.7 + p.seed) : m === -1 ? (p.warm ? .42 + .12 * Math.sin(this.now * .5 + p.seed) : .15) : p.warm ? Math.max(0, .5 * Math.sin(this.now * .61 + p.seed * 3) - .22) : 0) - F[8]) * f;
    /* asking you something is an open look, not a cross one */
    F[9] += ((m === -1 && !p.warm ? .1 : 0) - F[9]) * f;
  }
  /** One step for everybody: pose, then hand each body and detail level its list. */
  step(dt, cam, light) {
    this.now = (this.now || 0) + dt;
    this.tick++;
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.fr.setFromProjectionMatrix(this.pv);
    for (const b in this.bodies) for (const l of this.bodies[b].lods) l.n = 0;
    for (const p of this.rows) {
      if (!p) continue;
      const d = Math.hypot(p.x - cam.position.x, cam.position.y - 1.2, p.z - cam.position.z);
      p.far = d;
      this.sph.center.set(p.x, 1, p.z);
      const seen = this.fr.intersectsSphere(this.sph), slow = !seen || d > 11 ? 3 : 1;
      p.owe = (p.owe || 0) + dt;
      if (slow === 1 || (this.tick + p.row) % slow === 0) {
        light(p);
        this.pose(p, Math.min(p.owe, .12));
        p.owe = 0;
      }
      if (p.hidden || p.away || (!seen && d > 6)) continue;
      const L = p.B.lods[d < 5.5 ? 0 : d < 13 ? 1 : 2];
      L.row.array[L.n++] = p.row;
      if (d < 2.6) this.sharp(p.B);
    }
    for (const b in this.bodies) {
      for (const l of this.bodies[b].lods) {
        l.row.needsUpdate = true;
        for (const g of l.g) g.instanceCount = l.n;
      }
    }
    this.tex.needsUpdate = true;
  }
}
