// The public page opens before everything has arrived. Until its picture is there, a surface is smooth, in the average of what is coming.
import * as THREE from 'three';
import { HOST } from './host.js';
let open;
export const opened = new Promise((ok) => open = ok), late = !!HOST;
export const doorsOpen = () => open();
let flat = null;
/** A picture that can wait: usable at once, sharp once `get` has brought it. */
export async function later(name, get, ready) {
  flat ??= fetch('./data/flat.json').then((r) => r.json());
  const t = new THREE.Texture(new ImageData(new Uint8ClampedArray([...((await flat)[name] || [128, 128, 200]), 255]), 1, 1));
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  opened.then(get).then((real) => {
    t.dispose();
    Object.assign(t, { image: real.image, flipY: real.flipY, premultiplyAlpha: real.premultiplyAlpha, anisotropy: real.anisotropy, wrapS: real.wrapS, wrapT: real.wrapT, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    t.needsUpdate = true;
  }).catch(() => {});
  ready?.();
  return t;
}
