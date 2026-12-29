// The office itself: rooms that repeat, stored light, London outside, people, walking. What agents do and say is in app.js.
import { PIN, pinned } from './pins.js';
import * as THREE from 'three';
import { People } from './people.js';
import { doorsOpen, late, later } from './late.js';
import { unshape } from './unshape.js';
import { Film } from './film.js';
import { BPM, floorSpots, makeLights } from './party.js';
import { Floor, pace, PX } from './walk.js';
const TAU = Math.PI * 2,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI,
  ease = (t) => t * t * (3 - 2 * t),
  calm = matchMedia('(prefers-reduced-motion: reduce)'),
  LW = 8,
  BAY = 4;
/* sun, sky and exposure per hour: the numbers the light was computed with (room/light2.py) */
const HOUR = {
  two: { sun: 5.5, col: [1, .93, .84], el: 50, az: -28, ex: 1.6, view: 1.15, bulb: 1.6, up: 0xa9c4ee, spec: 1, scr: 1.7 },
  gold: { sun: 11, col: [1, .64, .34], el: 27, az: -38, ex: 1.75, view: 1.0, bulb: 3, up: 0x9fb0d6, spec: 1, scr: 1.35 },
  dusk: { sun: 0, col: [1, .6, .3], el: 10, az: 0, ex: 4.6, view: .36, bulb: 2.6, up: 0x1c2850, spec: .5, scr: .5 },
  pub: { sun: 0, ex: 3.1, view: .3, bulb: 1, spec: .7, scr: 0 },
};
export const PEOPLE = [
  'Female_Adult_09',
  'Male_Adult_08',
  'Business_Female_02',
  'Male_Adult_03',
  'Female_Adult_13',
  'Business_Male_04',
  'Female_Adult_05',
  'Male_Adult_07',
  'Female_Adult_14',
  'Male_Adult_02',
  'Female_Adult_04',
  'Male_Adult_20',
  'Female_Adult_07',
  'Male_Adult_11',
];

export async function open(cv, on) {
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  R.toneMapping = THREE.NoToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.info.autoReset = false;
  const sc = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(58, 1, .06, 400),
    aniso = Math.min(8, R.capabilities.getMaxAnisotropy()),
    film = new Film(R);
  cam.rotation.order = 'YXZ';
  let ratio = Math.min(devicePixelRatio, 2);
  // ---- files
  let got = 0, want = 1;
  const J = await (await fetch('./data/office.json')).json(),
    tick = () => {
      got++;
      on.load?.(Math.min(1, got / want));
    };
  const raw = async (u) => {
    if (late && u.startsWith('room/')) {
      const g = unshape(await (await fetch('./data/' + u.replace('.b64.json', '.bin'))).arrayBuffer());
      tick();
      return g;
    }
    const j = await (await fetch('./data/' + u)).json(),
      b = Uint8Array.from(atob(j.b), (c) => c.charCodeAt(0)),
      buf = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
      A = {},
      T = { '<i2': Int16Array, '|i1': Int8Array, '|u1': Uint8Array, '<u2': Uint16Array, '<u4': Uint32Array };
    for (const [n, t, s, o] of j.h.a) A[n] = new T[t](buf, o, s.reduce((x, y) => x * y, 1));
    tick();
    return { h: j.h, A };
  };
  const pic = async (u, data, wrapit = true) => {
    const r = await fetch('./data/' + u);
    if (!r.ok) throw new Error(u);
    const b = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }),
      t = new THREE.Texture(b);
    t.flipY = false;
    t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    if (wrapit) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    tick();
    return t;
  };
  const MODS = ['LA', 'LB', 'MA', 'MB', 'RA', 'RB'], cast = new People(R, 128);
  let hour = null, bays = 0, floor = null;
  const kept = {};
  const loadHour = (h) =>
    kept[h] ??= Promise.all([
      ...MODS.map((k) => k[1] === 'A' ? pic(`light/${k}_${h}.webp`, 1, false) : raw(`light/${k}_${h}.b64.json`)),
      pic(`light/view_${h}.webp`, 0, false),
      raw(`light/air_${h}.b64.json`),
    ]).catch((e) => {
      delete kept[h];
      throw e;
    });
  want = 6 + 8 + 40 + 4;
  const first = PEOPLE.slice(0, 4);
  const [geo] = await Promise.all([
    Promise.all(MODS.map((k) => raw(`room/${k}.b64.json`))),
    loadHour(on.hour),
    cast.open().then(() => Promise.all(first.map((i) => cast.load(i).then(tick)))),
  ]);
  const tx = {},
    paint = (geo) =>
      Promise.all([...new Set(geo.flatMap((g) => g.h.groups.map((x) => x[1])))].map(async (g) => {
        const f = (g.startsWith('m:') ? g.split(':')[2] : g).replace(/ /g, '_');
        if (tx[g] || g === 'flat' || /globe|glass|arm_01_light/.test(f)) return;
        const [map, nr] = await Promise.all([g === 'weave' ? null : pic(`tex/${f}.webp`), /^[ap]\d$/.test(f) ? null : late ? later(`tex/${f}`, () => pic(`tex/${f}_n.webp`, 1), tick) : pic(`tex/${f}_n.webp`, 1)]);
        tx[g] = { map, nr };
      }));
  await paint(geo);
  // ---- the room. Its light is stored; only people cast new shadows into the sun
  const mats = (J) => ({
      mA: { value: J.mat.map((m) => new THREE.Vector4(m[0], m[1], m[2], m[3])) },
      mB: { value: J.mat.map((m) => new THREE.Vector2(m[4], m[5])) },
    }),
    U = {
      ...mats(J),
      rLo: { value: new THREE.Vector3(0, 0, -7.2) },
      rHi: { value: new THREE.Vector3(20, 4, 7) },
      rAt: { value: new THREE.Vector3(11, 1.8, .8) },
      sunL: { value: new THREE.Vector3() },
      sunD: { value: new THREE.Vector3(0, 1, 0) },
      /* three separately lit sections make up the room: where they meet, one side leads into the other */
      seam: { value: new THREE.DataTexture(new Float32Array(24 * 12 * 4), 24, 12, THREE.RGBAFormat, THREE.FloatType) },
      seamX: { value: new THREE.Vector2(J.lw, 99) },
      spec: { value: 1 },
      bulb: { value: 1 },
      amb: { value: Array.from({ length: 12 }, () => new THREE.Vector3(9, 9, 9)) },
      ppl: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -9, 0, 0)) },
      /* the desk chairs turn: how far, ten to a bay, and where their posts stand */
      sw: { value: new Float32Array(120) },
      piv: { value: [...(J.seats || []).map(([, y, s]) => new THREE.Vector2(2 + s * 1.1, -y)), ...(J.table?.seats || []).map(([x, y]) => new THREE.Vector2(x, -y)), ...Array.from({ length: 18 }, () => new THREE.Vector2())].slice(0, 18) },
    };
  const stuff = (g, A, U, NM) => {
    const model = g.startsWith('m:'),
      glow = /glass|globe|arm_01_light/.test(g),
      t = tx[g] || {},
      m = new THREE.MeshStandardMaterial({
        map: t.map || null,
        normalMap: t.nr || null,
        side: /leaves|plant_04/.test(g) ? THREE.DoubleSide : THREE.FrontSide,
      }),
      rug = A && g === 'weave',
      knit = !A && g === 'weave',
      top = { value: 1 },
      lm = { value: null };
    m.userData = { top, lm };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { top, lm });
      s.vertexShader = s.vertexShader.replace(
        '#include <common>',
        `#include <common>\nattribute float mat; flat varying int vM; varying vec3 rPos, rNor; ${
          A ? 'attribute vec2 luv; varying vec2 vL;' : 'attribute vec3 lit; varying vec3 vL; uniform float top;\n#ifdef CHAIRS\nattribute float ch; uniform float sw[120]; uniform vec2 piv[18];\n#endif\n'
        }`,
      ).replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>${A ? '' : `
#ifdef CHAIRS
 int ci = int(ch + .5) - 1; mat2 tr = mat2(1.); if (ci >= 0) { float g = sw[ci > 9 ? 100 + ci : gl_InstanceID * 10 + ci]; tr = mat2(cos(g), -sin(g), sin(g), cos(g)); objectNormal.xz = tr * objectNormal.xz; }
#endif`}`,
      ).replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>${A ? '' : `
#ifdef CHAIRS
 if (ci >= 0) transformed.xz = piv[ci] + tr * (transformed.xz - piv[ci]);
#endif`}`,
      ).replace(
        '#include <project_vertex>',
        `#include <project_vertex>\nvM = int(mat + .5); { vec4 q = vec4(transformed, 1.); vec3 nn = objectNormal;\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nrPos = (modelMatrix * q).xyz; rNor = nn; } ${
          A ? 'vL = luv;' : 'vL = pow(lit, vec3(2.2)) * top;'
        }`,
      );
      const env = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
        'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,',
        '{ vec3 iv = 1. / reflectVec, tt = max((rHi - rPos) * iv, (rLo - rPos) * iv); reflectVec = rPos + reflectVec * min(min(tt.x, tt.y), tt.z) - rAt; }\n vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,',
      );
      if (env === THREE.ShaderChunk.envmap_physical_pars_fragment) throw new Error('room reflections');
      const nm = THREE.ShaderChunk.normal_fragment_maps.replace(
          'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0',
          'vec3 mapN = vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.); mapN.xy *= mB[vM].y * ' +
            (g === 'oak' ? '.6' : g === 'concrete' || g === 'plaster' ? '.8' : '1.') + '; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)))',
        ),
        beg = THREE.ShaderChunk.lights_fragment_begin.replaceAll(
          'RE_Direct( directLight',
          'sunSh = directLight.color.g / max(directionalLight.color.g, 1e-4); if (false) RE_Direct( directLight',
        );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <common>',
        `#include <common>\nflat varying int vM; varying vec3 rPos, rNor; uniform vec4 mA[${NM}]; uniform vec2 mB[${NM}]; uniform vec3 rLo, rHi, rAt, sunL, sunD; uniform float spec, bulb; uniform sampler2D seam; uniform vec2 seamX; uniform vec4 ppl[12]; uniform vec3 amb[12]; float sunSh = 1.; ${
          A ? 'varying vec2 vL; uniform sampler2D lm; uniform float top;' : 'varying vec3 vL;'
        }${
          rug
            ? `\n#define RUG (rNor.y > .5 && rPos.y < .05 && rPos.x > -5.)
#define PUBRUG (rNor.y > .5 && rPos.y < .05 && (vM == 55 || vM == 56) && rPos.x < -5. && abs(rPos.x - rLo.x - 9.5) < 1.71 && abs(rPos.z + 1.45) < 1.26)
 float rh(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
 float rn(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(rh(i), rh(i + vec2(1., 0.)), f.x), mix(rh(i + vec2(0., 1.)), rh(i + 1.), f.x), f.y); }`
            : ''
        }`,
      )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n diffuseColor.rgb *= mA[vM].rgb;${
            rug
              ? ` if (PUBRUG) {
 /* the pub's old carpet: knots in rows, a lattice of diamonds, two borders, and paths worn paler */
 vec2 p = rPos.xz - vec2(rLo.x + 9.5, -1.45); const float K = .007; vec2 kn = floor(p / K), P = (kn + .5) * K, g = vec2(1.7, 1.25) - abs(P); float d = min(g.x, g.y);
 vec3 red = vec3(.24, .036, .03), navy = vec3(.022, .034, .06), gold = vec3(.36, .21, .075), cream = vec3(.46, .36, .23), c = red;
 vec2 a = abs(fract(P / vec2(.425, .417)) - .5); float m = a.x + a.y; c = m < .06 ? cream : m < .1 ? navy : m < .2 ? gold * .8 : m < .235 ? navy : m < .4 ? red * 1.25 : m < .425 ? gold : m < .47 ? navy : m < .5 ? red : c;
 vec2 b = abs(fract(P / vec2(.425, .417) + .5) - .5); float n = b.x + b.y; if (n < .16) c = n < .05 ? gold : n < .09 ? red : n < .13 ? navy : cream * .8;
 if (d < .27) { float s = g.x < g.y ? P.y / .139 : P.x / .1417, w = abs(fract(s) - .5) + abs(d - .155) / .16; c = d < .03 ? navy * .6 : d < .045 ? gold : d < .06 ? red : d > .255 ? gold : d > .24 ? red : w < .16 ? cream : w < .3 ? red * 1.2 : w < .4 ? gold : navy; }
 float fine = 1. - smoothstep(.25, .9, max(fwidth(rPos.x), fwidth(rPos.z)) / K); vec2 l = fract(p / K) - .5;
 float worn = smoothstep(.35, .8, rn(rPos.xz * 1.7 + 9.)) * .35 + .18 * rn(rPos.xz * vec2(7., 40.)); c = mix(c, vec3(dot(c, vec3(.3, .6, .1))) * vec3(1.5, 1.25, 1.) + .02, worn * .55);
 diffuseColor.rgb = c * (.86 + .28 * rh(kn + 40.)) * mix(1., .6 + .55 * (1. - smoothstep(.15, .55, length(l))), fine); }
 else if (RUG) {
 /* loops in rows, yarn that isn't all one colour, and a bound edge */
 vec2 c = rPos.x < seamX.x - 4. ? vec2(2.2, -4.75) : rPos.x < seamX.x ? vec2(5.98, -4.35) : vec2(seamX.y + 2.2, -4.6), e = rPos.x < seamX.x - 4. ? vec2(1.65, 1.25) : rPos.x < seamX.x ? vec2(1.65, 2.35) : vec2(1.2, 1.3);
 vec2 q = rPos.xz / vec2(.0095, .0125); q.y += .5 * mod(floor(q.x), 2.); float fine = 1. - smoothstep(.22, .75, max(fwidth(rPos.x) / .0095, fwidth(rPos.z) / .0125));
 vec2 l = fract(q) - .5; float loop = 1. - smoothstep(.1, .5, length(l * vec2(1., .92))), yarn = rh(floor(q));
 float tone = .5 * rn(rPos.xz * vec2(9., 26.)) + .3 * rn(rPos.xz * vec2(38., 90.)) + .2 * rn(rPos.xz * 3.);
 vec2 g = e - abs(rPos.xz - c); float d = min(g.x, g.y), edge = 1. - smoothstep(.052, .056, d), line = smoothstep(.108, .112, d) * (1. - smoothstep(.122, .126, d));
 diffuseColor.rgb *= mix(vec3(1.), vec3(.3, .29, .3), max(edge, line * .75)) * (.84 + .32 * tone) * mix(1., (.62 + .5 * loop) * (.9 + .2 * yarn), fine); }`
              : knit
              ? ` if ((vM == 12 || vM == 13) && rPos.y > .555 && rPos.y < 1.04 && rPos.x > 4.5 && rPos.x < seamX.y + 3. && abs(rPos.z) < 6.) {
 /* chair backs are an open mesh: threads round small holes, tighter towards the lower back */
 vec2 q = vNormalMapUv * vec2(44., 34.); q.x += .5 * mod(floor(q.y), 2.); float fine = 1. - smoothstep(.3, .9, max(fwidth(vNormalMapUv.x) * 44., fwidth(vNormalMapUv.y) * 34.));
 vec2 l = fract(q) - .5; float size = mix(.3, .4, smoothstep(.55, .8, rPos.y)), hole = 1. - smoothstep(size - .1, size + .06, length(l * vec2(1., .92)));
 float open = 3.14 * size * size, rib = .93 + .07 * sin(vNormalMapUv.x * 44. * 3.14159 / 2.);
 diffuseColor.rgb *= 1.55 * rib * (1. - .86 * mix(open, hole, fine)); }`
              : ''
          }`,
        ).replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor = mA[vM].w; ${
            t.nr
              ? (model
                ? '{ float b = texture2D(normalMap, vNormalMapUv).b; roughnessFactor = clamp((b - step(.495, b) * .5) / .49, .12, 1.); }'
                : 'roughnessFactor = clamp(roughnessFactor * (.55 + .9 * texture2D(normalMap, vNormalMapUv).b), .18, 1.);')
              : ''
          }`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `float metalnessFactor = ${t.nr && model ? 'smoothstep(.49, .53, texture2D(normalMap, vNormalMapUv).b)' : 'mB[vM].x'};`,
        ).replace('#include <normal_fragment_maps>', nm).replace('#include <envmap_physical_pars_fragment>', env).replace(
          '#include <lights_fragment_begin>',
          beg,
        )
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>\n { vec3 L = ${
            rug
              ? 'pow(texture2D(lm, vL + (RUG || PUBRUG ? (vec2(rh(floor(rPos.xz * 260.)), rh(floor(rPos.zx * 260.) + 7.)) - .5) * 1.6 / vec2(textureSize(lm, 0)) : vec2(0.))).rgb, vec3(2.2)) * top'
              : A
              ? 'pow(texture2D(lm, vL).rgb, vec3(2.2)) * top'
              : 'vL'
          }; vec3 gn = normalize(rNor); ${
            A
              ? `if (seamX.x > 0.) { float f = abs(gn.y) > .6 ? (gn.y > 0. ? 0. : 1.) : gn.z < 0. ? 2. : 3., s = f < 2. ? (6.9 - rPos.z) / 13.8 : (rPos.y - .15) / 3.75; s = clamp(s, 0., 1.) * 23.; int c = int(s), r = int(f); s = fract(s); if (abs(gn.x) < .6) for (int i = 0; i < 3; i++) { float d, w; if (i < 2) { d = rPos.x - (i == 0 ? seamX.x : seamX.y); w = exp(-abs(d) / 1.7) * .5; } else { float k = floor((rPos.x - seamX.x) / 4. + .5) * 4. + seamX.x; d = rPos.x - k; w = k > seamX.x + 1. && k < seamX.y - 1. ? .5 * (1. - smoothstep(0., 2., abs(d))) : 0.; } if (w > .005) L *= exp2(mix(texelFetch(seam, ivec2(c, r + i * 4), 0).rgb, texelFetch(seam, ivec2(min(c + 1, 23), r + i * 4), 0).rgb, s) * (d < 0. ? -w : w)); } }`
              : ''
          }  float nl = max(0., dot(gn, sunD)); float byP = 0.; vec3 am = L; for (int i = 0; i < 12; i++) { vec3 q = ppl[i].xyz + vec3(0., .9, 0.) - rPos; float al = max(0., dot(q, sunD)); vec3 o = q - sunD * al; float k = smoothstep(1.3, .8, length(o)); if (k > byP) { byP = k; am = amb[i]; } } if (nl > .02) L = mix(L, min(L, am), (1. - sunSh) * byP);
 ${
            A
              ? 'if (gn.y > .5) for (int i = 0; i < 12; i++) { vec2 d = rPos.xz - ppl[i].xz; if (abs(rPos.y - ppl[i].y) < .3) L *= 1. - ppl[i].w * exp(-dot(d, d) * 9.); }'
              : ''
          }
 irradiance = L * PI; float seen = clamp(dot(L, vec3(.8)), .03, 1.) * mix(1., .55, smoothstep(.3, .6, roughnessFactor)); radiance *= seen * spec; }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `${
            glow
              ? 'outgoingLight = outgoingLight * .55 + vec3(1., .8, .56) * bulb * (.55 + .45 * clamp(dot(normalize(vViewPosition), normal), 0., 1.));'
              : ''
          }\n#include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => 'room' + NM + A + rug + knit + model + glow + (g === 'oak') + /concrete|plaster/.test(g) + !!t.map + !!t.nr;
    return m;
  };
  const room = new THREE.Group(), parts = [];
  sc.add(room);
  const build = (MODS, geo, room, parts, U, NM) =>
    MODS.forEach((k, i) => {
      const { h, A } = geo[i], isA = k[1] === 'A';
      for (const [n, g] of h.groups) {
        const at = (x) => A[n + x],
          P = at('p'),
          F = new Float32Array(P.length),
          c = P.length / 3,
          N = at('n'),
          M = new Int8Array(P.length),
          uv = at('u'),
          W = new Float32Array(uv.length);
        for (let j = 0; j < c; j++) {
          F[j * 3] = P[j * 3] / 3900;
          F[j * 3 + 1] = P[j * 3 + 2] / 3900;
          F[j * 3 + 2] = -P[j * 3 + 1] / 3900;
          M[j * 3] = N[j * 3];
          M[j * 3 + 1] = N[j * 3 + 2];
          M[j * 3 + 2] = -N[j * 3 + 1];
          W[j * 2] = uv[j * 2] / 1500;
          W[j * 2 + 1] = uv[j * 2 + 1] / 1500;
        }
        const G = new THREE.BufferGeometry();
        G.setAttribute('position', new THREE.BufferAttribute(F, 3));
        G.setAttribute('normal', new THREE.BufferAttribute(M, 3, true));
        G.setAttribute('uv', new THREE.BufferAttribute(W, 2));
        G.setAttribute('mat', new THREE.BufferAttribute(Float32Array.from(at('m')), 1));
        if (isA) G.setAttribute('luv', new THREE.BufferAttribute(at('l'), 2, true));
        else G.setAttribute('lit', new THREE.BufferAttribute(new Uint8Array(P.length), 3, true));
        G.setIndex(new THREE.BufferAttribute(at('t'), 1));
        const o = k[0] === 'M' ? new THREE.InstancedMesh(G, stuff(g, isA, U, NM), 12) : new THREE.Mesh(G, stuff(g, isA, U, NM));
        const rolls = k === 'MB' || k === 'LB' && J.table;
        if (rolls) o.material.defines = { ...o.material.defines, CHAIRS: '' };
        o.castShadow = isA;
        o.receiveShadow = true;
        o.material.shadowSide = THREE.DoubleSide;
        o.userData = { k, n, i, isA };
        o.matrixAutoUpdate = true;
        o.name = k + ':' + g;
        if (rolls) {
          /* which part belongs to the seat of which chair: everything above the foot, and nothing of the desk */
          const ch = new Float32Array(c);
          for (let j = 0; j < c; j++) {
            const y = F[j * 3 + 1];
            if (y < .23 || y > 1.06) continue;
            (k === 'MB' ? J.seats : J.table.seats).forEach(([, , s], q) => {
              const v = U.piv.value[k === 'MB' ? q : 10 + q], dx = F[j * 3] - v.x, dz = F[j * 3 + 2] - v.y, r = Math.hypot(dx, dz);
              /* above the desk or table top only what lies behind the post is chair */
              if (r < (y < .26 ? .022 : .44) && (y < .7 || (s === 2 ? -dz : s === 0 ? dz : dx * s) > .12)) ch[j] = (k === 'MB' ? 1 : 11) + q;
            });
          }
          G.setAttribute('ch', new THREE.BufferAttribute(ch, 1));
        }
        if (k[0] === 'M') o.frustumCulled = false;
        room.add(o);
        parts.push(o);
      }
    });
  build(MODS, geo, room, parts, U, J.mat.length);
  geo.length = 0;
  // ---- the glass round the meeting room: hardly there, but it catches the light
  const glassM = new THREE.MeshStandardMaterial({
      color: 0,
      roughness: .03,
      transparent: true,
      opacity: .07,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      envMapIntensity: .8,
    }),
    glass = new THREE.Mesh(new THREE.BufferGeometry(), glassM);
  {
    const P = [], N = [];
    for (const [a, b, c, d, z0, z1] of J.glass) {
      const n = Math.abs(a - c) < 1e-3 ? [1, 0, 0] : [0, 0, 1];
      for (const [x, y, z] of [[a, z0, -b], [c, z0, -d], [c, z1, -d], [a, z0, -b], [c, z1, -d], [a, z1, -b]]) {
        P.push(x, y, z);
        N.push(...n);
      }
    }
    glass.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    glass.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  }
  glass.renderOrder = 6;
  room.add(glass);
  // ---- outside
  const basic = (o) => new THREE.MeshBasicMaterial(o),
    /* a lit screen: bright paper, but ink that stays dark */
    lit = (map) => {
      const m = basic({ map });
      m.onBeforeCompile = (s) => s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= mix(.42, 1., smoothstep(.0, .55, dot(texture2D(map, vMapUv).rgb, vec3(.3, .6, .1))));');
      m.customProgramCacheKey = () => 'lit';
      return m;
    },
    add = (g, m) => {
      const o = new THREE.Mesh(g, m);
      sc.add(o);
      return o;
    },
    pano = new THREE.SphereGeometry(150, 72, 24, 0, THREE.MathUtils.degToRad(230), THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(84));
  {
    const u = pano.attributes.uv, p = pano.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = (u.getX(i) - .5) * THREE.MathUtils.degToRad(230), th = THREE.MathUtils.degToRad(48 + (1 - u.getY(i)) * 84);
      p.setXYZ(i, Math.sin(a) * Math.sin(th) * 150, Math.cos(th) * 150, -Math.cos(a) * Math.sin(th) * 150);
    }
  }
  const view = add(pano, basic({ side: THREE.DoubleSide })), skyUp = add(new THREE.PlaneGeometry(1, 7).rotateX(Math.PI / 2), basic({}));
  skyUp.position.set(0, 5.2, 3.9);
  view.renderOrder = 5;
  view.frustumCulled = false;
  // ---- from above it is an architect's model on a table: no city, a plain backdrop and a soft shadow round it
  const TABLE = { two: [.72, .74, .75], gold: [.74, .57, .41], dusk: [.05, .058, .1] }, back = new THREE.Color(), under = add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basic({ transparent: true, depthWrite: false }));
  {
    const c = document.createElement('canvas'), n = c.width = c.height = 128, x = c.getContext('2d'), d = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const q = (v) => Math.max(0, Math.abs(v / (n - 1) * 2 - 1) - .74) / .26, k = Math.max(0, 1 - Math.hypot(q(i % n), q(Math.floor(i / n))));
      d.data[i * 4 + 3] = 150 * k * k * (3 - 2 * k);
    }
    x.putImageData(d, 0, 0);
    under.material.map = new THREE.CanvasTexture(c);
    under.material.color.set(0);
    under.visible = false;
  }
  /* from above, the office is cut off above head height, so no beams and pipes in front of people. The camera's near plane lies flat there: nothing to redraw or compile */
  const CUT = 2.2, cutP = new THREE.Plane(), cutC = new THREE.Vector4();
  const slice = () => {
    if (cam.position.y < CUT + 1) return;
    cam.updateMatrixWorld();
    cutP.setComponents(0, -1, 0, CUT).applyMatrix4(cam.matrixWorldInverse);
    const P = cam.projectionMatrix.elements, C = cutC.set(cutP.normal.x, cutP.normal.y, cutP.normal.z, cutP.constant);
    C.multiplyScalar(2 / (C.x * (Math.sign(C.x) + P[8]) / P[0] + C.y * (Math.sign(C.y) + P[9]) / P[5] - C.z + C.w * (1 + P[10]) / P[14]));
    P[2] = C.x;
    P[6] = C.y;
    P[10] = C.z + 1;
    P[14] = C.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  };
  const model = (on) => {
    view.visible = !on;
    under.visible = on;
    sc.background = on ? back : null;
    if (!on) return;
    const t = TABLE[hour] || TABLE.two, e = HOUR[hour]?.ex || 1.6, L = J.lw + bays * J.bay + J.rw;
    back.setRGB(t[0] / e, t[1] / e, t[2] / e);
    under.position.set(L / 2, -.14, 0);
    under.scale.set(L * 1.32, 1, J.d * 2 * 1.36);
  };
  // ---- screens
  const canvasTex = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso;
      return { c, g: c.getContext('2d'), t };
    },
    offMat = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .16, envMapIntensity: .35 }),
    screens = new THREE.Group(),
    SG = new THREE.PlaneGeometry(J.screens[0][3], J.screens[0][4]),
    sharp = (a, big) => {
      const w = big ? 1280 : 640, c = a.scr.c;
      if (c.width === w) return;
      c.width = w;
      c.height = w * 9 / 16;
      a.scr.t.dispose();
      a.drawn = 0;
    };
  sc.add(screens);
  const wall = canvasTex(1600, 896), wallO = add(new THREE.PlaneGeometry(J.wall[3], J.wall[4]), lit(wall.t));
  wallO.position.set(J.wall[0], J.wall[2], -J.wall[1]);
  wallO.rotation.y = Math.PI / 2;
  const memo = canvasTex(1040, 592), memoO = add(new THREE.PlaneGeometry(J.board[4], J.board[5]), lit(memo.t));
  {
    const [x, y, z, a] = J.board;
    memoO.position.set(x + Math.cos(a) * .004, z, -y - Math.sin(a) * .004);
    memoO.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a));
  }
  /* the whiteboard by the far end: only the ink, the board itself is part of the room */
  const white = canvasTex(1440, 990), whiteO = add(new THREE.PlaneGeometry(1.56, 1.0725), basic({ map: white.t, transparent: true, depthWrite: false }));
  whiteO.rotation.y = Math.PI;
  whiteO.renderOrder = 2;
  /* ink on the sheets pinned to each cork board */
  const pins = [], pinM = [];
  const pinUp = (n) => {
    for (let b = pins.length; b < n; b++) {
      const k = b % 4;
      if (!pinM[k]) {
        const t = canvasTex(2048, 1024);
        pinned(t.g, 2048, 1024, k + 1);
        pinM[k] = basic({ map: t.t, blending: THREE.MultiplyBlending, transparent: true, premultipliedAlpha: true, depthWrite: false });
      }
      const o = new THREE.Mesh(new THREE.PlaneGeometry(PIN.w, PIN.h), pinM[k]);
      o.rotation.y = Math.PI;
      o.position.set(J.lw + b * J.bay + PIN.x, PIN.y, 6.9545);
      way.add(o);
      pins.push(o);
    }
    pins.forEach((o, b) => o.visible = b < n);
  };
  /* the doorway: a ribbed metal threshold, and ribs and a border on the mat */
  const way = new THREE.Group();
  sc.add(way);
  {
    const sill = canvasTex(64, 512), g = sill.g;
    for (let i = 0; i < 8; i++) {
      const s = g.createLinearGradient(i * 8, 0, i * 8 + 8, 0);
      s.addColorStop(0, '#1b1b1c');
      s.addColorStop(.35, '#5a5957');
      s.addColorStop(.6, '#3a3a3a');
      s.addColorStop(1, '#161617');
      g.fillStyle = s;
      g.fillRect(i * 8, 0, 8, 512);
    }
    const a = new THREE.Mesh(new THREE.PlaneGeometry(.36, 2.0), basic({ map: sill.t }));
    a.rotation.x = -Math.PI / 2;
    a.position.set(-.16, .004, 1);
    const mat = canvasTex(1024, 614), m = mat.g;
    m.fillStyle = '#aaa39a';
    m.fillRect(0, 0, 1024, 614);
    for (let x = 0; x < 1024; x += 8) {
      m.fillStyle = 'rgba(16,15,14,.55)';
      m.fillRect(x, 0, 4, 614);
    }
    for (let i = 0; i < 26000; i++) {
      m.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.16)' : 'rgba(190,180,165,.12)';
      m.fillRect(Math.random() * 1024, Math.random() * 614, 2, 3 + Math.random() * 6);
    }
    m.strokeStyle = '#4a4744';
    m.lineWidth = 44;
    m.strokeRect(0, 0, 1024, 614);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .9), basic({ map: mat.t, blending: THREE.MultiplyBlending, transparent: true, premultipliedAlpha: true, depthWrite: false }));
    b.rotation.x = -Math.PI / 2;
    b.position.set(.95, .0145, 1);
    way.add(a, b);
    way.sill = a.material;
  }
  // ---- light for people
  const sun = new THREE.DirectionalLight(0xffffff, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 70 });
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .018;
  sun.shadow.radius = 2.2;
  sc.add(sun, sun.target);
  sc.add(cast);
  const pm = new THREE.PMREMGenerator(R),
    cubeT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }),
    eye = new THREE.CubeCamera(.05, 400, cubeT);
  sc.add(eye);
  let env = null, air = null, where = 'office', pub = null;
  const shoot = (parts_ = parts, U_ = U) => {
    const parts = parts_;
    eye.position.copy(U_.rAt.value);
    cast.visible = false;
    parts.forEach((o) => o.material.envMap = null);
    parts.forEach((o) => o.material.needsUpdate = true);
    eye.update(R, sc);
    const e = pm.fromCubemap(cubeT.texture).texture;
    parts.forEach((o) => {
      o.material.envMap = e;
      o.material.needsUpdate = true;
    });
    offMat.envMap = glassM.envMap = e;
    offMat.needsUpdate = glassM.needsUpdate = true;
    for (const m of pub?.shiny || []) {
      m.envMap = e;
      m.needsUpdate = true;
    }
    cast.setEnv(e);
    cast.visible = true;
    env?.dispose();
    env = e;
  };
  async function setHour(h) {
    if (where === 'pub') return void (hour = h);
    const Q = await loadHour(h);
    if (where === 'pub') return void (hour = h);
    hour = h;
    const H = HOUR[h];
    parts.forEach((o) => {
      const { i, isA, n, k } = o.userData, d = Q[i], u = o.material.userData;
      if (isA) {
        u.lm.value = d;
        u.top.value = J.top[k][h];
      } else {
        u.top.value = d.h.top;
        const a = o.geometry.attributes.lit;
        a.array.set(d.A[n + 'c']);
        a.needsUpdate = true;
      }
    });
    const sm = U.seam.value;
    J.seam?.[h].forEach((r, i) => r.forEach((v, j) => sm.image.data[(i * 24 + Math.floor(j / 3)) * 4 + j % 3] = v));
    sm.needsUpdate = true;
    view.material.map = Q[6];
    view.material.needsUpdate = true;
    view.material.color.setScalar(H.view);
    air = Q[7];
    film.exposure = H.ex;
    const e = THREE.MathUtils.degToRad(H.el), a = THREE.MathUtils.degToRad(H.az);
    U.sunD.value.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    U.sunL.value.set(...H.col).multiplyScalar(H.sun / Math.PI);
    sun.intensity = H.sun;
    sun.visible = H.sun > 0;
    sun.color.setRGB(...H.col);
    U.spec.value = H.spec;
    U.bulb.value = H.bulb;
    skyUp.material.color.set(H.up).multiplyScalar(H.view * 1.3);
    wallO.material.color.setScalar(H.scr);
    memoO.material.color.setScalar(H.scr);
    whiteO.material.color.setScalar(h === 'dusk' ? .22 : .6);
    way.sill.color.setScalar(h === 'dusk' ? .25 : .55);
    for (const s of screens.children) if (s.userData.live) s.material.color.setScalar(H.scr);
    shoot();
    on.hourSet?.(h);
  }
  /* how bright the air is where somebody stands, from six sides */
  const AX = 24,
    AY = 14,
    AZ = 3,
    lightAt = (p) => {
      if (p.x < -30) return pubLight(p);
      const T = air.h.top, D = air.A.c, len = LW + bays * BAY;
      let x = p.x;
      if (x > LW) {
        if (x >= len) x = x - len + 20;
        else {
          const i = Math.floor((x - LW) / BAY), f = (x - LW) % BAY;
          x = (i === 0 ? 8 : i === bays - 1 ? 16 : 12) + f;
        }
      }
      const seat = p.name?.startsWith('sit'),
        fx = clamp(x - .5, 0, AX - 1.001),
        fy = clamp(-p.z + 6.5, 0, AY - 1.001),
        fz = seat ? 1 : 1.25,
        i = fx | 0,
        j = fy | 0,
        k = fz | 0,
        u = fx - i,
        v = fy - j,
        w = fz - k;
      for (let q = 0; q < 18; q++) {
        let s = 0;
        for (let c = 0; c < 8; c++) {
          const a = c & 1, b = c >> 1 & 1, d = c >> 2;
          s += ((D[(((i + a) * AY + j + b) * AZ + k + d) * 18 + q] / 255) ** 2.2) * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
        }
        p.air[q] = s * T;
      }
      if (seat && p.lit) {
        const q = Math.abs(Math.sin(p.yaw)) > .5 ? (Math.sin(p.yaw) > 0 ? 1 : 0) : (Math.cos(p.yaw) > 0 ? 5 : 4), g = HOUR[hour].scr * .16;
        p.air[q * 3] += g * .8;
        p.air[q * 3 + 1] += g * .95;
        p.air[q * 3 + 2] += g * 1.1;
      }
    };
  const pubLight = (p) => {
    if (!pub) return;
    const T = pub.air.h.top,
      D = pub.air.A.c,
      X = 13,
      Y = 8,
      Z = 3,
      fx = clamp(p.x - PX + 6, 0, X - 1.001),
      fy = clamp(-p.z + 3.5, 0, Y - 1.001),
      fz = p.name?.startsWith('sit') ? 1 : 1.25,
      i = fx | 0,
      j = fy | 0,
      k = fz | 0,
      u = fx - i,
      v = fy - j,
      w = fz - k;
    for (let q = 0; q < 18; q++) {
      let s = 0;
      for (let c = 0; c < 8; c++) {
        const a = c & 1, b = c >> 1 & 1, d = c >> 2;
        s += ((D[(((i + a) * Y + j + b) * Z + k + d) * 18 + q] / 255) ** 2.2) * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
      }
      p.air[q] = s * T;
    }
  };
  // ---- how big the office is
  const SEATS = [],
    order = [4, 5, 2, 3, 6, 7, 1, 0, 9, 8],
    TS = J.table.seats.map(([x, y, s]) => ({ x, z: -y, yaw: s === 0 ? 0 : s === 2 ? Math.PI : s < 0 ? -Math.PI / 2 : Math.PI / 2, by: null, sw: 0, rest: (Math.random() - .5) * .8, back: [0, 0], table: true })),
    MID = [5.95, 1.15, -J.table.at[1]];
  const pubFloor = new Floor(0, true), fl = (x) => x < -30 ? pubFloor : floor;
  function grow(n) {
    n = clamp(n, 2, 11);
    if (n === bays) return false;
    bays = n;
    U.seamX.value.set(J.lw, J.lw + n * J.bay);
    floor = new Floor(n);
    const len = LW + n * BAY;
    pinUp(n);
    whiteO.position.set(len + 1.6, 1.65, J.d - .038);
    for (let b = SEATS.length / 10; b < n; b++) {
      for (const q of order) {
        const [x, y, s] = J.seats[q],
          S = J.screens[q],
          seat = { x: LW + b * BAY + x, z: -y, yaw: s < 0 ? -Math.PI / 2 : Math.PI / 2, by: null, bay: b, q, sw: 0, rest: (Math.random() - .5) * 1.1, back: [s < 0 ? -.04 : .04, 0] },
          o = new THREE.Mesh(SG, offMat);
        o.position.set(LW + b * BAY + S[1][0], S[1][2], -S[1][1]);
        o.rotation.y = Math.atan2(Math.cos(S[2]), -Math.sin(S[2]));
        o.userData = { k: 'screen' };
        screens.add(o);
        seat.o = o;
        SEATS.push(seat);
      }
    }
    for (const o of parts) {
      const k = o.userData.k[0];
      if (k === 'R') o.position.x = len;
    }
    SEATS.forEach((s) => s.o.visible = s.bay < n);
    U.rHi.value.x = len + 4;
    U.rAt.value.x = LW + 3;
    skyUp.scale.x = len + 8;
    skyUp.position.x = len / 2 + 2;
    if (hour && where === 'office') shoot();
    return true;
  }
  const M4 = new THREE.Matrix4(), box = new THREE.Box3(), fr = new THREE.Frustum(), pv = new THREE.Matrix4();
  function cull() {
    pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    fr.setFromProjectionMatrix(pv);
    const vis = [];
    for (let b = 0; b < bays; b++) {
      box.min.set(LW + b * BAY - .3, 0, -7.4);
      box.max.set(LW + b * BAY + 4.3, 4.4, 7.2);
      if (fr.intersectsBox(box)) vis.push(b);
    }
    for (const o of parts) {
      if (o.isInstancedMesh) {
        const L = o.userData.isA ? [...Array(bays).keys()] : vis;
        o.count = L.length;
        L.forEach((b, i) => o.setMatrixAt(i, M4.makeTranslation(LW + b * BAY, 0, 0)));
        o.instanceMatrix.needsUpdate = true;
      }
    }
    for (const s of SEATS) {
      const i = vis.indexOf(s.bay);
      if (i >= 0) U.sw.value[i * 10 + s.q] = s.sw;
    }
    TS.forEach((s, q) => U.sw.value[110 + q] = s.sw);
  }
  grow(on.bays || 2);

  const V1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  // ---- agents as people
  const A = new Map(),
    DOOR = [-2.1, 1],
    me = { x: 3.2, z: .6, yaw: -1.35, pit: -.04, vx: 0, vz: 0, eye: 1.62, sit: null, path: null, face: null, body: null },
    loc = (S, lx, lz) => [S.x + lx * Math.cos(S.yaw) + lz * Math.sin(S.yaw), S.z - lx * Math.sin(S.yaw) + lz * Math.cos(S.yaw)];
  const put = (p, name, x, z, yaw, o) => {
    const f = { x: p.x, z: p.z, yaw: p.yaw };
    const c = cast.play(p, name, { again: true, ...o });
    p.x = x;
    p.z = z;
    p.yaw = yaw;
    p.ox = p.oz = 0;
    if (p.from) {
      const d = wrap(f.yaw - yaw), dx = f.x - x, dz = f.z - z;
      p.from.dy = d;
      p.from.dx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      p.from.dz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    }
    return c;
  };
  const IDLE = ['idle_neutral_01', 'idle_neutral_03', 'idle_waiting_01'],
    walkTo = (a, x, z, then, exact = true) => {
      a.dance = null;
      const go = () => {
        a.st = 'walk';
        a.at = null; // a chair holds on to whoever is still down as sitting on it
        a.aside = false;
        a.path = fl(a.p.x).way(a.p.x, a.p.z, x, z, exact);
        if (!a.vx && !a.vz) a.hx = a.hz = a.go = 0;
        a.best = 1e9;
        a.stuck = a.tried = a.ghost = 0;
        a.then = then;
        cast.play(a.p, a.p.row % 2 ? 'walk_neutral' : 'walk_neutral_02', { blend: .3 });
      };
      a.p.typeTo = 0;
      if (a.st === 'seat') up(a, go);
      else if (a.st === 'rise') a.next = go;
      /* just sitting down: that first, then up again */
      else if (a.st === 'sit') a.next = () => walkTo(a, x, z, then, exact);
      else go();
    };
  function up(a, then) {
    const p = a.p, S = a.at;
    a.st = 'rise';
    a.next = then;
    p.typeTo = 0;
    p.type = Math.min(p.type, .4);
    const c = put(p, 'sit_stand_up_table_left', S.x, S.z, S.yaw, {
      blend: .3,
      done: () => {
        const e = c.n - 1, [x, z] = loc(S, c.h[e * 3], c.h[e * 3 + 2] + .4);
        put(p, 'idle_neutral_01', x, z, S.yaw + Math.PI / 2, { blend: .18 });
        if (a.at === S) a.at = null;
        a.st = 'stand';
        const n = a.next;
        a.next = null;
        n?.();
      },
    });
    a.slide = c.len;
    on.chair?.(a.id);
  }
  function sit(a, S, then) {
    /* already there, or on the way down */
    if (a.at === S && a.st === 'seat') return void then?.();
    if (a.at === S && a.st === 'sit') return void (a.next = then || null);
    a.want = S;
    const c0 = cast.clips[a.p.s + '_sit_down_table_left'], [x, z] = loc(S, c0.h[0] + .06, c0.h[2] + .12);
    walkTo(a, x, z, () => {
      a.st = 'sit';
      a.at = S;
      put(a.p, 'sit_down_table_left', S.x, S.z, S.yaw, {
        blend: .35,
        done: () => {
          a.st = 'seat';
          cast.play(a.p, S.idle || 'sit_table_idle_neutral_01', { blend: .3 });
          a.p.typeTo = a.busy && !S.idle ? 1 : 0;
          then?.();
          const n = a.next;
          a.next = null;
          n?.();
        },
      });
    });
  }
  const seatNow = (a, S) => {
    a.at = S;
    a.st = 'seat';
    put(a.p, 'sit_table_idle_neutral_01', S.x, S.z, S.yaw, { blend: .01 });
    a.p.typeTo = a.p.type = a.busy ? 1 : 0;
  };
  const spot = (x, z, r = 1.15, away = 0) => {
    const F = fl(x), from = F.at(F.near(F.cell(x, z))), L = [r, r + .3, r - .2, r + .7].flatMap((R) =>
      Array.from({ length: 19 }, (_, k) => me.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .34 + away).map((a) => [x - Math.sin(a) * R, z - Math.cos(a) * R])
    ).filter((q) => F.open(...q) && ![...A.values()].some((b) => b.st === 'stand' && Math.hypot(b.p.x - q[0], b.p.z - q[1]) < .6));
    /* a clear way to you if there is one; in a tight corner across a desk, but never through the glass */
    return L.find((q) => F.clear(from, q)) || L.find((q) => F.sees([x, z], q)) || from;
  };
  const aim = (p, x, z) => Math.atan2(-(x - p.x), -(z - p.z));

  // ---- you
  const keys = {};
  let mode = 'walk', drag = null, moved = 0, hold = null;
  const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable,
    KM = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
  addEventListener('keydown', (e) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = KM[e.code];
    if (k) {
      keys[k] = 1;
      me.path = null;
      e.preventDefault();
      if ('fblr'.includes(k)) me.sit = null;
      if ('fblr'.includes(k) && me.face) {
        me.face = null;
        on.leave?.();
      }
      if (me.peek) W.peek(null);
    }
    keys.run = e.shiftKey;
  });
  addEventListener('keyup', (e) => {
    const k = KM[e.code];
    if (k) keys[k] = 0;
    keys.run = e.shiftKey;
  });
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = 0;
  });
  const ray = new THREE.Raycaster(),
    P2 = new THREE.Vector2(),
    hit = (x, y) => {
      P2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2);
      ray.setFromCamera(P2, cam);
      const o = ray.ray.origin, d = ray.ray.direction;
      let best = null, bd = 60;
      for (const a of A.values()) {
        const p = a.p;
        if (p.hidden || p.away || !p.at) continue;
        for (const [h, r] of [[p.head[1], .2], [p.head[1] - .35, .27], [p.head[1] - .75, .27]]) {
          const v = [p.head[0] - o.x, h - o.y, p.head[2] - o.z], t = v[0] * d.x + v[1] * d.y + v[2] * d.z;
          if (t < .2 || t > bd) continue;
          if (Math.hypot(v[0] - d.x * t, v[1] - d.y * t, v[2] - d.z * t) < r) {
            bd = t;
            best = { k: 'agent', id: a.id };
          }
        }
      }
      const F = fl(cam.position.x), w = where === 'office' && ray.intersectObject(wallO)[0];
      if (where === 'office') {
        for (const s of SEATS) {
          if (!s.by || !s.o.visible) continue;
          const t = ray.intersectObject(s.o)[0];
          if (t && t.distance < Math.min(bd, 9)) {
            bd = t.distance;
            best = { k: 'screen', id: s.by };
          }
        }
        const b = ray.intersectObject(memoO)[0];
        if (b && b.distance < bd) {
          bd = b.distance;
          best = { k: 'board' };
        }
        for (const [k, q] of on.things?.() || []) {
          const v = [q[0] - o.x, q[1] - o.y, q[2] - o.z], t = v[0] * d.x + v[1] * d.y + v[2] * d.z;
          if (t > .2 && t < Math.min(bd, 12) && Math.hypot(v[0] - d.x * t, v[1] - d.y * t, v[2] - d.z * t) < q[3]) {
            bd = t;
            best = { k };
          }
        }
      }
      if (w && w.distance < bd) {
        bd = w.distance;
        best = { k: 'wall', u: w.uv.x, v: 1 - w.uv.y };
      }
      if (d.y < 0) {
        const t = -o.y / d.y, q = [o.x + d.x * t, o.z + d.z * t];
        if (t < Math.min(bd, 45) && q[0] > F.lo && q[0] < F.hi && Math.abs(q[1]) < F.z1 + .4) return { k: 'floor', at: q };
      }
      return best;
    };
  let taken = false;
  cv.addEventListener('pointerdown', (e) => {
    taken = !!on.down?.();
    drag = { x: e.clientX, y: e.clientY };
    moved = 0;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType === 'mouse') {
        const h = hit(e.clientX, e.clientY);
        cv.style.cursor = h && h.k !== 'floor' ? 'pointer' : 'grab';
      }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 5) {
      const k = mode === 'plan' ? 0 : .0042;
      me.yaw += dx * k;
      me.pit = clamp(me.pit + dy * k, -1.1, .9);
      if (mode === 'plan') me.planX = (me.planX || 0) - dx * .02;
      hold = performance.now();
    }
  });
  cv.addEventListener('pointerup', (e) => {
    if (taken) {
      taken = false;
      on.up?.();
    } else if (drag && moved < 6) {
      const h = hit(e.clientX, e.clientY);
      if (h) {
        if (h.k === 'floor') {
          if (me.face) {
            me.face = null;
            on.leave?.();
          }
          W.walk(...h.at);
        } else on.pick?.(h);
      }
    }
    drag = null;
  });
  cv.addEventListener('pointercancel', () => {
    drag = null;
    if (taken) on.up?.();
    taken = false;
  });
  let shift = 0, shiftTo = 0, drop = 0;
  const headAt = (a) => a.p.head, blobs = U.ppl.value, tmpV = new THREE.Vector3();
  function player(dt) {
    const floor = fl(me.x);
    let f = (keys.f || 0) - (keys.b || 0), s = (keys.r || 0) - (keys.l || 0), sp = keys.run ? 3.4 : 1.75, wx = 0, wz = 0;
    me.yaw += ((keys.tl || 0) - (keys.tr || 0)) * dt * 1.9;
    if (f || s) {
      const n = Math.hypot(f, s);
      wx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) / n * sp;
      wz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) / n * sp;
    } else if (me.face && !me.path && me.chase && (me.chase -= dt) <= 0) {
      const f = A.get(me.face);
      me.chase = .6;
      if (f && !f.onjob && !['sit', 'rise', 'walk'].includes(f.st)) {
        /* they walked on, or stood up right in front of you: a step after them, or back */
        const d = Math.hypot(f.p.x - me.x, f.p.z - me.z);
        if (d > 2.1 || (f.st === 'stand' && d < .8)) W.visit(me.face);
        else me.chase = 0;
      }
    } else if (me.path) {
      const q = me.path[0], dx = q[0] - me.x, dz = q[1] - me.z, d = Math.hypot(dx, dz);
      if (d < .12) {
        me.path.shift();
        if (!me.path.length) {
          me.path = null;
          const t = me.arrive;
          me.arrive = null;
          t?.();
        }
      } else {
        const left = d + (me.path.length > 1 ? 2 : 0), v = Math.min(me.path.fast ? 3.6 : 2.1, .5 + left * 2.2);
        wx = dx / d * v;
        wz = dz / d * v;
        if (!me.face && !me.path.still && !(hold && performance.now() - hold < 900)) me.yaw += wrap(Math.atan2(-dx, -dz) - me.yaw) * (1 - Math.exp(-dt * 2.6));
      }
    }
    if (me.sit && !me.path) {
      const S = me.sit, k = 1 - Math.exp(-dt * 4);
      /* leaning back a little when the panels are open, to have everybody in view */
      const b = where === 'pub' ? -.06 : film.wide > 1 ? .3 : -.06;
      me.x += (S.x + Math.sin(S.yaw) * b - me.x) * k;
      me.z += (S.z + Math.cos(S.yaw) * b - me.z) * k;
      me.vx =
        me.vz =
        wx =
        wz =
          0;
    }
    /* you lean down a little to somebody who is sitting */
    const low = me.face && !me.path && A.get(me.face)?.st === 'seat';
    me.eye += ((me.sit && !me.path ? 1.21 : low ? 1.38 : 1.62) - me.eye) * (1 - Math.exp(-dt * 3.4));
    const k = 1 - Math.exp(-dt * 9);
    if (!me.sit || me.path) {
      me.vx += (wx - me.vx) * k;
      me.vz += (wz - me.vz) * k;
      const nx = me.x + me.vx * dt, nz = me.z + me.vz * dt, was = floor.open(me.x, me.z);
      if (!was || me.path || floor.open(nx, me.z)) me.x = clamp(nx, floor.lo + .4, floor.hi - .4);
      if (!was || me.path || floor.open(me.x, nz)) me.z = clamp(nz, -floor.z1, floor.z1);
    }
    for (const a of A.values()) {
      if (a.p.hidden || me.path || me.sit) continue;
      /* somebody getting up leans well out of their chair, so their head counts too */
      const hd = headAt(a), n = Math.hypot(me.x - hd[0], me.z - hd[2]) < Math.hypot(me.x - a.p.x, me.z - a.p.z), dx = me.x - (n ? hd[0] : a.p.x), dz = me.z - (n ? hd[2] : a.p.z), d = Math.hypot(dx, dz);
      if (d < .55 && d > .01) {
        me.x += dx / d * (.55 - d) * .5;
        me.z += dz / d * (.55 - d) * .5;
      }
    }
    if (me.spot && !me.face && !(hold && performance.now() - hold < 2500)) {
      const k = 1 - Math.exp(-dt * 2.6), e = Math.hypot(me.spot[0] - me.x, me.spot[2] - me.z);
      me.yaw += wrap(Math.atan2(-(me.spot[0] - me.x), -(me.spot[2] - me.z)) - me.yaw) * k;
      me.pit += (Math.atan2(me.spot[1] - me.eye, e) - me.pit) * k;
    }
    /* somebody new comes in: look up at them, then back to what you were looking at */
    if (me.watch) {
      const w = me.watch, a = A.get(w.id), k = 1 - Math.exp(-dt * 3.2), moved = ['f', 'b', 'l', 'r', 'tl', 'tr'].some((q) => keys[q]);
      if (moved || me.face || me.path || me.sit || me.spot || me.peek || mode !== 'walk' || where !== 'office' || (hold && performance.now() - hold < 900)) me.watch = null;
      else if (a && (w.t -= dt) > 0) {
        const h = headAt(a), d = Math.hypot(h[0] - me.x, h[2] - me.z);
        if (d > 1.2) {
          me.yaw += wrap(Math.atan2(-(h[0] - me.x), -(h[2] - me.z)) - me.yaw) * k;
          me.pit += (Math.atan2(h[1] - .25 - me.eye, d) - me.pit) * k;
        }
      } else {
        me.yaw += wrap(w.yaw - me.yaw) * k;
        me.pit += (w.pit - me.pit) * k;
        if (Math.abs(wrap(w.yaw - me.yaw)) < .02) me.watch = null;
      }
    }
    const a = me.face && A.get(me.face), busy = a?.onjob && ['sit', 'seat'].includes(a.st), mix = (x, y, k) => x + (y - x) * k;
    if (a && !(hold && performance.now() - hold < 2500)) {
      let h = headAt(a);
      /* at work: them and what is on their screen */
      if (busy) h = [mix(h[0], a.seat.o.position.x, .55), mix(h[1], a.seat.o.position.y, .5) - .02, mix(h[2], a.seat.o.position.z, .55)];
      const d = Math.hypot(h[0] - me.x, h[2] - me.z);
      if (d < 4.5 || !me.path) {
        me.yaw += wrap(Math.atan2(-(h[0] - me.x), -(h[2] - me.z)) - me.yaw) * (1 - Math.exp(-dt * 4));
        me.pit += (Math.atan2(h[1] - (me.low ? .3 : .1) - me.eye, d) - me.pit) * (1 - Math.exp(-dt * 4));
      }
    }
    const talk = a && !a.onjob && mode === 'walk' && Math.hypot(headAt(a)[0] - me.x, headAt(a)[2] - me.z) < 2.6;
    film.focus += ((talk ? 1 : 0) - film.focus) * (1 - Math.exp(-dt * 3));
    if (film.focus < .01) film.focus = 0;
    if (talk) {
      const h = headAt(a);
      film.dist += (tmpV.set(h[0], h[1], h[2]).distanceTo(cam.position) + .12 - film.dist) * .2;
    }
    const near = me.peek && A.get(me.peek), P0 = near?.seat.o;
    me.lean = clamp((me.lean || 0) + (P0 ? dt : -dt) * 1.9, 0, 1);
    if (P0) me.at = P0;
    film.wide = (film.wide || 0) + ((me.sit && !me.path ? (me.low ? 12 : Math.min(14, (me.inset || 0) / innerWidth * 30)) : 0) - (film.wide || 0)) * (1 - Math.exp(-dt * 2));
    const fov = (innerWidth < innerHeight ? 68 : 58) + film.wide - film.focus * 17;
    if (Math.abs(cam.fov - fov) > .05) cam.fov = fov;
    const v = Math.hypot(me.vx, me.vz);
    me.bob = (me.bob || 0) + dt * v * 4.4;
    const b = calm.matches ? 0 : Math.min(1, v / 1.6);
    model(mode === 'plan');
    if (mode === 'walk') {
      cam.position.set(
        me.x + Math.cos(me.yaw) * Math.sin(me.bob) * .012 * b,
        me.eye + Math.sin(me.bob * 2) * .014 * b,
        me.z - Math.sin(me.yaw) * Math.sin(me.bob) * .012 * b,
      );
      cam.rotation.set(me.pit, me.yaw, 0);
    } else if (mode === 'behind') {
      let d = 2.6;
      while (
        d > .9 && !floor.open(me.x + Math.sin(me.yaw) * d, me.z + Math.cos(me.yaw) * d) && Math.abs(me.z + Math.cos(me.yaw) * d) > floor.z1 + .1
      ) d -= .2;
      tmpV.set(
        clamp(me.x + Math.sin(me.yaw) * d + Math.cos(me.yaw) * .45, floor.lo + .25, floor.hi - .4),
        me.eye + .33 - me.pit * 1.4,
        clamp(me.z + Math.cos(me.yaw) * d - Math.sin(me.yaw) * .45, -floor.z1 - .1, floor.z1 + .1),
      );
      cam.position.lerp(tmpV, 1 - Math.exp(-dt * 10));
      cam.rotation.set(me.pit - .1, me.yaw, 0);
    } else {
      const L = floor.len;
      /* a small office is shown whole, a long one is dragged along */
      tmpV.set(L < 22 ? L / 2 : clamp(me.x + (me.planX || 0), 8.5, L - 8.5), 13.5, 11.5);
      cam.position.lerp(tmpV, 1 - Math.exp(-dt * 5));
      cam.rotation.set(-.93, 0, 0);
    }
    if (me.lean > 0 && me.at) {
      /* close enough to read the screen, whatever the shape of the window */
      const k = calm.matches ? (P0 ? 1 : 0) : ease(me.lean),
        o = me.at,
        h = J.screens[0][4],
        tan = Math.tan(cam.fov * Math.PI / 360),
        free = (innerWidth - (me.inset || 0)) / innerHeight;
      const d = Math.max(h / 2 / tan, h * 16 / 9 / 2 / (tan * free)) * 1.13, n = o.rotation.y;
      tmpV.set(o.position.x + Math.sin(n) * d, o.position.y, o.position.z + Math.cos(n) * d);
      cam.position.lerp(tmpV, k);
      cam.rotation.set(cam.rotation.x * (1 - k), n + wrap(cam.rotation.y - n) * (1 - k), 0);
      film.focus = 0;
    }
    const m = me.p;
    if (m) {
      m.x = me.x;
      m.z = me.z;
      m.hidden = mode === 'walk';
      if (!m.hidden) {
        if (me.sit && !me.path) {
          m.x = me.sit.x;
          m.z = me.sit.z;
          m.yaw = me.sit.yaw;
          m.rate = 1;
          cast.play(m, 'sit_chair_idle_neutral_01', { blend: .3 });
        } else if (v > .15) {
          m.yaw += wrap(Math.atan2(-me.vx, -me.vz) - m.yaw) * (1 - Math.exp(-dt * 8));
          cast.play(m, 'walk_neutral', { blend: .2 });
          m.rate = clamp(v / 1.35, .5, 1.9);
        } else {
          m.rate = 1;
          cast.play(m, 'idle_neutral_01', { blend: .3 });
        }
      }
    }
  }
  const feet = [];
  function agents(dt) {
    const my = [cam.position.x, 1.6, cam.position.z];
    feet.length = 0;
    for (const a of A.values()) {
      if (a.st !== 'walk') a.vx = a.vz = 0;
      if (a.st === 'walk') feet.push({ id: a.id, x: a.p.x, z: a.p.z, vx: a.vx || 0, vz: a.vz || 0 });
      else if (a.st === 'stand') feet.push({ id: a.id, x: a.p.x, z: a.p.z, vx: 0, vz: 0 });
    }
    if (mode !== 'plan' && !me.sit) feet.push({ id: '~you', x: me.x, z: me.z, vx: me.vx || 0, vz: me.vz || 0 });
    for (const a of A.values()) {
      const p = a.p;
      if (a.st === 'rise' && p.clip.once) p.oz = .4 * ease(clamp(p.t / a.slide, 0, 1));
      if (a.st === 'walk') {
        const f = fl(p.x), base = p.clip.speed || 1.3, q = a.path[0], w0 = a.hx || a.hz ? wrap(Math.atan2(-a.hx, -a.hz) - p.yaw) : wrap(Math.atan2(p.x - q[0], p.z - q[1]) - p.yaw);
        const sp = pace(a, feet, f, dt, base * (a.hurry ? 1.15 : 1) * (Math.abs(w0) > 1.2 ? .35 : 1));
        if (sp < 0) {
          a.st = 'stand';
          cast.play(p, IDLE[p.row % 3], { blend: .35 });
          p.rate = 1;
          const t = a.then;
          a.then = null;
          t?.();
        } else {
          p.yaw += wrap(Math.atan2(-a.hx, -a.hz) - p.yaw) * (1 - Math.exp(-dt * 7));
          p.rate = Math.max(.3, sp / base);
        }
      } else if (a.st === 'stand' && a.dance && (a.dance.left -= dt) < 0) a.dance.move();
      else if (a.st === 'stand' && a.turn != null) {
        const t = a.turn === 'you' ? aim(p, me.x, me.z) : a.turn;
        p.yaw += wrap(t - p.yaw) * (1 - Math.exp(-dt * 4));
      }
      const d = Math.hypot(p.x - my[0], p.z - my[2]);
      /* people don't stare: every few seconds the eyes leave you for a moment, more so while they speak */
      a.off = (a.off ?? 3) - dt;
      if (a.think && !p.say && a.off > .9) a.off = .3;
      if (a.off < -(a.offLen || .8)) {
        if (a.think && !p.say) {
          a.off = .7 + Math.random() * .9;
          a.offLen = 1.8 + Math.random() * 2.2;
          a.offTo = [(Math.random() < .7 ? 1 : -1) * (.35 + Math.random() * .3), .22 + Math.random() * .22];
        } else {
        a.off = p.say ? 1.6 + Math.random() * 3 : 3 + Math.random() * 5;
        a.offLen = .5 + Math.random() * (p.say ? 1.1 : .7);
        const s = Math.random() < .5 ? -1 : 1;
        a.offTo = [s * (.35 + Math.random() * .5), Math.random() < .65 ? -.45 : .25];
        }
      }
      const seen = a.off < 0 && a.offTo && d < 4 ? [my[0] + a.offTo[0] * Math.cos(me.yaw), 1.6 + a.offTo[1], my[2] - a.offTo[0] * Math.sin(me.yaw)] : my;
      const sweep = a.how === 'read' && a.busy ? [Math.sin(cast.now * 1.3 + p.seed) * .2, 1.12 - (cast.now * .05 + p.seed) % .16] : [0, 1.08];
      /* at their desk with you beside them: whoever has something to tell you turns round to say it */
      const tells = a.st === 'seat' && p.say && d < 2.6 && !a.held && (!a.at || a.at === a.seat);
      if (a.hail > 0) {
        a.hail -= dt;
        const up = a.st === 'seat' && !a.held && a.hail < 3.1 && a.hail > 1.1;
        if (up !== !!a.hand) p.raiseTo = (a.hand = up) ? 1 : 0;
      }
      /* a chair turns with whoever sits on it: towards you while they talk to you, straight again for the work */
      const tb = a.at?.table, own = a.at && (a.at === a.seat || tb), facing = own && a.st === 'seat' && (a.eyes === 'you' && a.held || a.hail > 0 || tells && !a.busy || a.eyes?.length === 3 && a.eyes !== 'you'),
        who = facing && a.eyes !== 'you' && a.eyes?.length === 3 && !(a.hail > 0) ? [a.eyes[0], a.eyes[2]] : [me.x, me.z];
      if (own) {
        /* at the meeting table only a little: the knees stay under it */
        const S = a.at, rel = wrap(aim(S, ...who) - S.yaw), to = facing ? Math.sign(rel) * clamp(Math.abs(rel) - .22, 0, tb ? .42 : 2.2) : 0;
        /* like a body on a chair: it gathers speed, never whips round, and comes to rest */
        const go = clamp((to - S.sw) * (a.st === 'seat' ? 3.4 : 5), -2.7, 2.7);
        S.v = (S.v || 0) + (go - (S.v || 0)) * (1 - Math.exp(-dt * 9));
        S.sw += S.v * dt;
        if (Math.abs(S.sw) < .002 && !to) S.sw = 0;
        [p.x, p.z] = [S.x + S.back[0] * (1 - Math.cos(S.sw)) - S.back[1] * Math.sin(S.sw), S.z + S.back[1] * (1 - Math.cos(S.sw)) + S.back[0] * Math.sin(S.sw)];
        p.yaw = S.yaw + S.sw;
        S.on = 2;
        if (!tb && !a.held && a.st === 'seat' && facing !== !!a.facing) {
          a.facing = facing;
          a.back = false;
          p.typeTo = p.tapTo = p.mouse = 0;
          cast.play(p, facing ? 'sit_chair_idle_neutral_01' : 'sit_table_idle_neutral_01', { blend: .6 });
        }
      } else {
        a.facing = false;
        /* about to sit down: they pull the chair straight */
        if (a.st === 'walk' && a.want?.on !== undefined && Math.hypot(p.x - a.want.x, p.z - a.want.z) < 1.3) a.want.on = 1;
      }
      p.look = (a.eyes === 'you' || tells || a.hail > 0 || (d < 2.6 && a.st !== 'sit' && a.st !== 'rise' && (a.st !== 'seat' || a.glance > 0)))
        ? seen
        : a.eyes?.length
        ? a.eyes
        : a.st === 'seat' && a.at
        ? [a.at.x - Math.sin(p.yaw) * .85 + Math.cos(p.yaw) * sweep[0], sweep[1], a.at.z - Math.cos(p.yaw) * .85 - Math.sin(p.yaw) * sweep[0]]
        : null;
      /* somebody who gives you their attention looks friendly, not blank */
      p.warm = a.eyes === 'you' && d < 3;
      if (d < 2.2 && a.st === 'seat') {
        if (!a.saw) {
          a.saw = true;
          a.glance = 2.2;
          on.pass?.(a.id);
        }
      } else if (d > 3.5) a.saw = false;
      a.glance = Math.max(0, (a.glance || 0) - dt);
      p.twTo = (a.st === 'seat' && a.eyes === 'you' && a.held) || facing ? clamp(wrap(aim(p, ...who) - p.yaw), -.72, .72) : 0;
      p.lit = a.busy && (!a.at || a.at === a.seat);
      if (a.at && a.at !== a.seat) p.typeTo = 0; // no keyboard at the meeting table or in the pub
      if (a.st === 'seat' && !a.held && !a.facing) {
        a.fid = (a.fid ?? 6 + Math.random() * 22) - dt;
        const h = a.busy ? a.how || 'type' : '';
        p.mouse += ((h === 'read' ? 1 : h === 'type' ? clamp(Math.sin(cast.now * .23 + p.seed) * 6 - 4.4, 0, 1) : 0) - p.mouse) * (1 - Math.exp(-dt * 4));
        p.tapTo = h === 'type' ? 1 - p.mouse : 0;
        /* waiting for something to finish: hands off the keys, back in the chair */
        a.lean = h === 'watch' ? (a.lean || 0) + dt : 0;
        if (!p.clip.once) {
          const back = a.lean > 2.2;
          p.typeTo = a.busy && !back ? 1 : 0;
          if (back !== !!a.back) {
            a.back = back;
            cast.play(p, back ? 'sit_table_idle_relaxed_01' : 'sit_table_idle_neutral_01', { blend: .9 });
          }
        }
        if (a.fid < 0) {
          a.fid = 14 + Math.random() * 30;
          a.back = false;
          const L = ['sit_table_gestic_thoughtful', 'sit_table_idle_look_around', ...(p.s === 'f' ? ['sit_table_idle_stretch_arms'] : [])],
            n = L[Math.floor(Math.random() * L.length)];
          p.typeTo = 0;
          cast.play(p, n, {
            blend: .6,
            done: () => {
              if (a.st === 'seat') {
                cast.play(p, 'sit_table_idle_neutral_01', { blend: .6 });
                p.typeTo = a.busy ? 1 : 0;
              }
            },
          });
        }
      }
    }
  }
  /* chairs nobody sits on stand the way they were left */
  function chairs(dt) {
    for (const s of [...SEATS, ...TS]) {
      if (me.sit === s && !s.on) s.on = 1;
      if (s.on !== 2) s.sw += ((s.on ? 0 : s.rest) - s.sw) * (1 - Math.exp(-dt * (s.on ? 5 : 1.6)));
      s.on = 0;
    }
  }
  function shade() {
    const L = [...A.values(), ...(where === 'pub' ? pub.locals : []), ...(me.p && !me.p.hidden ? [{ p: me.p, st: 'stand' }] : [])].filter((a) =>
      a.p.far < 16 && !a.p.away
    ).sort((a, b) => a.p.far - b.p.far);
    for (let i = 0; i < 12; i++) {
      const a = L[i];
      if (a?.p.feet) blobs[i].set(a.p.feet[0], 0, a.p.feet[1], a.st === 'seat' ? .25 : .55), U.amb.value[i].set(a.p.air[6], a.p.air[7], a.p.air[8]);
      else blobs[i].set(0, -9, 0, 0);
    }
  }

  // ---- mugs in hands
  const mugs = [], mugG = new THREE.LatheGeometry([[0, .004], [.034, 0], [.039, .006], [.04, .09], [.0385, .093], [.0365, .09], [.0355, .014], [0, .012]].map((v) => new THREE.Vector2(...v)), 28),
    earG = new THREE.TorusGeometry(.027, .0065, 8, 18, Math.PI * 1.15),
    tea = new THREE.CircleGeometry(.036, 24);
  earG.rotateZ(-Math.PI * .575).translate(.039, .048, 0);
  tea.rotateX(-Math.PI / 2).translate(0, .078, 0);
  const holding = () => {
    let n = 0;
    for (const a of A.values()) {
      const p = a.p;
      if (p.holds && a.st !== 'stand') p.holds = false;
      if (!p.holds || !p.grip || p.far > 14) continue;
      if (!mugs[n]) {
        const g = mugs[n] = new THREE.Group(), c = [0xd9cdb8, 0x9b4a34, 0x5f6f60][n % 3];
        g.m = new THREE.MeshStandardMaterial({ color: c, roughness: .42, envMap: offMat.envMap });
        g.add(new THREE.Mesh(mugG, g.m), new THREE.Mesh(earG, g.m), new THREE.Mesh(tea, new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: .25, envMap: offMat.envMap })));
        g.children.forEach((o) => o.castShadow = true);
        sc.add(g);
      }
      const g = mugs[n++], h = p.grip;
      g.visible = true;
      place(g, h, p);
      g.m.emissive.setRGB(0, 0, 0);
    }
    for (; n < mugs.length; n++) mugs[n].visible = false;
  };
  const place = (g, h, p) => {
    /* between the palm and the fingertips; it tips a little as it comes up to the mouth */
    const k = (p.sip || 0) ** 2, dx = h.f[0] - h.x, dz = h.f[2] - h.z, l = Math.hypot(dx, dz) || 1;
    g.position.set((h.x + h.f[0]) / 2 - Math.sin(p.yaw) * .03, (h.y + h.f[1]) / 2 - .05, (h.z + h.f[2]) / 2 - Math.cos(p.yaw) * .03);
    g.quaternion.setFromAxisAngle(V1.set(Math.cos(p.sipYaw || p.yaw), 0, -Math.sin(p.sipYaw || p.yaw)), k * .55).multiply(Q1.setFromAxisAngle(UP, Math.atan2(-dz / l, dx / l) + Math.PI));
  };

  // ---- the party
  const lights = makeLights(sc, () => offMat.envMap);
  let dancefloor = null;

  // ---- the loop
  let last = 0, slow = 0, frames = 0, scrT = 0, stop = false;
  const size = () => {
    const w = innerWidth, h = innerHeight;
    R.setPixelRatio(ratio);
    R.setSize(w, h, false);
    film.size(Math.floor(w * ratio), Math.floor(h * ratio));
    cam.aspect = w / h;
  };
  addEventListener('resize', size);
  size();
  function frame(now) {
    if (stop) return;
    requestAnimationFrame(frame);
    const real = (now - last) / 1000, dt = Math.min(.05, real || .016);
    last = now;
    if (document.hidden) return;
    R.info.reset();
    player(dt);
    shift += (shiftTo - shift) * (1 - Math.exp(-dt * 6));
    /* on a phone the panel covers the lower half, so the table moves up */
    drop += ((me.low && me.sit ? innerHeight * .2 : 0) - drop) * (1 - Math.exp(-dt * 6));
    cam.setViewOffset(innerWidth, innerHeight, Math.round(shift), Math.round(drop), innerWidth, innerHeight);
    cam.updateProjectionMatrix();
    if (mode === 'plan') slice();
    cam.updateMatrixWorld();
    if (where === 'office') view.position.set(cam.position.x, 1.9, cam.position.z * .5);
    else pub.live(dt);
    for (const p of cast.rows) if (p) p.away = p.x < -30 !== (where === 'pub');
    agents(dt);
    cast.step(dt, cam, lightAt);
    holding();
    shade();
    if (where === 'office') chairs(dt), cull();
    if (sun.visible) {
      const tx = clamp(cam.position.x - Math.sin(me.yaw) * 5, 4, floor.len - 4);
      sun.target.position.set(Math.round(tx * 4) / 4, 1, 0);
      sun.position.copy(U.sunD.value).multiplyScalar(30).add(sun.target.position);
    }
    scrT += dt;
    if (scrT > .12) {
      scrT = 0;
      const L = [...A.values()].filter((a) => a.at?.o && a.scr && a.p.far < 12).sort((x, y) =>
        Number(y.id === me.peek) - Number(x.id === me.peek) || (x.drawn || 0) - (y.drawn || 0)
      ).slice(0, 2);
      for (const a of L) {
        a.drawn = now;
        sharp(a, a.id === me.peek || a.p.far < (a.scr.c.width > 640 ? 4.2 : 3));
        const k = a.scr.c.width / 1280;
        a.scr.g.setTransform(k, 0, 0, k, 0, 0);
        if (on.screen?.(a.id, a.scr.g, now / 1000)) a.scr.t.needsUpdate = true;
      }
    }
    lights.tick(where === 'office' ? dt : 0, on.beat?.() ?? now / 480);
    film.party = where === 'office' && lights.U.on ? lights.U : { ...lights.U, on: 0 };
    film.draw(sc, cam, dt);
    on.frame?.(dt);
    frames++;
    if (frames > 90 && real < .2) {
      slow += real > .024 ? 1 : real < .013 ? -.25 : -.1;
      slow = Math.max(-60, slow);
      if (slow > 45 && ratio > .8) {
        ratio = Math.max(.8, ratio * .84);
        slow = 0;
        size();
      }
    }
  }
  // ---- the pub: made when you first go there
  const PDOOR = [PX - 4.75, -3.35],
    set = (a, x, z, yaw) => {
      const p = a.p;
      Object.assign(a, { st: 'stand', at: null, path: null, then: null, next: null, turn: null, with: null });
      p.done = null;
      p.typeTo = p.type = p.raiseTo = 0;
      cast.play(p, IDLE[p.row % 3], { again: true, blend: .01 });
      p.from = null;
      p.ox = p.oz = 0;
      p.x = x;
      p.z = z;
      p.yaw = yaw;
    };
  let making = null;
  const openPub = (L) =>
    making ??= (async () => {
      const [P, geo, la, lb, sky, air] = await Promise.all([
        fetch('./data/pub.json').then((r) => r.json()),
        Promise.all(['PA', 'PB'].map((k) => raw(`room/${k}.b64.json`))),
        pic('light/PA_pub.webp', 1, false),
        raw('light/PB_pub.b64.json'),
        pic('light/view_pub.webp', 0, false),
        raw('light/air_pub.b64.json'),
      ]);
      await paint(geo);
      const V3 = (...a) => ({ value: new THREE.Vector3(...a) }),
        K = { ...U, ...mats(P), seamX: { value: new THREE.Vector2(0, 0) }, rLo: V3(PX - P.w, 0, -P.d), rHi: V3(PX + P.w, P.h, P.d), rAt: V3(PX + .6, 1.7, -.2) },
        g = new THREE.Group(),
        list = [];
      g.visible = false;
      sc.add(g);
      build(['PA', 'PB'], geo, g, list, K, P.mat.length);
      for (const o of list) {
        o.position.x = PX;
        o.castShadow = false;
        const u = o.material.userData;
        if (o.userData.isA) {
          u.lm.value = la;
          u.top.value = P.top.PA.pub;
        } else {
          u.top.value = lb.h.top;
          const a = o.geometry.attributes.lit;
          a.array.set(lb.A[o.userData.n + 'c']);
          a.needsUpdate = true;
        }
      }
      const at = (geo, m, x, y, z) => {
          const o = new THREE.Mesh(geo, m);
          o.position.set(PX + x, y, z);
          g.add(o);
          return o;
        },
        warm = basic({});
      warm.color.setRGB(4.6, 2.9, 1.45);
      for (const [, p, r] of P.bulbs) at(new THREE.SphereGeometry(r * 1.05, 20, 14), warm, p[0], p[2], -p[1]);
      /* fire and candles */
      const time = { value: 0 },
        blaze = new THREE.ShaderMaterial({
          uniforms: { t: time, k: { value: 0 } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader:
            'varying vec2 u; uniform float t, k; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main() { vec2 p = u; float a = n(vec2(p.x * 5. + k, p.y * 3.4 - t * 2.1)) * .6 + n(vec2(p.x * 11. - k, p.y * 7. - t * 3.7)) * .4, f = (1. - pow(abs(p.x - .5) * 2., 1.6)) * 1.25 - p.y * 1.3 + (a - .5) * 1.25; f = smoothstep(.12, .95, f) * smoothstep(0., .1, p.y); gl_FragColor = vec4(mix(vec3(1.5, .2, .02), vec3(5.5, 2.5, .6), f) * f, 1.); }',
        }),
        blaze2 = blaze.clone();
      blaze2.uniforms.t = time;
      blaze2.uniforms.k.value = 7;
      const F = P.fire;
      for (const [m, dx, w] of [[blaze, -.05, .78], [blaze2, .08, .6]]) {
        at(new THREE.PlaneGeometry(w, .58), m, F[0] + dx, F[2] + .27, -F[1]).rotation
          .y = -Math.PI / 2;
      }
      const wick = basic({});
      wick.color.setRGB(7, 3.6, 1.2);
      const flames = [[P.table[0] - .16, P.table[4] + .125, -P.table[1] + .02], [F[0] - .39, 1.58, -F[1] + .82], [F[0] - .39, 1.53, -F[1] + .98]].map(
        (q) => {
          const o = at(new THREE.SphereGeometry(.0075, 10, 10), wick, ...q);
          o.scale.y = 2.4;
          return o;
        },
      );
      /* glasses for whoever sits down */
      const std = (c, rough, o) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, ...o }),
        beer = std(0x8a3f0a, .12, { emissive: 0x3a1503 }),
        foam = std(0xefe2c4, .8),
        gls = glassM.clone();
      gls.opacity = .12;
      gls.envMapIntensity = 1;
      const shiny = [beer, foam, gls],
        prof = (L) => new THREE.LatheGeometry(L.map((q) => new THREE.Vector2(...q)), 24),
        G1 = prof([[0, 0], [.029, 0], [.031, .01], [.0415, .128], [0, .128]]),
        G2 = prof([[0, 0], [.0418, 0], [.0422, .011], [0, .013]]),
        G3 = prof([[.03, 0], [.0325, .008], [.0445, .15], [.0432, .15]]);
      const seat = (q) => ({ x: PX + q[0], z: -q[1], yaw: q[2], idle: 'sit_chair_idle_neutral_01' }),
        order = [1, 3, 4, 0, 2], /* the far chairs first, where you can see everybody */
        chairs = P.seats.map(seat),
        S = [...order.map((i) => chairs[i]), ...chairs.slice(order.length)],
        mine = S.pop(),
        pints = [...S, mine].map((q) => {
          const o = new THREE.Group(), b = new THREE.Mesh(G1, beer), f = new THREE.Mesh(G2, foam), c = new THREE.Mesh(G3, gls);
          c.renderOrder = 6;
          o.add(b, f, c);
          const s = Math.sin(q.yaw), k = Math.cos(q.yaw);
          o.position.set(q.x - s * .5 + k * .2, P.table[4] + .004, q.z - k * .5 - s * .2);
          o.userData = { b, f, level: 1, now: 1, home: o.position.toArray() };
          o.visible = false;
          g.add(o);
          return o;
        });
      /* regulars and somebody behind the bar. They are scenery: no names, and nothing they say is heard */
      const used = new Set([...L.map((a) => a.body), me.body]),
        spare = ((L) => L.length > 4 ? L : PEOPLE)(PEOPLE.filter((b) => !used.has(b))),
        men = spare.filter((b) => /^Male/.test(b)),
        cs = [men[0] || spare[0]];
      for (const b of spare) if (!cs.includes(b) && cs.length < 5) cs.push(b);
      await Promise.all(cs.map((b) => cast.load(b)));
      const LS = P.locals.map(seat),
        locals = [
          [P.barman[0], -P.barman[1], 0, 'idle_neutral_01'],
          [LS[3].x - PX, LS[3].z, LS[3].yaw, 'sit_chair_idle_neutral_01'],
          [LS[4].x - PX, LS[4].z, LS[4].yaw, 'sit_table_idle_relaxed_01'],
          [LS[2].x - PX, LS[2].z, LS[2].yaw, 'sit_chair_idle_neutral_01'],
          [-1.85, 1.62, Math.PI - .5, 'drink_idle'],
        ].map(([x, z, yaw, clip], i) => {
          const p = cs[i] && cast.put(cs[i], PX + x, z, yaw);
          if (!p) return null;
          cast.play(p, clip, { again: true, blend: .01 });
          p.away = true;
          return { p, st: clip.startsWith('sit') ? 'seat' : 'stand', clip, t: 2 + Math.random() * 8 };
        }).filter(Boolean);
      pub = {
        P,
        g,
        list,
        K,
        air,
        sky,
        seats: S,
        mine,
        mid: [PX + P.table[0], 1.12, -P.table[1]],
        pints,
        locals,
        shiny,
        live(dt) {
          time.value += dt;
          flames.forEach((f, i) => {
            f.scale.y = 2.4 + Math.sin(time.value * (7 + i) + i) * .3 + Math.sin(time.value * 17.3 + i * 2) * .2;
          });
          for (const [i, o] of pints.entries()) {
            const u = o.userData, a = S[i] && [...A.values()].find((q) => q.at === S[i]), p = a?.p;
            if (p && a.st === 'seat') {
              a.thirst = (a.thirst ?? 4 + Math.random() * 14) - dt;
              if (a.thirst < 0 && !p.say && p.glassT == null && u.level > .15) {
                a.thirst = 14 + Math.random() * 22;
                p.glass = u.home;
                p.glassT = 0;
                u.drunk = false;
              }
              if (p.carry && p.grip) {
                const h = p.grip, k = ease(clamp(p.lift * 5, 0, 1)), y = p.sipYaw;
                o.position.set(
                  u.home[0] + ((h.x + h.f[0]) / 2 - Math.sin(p.yaw) * .03 - u.home[0]) * k,
                  u.home[1] + ((h.y + h.f[1]) / 2 - .075 - u.home[1]) * k,
                  u.home[2] + ((h.z + h.f[2]) / 2 - Math.cos(p.yaw) * .03 - u.home[2]) * k,
                );
                o.quaternion.setFromAxisAngle(V1.set(Math.cos(y), 0, -Math.sin(y)), p.tip * .6);
                if (p.tip > .9 && !u.drunk) {
                  u.drunk = true;
                  u.level = Math.max(.1, u.level - .1);
                }
              } else {
                o.position.set(...u.home);
                o.quaternion.identity();
              }
            }
            u.now += (u.level - u.now) * Math.min(1, dt * 1.5);
            u.b.scale.y = Math.max(.04, u.now);
            u.f.position.y = .128 * u.now;
            const w = .73 + .27 * u.now;
            u.f.scale.set(w, 1, w);
          }
          for (const l of locals) {
            l.t -= dt;
            if (l.t > 0) continue;
            l.t = 5 + Math.random() * 11;
            const o = l === locals[1] ? locals[2] : l === locals[2] ? locals[1] : l === locals[4] ? locals[0] : null;
            l.p.look = o && Math.random() < .8 ? o.p.head : null;
            if (o && Math.random() < .6) {
              cast.talk(l.p, 'well that is what they told me, and you know how it goes, one more and then home'.slice(0, 20 + Math.random() * 60));
            }
          }
        },
      };
      return pub;
    })().catch((e) => {
      making = null;
      throw e;
    });
  function enterPub(L) {
    where = 'pub';
    room.visible =
      screens.visible =
      wallO.visible =
      whiteO.visible =
      way.visible =
      memoO.visible =
      skyUp.visible =
        false;
    pub.g.visible = true;
    if (mode === 'plan') mode = 'walk';
    sun.visible = false;
    const H = HOUR.pub;
    film.exposure = H.ex;
    U.spec.value = H.spec;
    U.bulb.value = H.bulb;
    U.sunL.value.set(0, 0, 0);
    view.material.map = pub.sky;
    view.material.needsUpdate = true;
    view.material.color.setScalar(H.view);
    view.scale.setScalar(.13);
    view.position.set(PX, 1.95, -2.4);
    L.forEach((a, i) => {
      set(a, PDOOR[0] + .5 + i * .42, PDOOR[1] + .35 + (i % 2) * .5, -Math.PI / 2);
    });
    pub.pints.forEach((p, i) => {
      p.visible = i < L.length || i === pub.pints.length - 1;
      p.userData.level = p.userData.now = 1;
    });
    Object.assign(me, { x: PDOOR[0], z: PDOOR[1], yaw: -1.9, pit: -.03, vx: 0, vz: 0, path: null, arrive: null, sit: null, eye: 1.62 });
    shoot(pub.list, pub.K);
  }
  const W = {
    cast,
    me,
    film,
    R,
    cam,
    scene: sc,
    U,
    get bays() {
      return bays;
    },
    get floor() {
      return floor;
    },
    agents: A,
    HOUR,
    seats: SEATS,
    get hour() {
      return hour;
    },
    get env() {
      return offMat.envMap;
    },
    setHour,
    parts,
    room() {
      return SEATS.filter((s) => s.bay < bays && !s.by).length;
    },
    grow,
    start() {
      doorsOpen();
      cam.updateProjectionMatrix();
      requestAnimationFrame((t) => {
        last = t;
        frame(t);
      });
    },
    async hire(id, body, o = {}) {
      await cast.load(body);
      let S = SEATS.find((s) => s.bay < bays && !s.by);
      if (!S) {
        grow(bays + 1);
        S = SEATS.find((s) => s.bay < bays && !s.by);
      }
      if (!S) return null;
      const [x, z] = o.now ? [S.x, S.z] : [DOOR[0] - (o.i || 0) % 3 * .55 + .3, DOOR[1] + ((o.i || 0) % 2 ? .35 : -.35)],
        p = cast.put(body, x, z, o.now ? S.yaw : -Math.PI / 2);
      if (!p) return null;
      S.by = id;
      const a = { id, body, p, seat: S, st: 'stand', busy: !!o.busy, eyes: null, turn: null };
      A.set(id, a);
      const T = canvasTex(640, 360);
      a.scr = T;
      S.o.material = lit(T.t);
      S.o.material.color.setScalar(HOUR[hour].scr);
      S.o.userData.live = true;
      if (o.now) seatNow(a, S);
      else if (!o.wait) sit(a, S, o.then);
      return true;
    },
    fire(id) {
      const a = A.get(id);
      if (!a) return;
      if (me.peek === id) W.peek(null);
      const done = () => {
        cast.drop(a.p);
        A.delete(id);
      };
      a.seat.by = null;
      a.seat.o.material.dispose();
      a.scr.t.dispose();
      a.seat.o.material = offMat;
      a.seat.o.userData.live = false;
      a.eyes = null;
      if (a.p.x < -30) walkTo(a, ...PDOOR, done);
      else walkTo(a, DOOR[0], DOOR[1], done);
    },
    busy(id, b) {
      const a = A.get(id);
      if (!a) return;
      a.busy = b;
      if (a.st === 'seat' && !a.held) a.p.typeTo = b ? 1 : 0;
    },
    raise(id, b) {
      const a = A.get(id);
      if (a) a.p.raiseTo = b && !a.held ? 1 : 0;
    },
    mood(id, m) {
      const a = A.get(id);
      if (a) a.p.mood = m;
    },
    dist(id) {
      const a = A.get(id);
      return a ? Math.hypot(a.p.x - me.x, a.p.z - me.z) : 99;
    },
    state(id) {
      return A.get(id)?.st;
    },
    /** They walk over to you. */ come(id, then) {
      const a = A.get(id);
      if (!a) return;
      a.p.raiseTo = 0;
      a.held = true;
      const [x, z] = spot(me.x, me.z);
      a.goal = [me.x, me.z];
      walkTo(a, x, z, () => {
        if ((Math.hypot(me.x - a.p.x, me.z - a.p.z) > 2.2 || !fl(me.x).sees([a.p.x, a.p.z], [me.x, me.z])) && (a.tries = (a.tries || 0) + 1) < 4) return W.come(id, then);
        a.tries = 0;
        a.turn = 'you';
        a.eyes = 'you';
        then?.();
      });
    },
    /** To a place in the picture, and there they look at you. */ pose(id, x, z) {
      const a = A.get(id);
      if (!a) return;
      a.p.raiseTo = 0;
      a.held = true;
      a.posed = false;
      walkTo(a, x, z, () => {
        a.turn = 'you';
        a.eyes = 'you';
        a.posed = true;
      });
    },
    posed: (id) => !A.get(id) || A.get(id).posed,
    home(id, then) {
      const a = A.get(id);
      if (!a) return;
      a.held = false;
      a.turn = null;
      a.eyes = null;
      a.p.mood = 0;
      if (a.st === 'seat' && a.at === a.seat) {
        a.p.typeTo = a.busy ? 1 : 0;
        cast.play(a.p, 'sit_table_idle_neutral_01', { blend: .5 });
        return then?.();
      }
      sit(a, a.seat, then);
    },
    /** What the work on the screen asks of the hands: type, read, watch. */ how(id, h) {
      const a = A.get(id);
      if (a) a.how = h;
    },
    /** The lights of the party, over the emptiest part of the room. Gives back where people can dance. */ party(on2, n = 0) {
      if (!on2) return lights.set(false), dancefloor = null;
      cast.more().catch(() => {});
      dancefloor = floorSpots((x, z) => floor.open(x, z), n, .4, floor.hi);
      lights.set(true, ...dancefloor.mid);
      return dancefloor;
    },
    floorFor(taken) {
      const f = floorSpots((x, z) => floor.open(x, z), taken.length + 6, .4, floor.hi);
      return f.at.find((p) => taken.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > .95));
    },
    dancing: (id) => !!A.get(id)?.dance,
    /** They go there and dance, each in their own way, in time with the music. */ dance(id, x, z) {
      const a = A.get(id);
      if (!a) return;
      a.held = true;
      a.eyes = null;
      a.p.mood = 0;
      const kinds = ['dancing_neutral', 'dancing_cool', 'dancing_silly', 'dancing_aggressive'], move = () => {
        if (a.dance?.at !== at || a.st !== 'stand') return;
        const name = kinds[Math.floor(Math.random() * 40 + a.p.row) % 4], c = cast.clips[`${a.p.s}_${name}`];
        if (!c) return void cast.more().then(move, () => {});
        /* the recording runs at its own speed: brought to the nearest whole or half beat of the music */
        const k = [.5, 1, 1.5, 2].map((m) => BPM * m / c.bpm).sort((p, q) => Math.abs(Math.log(p)) - Math.abs(Math.log(q)))[0];
        cast.play(a.p, name, { blend: .6, rate: clamp(k, .8, 1.25), at: Math.floor(Math.random() * 16) * 60 / c.bpm });
        /* open to the middle of the floor and to you, so you see faces */
        if (dancefloor) a.turn = aim(a.p, dancefloor.mid[0] * .3 + me.x * .7, dancefloor.mid[1] * .3 + me.z * .7) + (Math.random() - .5) * 1.3;
        a.p.smile = 6;
        a.dance.left = 9 + Math.random() * 9;
        a.dance.move = move;
      };
      const at = [x, z];
      walkTo(a, x, z, () => {
        a.p.rate = 1;
        move();
      });
      a.dance = { at, left: 1e9 };
    },
    /** Arms up: something went well. */ cheer(id) {
      const a = A.get(id);
      if (!a) return;
      const big = a.p.s === 'f' && Math.random() < .6;
      cast.arms(a.p, big ? 'cheer_01' : 'cheer_04', big ? 2.9 : 2.1, .15);
      a.p.smile = 5;
    },
    /** Clapping for somebody, with a look at them. */ clap(id, who, s = 2.6) {
      const a = A.get(id), b = A.get(who);
      if (!a) return;
      cast.arms(a.p, Math.random() < .5 ? 'claphands_01' : 'claphands_02', s, Math.random());
      a.p.smile = s + 1.5;
      if (!b || a.eyes) return;
      const h = a.eyes = b.p.head;
      setTimeout(() => a.eyes === h && (a.eyes = null), s * 1000);
    },
    nod(id) {
      const a = A.get(id);
      if (a) a.p.nod = 1.1;
    },
    smile(id, s = 2) {
      const a = A.get(id);
      if (a) a.p.smile = s;
    },
    /** Standing with a mug of coffee, or without one. */ drink(id, on2 = true) {
      const a = A.get(id);
      if (!a || a.st !== 'stand') return;
      a.p.holds = on2;
      cast.play(a.p, on2 ? 'drink_idle' : IDLE[a.p.row % 3], { blend: .6 });
    },
    free: (x, z) => fl(x).open(x, z) && ![...A.values()].some((b) => Math.hypot(b.p.x - x, b.p.z - z) < .55),
    stand(id, x, z, yaw, then) {
      const a = A.get(id);
      if (!a) return;
      a.held = true;
      walkTo(a, x, z, () => {
        a.turn = yaw;
        then?.();
      });
    },
    /** One of them walks over to another and they look at each other. */ goto(id, to, then) {
      const a = A.get(id), b = A.get(to);
      if (!a || !b) return then?.();
      const face = () => {
        a.turn = aim(a.p, b.p.x, b.p.z);
        a.eyes = b.p.head;
        if (b.eyes !== 'you') b.eyes = a.p.head;
        a.with = to;
        then?.();
      };
      if (a.with === to && a.st === 'stand') return face();
      let q = b.st === 'seat' && b.at
        ? [[-.95, .1], [.95, .1], [-.8, .75], [.8, .75], [0, 1.15]].map((v) => loc(b.at, ...v)).filter((v) =>
          floor.open(...v) && ![...A.values()].some((c) => c !== a && c.st === 'stand' && Math.hypot(c.p.x - v[0], c.p.z - v[1]) < .6)
        ).sort((u, v) => Math.hypot(u[0] - a.p.x, u[1] - a.p.z) - Math.hypot(v[0] - a.p.x, v[1] - a.p.z))[0] || loc(b.at, 0, 1.3)
        : null;
      if (!q) {
        const d = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z), k = Math.min(1, 1.1 / Math.max(d, .01));
        q = [b.p.x + (a.p.x - b.p.x) * k, b.p.z + (a.p.z - b.p.z) * k];
      }
      a.p.raiseTo = 0;
      a.held = true;
      a.eyes = null;
      walkTo(a, ...q, face);
    },
    part(id) {
      const a = A.get(id), b = a?.with && A.get(a.with);
      if (!a) return;
      a.with = null;
      if (b && b.eyes !== 'you') b.eyes = null;
      W.home(id);
    },
    /** Where somebody is, for the ears: how far, and how far to the right (-1 to 1). */ ear(id) {
      const a = A.get(id);
      if (!a) return [99, 0];
      const dx = a.p.x - me.x, dz = a.p.z - me.z, d = Math.hypot(dx, dz);
      return [d, d < .3 ? 0 : clamp((dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / d, -1, 1) * .7];
    },
    /** You walk to them and look at them. */ visit(id, then) {
      const a = A.get(id);
      if (!a) return;
      if (a.p.away) {
        me.face = null;
        return then?.();
      }
      me.sit = null;
      /* on their way somewhere: they stop for you */
      if (a.st === 'walk' && !a.with && !a.aside) {
        const f = fl(a.p.x);
        if (f.open(a.p.x, a.p.z)) {
          a.path = a.then = null;
          a.st = 'stand';
          a.p.rate = 1;
          cast.play(a.p, IDLE[a.p.row % 3], { blend: .35 });
        } else {
          /* not in the middle of a chair: a step further first */
          walkTo(a, ...f.at(f.near(f.cell(a.p.x, a.p.z))), null, false);
          a.aside = true;
        }
      }
      /* just getting up: they stay with you instead of going where they meant to. Just sitting down: that first, then they turn to you */
      if (a.st === 'rise') a.next = null;
      else if (a.st === 'sit') a.next = () => me.face === id && W.visit(id);
      const p = a.p, seated = a.st === 'seat';
      me.face = id;
      me.chase = .6;
      hold = null;
      let q;
      if (seated) {
        /* beside them, where you see each other's faces; behind the chair only if there is no other way */
        const near = (L) =>
          L.map((v) => loc(a.at, ...v)).filter((v) => floor.open(...v) && ![...A.values()].some((b) => b !== a && b.st !== 'seat' && Math.hypot(b.p.x - v[0], b.p.z - v[1]) < .5))
            .sort((u, v) => Math.hypot(u[0] - me.x, u[1] - me.z) - Math.hypot(v[0] - me.x, v[1] - me.z))[0];
        q = (a.at === a.seat && near([[.92, .82], [-.92, .82], [.8, .95], [-.8, .95]])) || near([[.88, -.02], [-.88, -.02], [.74, .06], [-.74, .06]]) || near([[.9, .35], [-.9, .35], [.7, .8], [-.7, .8]]) || loc(a.at, 0, 1.2);
      } else {
        /* a step away from them, with nothing in between: not through a glass wall */
        const d = Math.hypot(p.x - me.x, p.z - me.z), from = floor.at(floor.near(floor.cell(p.x, p.z))), seen = (v) => floor.clear(from, v);
        if (d < 1.7 && d > .8 && seen([me.x, me.z])) q = null;
        else {
          const k = 1.2 / Math.max(d, .01), to = Math.atan2(me.x - p.x, me.z - p.z);
          q = [p.x + (me.x - p.x) * k, p.z + (me.z - p.z) * k];
const L = [1.2, 1, 1.45].flatMap((r) => Array.from({ length: 49 }, (_, i) => (i & 1 ? 1 : -1) * ((i + 1) >> 1) * .13).map((g) => [p.x + Math.sin(to + g) * r, p.z + Math.cos(to + g) * r]))
            .filter((v) => floor.open(...v) && ![...A.values()].some((b) => b !== a && Math.hypot(b.p.x - v[0], b.p.z - v[1]) < .5));
          q = L.find(seen) || L.find((v) => floor.sees([p.x, p.z], v)) || q;
        }
      }
      a.onjob = false;
      a.eyes = 'you';
      if (a.dance) {
        a.dance = null;
        /* only on their feet: getting up has to finish first */
        if (a.st === 'stand') p.rate = 1, cast.play(p, 'gestic_listen_neutral_01', { blend: .5 });
      }
      if (!seated) a.turn = 'you';
      else {
        a.held = true;
        p.typeTo = 0;
        cast.play(p, 'sit_chair_idle_neutral_01', { blend: .7 });
      }
      p.smile = 2.4;
      if (!q || Math.hypot(q[0] - me.x, q[1] - me.z) < .25) return then?.();
      me.path = fl(me.x).way(me.x, me.z, ...q, true);
      me.path.fast = Math.hypot(q[0] - me.x, q[1] - me.z) > 7;
      me.arrive = then || null;
    },
    /** They get on with the job while you stay: back to the desk if they were standing about, and you go along. */ settle(id) {
      const a = A.get(id);
      if (!a || a.p.away || me.face !== id || !['stand', 'seat'].includes(a.st)) return;
      a.onjob = true;
      const there = () => {
        if (!a.onjob) return;
        a.held = false;
        a.eyes = a.turn = null;
        a.p.typeTo = a.busy ? 1 : 0;
        cast.play(a.p, 'sit_table_idle_neutral_01', { blend: .7 });
      };
      const down = a.st === 'seat' && a.at === a.seat;
      if (down) there();
      else {
        a.held = false;
        a.eyes = a.turn = null;
        sit(a, a.seat, there);
      }
      const q = [[1, 1.15], [-1, 1.15], [.8, 1.4], [-.8, 1.4], [0, 1.6], [.95, .5], [-.95, .5]].map((v) => loc(a.seat, ...v)).filter((v) => floor.open(...v))
        .sort((u, v) => Math.hypot(u[0] - me.x, u[1] - me.z) - Math.hypot(v[0] - me.x, v[1] - me.z))[0];
      if (!q) return;
      /* they go first */
      setTimeout(() => {
        if (me.face !== id || !a.onjob) return;
        me.path = fl(me.x).way(me.x, me.z, ...q, true);
        me.path.fast = false;
        me.arrive = null;
      }, down ? 0 : 1100);
    },
    /** They stop and turn to you: a question, an answer, or the job is done. */ attend(id) {
      const a = A.get(id);
      if (!a) return;
      a.onjob = false;
      if (me.face !== id || !['stand', 'seat'].includes(a.st)) return;
      W.visit(id);
    },
    leave() {
      const a = me.face && A.get(me.face);
      if (a) a.onjob = false;
      me.face = null;
      if (a) {
        a.eyes = null;
        if (a.st === 'stand') a.turn = null;
        if (a.st === 'seat' && a.at === a.seat) {
          a.held = false;
          cast.play(a.p, 'sit_table_idle_neutral_01', { blend: .7 });
          a.p.typeTo = a.busy ? 1 : 0;
        }
      }
    },
    /** `still`: a few steps without turning round. */ walk(x, z, then, still) {
      me.sit = null;
      me.path = fl(me.x).way(me.x, me.z, x, z);
      me.path.fast = Math.hypot(x - me.x, z - me.z) > 9;
      me.path.still = still;
      me.arrive = then || null;
    },
    /** You lean in to read somebody's screen; they keep working. null: stand back. */ peek(id) {
      const was = me.peek;
      me.peek = id && A.has(id) && where === 'office' ? id : null;
      if (was !== me.peek) on.peek?.(me.peek);
    },
    watch(id) {
      me.face = id;
      hold = null;
    },
    say(id, text, rate, dur, env) {
      const a = A.get(id);
      if (!a) return 0;
      const p = a.p, s = cast.talk(p, text, rate, dur, env);
      if (a.st === 'stand' && !p.holds && !a.dance) {
        cast.play(p, ['gestic_talk_neutral_01', 'gestic_talk_neutral_02', 'gestic_talk_relaxed_01'][Math.floor(Math.random() * 3)], { blend: .5 });
        clearTimeout(a.hush);
        a.hush = setTimeout(() => {
          if (a.st === 'stand') cast.play(p, a.eyes === 'you' ? 'gestic_listen_neutral_01' : IDLE[p.row % 3], { blend: .7 });
        }, s * 1000 + 250);
      }
      return s;
    },
    hush(id) {
      const a = A.get(id);
      if (a) cast.hush(a.p);
    },
    /** From their desk: looks round to you and lifts a hand. */ hail(id) {
      const a = A.get(id);
      if (!a || a.st !== 'seat' || a.held || a.at && a.at !== a.seat) return false;
      a.hail = 3.6;
      a.p.smile = 3.4;
      return true;
    },
    wave(id) {
      const a = A.get(id);
      if (a && a.st === 'stand') {
        cast.play(a.p, 'wave_01', {
          blend: .3,
          done: () => {
            if (a.st === 'stand') cast.play(a.p, 'gestic_listen_neutral_01', { blend: .5 });
          },
        });
      }
    },
    /** Everyone to the meeting room. You take the chair by the door. `soon` is called when half of them sit. */ meet(ids, then, soon) {
      let n = ids.length;
      const half = Math.floor(n / 2);
      const mine = TS[7];
      /* the far end and the left side first: from there everybody sees the screen, and nobody hides it from you */
      const far = n > 1 ? [0, 6, 2, 1, 4, 3, 5] : [0];
      ids.forEach((id, i) => {
        const a = A.get(id), S = TS[far[i]];
        if (!a || !S) {
          n--;
          return;
        }
        S.by = id;
        a.held = true;
        a.p.raiseTo = 0;
        sit(a, S, () => {
          a.eyes = MID;
          if (--n <= half) {
            soon?.();
            soon = null;
          }
          if (!n) then?.();
        });
      });
      W.seat(mine);
    },
    unmeet() {
      me.spot = null;
      me.sit = null;
      TS.forEach((S) => {
        if (S.by) {
          const id = S.by;
          S.by = null;
          W.home(id);
        }
      });
    },
    /** You sit down. */ seat(S, then) {
      W.walk(S.x + Math.sin(S.yaw) * .1, S.z + Math.cos(S.yaw) * .1, () => {
        me.sit = S;
        then?.();
      });
      me.spot = [S.x - Math.sin(S.yaw) * 1.9, 1.05, S.z - Math.cos(S.yaw) * 1.9];
    },
    /** Back to your chair in the pub. */ sitDown() {
      if (pub) W.seat(pub.mine);
    },
    /** You look at the people at the table, all of them. */ behold(one) {
      const L = [...A.values()].filter((a) => a.st === 'seat' && a.at && a.at !== a.seat && a.p.head && !a.id.includes('_'));
      if (!me.sit || !L.length) return null;
      const base = me.sit.yaw, to = (a) => wrap(Math.atan2(-(a.p.head[0] - me.x), -(a.p.head[2] - me.z)) - base), D = L.map(to);
      /* in the meeting room the screen belongs in the picture too */
      if (where === 'office' && innerWidth > 820) for (const x of [-.56, .56]) D.push(wrap(Math.atan2(-(memoO.position.x + x * Math.cos(memoO.rotation.y) - me.x), -(memoO.position.z - x * Math.sin(memoO.rotation.y) - me.z)) - base));
      const lo = Math.min(...D), hi = Math.max(...D);
      let y = (lo + hi) / 2;
      const s = one && L.find((a) => a.id === one);
      if (s) {
        /* towards the one who speaks, but nobody at the table drops out of the free part of the window */
        const half = Math.atan(Math.tan((58 + Math.min(14, (me.inset || 0) / innerWidth * 30)) * Math.PI / 360) * (innerWidth - (me.inset || 0)) / innerHeight) - .13, y0 = y;
        y += (to(s) - y) * .5;
        y = hi - half < lo + half ? clamp(y, hi - half, lo + half) : clamp(y0 + (to(s) - y0) * .3, to(s) - half, to(s) + half);
      }
      y += base;
      me.spot = [me.x - Math.sin(y) * 2, one ? 1 : 1.08, me.z - Math.cos(y) * 2];
      return true;
    },
    /** You look at whoever is speaking, unless you are looking around yourself. */ heed(id) {
      const a = A.get(id);
      if (!a || !me.sit) return;
      if (innerWidth >= innerHeight && W.behold(id)) return;
      const h = a.p.head, m = where === 'pub' ? pub.mid : MID, k = innerWidth < innerHeight ? 1 : .4;
      me.spot = [m[0] + (h[0] - m[0]) * k, 1.0, m[2] + (h[2] - m[2]) * k];
    },
    get where() {
      return where;
    },
    get doorAt() {
      return where === 'pub' ? Math.hypot(me.x - PDOOR[0], me.z - PDOOR[1]) : Math.hypot(me.x - .5, me.z - 1);
    },
    whiteDraw(f) {
      f(white.g, 1440, 990);
      white.t.needsUpdate = true;
    },
    memoDraw(f) {
      f(memo.g, 1040, 592);
      memo.t.needsUpdate = true;
    },
    /** Off to the pub with some of them. cover(true) hides the picture, cover(false) shows it again; both take a moment. */
    async toPub(ids, cover) {
      const L = ids.map((id) => A.get(id)).filter(Boolean);
      W.leave();
      me.spot = null;
      L.forEach((a, i) => {
        a.held = true;
        a.eyes = null;
        a.turn = null;
        a.with = null;
        a.p.raiseTo = 0;
        walkTo(a, DOOR[0] + .3, DOOR[1] + (i % 2 ? .35 : -.35));
      });
      let here = false;
      W.walk(.75, 1, () => here = true);
      me.path.fast = true;
      const t0 = performance.now();
      await openPub(L);
      while (!here && performance.now() - t0 < 6500) await new Promise((r) => setTimeout(r, 80));
      await cover(true);
      enterPub(L);
      await cover(false);
      L.forEach((a, i) => setTimeout(() => A.has(a.id) && sit(a, pub.seats[i], () => a.eyes = pub.mid), 200 + i * 450));
      setTimeout(() => {
        if (where === 'pub') W.seat(pub.mine);
      }, 1500 + L.length * 450);
    },
    /** And back. */ async toOffice(cover) {
      W.leave();
      me.spot = null;
      const L = [...A.values()].filter((a) => a.p.x < -30);
      let here = false;
      W.walk(...PDOOR, () => here = true);
      L.forEach((a) => {
        a.eyes = null;
        walkTo(a, PDOOR[0] + .6, PDOOR[1] + .5);
      });
      const t0 = performance.now();
      while (!here && performance.now() - t0 < 4500) await new Promise((r) => setTimeout(r, 80));
      await cover(true);
      where = 'office';
      room.visible =
        screens.visible =
        wallO.visible =
        whiteO.visible =
        way.visible =
        memoO.visible =
        skyUp.visible =
          true;
      pub.g.visible = false;
      view.scale.setScalar(1);
      pub.pints.forEach((p) => p.visible = false);
      L.forEach((a, i) => set(a, .8 + i * .45, 1 + (i % 2 ? .5 : -.5), -Math.PI / 2));
      Object.assign(me, { x: .7, z: 1, yaw: -1.35, pit: -.04, vx: 0, vz: 0, path: null, arrive: null, sit: null, eye: 1.62 });
      await setHour(hour);
      await cover(false);
      L.forEach((a) => A.has(a.id) && W.home(a.id));
    },
    /** Talking makes thirsty: your own glass goes down a little, the others drink sooner. */ sip() {
      const p = pub?.pints.at(-1);
      if (p) p.userData.level = Math.max(.12, p.userData.level - .04);
      for (const a of A.values()) if (a.thirst > 3) a.thirst -= 2;
    },
    refill() {
      pub?.pints.forEach((p) => p.userData.level = 1);
    },
    head(id) {
      const a = A.get(id);
      if (!a || a.p.hidden || a.p.away) return null;
      tmpV.set(a.p.head[0], a.p.head[1] + .24, a.p.head[2]);
      const d = tmpV.distanceTo(cam.position);
      tmpV.project(cam);
      return tmpV.z > 1 || Math.abs(tmpV.x) > 1.15 ? null : [(tmpV.x + 1) / 2 * innerWidth, (1 - tmpV.y) / 2 * innerHeight, d];
    },
    notice(id, t = 4.2) {
      if (me.watch) return;
      me.watch = { id, t, yaw: me.yaw, pit: me.pit };
    },
    /** Working out an answer: the eyes drift up and away, and come back now and then. */ think(id, on2) {
      const a = A.get(id);
      if (a) a.think = on2;
    },
    look(id, at) {
      const a = A.get(id);
      if (a) a.eyes = at;
    },
    wallDraw(f) {
      f(wall.g, 1600, 896);
      wall.t.needsUpdate = true;
    },
    wallAt: [J.wall[0], -J.wall[1]],
    inset(l, r) {
      me.inset = l + r;
      shiftTo = (r - l) / 2;
    },
    mode(m) {
      mode = m;
      if (m !== 'walk') film.focus = 0;
      me.planX = 0;
    },
    get view() {
      return mode;
    },
    async you(body) {
      await cast.load(body);
      if (me.p) cast.drop(me.p);
      me.p = cast.put(body, me.x, me.z, me.yaw);
      me.p.hidden = mode === 'walk';
      me.body = body;
    },
  };
  await setHour(on.hour);
  return W;
}
