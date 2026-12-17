import { C } from '../engine/palette';
import type { Demo } from '../engine/types';
import { DEG, add, dot, fmt, gnoise, hash, len, lerp, mul, norm, sub, type V2 } from '../lib/vmath';

/** Slider values loaded by the particle lab's recipe picker. */
const RECIPES: Record<string, number>[] = [
  { up: 2.6, drag: 1.2, curl: 1.8, vort: 0, v0: 1.5, spread: 0.5 },
  { up: -9.8, drag: 0.3, curl: 0, vort: 0, v0: 8, spread: 0.9 },
  { up: 1.2, drag: 0.8, curl: 7, vort: 0, v0: 2, spread: 0.8 },
  { up: 0.6, drag: 1.5, curl: 1, vort: 6, v0: 2, spread: 3.1 },
];

export const physics: Demo[] = [
  {
    kind: '2d',
    id: 'projectile',
    title: 'Projectile simulator',
    animated: true,
    tags: ['lab'],
    restartOnChange: true,
    hint: 'Launch at 45° and then 30° and 60°. Without drag, those last two land in the same place. Add drag and the arc turns lopsided.',
    view: { x: [0, 24], y: [-0.8, 10] },
    params: [
      { k: 'v', label: 'Launch speed', min: 2, max: 20, step: 0.5, v: 13, unit: ' m/s' },
      { k: 'a', label: 'Launch angle', min: 5, max: 85, step: 1, v: 45, unit: '°' },
      { k: 'g', label: 'Gravity', min: 1, max: 25, step: 0.1, v: 9.8, unit: ' m/s²' },
      { k: 'k', label: 'Air drag', min: 0, max: 2, step: 0.05, v: 0 },
      { k: 'sp', label: 'Spread', min: 0, max: 30, step: 1, v: 0, unit: '°' },
    ],
    draw({ g, p, t }) {
      g.axes({ xl: 'x (m)', yl: 'y (m)' });
      const at = (s: number, a: number): V2 => {
        const vx = p.v * Math.cos(a),
          vy = p.v * Math.sin(a);
        if (p.k < 1e-4) return [vx * s, vy * s - (p.g * s * s) / 2];
        const e = (1 - Math.exp(-p.k * s)) / p.k;
        return [vx * e, (vy + p.g / p.k) * e - (p.g / p.k) * s];
      };
      const land = (a: number) => {
        let s = 0.02;
        while (at(s, a)[1] > 0 && s < 20) s += 0.01;
        return s;
      };
      const a0 = p.a * DEG,
        T = land(a0),
        s = t % (T + 0.5);
      g.path(
        Array.from({ length: 101 }, (_, i) => at((i / 100) * T, a0)),
        C.r,
        2,
        { dash: [6, 5] },
      );
      const N = p.sp ? 40 : 1;
      for (let i = 0; i < N; i++) {
        const a = a0 + (p.sp ? (hash(i, 1) - 0.5) * 2 * p.sp * DEG : 0),
          q = at(Math.min(s, land(a)), a);
        g.dot(q, C.a, i ? 3 : 7);
      }
      const q = at(Math.min(s, T), a0),
        w = at(Math.min(s, T) + 0.01, a0),
        v: V2 = [(w[0] - q[0]) * 100, (w[1] - q[1]) * 100];
      if (s < T) {
        g.arrow(q, add(q, mul(v, 0.15)), C.b, 'v', 2);
        g.arrow(q, add(q, [0, -p.g * 0.1]), C.hot, '', 2);
      }
    },
    readouts: ({ p }) => {
      const a = p.a * DEG,
        vy = p.v * Math.sin(a),
        vx = p.v * Math.cos(a);
      return p.k
        ? [
            ['With drag', 'no simple range formula: simulate'],
            ['Terminal fall speed', fmt(p.g / p.k, 1) + ' m/s'],
          ]
        : [
            ['Flight time', fmt((2 * vy) / p.g) + ' s'],
            ['Highest point', fmt((vy * vy) / 2 / p.g) + ' m'],
            ['Range', fmt((vx * 2 * vy) / p.g) + ' m'],
          ];
    },
    tex: '\\mathbf p(t)=\\mathbf p_0+\\mathbf v_0t+\\tfrac12\\mathbf g t^2 \\qquad R=\\frac{v_0^2\\sin 2\\theta}{g}',
    graph: ['Age > Multiply(v0) > Add(½ × g × age²) > out: offset'],
    hlsl: () =>
      `float3 ballistic(float3 p0, float3 v0, float3 g, float age)\n{\n    return p0 + v0 * age + 0.5 * g * age * age;   // no simulation needed\n}`,
  },
  {
    kind: '2d',
    id: 'drag',
    title: 'Drag and terminal velocity',
    hint: 'Three bodies fall with the same gravity. Drag grows with speed until it cancels gravity and the speed stops rising.',
    view: { x: [0, 6], y: [0, 32], pad: 22 },
    params: [
      { k: 'm', label: 'Mass', min: 0.1, max: 5, step: 0.1, v: 1, unit: ' kg' },
      { k: 'k', label: 'Drag coefficient', min: 0.02, max: 3, step: 0.02, v: 0.6 },
      { k: 'w', label: 'Updraft', min: 0, max: 15, step: 0.5, v: 0, unit: ' m/s' },
    ],
    draw({ g, p }) {
      const G = 9.8,
        sim = (q: number) => {
          const o: V2[] = [[0, 0]];
          let v = 0;
          const dt = 1 / 240;
          for (let i = 1; i <= 1440; i++) {
            const r = v + p.w,
              d = q ? (q === 1 ? p.k * r : p.k * 0.1 * r * Math.abs(r)) : 0;
            v += (G - d / p.m) * dt;
            if (i % 6 === 0) o.push([i * dt, v]);
          }
          return o;
        };
      g.axes({ xl: 'time (s)', yl: 'fall speed (m/s)' });
      g.path(sim(0), C.mute, 2, { dash: [5, 5] });
      g.path(sim(1), C.a, 3);
      g.path(sim(2), C.b, 3);
      const vt = (p.m * G) / p.k - p.w;
      g.seg([0, vt], [6, vt], C.a + '66', 1, [3, 5]);
      g.text('no drag', [2.6, 27.5], C.mute, 'right', 14);
      g.label('linear drag: k v', g.w - 10, 18, C.a, 'right', 14);
      g.label('quadratic drag: 0.1 k v²', g.w - 10, 38, C.b, 'right', 14);
    },
    readouts: ({ p }) => [
      ['Terminal speed, linear', fmt((p.m * 9.8) / p.k - p.w, 1) + ' m/s'],
      ['Terminal speed, quadratic', fmt(Math.sqrt((p.m * 9.8) / (p.k * 0.1)) - p.w, 1) + ' m/s'],
      ['Time constant m/k', fmt(p.m / p.k) + ' s'],
    ],
    tex: 'm\\,\\mathbf a=\\sum\\mathbf F=m\\mathbf g-k\\,(\\mathbf v-\\mathbf v_{\\text{wind}}) \\qquad v_{\\text{term}}=\\frac{m g}{k}',
    hlsl: () =>
      `float3 force = _Mass * _Gravity - _Drag * (velocity - _Wind);\nvelocity += force / _Mass * dt;\n// Stable for any dt: velocity = wind + (velocity - wind) * exp(-_Drag / _Mass * dt);`,
  },
  {
    kind: '2d',
    id: 'bounce',
    title: 'Impulse and collision',
    animated: true,
    restartOnChange: true,
    hint: 'Heavy and light discs swap momentum along the line between their centres. Set restitution below 1 and energy drains away.',
    view: { x: [-5, 5], y: [-3, 3], equal: true },
    params: [
      { k: 'n', label: 'Discs', min: 2, max: 24, step: 1, v: 9 },
      { k: 'e', label: 'Restitution', min: 0, max: 1, step: 0.01, v: 0.95 },
      { k: 'r', label: 'Mass ratio', min: 1, max: 8, step: 0.5, v: 4 },
      { k: 'g', label: 'Gravity', min: 0, max: 10, step: 0.5, v: 0 },
      { k: 'boom', label: 'Explosion impulse', min: 0, max: 10, step: 0.5, v: 4 },
    ],
    draw({ g, p, dt, mem, t }) {
      const X = Math.min(4.8, g.x1 - 0.1),
        Y = Math.min(2.8, g.y1 - 0.1);
      mem.b ??= Array.from({ length: p.n }, (_, i) => {
        const big = i % 3 === 0,
          m = big ? p.r : 1;
        return {
          p: [lerp(-X + 0.6, X - 0.6, hash(i, 3)), lerp(-Y + 0.6, Y - 0.6, hash(i, 5))] as V2,
          v: [hash(i, 7) * 4 - 2, hash(i, 9) * 4 - 2] as V2,
          m,
          r: 0.2 * Math.sqrt(m),
        };
      });
      mem.hits ??= [];
      if (p.boom && t - (mem.last ?? 0) > 3) {
        mem.last = t;
        for (const a of mem.b) {
          const d = len(a.p) + 0.3;
          a.v = add(a.v, mul(norm(a.p), (p.boom / a.m) * Math.exp(-d * 0.5)));
        }
        mem.ring = 0;
      }
      for (let s = 0; s < 4; s++) {
        const h = dt / 4;
        for (const a of mem.b) {
          a.v[1] -= p.g * h;
          a.p = add(a.p, mul(a.v, h));
          [X, Y].forEach((L, k) => {
            if (Math.abs(a.p[k]) > L - a.r) {
              a.p[k] = Math.sign(a.p[k]) * (L - a.r);
              if (a.v[k] * a.p[k] > 0) a.v[k] *= -p.e;
            }
          });
        }
        for (let i = 0; i < mem.b.length; i++)
          for (let j = i + 1; j < mem.b.length; j++) {
            const a = mem.b[i],
              b = mem.b[j],
              d = sub(b.p, a.p),
              L = len(d),
              o = a.r + b.r - L;
            if (o <= 0 || L < 1e-6) continue;
            const n = mul(d, 1 / L),
              vr = dot(sub(b.v, a.v), n),
              im = 1 / a.m + 1 / b.m;
            a.p = sub(a.p, mul(n, (o / im) * (1 / a.m)));
            b.p = add(b.p, mul(n, (o / im) * (1 / b.m)));
            if (vr > 0) continue;
            const J = (-(1 + p.e) * vr) / im;
            a.v = sub(a.v, mul(n, J / a.m));
            b.v = add(b.v, mul(n, J / b.m));
            mem.hits.push({ p: add(a.p, mul(n, a.r)), J, t });
          }
      }
      g.rect(-X, -Y, 2 * X, 2 * Y, '', C.axis);
      mem.ring = (mem.ring ?? 9) + dt;
      if (mem.ring < 0.6) g.circle([0, 0], mem.ring * 6, C.hot, 3 * (1 - mem.ring / 0.6));
      for (const b of mem.b) {
        g.circle(b.p, b.r, b.m > 1 ? C.b : C.a, 2, (b.m > 1 ? C.b : C.a) + '33');
        g.arrow(b.p, add(b.p, mul(b.v, 0.25)), C.ink + 'aa', '', 1.5);
      }
      mem.hits = mem.hits.filter((h: any) => t - h.t < 0.25).slice(-40);
      for (const h of mem.hits) g.circle(h.p, (t - h.t) * 2 * Math.min(1, h.J), C.ink, 1.5);
    },
    readouts: ({ mem }) => {
      if (!mem.b) return [];
      const P = mem.b.reduce((s: V2, b: any) => add(s, mul(b.v, b.m)), [0, 0]),
        E = mem.b.reduce((s: number, b: any) => s + 0.5 * b.m * dot(b.v, b.v), 0);
      return [
        ['Total momentum', `(${fmt(P[0], 1)}, ${fmt(P[1], 1)})`],
        ['Kinetic energy', fmt(E, 1)],
      ];
    },
    tex: 'J=\\frac{-(1+e)\\,(\\mathbf v_{ab}\\cdot\\hat{\\mathbf n})}{1/m_a+1/m_b}\\qquad \\Delta\\mathbf v=\\frac{J\\,\\hat{\\mathbf n}}{m}',
    hlsl: () =>
      `float vn = dot(velocity, N);\nif (vn < 0.0)                                    // only when moving into the surface\n    velocity -= (1.0 + _Restitution) * vn * N;   // infinite-mass floor`,
  },
  {
    kind: '2d',
    id: 'harmonic',
    title: 'Pendulum, spring and wave',
    animated: true,
    hint: 'The bob swings while its history scrolls out as a wave. Large angles break the neat sine: compare with the dashed prediction.',
    view: { x: [-2.2, 6], y: [-2.6, 1.6], equal: true },
    restartOnChange: true,
    params: [
      { k: 'm', label: 'System', options: ['Pendulum', 'Spring'], v: 0 },
      { k: 'L', label: 'Length', min: 0.5, max: 2.2, step: 0.1, v: 1.8, unit: ' m', when: (p) => p.m === 0 },
      { k: 'A', label: 'Start angle', min: 5, max: 170, step: 1, v: 40, unit: '°' },
      { k: 'c', label: 'Damping', min: 0, max: 1, step: 0.02, v: 0.06 },
      { k: 'k', label: 'Spring k / m', min: 2, max: 60, step: 1, v: 20, when: (p) => p.m === 1 },
    ],
    draw({ g, p, dt, t, mem }) {
      const a0 = p.A * DEG,
        w = p.m ? Math.sqrt(p.k) : Math.sqrt(9.8 / p.L),
        amp = p.m ? Math.min(0.9, p.A / 90) : a0;
      mem.s ??= { x: amp, v: 0 };
      mem.tr ??= [];
      for (let i = 0; i < 8; i++) {
        const h = dt / 8,
          s = mem.s;
        s.v += (-w * w * (p.m ? s.x : Math.sin(s.x)) - p.c * s.v) * h;
        s.x += s.v * h;
      }
      if (dt > 0) mem.tr.unshift([t, mem.s.x]);
      if (mem.tr.length > 400) mem.tr.pop();
      const O: V2 = [-0.6, 1.2];
      let b: V2;
      const wh = p.m ? 0.9 : 0.8 / Math.max(a0, 0.6),
        y0 = -0.4;
      if (p.m === 0) {
        b = add(O, [p.L * Math.sin(mem.s.x), -p.L * Math.cos(mem.s.x)]);
        g.arc(O, p.L, -Math.PI / 2 - a0, -Math.PI / 2 + a0, C.axis, 1);
        g.seg(O, b, C.ink, 2);
      } else {
        b = [-0.6, y0 + mem.s.x * 0.9];
        const pts: V2[] = [O];
        for (let i = 1; i < 16; i++) pts.push([-0.6 + (i % 2 ? 0.16 : -0.16), lerp(O[1], b[1] + 0.2, i / 16)]);
        pts.push(b);
        g.path(pts, C.ink, 2);
      }
      g.dot(O, C.mute, 5);
      g.dot(b, C.a, 12);
      g.seg([1.7, y0], [5.9, y0], C.axis, 1);
      g.path(
        mem.tr.map(([s, x]: V2) => [1.8 + (t - s) * 0.8, y0 + x * wh] as V2).filter((q: V2) => q[0] < 6),
        C.a,
        2.5,
      );
      const wd = Math.sqrt(Math.max(0, w * w - (p.c * p.c) / 4));
      g.path(
        Array.from({ length: 160 }, (_, i) => {
          const s = t - i / 32;
          return [
            1.8 + (i / 32) * 0.8,
            s < 0 ? NaN : y0 + amp * Math.exp((-p.c / 2) * s) * Math.cos(wd * s) * wh,
          ] as V2;
        }),
        C.b,
        1.5,
        { dash: [5, 5] },
      );
    },
    readouts: ({ p }) => [
      ['Small-angle period', fmt((2 * Math.PI) / (p.m ? Math.sqrt(p.k) : Math.sqrt(9.8 / p.L))) + ' s'],
      ['sin θ vs θ at start', p.m ? 'a spring is exactly linear' : `${fmt(Math.sin(p.A * DEG))} vs ${fmt(p.A * DEG)}`],
    ],
    tex: (p) =>
      p.m
        ? '\\ddot x=-\\tfrac{k}{m}x-c\\dot x\\qquad T=2\\pi\\sqrt{m/k}'
        : '\\ddot\\theta=-\\tfrac gL\\sin\\theta-c\\dot\\theta\\qquad T\\approx2\\pi\\sqrt{L/g}',
    hlsl: () => `float swing = _Angle * exp(-0.5 * _Damping * age) * cos(sqrt(_Gravity / _Length) * age);`,
  },
  {
    kind: '2d',
    id: 'waves',
    title: 'Wave builder',
    animated: true,
    tags: ['lab'],
    hint: 'Add sine waves together. Gerstner steepness also moves points sideways, which sharpens the crests like real water.',
    view: { x: [0, 10], y: [-3, 3] },
    params: [
      { k: 'n', label: 'Wave count', min: 1, max: 6, step: 1, v: 3 },
      { k: 'A', label: 'Amplitude', min: 0.1, max: 1.5, step: 0.05, v: 0.8 },
      { k: 'L', label: 'Wavelength', min: 1, max: 10, step: 0.25, v: 5 },
      { k: 's', label: 'Phase speed', min: 0, max: 5, step: 0.1, v: 1.6 },
      { k: 'Q', label: 'Gerstner steepness', min: 0, max: 1, step: 0.02, v: 0.5 },
      { k: 'parts', label: 'Show each wave', toggle: true, v: 1 },
    ],
    draw({ g, p, t }) {
      g.axes({ xl: 'x' });
      const W = Array.from({ length: p.n }, (_, i) => {
          const k = ((2 * Math.PI) / p.L) * 1.83 ** i;
          return { A: p.A * 0.55 ** i, k, w: k * p.s * (i % 2 ? 0.8 : 1.15), f: i * 1.7 };
        }),
        sumKA = W.reduce((s, q) => s + q.k * q.A, 0);
      if (p.parts) W.forEach((q) => g.fn((x) => q.A * Math.sin(q.k * x - q.w * t + q.f), C.b + '66', 1.5));
      const pts: V2[] = [];
      for (let i = -20; i <= 420; i++) {
        const x = i / 40;
        let X = x,
          Y = 0;
        for (const q of W) {
          const a = q.k * x - q.w * t + q.f;
          Y += q.A * Math.sin(a);
          X += (p.Q * q.A * Math.cos(a)) / Math.max(1, sumKA);
        }
        pts.push([X, Y]);
      }
      g.path([...pts, [g.x1, g.y0], [g.x0, g.y0]], C.a, 0, { fill: C.r + '22' });
      g.path(pts, C.a, 3);
      for (let i = 20; i < pts.length; i += 20) g.dot(pts[i], C.ink, 3);
    },
    readouts: ({ p }) => [
      ['Wave number k = 2π/λ', fmt((2 * Math.PI) / p.L)],
      ['First wave repeats every', p.s ? fmt(p.L / (p.s * 1.15)) + ' s' : 'never'],
    ],
    tex: 'y=\\sum_i A_i\\sin(k_ix-\\omega_it+\\varphi_i)\\qquad x\\mathrel{+}=\\sum_i Q_iA_i\\cos(k_ix-\\omega_it+\\varphi_i)',
    graph: [
      'Position(World) > Split > Multiply(2π / wavelength) > Subtract(time × ω) > Sine > Multiply(amplitude) > out: height',
    ],
    hlsl: () =>
      `float k = TWO_PI / _Wavelength;\nfloat a = k * dot(_Dir, positionWS.xz) - _Omega * _Time.y;\npositionWS.y  += _Amp * sin(a);\npositionWS.xz += _Dir * _Steep * _Amp * cos(a);`,
  },
  {
    kind: '2d',
    id: 'particles',
    title: 'Particle force lab',
    animated: true,
    tags: ['lab'],
    hint: 'A recipe loads its slider values. Start from one and push it: the same few forces make smoke, sparks, embers and magic dust. Drag the emitter too.',
    view: { x: [-5, 5], y: [-3, 3], equal: true },
    handles: [{ k: 'E', at: [0, -2.2], label: 'emitter', color: C.ink }],
    params: [
      { k: 'pre', label: 'Recipe', options: ['Smoke', 'Sparks', 'Embers', 'Vortex'], v: 0 },
      { k: 'up', label: 'Vertical force', min: -10, max: 10, step: 0.1, v: 2.6 },
      { k: 'drag', label: 'Drag', min: 0, max: 5, step: 0.1, v: 1.2 },
      { k: 'curl', label: 'Curl noise', min: 0, max: 12, step: 0.2, v: 1.8 },
      { k: 'vort', label: 'Vortex', min: -8, max: 8, step: 0.2, v: 0 },
      { k: 'freq', label: 'Noise frequency', min: 0.1, max: 2, step: 0.05, v: 0.55 },
      { k: 'v0', label: 'Launch speed', min: 0, max: 10, step: 0.1, v: 1.5 },
      { k: 'spread', label: 'Launch spread', min: 0, max: 3.1, step: 0.1, v: 0.5, unit: ' rad' },
    ],
    link: (k, v) => (k === 'pre' ? RECIPES[v] : undefined),
    draw({ g, p, h: { E }, dt, t, mem }) {
      mem.ps ??= [];
      mem.acc = Math.min(20, (mem.acc ?? 0) + dt * 170);
      while (mem.acc > 1 && mem.ps.length < 700) {
        mem.acc--;
        const i = (mem.i = (mem.i ?? 0) + 1),
          a = Math.PI / 2 + (hash(i, 1) - 0.5) * 2 * p.spread,
          s = p.v0 * (0.5 + 0.5 * hash(i, 2)),
          L = 1.8 + 1.8 * hash(i, 4);
        mem.ps.push({ p: [...E], v: [Math.cos(a) * s, Math.sin(a) * s], l: L, L });
      }
      const psi = (x: number, y: number) => gnoise(x * p.freq, y * p.freq - t * 0.25, 4) / p.freq,
        e = 0.02,
        c = g.ctx;
      c.globalCompositeOperation = 'lighter';
      for (const a of mem.ps) {
        const [x, y] = a.p,
          F: V2 = [0, p.up];
        if (p.curl) {
          F[0] += (p.curl * (psi(x, y + e) - psi(x, y - e))) / (2 * e);
          F[1] -= (p.curl * (psi(x + e, y) - psi(x - e, y))) / (2 * e);
        }
        if (p.vort) {
          const d = Math.max(0.4, Math.hypot(x, y));
          F[0] += (-y / d) * p.vort - (x / d) * Math.abs(p.vort) * 0.6;
          F[1] += (x / d) * p.vort - (y / d) * Math.abs(p.vort) * 0.6;
        }
        a.v = mul(add(a.v, mul(F, dt)), Math.exp(-p.drag * dt));
        a.p = add(a.p, mul(a.v, dt));
        a.l -= dt;
        const k = a.l / a.L,
          sm = p.pre === 0,
          al = Math.max(0, Math.min(1, k * 3) * Math.min(1, (1 - k) * 8));
        c.globalAlpha = al * (sm ? 0.045 : 0.85);
        if (p.pre === 1) g.seg(a.p, sub(a.p, mul(a.v, 0.04)), k > 0.6 ? C.ink : C.a, 2);
        else g.dot(a.p, sm ? C.b : k > 0.5 ? C.a : C.b, sm ? 4 + (1 - k) * 22 : 2.4);
      }
      mem.ps = mem.ps.filter((a: any) => a.l > 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    },
    readouts: ({ mem, p }) => [
      ['Alive', String(mem.ps?.length ?? 0)],
      ['Speed limit, force / drag', p.drag ? fmt(Math.abs(p.up) / p.drag) : 'none'],
    ],
    tex: '\\mathbf v\\leftarrow(\\mathbf v+\\mathbf F\\,\\Delta t)\\,e^{-k\\Delta t}\\qquad \\mathbf F_{\\text{curl}}=\\left(\\frac{\\partial\\psi}{\\partial y},\\,-\\frac{\\partial\\psi}{\\partial x}\\right)',
    graph: ['Position > Gradient Noise (two offsets) > Subtract > Divide(2e) > out: curl velocity'],
    hlsl: () =>
      `float2 curl(float2 p)\n{\n    const float e = 0.02;\n    float dy = noise(p + float2(0, e)) - noise(p - float2(0, e));\n    float dx = noise(p + float2(e, 0)) - noise(p - float2(e, 0));\n    return float2(dy, -dx) / (2.0 * e);   // divergence-free: swirls, never piles up\n}`,
  },
];
