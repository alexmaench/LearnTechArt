import { C } from '../engine/palette';
import type { Demo } from '../engine/types';
import { fmt, frac, saturate, smoothstep, type V2 } from '../lib/vmath';

const shapes: [string, (x: number) => number, string][] = [
  ['sin', Math.sin, '\\sin'],
  ['abs', Math.abs, '\\mathrm{abs}'],
  ['frac', frac, '\\mathrm{frac}'],
  ['smoothstep', (x) => smoothstep(0, 1, x), '\\mathrm{smoothstep}'],
];
export const foundations: Demo[] = [
  {
    kind: '2d',
    id: 'linear',
    title: 'Solve a linear fade',
    hint: 'A glow fades as brightness = start + rate × age. Change the threshold and watch where the equation is solved.',
    view: { x: [0, 4], y: [-1, 5], pad: 24 },
    params: [
      { k: 'm', label: 'Rate per second', min: -2, max: 2, step: 0.05, v: -1 },
      { k: 'b', label: 'Start brightness', min: 0, max: 4, step: 0.1, v: 3.5 },
      { k: 'T', label: 'Cut-off threshold', min: 0, max: 4, step: 0.1, v: 1 },
    ],
    draw({ g, p }) {
      g.axes({ xl: 'age (s)', yl: 'brightness' });
      const f = (x: number) => p.m * x + p.b;
      for (let x = 0; x <= 4; x += 0.04) if (f(x) > p.T) g.seg([x, p.T], [x, f(x)], C.a + '30', 4);
      g.seg([0, p.T], [4.5, p.T], C.b, 2, [6, 5]);
      g.text('threshold', [3.9, p.T], C.b, 'right', 13, -12);
      g.fn(f, C.a, 3, [], 0, 4.5);
      const x = (p.T - p.b) / p.m;
      if (p.m !== 0 && x >= 0 && x <= 4) {
        g.dot([x, p.T], C.ink, 6);
        g.seg([x, p.T], [x, 0], C.ink, 1, [3, 4]);
        g.text(`t = ${fmt(x)}`, [x, 0], C.ink, 'center', 14, 18);
      }
    },
    tex: (p) =>
      p.m === 0
        ? `t = \\frac{T-b}{m}\\quad\\text{undefined: } m = 0`
        : `t = \\frac{T - b}{m} = \\frac{${p.T} - ${p.b}}{${p.m}} = ${((p.T - p.b) / p.m).toFixed(2)}`,
    readouts: ({ p }) => [
      [
        'Visible while',
        p.m < 0
          ? `t < ${fmt((p.T - p.b) / p.m)}`
          : p.m > 0
            ? `t > ${fmt((p.T - p.b) / p.m)}`
            : p.b > p.T
              ? 'always'
              : 'never',
      ],
    ],
  },
  {
    kind: '2d',
    id: 'transforms',
    title: 'Function transformer',
    hint: 'Every animated shader value is a base function that has been scaled and shifted. Move one control at a time.',
    view: { x: [-4, 4], y: [-3, 3] },
    params: [
      { k: 'f', label: 'Base function', options: shapes.map((s) => s[0]), v: 0 },
      { k: 'A', label: 'A, output scale', min: -2, max: 2, step: 0.1, v: 1.5 },
      { k: 'B', label: 'B, input scale', min: 0.2, max: 5, step: 0.1, v: 2 },
      { k: 'C', label: 'C, input shift', min: -2, max: 2, step: 0.1, v: 0.5 },
      { k: 'D', label: 'D, output shift', min: -2, max: 2, step: 0.1, v: 0 },
    ],
    draw({ g, p }) {
      g.axes({ xl: 'x', yl: 'y' });
      const f = shapes[p.f][1];
      g.fn(f, C.mute, 1.5, [5, 5]);
      g.fn((x) => p.A * f(p.B * (x - p.C)) + p.D, C.r, 3);
      g.seg([p.C, g.y0], [p.C, g.y1], C.b, 1, [3, 5]);
      g.text('shift C', [p.C, 2.7], C.b, 'left', 13);
    },
    tex: (p) => `y = ${p.A}\\,${shapes[p.f][2]}\\big(${p.B}\\,(x - ${p.C})\\big) + ${p.D}`,
    hlsl: (p) =>
      `float y = ${fmt(p.A).replace('−', '-')} * ${shapes[p.f][0]}(${p.f === 3 ? '0.0, 1.0, ' : ''}${p.B.toFixed(2)} * (x - ${p.C.toFixed(2)})) + ${p.D.toFixed(2)};`,
  },
  {
    kind: '2d',
    id: 'coords',
    title: 'One point, four coordinate systems',
    hint: 'Drag the point. The circle has radius 0.25 in UV units; turn aspect correction on to make it round.',
    view: { x: [0, 1], y: [0, 1] },
    params: [
      { k: 'fix', label: 'Aspect correction', toggle: true, v: 0 },
      { k: 'n', label: 'Grid cells', min: 2, max: 16, step: 1, v: 8 },
    ],
    handles: [{ k: 'P', at: [0.7, 0.65], label: 'sample point', color: C.a }],
    draw({ g, p, h }) {
      for (let i = 1; i < p.n; i++) {
        g.seg([i / p.n, 0], [i / p.n, 1], C.grid, 1);
        g.seg([0, i / p.n], [1, i / p.n], C.grid, 1);
      }
      const ci = Math.min(p.n - 1, Math.floor(h.P[0] * p.n)),
        cj = Math.min(p.n - 1, Math.floor(h.P[1] * p.n));
      g.rect(ci / p.n, cj / p.n, 1 / p.n, 1 / p.n, C.b + '33', C.b);
      const asp = p.fix ? g.w / g.h : 1,
        pts: V2[] = [];
      for (let a = 0; a <= 64; a++) {
        const q = (a / 64) * Math.PI * 2;
        pts.push([0.5 + (0.25 * Math.cos(q)) / asp, 0.5 + 0.25 * Math.sin(q)]);
      }
      g.path(pts, C.r, 2.5);
      g.dot([0.5, 0.5], C.r, 4);
      g.arrow([0.5, 0.5], h.P, C.a);
      g.text('(0, 0)', [0, 0], C.mute, 'left', 13, -12);
      g.text('(1, 1)', [1, 1], C.mute, 'right', 13, 12);
    },
    readouts: ({ p, h: { P } }) => [
      ['UV, 0 to 1', `(${fmt(P[0])}, ${fmt(P[1])})`],
      ['Centred, −1 to 1', `(${fmt(P[0] * 2 - 1)}, ${fmt(P[1] * 2 - 1)})`],
      ['Pixel at 1920×1080', `(${Math.round(P[0] * 1920)}, ${Math.round(P[1] * 1080)})`],
      ['Grid cell', `(${Math.min(p.n - 1, Math.floor(P[0] * p.n))}, ${Math.min(p.n - 1, Math.floor(P[1] * p.n))})`],
    ],
    graph: ['UV > Multiply(2) > Subtract(1) > Multiply(aspect, 1) > Length > out: round distance'],
    hlsl: () =>
      `float2 p = uv * 2.0 - 1.0;                       // 0..1 -> -1..1\np.x *= _ScreenParams.x / _ScreenParams.y;        // keep circles round\nfloat2 cell = floor(uv * _Cells);                // which tile\nfloat2 local = frac(uv * _Cells);                // where inside it`,
  },
  {
    kind: '2d',
    id: 'falloff',
    title: 'Falloff curves',
    hint: 'Four ways a light, glow or shockwave can die off with distance. The strip underneath shows how each one looks.',
    view: { x: [0, 1], y: [-0.42, 1], pad: 18 },
    params: [
      { k: 'n', label: 'Power n', min: 0.2, max: 8, step: 0.1, v: 3 },
      { k: 'k', label: 'Decay k', min: 0.5, max: 12, step: 0.1, v: 4 },
    ],
    draw({ g, p }) {
      const fs: [string, (x: number) => number, string][] = [
        ['linear', (x) => 1 - x, C.mute],
        ['power', (x) => (1 - x) ** p.n, C.a],
        ['exponential', (x) => Math.exp(-p.k * x), C.b],
        ['inverse square', (x) => 1 / (1 + p.k * p.k * x * x), C.r],
      ];
      g.axes({ xl: 'distance', yl: 'intensity' });
      fs.forEach(([n, f, c], i) => {
        g.fn(f, c, 2.5, [], 0, 1);
        for (let x = 0; x < 1; x += 1 / 128) {
          const v = Math.round(255 * saturate(f(x)) ** (1 / 2.2));
          g.rect(x, -0.13 - i * 0.09, 1 / 60, 0.075, `rgb(${v},${v},${v})`);
        }
        g.text(n, [0.99, -0.095 - i * 0.09], c, 'right', 13);
      });
    },
    readouts: ({ p }) => [
      ['Half brightness, power', `d = ${fmt(1 - 0.5 ** (1 / p.n))}`],
      ['Half brightness, exponential', `d = ln 2 / k = ${fmt(Math.LN2 / p.k)}`],
    ],
    tex: 'f_{\\text{pow}} = (1-d)^{n} \\qquad f_{\\exp} = e^{-k d} \\qquad f_{\\text{inv}} = \\frac{1}{1+(k d)^2}',
    graph: [
      'Distance > One Minus > Saturate > Power(n) > out: power',
      'Distance > Multiply(-k) > Exponential(Base E) > out: exponential',
    ],
    hlsl: () =>
      `float power   = pow(saturate(1.0 - d), _N);\nfloat decay   = exp(-_K * d);\nfloat inverse = 1.0 / (1.0 + _K * _K * d * d);`,
  },
];
