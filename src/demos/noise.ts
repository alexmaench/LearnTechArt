import type { Demo } from '../engine/types';

/** Shared HLSL. Integer hash: no visible patterns and no precision drift on large coordinates. */
export const HASH = `uint hashU(uint2 q, uint seed)
{
    uint h = q.x * 374761393u + q.y * 668265263u + seed * 1274126177u;
    h = (h ^ (h >> 13u)) * 1274126177u;
    return h ^ (h >> 16u);
}
float hash(float2 cell, float seed)
{
    return float(hashU(uint2(int2(cell)), uint(int(seed))) & 0xffffffu) / 16777216.0;   // 0..1
}`;
export const PERLIN = `${HASH}
float2 gradAt(float2 cell, float seed)
{
    float a = hash(cell, seed) * TAU;
    return float2(cos(a), sin(a));
}
float perlin(float2 p, float seed)                                  // about -1..1
{
    float2 i = floor(p), f = p - i;
    float2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(gradAt(i, seed), f);
    float b = dot(gradAt(i + float2(1.0, 0.0), seed), f - float2(1.0, 0.0));
    float c = dot(gradAt(i + float2(0.0, 1.0), seed), f - float2(0.0, 1.0));
    float d = dot(gradAt(i + float2(1.0, 1.0), seed), f - float2(1.0, 1.0));
    return 1.414 * lerp(lerp(a, b, u.x), lerp(c, d, u.x), u.y);
}`;
export const FBM = `${PERLIN}
float fbm(float2 p, float octaves, float gain, float lacunarity, float seed)
{
    float sum = 0.0, amp = 0.5, total = 0.0;
    for (int i = 0; i < 8; i++)
    {
        if (float(i) >= octaves) break;
        sum += amp * perlin(p, seed + float(i));
        total += amp; amp *= gain; p *= lacunarity;
    }
    return sum / total;                                             // stays near -1..1
}`;
export const noise: Demo[] = [
  {
    kind: 'shader',
    id: 'hash',
    title: 'Hash to white noise',
    hint: 'One hash call per cell. The same cell and seed always give the same value, so effects replay identically.',
    animated: true,
    params: [
      { k: 'Cells', label: 'Cells', min: 2, max: 200, step: 1, v: 18 },
      { k: 'Seed', label: 'Seed', min: 0, max: 50, step: 1, v: 3 },
      { k: 'Cut', label: 'Keep cells above', min: 0, max: 1, step: 0.01, v: 0 },
      { k: 'Twinkle', label: 'Twinkle', toggle: true, v: 0 },
    ],
    hlsl: `${HASH}
float4 frag(float2 uv)
{
    float2 cell = floor(uv * float2(_Aspect, 1.0) * _Cells);
    float r = hash(cell, _Seed);
    float lit = step(_Cut, r);
    if (_Twinkle == 1.0) r *= 0.5 + 0.5 * sin(_Time.y * 4.0 + hash(cell, _Seed + 7.0) * TAU);  // random phase
    float3 col = lerp(float3(0.10, 0.09, 0.16), float3(0.70, 0.62, 1.0), r) * lit;
    return float4(col, 1.0);
}`,
    tex: 'h : \\mathbb Z^2\\times\\text{seed}\\to[0,1) \\qquad P(h > c)=1-c',
    readouts: ({ p }) => [['Cells kept, expected', Math.round((1 - p.Cut) * 100) + '%']],
    graph: ['UV > Multiply(cells) > Floor > Random Range(seed, 0, 1) > out: random per cell'],
  },
  {
    kind: 'shader',
    id: 'noise',
    title: 'Noise playground',
    tags: ['lab'],
    animated: true,
    hint: 'Switch the type at the same frequency. Value noise looks blocky, Perlin is smoother, simplex has no grid direction. Add octaves for detail.',
    params: [
      { k: 'Type', label: 'Type', options: ['White', 'Value', 'Perlin', 'Simplex'], v: 2 },
      { k: 'Freq', label: 'Frequency', min: 1, max: 24, step: 0.5, v: 5 },
      { k: 'Amp', label: 'Amplitude', min: 0.1, max: 2, step: 0.05, v: 1 },
      { k: 'Oct', label: 'Octaves', min: 1, max: 7, step: 1, v: 1 },
      { k: 'Seed', label: 'Seed', min: 0, max: 99, step: 1, v: 1 },
      { k: 'Speed', label: 'Scroll speed', min: 0, max: 2, step: 0.05, v: 0.2 },
      { k: 'Grid', label: 'Show lattice', toggle: true, v: 0 },
    ],
    hlsl: `${PERLIN}
float value(float2 p, float seed)
{
    float2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f);
    float a = hash(i, seed), b = hash(i + float2(1.0, 0.0), seed);
    float c = hash(i + float2(0.0, 1.0), seed), d = hash(i + float2(1.0, 1.0), seed);
    return lerp(lerp(a, b, u.x), lerp(c, d, u.x), u.y) * 2.0 - 1.0;
}
float simplex(float2 p, float seed)
{
    const float F = 0.366025404, G = 0.211324865;                   // skew, unskew
    float2 i = floor(p + (p.x + p.y) * F);
    float2 a = p - i + (i.x + i.y) * G;
    float2 o = a.x > a.y ? float2(1.0, 0.0) : float2(0.0, 1.0);      // which triangle
    float2 b = a - o + G, c = a - 1.0 + 2.0 * G;
    float3 w = max(0.5 - float3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
    w = w * w; w = w * w;
    return 70.0 * dot(w, float3(dot(gradAt(i, seed), a), dot(gradAt(i + o, seed), b), dot(gradAt(i + 1.0, seed), c)));
}
float noiseAt(float2 p, float s)
{
    if (_Type == 0.0) return hash(floor(p * 8.0), s) * 2.0 - 1.0;
    if (_Type == 1.0) return value(p, s);
    if (_Type == 2.0) return perlin(p, s);
    return simplex(p, s);
}
float4 frag(float2 uv)
{
    float2 p = uv * float2(_Aspect, 1.0) * _Freq + float2(_Time.y * _Speed, 0.0);
    float sum = 0.0, amp = 0.5, total = 0.0, f = 1.0;
    for (int i = 0; i < 7; i++)
    {
        if (float(i) >= _Oct) break;
        sum += amp * noiseAt(p * f, _Seed + float(i)); total += amp; amp *= 0.5; f *= 2.0;
    }
    float n = saturate(0.5 + 0.5 * _Amp * sum / total);             // remap -1..1 to 0..1
    float3 col = float3(n, n, n);
    float2 g = abs(frac(p - 0.5) - 0.5) / fwidth(p);
    if (_Grid == 1.0) col = lerp(float3(0.21, 0.84, 0.92), col, saturate(min(g.x, g.y)));
    return float4(col, 1.0);
}`,
    tex: '\\text{noise}(\\mathbf p)=\\sum_{i=0}^{n-1}\\tfrac{1}{2^{i}}\\,N(2^{i}\\mathbf p) \\qquad N_{\\text{Perlin}}=\\mathrm{lerp}\\big(\\mathbf g_{ij}\\cdot(\\mathbf p-\\mathbf c_{ij})\\big)',
    graph: [
      'UV > Gradient Noise(scale) > out: Perlin-type, 0..1',
      'UV > Simple Noise(scale) > out: value noise, 3 octaves',
    ],
  },
  {
    kind: 'shader',
    id: 'fbm',
    title: 'FBM and domain warping',
    animated: true,
    hint: 'Build smoke: raise the octaves, then raise the warp. Switch the look to map the same numbers to cloud, fire or plasma.',
    params: [
      { k: 'Freq', label: 'Base frequency', min: 1, max: 10, step: 0.25, v: 2.5 },
      { k: 'Oct', label: 'Octaves', min: 1, max: 8, step: 1, v: 5 },
      { k: 'Gain', label: 'Gain', min: 0.2, max: 0.9, step: 0.01, v: 0.5 },
      { k: 'Lac', label: 'Lacunarity', min: 1.5, max: 3.5, step: 0.05, v: 2.02 },
      { k: 'Warp', label: 'Domain warp', min: 0, max: 3, step: 0.05, v: 1 },
      { k: 'Look', label: 'Look', options: ['Grayscale', 'Smoke', 'Fire', 'Plasma'], v: 1 },
    ],
    hlsl: `${FBM}
float4 frag(float2 uv)
{
    float2 p = uv * float2(_Aspect, 1.0) * _Freq;
    float t = _Time.y * 0.15;
    if (_Look == 2.0) p.y -= _Time.y * 0.9;                          // fire rises
    float2 q = float2(fbm(p + t, 3.0, 0.5, 2.0, 11.0), fbm(p - t + 5.2, 3.0, 0.5, 2.0, 23.0));
    float n = fbm(p + _Warp * q, _Oct, _Gain, _Lac, 1.0) * 0.5 + 0.5;
    float3 col = float3(n, n, n);
    if (_Look == 1.0) col = lerp(float3(0.06, 0.06, 0.09), float3(0.82, 0.82, 0.92), smoothstep(0.35, 0.8, n));
    if (_Look == 2.0) { float h = saturate(n * 1.9 - uv.y * 1.25); col = saturate(float3(h * 2.6, h * h * 2.0, h * h * h * h * 1.6)); }
    if (_Look == 3.0) col = pow(1.0 - abs(n * 2.0 - 1.0), 9.0) * float3(0.55, 0.45, 1.6) + n * n * float3(0.05, 0.12, 0.3);
    return float4(col, 1.0);
}`,
    tex: (p) =>
      `\\mathrm{fbm}(\\mathbf p)=\\sum_{i=0}^{${p.Oct - 1}} ${p.Gain}^{\\,i}\\,N(${p.Lac}^{\\,i}\\,\\mathbf p)\\qquad n=\\mathrm{fbm}\\big(\\mathbf p+${p.Warp}\\,\\mathbf q(\\mathbf p)\\big)`,
    graph: [
      'UV > Gradient Noise(scale) > Multiply(.5) > out: octave 1',
      'UV > Gradient Noise(scale × 2) > Multiply(.25) > Add(octave 1) > out: fbm',
      'UV > Add(fbm × warp) > Gradient Noise > out: warped',
    ],
  },
  {
    kind: 'shader',
    id: 'voronoi',
    title: 'Voronoi cells',
    animated: true,
    hint: 'Each pixel finds its nearest random point. Compare the outputs: distance, second minus first, cell colour, and true edge distance.',
    params: [
      { k: 'Freq', label: 'Cells', min: 2, max: 20, step: 1, v: 6 },
      { k: 'Jitter', label: 'Jitter', min: 0, max: 1, step: 0.01, v: 1 },
      { k: 'Speed', label: 'Motion', min: 0, max: 3, step: 0.1, v: 0.8 },
      { k: 'Out', label: 'Output', options: ['F1', 'F2 − F1', 'Cell ID', 'Edges'], v: 0 },
    ],
    hlsl: `${HASH}
float2 pointIn(float2 cell)
{
    float2 r = float2(hash(cell, 1.0), hash(cell, 2.0));
    return 0.5 + _Jitter * 0.5 * sin(_Time.y * _Speed + r * TAU);
}
float4 frag(float2 uv)
{
    float2 p = uv * float2(_Aspect, 1.0) * _Freq, i = floor(p), f = p - i;
    float F1 = 9.0, F2 = 9.0; float2 id = i, toNear = float2(0.0, 0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
    {
        float2 o = float2(float(x), float(y)), d = o + pointIn(i + o) - f;
        float q = length(d);
        if (q < F1) { F2 = F1; F1 = q; id = i + o; toNear = d; } else if (q < F2) F2 = q;
    }
    float edge = 9.0;                                                // distance to the bisector lines
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++)
    {
        float2 o = float2(float(x), float(y)), d = o + pointIn(i + o) - f, diff = d - toNear;
        if (dot(diff, diff) > 0.0001) edge = min(edge, dot(0.5 * (toNear + d), normalize(diff)));
    }
    float3 tint = float3(0.35, 0.85, 1.0), col = tint * F1;
    if (_Out == 1.0) col = tint * (F2 - F1);
    if (_Out == 2.0) col = 0.25 + 0.6 * float3(hash(id, 3.0), hash(id, 4.0), 1.0);
    if (_Out == 3.0) col = lerp(float3(0.65, 0.5, 1.0), float3(0.07, 0.07, 0.1), smoothstep(0.02, 0.07, edge));
    return float4(col, 1.0);
}`,
    tex: 'F_1(\\mathbf p)=\\min_i\\lVert\\mathbf p-\\mathbf s_i\\rVert \\qquad F_2=\\text{second smallest}',
    graph: ['UV > Voronoi(angle offset, density) > out: F1 and cell id'],
  },
  {
    kind: 'shader',
    id: 'sdf',
    title: 'Signed distance playground',
    tags: ['lab'],
    hint: 'Drag the two shapes together. Blue bands are outside, violet inside, and the white line is zero. Try smooth union, then onion rings.',
    animated: true,
    view: { x: [0, 1], y: [0, 1] },
    handles: [
      { k: 'P1', at: [0.36, 0.5], label: 'shape A', color: '#35d6ea' },
      { k: 'P2', at: [0.62, 0.55], label: 'shape B', color: '#a987ff' },
    ],
    params: [
      { k: 'A', label: 'Shape A', options: ['Circle', 'Box', 'Hexagon'], v: 0 },
      { k: 'B', label: 'Shape B', options: ['Circle', 'Box', 'Hexagon'], v: 1 },
      { k: 'Op', label: 'Combine', options: ['Union', 'Smooth union', 'Subtract', 'Intersect'], v: 1 },
      { k: 'K', label: 'Blend radius', min: 0.01, max: 0.4, step: 0.01, v: 0.15, when: (p) => p.Op === 1 },
      { k: 'Round', label: 'Rounding', min: 0, max: 0.15, step: 0.005, v: 0 },
      { k: 'Onion', label: 'Onion rings', min: 0, max: 0.06, step: 0.002, v: 0 },
      { k: 'View', label: 'View', options: ['Field', 'Glow'], v: 0 },
    ],
    hlsl: `float sdCircle(float2 p, float r) { return length(p) - r; }
float sdBox(float2 p, float2 b)
{
    float2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdHex(float2 p, float r)
{
    const float3 k = float3(-0.866025404, 0.5, 0.577350269);
    p = abs(p);
    p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
    p -= float2(clamp(p.x, -k.z * r, k.z * r), r);
    return length(p) * sign(p.y);
}
float shape(float type, float2 p)
{
    if (type == 0.0) return sdCircle(p, 0.2);
    if (type == 1.0) return sdBox(p, float2(0.2, 0.14));
    return sdHex(p, 0.17);
}
float smin(float a, float b, float k)
{
    float h = saturate(0.5 + 0.5 * (b - a) / k);
    return lerp(b, a, h) - k * h * (1.0 - h);
}
float4 frag(float2 uv)
{
    float2 asp = float2(_Aspect, 1.0);
    float a = shape(_A, (uv - _P1) * asp), b = shape(_B, (uv - _P2) * asp), d = min(a, b);
    if (_Op == 1.0) d = smin(a, b, _K);
    if (_Op == 2.0) d = max(a, -b);
    if (_Op == 3.0) d = max(a, b);
    d -= _Round;
    if (_Onion > 0.0) d = abs(d) - _Onion;
    float3 col = d > 0.0 ? float3(0.12, 0.22, 0.42) : float3(0.40, 0.28, 0.75);
    col *= 0.75 + 0.25 * cos(d * 150.0 - _Time.y * 2.0);
    col = lerp(float3(1.0, 1.0, 1.0), col, smoothstep(0.0, 0.006, abs(d)));
    if (_View == 1.0) col = float3(0.25, 0.75, 1.0) * 0.012 / max(abs(d), 0.004) + smoothstep(0.003, -0.003, d) * float3(0.10, 0.06, 0.22);
    return float4(col, 1.0);
}`,
    tex: 'd_\\circ=\\lVert\\mathbf p\\rVert-r \\qquad d_\\cup=\\min(a,b)\\qquad d_{A\\setminus B}=\\max(a,-b)',
    graph: [
      'UV > Subtract(center) > Length > Subtract(radius) > out: circle d',
      'circle d > Minimum(box d) > out: union',
      'union > Smoothstep(fwidth, 0) > out: crisp mask',
    ],
  },
];
