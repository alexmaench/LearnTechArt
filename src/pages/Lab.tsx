import { Sandbox } from '../components/Sandbox';
import { DEMOS } from '../demos';
import { DemoView } from '../engine/DemoView';
import { href } from '../lib/router';
const ITEMS: [string, string, string][] = [
  ['combiner', 'Effect combiner', 'Stack everything'],
  ['sandbox', 'HLSL sandbox', 'Write your own'],
  ['vectors', 'Vector operations', 'Add, dot, cross'],
  ['particles', 'Particle forces', 'Smoke to sparks'],
  ['orbit', 'Circular motion', 'Rings and orbits'],
  ['waves', 'Wave builder', 'Sine and Gerstner'],
  ['noise', 'Procedural noise', 'Four noise types'],
  ['uv', 'UV distortion', 'Tile, warp, mirror'],
  ['vertex', 'Vertex displacement', 'Deform a mesh'],
  ['gradients', 'Gradient generator', 'Cosine palettes'],
  ['sdf', 'Distance fields', 'Blend shapes'],
  ['projectile', 'Projectiles', 'Arcs and drag'],
  ['raymarch3d', 'Raymarched core', '3D in a quad'],
];
export function Lab({ id }: { id: string }) {
  const cur = ITEMS.some((i) => i[0] === id) ? id : 'combiner',
    item = ITEMS.find((i) => i[0] === cur)!,
    demo = DEMOS.get(cur);
  return (
    <div className="page page-wide">
      <h1>VFX Lab</h1>
      <p className="mt-2 max-w-[65ch] text-lg text-mute">
        Build with the maths instead of reading about it. Every figure shows the formula and code behind what you see.
      </p>
      <nav className="lab-tabs" aria-label="Experiments">
        {ITEMS.map(([k, t, d]) => (
          <a key={k} href={href('lab', k)} aria-current={k === cur ? 'page' : undefined}>
            <b>{t}</b>
            <span>{d}</span>
          </a>
        ))}
      </nav>
      <section aria-label={item[1]}>
        {cur === 'sandbox' ? <Sandbox /> : <DemoView key={cur} demo={demo!} wide />}
      </section>
    </div>
  );
}
