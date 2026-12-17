import { C } from '../engine/palette';
import type { Demo } from '../engine/types';
import { DEG, add, dot, fmt, len, mul, norm, reflect, sub, type V2 } from '../lib/vmath';
import { FBM } from './noise';

const sdScene = (q: V2) => {
  const b: V2 = [Math.abs(q[0] - 2.6) - 0.6, Math.abs(q[1] + 0.5) - 0.8];
  return Math.min(
    len(sub(q, [0.3, 0.9])) - 0.7,
    Math.hypot(Math.max(b[0], 0), Math.max(b[1], 0)) + Math.min(Math.max(b[0], b[1]), 0),
    len(sub(q, [0.4, -1.5])) - 0.55,
  );
};
export const graphics: Demo[] = [
  {
    kind: 'shader',
    id: 'uv',
    title: 'UV playground',
    animated: true,
    tags: ['lab'],
    hint: 'Start with tiling, then mirror, then distort. Red is U and green is V, the same debug view you would use in Unity.',
    params: [
      { k: 'Tile', label: 'Tiling', min: 1, max: 10, step: 0.5, v: 3 },
      { k: 'Off', label: 'Offset', min: 0, max: 1, step: 0.01, v: 0 },
      { k: 'Rot', label: 'Rotation', min: -180, max: 180, step: 1, v: 0, unit: '°' },
      { k: 'Wrap', label: 'Wrap', options: ['Repeat', 'Mirror', 'Clamp'], v: 0 },
      { k: 'Pat', label: 'Pattern', options: ['UV colours', 'Brick', 'Dots', 'Truchet'], v: 0 },
      { k: 'Dist', label: 'Wave distortion', min: 0, max: 0.2, step: 0.005, v: 0 },
      { k: 'Freq', label: 'Distortion frequency', min: 1, max: 30, step: 1, v: 8 },
    ],
    hlsl: `float rnd(float2 c) { return frac(sin(dot(c, float2(127.1, 311.7))) * 43758.5453); }
float4 frag(float2 uv)
{
    float2 p = uv - 0.5;
    p.x *= _Aspect;
    p += _Dist * sin(p.yx * _Freq + _Time.y * 2.0);              // distort BEFORE tiling
    float a = radians(_Rot), s = sin(a), c = cos(a);
    p = mul(float2x2(c, -s, s, c), p) * _Tile + 0.5 + _Off;
    if (_Pat == 1.0) p = float2(p.x + 0.5 * fmod(abs(floor(p.y * 2.0)), 2.0), p.y * 2.0);
    float2 cell = floor(p), f = frac(p);
    if (_Wrap == 1.0) f = abs(frac(p * 0.5) * 2.0 - 1.0);
    if (_Wrap == 2.0) { f = saturate(p); cell = float2(0.0, 0.0); }
    float3 col = float3(f, 0.15);
    if (_Pat == 1.0) { float2 e = min(f, 1.0 - f) * float2(1.0, 0.5); col = lerp(float3(0.10, 0.10, 0.14), float3(0.35, 0.28, 0.7) + rnd(cell) * 0.2, smoothstep(0.02, 0.04, min(e.x, e.y))); }
    if (_Pat == 2.0) col = lerp(float3(0.08, 0.08, 0.12), float3(0.21, 0.84, 0.92), smoothstep(0.02, -0.02, length(f - 0.5) - 0.12 - 0.28 * rnd(cell)));
    if (_Pat == 3.0) { if (rnd(cell) > 0.5) f.x = 1.0 - f.x; float d = min(abs(length(f) - 0.5), abs(length(f - 1.0) - 0.5)); col = lerp(float3(0.65, 0.5, 1.0), float3(0.08, 0.08, 0.12), smoothstep(0.08, 0.11, d)); }
    return float4(col, 1.0);
}`,
    tex: "\\mathbf{uv}'=R_\\theta\\,(\\mathbf{uv}-\\tfrac12)\\cdot s+\\tfrac12+\\mathbf o\\qquad \\text{cell}=\\lfloor \\mathbf{uv}'\\rfloor,\\;\\; \\text{local}=\\mathrm{frac}(\\mathbf{uv}')",
    graph: [
      'UV > Add(sine distortion) > Rotate > Tiling And Offset > Fraction > out: local uv',
      'Tiling And Offset > Floor > Random Range > out: per-tile random',
    ],
  },
  {
    kind: 'shader',
    id: 'filtering',
    title: 'Point, bilinear, trilinear',
    animated: true,
    hint: 'An 8×8 texture, magnified. Bilinear blends four texels; the MIP slider blends two whole levels on top of that.',
    params: [
      { k: 'Filter', label: 'Filter', options: ['Point', 'Bilinear', 'Smooth weights'], v: 1 },
      { k: 'Mip', label: 'MIP level', min: 0, max: 3, step: 0.05, v: 0 },
      { k: 'Tri', label: 'Trilinear (blend MIPs)', toggle: true, v: 1 },
      { k: 'Scale', label: 'Magnification', min: 1, max: 6, step: 0.1, v: 1 },
      { k: 'Texels', label: 'Mark texel centres', toggle: true, v: 1 },
    ],
    hlsl: `float texel(float2 ij, float size)                              // stands in for a stored texture
{
    ij = fmod(ij + size * 8.0, size);
    float sum = 0.0, n = 8.0 / size;                               // a MIP texel averages n x n texels
    for (float y = 0.0; y < n; y++) for (float x = 0.0; x < n; x++)
    {
        float2 q = ij * n + float2(x, y) - 3.5;
        sum += step(length(q), 3.2) * step(2.0, length(q)) + step(abs(q.x) + abs(q.y), 1.0);
    }
    return sum / (n * n);
}
float sampleMip(float2 uv, float mip)
{
    float size = 8.0 / exp2(mip);
    float2 p = uv * size;
    if (_Filter == 0.0) return texel(floor(p), size);
    p -= 0.5;                                                     // texel centres sit at half integers
    float2 i = floor(p), f = p - i;
    if (_Filter == 2.0) f = f * f * (3.0 - 2.0 * f);
    float bottom = lerp(texel(i, size), texel(i + float2(1.0, 0.0), size), f.x);
    float top    = lerp(texel(i + float2(0.0, 1.0), size), texel(i + float2(1.0, 1.0), size), f.x);
    return lerp(bottom, top, f.y);
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0) / _Scale + 0.5;
    float m0 = floor(_Mip), v = sampleMip(p, _Tri == 1.0 ? m0 : floor(_Mip + 0.5));
    if (_Tri == 1.0) v = lerp(v, sampleMip(p, min(m0 + 1.0, 3.0)), _Mip - m0);
    float3 col = lerp(float3(0.08, 0.08, 0.13), float3(0.62, 0.55, 1.0), v);
    float size = 8.0 / exp2(m0);
    float2 c = abs(frac(p * size) - 0.5) / size;
    if (_Texels == 1.0) col = lerp(float3(0.21, 0.84, 0.92), col, smoothstep(0.004, 0.007, length(c) * _Scale));
    return float4(col, 1.0);
}`,
    tex: 'T=\\mathrm{lerp}\\big(\\mathrm{lerp}(t_{00},t_{10},f_x),\\;\\mathrm{lerp}(t_{01},t_{11},f_x),\\;f_y\\big)\\qquad \\text{mip}=\\log_2(\\text{texels per pixel})',
    readouts: ({ p }) => [
      ['Texture reads, bilinear', '4'],
      ['Texture reads, trilinear', '8'],
      ['Size at this MIP', `${8 / 2 ** Math.floor(p.Mip)} × ${8 / 2 ** Math.floor(p.Mip)}`],
    ],
    graph: [
      'UV > Sample Texture 2D(sampler: Trilinear) > out: filtered colour',
      'UV > Sample Texture 2D LOD(lod) > out: chosen MIP',
    ],
  },
  {
    kind: 'shader',
    id: 'aliasing',
    title: 'Aliasing and fwidth',
    animated: true,
    hint: 'Raise the frequency until false patterns appear: each pixel can no longer hold a full stripe. Then turn on the filtered version.',
    params: [
      { k: 'Freq', label: 'Stripe frequency', min: 5, max: 600, step: 5, v: 120 },
      { k: 'AA', label: 'Edge', options: ['Hard step', 'fwidth', 'fwidth + fade'], v: 0 },
      { k: 'Pat', label: 'Pattern', options: ['Receding floor', 'Rings'], v: 0 },
      { k: 'Speed', label: 'Scroll', min: 0, max: 2, step: 0.05, v: 0.2 },
    ],
    hlsl: `float stripes(float x)
{
    float w = fwidth(x);                                  // pattern units covered by one pixel
    float tri = abs(frac(x) * 2.0 - 1.0);                 // 0..1..0 triangle wave
    if (_AA == 0.0) return step(0.5, tri);
    float s = smoothstep(0.5 - w, 0.5 + w, tri);
    return _AA == 1.0 ? s : lerp(s, 0.5, saturate(w * 2.0 - 0.5));   // past Nyquist: settle on the average
}
float4 frag(float2 uv)
{
    float2 p = (uv - float2(0.5, 1.0)) * float2(_Aspect, 1.0);
    float v;
    if (_Pat == 0.0) { float z = 0.12 / max(0.004, 1.02 - uv.y); float2 q = float2(p.x * z, z + _Time.y * _Speed * 0.1); v = abs(stripes(q.x * _Freq * 0.35) - stripes(q.y * _Freq * 0.35)); }
    else { float r = length((uv - 0.5) * float2(_Aspect, 1.0)); v = stripes(r * r * _Freq - _Time.y * _Speed); }
    return float4(lerp(float3(0.08, 0.08, 0.12), float3(0.72, 0.66, 1.0), v), 1.0);
}`,
    tex: 'f_{\\text{sample}} > 2f_{\\max}\\qquad w=\\mathrm{fwidth}(x)=\\left|\\tfrac{\\partial x}{\\partial s_x}\\right|+\\left|\\tfrac{\\partial x}{\\partial s_y}\\right|',
    graph: ['Value > DDXY > out: w', 'Value > Smoothstep(edge - w, edge + w) > out: antialiased edge'],
  },
  {
    kind: 'shader',
    id: 'normalmap',
    title: 'Height to normal to light',
    animated: true,
    hint: 'Drag the light. Strength scales the slope before normalizing. Switch the view to see the familiar blue normal map.',
    view: { x: [0, 1], y: [0, 1] },
    handles: [{ k: 'Light', at: [0.72, 0.75], label: 'light', color: C.ink }],
    params: [
      { k: 'Str', label: 'Strength', min: 0, max: 3, step: 0.05, v: 0.6 },
      { k: 'Freq', label: 'Detail', min: 1, max: 12, step: 0.5, v: 2.5 },
      { k: 'View', label: 'View', options: ['Lit', 'Normal map', 'Height'], v: 0 },
      { k: 'FlipG', label: 'Flip green channel', toggle: true, v: 0 },
      { k: 'Spec', label: 'Specular power', min: 4, max: 200, step: 1, v: 60 },
    ],
    hlsl: `${FBM}
float height(float2 p) { return fbm(p * _Freq, 4.0, 0.5, 2.0, 2.0) * 0.35; }
float4 frag(float2 uv)
{
    float2 p = uv * float2(_Aspect, 1.0);
    const float e = 0.002;
    float dx = (height(p + float2(e, 0.0)) - height(p - float2(e, 0.0))) / (2.0 * e);
    float dy = (height(p + float2(0.0, e)) - height(p - float2(0.0, e))) / (2.0 * e);
    float3 N = normalize(float3(-dx * _Str, -dy * _Str, 1.0));
    if (_FlipG == 1.0) N.y = -N.y;                              // DirectX vs OpenGL convention
    float3 L = normalize(float3((_Light - uv) * float2(_Aspect, 1.0), 0.35));
    float3 H = normalize(L + float3(0.0, 0.0, 1.0));
    float diff = saturate(dot(N, L)), spec = pow(saturate(dot(N, H)), _Spec);
    float3 col = float3(0.30, 0.26, 0.52) * (0.15 + diff) + spec * float3(0.5, 0.9, 1.0) * 0.8;
    if (_View == 1.0) col = N * 0.5 + 0.5;                      // -1..1 packed into 0..1
    if (_View == 2.0) { float h = height(p) * 1.4 + 0.5; col = float3(h, h, h); }
    return float4(col, 1.0);
}`,
    tex: '\\mathbf N=\\mathrm{normalize}\\!\\left(-s\\tfrac{\\partial h}{\\partial u},\\,-s\\tfrac{\\partial h}{\\partial v},\\,1\\right)\\qquad \\mathbf N_{\\text{world}}=N_x\\mathbf T+N_y\\mathbf B+N_z\\mathbf N_{\\text{geo}}',
    graph: [
      'Height > Normal From Height(strength, Tangent) > out: normal TS',
      'Sample Texture 2D(type: Normal) > Normal Strength > out: normal TS',
    ],
  },
  {
    kind: '2d',
    id: 'fresnel',
    title: 'Reflection, refraction, Fresnel',
    hint: 'Drag the incoming ray towards grazing. Reflection takes over; from the dense side it becomes total.',
    view: { x: [-3.4, 5.4], y: [-2.4, 2.4], equal: true },
    handles: [
      {
        k: 'I',
        at: [-1.5, 1.6],
        label: 'ray origin',
        color: C.a,
        snap: (v) => {
          const q = norm([Math.min(v[0], -0.02), Math.max(v[1], 0.02)]);
          return mul(q, 2.1);
        },
      },
    ],
    params: [
      { k: 'n1', label: 'Index above', min: 1, max: 2.5, step: 0.01, v: 1 },
      { k: 'n2', label: 'Index below', min: 1, max: 2.5, step: 0.01, v: 1.5 },
      { k: 'pw', label: 'Rim power', min: 1, max: 10, step: 0.1, v: 5 },
    ],
    draw({ g, p, h: { I } }) {
      g.rect(g.x0, g.y0, 2.9 - g.x0, -g.y0, '#1c2036');
      g.seg([g.x0, 0], [2.9, 0], C.axis, 2);
      g.seg([0, -2], [0, 2], C.mute, 1, [5, 5]);
      const v = norm(mul(I, -1)),
        N: V2 = [0, 1],
        c1 = -dot(v, N),
        eta = p.n1 / p.n2,
        s2 = eta * eta * (1 - c1 * c1),
        R = fr(c1, p.n1, p.n2);
      g.arrow(I, [0, 0], C.a, '', 4);
      g.arrow([0, 0], mul(reflect(v, N), 2.1), C.b, '', 1 + 5 * R);
      g.text(`reflect ${Math.round(R * 100)}%`, mul(reflect(v, N), 1.3), C.b, 'left', 13, -16);
      if (s2 <= 1) {
        const T = add(mul(v, eta), mul(N, eta * c1 - Math.sqrt(1 - s2)));
        g.arrow([0, 0], mul(T, 2.1), C.r, '', 1 + 5 * (1 - R));
        g.text(`refract ${Math.round((1 - R) * 100)}%`, mul(T, 1.5), C.r, 'left', 13, 14);
      } else g.text('total internal reflection', [0.2, -0.5], C.hot);
      const X = (a: number) => 3.2 + (a / 90) * 2,
        Y = (q: number) => -1.6 + q * 3;
      g.seg([3.2, Y(0)], [5.2, Y(0)], C.axis, 1);
      g.seg([3.2, Y(0)], [3.2, Y(1)], C.axis, 1);
      const deg = Array.from({ length: 91 }, (_, i) => i),
        r0 = ((p.n1 - p.n2) / (p.n1 + p.n2)) ** 2;
      g.path(
        deg.map((a) => [X(a), Y(fr(Math.cos(a * DEG), p.n1, p.n2))]),
        C.b,
        2.5,
      );
      g.path(
        deg.map((a) => [X(a), Y(r0 + (1 - r0) * (1 - Math.cos(a * DEG)) ** 5)]),
        C.ink,
        1.5,
        { dash: [5, 4] },
      );
      g.path(
        deg.map((a) => [X(a), Y((1 - Math.cos(a * DEG)) ** p.pw)]),
        C.a,
        1.5,
      );
      const a = Math.acos(Math.min(1, c1)) / DEG;
      g.seg([X(a), Y(0)], [X(a), Y(1)], C.ink + '66', 1);
      g.text('reflectance vs angle', [4.2, Y(1)], C.mute, 'center', 13, -12);
      g.text('exact', [3.28, Y(0.9)], C.b);
      g.text('Schlick (dashed)', [3.28, Y(0.8)], C.ink);
      g.text('artist rim', [3.28, Y(0.7)], C.a);
      g.text('0°', [3.2, Y(0)], C.mute, 'center', 13, 14);
      g.text('90°', [5.2, Y(0)], C.mute, 'center', 13, 14);
    },
    readouts: ({ p, h: { I } }) => {
      const c = norm(I)[1],
        s = (p.n1 / p.n2) * Math.sqrt(1 - c * c);
      return [
        ['Incoming angle', fmt(Math.acos(Math.min(1, c)) / DEG, 1) + '°'],
        ['Refracted angle', s > 1 ? 'none' : fmt(Math.asin(s) / DEG, 1) + '°'],
        ['F0 (head-on)', fmt(((p.n1 - p.n2) / (p.n1 + p.n2)) ** 2, 3)],
        ...(p.n1 > p.n2 ? [['Critical angle', fmt(Math.asin(p.n2 / p.n1) / DEG, 1) + '°'] as [string, string]] : []),
      ];
    },
    tex: 'n_1\\sin\\theta_1=n_2\\sin\\theta_2 \\qquad F\\approx F_0+(1-F_0)(1-\\cos\\theta)^5 \\qquad F_0=\\left(\\tfrac{n_1-n_2}{n_1+n_2}\\right)^2',
    graph: [
      'Fresnel Effect(Normal, View Dir, power) > Multiply(rim colour) > out: emission',
      'Screen Position > Add(normal.xy × strength) > Scene Color > out: refraction',
    ],
    hlsl: () =>
      `float ndv = saturate(dot(normalWS, viewDirWS));\nfloat rim = pow(1.0 - ndv, _Power);                     // artist Fresnel\nfloat F   = _F0 + (1.0 - _F0) * pow(1.0 - ndv, 5.0);    // Schlick\nfloat3 T  = refract(-viewDirWS, normalWS, 1.0 / 1.5);   // zero vector on total reflection`,
  },
  {
    kind: '2d',
    id: 'ray',
    title: 'Ray against plane and sphere',
    hint: 'Drag the origin and the aim point. The discriminant decides between a miss, a graze and two hits.',
    view: { x: [-4, 4], y: [-2.6, 2.6], equal: true },
    handles: [
      { k: 'O', at: [-3, 1.6], label: 'ray origin', color: C.a },
      { k: 'A', at: [-1.4, 1], label: 'ray aim', color: C.b },
      { k: 'S', at: [1, 0.4], label: 'sphere centre', color: C.ink },
    ],
    params: [
      { k: 'r', label: 'Sphere radius', min: 0.2, max: 1.6, step: 0.05, v: 0.9 },
      { k: 'h', label: 'Plane height', min: -2.4, max: 0, step: 0.1, v: -1.6 },
    ],
    draw({ g, p, h: { O, A, S } }) {
      g.rect(g.x0, g.y0, g.x1 - g.x0, p.h - g.y0, '#1b1b22');
      g.seg([g.x0, p.h], [g.x1, p.h], C.axis, 3);
      const { d, b, disc, tp, t0, t1 } = hit(O, A, S, p);
      g.circle(S, p.r, C.ink, 2, '#ffffff0a');
      g.seg(O, add(O, mul(d, 14)), C.a + '66', 1.5, [6, 5]);
      const near = add(O, mul(d, -b));
      g.seg(S, near, C.mute, 1, [3, 4]);
      g.dot(near, C.mute, 4);
      const t = Math.min(...[disc >= 0 && t0 > 0 ? t0 : disc >= 0 && t1 > 0 ? t1 : Infinity, tp > 0 ? tp : Infinity]);
      g.arrow(O, Number.isFinite(t) ? add(O, mul(d, t)) : add(O, mul(d, 8)), C.a, '', 3);
      g.arrow(O, add(O, d), C.b, 'd', 3);
      if (disc >= 0) {
        [t0, t1].forEach((q, i) => {
          if (q > 0) {
            const P = add(O, mul(d, q));
            g.dot(P, i ? C.mute : C.hot, 6, i ? 't₁' : 't₀');
            if (!i) g.arrow(P, add(P, mul(norm(sub(P, S)), 0.8)), C.r, 'N', 3);
          }
        });
      }
      if (tp > 0) g.dot(add(O, mul(d, tp)), C.b, 6, 'plane');
    },
    readouts: ({ p, h }) => {
      const { disc, t0, t1, tp } = hit(h.O, h.A, h.S, p);
      return [
        ['Discriminant', fmt(disc)],
        [
          'Sphere',
          disc < 0
            ? 'miss'
            : t1 < 0
              ? 'behind the ray'
              : t0 < 0
                ? `inside, exits at ${fmt(t1)}`
                : `t = ${fmt(t0)} and ${fmt(t1)}`,
        ],
        ['Plane', tp > 0 ? `t = ${fmt(tp)}` : 'never hit'],
      ];
    },
    tex: 't_{\\text{plane}}=\\frac{(\\mathbf Q-\\mathbf O)\\cdot\\mathbf N}{\\mathbf d\\cdot\\mathbf N}\\qquad t_{\\text{sphere}}=-b\\pm\\sqrt{b^2-c},\\quad b=\\mathbf d\\cdot(\\mathbf O-\\mathbf S)',
    hlsl: () =>
      `float2 raySphere(float3 ro, float3 rd, float3 c, float r)   // returns (enter, exit), or -1\n{\n    float3 oc = ro - c;\n    float b = dot(oc, rd), q = dot(oc, oc) - r * r, h = b * b - q;\n    if (h < 0.0) return float2(-1.0, -1.0);\n    h = sqrt(h);\n    return float2(-b - h, -b + h);\n}`,
  },
  {
    kind: '2d',
    id: 'raymarch',
    title: 'Sphere tracing, step by step',
    hint: 'Each circle is the distance to the nearest surface: the ray can safely jump that far. Aim past an edge and watch the steps shrink.',
    view: { x: [-4, 4], y: [-2.6, 2.6], equal: true },
    handles: [
      { k: 'O', at: [-3.4, -0.2], label: 'camera', color: C.a },
      { k: 'A', at: [-1.2, 0.02], label: 'ray aim', color: C.b },
    ],
    params: [
      { k: 'n', label: 'Max steps', min: 1, max: 60, step: 1, v: 24 },
      { k: 'e', label: 'Hit epsilon', min: 0.001, max: 0.2, step: 0.001, v: 0.01 },
      { k: 'k', label: 'Step scale', min: 0.3, max: 1.8, step: 0.05, v: 1 },
    ],
    draw({ g, p, h: { O, A } }) {
      const d = norm(sub(A, O)),
        S = march(O, d, p);
      g.circle([0.3, 0.9], 0.7, C.ink, 2, '#ffffff0c');
      g.circle([0.4, -1.5], 0.55, C.ink, 2, '#ffffff0c');
      g.rect(2, -1.3, 1.2, 1.6, '#ffffff0c', C.ink);
      S.pts.forEach(([t, s], i) => {
        const q = add(O, mul(d, t));
        g.circle(q, s, i === S.pts.length - 1 ? C.r : C.b + '88', 1.2, C.b + '0d');
        g.dot(q, C.ink, 3);
      });
      const t = S.pts[S.pts.length - 1][0];
      g.seg(O, add(O, mul(d, t)), C.a, 2.5);
      if (S.hit) g.dot(add(O, mul(d, t)), C.hot, 7, 'hit');
    },
    readouts: ({ p, h: { O, A } }) => {
      const S = march(O, norm(sub(A, O)), p);
      return [
        ['Steps used', String(S.pts.length)],
        [
          'Result',
          S.hit
            ? `hit at t = ${fmt(S.pts[S.pts.length - 1][0])}`
            : S.pts.length >= p.n
              ? 'ran out of steps'
              : 'left the scene',
        ],
        ['Last distance', fmt(S.pts[S.pts.length - 1][1], 3)],
      ];
    },
    tex: 't_{i+1}=t_i+\\mathrm{sdf}(\\mathbf O+t_i\\mathbf d)\\qquad\\text{stop when }\\mathrm{sdf}<\\varepsilon',
    hlsl: () =>
      `float t = 0.0;\nfor (int i = 0; i < 64; i++)\n{\n    float d = sceneSDF(ro + rd * t);\n    if (d < 0.001 * t) break;      // hit: tolerance grows with distance\n    t += d;                        // safe jump\n    if (t > 20.0) break;           // miss\n}`,
  },
  {
    kind: 'shader',
    id: 'raymarch3d',
    title: 'Raymarched energy core',
    animated: true,
    tags: ['lab'],
    hint: 'A whole 3D object inside one quad. Distance to the surface gives the shape; the number of steps gives the glow for free.',
    params: [
      { k: 'Blend', label: 'Smooth blend', min: 0.01, max: 0.8, step: 0.01, v: 0.35 },
      { k: 'Disp', label: 'Surface ripple', min: 0, max: 0.15, step: 0.005, v: 0.04 },
      { k: 'Rim', label: 'Rim power', min: 1, max: 8, step: 0.1, v: 3 },
      { k: 'Glow', label: 'Glow', min: 0, max: 2, step: 0.05, v: 0.8 },
      { k: 'Spin', label: 'Spin', min: 0, max: 3, step: 0.1, v: 0.7 },
    ],
    hlsl: `float smin(float a, float b, float k) { float h = saturate(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1.0 - h); }
float map(float3 p)
{
    float d = length(p) - 0.55;
    for (int i = 0; i < 4; i++)
    {
        float a = float(i) * 1.5708 + _Time.y * _Spin;
        d = smin(d, length(p - float3(cos(a), sin(a * 1.3) * 0.6, sin(a)) * 0.95) - 0.22, _Blend);
    }
    return d + _Disp * sin(p.x * 14.0 + _Time.y * 3.0) * sin(p.y * 14.0) * sin(p.z * 14.0);
}
float3 normalAt(float3 p)
{
    float2 e = float2(0.002, 0.0);
    return normalize(float3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
}
float4 frag(float2 uv)
{
    float3 ro = float3(0.0, 0.0, -3.2), rd = normalize(float3((uv - 0.5) * float2(_Aspect, 1.0), 0.95));
    float t = 0.0, glow = 0.0; bool hit = false;
    for (int i = 0; i < 80; i++)
    {
        float d = map(ro + rd * t);
        glow += exp(-max(d, 0.0) * 9.0) * 0.05;
        if (d < 0.002) { hit = true; break; }
        t += d * 0.75;                                          // ripple breaks the exact distance: step shorter
        if (t > 7.0) break;
    }
    float3 col = float3(0.05, 0.05, 0.075) + glow * _Glow * float3(0.35, 0.3, 1.0);
    if (hit)
    {
        float3 n = normalAt(ro + rd * t);
        float rim = pow(1.0 - saturate(dot(n, -rd)), _Rim);
        col = float3(0.10, 0.07, 0.25) + 0.35 * saturate(n.y) * float3(0.5, 0.4, 1.0) + rim * float3(0.3, 0.9, 1.0);
    }
    return float4(col, 1.0);
}`,
    tex: '\\mathbf N\\approx\\mathrm{normalize}\\,\\nabla\\,\\mathrm{sdf}(\\mathbf p)',
  },
  {
    kind: '2d',
    id: 'depth',
    title: 'What the depth buffer stores',
    hint: 'Depth is not distance. Pull the near plane in and most of the precision collapses right in front of the camera.',
    view: { x: [0, 50], y: [-0.06, 1.06], pad: 14 },
    params: [
      { k: 'n', label: 'Near plane', min: 0.05, max: 5, step: 0.05, v: 0.3, unit: ' m' },
      { k: 'f', label: 'Far plane', min: 10, max: 50, step: 1, v: 50, unit: ' m' },
      { k: 'z', label: 'Surface at', min: 0.5, max: 49, step: 0.5, v: 12, unit: ' m' },
      { k: 's', label: 'Soft fade distance', min: 0.5, max: 20, step: 0.5, v: 6, unit: ' m' },
    ],
    draw({ g, p }) {
      const D = (z: number) => (p.n * (p.f - z)) / (z * (p.f - p.n));
      g.axes({ xl: 'eye depth (m)' });
      g.fn((x) => (x < p.n || x > p.f ? NaN : D(x)), C.a, 3, [], 0, 50);
      g.fn((x) => (x > p.f ? NaN : x / p.f), C.b, 2, [6, 4], 0, 50);
      for (let i = 1; i < 24; i++) {
        const d = i / 24,
          z = (p.n * p.f) / (p.n + d * (p.f - p.n));
        g.seg([z, 0], [z, 0.035], C.a, 1.5);
      }
      g.seg([p.z, 0], [p.z, 1], C.ink, 2);
      g.text('scene surface', [p.z, 0.97], C.ink, p.z > 35 ? 'right' : 'left', 13);
      const f = (x: number) => Math.min(1, Math.max(0, (p.z - x) / p.s));
      g.fn((x) => (x > p.z ? NaN : f(x) * 0.5), C.hot, 2, [], Math.max(0, p.z - p.s * 1.6), p.z);
      g.label('raw depth (reversed Z)', g.w - 12, 30, C.a, 'right');
      g.label('linear 0..1 depth', g.w - 12, 50, C.b, 'right');
      g.label('soft particle alpha', g.w - 12, 70, C.hot, 'right');
    },
    readouts: ({ p }) => {
      const D = (z: number) => (p.n * (p.f - z)) / (z * (p.f - p.n));
      return [
        ['Raw depth at surface', p.z > p.f ? 'beyond the far plane' : fmt(D(p.z), 4)],
        ['Half the raw range is used by', `${fmt((2 * p.n * p.f) / (p.n + p.f))} m`],
      ];
    },
    tex: 'd_{\\text{raw}}=\\frac{n\\,(f-z)}{z\\,(f-n)}\\qquad z=\\frac{n f}{n+d_{\\text{raw}}(f-n)}\\qquad \\alpha=\\mathrm{saturate}\\!\\left(\\frac{z_{\\text{scene}}-z_{\\text{particle}}}{s}\\right)',
    graph: ['Scene Depth(Eye) > Subtract(Screen Position raw.w) > Divide(fade) > Saturate > out: soft alpha'],
    hlsl: () =>
      `float2 screenUV = positionNDC.xy / positionNDC.w;\nfloat sceneEye = LinearEyeDepth(SampleSceneDepth(screenUV), _ZBufferParams);\nfloat fade = saturate((sceneEye - positionNDC.w) / _SoftDistance);`,
  },
];
function fr(c1: number, n1: number, n2: number) {
  const s2 = (n1 / n2) ** 2 * (1 - c1 * c1);
  if (s2 > 1) return 1;
  const c2 = Math.sqrt(1 - s2),
    rs = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2),
    rp = (n1 * c2 - n2 * c1) / (n1 * c2 + n2 * c1);
  return (rs * rs + rp * rp) / 2;
}
function hit(O: V2, A: V2, S: V2, p: Record<string, number>) {
  const q = norm(sub(A, O)),
    d: V2 = q[0] || q[1] ? q : [1, 0],
    oc = sub(O, S),
    b = dot(oc, d),
    c = dot(oc, oc) - p.r * p.r,
    disc = b * b - c,
    s = Math.sqrt(Math.max(0, disc));
  return { d, b, disc, t0: -b - s, t1: -b + s, tp: Math.abs(d[1]) < 1e-6 ? -1 : (p.h - O[1]) / d[1] };
}
function march(O: V2, d: V2, p: Record<string, number>) {
  const pts: V2[] = [];
  let t = 0;
  for (let i = 0; i < p.n; i++) {
    const s = sdScene(add(O, mul(d, t)));
    pts.push([t, Math.max(s, 0)]);
    if (s < p.e) return { pts, hit: true };
    t += s * p.k;
    if (t > 12) break;
  }
  return { pts, hit: false };
}
