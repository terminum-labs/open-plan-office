// The camera: soft contact shadows, glow round bright things, background blur while you talk, film contrast and a little grain.
import * as THREE from 'three';
const V = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const v4 = () => [0, 1, 2, 3].map(() => new THREE.Vector3());
export class Film {
  constructor(R) {
    this.R = R;
    this.sc = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.sc.add(this.quad);
    this.focus = 0;
    this.dist = 3;
    this.exposure = 1;
    this.t = 0;
    const m = (f, U) =>
      new THREE.ShaderMaterial({
        vertexShader: V,
        fragmentShader: f,
        uniforms: Object.fromEntries(Object.entries(U).map(([k, v]) => [k, { value: v }])),
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    const C = THREE.ShaderChunk.tonemapping_pars_fragment,
      a = C.indexOf('vec3 AgXToneMapping('),
      pre = C.slice(C.indexOf('const mat3 LINEAR_REC2020_TO_LINEAR_SRGB'), a),
      body = C.slice(a, C.indexOf('\n}', a) + 2);
    const film = body.replace(
      /color = agxDefaultContrastApprox\( color \);/,
      (q) =>
        q +
        '\n color = clamp(color, 0., 1.); { float l; color = pow(color, vec3(1.32)) * 1.075; l = dot(color, vec3(.2627, .678, .0593)); color = mix(vec3(l), color, 1.1); }',
    );
    if (film === body || a < 0) throw new Error('film curve');
    this.ao = m(
      `varying vec2 u; uniform sampler2D z; uniform mat4 P, I; uniform vec2 px; uniform float seed;
 /* always the middle of a pixel: this pass is half as fine, so its own middles lie on the border between two, and rounding would draw a pattern */
 vec3 at(vec2 q) { q = (floor(q / px + .001) + .5) * px; vec4 p = I * vec4(q * 2. - 1., texture2D(z, q).r * 2. - 1., 1.); return p.xyz / p.w; }
 void main() { float d = texture2D(z, u).r; if (d > .9999) { gl_FragColor = vec4(1.); return; } vec2 m = u + px * .5; vec3 p = at(m), dx = at(m + vec2(px.x, 0.)) - p, dy = at(m + vec2(0., px.y)) - p, ex = p - at(m - vec2(px.x, 0.)), ey = p - at(m - vec2(0., px.y)); if (abs(ex.z) < abs(dx.z)) dx = ex; if (abs(ey.z) < abs(dy.z)) dy = ey; vec3 n = normalize(cross(dx, dy)); if (n.z < 0.) n = -n;
  float rad = .26, r0 = mod(mod(floor(gl_FragCoord.x), 4.) * 4. + mod(floor(gl_FragCoord.y), 4.) + 8. * mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.), 16.) / 16. * 2.39996, o = 0., sc = min(.16, rad * P[1][1] * .5 / -p.z); float asp = P[1][1] / P[0][0];
  for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12., a = r0 + float(i) * 2.39996; vec2 q = m + vec2(cos(a) / asp, sin(a)) * sc * f * f; vec3 v = at(q) - p; float l = dot(v, v); o += max(0., dot(v, n) - .002 - .0012 * -p.z) / (l + .0008) * smoothstep(rad * rad, 0., l) * sqrt(l); }
  gl_FragColor = vec4(vec3(clamp(1. - o / 12. * 5., 0., 1.)), 1.); }`,
      { z: null, P: new THREE.Matrix4(), I: new THREE.Matrix4(), px: new THREE.Vector2(), seed: 0 },
    );
    this.soft = m(
      `varying vec2 u; uniform sampler2D a, z; uniform mat4 I; uniform vec2 px; float far(vec2 q) { q += px * .25; vec4 p = I * vec4(q * 2. - 1., texture2D(z, q).r * 2. - 1., 1.); return -p.z / p.w; }
 void main() { float d = far(u), s = 0., w = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 q = u + vec2(x, y) * px; float k = 1. / (1. + 400. * abs(far(q) - d) / d); s += texture2D(a, q).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.); }`,
      { a: null, z: null, I: new THREE.Matrix4(), px: new THREE.Vector2() },
    );
    this.down = m(
      `varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float first; void main() { vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec3 q = texture2D(t, u + vec2(x, y) * px * 1.2).rgb; if (first > .5) q = min(q, vec3(24.)); float w = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); if (first > .5) w /= 1. + max(q.r, max(q.g, q.b)) * .2; c += q * w; } gl_FragColor = vec4(c / 16., 1.); }`,
      { t: null, px: new THREE.Vector2(), first: 0 },
    );
    this.up = m(
      `varying vec2 u; uniform sampler2D t, b; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += texture2D(t, u + vec2(x, y) * px).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(texture2D(b, u).rgb + c / 16. * .85, 1.); }`,
      { t: null, b: null, px: new THREE.Vector2() },
    );
    this.end = m(
      `varying vec2 u; uniform sampler2D c, z, a, g; uniform mat4 I, VI; uniform float pOn, pT, pPulse; uniform vec3 pBall, pAt[4], pDir[4], pHue[4]; uniform vec2 px; uniform float foc, dist, ex, tm; uniform float aoOn; precision highp float;
 #define toneMappingExposure ex\n ${pre} ${film}
 float far(vec2 q) { vec4 p = I * vec4(q * 2. - 1., texture2D(z, q).r * 2. - 1., 1.); return -p.z / p.w; }
 float coc(float d) { return foc * clamp((d - dist) / d * 1.35 - .12, 0., 1.); }
 vec3 look(vec2 q) { float s = 0., w = 0., d = far(q); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec2 o = q + (vec2(x, y) * 2. - 1.) * px * 1.; float k = 1. / (.02 + abs(far(o) - d)); s += texture2D(a, o).r * k; w += k; } float v = mix(1., s / w, aoOn); return texture2D(c, q).rgb * mix(vec3(v), vec3(1.), .08 + .1 * (1. - v)); }
 float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + tm) * 43758.5453); }
 float h0(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
 /* the party: the room goes dark, and every surface is lit again by the mirror ball and four moving lights */
 vec3 party(vec3 o) { float dz = texture2D(z, u).r; vec4 q = I * vec4(u * 2. - 1., dz * 2. - 1., 1.); vec3 e = q.xyz / q.w, w = (VI * vec4(e, 1.)).xyz, n = normalize(cross(dFdx(w), dFdy(w)));
  vec3 cam = VI[3].xyz; if (dot(n, cam - w) < 0.) n = -n; vec3 dark = o * mix(1., .15 + .05 * pPulse, pOn); if (dz > .9999) return dark; vec3 add = vec3(.012, .01, .03);
  vec3 l = w - pBall; float r = length(l); l /= r; float el = asin(clamp(l.y, -1., 1.)) * 8.5, row = floor(el), nn = max(3., floor(cos((row + .5) / 8.5) * 40.)), az = (atan(l.z, l.x) / 6.28318 + .5) * nn + pT * .055 * nn, id = mod(floor(az), nn);
  float s = h0(vec2(row, id)), dt = length(vec2(fract(az), fract(el)) - .5), spot = smoothstep(.27, .15, dt) * step(.45, s) * (.35 + .65 * max(0., dot(n, -l))) * smoothstep(.3, .8, r) / (1. + r * r * .03);
  add += mix(vec3(1., .93, .8), s > .82 ? vec3(1., .35, .7) : s > .66 ? vec3(.4, .75, 1.) : vec3(1., .9, .75), .8) * spot * 1.9;
  for (int i = 0; i < 4; i++) { vec3 v = w - pAt[i]; float d = length(v); v /= d; float c = dot(v, pDir[i]); add += pHue[i] * (smoothstep(.945, .985, c) * 3.2 + smoothstep(.5, 1., c) * .32) * (.25 + .75 * max(0., dot(n, -v))) / (1. + d * d * .06); }
  return dark + (o + .012) * add * pOn * 1.5; }
 void main() { float d = far(u), k = coc(d); vec3 o; if (foc < .02) o = look(u); else { vec3 s = look(u); float w = 1.; float r = k * 13., j = h(u * 91.) * 6.283; for (int i = 1; i < 30; i++) { float f = sqrt(float(i) / 30.), b = float(i) * 2.39996 + j; vec2 q = u + vec2(cos(b), sin(b)) * f * 13. * foc * px * .001 * 1080. * .93; float e = coc(far(q)) * 13., m = smoothstep(f * 13. * foc - 2., f * 13. * foc + 1., min(e, max(r, e * step(d, far(q)) * 0. + r))); s += min(look(q), vec3(14.)) * m; w += m; } o = s / w; }
  if (pOn > .001) o = party(o);
  o += texture2D(g, u).rgb * .034 * (1. - pOn * .55); vec2 v = u - .5; o *= 1. - dot(v, v) * .42; o = CustomFilm(o); o = mix(o * 12.92, 1.055 * pow(max(o, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, o)); o += (h(u + .37) - .5) * .018; gl_FragColor = vec4(o, 1.); }`
        .replace('vec3 AgXToneMapping(', 'vec3 CustomFilm('),
      { pOn: 0, pT: 0, pPulse: 0, pBall: new THREE.Vector3(), pAt: v4(), pDir: v4(), pHue: v4(), VI: new THREE.Matrix4(), c: null, z: null, a: null, g: null, I: new THREE.Matrix4(), px: new THREE.Vector2(), foc: 0, dist: 3, ex: 1, tm: 0, aoOn: 1 },
    );
    this.size(2, 2);
  }
  size(w, h) {
    w = Math.max(2, w | 0);
    h = Math.max(2, h | 0);
    if (this.w === w && this.h === h) return;
    this.w = w;
    this.h = h;
    this.main?.depthTexture?.dispose();
    this.main?.dispose();
    this.half?.dispose();
    this.calm?.dispose();
    this.pyr?.forEach((p) => p.forEach((q) => q.dispose()));
    const H = { type: THREE.HalfFloatType, depthBuffer: false }, z = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: z });
    this.half = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false });
    this.calm = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false });
    this.pyr = [];
    let a = w, b = h;
    for (let i = 0; i < 6 && Math.min(a, b) > 8; i++) {
      a >>= 1;
      b >>= 1;
      this.pyr.push([new THREE.WebGLRenderTarget(a, b, H), new THREE.WebGLRenderTarget(a, b, H)]);
    }
  }
  pass(m, U, to) {
    for (const k in U) {
      const v = m.uniforms[k].value;
      v?.isVector2 && Array.isArray(U[k]) ? v.set(...U[k]) : m.uniforms[k].value = U[k];
    }
    this.quad.material = m;
    this.R.setRenderTarget(to);
    this.R.render(this.sc, this.cam);
  }
  draw(sc, cam, dt) {
    const R = this.R, M = this.main, z = M.depthTexture;
    this.t = (this.t + dt * 7.13) % 50;
    R.setRenderTarget(M);
    R.render(sc, cam);
    const px = [1 / this.w, 1 / this.h], sh = R.shadowMap.autoUpdate;
    R.shadowMap.autoUpdate = false;
    this.pass(this.ao, { z, P: cam.projectionMatrix, I: cam.projectionMatrixInverse, px }, this.half);
    this.pass(this.soft, { a: this.half.texture, z, I: cam.projectionMatrixInverse, px: [1 / this.half.width, 1 / this.half.height] }, this.calm);
    let t = M.texture;
    const P = this.pyr;
    P.forEach((p, i) => {
      this.pass(this.down, { t, px: i ? [1 / P[i - 1][0].width, 1 / P[i - 1][0].height] : px, first: i ? 0 : 1 }, p[0]);
      t = p[0].texture;
    });
    for (let i = P.length - 2; i >= 0; i--) {
      const s = P[i + 1];
      this.pass(this.up, { t, b: P[i][0].texture, px: [1 / s[0].width, 1 / s[0].height] }, P[i][1]);
      t = P[i][1].texture;
    }
    this.pass(this.end, {
      c: M.texture,
      z,
      a: this.calm.texture,
      g: t,
      I: cam.projectionMatrixInverse,
      px,
      foc: this.focus,
      dist: this.dist,
      ex: this.exposure,
      tm: this.t,
      VI: cam.matrixWorld,
      ...(this.party && { pOn: this.party.on, pT: this.party.t, pPulse: this.party.pulse, pBall: this.party.ball, pAt: this.party.at, pDir: this.party.dir, pHue: this.party.hue }),
    }, null);
    R.shadowMap.autoUpdate = sh;
  }
}
