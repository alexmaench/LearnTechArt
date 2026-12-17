import { C } from '../engine/palette';
import type { Demo } from '../engine/types';
import { fmt, inverseLerp, lerp, saturate, smootherstep, smoothstep, type V2 } from '../lib/vmath';

const bounce = (x: number) => {
  const n = 7.5625,
    d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};
export const EASES: [string, (t: number) => number, string][] = [
  ['Quad in', (t) => t * t, 't * t'],
  ['Quad out', (t) => 1 - (1 - t) ** 2, '1.0 - (1.0 - t) * (1.0 - t)'],
  [
    'Cubic in-out',
    (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
    't < 0.5 ? 4.0*t*t*t : 1.0 - pow(2.0 - 2.0*t, 3.0) * 0.5',
  ],
  ['Expo out', (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)), 't >= 1.0 ? 1.0 : 1.0 - exp2(-10.0 * t)'],
  [
    'Back out',
    (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
    '1.0 + 2.70158*pow(t - 1.0, 3.0) + 1.70158*pow(t - 1.0, 2.0)',
  ],
  [
    'Elastic out',
    (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin(((t * 10 - 0.75) * 2 * Math.PI) / 3) + 1),
    'exp2(-10.0*t) * sin((t*10.0 - 0.75) * 2.0943951) + 1.0',
  ],
  ['Bounce out', bounce, 'bounceOut(t)  // piecewise parabolas'],
];
export const hermite = (a: V2, ma: V2, b: V2, mb: V2, t: number): V2 => {
  const t2 = t * t,
    t3 = t2 * t;
  return [0, 1].map(
    (i) => (2 * t3 - 3 * t2 + 1) * a[i] + (t3 - 2 * t2 + t) * ma[i] + (-2 * t3 + 3 * t2) * b[i] + (t3 - t2) * mb[i],
  ) as V2;
};
const bez = (P: V2[], t: number): V2[][] => {
  const out = [P];
  while (out[out.length - 1].length > 1) {
    const l = out[out.length - 1];
    out.push(l.slice(1).map((q, i) => [lerp(l[i][0], q[0], t), lerp(l[i][1], q[1], t)]));
  }
  return out;
};
const sv = (a: V2, b: V2, k: number): V2 => [(b[0] - a[0]) * k, (b[1] - a[1]) * k];
const splineAt = (m: number, P: V2[], t: number): V2 => {
  if (m === 0) return bez(P, t)[3][0];
  if (m === 1) return hermite(P[0], sv(P[0], P[1], 3), P[3], sv(P[2], P[3], 3), t);
  // Catmull-Rom through all four, with mirrored phantom end points
  const E: V2[] = [
      [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]],
      ...P,
      [2 * P[3][0] - P[2][0], 2 * P[3][1] - P[2][1]],
    ],
    s = Math.min(2, Math.floor(t * 3));
  return hermite(E[s + 1], sv(E[s], E[s + 2], 0.5), E[s + 2], sv(E[s + 1], E[s + 3], 0.5), t * 3 - s);
};

export const interpolation: Demo[] = [
  {
    kind: '2d',
    id: 'lerp',
    title: 'Lerp, inverse lerp, remap',
    hint: 'Move T past 0 and 1 with clamping off. Then change the output range and watch the same T drive something else.',
    view: { x: [-6, 16], y: [-1.5, 3.2] },
    params: [
      { k: 'a', label: 'A', min: -5, max: 10, step: 0.5, v: 2 },
      { k: 'b', label: 'B', min: -5, max: 15, step: 0.5, v: 10 },
      { k: 't', label: 'T', min: -0.5, max: 1.5, step: 0.01, v: 0.25 },
      { k: 'c', label: 'Output from', min: -5, max: 15, step: 0.5, v: 0 },
      { k: 'd', label: 'Output to', min: -5, max: 15, step: 0.5, v: 5 },
      { k: 'cl', label: 'Clamp T', toggle: true, v: 0 },
    ],
    draw({ g, p }) {
      const t = p.cl ? saturate(p.t) : p.t,
        v = lerp(p.a, p.b, t),
        o = lerp(p.c, p.d, t);
      const rail = (y: number, a: number, b: number, x: number, c: string, la: string, lb: string, name: string) => {
        g.seg([g.x0, y], [g.x1, y], C.grid, 2);
        g.seg([a, y], [b, y], c, 6);
        g.seg([a, y], [x, y], C.r, 6);
        g.dot([a, y], c, 7);
        g.dot([b, y], c, 7);
        g.dot([x, y], C.ink, 9);
        g.text(la, [a, y], c, 'center', 13, 22);
        g.text(lb, [b, y], c, 'center', 13, 22);
        g.text(name, [x, y], C.ink, 'center', 14, -22);
      };
      rail(2.1, p.a, p.b, v, C.a, `A = ${p.a}`, `B = ${p.b}`, `v = ${fmt(v)}`);
      rail(-0.2, p.c, p.d, o, C.b, `C = ${p.c}`, `D = ${p.d}`, `out = ${fmt(o)}`);
      g.seg([v, 2.1], [o, -0.2], C.r + '88', 1.5, [5, 5]);
    },
    tex: '\\mathrm{lerp}=A+(B-A)\\,t \\qquad t=\\frac{v-A}{B-A} \\qquad \\mathrm{remap}=C+(D-C)\\frac{v-A}{B-A}',
    readouts: ({ p }) => {
      const t = p.cl ? saturate(p.t) : p.t,
        v = lerp(p.a, p.b, t);
      return [
        ['lerp(A, B, T)', fmt(v)],
        ['inverseLerp(A, B, v)', p.a === p.b ? 'undefined (A = B)' : fmt(inverseLerp(p.a, p.b, v))],
        ['remap to C..D', fmt(lerp(p.c, p.d, t))],
      ];
    },
    graph: ['T > Saturate > Lerp(A, B) > out: value', 'value > Inverse Lerp(A, B) > Lerp(C, D) > out: remapped'],
    hlsl: () =>
      `float invLerp(float a, float b, float v) { return (v - a) / (b - a); }\nfloat remap(float v, float a, float b, float c, float d)\n{\n    return lerp(c, d, saturate(invLerp(a, b, v)));\n}`,
  },
  {
    kind: '2d',
    id: 'smoothstep',
    title: 'Linear, smoothstep, smootherstep',
    animated: true,
    hint: 'Same start, same end, different speed on the way. Turn on slopes to see why linear looks mechanical.',
    view: { x: [-0.3, 1.3], y: [-0.45, 1.1], pad: 10 },
    params: [
      { k: 'e0', label: 'Edge 0', min: -0.2, max: 1, step: 0.01, v: 0 },
      { k: 'e1', label: 'Edge 1', min: 0, max: 1.2, step: 0.01, v: 1 },
      { k: 'sl', label: 'Show slopes', toggle: true, v: 0 },
    ],
    draw({ g, p, t }) {
      const fs: [string, (x: number) => number, string][] = [
        ['linear', (x) => saturate(inverseLerp(p.e0, p.e1, x)), C.mute],
        ['smoothstep', (x) => smoothstep(p.e0, p.e1, x), C.a],
        ['smootherstep', (x) => smootherstep(p.e0, p.e1, x), C.b],
      ];
      g.axes({ xl: 'x' });
      const c = Math.min(1, (t * 0.5) % 1.4),
        x = -0.2 + 1.4 * c;
      fs.forEach(([n, f, col], i) => {
        g.fn(f, col, 2.5);
        if (p.sl) g.fn((q) => ((f(q + 1e-3) - f(q - 1e-3)) / 2e-3) * 0.4, col, 1.5, [4, 4]);
        const y = -0.14 - i * 0.1;
        g.seg([0.12, y], [1.1, y], C.grid, 2);
        g.dot([0.12 + 0.98 * f(x), y], col, 7);
        g.text(n, [0.08, y], col, 'right', 13);
        g.dot([x, f(x)], col, 5);
      });
    },
    tex: 's(t)=3t^2-2t^3 \\qquad S(t)=6t^5-15t^4+10t^3 \\qquad t=\\mathrm{saturate}\\!\\left(\\frac{x-e_0}{e_1-e_0}\\right)',
    readouts: ({ p }) => {
      const w = p.e1 - p.e0;
      return w === 0
        ? [['Edges', 'equal: undefined, use step()']]
        : [
            ['Peak slope, smoothstep', fmt(1.5 / w)],
            ['Peak slope, smootherstep', fmt(1.875 / w)],
            ['Direction', w > 0 ? 'fades in' : 'fades out'],
          ];
    },
    graph: ['Value > Smoothstep(edge0, edge1) > out: soft mask'],
    hlsl: () =>
      `float t = saturate((x - _Edge0) / (_Edge1 - _Edge0));\nfloat smooth_   = t * t * (3.0 - 2.0 * t);              // = smoothstep(_Edge0, _Edge1, x)\nfloat smoother  = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);`,
  },
  {
    kind: '2d',
    id: 'easing',
    title: 'Easing and oscillation',
    animated: true,
    hint: 'The disc below is an impact flash driven by the selected ease. Switch to sine or damped sine for looping motion.',
    view: { x: [0, 1], y: [-0.75, 1.35], pad: 22 },
    params: [
      { k: 'e', label: 'Ease', options: [...EASES.map((e) => e[0]), 'Sine loop', 'Damped sine'], v: 4 },
      { k: 'd', label: 'Duration', min: 0.2, max: 4, step: 0.1, v: 1, unit: ' s' },
      { k: 'f', label: 'Frequency (sine)', min: 0.5, max: 8, step: 0.5, v: 3, unit: ' Hz', when: (p) => p.e >= 7 },
    ],
    draw({ g, p, t }) {
      const f =
        p.e < 7
          ? EASES[p.e][1]
          : p.e === 7
            ? (x: number) => 0.5 + 0.5 * Math.sin(2 * Math.PI * p.f * x * p.d)
            : (x: number) => 1 - Math.exp(-4 * x) * Math.cos(2 * Math.PI * p.f * x * p.d);
      const x = p.e === 7 ? (t / p.d) % 1 : Math.min(1, (t % (p.d + 0.5)) / p.d);
      g.axes({ xl: 't / duration' });
      g.fn(f, C.r, 3, [], 0, 1);
      g.seg([x, 0], [x, f(x)], C.a, 1.5, [4, 4]);
      g.dot([x, f(x)], C.a, 7);
      const y = -0.45,
        v = f(x);
      g.seg([0, y], [1, y], C.grid, 2);
      g.dot([v * 0.6, y], C.a, 8);
      const cx = 0.86,
        R = Math.max(0, v) * 40;
      g.dot([cx, y], C.b + '30', R + 8);
      g.dot([cx, y], C.b, R * 0.6);
      g.text('scale', [cx, y], C.mute, 'center', 13, 58);
    },
    tex: (p) =>
      p.e < 7
        ? `t=\\mathrm{saturate}\\!\\left(\\frac{\\text{age}}{${p.d}}\\right)\\qquad v = \\mathrm{lerp}\\big(A, B, \\mathrm{ease}(t)\\big)`
        : p.e === 7
          ? 'v = \\tfrac12 + \\tfrac12\\sin(2\\pi f t)'
          : 'v = 1 - e^{-kt}\\cos(2\\pi f t)',
    graph: ['Time > Divide(duration) > Saturate > Sample Gradient / Custom ease > Lerp(A, B) > out: value'],
    hlsl: (p) =>
      `float t = saturate(age / _Duration);\nfloat eased = ${p.e < 7 ? EASES[p.e][2] : p.e === 7 ? '0.5 + 0.5 * sin(TWO_PI * _Freq * age)' : '1.0 - exp(-4.0 * t) * cos(TWO_PI * _Freq * age)'};\nfloat value = lerp(_From, _To, eased);`,
  },
  {
    kind: '2d',
    id: 'splines',
    title: 'Bézier, Hermite and Catmull-Rom',
    animated: true,
    hint: 'Drag the four points. Bézier is pulled towards the middle points; Catmull-Rom passes through every one.',
    view: { x: [-4, 4], y: [-2.5, 2.5], equal: true },
    handles: (
      [
        [-3.2, -1.2],
        [-1.6, 1.8],
        [1.2, 1.9],
        [3.2, -1],
      ] as V2[]
    ).map((at, i) => ({ k: 'P' + i, at, label: `point P${i}`, color: i % 3 ? C.b : C.a })),
    params: [
      { k: 'm', label: 'Curve', options: ['Bézier', 'Hermite', 'Catmull-Rom'], v: 0 },
      { k: 's', label: 'Show construction', toggle: true, v: 1, when: (p) => p.m < 2 },
      { k: 'n', label: 'Ribbon segments', min: 2, max: 60, step: 1, v: 40 },
    ],
    draw({ g, p, h, t }) {
      const P = [h.P0, h.P1, h.P2, h.P3],
        u = (t * 0.25) % 1;
      g.axes({ labels: false });
      if (p.s && p.m === 0) {
        const b = bez(P, u);
        g.path(P, C.axis, 1.5);
        g.path(b[1], C.b + 'aa', 1.5);
        g.path(b[2], C.a + 'aa', 1.5);
        b[1].concat(b[2]).forEach((q) => g.dot(q, C.mute, 3));
      }
      if (p.s && p.m === 1) {
        g.arrow(P[0], P[1], C.b, 'm₀', 2);
        g.arrow(P[2], P[3], C.b, '', 2);
        g.text('m₁', P[2], C.b, 'center', 14, -16);
      }
      const pts = Array.from({ length: p.n + 1 }, (_, i) => splineAt(p.m, P, i / p.n));
      g.path(pts, C.r, 3.5);
      if (p.n < 30) pts.forEach((q) => g.dot(q, C.r, 3));
      const q = splineAt(p.m, P, u),
        q2 = splineAt(p.m, P, Math.min(1, u + 0.01));
      g.arrow(q, [q[0] + (q2[0] - q[0]) * 12, q[1] + (q2[1] - q[1]) * 12], C.a, '', 2.5);
      g.dot(q, C.ink, 7);
      P.forEach((v, i) => g.text('P' + i, v, C.ink, 'center', 13, 20));
    },
    tex: (p) =>
      [
        'B(t)=(1-t)^3P_0+3(1-t)^2tP_1+3(1-t)t^2P_2+t^3P_3',
        'H(t)=h_{00}P_0+h_{10}m_0+h_{01}P_3+h_{11}m_1',
        'm_i=\\tfrac12\\,(P_{i+1}-P_{i-1})',
      ][p.m],
    hlsl: () =>
      `float3 bezier(float3 p0, float3 p1, float3 p2, float3 p3, float t)\n{\n    float u = 1.0 - t;\n    return u*u*u*p0 + 3.0*u*u*t*p1 + 3.0*u*t*t*p2 + t*t*t*p3;\n}\nfloat3 bezierTangent(float3 p0, float3 p1, float3 p2, float3 p3, float t)\n{\n    float u = 1.0 - t;\n    return 3.0*u*u*(p1-p0) + 6.0*u*t*(p2-p1) + 3.0*t*t*(p3-p2);\n}`,
  },
  {
    kind: '2d',
    id: 'spring',
    title: 'Springs and damping',
    animated: true,
    hint: 'Drag the target. The damping ratio decides between wobble and glide. Drop the frame rate to see naive lerp smoothing change speed.',
    view: { x: [0, 4], y: [-1.6, 1.9] },
    handles: [{ k: 'T', at: [0.25, 1], label: 'target height', color: C.ink, snap: (v) => [0.25, v[1]] }],
    params: [
      { k: 'f', label: 'Frequency', min: 0.3, max: 5, step: 0.1, v: 1.6, unit: ' Hz' },
      { k: 'z', label: 'Damping ratio ζ', min: 0, max: 2, step: 0.05, v: 0.3 },
      { k: 'fps', label: 'Frame rate for smoothing', min: 5, max: 120, step: 5, v: 60, unit: ' fps' },
    ],
    restartOnChange: true,
    draw({ g, p, h, t }) {
      const A = h.T[1],
        T = t % 4.6;
      g.axes({ xl: 'time (s)' });
      g.seg([0, A], [4, A], C.ink, 1, [5, 5]);
      const w = 2 * Math.PI * p.f,
        z = p.z;
      const x = (s: number) => {
        if (Math.abs(z - 1) < 1e-3) return A * (1 - Math.exp(-w * s) * (1 + w * s));
        if (z < 1) {
          const d = w * Math.sqrt(1 - z * z);
          return A * (1 - Math.exp(-z * w * s) * (Math.cos(d * s) + ((z * w) / d) * Math.sin(d * s)));
        }
        const r = w * Math.sqrt(z * z - 1),
          a = -z * w + r,
          b = -z * w - r;
        return A * (1 + (b * Math.exp(a * s) - a * Math.exp(b * s)) / (a - b));
      };
      const naive = (s: number) => A * (1 - 0.9 ** Math.floor(s * p.fps + 1e-6)),
        k = -60 * Math.log(0.9),
        exact = (s: number) => A * (1 - Math.exp(-k * s));
      g.fn(naive, C.hot, 2, [], 0, 4);
      g.fn(exact, C.b, 2, [6, 4], 0, 4);
      g.fn(x, C.a, 3, [], 0, 4);
      if (T <= 4) {
        g.dot([T, x(T)], C.a, 8);
        g.dot([T, exact(T)], C.b, 6);
      }
      g.text('spring', [3.95, -0.7], C.a, 'right', 14);
      g.text('exponential damping (any frame rate)', [3.95, -0.97], C.b, 'right', 14);
      g.text('naive lerp(current, target, 0.1) per frame', [3.95, -1.24], C.hot, 'right', 14);
    },
    readouts: ({ p }) => [
      [
        'Regime',
        p.z < 1
          ? p.z === 0
            ? 'never settles'
            : 'underdamped: overshoots'
          : p.z === 1
            ? 'critical: fastest without overshoot'
            : 'overdamped: sluggish',
      ],
      ['Overshoot', p.z < 1 ? fmt(Math.exp((-Math.PI * p.z) / Math.sqrt(1 - p.z * p.z)) * 100, 0) + '%' : 'none'],
      ['Stiffness ω²', fmt((2 * Math.PI * p.f) ** 2, 1)],
    ],
    tex: '\\ddot x=\\omega^2(x_T-x)-2\\zeta\\omega\\,\\dot x \\qquad x\\leftarrow \\mathrm{lerp}\\big(x,\\,x_T,\\;1-e^{-k\\,\\Delta t}\\big)',
    hlsl: () =>
      `// Closed form: an underdamped spring pop, usable directly in a shader\nfloat w = TWO_PI * _Freq;\nfloat wd = w * sqrt(1.0 - _Zeta * _Zeta);\nfloat pop = 1.0 - exp(-_Zeta * w * age) * (cos(wd * age) + _Zeta * w / wd * sin(wd * age));`,
  },
];
