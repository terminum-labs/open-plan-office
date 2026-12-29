// The room's geometry, laid out so that it packs small: each column as steps from the row before, low bytes and high bytes apart. web/world.js puts it back together.
import { gunzipSync } from 'node:zlib';
export function shape(text) {
  const j = JSON.parse(text), b = gunzipSync(Buffer.from(j.b, 'base64')), parts = [];
  for (const [, t, s, o] of j.h.a) {
    const z = +t[2],
      n = s.reduce((x, y) => x * y, 1),
      cols = s.length > 1 ? s.at(-1) : 1,
      rows = n / cols,
      get = z === 1 ? (i) => b[o + i] : z === 2 ? (i) => b.readUInt16LE(o + i * 2) : (i) => b.readUInt32LE(o + i * 4),
      out = Buffer.alloc(n * z);
    for (let c = 0; c < cols; c++) {
      for (let r = 0, was = 0; r < rows; r++) {
        const v = get(r * cols + c), d = (v - was) >>> 0;
        was = v;
        for (let k = 0; k < z; k++) out[(c * z + k) * rows + r] = d >>> (8 * k) & 255;
      }
    }
    parts.push(out);
  }
  const head = Buffer.from(JSON.stringify(j.h)), size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return Buffer.concat([size, head, ...parts]);
}
