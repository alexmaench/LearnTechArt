# smoothstep | Smoothstep and smootherstep
path: 5
minutes: 12
topics: Smoothstep; Smootherstep
prereqs: lerp-remap
demo: smoothstep
## what
**Smoothstep** goes from 0 to 1 between two edges along an S-curve: it starts slowly, speeds up, and slows down again. **Smootherstep** does the same with an even gentler start and finish.
## why
It is the standard soft edge in shaders. Masks, anti-aliased shapes, fades, height blends and dissolve edges use it because a straight ramp leaves a visible crease where it begins and ends. The eye is very good at spotting those creases.
## intuition
A lift that jumped instantly to full speed would throw you about. A good lift eases in and out. Linear interpolation is the bad lift: its speed changes in one instant, from nothing to full.

On a gradient, "speed" is how quickly brightness changes across the surface. Sudden changes look like lines, an effect called Mach bands. Smoothstep's speed is zero at both ends, so it blends into the flat areas.
## math
First an inverse lerp with clamp, then a polynomial:

$$t = \mathrm{saturate}\!\left(\frac{x-e_0}{e_1-e_0}\right),\qquad s = 3t^2 - 2t^3$$

Why this cubic? We ask for four things: $s(0)=0$, $s(1)=1$, and zero slope at both ends. The slope is $s'(t) = 6t - 6t^2 = 6t(1-t)$, which is 0 at $t=0$ and $t=1$. Four conditions pin down the four coefficients of a cubic.

**Smootherstep**, $6t^5 - 15t^4 + 10t^3$, also asks for zero curvature at the ends. That matters when the result is used to compute normals, since lighting reacts to the **change** of slope. It is why modern Perlin noise uses it.

Both pass through exactly 0.5 in the middle. Smoothstep's steepest slope is 1.5 times the linear one.
## formula
$$\mathrm{smoothstep}(e_0,e_1,x) = t^2(3-2t)$$
- $e_0$ = where the result starts leaving 0
- $e_1$ = where it reaches 1
- $x$ = value tested, such as distance or noise
- $t$ = clamped position between the edges
$$\mathrm{smootherstep} = t^3\,(t\,(6t-15)+10)$$
- $t$ = same as above
## try
- Turn on slopes. Linear's is a box, smoothstep's a hill that starts and ends at zero.
- Bring the edges close together. It turns into a step with a controllable softness.
- Put edge 0 above edge 1. The curve runs the other way and fades out.
## application: One mask, three reads
From a single distance value `d` you can pull a whole energy orb: `smoothstep(0.5, 0.1, d)` is the body, `smoothstep(0.2, 0.0, d)` the core, `smoothstep(0.03, 0.0, abs(d - 0.45))` the shell. Each layer is cheap and gets its own colour.

Edge softness is also a distance cue. Wide edges read as gas, light or something far away; tight edges read as liquid or solid. When an effect feels "cheap", look first at whether all its edges have the same softness.
## unity
`Mathf.SmoothStep` is different from HLSL's version: it takes output values and a t, like a lerp.
```csharp
// HLSL-style smoothstep in C#: edges first, value last
static float SmoothStep01(float e0, float e1, float x)
{
    float t = Mathf.Clamp01((x - e0) / (e1 - e0));
    return t * t * (3f - 2f * t);
}

float a = SmoothStep01(0.2f, 0.6f, distance);      // 0..1 mask
float b = Mathf.SmoothStep(5f, 9f, t01);           // eases from 5 to 9
```
## graph
The node's inputs are Edge1, Edge2, In.
> Distance > Smoothstep(.5, .1) > out: soft disc
> Noise > Subtract(threshold) > Smoothstep(0, softness) > out: soft dissolve
## hlsl
The energy orb, three smoothsteps on one distance.
```hlsl run
float4 frag(float2 uv)
{
    float d = length((uv - 0.5) * float2(_Aspect, 1.0));
    d += 0.008 * sin(atan2(uv.y - 0.5, uv.x - 0.5) * 8.0 + _Time.y * 4.0);
    float body  = 1.0 - smoothstep(0.08, 0.42, d);
    float core  = 1.0 - smoothstep(0.0, 0.16, d);
    float shell = 1.0 - smoothstep(0.0, 0.02, abs(d - 0.38));
    float3 col = body * float3(0.25, 0.15, 0.75) + core * float3(0.7, 0.9, 1.0) + shell * float3(0.3, 0.8, 1.0);
    return float4(col + 0.03, 1.0);
}
```
## mistakes
- Passing the value first :: HLSL order is `smoothstep(edge0, edge1, x)`. `smoothstep(x, a, b)` compiles and draws nonsense.
- Equal edges :: That divides 0 by 0. Use `step`, or keep a minimum softness.
- Relying on reversed edges in HLSL :: `smoothstep(1, 0, x)` works on current hardware since it is computed with the formula above, but GLSL calls it undefined. `1 - smoothstep(0, 1, x)` is always safe.
## exercise num | By hand
What is `smoothstep(0, 4, 1)`? Four decimals.
answer: 0.25*0.25*(3-2*0.25)
tol: 0.002
trap: 0.25 :: That is t, the linear position. Now put it through $3t^2 - 2t^3$.
because: $t = 0.25$, and $0.0625 \times 2.5 = 0.15625$. Below the linear value, because the curve starts slowly.
hint: First find t, the position of 1 between 0 and 4.
hint: Then compute t × t × (3 − 2t).
## exercise pick | Band-pass mask
Which curve is `smoothstep(0.2, 0.4, x) * (1 - smoothstep(0.6, 0.8, x))`, the mask for a soft band?
view: 0 1 -0.1 1.1
- [x] smoothstep(0.2,0.4,x)*(1-smoothstep(0.6,0.8,x)) :: It rises at 0.2, holds at 1 from 0.4 to 0.6, and falls by 0.8.
- [ ] smoothstep(0.2,0.8,x) :: A single rise with no way down.
- [ ] 1-smoothstep(0.2,0.4,x)*(1-smoothstep(0.6,0.8,x)) :: This is the inverse: a hole instead of a band.
- [ ] smoothstep(0.2,0.8,x)*(1-smoothstep(0.2,0.8,x)) :: The edges overlap, so it never reaches 1.
hint: Multiplying masks means both must be on. Where are both on?
## exercise bug | The invisible glow
The glow should be bright in the centre and gone at radius 0.5. The screen is bright everywhere except in the centre.
```hlsl
float2 p = uv - 0.5;
float d = length(p);
float glow = smoothstep(0.0, 0.5, d);
return float4(glow * _Color.rgb, 1.0);
```
bug: 3
because: As distance grows, this smoothstep grows too. Invert it so that small distances are bright.
fix: float glow = 1.0 - smoothstep(0.0, 0.5, d);
hint: What does line 3 return when d = 0?
## check
? Why does smoothstep look better than a linear ramp on a soft edge?
- [x] Its slope is zero at both ends, so there is no visible crease :: The eye notices sudden changes of slope.
- [ ] It is brighter :: Both average 0.5.
- [ ] It is wider :: Both use the same edges.
? When is smootherstep worth the extra maths?
- [x] When normals are derived from the result :: Lighting reveals jumps in curvature that a flat mask hides.
- [ ] For every UI fade :: The difference there is practically invisible.
- [ ] When the edges are equal :: Neither works then.
