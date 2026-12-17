import { C } from '../engine/palette';
import type { Demo } from '../engine/types';
import { add, fmt, len, mul, type V2 } from '../lib/vmath';

const FS: [string, (x: number) => number, (x: number) => number, string][] = [
  ['x²/2', (x) => (x * x) / 2, (x) => x, '\\tfrac12x^2'],
  ['sin x', Math.sin, Math.cos, '\\sin x'],
  ['e^−x²', (x) => 2 * Math.exp(-x * x), (x) => -4 * x * Math.exp(-x * x), '2e^{-x^2}'],
  ['|x|', Math.abs, (x) => Math.sign(x) || NaN, '|x|'],
];
const H = (x: number, y: number, p: Record<string, number>) =>
  p.a * (Math.exp(-((x - 1.1) ** 2 + y * y)) + 0.7 * Math.exp(-((x + 1.3) ** 2 + (y - 0.4) ** 2) * 1.4)) +
  0.12 * Math.sin(p.w * x) * Math.cos(p.w * y);
const grad = (x: number, y: number, p: Record<string, number>): V2 => {
  const e = 1e-3;
  return [(H(x + e, y, p) - H(x - e, y, p)) / (2 * e), (H(x, y + e, p) - H(x, y - e, p)) / (2 * e)];
};

export const calculus: Demo[] = [
  {
    kind: '2d',
    id: 'derivative',
    title: 'From secant to tangent',
    hint: 'Shrink h towards zero. The line through two points becomes the slope at one point. Try |x| at x = 0.',
    view: { x: [-3, 3], y: [-2, 2.6] },
    params: [
      { k: 'f', label: 'Function', options: FS.map((f) => f[0]), v: 0 },
      { k: 'x', label: 'x', min: -2.5, max: 2.5, step: 0.05, v: 0.8 },
      { k: 'h', label: 'Step h', min: 0.01, max: 2, step: 0.01, v: 1.2 },
      { k: 'd', label: 'Plot the derivative', toggle: true, v: 0 },
      { k: 'c', label: 'Difference', options: ['Forward', 'Central'], v: 0 },
    ],
    draw({ g, p }) {
      const [, f, df] = FS[p.f];
      g.axes();
      if (p.d) g.fn(df, C.b, 2, [6, 4]);
      g.fn(f, C.a, 3);
      const x0 = p.c ? p.x - p.h / 2 : p.x,
        x1 = x0 + p.h,
        m = (f(x1) - f(x0)) / p.h,
        L = (x: number) => f(x0) + m * (x - x0);
      g.seg([g.x0, L(g.x0)], [g.x1, L(g.x1)], C.r, 2);
      g.seg([x0, f(x0)], [x1, f(x0)], C.mute, 1.5, [4, 4]);
      g.seg([x1, f(x0)], [x1, f(x1)], C.mute, 1.5, [4, 4]);
      if (p.h > 0.3) {
        g.text('h', [(x0 + x1) / 2, f(x0)], C.mute, 'center', 13, m >= 0 ? 14 : -14);
        g.text('Δf', [x1, (f(x0) + f(x1)) / 2], C.mute, 'left', 13);
      }
      g.dot([x0, f(x0)], C.ink, 6);
      g.dot([x1, f(x1)], C.r, 6);
    },
    readouts: ({ p }) => {
      const [, f, df] = FS[p.f],
        x0 = p.c ? p.x - p.h / 2 : p.x,
        m = (f(x0 + p.h) - f(x0)) / p.h,
        e = df(p.x);
      return [
        ['Estimated slope', fmt(m, 4)],
        ['Exact slope', Number.isNaN(e) ? 'none: the corner has two' : fmt(e, 4)],
        ['Error', Number.isNaN(e) ? 'n/a' : fmt(Math.abs(m - e), 4)],
      ];
    },
    tex: (p) => `f(x)=${FS[p.f][3]}\\qquad f'(x)=\\lim_{h\\to0}\\frac{f(x+h)-f(x)}{h}`,
    graph: ['Height > DDX > out: change per pixel across', 'Height > DDY > out: change per pixel up'],
    hlsl: () =>
      `float slope = (f(x + h) - f(x - h)) / (2.0 * h); // central difference\nfloat perPixel = ddx(value);                     // GPU: difference to the neighbour pixel`,
  },
  {
    kind: '2d',
    id: 'gradient',
    title: 'Gradient of a height field',
    hint: 'Drag the probe over the hills. The gradient points straight uphill, at right angles to the contour lines. Release particles to flow.',
    view: { x: [-3.2, 3.2], y: [-2, 2], equal: true },
    animated: true,
    handles: [{ k: 'P', at: [0.2, 0.9], label: 'probe', color: C.ink }],
    params: [
      { k: 'a', label: 'Hill height', min: 0.2, max: 1.5, step: 0.05, v: 1 },
      { k: 'w', label: 'Ripple frequency', min: 0, max: 6, step: 0.5, v: 0 },
      { k: 'arr', label: 'Show field', toggle: true, v: 1 },
      { k: 'flow', label: 'Particles', options: ['Off', 'Downhill', 'Along contours'], v: 1 },
    ],
    draw({ g, p, h: { P }, mem, dt }) {
      const key = `${p.a}|${p.w}|${g.w}|${g.h}`,
        c = g.ctx;
      if (mem.key !== key) {
        const W = 160,
          Hh = Math.round((W * g.h) / g.w),
          cv = document.createElement('canvas');
        cv.width = W;
        cv.height = Hh;
        const k = cv.getContext('2d')!,
          im = k.createImageData(W, Hh);
        for (let j = 0; j < Hh; j++)
          for (let i = 0; i < W; i++) {
            const v = H(g.x0 + (i / W) * (g.x1 - g.x0), g.y1 - (j / Hh) * (g.y1 - g.y0), p),
              b = Math.abs(((v * 10 + 100) % 1) - 0.5) < 0.09 ? 26 : 0,
              q = Math.max(0, v);
            im.data.set([18 + q * 60 + b, 18 + q * 44 + b, 24 + q * 130 + b, 255], (j * W + i) * 4);
          }
        k.putImageData(im, 0, 0);
        mem.key = key;
        mem.cv = cv;
      }
      c.imageSmoothingEnabled = true;
      c.drawImage(mem.cv, 0, 0, g.w, g.h);
      if (p.arr)
        for (let x = -3; x <= 3.01; x += 0.5)
          for (let y = -1.75; y <= 1.8; y += 0.5) {
            const q = grad(x, y, p);
            g.arrow([x, y], add([x, y], mul(q, 0.3)), C.b, '', 1.5);
          }
      if (p.flow) {
        mem.ps ??= Array.from({ length: 110 }, (_, i) => ({
          p: [((i * 0.618) % 1) * 6.4 - 3.2, ((i * 0.7549) % 1) * 4 - 2],
          l: (i % 20) / 6,
        }));
        for (const q of mem.ps) {
          const d = grad(q.p[0], q.p[1], p);
          q.p = add(q.p, mul(p.flow === 1 ? mul(d, -1) : [d[1], -d[0]], dt * 1.2));
          q.l -= dt;
          if (q.l < 0) {
            q.l = 3;
            q.p = [Math.random() * 6.4 - 3.2, Math.random() * 4 - 2];
          }
          g.dot(q.p, C.a, 2.5);
        }
      }
      const d = grad(P[0], P[1], p);
      g.arrow(P, add(P, mul(d, 0.9)), C.r, '∇h', 4);
      g.arrow(P, add(P, [d[0] * 0.9, 0]), C.x, '', 2);
      g.arrow(P, add(P, [0, d[1] * 0.9]), C.y, '', 2);
    },
    readouts: ({ p, h: { P } }) => {
      const d = grad(P[0], P[1], p),
        l = Math.hypot(d[0], d[1], 1);
      return [
        ['Height', fmt(H(P[0], P[1], p), 3)],
        ['∂h/∂x, ∂h/∂y', `${fmt(d[0])}, ${fmt(d[1])}`],
        ['Steepness |∇h|', fmt(len(d))],
        ['Normal', `(${fmt(-d[0] / l)}, ${fmt(-d[1] / l)}, ${fmt(1 / l)})`],
      ];
    },
    tex: '\\nabla h=\\left(\\frac{\\partial h}{\\partial x},\\frac{\\partial h}{\\partial y}\\right)\\qquad \\mathbf N=\\mathrm{normalize}\\!\\left(-\\frac{\\partial h}{\\partial x},-\\frac{\\partial h}{\\partial y},1\\right)',
    graph: ['Height > Normal From Height(strength) > out: normal'],
    hlsl: () =>
      `float e = 0.001;\nfloat dx = (height(p + float2(e, 0)) - height(p - float2(e, 0))) / (2.0 * e);\nfloat dy = (height(p + float2(0, e)) - height(p - float2(0, e))) / (2.0 * e);\nfloat3 N = normalize(float3(-dx, -dy, 1.0));`,
  },
  {
    kind: '2d',
    id: 'integral',
    title: 'Accumulating speed into distance',
    hint: 'The area under the speed curve is the scroll offset. Fewer steps mean a worse answer, unless the rule is smarter.',
    view: { x: [0, 4], y: [-0.5, 3], pad: 18 },
    params: [
      { k: 'n', label: 'Steps', min: 1, max: 60, step: 1, v: 8 },
      { k: 'm', label: 'Rule', options: ['Left', 'Midpoint', 'Trapezoid'], v: 0 },
      { k: 'T', label: 'End time', min: 0.5, max: 4, step: 0.1, v: 4, unit: ' s' },
      { k: 'r', label: 'Speed ramp', min: 0, max: 2, step: 0.1, v: 1.2 },
    ],
    draw({ g, p }) {
      const f = (x: number) => 0.6 + p.r * (0.5 - 0.5 * Math.cos(x * 1.4)),
        w = p.T / p.n;
      g.axes({ xl: 'time', yl: 'speed' });
      for (let i = 0; i < p.n; i++) {
        const a = i * w,
          b = a + w;
        if (p.m === 2)
          g.path(
            [
              [a, 0],
              [a, f(a)],
              [b, f(b)],
              [b, 0],
            ],
            C.b,
            1,
            { close: true, fill: C.b + '44' },
          );
        else g.rect(a, 0, w, f(p.m ? a + w / 2 : a), C.b + '44', C.b);
      }
      g.fn(f, C.a, 3, [], 0, 4);
    },
    readouts: ({ p }) => {
      const f = (x: number) => 0.6 + p.r * (0.5 - 0.5 * Math.cos(x * 1.4)),
        w = p.T / p.n;
      let s = 0;
      for (let i = 0; i < p.n; i++)
        s += w * (p.m === 0 ? f(i * w) : p.m === 1 ? f((i + 0.5) * w) : (f(i * w) + f((i + 1) * w)) / 2);
      const e = 0.6 * p.T + p.r * (p.T / 2 - Math.sin(1.4 * p.T) / 2.8);
      return [
        ['Sum of slices', fmt(s, 3)],
        ['Exact distance', fmt(e, 3)],
        ['Error', fmt(Math.abs(s - e), 3)],
        ['Wrong: speed × time', fmt(f(p.T) * p.T, 3)],
      ];
    },
    tex: '\\int_0^T v(t)\\,dt \\;\\approx\\; \\sum_{i=0}^{n-1} v(t_i)\\,\\Delta t',
    hlsl: () =>
      `// C#, once per frame: accumulate, then hand the result to the shader\n// phase += speed * Time.deltaTime;\n// material.SetFloat("_Phase", phase);\nfloat2 uvScrolled = uv + float2(_Phase, 0.0);   // not _Time.y * _Speed`,
  },
  {
    kind: '2d',
    id: 'ode',
    title: 'Stepping a differential equation',
    hint: 'The field says which way to move at every point. Explicit Euler spirals outward; the better methods stay on the orbit.',
    animated: true,
    restartOnChange: true,
    view: { x: [-3.6, 3.6], y: [-2.4, 2.4], equal: true },
    params: [
      { k: 'dt', label: 'Step size Δt', min: 0.01, max: 0.6, step: 0.01, v: 0.15, unit: ' s' },
      { k: 'd', label: 'Damping', min: 0, max: 1, step: 0.05, v: 0 },
    ],
    draw({ g, p, t }) {
      const acc = (x: number, v: number) => -x - p.d * v;
      g.axes({ xl: 'position', yl: 'velocity', labels: false });
      for (let x = -3.5; x <= 3.5; x += 0.5)
        for (let y = -2; y <= 2; y += 0.5) {
          const d: V2 = [y, acc(x, y)],
            l = len(d) || 1;
          g.arrow([x, y], add([x, y], mul(d, 0.3 / l)), C.axis, '', 1.2);
        }
      const N = Math.min(900, Math.floor(Math.min(t * 2.5, 30) / p.dt));
      const E: V2[] = [[1.5, 0]],
        S: V2[] = [[1.5, 0]],
        R: V2[] = [[1.5, 0]];
      for (let i = 0; i < N; i++) {
        let [x, v] = E[i];
        E.push([x + v * p.dt, v + acc(x, v) * p.dt]);
        [x, v] = S[i];
        const nv = v + acc(x, v) * p.dt;
        S.push([x + nv * p.dt, nv]);
        [x, v] = R[i];
        const h = p.dt,
          k1 = [v, acc(x, v)],
          k2 = [v + (h / 2) * k1[1], acc(x + (h / 2) * k1[0], v + (h / 2) * k1[1])],
          k3 = [v + (h / 2) * k2[1], acc(x + (h / 2) * k2[0], v + (h / 2) * k2[1])],
          k4 = [v + h * k3[1], acc(x + h * k3[0], v + h * k3[1])];
        R.push([
          x + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
          v + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
        ]);
      }
      (
        [
          [E, C.hot, 'explicit Euler'],
          [S, C.a, 'semi-implicit Euler'],
          [R, C.b, 'Runge-Kutta 4'],
        ] as [V2[], string, string][]
      ).forEach(([q, c, n], i) => {
        g.path(q.slice(-400), c, 2);
        g.dot(q[q.length - 1], c, 6);
        g.label(n, 10, 16 + i * 19, c, 'left', 14);
      });
    },
    tex: '\\frac{dx}{dt}=v,\\quad \\frac{dv}{dt}=-\\omega^2x-c\\,v \\qquad \\text{semi-implicit: } v\\mathrel{+}=a\\,\\Delta t,\\; x\\mathrel{+}=v\\,\\Delta t',
    hlsl: () =>
      `// Semi-implicit Euler: update velocity FIRST, then use the new velocity\nvelocity += acceleration * dt;\nposition += velocity * dt;`,
  },
];
