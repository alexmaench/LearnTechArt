/** Small, dependency-free maths kit. Names mirror HLSL so demo code reads like shader code. */
export type V2 = [number, number];

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const saturate = (x: number) => clamp(x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const inverseLerp = (a: number, b: number, v: number) => (b === a ? 0 : (v - a) / (b - a));
export const remap = (v: number, a: number, b: number, c: number, d: number) => lerp(c, d, inverseLerp(a, b, v));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = saturate(inverseLerp(a, b, x));
  return t * t * (3 - 2 * t);
};
export const smootherstep = (a: number, b: number, x: number) => {
  const t = saturate(inverseLerp(a, b, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const frac = (x: number) => x - Math.floor(x);
export const DEG = Math.PI / 180;

export const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
export const mul = (a: V2, s: number): V2 => [a[0] * s, a[1] * s];
export const dot = (a: V2, b: V2) => a[0] * b[0] + a[1] * b[1];
export const cross2 = (a: V2, b: V2) => a[0] * b[1] - a[1] * b[0];
export const len = (a: V2) => Math.hypot(a[0], a[1]);
/** Returns the zero vector for zero-length input instead of NaN. */
export const norm = (a: V2): V2 => {
  const l = len(a);
  return l < 1e-9 ? [0, 0] : [a[0] / l, a[1] / l];
};
export const reflect = (i: V2, n: V2): V2 => sub(i, mul(n, 2 * dot(i, n)));
export const mix2 = (a: V2, b: V2, t: number): V2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const rot = (a: V2, r: number): V2 => [
  a[0] * Math.cos(r) - a[1] * Math.sin(r),
  a[0] * Math.sin(r) + a[1] * Math.cos(r),
];

/** Integer hash (PCG-style) -> [0,1). Stable across platforms. */
export const hash = (x: number, y = 0, seed = 0) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
/** Perlin-style gradient noise, roughly in [-1, 1]. */
export const gnoise = (x: number, y: number, seed = 0) => {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy;
  const g = (i: number, j: number) => {
    const a = hash(ix + i, iy + j, seed) * Math.PI * 2;
    return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j);
  };
  const u = smootherstep(0, 1, fx),
    v = smootherstep(0, 1, fy);
  return 1.414 * lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), v);
};
export const fmt = (x: number, d = 2) => {
  if (!Number.isFinite(x)) return x > 0 ? '∞' : x < 0 ? '−∞' : 'undefined';
  const r = Math.abs(x) < 0.5 * 10 ** -d ? 0 : x;
  return r.toFixed(d).replace('-', '−');
};
