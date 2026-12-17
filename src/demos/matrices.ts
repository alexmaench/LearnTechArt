import { C } from '../engine/palette';
import type { Plot } from '../engine/plot';
import type { Demo } from '../engine/types';
import { DEG, fmt, mul, add, type V2 } from '../lib/vmath';

const F: V2[] = [
  [0, 0],
  [0.35, 0],
  [0.35, 0.55],
  [0.75, 0.55],
  [0.75, 0.85],
  [0.35, 0.85],
  [0.35, 1.15],
  [1, 1.15],
  [1, 1.5],
  [0, 1.5],
];
const gridLines = (g: Plot, f: (v: V2) => V2, c: string) => {
  for (let i = -8; i <= 8; i++) {
    g.seg(f([i, -8]), f([i, 8]), c, 1);
    g.seg(f([-8, i]), f([8, i]), c, 1);
  }
};
type M3 = number[][];
const mm = (a: M3, b: M3): M3 => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
const ap = (m: M3, v: V2): V2 => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2]];
const trs = (p: Record<string, number>): M3 => {
  const a = p.r * DEG,
    T: M3 = [
      [1, 0, p.tx],
      [0, 1, p.ty],
      [0, 0, 1],
    ],
    R: M3 = [
      [Math.cos(a), -Math.sin(a), 0],
      [Math.sin(a), Math.cos(a), 0],
      [0, 0, 1],
    ],
    S: M3 = [
      [p.sx, 0, 0],
      [0, p.sy, 0],
      [0, 0, 1],
    ];
  return p.o === 0 ? mm(T, mm(R, S)) : p.o === 1 ? mm(S, mm(R, T)) : mm(R, mm(T, S));
};
const orders = ['T·R·S', 'S·R·T', 'R·T·S'];
export const proj = (fov: number, asp: number, n: number, f: number) => {
  const k = 1 / Math.tan((fov * DEG) / 2);
  return { k, a: k / asp, z: (v: number) => (f / (n - f)) * v + (n * f) / (n - f), n, f };
};

export const matrices: Demo[] = [
  {
    kind: '2d',
    id: 'matrix2d',
    title: 'A matrix is where the axes land',
    hint: 'Drag the two basis vectors. The columns of the matrix are exactly those two arrows, and the whole grid follows.',
    view: { x: [-3.6, 3.6], y: [-2.6, 2.6], equal: true },
    handles: [
      { k: 'i', at: [1.2, 0.4], label: 'x axis', color: C.x },
      { k: 'j', at: [-0.4, 1.1], label: 'y axis', color: C.y },
    ],
    params: [{ k: 'inv', label: 'Apply', options: ['Identity', 'M', 'M then M⁻¹'], v: 1 }],
    draw({ g, p, h: { i, j } }) {
      const f = (v: V2): V2 => (p.inv === 1 ? add(mul(i, v[0]), mul(j, v[1])) : v);
      gridLines(g, (v) => v, C.grid);
      gridLines(g, f, '#3a3a52');
      const det = i[0] * j[1] - i[1] * j[0];
      g.path([[0, 0], f([1, 0]), f([1, 1]), f([0, 1])], C.r, 0, { close: true, fill: (det >= 0 ? C.r : C.hot) + '33' });
      g.path(F.map(f), C.a, 2.5, { close: true, fill: C.a + '30' });
      g.arrow([0, 0], p.inv === 1 ? i : [1, 0], C.x, 'x̂', 4);
      g.arrow([0, 0], p.inv === 1 ? j : [0, 1], C.y, 'ŷ', 4);
      if (p.inv === 2 && Math.abs(det) < 0.02)
        g.text('No inverse exists: the determinant is 0', [0, 2.3], C.hot, 'center');
    },
    readouts: ({ h: { i, j } }) => {
      const d = i[0] * j[1] - i[1] * j[0];
      return [
        ['Determinant (area scale)', fmt(d)],
        ['Orientation', Math.abs(d) < 0.005 ? 'collapsed' : d > 0 ? 'kept' : 'mirrored'],
        [
          'Inverse',
          Math.abs(d) < 0.005 ? 'none' : `[${fmt(j[1] / d)}, ${fmt(-j[0] / d)} ; ${fmt(-i[1] / d)}, ${fmt(i[0] / d)}]`,
        ],
      ];
    },
    tex: (_, { i, j }) =>
      `M=\\begin{pmatrix}${i[0].toFixed(2)}&${j[0].toFixed(2)}\\\\${i[1].toFixed(2)}&${j[1].toFixed(2)}\\end{pmatrix}\\qquad \\mathbf v'=v_x\\,\\hat{\\mathbf x}'+v_y\\,\\hat{\\mathbf y}'`,
    graph: ['Matrix 2x2 > Multiply(Position) > out: transformed'],
    hlsl: (_, { i, j }) =>
      `// HLSL fills float2x2 row by row\nfloat2x2 M = float2x2(${i[0].toFixed(2)}, ${j[0].toFixed(2)},\n                      ${i[1].toFixed(2)}, ${j[1].toFixed(2)});\nfloat2 q = mul(M, p);   // p.x * column0 + p.y * column1`,
  },
  {
    kind: '2d',
    id: 'trs',
    title: 'Translate, rotate, scale and order',
    hint: 'Change the order with everything else fixed. With T·R·S the object scales first, then turns, then moves.',
    view: { x: [-4, 4], y: [-2.8, 2.8], equal: true },
    params: [
      { k: 'o', label: 'Matrix order', options: orders, v: 0 },
      { k: 'tx', label: 'Translate x', min: -3, max: 3, step: 0.1, v: 1.5 },
      { k: 'ty', label: 'Translate y', min: -2, max: 2, step: 0.1, v: 0.5 },
      { k: 'r', label: 'Rotate', min: -180, max: 180, step: 1, v: 35, unit: '°' },
      { k: 'sx', label: 'Scale x', min: -2, max: 2, step: 0.1, v: 1.2 },
      { k: 'sy', label: 'Scale y', min: -2, max: 2, step: 0.1, v: 0.8 },
    ],
    draw({ g, p }) {
      const m = trs(p);
      g.axes();
      g.path(F, C.mute, 1.5, { close: true, dash: [5, 4] });
      g.path(
        F.map((v) => ap(m, v)),
        C.a,
        2.5,
        { close: true, fill: C.a + '30' },
      );
      const o = ap(m, [0, 0]);
      g.arrow(o, ap(m, [1, 0]), C.x, '', 3);
      g.arrow(o, ap(m, [0, 1]), C.y, '', 3);
      g.dot(o, C.ink, 5, 'pivot');
    },
    tex: (p) => {
      const m = trs(p);
      return `${orders[p.o].replaceAll('·', '\\cdot ')}=\\begin{pmatrix}${m.map((r) => r.map((x) => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2)).join('&')).join('\\\\')}\\end{pmatrix}`;
    },
    readouts: ({ p }) => {
      const o = ap(trs(p), [0, 0]),
        q = ap(trs(p), [1, 1.5]);
      return [
        ['Pivot lands at', `(${fmt(o[0])}, ${fmt(o[1])})`],
        ['Corner (1, 1.5) lands at', `(${fmt(q[0])}, ${fmt(q[1])})`],
      ];
    },
    graph: ['Position(Object) > Multiply(scale) > Rotate About Axis > Add(offset) > out: world-like position'],
    hlsl: () =>
      `float4 world = mul(UNITY_MATRIX_M, float4(positionOS, 1.0)); // w = 1: point, translates\nfloat3 dir   = mul((float3x3)UNITY_MATRIX_M, dirOS);         // w = 0: direction, does not`,
  },
  {
    kind: '3d',
    id: 'spaces',
    title: 'One vertex through every space',
    tall: true,
    hint: 'Move the object and the camera. The readout follows the marked vertex from object space to a pixel. Drag to orbit the scene.',
    params: [
      { k: 'ox', label: 'Object x', min: -2, max: 2, step: 0.05, v: 0.6 },
      { k: 'rot', label: 'Object rotation', min: 0, max: 360, step: 1, v: 30, unit: '°' },
      { k: 'cz', label: 'Camera distance', min: 1.5, max: 5, step: 0.05, v: 3 },
      { k: 'fov', label: 'Vertical field of view', min: 20, max: 100, step: 1, v: 50, unit: '°' },
    ],
    setup({ THREE, scene, kit, camera }) {
      camera.position.set(8, 5, 8.5);
      kit.grid(scene, 10, -0.5);
      kit.lights(scene);
      const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#4b4470' }));
      cube.add(
        new THREE.LineSegments(new THREE.EdgesGeometry(cube.geometry), new THREE.LineBasicMaterial({ color: C.a })),
      );
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07), new THREE.MeshBasicMaterial({ color: C.hot }));
      dot.position.set(0.5, 0.5, 0.5);
      cube.add(dot);
      scene.add(cube);
      const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 7),
        hp = new THREE.CameraHelper(cam);
      scene.add(hp);
      const tag = kit.label(scene, 'camera', C.b);
      const ray = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: C.hot }),
      );
      ray.frustumCulled = false;
      scene.add(ray);
      return (p) => {
        cube.position.x = p.ox;
        cube.rotation.y = p.rot * DEG;
        cam.position.set(0, 0, p.cz);
        cam.fov = p.fov;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        cube.updateMatrixWorld();
        hp.update();
        tag.position.set(0, 0.45, p.cz);
        const w = dot.getWorldPosition(new THREE.Vector3());
        ray.geometry.setFromPoints([cam.position.clone(), w]);
      };
    },
    readouts: ({ p }) => {
      const a = p.rot * DEG,
        w = [0.5 * Math.cos(a) + 0.5 * Math.sin(a) + p.ox, 0.5, -0.5 * Math.sin(a) + 0.5 * Math.cos(a)],
        v = [w[0], w[1], w[2] - p.cz],
        P = proj(p.fov, 16 / 9, 0.5, 7),
        c = [P.a * v[0], P.k * v[1], P.z(v[2]), -v[2]],
        n = c.map((q) => q / c[3]);
      const t = (q: number[]) => `(${q.map((x) => fmt(x)).join(', ')})`;
      return [
        ['Object', '(0.50, 0.50, 0.50)'],
        ['World', t(w)],
        ['View', t(v)],
        ['Clip', t(c)],
        ['NDC = clip / w', t(n.slice(0, 3))],
        ['Pixel at 1920×1080', `(${Math.round((n[0] * 0.5 + 0.5) * 1920)}, ${Math.round((0.5 - n[1] * 0.5) * 1080)})`],
        ['On screen', Math.abs(n[0]) <= 1 && Math.abs(n[1]) <= 1 && c[3] > 0.5 ? 'yes' : 'no, clipped'],
      ];
    },
    tex: '\\mathbf p_{\\text{clip}} = P\\,V\\,M\\,\\mathbf p_{\\text{object}} \\qquad \\mathbf p_{\\text{NDC}} = \\frac{\\mathbf p_{\\text{clip}}.xyz}{\\mathbf p_{\\text{clip}}.w}',
    graph: ['Position(Object) > Transform(Object to World) > Transform(World to View) > out: view position'],
    hlsl: () =>
      `float3 positionWS = TransformObjectToWorld(positionOS);\nfloat3 positionVS = TransformWorldToView(positionWS);\nfloat4 positionCS = TransformWorldToHClip(positionWS);\nfloat2 ndc = positionCS.xy / positionCS.w;   // the hardware does this divide for you`,
  },
];
