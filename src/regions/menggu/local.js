// region-menggu: live-binding shim replacing menggu-steppe's world.js for the ported modules.
// setCtx(ctx) must run first in create / createFar / createTroupe; heightAt then takes REGION-LOCAL x,z.
import * as THREE from 'three';

export let heightAt = () => 0;
export let U = null;
export let LOW = (() => {
  try { return matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560 || new URLSearchParams(location.search).get('q') === 'low'; }
  catch (e) { return false; }
})();
export let CTX = null;
export function setCtx(ctx) { CTX = ctx; heightAt = ctx.hl; U = ctx.U; LOW = !!ctx.MOBILE; }

export const OVOO_POS = new THREE.Vector2(-10, -64);   // = contracts menggu hill feature
export const LAKE = { x: -66, z: -36, r: 11 };          // core carves + draws the water

function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123; return s - Math.floor(s); }
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}
export function fbm(x, y, o = 4) {
  let v = 0, a = 0.5;
  for (let i = 0; i < o; i++) { v += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
  return v;
}
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
