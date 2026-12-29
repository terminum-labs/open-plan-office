// Where you can walk, and the way from one place to another round the furniture. Page metres: x along the floor, z from the windows (-7) to the back wall (+7).
export const CELL = .2, X0 = -3, NZ = 70;
const L = 8, BAY = 4;
/* middle and half size, x and z, for each part of the office */
const M = [[2, -1.45, .82, 3.66], [2, 6.74, 1.8, .28], [3.72, 2.6, .14, .14]],
  MC = [-4.35, -2.9, -1.45, 0, 1.45].flatMap((z) => [[.94, z, .3, .3], [3.06, z, .3, .3]]);
/* the meeting room: glass on three sides, the way in between 4.42 and 5.52, its door standing open */
const A = [
  [4.23, -1.5, .2, .02],
  [6.74, -1.5, 1.22, .02],
  [4.05, -4.23, .02, 2.73],
  [7.95, -4.23, .02, 2.73],
  [4.43, -2.06, .01, .54],
  [7.28, -6.12, .45, .3],
  [5.95, -4.25, .62, 1.42],
  ...[.8, 0, -.8].flatMap((d) => [[4.97, -4.25 + d, .27, .27], [6.93, -4.25 + d, .27, .27]]),
  [5.95, -6.11, .22, .2],
  [5.95, -2.3, .15, .15],
  [1.2, -5.55, .5, .5],
  [1.1, -4, .5, .5],
  [3.35, -4.75, .45, 1],
  [2.2, -4.75, .32, .6],
  [.55, -6.35, .34, .34],
  [3.75, -6.35, .34, .34],
  [5.95, 6.7, 2.15, .36],
  [1.15, 6.7, .9, .3],
  [.55, 2.55, .36, .36],
  [.8, 4.2, .5, .5],
  [.32, 5.6, .32, .56],
  [.4, -.2, .34, .34],
  /* the high table by the kitchen and its stools */
  [5.2, 3.1, 1.42, .45],
  ...[[4.3, 2.5], [5.22, 2.44], [6.08, 2.53], [6.92, 3.05]].map(([x, z]) => [x, z, .19, .19]),
];
const B = [[3.8, 1.2, .24, 3.7], [2.9, -5.3, .5, .5], [3, -3.8, .5, .5], [1.8, -4.6, .3, .5], [3.45, -6.4, .36, .36], [3.2, 6.7, .55, .3], [
  .5,
  6.6,
  .36,
  .36,
]];
/* the pub lies in the same world, a long way off, so nobody in the office is ever in its way */
export const PX = -60;
const PUB = [
  [.2, 2.35, 3.35, .34],
  [.2, 3.98, 3.4, .26],
  [6.1, -.35, .34, 1.12],
  [5.85, -.35, .55, .75],
  [3, -1.45, .87, .46],
  ...[
    [2.56, -2.25],
    [3.44, -2.25],
    [2.56, -.65],
    [3.44, -.65],
    [4.24, -1.45],
    [1.74, -1.45],
    [-1.75, -2.76],
    [-1.75, -1.24],
    [-.95, -2],
    [-4.27, -.55],
    [-4.27, 1.15],
    [-2.4, 1.57],
    [-1.3, 1.57],
    [1.45, 1.57],
    [2.45, 1.57],
  ].map(([x, z]) => [x, z, .2, .2]),
  [-1.75, -2, .47, .4],
  [-5.9, .2, .4, 1.75],
  [-5.05, -.55, .35, .36],
  [-5.05, 1.15, .35, .36],
  [-5.9, -3.55, .3, .3],
  [5.9, -3.7, .3, .3],
  [-3.35, -3.72, .2, .2],
];
export class Floor {
  constructor(bays, pub) {
    if (pub) {
      this.x0 = PX - 6.6;
      this.nx = 66;
      this.lo = PX - 6.4;
      this.hi = PX + 6.4;
      this.z1 = 3.85;
      const g = this.g = new Uint8Array(this.nx * NZ);
      for (let j = 0; j < NZ; j++) {
        for (let i = 0; i < this.nx; i++) {
          const x = -6.6 + (i + .5) * CELL, z = -7 + (j + .5) * CELL;
          if (Math.abs(x) > 6.2 || Math.abs(z) > 3.98 || PUB.some(([a, b, h, k]) => Math.abs(x - a) < h + .2 && Math.abs(z - b) < k + .2)) {
            g[
              j * this.nx + i
            ] = 1;
          }
        }
      }
      this.D = new Float32Array(g.length);
      this.from = new Int32Array(g.length);
      return;
    }
    this.x0 = X0;
    this.lo = 0;
    this.z1 = 6.6;
    this.bays = bays;
    this.hi = this.len = L + bays * BAY + 4;
    this.nx = Math.ceil((this.len - X0) / CELL);
    const S = [
      ...A,
      ...Array.from({ length: bays }, (_, i) => [...M, ...MC].map(([x, z, a, b]) => [x + L + i * BAY, z, a, b])).flat(),
      ...B.map(([x, z, a, b]) => [x + L + bays * BAY, z, a, b]),
    ];
    const g = this.g = new Uint8Array(this.nx * NZ);
    for (let j = 0; j < NZ; j++) {
      for (let i = 0; i < this.nx; i++) {
        const x = X0 + (i + .5) * CELL, z = -7 + (j + .5) * CELL;
        if (
          S.some(([a, b, h, k]) => Math.abs(x - a) < h + .2 && Math.abs(z - b) < k + .2) || Math.abs(z) > 6.68 || x > this.len - .3 ||
          (x < .3 && Math.abs(z - 1) > .7)
        ) g[j * this.nx + i] = 1;
      }
    }
    this.D = new Float32Array(g.length);
    this.from = new Int32Array(g.length);
  }
  cell(x, z) {
    return Math.min(NZ - 1, Math.max(0, Math.floor((z + 7) / CELL))) * this.nx + Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.x0) / CELL)));
  }
  at(c) {
    return [this.x0 + (c % this.nx + .5) * CELL, -7 + (Math.floor(c / this.nx) + .5) * CELL];
  }
  open(x, z) {
    return !this.g[this.cell(x, z)];
  }
  near(c) {
    if (!this.g[c]) return c;
    const [x, z] = this.at(c);
    for (let r = 1; r < 40; r++) {
      let b = -1, m = 1e9;
      const i0 = c % this.nx, j0 = Math.floor(c / this.nx);
      for (let j = j0 - r; j <= j0 + r; j++) {
        for (let i = i0 - r; i <= i0 + r; i++) {
          if (i < 0 || j < 0 || i >= this.nx || j >= NZ) continue;
          const n = j * this.nx + i;
          if (this.g[n]) continue;
          const [u, v] = this.at(n), q = (u - x) ** 2 + (v - z) ** 2;
          if (q < m) {
            m = q;
            b = n;
          }
        }
      }
      if (b >= 0) return b;
    }
    return c;
  }
  clear(p, q) {
    const n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / .1);
    for (let i = 0; i <= n; i++) if (this.g[this.cell(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)]) return false;
    return true;
  }
  /* nothing you would have to talk through: the meeting room's glass. Chairs and desks are fine */
  sees(p, q) {
    if (this.x0 < PX) return true;
    const n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / .05);
    for (let i = 0; i <= n; i++) {
      const x = p[0] + (q[0] - p[0]) * i / n, z = p[1] + (q[1] - p[1]) * i / n;
      if (A.slice(0, 4).some(([a, b, h, k]) => Math.abs(x - a) < h + .06 && Math.abs(z - b) < k + .06)) return false;
    }
    return true;
  }
  way(ax, az, bx, bz, exact) {
    const { g, nx, D, from } = this, a = this.near(this.cell(ax, az)), b = this.near(this.cell(bx, bz)), [tx, tz] = this.at(b);
    D.fill(1e9);
    from.fill(-1);
    D[a] = 0;
    const H = [[0, a]],
      push = (e) => {
        let i = H.push(e) - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (H[p][0] <= e[0]) break;
          H[i] = H[p];
          i = p;
        }
        H[i] = e;
      },
      pop = () => {
        const t = H[0], e = H.pop();
        if (H.length) {
          let i = 0;
          for (;;) {
            let c = i * 2 + 1;
            if (c >= H.length) break;
            if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
            if (H[c][0] >= e[0]) break;
            H[i] = H[c];
            i = c;
          }
          H[i] = e;
        }
        return t;
      };
    const est = (c) => {
      const [x, z] = this.at(c);
      return Math.hypot(x - tx, z - tz);
    };
    while (H.length) {
      const [f, c] = pop();
      if (c === b) break;
      if (f > D[c] + est(c) + 1e-3) continue;
      const i = c % nx, j = (c / nx) | 0;
      for (let v = -1; v < 2; v++) {
        for (let u = -1; u < 2; u++) {
          const p = i + u, q = j + v, n = q * nx + p;
          if (p < 0 || q < 0 || p >= nx || q >= NZ || g[n] || (u && v && (g[j * nx + p] || g[q * nx + i]))) continue;
          const w = D[c] + (u && v ? 1.4142 : 1) * CELL;
          if (w < D[n] - 1e-5) {
            D[n] = w;
            from[n] = c;
            push([w + est(n), n]);
          }
        }
      }
    }
    const P = [];
    for (let c = b; c >= 0; c = from[c]) P.unshift(this.at(c));
    P[0] = this.open(ax, az) ? [ax, az] : P[0];
    const out = [];
    let i = 0;
    while (i < P.length - 1) {
      let j = P.length - 1;
      while (j > i + 1 && !this.clear(P[i], P[j])) j--;
      out.push(P[j]);
      i = j;
    }
    if (exact) out.push([bx, bz]);
    return out.length ? out : [[bx, bz]];
  }
}

/* One step along the way, the way people do it: stay behind whoever goes the same way, step round whoever comes towards you, never through the furniture.
   a: { p: { x, z }, path, ... }, all: [{ x, z, vx, vz, id }] for everybody on their feet. Gives how fast they went, or -1 once they are there. */
export function pace(a, all, floor, dt, v) {
  const p = a.p;
  let q = a.path[0], dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz);
  while (a.path.length > 1 && (d < Math.max(.06, v * dt * 1.2) || (d < .35 && floor.open(p.x, p.z) && floor.clear([p.x, p.z], a.path[1])))) {
    a.path.shift();
    q = a.path[0];
    dx = q[0] - p.x;
    dz = q[1] - p.z;
    d = Math.hypot(dx, dz);
  }
  if (a.path.length === 1 && d < Math.max(.06, v * dt * 1.2)) {
    a.path.shift();
    a.vx = a.vz = a.hx = a.hz = a.stuck = a.ghost = 0;
    return -1;
  }
  let left = d;
  for (let i = 1; i < a.path.length; i++) left += Math.hypot(a.path[i][0] - a.path[i - 1][0], a.path[i][1] - a.path[i - 1][1]);
  dx /= d;
  dz /= d;
  let side = 0, ox = 0, oz = 0, slow = 1;
  a.ghost = Math.max(0, (a.ghost || 0) - dt);
  if (left > .55 && !a.ghost) {
    for (const b of all) {
      if (b.id === a.id) continue;
      const rx = b.x - p.x, rz = b.z - p.z, e = Math.hypot(rx, rz);
      if (e > 3) continue;
      /* where the two will be closest if both carry on: keep clear of that in good time */
      const ux = (b.vx || 0) - dx * v, uz = (b.vz || 0) - dz * v, uu = ux * ux + uz * uz, tc = uu > .05 ? -(rx * ux + rz * uz) / uu : -1;
      if (tc > 0 && tc < 2 && e > .4) {
        const mx = rx + ux * tc, mz = rz + uz * tc, m = Math.hypot(mx, mz);
        if (m < .62) {
          const ml = mz * dx - mx * dz, k = (.62 - m) / .62 * (1 - tc / 2.4) * 1.5;
          side += (Math.abs(ml) < .05 ? -1 : -Math.sign(ml)) * k;
          /* paths that cross: one of the two lets the other go first */
          if (a.id > b.id && Math.abs((b.vx || 0) * dx + (b.vz || 0) * dz) < .75 * v && (b.vx || b.vz)) slow = Math.min(slow, .55);
        }
      }
      if (e > 1.7) continue;
      const f = rx * dx + rz * dz, l = rz * dx - rx * dz, same = (b.vx || 0) * dx + (b.vz || 0) * dz > .35 * v;
      if (e < .56) {
        const k = (.56 - e) * 7, s = e > .02 ? 1 / e : 0;
        ox -= s ? rx * s * k : (a.id < b.id ? dz : -dz) * k;
        oz -= s ? rz * s * k : (a.id < b.id ? -dx : dx) * k;
      }
      if (f > .05 && Math.abs(l) < .62) {
        if (same) slow = Math.min(slow, Math.max(.15, Math.min(1, (f - .5) / .7)));
        else side += (l > -.04 ? -1 : 1) * (.66 - Math.abs(l)) * 1.7 * Math.min(1, (1.8 - e) / .8);
      }
    }
  }
  side = Math.max(-1.3, Math.min(1.3, side));
  let wx = dx - dz * side + ox, wz = dz + dx * side + oz, w = Math.hypot(wx, wz) || 1;
  wx /= w;
  wz /= w;
  const k = left < .8 ? 1 : 1 - Math.exp(-dt * 9);
  a.hx = (a.hx || 0) + (wx - (a.hx || 0)) * k;
  a.hz = (a.hz || 0) + (wz - (a.hz || 0)) * k;
  w = Math.hypot(a.hx, a.hz);
  /* setting off and arriving take a moment */
  a.go = Math.min(1, (a.go ?? 1) + dt * 3);
  const sp = v * slow * Math.min(1, .45 + left * .9) * (.35 + .65 * a.go), s = sp * dt / (w || 1), was = floor.open(p.x, p.z);
  let nx = p.x + a.hx * s, nz = p.z + a.hz * s;
  if (was && !floor.open(nx, nz) && left > .55) {
    if (floor.open(nx, p.z) && Math.abs(a.hx) > .2) nz = p.z;
    else if (floor.open(p.x, nz) && Math.abs(a.hz) > .2) nx = p.x;
    else {
      nx = p.x + dx * sp * dt;
      nz = p.z + dz * sp * dt;
      if (!floor.open(nx, nz)) a.stuck = Math.max(a.stuck || 0, .7);
    }
  }
  a.vx = (nx - p.x) / dt;
  a.vz = (nz - p.z) / dt;
  p.x = nx;
  p.z = nz;
  /* no headway: look for the way again, and in the end just squeeze past */
  a.best = Math.min(a.best ?? 1e9, left + .3);
  if (left < a.best - .25) {
    a.best = left + .3;
    a.stuck = 0;
  } else a.stuck = (a.stuck || 0) + dt;
  if (a.stuck > .9) {
    const [x, z] = a.path[a.path.length - 1];
    a.path = floor.way(p.x, p.z, x, z, true);
    a.tried = (a.tried || 0) + 1;
    if (a.tried > 2) a.ghost = 1, a.tried = 0;
    a.stuck = 0;
    a.best = 1e9;
  }
  return Math.hypot(a.vx, a.vz);
}
