import { C } from '../engine/palette';
import type * as T from 'three';
import type { Demo } from '../engine/types';
import { DEG, cross2, fmt, gnoise, mix2, rot, smoothstep, sub, type V2 } from '../lib/vmath';
import { FBM } from './noise';

export const techart: Demo[] = [
  {
    kind: '3d',
    id: 'vertex',
    title: 'Vertex displacement',
    animated: true,
    tags: ['lab'],
    tall: true,
    hint: 'Same mesh, different offset functions. Keep the original normals and the lighting looks flat: recompute them.',
    params: [
      { k: 'm', label: 'Deformer', options: ['Sine wave', 'Noise', 'Twist', 'Pulse'], v: 0 },
      { k: 'amp', label: 'Amplitude', min: 0, max: 0.8, step: 0.01, v: 0.25 },
      { k: 'fr', label: 'Frequency', min: 0.5, max: 8, step: 0.1, v: 3 },
      { k: 'sp', label: 'Speed', min: 0, max: 5, step: 0.1, v: 2 },
      { k: 'mesh', label: 'Mesh', options: ['Plane', 'Sphere'], v: 0 },
      { k: 'n', label: 'Recompute normals', toggle: true, v: 1 },
      { k: 'w', label: 'Wireframe', toggle: true, v: 0 },
    ],
    setup({ THREE, scene, kit }) {
      kit.grid(scene, 8, -1.6);
      kit.lights(scene);
      const mk = (g: T.BufferGeometry) => {
        const base = g.attributes.position.array.slice() as Float32Array,
          nor = g.attributes.normal.array.slice() as Float32Array,
          mat = new THREE.MeshStandardMaterial({ color: '#8d74f5', roughness: 0.35, side: THREE.DoubleSide }),
          mesh = new THREE.Mesh(g, mat);
        scene.add(mesh);
        return { g, base, nor, mat, mesh };
      };
      const A = mk(new THREE.PlaneGeometry(4, 4, 70, 70).rotateX(-Math.PI / 2)),
        B = mk(new THREE.SphereGeometry(1.25, 72, 48));
      const f = (
        x: number,
        y: number,
        z: number,
        nx: number,
        ny: number,
        nz: number,
        p: any,
        t: number,
      ): [number, number, number] => {
        if (p.m === 2) {
          const a = y * p.amp * 4 * Math.sin(t * p.sp * 0.5) + (p.mesh === 0 ? Math.hypot(x, z) * p.amp * 2 : 0),
            c = Math.cos(a),
            s = Math.sin(a);
          return [x * c - z * s, y, x * s + z * c];
        }
        const q = p.mesh ? x + y * 0.7 + z * 0.4 : x * 0.9 + z * 0.35,
          d =
            p.m === 0
              ? Math.sin(q * p.fr - t * p.sp)
              : p.m === 1
                ? gnoise(x * p.fr * 0.6 + t * p.sp * 0.2, (z + y * 1.7) * p.fr * 0.6, 3) * 1.4
                : Math.max(0, Math.sin(Math.hypot(x, y, z) * p.fr - t * p.sp)) ** 4;
        return [x + nx * d * p.amp, y + ny * d * p.amp, z + nz * d * p.amp];
      };
      return (p, t) => {
        [A, B].forEach((o, i) => {
          o.mesh.visible = p.mesh === i;
          if (!o.mesh.visible) return;
          const P = o.g.attributes.position,
            b = o.base,
            n = o.nor;
          for (let k = 0; k < P.count; k++) {
            const j = k * 3,
              r = f(b[j], b[j + 1], b[j + 2], n[j], n[j + 1], n[j + 2], p, t);
            P.setXYZ(k, ...r);
            if (p.n) {
              const e = 0.01,
                N = new THREE.Vector3(n[j], n[j + 1], n[j + 2]),
                T = new THREE.Vector3(Math.abs(N.y) < 0.9 ? 0 : 1, Math.abs(N.y) < 0.9 ? 1 : 0, 0).cross(N).normalize(),
                Bt = N.clone().cross(T),
                at = (D: any) => {
                  let x = b[j] + D.x * e,
                    y = b[j + 1] + D.y * e,
                    z = b[j + 2] + D.z * e;
                  return new THREE.Vector3(...f(x, y, z, N.x, N.y, N.z, p, t));
                },
                c = new THREE.Vector3(...r);
              const R = at(T).sub(c).cross(at(Bt).sub(c)).normalize();
              o.g.attributes.normal.setXYZ(k, R.x, R.y, R.z);
            } else o.g.attributes.normal.setXYZ(k, n[j], n[j + 1], n[j + 2]);
          }
          P.needsUpdate = true;
          o.g.attributes.normal.needsUpdate = true;
          o.mat.wireframe = !!p.w;
        });
      };
    },
    tex: "\\mathbf p'=\\mathbf p+\\mathbf N\\,A\\sin(k\\,\\mathbf p\\cdot\\mathbf d-\\omega t)\\qquad \\mathbf N'=\\mathrm{normalize}(\\mathbf T'\\times\\mathbf B')",
    graph: [
      'Position(Object) > Dot Product(direction) > Multiply(freq) > Add(time × speed) > Sine > Multiply(amp) > Multiply(Normal) > Add(Position) > out: Vertex Position',
    ],
    hlsl: () =>
      `float3 displace(float3 p, float3 n) { return p + n * _Amp * sin(dot(p, _Dir) * _Freq - _Time.y * _Speed); }\n\nfloat3 p  = displace(posOS, nrmOS);\nfloat3 pT = displace(posOS + tanOS * 0.01, nrmOS);     // two close neighbours\nfloat3 pB = displace(posOS + bitOS * 0.01, nrmOS);\nfloat3 newNormal = normalize(cross(pT - p, pB - p));   // follows the new surface`,
  },
  {
    kind: '2d',
    id: 'skinning',
    title: 'Two-bone skinning',
    hint: 'Bend the elbow. Each vertex blends where both bones would put it. At sharp angles the blend collapses: the candy-wrapper problem.',
    view: { x: [-3.2, 3.2], y: [-1.4, 2.6], equal: true },
    params: [
      { k: 'a', label: 'Elbow angle', min: -10, max: 175, step: 1, v: 70, unit: '°' },
      { k: 'w', label: 'Weight blend width', min: 0.02, max: 2, step: 0.02, v: 0.8 },
      { k: 'm', label: 'Method', options: ['Linear blend', 'Blend the angle'], v: 0 },
      { k: 's', label: 'Show both bone results', toggle: true, v: 0 },
    ],
    draw({ g, p }) {
      const N = 32,
        r = 0.42,
        a = p.a * DEG,
        w = (x: number) => smoothstep(-p.w / 2 - 1e-4, p.w / 2, x),
        sk = (v: V2): V2 => (p.m ? rot(v, a * w(v[0])) : mix2(v, rot(v, a), w(v[0]))),
        X = (i: number) => -2.4 + (4.8 * i) / N;
      for (let i = 0; i < N; i++) {
        const x0 = X(i),
          x1 = X(i + 1),
          k = w((x0 + x1) / 2),
          c = `rgb(${Math.round(53 + 116 * k)},${Math.round(214 - 79 * k)},${Math.round(234 + 21 * k)})`;
        const Q: V2[] = [
          [x0, -r],
          [x1, -r],
          [x1, r],
          [x0, r],
        ];
        if (p.s) {
          g.path(Q, C.a + '44', 1, { close: true });
          g.path(
            Q.map((v) => rot(v, a)),
            C.b + '44',
            1,
            { close: true },
          );
        }
        g.path(Q.map(sk), c, 1.5, { close: true, fill: c.replace('rgb', 'rgba').replace(')', ',.28)') });
      }
      g.seg([-2.4, 0], [0, 0], C.ink, 4);
      g.seg([0, 0], rot([2.4, 0], a), C.ink, 4);
      g.dot([0, 0], C.ink, 7);
      g.text('bone 0', [-1.8, -0.75], C.a, 'center', 14);
      const q = rot([1.9, -0.8], a);
      g.text('bone 1', q, C.b, 'center', 14);
    },
    readouts: ({ p }) => {
      const t = Math.cos((p.a * DEG) / 2);
      return [
        ['Width left at the joint', p.m ? '100%' : fmt(Math.abs(t) * 100, 0) + '%'],
        ['Weights at the joint', '0.50 + 0.50 = 1'],
      ];
    },
    tex: "\\mathbf v'=\\sum_{i} w_i\\,(M_i\\,B_i^{-1})\\,\\mathbf v\\qquad\\sum_i w_i=1",
    hlsl: () =>
      `float4x4 skin = _Bones[idx.x] * weight.x + _Bones[idx.y] * weight.y\n              + _Bones[idx.z] * weight.z + _Bones[idx.w] * weight.w;\nfloat3 posWS = mul(skin, float4(positionOS, 1.0)).xyz;`,
  },
  {
    kind: '2d',
    id: 'barycentric',
    title: 'Barycentric coordinates',
    hint: 'Drag P. The three sub-triangle areas are the weights the rasterizer uses to blend vertex colours, UVs and normals.',
    view: { x: [-3.4, 3.4], y: [-2.1, 2.4], equal: true },
    handles: [
      { k: 'A', at: [-2.4, -1.5], label: 'vertex A', color: '#ff7d73' },
      { k: 'B', at: [2.6, -1.2], label: 'vertex B', color: '#35d6ea' },
      { k: 'Cc', at: [0.2, 2], label: 'vertex C', color: '#a987ff' },
      { k: 'P', at: [0.2, -0.3], label: 'point P', color: C.ink },
    ],
    params: [
      { k: 'fill', label: 'Interpolate', options: ['Colour', 'Wire mask', 'Sub-areas'], v: 0 },
      { k: 'line', label: 'Wire width', min: 0.01, max: 0.2, step: 0.005, v: 0.05 },
    ],
    draw({ g, p, h }) {
      const T = [h.A, h.B, h.Cc],
        col = [
          [255, 125, 115],
          [53, 214, 234],
          [169, 135, 255],
        ];
      if (p.fill < 2) {
        const s = 5;
        for (let i = 0; i < g.w; i += s)
          for (let j = 0; j < g.h; j += s) {
            const q: V2 = [g.x0 + ((i + s / 2) / g.w) * (g.x1 - g.x0), g.y1 - ((j + s / 2) / g.h) * (g.y1 - g.y0)],
              b = bary(q, T);
            if (Math.min(...b) < 0) continue;
            const m = p.fill ? Math.min(...b) < p.line : true;
            g.ctx.fillStyle = m
              ? `rgb(${[0, 1, 2].map((k) => Math.round(0.8 * (b[0] * col[0][k] + b[1] * col[1][k] + b[2] * col[2][k]))).join()})`
              : '#191920';
            g.ctx.fillRect(i, j, s, s);
          }
      } else
        [
          [1, 2],
          [2, 0],
          [0, 1],
        ].forEach(([a, b], k) => g.path([h.P, T[a], T[b]], '', 0, { close: true, fill: `rgba(${col[k].join()},.45)` }));
      g.path(T, C.ink, 2, { close: true });
      T.forEach((v) => g.seg(h.P, v, C.ink + '88', 1));
      ['A', 'B', 'C'].forEach((n, i) => g.text(n, T[i], C.ink, 'center', 15, i === 2 ? -20 : 20));
      g.text('P', h.P, C.ink, 'center', 14, -18);
    },
    readouts: ({ h }) => {
      const b = bary(h.P, [h.A, h.B, h.Cc]);
      return Number.isFinite(b[0])
        ? [
            ['α (A)', fmt(b[0])],
            ['β (B)', fmt(b[1])],
            ['γ (C)', fmt(b[2])],
            ['Sum', fmt(b[0] + b[1] + b[2])],
            ['P is', Math.min(...b) >= 0 ? 'inside' : 'outside: a weight is negative'],
          ]
        : [['Triangle', 'has no area, so no coordinates exist']];
    },
    tex: '\\mathbf P=\\alpha\\mathbf A+\\beta\\mathbf B+\\gamma\\mathbf C,\\quad \\alpha+\\beta+\\gamma=1\\qquad \\alpha=\\frac{\\text{area}(PBC)}{\\text{area}(ABC)}',
    hlsl: () =>
      `// bary arrives from a geometry stage or baked vertex colours: (1,0,0) (0,1,0) (0,0,1)\nfloat m = min(bary.x, min(bary.y, bary.z));\nfloat w = fwidth(m);\nfloat wire = 1.0 - smoothstep(_Width, _Width + w, m);`,
  },
  {
    kind: '3d',
    id: 'meshgen',
    title: 'Mesh generator',
    animated: true,
    tall: true,
    hint: 'A grid of (u, v) values pushed through a formula becomes a mesh. Lower the segments to see the triangles; watch vertex and index counts.',
    params: [
      { k: 's', label: 'Surface', options: ['Torus', 'Helix ribbon', 'Shockwave ring', 'Blade arc'], v: 1 },
      { k: 'u', label: 'Segments along', min: 3, max: 160, step: 1, v: 64 },
      { k: 'v', label: 'Segments across', min: 1, max: 32, step: 1, v: 6 },
      { k: 'w', label: 'Width', min: 0.05, max: 1, step: 0.01, v: 0.35 },
      { k: 't', label: 'Turns or arc', min: 0.1, max: 5, step: 0.1, v: 2.5 },
      { k: 'grow', label: 'Draw-on', min: 0, max: 1, step: 0.01, v: 1 },
      { k: 'wire', label: 'Wireframe', toggle: true, v: 1 },
    ],
    setup({ THREE, scene, kit }) {
      kit.grid(scene, 8, -1.5);
      kit.lights(scene);
      const geo = new THREE.BufferGeometry(),
        root = new THREE.Group(),
        mesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }),
        ),
        wire = new THREE.Mesh(
          geo,
          new THREE.MeshBasicMaterial({ color: '#0c0c10', wireframe: true, transparent: true, opacity: 0.55 }),
        );
      root.add(mesh, wire);
      scene.add(root);
      let key = '';
      return (p, t) => {
        root.rotation.y = t * 0.25;
        wire.visible = !!p.wire;
        const k = JSON.stringify(p);
        if (k === key) return;
        key = k;
        const P: number[] = [],
          col: number[] = [],
          I: number[] = [];
        for (let i = 0; i <= p.u; i++)
          for (let j = 0; j <= p.v; j++) {
            const u = (i / p.u) * p.grow,
              v = j / p.v;
            const a = u * 2 * Math.PI;
            let q: number[];
            if (p.s === 0) {
              const b = v * 2 * Math.PI,
                R = 1.4,
                r = p.w;
              q = [(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.sin(a)];
            } else if (p.s === 1) {
              const c = a * p.t,
                w = (v - 0.5) * p.w * Math.sin(Math.PI * u);
              q = [1.2 * Math.cos(c), u * 2.6 - 1.3 + w, 1.2 * Math.sin(c)];
            } else if (p.s === 2) {
              const r = 1.8 - p.w * v;
              q = [r * Math.cos(a), 0.25 * Math.sin(v * Math.PI), r * Math.sin(a)];
            } else {
              const b = a * Math.min(1, p.t / 2.5) - 1,
                r = 1.7 - v * p.w * 2 * Math.sin(Math.PI * Math.min(1, u));
              q = [r * Math.cos(b), r * Math.sin(b), 0];
            }
            P.push(...q);
            col.push(0.2 + 0.5 * v, 0.75 - 0.35 * v, 0.95);
          }
        for (let i = 0; i < p.u; i++)
          for (let j = 0; j < p.v; j++) {
            const a = i * (p.v + 1) + j,
              b = a + p.v + 1;
            I.push(a, b, a + 1, a + 1, b, b + 1);
          }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        geo.setIndex(I);
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
      };
    },
    readouts: ({ p }) => {
      const v = (p.u + 1) * (p.v + 1),
        t = p.u * p.v * 2;
      return [
        ['Vertices (u+1)(v+1)', String(v)],
        ['Triangles 2uv', String(t)],
        ['Indices 6uv', String(t * 3)],
      ];
    },
    tex: '\\mathbf p(u,v)=\\mathbf c(u)+w\\,(v-\\tfrac12)\\,\\mathbf s(u)\\qquad \\text{index}(i,j)=i\\,(V+1)+j',
  },
  {
    kind: '2d',
    id: 'precision',
    title: 'When floats run out of digits',
    hint: 'A smooth sine fed by a huge time value. The curve turns into stairs because neighbouring floats are too far apart.',
    view: { x: [0, 2], y: [-1.5, 1.5] },
    params: [
      { k: 'b', label: 'Format', options: ['half (10 bits)', 'float (23 bits)'], v: 0 },
      { k: 'e', label: 'Time value, 2ⁿ seconds', min: 0, max: 24, step: 1, v: 6 },
      { k: 'fix', label: 'Wrap time first', toggle: true, v: 0 },
    ],
    draw({ g, p }) {
      const step = ulp(p),
        q = (x: number) => {
          const b = 2 ** p.e;
          return p.fix ? x : Math.round((b + x) / step) * step - b;
        };
      g.axes({ xl: 'seconds since then' });
      g.fn((x) => Math.sin(2 * Math.PI * x), C.mute, 1.5, [5, 5]);
      const over = p.b === 0 && p.e >= 16 && !p.fix;
      if (over) {
        g.text('half cannot store values above 65504', [1, 0.3], C.hot, 'center', 15);
        return;
      }
      g.fn((x) => Math.sin(2 * Math.PI * q(x)), p.fix ? C.a : C.r, 3);
      if (step > 0.01 && !p.fix) for (let x = 0; x <= 2; x += step) g.seg([x, -1.4], [x, -1.25], C.b, 1.5);
    },
    readouts: ({ p }) => [
      ['Time value', (2 ** p.e).toLocaleString('en-US') + ' s'],
      ['That is', 2 ** p.e < 3600 ? fmt(2 ** p.e / 60, 1) + ' min' : fmt(2 ** p.e / 3600, 1) + ' h'],
      [
        'Gap between neighbours',
        p.fix ? 'tiny: time stays small' : ulp(p) >= 0.001 ? fmt(ulp(p), 4) + ' s' : ulp(p).toExponential(1) + ' s',
      ],
    ],
    tex: (p) => `\\text{gap}=2^{\\lfloor\\log_2|x|\\rfloor-${p.b ? 23 : 10}}`,
    hlsl: () =>
      `// C#: keep the phase small before it reaches the GPU\n// phase = Mathf.Repeat(phase + speed * Time.deltaTime, 1f);\nfloat wave = sin(_Phase * TWO_PI);      // float, never half, for time and world position`,
  },
];
function ulp(p: Record<string, number>) {
  return 2 ** (p.e - (p.b ? 23 : 10));
}
function bary(q: V2, [a, b, c]: V2[]) {
  const d = cross2(sub(b, a), sub(c, a));
  if (Math.abs(d) < 1e-9) return [NaN, NaN, NaN];
  return [cross2(sub(b, q), sub(c, q)) / d, cross2(sub(c, q), sub(a, q)) / d, cross2(sub(a, q), sub(b, q)) / d];
}

export const lab: Demo[] = [
  {
    kind: 'shader',
    id: 'combiner',
    title: 'Effect combiner',
    animated: true,
    tall: true,
    tags: ['lab'],
    hint: 'Stack the maths from the whole course: shape, distort, erode, colour. The code below always matches the sliders.',
    params: [
      { k: 'Shape', label: '1. Shape', options: ['Disc', 'Ring', 'Hexagon', 'Star'], v: 1 },
      { k: 'Size', label: 'Size', min: 0.05, max: 0.45, step: 0.005, v: 0.28 },
      { k: 'Thick', label: 'Softness / thickness', min: 0.01, max: 0.3, step: 0.005, v: 0.09 },
      { k: 'Wave', label: '2. Wave distortion', min: 0, max: 0.1, step: 0.002, v: 0.012 },
      { k: 'Lobes', label: 'Wave lobes', min: 1, max: 16, step: 1, v: 6 },
      { k: 'Swirl', label: 'Swirl', min: -8, max: 8, step: 0.1, v: 1.5 },
      { k: 'NFreq', label: '3. Noise frequency', min: 1, max: 20, step: 0.5, v: 6 },
      { k: 'NAmt', label: 'Noise amount', min: 0, max: 2, step: 0.05, v: 0.9 },
      { k: 'Flow', label: 'Outward flow', min: -2, max: 2, step: 0.05, v: 0.4 },
      { k: 'Dissolve', label: '4. Dissolve', min: 0, max: 1, step: 0.01, v: 0.15 },
      { k: 'Hue', label: '5. Palette shift', min: 0, max: 1, step: 0.01, v: 0.8 },
      { k: 'Gain', label: 'Brightness', min: 0.2, max: 4, step: 0.05, v: 1.6 },
    ],
    hlsl: `${FBM}
float3 palette(float t, float shift)
{
    return 0.5 + 0.5 * cos(TAU * (shift - 0.22 * saturate(t) - float3(0.0, 0.3333, 0.6667)));   // hue slides as t rises
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float r = length(p), a = atan2(p.y, p.x);
    // 2. distort: swirl the angle, ripple the radius
    a += _Swirl * saturate(1.0 - r * 2.0);
    float rr = r + _Wave * sin(a * _Lobes + _Time.y * 3.0);
    float2 q = rr * float2(cos(a), sin(a));
    // 1. shape: signed distance
    float d = rr - _Size;
    if (_Shape == 1.0) d = abs(d);
    if (_Shape == 2.0) { float2 h = abs(q); d = max(h.x * 0.866025 + h.y * 0.5, h.y) - _Size; }
    if (_Shape == 3.0) d = rr - _Size * (0.7 + 0.3 * cos(a * 5.0));
    float mask = smoothstep(_Thick, 0.0, d);
    // 3. noise, flowing outward in polar space
    float n = fbm(normalize(q + 0.0001) * 1.2 * _NFreq * 0.3 + q * _NFreq - normalize(q + 0.0001) * _Time.y * _Flow * 2.0, 4.0, 0.5, 2.0, 5.0) * 0.5 + 0.5;
    float v = mask * lerp(1.0, n * 1.6, saturate(_NAmt)) * (1.0 + max(0.0, _NAmt - 1.0) * n);
    // 4. dissolve: threshold the noise, light the edge
    float cut = n - lerp(0.05, 0.95, _Dissolve);
    float keep = smoothstep(0.0, 0.03, cut), edge = keep * (1.0 - smoothstep(0.03, 0.12, cut)) * step(0.001, _Dissolve);
    // 5. colour
    float3 col = (palette(v, _Hue) * v * v + edge * mask * float3(0.9, 0.95, 1.0)) * keep * _Gain;
    return float4(col + float3(0.04, 0.04, 0.06), 1.0);
}`,
    tex: 'c=\\mathrm{palette}(v)\\cdot v^2\\cdot[\\,n>\\tau\\,]\\qquad v=\\mathrm{smoothstep}(w,0,d)\\cdot n',
    graph: [
      'UV > Polar Coordinates > Add(sine ripple) > Subtract(size) > Absolute > out: ring distance',
      'ring distance > Smoothstep(thickness, 0) > Multiply(noise) > out: v',
      'noise > Step(dissolve) > out: alpha clip',
      'v > Sample Gradient > Multiply(v) > out: emission',
    ],
  },
  {
    kind: 'shader',
    id: 'gradients',
    title: 'Gradient generator',
    animated: true,
    tags: ['lab'],
    hint: 'A cosine palette builds an endless gradient from four colours of control. The curves are the three channels.',
    view: { x: [0, 1], y: [0, 1] },
    params: [
      { k: 'Mode', label: 'Mapping', options: ['Linear', 'Radial', 'Angular', 'Noise'], v: 3 },
      { k: 'Bias', label: 'Brightness a', min: 0, max: 1, step: 0.01, v: 0.5 },
      { k: 'Amp', label: 'Contrast b', min: 0, max: 1, step: 0.01, v: 0.5 },
      { k: 'Freq', label: 'Cycles c', min: 0.2, max: 4, step: 0.05, v: 0.8 },
      { k: 'Phase', label: 'Phase d', min: 0, max: 1, step: 0.01, v: 0.6 },
      { k: 'Split', label: 'Channel offset', min: 0, max: 0.5, step: 0.005, v: 0.12 },
      { k: 'Scroll', label: 'Scroll', min: 0, max: 1, step: 0.01, v: 0.08 },
    ],
    hlsl: `${FBM}
float3 palette(float t)                                         // a + b * cos(2 PI (c t + d))
{
    return _Bias + _Amp * cos(TAU * (_Freq * t + _Phase + float3(0.0, 1.0, 2.0) * _Split));
}
float4 frag(float2 uv)
{
    if (uv.y < 0.22) return float4(palette(uv.x), 1.0);         // the raw gradient
    float2 p = (uv - float2(0.5, 0.61)) * float2(_Aspect, 1.0);
    float t = uv.x;
    if (_Mode == 1.0) t = length(p) * 1.6;
    if (_Mode == 2.0) t = atan2(p.y, p.x) / TAU + 0.5;
    if (_Mode == 3.0) t = fbm(p * 3.0 + 4.0, 5.0, 0.5, 2.0, 3.0) * 0.8 + 0.5;
    return float4(palette(t + _Time.y * _Scroll), 1.0);
}`,
    overlay({ g, p }) {
      [C.x, C.y, C.z].forEach((c, i) =>
        g.fn(
          (x) =>
            0.02 +
            0.18 *
              Math.min(1, Math.max(0, p.Bias + p.Amp * Math.cos(2 * Math.PI * (p.Freq * x + p.Phase + i * p.Split)))),
          c,
          2,
        ),
      );
      g.seg([0, 0.22], [1, 0.22], '#000', 2);
    },
    tex: '\\mathbf c(t)=\\mathbf a+\\mathbf b\\,\\cos\\!\\big(2\\pi(\\mathbf c\\,t+\\mathbf d)\\big)',
    graph: [
      'T > Multiply(c) > Add(d) > Multiply(2π) > Cosine > Multiply(b) > Add(a) > out: colour',
      'T > Sample Gradient > out: hand-picked alternative',
    ],
  },
];
