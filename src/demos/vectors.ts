import { C } from '../engine/palette';
import type { Demo } from '../engine/types';
import { DEG, add, cross2, dot, fmt, len, mix2, mul, norm, reflect, rot, sub, type V2 } from '../lib/vmath';

const O: V2 = [0, 0];
const ang = (a: V2, b: V2) =>
  len(a) * len(b) < 1e-9 ? 0 : Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b)))));
export const vectors: Demo[] = [
  {
    kind: '2d',
    id: 'vectors',
    title: 'Vector playground',
    tags: ['lab'],
    hint: 'Drag the tips of A and B, then switch the operation. The result is always drawn in blue.',
    view: { x: [-4.5, 4.5], y: [-3.2, 3.2], equal: true },
    handles: [
      { k: 'A', at: [3, 1], label: 'vector A', color: C.a },
      { k: 'B', at: [1, 2], label: 'vector B', color: C.b },
    ],
    params: [
      { k: 'op', label: 'Operation', options: ['A + B', 'A − B', 's · A', 'Dot', 'Cross'], v: 0 },
      { k: 's', label: 'Scalar s', min: -2, max: 2, step: 0.1, v: 1.5, when: (p) => p.op === 2 },
    ],
    draw({ g, p, h: { A, B } }) {
      g.axes();
      if (p.op === 0) {
        g.seg(A, add(A, B), C.b + '88', 2, [5, 4]);
        g.seg(B, add(A, B), C.a + '88', 2, [5, 4]);
        g.arrow(O, add(A, B), C.r, 'A + B', 4);
      }
      if (p.op === 1) {
        g.arrow(B, A, C.r + '88', '', 2);
        g.arrow(O, sub(A, B), C.r, 'A − B', 4);
      }
      if (p.op === 2) g.arrow(O, mul(A, p.s), C.r, 'sA', 6);
      if (p.op === 3) {
        const pr = mul(norm(B), dot(A, norm(B)));
        g.seg(A, pr, C.ink, 1, [4, 4]);
        g.arrow(O, pr, C.r, '', 6);
        const a0 = Math.atan2(B[1], B[0]);
        g.arc(O, 0.6, a0, a0 + Math.atan2(cross2(B, A), dot(A, B)), C.ink);
      }
      if (p.op === 4) {
        g.path([O, A, add(A, B), B], C.r, 1.5, { close: true, fill: cross2(A, B) >= 0 ? C.r + '40' : C.hot + '40' });
      }
      g.arrow(O, A, C.a, 'A');
      if (p.op !== 2) g.arrow(O, B, C.b, 'B');
    },
    readouts: ({ h: { A, B } }) => [
      ['A', `(${fmt(A[0])}, ${fmt(A[1])})`],
      ['B', `(${fmt(B[0])}, ${fmt(B[1])})`],
      ['|A|, |B|', `${fmt(len(A))}, ${fmt(len(B))}`],
      ['A · B', fmt(dot(A, B))],
      ['A × B (z)', fmt(cross2(A, B))],
      ['Angle', fmt(ang(A, B) / DEG, 1) + '°'],
    ],
    tex: (p) =>
      [
        '\\mathbf{A}+\\mathbf{B}=(A_x+B_x,\\;A_y+B_y)',
        '\\mathbf{A}-\\mathbf{B}=(A_x-B_x,\\;A_y-B_y)\\quad\\text{points from }B\\text{ to }A',
        's\\mathbf{A}=(sA_x,\\;sA_y)',
        '\\mathbf{A}\\cdot\\mathbf{B}=A_xB_x+A_yB_y=|\\mathbf{A}||\\mathbf{B}|\\cos\\theta',
        '(\\mathbf{A}\\times\\mathbf{B})_z=A_xB_y-A_yB_x=\\text{signed area}',
      ][p.op],
    graph: ['A > Add(B) > out: sum', 'A > Dot Product(B) > out: dot', 'A > Cross Product(B) > out: cross'],
    hlsl: () =>
      `float3 sum   = A + B;\nfloat3 toA   = A - B;          // from B towards A\nfloat  d     = dot(A, B);\nfloat3 n     = cross(A, B);    // perpendicular to both`,
  },
  {
    kind: '2d',
    id: 'homing',
    title: 'Direction, speed and steering',
    animated: true,
    hint: 'Drag the target. With normalization off, speed depends on distance. Lower the steering to make projectiles arc.',
    view: { x: [-5, 5], y: [-3, 3], equal: true },
    handles: [{ k: 'T', at: [3, 1.5], label: 'target', color: C.b }],
    params: [
      { k: 'n', label: 'Normalize direction', toggle: true, v: 1 },
      { k: 'v', label: 'Speed', min: 0.5, max: 8, step: 0.1, v: 3.5 },
      { k: 's', label: 'Steering per second', min: 0.5, max: 20, step: 0.5, v: 4 },
      { k: 'field', label: 'Show direction field', toggle: true, v: 1 },
    ],
    draw({ g, p, h: { T }, dt, mem }) {
      if (p.field)
        for (let x = Math.ceil(g.x0); x <= g.x1; x += 0.75)
          for (let y = Math.ceil(g.y0); y <= g.y1; y += 0.75) {
            const d = sub(T, [x, y]),
              q = p.n ? mul(norm(d), 0.42) : mul(d, 0.11);
            g.arrow([x, y], add([x, y], q), C.axis, '', 1.5);
          }
      mem.ps ??= [];
      mem.acc = (mem.acc ?? 0) + dt * 9;
      while (mem.acc > 1) {
        mem.acc--;
        const a = (mem.i = (mem.i ?? 0) + 1) * 2.4;
        mem.ps.push({ p: [-4, -1.5], d: [Math.cos(a * 0.3) * 0.6 + 0.4, Math.sin(a)], life: 4, tr: [] });
      }
      for (const q of mem.ps) {
        const to = sub(T, q.p),
          want: V2 = p.n ? norm(to) : mul(to, 0.4);
        q.d = mix2(q.d, want, 1 - Math.exp(-p.s * dt));
        if (p.n) q.d = norm(q.d);
        q.p = add(q.p, mul(q.d, p.v * dt));
        q.life -= dt;
        q.tr.push(q.p);
        if (q.tr.length > 14) q.tr.shift();
        if (p.n && len(to) < 0.15) q.life = 0;
        g.path(q.tr, C.a + '88', 2);
        g.dot(q.p, C.a, 4);
      }
      mem.ps = mem.ps.filter((q: any) => q.life > 0);
      g.dot([-4, -1.5], C.ink, 5, 'emitter');
      g.circle(T, 0.2, C.b, 2);
    },
    tex: '\\hat{\\mathbf d} = \\frac{\\mathbf T - \\mathbf P}{\\lVert \\mathbf T - \\mathbf P\\rVert} \\qquad \\mathbf v = s\\,\\hat{\\mathbf d}',
    readouts: ({ h: { T } }) => {
      const d = sub(T, [-4, -1.5]);
      return [
        ['Emitter to target', `(${fmt(d[0])}, ${fmt(d[1])})`],
        ['Distance', fmt(len(d))],
        ['Unit direction', `(${fmt(norm(d)[0])}, ${fmt(norm(d)[1])})`],
      ];
    },
    graph: ['Target > Subtract(Position) > Normalize > Multiply(speed) > out: velocity'],
    hlsl: () =>
      `float3 toTarget = _Target - positionWS;\nfloat3 dir = toTarget * rsqrt(max(dot(toTarget, toTarget), 1e-6)); // safe normalize\nfloat3 velocity = dir * _Speed;`,
  },
  {
    kind: '2d',
    id: 'dot-light',
    title: 'Dot product as light and as a cone',
    hint: 'Drag the light. Each surface point compares its normal with the light direction. Then raise the cone threshold.',
    view: { x: [-4, 4], y: [-2.8, 2.8], equal: true },
    handles: [
      { k: 'L', at: [2.4, 1.9], label: 'light direction', color: C.b },
      { k: 'N', at: [0.3, 1.6], label: 'normal', color: C.a, snap: (v) => mul(norm(v), 1.6) },
    ],
    params: [
      { k: 'm', label: 'Shading', options: ['N·L', 'Half Lambert', 'Cone'], v: 0 },
      { k: 'c', label: 'Cone half-angle', min: 5, max: 90, step: 1, v: 35, unit: '°', when: (p) => p.m === 2 },
    ],
    draw({ g, p, h: { L, N } }) {
      const l = norm(L),
        n = norm(N),
        sh = (d: number) =>
          p.m === 0 ? Math.max(0, d) : p.m === 1 ? (d * 0.5 + 0.5) ** 2 : d > Math.cos(p.c * DEG) ? 1 : 0.06;
      for (let i = 0; i < 180; i++) {
        const a = (i / 180) * 2 * Math.PI,
          b = a + 0.075,
          v = sh(Math.cos(a) * l[0] + Math.sin(a) * l[1]),
          k = Math.round(22 + 215 * v);
        g.path([O, [Math.cos(a), Math.sin(a)], [Math.cos(b), Math.sin(b)]], '', 0, {
          close: true,
          fill: `rgb(${Math.round(k * 0.62)},${Math.round(k * 0.6)},${k})`,
        });
      }
      const d = dot(n, l);
      g.arrow(O, N, C.a, 'N');
      g.arrow(O, L, C.b, 'L');
      const pr = mul(n, d * 1.6);
      g.seg(mul(l, 1.6), pr, C.ink, 1, [4, 4]);
      g.seg(O, pr, C.r, 5);
      const a0 = Math.atan2(n[1], n[0]);
      g.arc(O, 0.5, a0, a0 + Math.atan2(cross2(n, l), d), C.ink);
    },
    readouts: ({ p, h: { L, N } }) => {
      const d = dot(norm(L), norm(N));
      return [
        ['N · L', fmt(d, 3)],
        ['Angle', fmt(ang(L, N) / DEG, 1) + '°'],
        ['Facing', d > 0.01 ? 'towards the light' : d < -0.01 ? 'away from it' : 'edge-on'],
        ...(p.m === 2 ? [['cos(half-angle)', fmt(Math.cos(p.c * DEG), 3)] as [string, string]] : []),
      ];
    },
    tex: '\\hat{\\mathbf N}\\cdot\\hat{\\mathbf L}=\\cos\\theta \\qquad \\text{half Lambert}=\\left(\\tfrac12\\,\\hat{\\mathbf N}\\cdot\\hat{\\mathbf L}+\\tfrac12\\right)^2',
    graph: ['Normal Vector(World) > Dot Product(light dir) > Saturate > out: diffuse'],
    hlsl: () =>
      `float ndl = dot(normalize(normalWS), lightDirWS);   // both unit length\nfloat lambert = saturate(ndl);\nfloat half_ = pow(ndl * 0.5 + 0.5, 2.0);\nfloat inCone = step(cos(radians(_HalfAngle)), ndl);`,
  },
  {
    kind: '3d',
    id: 'cross3d',
    title: 'Cross product and the tangent frame',
    hint: 'Swing B around A. The blue result stays perpendicular to both, and its length is the area of the parallelogram. Drag to orbit.',
    params: [
      { k: 'ang', label: 'Angle between A and B', min: 0, max: 180, step: 1, v: 70, unit: '°' },
      { k: 'b', label: 'Length of B', min: 0.3, max: 2, step: 0.05, v: 1.5 },
      { k: 'tilt', label: 'Tilt of the surface', min: -60, max: 60, step: 1, v: 20, unit: '°' },
      { k: 'frame', label: 'Show', options: ['A × B', 'Orthonormal frame'], v: 0 },
    ],
    setup({ THREE, scene, kit }) {
      kit.grid(scene, 6, -0.01);
      const V = THREE.Vector3,
        o = new V(),
        A = kit.arrow(scene, C.a, 'A'),
        B = kit.arrow(scene, C.b, 'B'),
        R = kit.arrow(scene, C.r, 'A × B', 0.035),
        Tg = kit.arrow(scene, C.x, 'T'),
        Bt = kit.arrow(scene, C.y, 'B'),
        Nm = kit.arrow(scene, C.z, 'N');
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
      const me = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: C.r, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
      );
      me.frustumCulled = false;
      scene.add(me);
      return (p) => {
        const z = new V(0, 0, 0),
          q = new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), p.tilt * DEG),
          a = new V(1.6, 0, 0).applyQuaternion(q),
          b = new V(Math.cos(p.ang * DEG), 0, -Math.sin(p.ang * DEG)).multiplyScalar(p.b).applyQuaternion(q),
          n = new V().crossVectors(a, b);
        const f = p.frame === 1;
        A(o, a);
        B(o, b);
        R(o, f ? z : n);
        const t = a.clone().normalize(),
          nn = n.clone().normalize(),
          bt = new V().crossVectors(nn, t);
        Tg(o, f ? t : z);
        Nm(o, f ? nn : z);
        Bt(o, f ? bt : z);
        const ar = geo.attributes.position.array as Float32Array,
          s = a.clone().add(b);
        [o, a, s, o, s, b].forEach((v, i) => v.toArray(ar, i * 3));
        geo.attributes.position.needsUpdate = true;
      };
    },
    readouts: ({ p }) => [
      ['|A|, |B|', `1.60, ${fmt(p.b)}`],
      ['|A × B| = area', fmt(1.6 * p.b * Math.sin(p.ang * DEG))],
      ['sin θ', fmt(Math.sin(p.ang * DEG), 3)],
    ],
    tex: '\\mathbf A\\times\\mathbf B=\\begin{pmatrix}A_yB_z-A_zB_y\\\\A_zB_x-A_xB_z\\\\A_xB_y-A_yB_x\\end{pmatrix}\\qquad |\\mathbf A\\times\\mathbf B|=|\\mathbf A||\\mathbf B|\\sin\\theta',
    graph: ['Normal Vector > Cross Product(Tangent Vector) > Multiply(tangent.w) > out: bitangent'],
    hlsl: () =>
      `// Build a frame around any normal: decals, ribbons, impact discs\nfloat3 up = abs(N.y) < 0.99 ? float3(0, 1, 0) : float3(1, 0, 0);\nfloat3 T = normalize(cross(up, N));\nfloat3 B = cross(N, T);          // already unit length`,
  },
  {
    kind: '2d',
    id: 'reflect',
    title: 'Projection and reflection',
    hint: 'Drag the incoming velocity and tilt the surface. Projection splits velocity into a part that hits and a part that slides.',
    view: { x: [-4, 4], y: [-2, 3.4], equal: true },
    handles: [{ k: 'I', at: [-2.6, 2.2], label: 'start of the incoming path', color: C.a }],
    params: [
      { k: 'tilt', label: 'Surface tilt', min: -50, max: 50, step: 1, v: 12, unit: '°' },
      { k: 'e', label: 'Bounciness', min: 0, max: 1, step: 0.01, v: 1 },
      { k: 'f', label: 'Friction', min: 0, max: 1, step: 0.01, v: 0 },
      { k: 'parts', label: 'Show components', toggle: true, v: 1 },
    ],
    draw({ g, p, h: { I } }) {
      const n = rot([0, 1], p.tilt * DEG),
        s = rot([1, 0], p.tilt * DEG),
        v = mul(I, -1),
        vn = mul(n, dot(v, n)),
        vt = sub(v, vn),
        out = sub(mul(vt, 1 - p.f), mul(vn, p.e));
      const a = mul(s, -9),
        b = mul(s, 9);
      g.path([a, b, sub(b, mul(n, 6)), sub(a, mul(n, 6))], C.axis, 2, { close: true, fill: '#1b1b22' });
      g.arrow(O, mul(n, 1.3), C.mute, 'N', 2);
      g.arrow(I, O, C.a, '');
      g.text('in', I, C.a, 'center', 14, -16);
      if (p.parts) {
        g.arrow(O, vt, C.b, 'slide', 2);
        g.arrow(O, vn, C.hot, 'into surface', 2);
      }
      g.arrow(O, out, C.r, 'out', 4);
      if (dot(v, n) > 0) g.text('Arriving from behind: flip the normal first', [0, 3.1], C.hot, 'center');
    },
    readouts: ({ p, h: { I } }) => {
      const n = rot([0, 1], p.tilt * DEG),
        v = mul(I, -1),
        r = reflect(v, n);
      return [
        ['v · N', fmt(dot(v, n))],
        ['Perfect reflection', `(${fmt(r[0])}, ${fmt(r[1])})`],
        [
          'Speed kept',
          fmt(
            (len(sub(mul(sub(v, mul(n, dot(v, n))), 1 - p.f), mul(mul(n, dot(v, n)), p.e))) / Math.max(len(v), 1e-6)) *
              100,
            0,
          ) + '%',
        ],
      ];
    },
    tex: '\\mathbf v_n=(\\mathbf v\\cdot\\hat{\\mathbf N})\\hat{\\mathbf N} \\qquad \\mathbf r=\\mathbf v-2(\\mathbf v\\cdot\\hat{\\mathbf N})\\hat{\\mathbf N}',
    graph: ['Velocity > Reflection(Normal) > out: perfect bounce'],
    hlsl: () =>
      `float3 vn = dot(v, N) * N;       // into the surface\nfloat3 vt = v - vn;              // along the surface\nfloat3 bounce = vt * (1.0 - _Friction) - vn * _Bounce;\nfloat3 mirror = reflect(v, N);   // same as _Friction = 0, _Bounce = 1`,
  },
];
