import { C } from '../engine/palette';
import type { Demo } from '../engine/types';
import { DEG, fmt, norm, type V2 } from '../lib/vmath';

export const geometry: Demo[] = [
  {
    kind: '2d',
    id: 'unit-circle',
    title: 'Unit circle',
    hint: 'Drag the point around the circle. Cosine is its x, sine is its y, tangent is the slope of the line.',
    view: { x: [-1.6, 4.8], y: [-1.6, 1.6], equal: true },
    params: [{ k: 'tan', label: 'Show tangent', toggle: true, v: 1 }],
    handles: [
      {
        k: 'P',
        at: [Math.cos(0.7), Math.sin(0.7)],
        label: 'point on the circle',
        color: C.ink,
        snap: (v) => {
          const n = norm(v);
          return n[0] || n[1] ? n : [1, 0];
        },
      },
    ],
    draw({ g, p, h: { P } }) {
      const a = (Math.atan2(P[1], P[0]) + 2 * Math.PI) % (2 * Math.PI),
        t = Math.tan(a),
        X = (q: number) => 1.75 + (q / (2 * Math.PI)) * 2.9;
      g.seg([-1.5, 0], [1.5, 0], C.axis, 1);
      g.seg([0, -1.5], [0, 1.5], C.axis, 1);
      g.circle([0, 0], 1, C.mute, 1.5);
      if (p.tan && Math.abs(t) < 40) {
        g.seg([1, 0], [1, t], C.r, 3);
        g.seg([0, 0], [1, t], C.r + '66', 1, [4, 4]);
        if (Math.abs(t) < 1.4) g.text('tan', [1.06, t / 2], C.r);
      }
      g.arc([0, 0], 0.25, 0, a, C.ink, 2);
      g.seg([0, 0], P, C.ink, 2);
      g.seg([0, 0], [P[0], 0], C.a, 4);
      g.seg([P[0], 0], P, C.b, 4);
      g.text('cos', [P[0] / 2, 0], C.a, 'center', 13, P[1] > 0 ? 14 : -14);
      g.text('sin', P[0] > 0 ? [P[0] - 0.05, P[1] / 2] : [P[0] + 0.05, P[1] / 2], C.b, P[0] > 0 ? 'right' : 'left');
      g.seg([1.75, 0], [4.65, 0], C.axis, 1);
      const w = (f: (q: number) => number): V2[] =>
        Array.from({ length: 97 }, (_, i) => [X((i / 96) * 2 * Math.PI), f((i / 96) * 2 * Math.PI)]);
      g.path(w(Math.sin), C.b, 2);
      g.path(w(Math.cos), C.a, 2);
      g.seg([X(a), -1.2], [X(a), 1.2], C.ink, 1, [4, 4]);
      g.dot([X(a), P[1]], C.b, 5);
      g.dot([X(a), P[0]], C.a, 5);
      ['0', 'π/2', 'π', '3π/2', '2π'].forEach((s, i) => g.text(s, [X((i * Math.PI) / 2), -1.35], C.mute, 'center', 13));
    },
    readouts: ({ h: { P } }) => {
      const a = (Math.atan2(P[1], P[0]) + 2 * Math.PI) % (2 * Math.PI);
      return [
        ['Degrees', fmt(a / DEG, 1) + '°'],
        ['Radians', `${fmt(a, 3)} = ${fmt(a / Math.PI, 2)}π`],
        ['sin', fmt(P[1], 3)],
        ['cos', fmt(P[0], 3)],
        ['tan', Math.abs(P[0]) < 0.01 ? 'undefined' : fmt(P[1] / P[0], 3)],
      ];
    },
    tex: '\\sin^2\\theta + \\cos^2\\theta = 1 \\qquad \\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta}',
    graph: ['Time > Multiply(speed) > Sine > out: y', 'Time > Multiply(speed) > Cosine > out: x'],
    hlsl: () => `float a = _Time.y * _Speed;            // radians\nfloat2 offset = float2(cos(a), sin(a)) * _Radius;`,
  },
  {
    kind: '2d',
    id: 'orbit',
    title: 'Circular motion',
    hint: 'Particles on a circle, spaced evenly in angle. Add a radial wobble or a climb to turn a ring into a portal or a tornado.',
    view: { x: [-3.2, 3.2], y: [-2.2, 2.2], equal: true },
    animated: true,
    tags: ['lab'],
    params: [
      { k: 'n', label: 'Particles', min: 1, max: 60, step: 1, v: 14 },
      { k: 'r', label: 'Radius', min: 0.2, max: 2, step: 0.05, v: 1.4 },
      { k: 'w', label: 'Angular speed', min: -6, max: 6, step: 0.1, v: 1.5, unit: ' rad/s' },
      { k: 'wob', label: 'Radius wobble', min: 0, max: 1, step: 0.05, v: 0.2 },
      { k: 'lobes', label: 'Wobble lobes', min: 1, max: 9, step: 1, v: 3 },
      { k: 'ph', label: 'Phase spread', min: 0, max: 1, step: 0.01, v: 1 },
    ],
    draw({ g, p, t }) {
      const at = (i: number, dt = 0): V2 => {
        const ph = (i / p.n) * 2 * Math.PI * p.ph,
          a = (t - dt) * p.w + ph,
          r = p.r * (1 + p.wob * Math.sin(p.lobes * ph + (t - dt) * 2));
        return [r * Math.cos(a), r * Math.sin(a)];
      };
      g.axes({ labels: false });
      g.circle([0, 0], p.r, C.axis, 1, '', [4, 5]);
      for (let i = 0; i < p.n; i++) {
        for (let k = 14; k > 0; k--) g.dot(at(i, k * 0.018), C.b + '22', 3.5 * (1 - k / 16) + 1);
        g.dot(at(i), i ? C.a : C.ink, 5);
      }
      const a = at(0);
      g.seg([0, 0], a, C.ink + '66', 1);
    },
    tex: '\\mathbf{p}_i(t) = r\\begin{pmatrix}\\cos(\\omega t + \\varphi_i)\\\\ \\sin(\\omega t + \\varphi_i)\\end{pmatrix}\\qquad \\varphi_i = \\frac{2\\pi i}{N}',
    readouts: ({ p }) => [
      ['One turn takes', p.w ? fmt((2 * Math.PI) / Math.abs(p.w)) + ' s' : 'forever'],
      ['Linear speed ωr', fmt(Math.abs(p.w) * p.r) + ' units/s'],
    ],
    hlsl: () =>
      `float phase = TWO_PI * particleId / _Count;\nfloat a = _Time.y * _Speed + phase;\nfloat r = _Radius * (1.0 + _Wobble * sin(_Lobes * phase + _Time.y * 2.0));\npositionOS.xy = r * float2(cos(a), sin(a));`,
  },
  {
    kind: 'shader',
    id: 'radial',
    title: 'Distance as a mask',
    hint: 'Drag the centre. Every pixel measures its distance to it; the profile below shows the mask along a line through the centre.',
    view: { x: [0, 1], y: [0, 1] },
    handles: [{ k: 'Center', at: [0.5, 0.55], label: 'centre', color: C.ink }],
    params: [
      { k: 'Radius', label: 'Radius', min: 0.02, max: 0.6, step: 0.01, v: 0.32 },
      { k: 'Soft', label: 'Softness', min: 0.005, max: 0.5, step: 0.005, v: 0.2 },
      { k: 'Ring', label: 'Ring width (0 is a disc)', min: 0, max: 0.2, step: 0.005, v: 0 },
      { k: 'Mode', label: 'Distance', options: ['Euclidean', 'Manhattan', 'Chebyshev'], v: 0 },
    ],
    hlsl: `float4 frag(float2 uv)
{
    float2 d = uv - _Center;
    d.x *= _Aspect;                              // screen is wider than tall
    float dist = length(d);                      // sqrt(x*x + y*y)
    if (_Mode == 1.0) dist = abs(d.x) + abs(d.y);
    if (_Mode == 2.0) dist = max(abs(d.x), abs(d.y));
    if (_Ring > 0.0) dist = abs(dist - _Radius) + _Radius - _Ring;
    float mask = 1.0 - smoothstep(_Radius - _Soft, _Radius, dist);
    float3 col = lerp(float3(0.06, 0.06, 0.08), float3(0.21, 0.84, 0.92), mask);
    return float4(col, 1.0);
}`,
    overlay({ g, p, h: { Center: c } }) {
      const r = p.Radius / (g.w / g.h);
      g.seg(c, [c[0] + r, c[1]], C.ink, 2, [5, 4]);
      g.text(`r = ${p.Radius.toFixed(2)}`, [c[0] + r / 2, c[1]], C.ink, 'center', 13, 16);
    },
    tex: 'd = \\sqrt{(x-c_x)^2 + (y-c_y)^2} \\qquad m = 1 - \\mathrm{smoothstep}(r-s,\\, r,\\, d)',
    graph: ['UV > Subtract(center) > Length > Smoothstep(r - s, r) > One Minus > out: mask'],
  },
  {
    kind: 'shader',
    id: 'polar',
    title: 'Polar pattern generator',
    animated: true,
    hint: 'Angle and radius replace x and y. Add arms, then twist them by making the angle depend on the radius.',
    params: [
      { k: 'Arms', label: 'Arms', min: 1, max: 16, step: 1, v: 5 },
      { k: 'Twist', label: 'Twist', min: -20, max: 20, step: 0.5, v: 7 },
      { k: 'Rings', label: 'Rings', min: 0, max: 20, step: 1, v: 0 },
      { k: 'Sharp', label: 'Sharpness', min: 0.5, max: 12, step: 0.5, v: 2 },
      { k: 'Speed', label: 'Spin', min: -4, max: 4, step: 0.1, v: 1 },
    ],
    hlsl: `float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float r = length(p);
    float a = atan2(p.y, p.x);                                  // -PI .. PI
    float wave = cos(a * _Arms + r * _Twist + _Rings * r * 6.0 * step(0.5, _Rings) - _Time.y * _Speed);
    float arms = pow(saturate(wave * 0.5 + 0.5), _Sharp);
    float fade = smoothstep(0.5, 0.05, r);
    float3 col = lerp(float3(0.36, 0.25, 0.95), float3(0.35, 0.95, 1.0), arms) * arms * fade * 1.4;
    col += 0.9 * exp(-r * 22.0);                                // hot core
    return float4(col + 0.05, 1.0);
}`,
    tex: 'r = \\sqrt{x^2+y^2} \\qquad \\theta = \\operatorname{atan2}(y, x) \\qquad m = \\cos(n\\theta + k r - \\omega t)',
    graph: [
      'UV > Polar Coordinates(center .5) > Split > out: r, angle 0..1',
      'angle > Multiply(arms × 2π) > Add(r × twist) > Cosine > Remap(-1..1 to 0..1) > Power(sharp) > out: arms',
    ],
  },
  {
    kind: 'shader',
    id: 'swirl',
    title: 'Rotation and swirl',
    hint: 'Rotating the UVs turns the picture the opposite way. Let the angle fade with radius to get a swirl.',
    params: [
      { k: 'Angle', label: 'Angle', min: -180, max: 180, step: 1, v: 25, unit: '°' },
      { k: 'Swirl', label: 'Swirl strength', min: -12, max: 12, step: 0.1, v: 5, unit: ' rad' },
      { k: 'Radius', label: 'Swirl radius', min: 0.1, max: 0.9, step: 0.01, v: 0.5 },
      { k: 'Cells', label: 'Checker cells', min: 2, max: 16, step: 1, v: 8 },
    ],
    hlsl: `float2 rotate(float2 p, float a)
{
    float s = sin(a), c = cos(a);
    return mul(float2x2(c, -s, s, c), p);
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);               // pivot at the centre
    float falloff = saturate(1.0 - length(p) / _Radius);
    p = rotate(p, radians(_Angle) + _Swirl * falloff * falloff);
    float2 g = p * _Cells;
    float checker = fmod(abs(floor(g.x) + floor(g.y)), 2.0);
    float3 col = lerp(float3(0.10, 0.10, 0.15), float3(0.55, 0.45, 1.0), checker);
    float2 w = fwidth(g);
    float axis = max(1.0 - smoothstep(0.0, 2.0 * w.x, abs(g.x)), 1.0 - smoothstep(0.0, 2.0 * w.y, abs(g.y)));
    return float4(lerp(col, float3(0.21, 0.84, 0.92), axis), 1.0);
}`,
    tex: (p) => {
      const a = p.Angle * DEG;
      return `\\begin{pmatrix}x'\\\\y'\\end{pmatrix}=\\begin{pmatrix}\\cos\\theta&-\\sin\\theta\\\\ \\sin\\theta&\\cos\\theta\\end{pmatrix}\\begin{pmatrix}x\\\\y\\end{pmatrix}\\quad\\begin{aligned}\\cos\\theta&=${Math.cos(a).toFixed(2)}\\\\ \\sin\\theta&=${Math.sin(a).toFixed(2)}\\end{aligned}`;
    },
    graph: [
      'UV > Rotate(center .5, angle) > Checkerboard > out: rotated',
      'UV > Twirl(center .5, strength) > Checkerboard > out: swirled',
    ],
  },
  {
    kind: '3d',
    id: 'spherical',
    title: 'Spherical emission',
    hint: 'Two angles and a radius place each particle. Compare naive sampling, which crowds the poles, with uniform sampling. Drag to orbit.',
    params: [
      { k: 'th', label: 'Azimuth θ', min: 0, max: 360, step: 1, v: 40, unit: '°' },
      { k: 'ph', label: 'Polar angle φ', min: 0, max: 180, step: 1, v: 55, unit: '°' },
      { k: 'r', label: 'Radius', min: 0.4, max: 2, step: 0.05, v: 1.6 },
      { k: 'cone', label: 'Max polar angle', min: 10, max: 180, step: 5, v: 180, unit: '°' },
      { k: 'uni', label: 'Distribution', options: ['Naive', 'Uniform'], v: 1 },
    ],
    setup({ THREE, scene, kit, camera }) {
      camera.position.set(3.6, 2.8, 4.6);
      kit.grid(scene, 6, -2);
      kit.axes(scene, 2.3);
      const N = 900,
        pos = new Float32Array(N * 3),
        geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: C.b, size: 0.045 }));
      pts.frustumCulled = false;
      scene.add(pts);
      const ar = kit.arrow(scene, C.a, 'P'),
        o = new THREE.Vector3(),
        v = new THREE.Vector3();
      const rnd = Array.from({ length: N }, (_, i) => [(i * 0.61803398875) % 1, (i * 0.75487766625 + 0.5) % 1]);
      const put = (r: number, th: number, ph: number) =>
        v.set(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));
      return (p) => {
        const cm = Math.cos(p.cone * DEG);
        rnd.forEach(([a, b], i) => {
          const ph = p.uni ? Math.acos(1 + (cm - 1) * b) : b * p.cone * DEG;
          put(p.r, a * 2 * Math.PI, ph).toArray(pos, i * 3);
        });
        geo.attributes.position.needsUpdate = true;
        ar(o, put(p.r, p.th * DEG, p.ph * DEG));
      };
    },
    readouts: ({ p }) => {
      const a = p.th * DEG,
        b = p.ph * DEG;
      return [
        ['x', fmt(p.r * Math.sin(b) * Math.cos(a))],
        ['y (up)', fmt(p.r * Math.cos(b))],
        ['z', fmt(p.r * Math.sin(b) * Math.sin(a))],
      ];
    },
    tex: '\\begin{aligned}x&=r\\sin\\varphi\\cos\\theta\\\\ y&=r\\cos\\varphi\\\\ z&=r\\sin\\varphi\\sin\\theta\\end{aligned}\\qquad \\varphi=\\arccos\\!\\big(1-u(1-\\cos\\varphi_{\\max})\\big)',
    hlsl: () =>
      `float3 ConeDirection(float2 u, float maxPolar)\n{\n    float theta = TWO_PI * u.x;\n    float y = lerp(1.0, cos(maxPolar), u.y);   // uniform in cos(phi), not in phi\n    float s = sqrt(max(0.0, 1.0 - y * y));\n    return float3(s * cos(theta), y, s * sin(theta));\n}`,
  },
];
