// The other half of site/shape.mjs: geometry as the public page gets it, back into ordinary arrays.
export function unshape(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), b = new Uint8Array(buf, 4 + n), A = {},
    T = { '<i2': Int16Array, '|i1': Int8Array, '|u1': Uint8Array, '<u2': Uint16Array, '<u4': Uint32Array };
  let at = 0;
  for (const [name, t, s] of h.a) {
    const z = +t[2], len = s.reduce((x, y) => x * y, 1), cols = s.length > 1 ? s.at(-1) : 1, rows = len / cols, out = A[name] = new T[t](len);
    for (let c = 0; c < cols; c++) {
      const p = at + c * z * rows;
      let v = 0;
      if (z === 1) { for (let r = 0; r < rows; r++) out[r * cols + c] = v = v + b[p + r] & 255; }
      else if (z === 2) { for (let r = 0; r < rows; r++) out[r * cols + c] = v = v + (b[p + r] | b[p + rows + r] << 8) & 65535; }
      else { for (let r = 0; r < rows; r++) out[r * cols + c] = v = v + (b[p + r] | b[p + rows + r] << 8 | b[p + 2 * rows + r] << 16 | b[p + 3 * rows + r] << 24) >>> 0; }
    }
    at += len * z;
  }
  return { h, A };
}
