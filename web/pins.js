/* what is pinned to the cork boards: ink only, the sheets themselves are part of the room. Corners as you see them: top left, top right, bottom right, bottom left (x and height in one section, in metres). */
const SHEETS = [[3.033, 2.148, 2.823, 2.132, 2.835, 1.983, 3.044, 1.999], [1.493, 1.994, 1.283, 1.993, 1.283, 1.843, 1.493, 1.844], [1.858, 1.866, 1.758, 1.87, 1.752, 1.72, 1.852, 1.716], [2.756, 2.069, 2.546, 2.057, 2.554, 1.908, 2.764, 1.919], [1.275, 1.598, 1.199, 1.598, 1.199, 1.522, 1.275, 1.522], [1.971, 2.304, 1.872, 2.311, 1.86, 2.162, 1.96, 2.154], [1.586, 1.636, 1.377, 1.624, 1.385, 1.474, 1.595, 1.486], [2.233, 2.261, 2.157, 2.259, 2.16, 2.183, 2.236, 2.185], [2.806, 2.099, 2.656, 2.102, 2.653, 1.892, 2.803, 1.889], [1.673, 2.284, 1.523, 2.287, 1.518, 2.077, 1.668, 2.074], [2.779, 2.002, 2.57, 2.017, 2.559, 1.868, 2.768, 1.853], [1.352, 2.113, 1.252, 2.116, 1.248, 1.966, 1.348, 1.963], [1.264, 2.147, 1.114, 2.145, 1.117, 1.935, 1.267, 1.937], [2.925, 2.171, 2.716, 2.184, 2.706, 2.035, 2.916, 2.022], [2.174, 2.405, 1.965, 2.421, 1.953, 2.272, 2.162, 2.255], [1.526, 1.691, 1.45, 1.693, 1.448, 1.617, 1.524, 1.615]];
export const PIN = { w: 2.3, h: 1.15, x: 2, y: 1.95 };
const HAND = '"Marker Felt","Bradley Hand","Segoe Print","Comic Sans MS",cursive', TYPE = '"Schibsted Grotesk", Helvetica, Arial, sans-serif', INK = '#2a2b30';
const NOTES = ['Ask first!', 'Demo Fri', 'Order milk', 'Ship it', 'Call back', 'Water me', 'Test on phone', 'Lunch 1pm', 'Good idea', 'Try again', 'Book room', 'Say hello'],
  PAGES = ['Kitchen rota', 'How we work', 'Release checklist', 'Fire exits', 'This quarter', 'Quiet hours', 'New starters', 'Desk map', 'Reading list', 'Team lunch'],
  WIDE = ['Visitors', 'Replies per day', 'Time to fix', 'Plan', 'Week ahead', 'Sketch'];
export function pinned(g, W, H, seed) {
  let s = seed * 7919 + 13;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, used = new Map(), of = (L) => {
    const n = used.get(L) ?? seed * 3;
    used.set(L, n + 1);
    return L[n % L.length];
  };
  const px = (x) => (PIN.x + PIN.w / 2 - x) / PIN.w * W, py = (y) => (PIN.y + PIN.h / 2 - y) / PIN.h * H;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  SHEETS.forEach((q, i) => {
    const P = [0, 2, 4, 6].map((k) => [px(q[k]), py(q[k + 1])]), w = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), h = Math.hypot(P[3][0] - P[0][0], P[3][1] - P[0][1]);
    g.save();
    g.transform((P[1][0] - P[0][0]) / w, (P[1][1] - P[0][1]) / w, (P[3][0] - P[0][0]) / h, (P[3][1] - P[0][1]) / h, P[0][0], P[0][1]);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    const m = Math.min(w, h) * .12, top = m + 10, small = Math.max(w, h) < W * .045;
    const rule = (x, y, l, k = 2, c = '#8b8c92') => {
      g.fillStyle = c;
      g.fillRect(x, y, l, k);
    };
    if (small) {
      const t = of(NOTES).split(' '), z = w * .27;
      g.fillStyle = INK;
      g.font = `${z}px ${HAND}`;
      g.textAlign = 'center';
      t.forEach((x, n) => g.fillText(x, w / 2, h / 2 + z * .3 + (n - (t.length - 1) / 2) * z * 1.05, w * .9));
    } else if (w > h) {
      const t = of(WIDE);
      g.fillStyle = INK;
      g.font = `600 ${h * .12}px ${TYPE}`;
      g.fillText(t, m, m + h * .12);
      const x0 = m, y0 = h - m, ww = w - 2 * m, hh = h * .5;
      if (t === 'Plan' || t === 'Sketch') {
        g.strokeStyle = '#33353c';
        g.lineWidth = 2.5;
        g.strokeRect(x0, y0 - hh, ww, hh);
        for (let k = 0; k < 4; k++) {
          const a = x0 + ww * (.2 + k * .2);
          g.strokeRect(a, y0 - hh * (.35 + rnd() * .5), ww * .13, hh * .22);
        }
        g.beginPath();
        g.moveTo(x0 + ww * .62, y0 - hh);
        g.lineTo(x0 + ww * .62, y0 - hh * .4);
        g.stroke();
      } else if (t === 'Week ahead') {
        for (let k = 0; k <= 5; k++) rule(x0 + ww * k / 5, y0 - hh, 1.5, hh);
        for (let k = 0; k <= 4; k++) rule(x0, y0 - hh * k / 4, ww, 1.5);
        for (let k = 0; k < 6; k++) rule(x0 + ww * (rnd() * 5 | 0) / 5 + 3, y0 - hh * (1 + (rnd() * 3 | 0)) / 4 + 4, ww / 5 - 6, hh / 4 - 8, ['#e7b7a4', '#b5cbe0', '#bcd7c0'][k % 3]);
      } else if (t === 'Time to fix') {
        rule(x0, y0, ww, 2);
        g.strokeStyle = '#c4553c';
        g.lineWidth = 4;
        g.beginPath();
        for (let k = 0; k < 9; k++) g[k ? 'lineTo' : 'moveTo'](x0 + ww * k / 8, y0 - hh * (.85 - k * .075 + rnd() * .16));
        g.stroke();
      } else {
        rule(x0, y0, ww, 2);
        for (let k = 0; k < 8; k++) {
          const v = hh * (.3 + k * .06 + rnd() * .24);
          rule(x0 + ww * k / 8 + 3, y0 - v, ww / 8 - 6, v, k === 7 ? '#c4553c' : '#6f8fb3');
        }
      }
    } else {
      const t = of(PAGES), z = w * .125;
      g.fillStyle = INK;
      g.font = `700 ${z}px ${TYPE}`;
      g.fillText(t, m, top + z, w - 2 * m);
      let y = top + z * 1.9;
      const tick = /list|rota|starters/.test(t);
      for (let k = 0; y < h - m; k++) {
        if (tick) {
          g.strokeStyle = '#55575f';
          g.lineWidth = 1.5;
          g.strokeRect(m, y - 2, z * .5, z * .5);
          rule(m + z * .85, y + z * .1, (w - 2 * m - z) * (.5 + rnd() * .45), 2.5);
          y += z * .95;
        } else {
          rule(m, y, (w - 2 * m) * (k % 5 === 4 ? .5 : .84 + rnd() * .16), 2.5);
          y += k % 5 === 4 ? z * 1.05 : z * .55;
        }
      }
    }
    g.restore();
    if (small) return;
    /* the pin, and its small shadow */
    const cx = (P[0][0] + P[1][0]) / 2, cy = (P[0][1] + P[1][1]) / 2 + 9;
    g.fillStyle = 'rgba(40,30,25,.35)';
    g.beginPath();
    g.arc(cx + 3, cy + 4, 6, 0, 7);
    g.fill();
    g.fillStyle = ['#c0392b', '#2d5f9a', '#2f7d4f', '#d39a22'][(i + seed) % 4];
    g.beginPath();
    g.arc(cx, cy, 6, 0, 7);
    g.fill();
  });
}
