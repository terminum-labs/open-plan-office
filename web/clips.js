import { count, HOST } from './host.js';
// Films the office: the picture, the names, what is said, and the sound, as one video file to post. Nothing is uploaded; it stays in this page until you save it.
export function makeFilm({ canvas, tags, caption, title, sounds, done }) {
  let rec = null, ctx = null, out = null, t0 = 0, max = 60, parts = [], ends = [];
  const W = 1280, H = 720,
    type = ['video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => globalThis.MediaRecorder?.isTypeSupported(t)),
    font = (w, z) => `${w} ${z}px "Schibsted Grotesk", system-ui, sans-serif`,
    box = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    },
    wrap = (t, w) => {
      const L = [''];
      for (const x of t.split(/\s+/)) ctx.measureText(L.at(-1) + ' ' + x).width > w && L.at(-1) ? L.push(x) : L[L.length - 1] = (L.at(-1) + ' ' + x).trim();
      return L;
    };
  const F = {
    can: !!type && !!HTMLCanvasElement.prototype.captureStream,
    get on() {
      return !!rec;
    },
    get time() {
      return rec ? (performance.now() - t0) / 1000 : 0;
    },
    start(seconds = 60) {
      if (rec) return;
      out ??= Object.assign(document.createElement('canvas'), { width: W, height: H });
      ctx = out.getContext('2d', { alpha: false });
      max = seconds;
      const v = out.captureStream(30), mix = [];
      ends = [];
      /* every sound in the page ends up in one track */
      const L = sounds();
      if (L.length) {
        const C = L[0].C, to = C.createMediaStreamDestination();
        for (const s of L) {
          if (s.C === C) {
            s.out.connect(to);
            ends.push(() => s.out.disconnect(to));
          } else {
            const d = s.C.createMediaStreamDestination();
            s.out.connect(d);
            const q = C.createMediaStreamSource(d.stream);
            q.connect(to);
            ends.push(() => (s.out.disconnect(d), q.disconnect()));
          }
        }
        mix.push(...to.stream.getAudioTracks());
      }
      parts = [];
      rec = new MediaRecorder(new MediaStream([...v.getVideoTracks(), ...mix]), { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 16e4 });
      rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.onstop = () => {
        const s = (performance.now() - t0) / 1000, b = new Blob(parts, { type: type.split(';')[0] });
        rec = null;
        ends.forEach((f) => f());
        v.getTracks().forEach((t) => t.stop());
        done({ blob: b, url: URL.createObjectURL(b), seconds: s, name: `open-plan-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${/mp4/.test(type) ? 'mp4' : 'webm'}` });
      };
      t0 = performance.now();
      F.frame();
      rec.start(1000);
      count('film');
    },
    stop() {
      if (rec?.state === 'recording') rec.stop();
    },
    /** Called right after the room was drawn: only then is the picture still there to copy. */
    frame() {
      if (!rec) return;
      if (F.time > max) return F.stop();
      const cw = canvas.width, ch = canvas.height, k = Math.max(W / cw, H / ch), w = W / k, h = H / k, sx = (cw - w) / 2, sy = (ch - h) / 2, px = cw / innerWidth;
      ctx.drawImage(canvas, sx, sy, w, h, 0, 0, W, H);
      ctx.textBaseline = 'middle';
      const put = [];
      for (const t of tags()) {
        const x = (t.x * px - sx) * k, y = (t.y * px - sy) * k;
        if (x < 40 || x > W - 40 || y < 30 || y > H - 90) continue;
        ctx.font = font(600, 17);
        const a = ctx.measureText(t.name).width;
        ctx.font = font(500, 14);
        const b = ctx.measureText(t.kind).width, n = a + b + 34;
        /* whoever is nearest keeps the name */
        if (put.some((p) => Math.abs(p[0] - x) < (p[2] + n) / 2 + 4 && Math.abs(p[1] - y) < 32)) continue;
        put.push([x, y, n]);
        ctx.fillStyle = 'rgba(20,18,16,.78)';
        box(x - n / 2, y - 30, n, 28, 9);
        ctx.fillStyle = '#f7f2ea';
        ctx.font = font(600, 17);
        ctx.fillText(t.name, x - n / 2 + 12, y - 15);
        ctx.fillStyle = t.color;
        ctx.font = font(500, 14);
        ctx.fillText(t.kind, x - n / 2 + 20 + a, y - 14.5);
      }
      const q = title();
      if (q) {
        ctx.font = font(600, 28);
        const L = wrap(q, 760).slice(0, 3), n = Math.max(...L.map((l) => ctx.measureText(l).width)) + 52;
        ctx.fillStyle = 'rgba(20,18,16,.82)';
        box(W / 2 - n / 2, 60, n, L.length * 38 + 26, 16);
        ctx.fillStyle = '#f7f2ea';
        L.forEach((l, i) => ctx.fillText(l, W / 2 - n / 2 + 26, 93 + i * 38));
      }
      const c = caption();
      if (c) {
        ctx.font = font(500, 27);
        const L = wrap(c.t, 860).slice(0, 3), n = Math.max(...L.map((l) => ctx.measureText(l).width), 160) + 48, hh = L.length * 36 + 52, y = H - 34 - hh;
        ctx.fillStyle = 'rgba(20,18,16,.82)';
        box(W / 2 - n / 2, y, n, hh, 16);
        ctx.fillStyle = c.color;
        ctx.font = font(600, 18);
        ctx.fillText(c.name, W / 2 - n / 2 + 24, y + 25);
        ctx.fillStyle = '#f7f2ea';
        ctx.font = font(500, 27);
        L.forEach((l, i) => ctx.fillText(l, W / 2 - n / 2 + 24, y + 58 + i * 36));
      }
      ctx.font = font(700, 21);
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillText('Open Plan', 29, 35);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.fillText('Open Plan', 28, 34);
      if (HOST) {
        const n = ctx.measureText('Open Plan').width;
        ctx.font = font(500, 17);
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.fillText(location.host, 41 + n, 36);
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fillText(location.host, 40 + n, 35);
      }
    },
  };
  return F;
}
