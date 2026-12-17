# aliasing | Sampling, aliasing and fwidth
path: 9
minutes: 13
topics: Sampling theory; Aliasing
prereqs: derivatives; smoothstep
demo: aliasing
## what
A screen takes one **sample** per pixel. If a pattern changes faster than the samples can follow, you see a false, slower pattern instead. That is **aliasing**: stair-steps, shimmering and moiré.
## why
Textures have MIP maps to protect them. Your procedural patterns, SDF edges and `step` masks have no protection at all. Thin lines that flicker when the camera moves are among the most common reasons for an effect to be sent back.
## intuition
Film a car wheel and it can appear to turn backwards. The camera looks 24 times a second, and between two looks the wheel moves almost a full turn. The closest explanation is a small step back.

Pixels do the same in space. A grid of lines finer than the pixels gives each pixel a random hit or miss, and your eye connects them into curves that don't exist.

The way out is to know how much of the pattern one pixel covers and to show the average of that piece.
## math
**Nyquist**: to capture a frequency you need more than two samples per cycle. Stripes thinner than 2 pixels per pair cannot be displayed, only misrepresented.

**Pixel footprint**: how much a value changes across one pixel:

$$w = \mathrm{fwidth}(x) = \left|\frac{\partial x}{\partial s_x}\right|+\left|\frac{\partial x}{\partial s_y}\right|$$

**Anti-aliased edge**: replace `step(e, x)` by a ramp of about one pixel:

$$m = \mathrm{smoothstep}(e-w,\;e+w,\;x)$$

As the camera gets closer, $w$ shrinks and the edge stays equally sharp on screen.

**Beyond Nyquist**: when $w$ gets close to half a cycle, no ramp can save the pattern. Fade it to its average: `lerp(pattern, 0.5, saturate(w * 2 - 0.5))`. This is precisely what MIP maps do for textures.

**The jump problem**: `fwidth(frac(x))` spikes wherever `frac` jumps. Compute the width from the continuous value: `fwidth(x)`.
## formula
$$m=\mathrm{smoothstep}\big(e-w,\;e+w,\;x\big),\qquad w=\mathrm{fwidth}(x)$$
- $x$ = the value with the edge, continuous
- $e$ = position of the edge
- $w$ = footprint of one pixel, in units of x
$$f_s > 2 f_{\max}$$
- $f_s$ = samples per unit, i.e. pixels
- $f_{\max}$ = highest frequency that can be shown faithfully
## try
- In Hard step, raise the frequency and look at the horizon. The curved patterns there are not in the formula.
- Switch to fwidth. Near edges turn clean, but the horizon still swarms.
- Switch to fwidth + fade. The horizon settles into calm grey: the correct answer.
## application: Grid floors and scanlines that hold still
A holographic floor: compute the distance to the nearest line in each axis, divide by `fwidth`, and you have the distance **in pixels**. Now lines are, say, exactly 1.5 pixels wide at any distance.

A line that should be thinner than one pixel cannot be: keep it at one pixel and lower its **opacity** by the same factor instead. This keeps the far floor faint and stable, the look you see in good editor grids.
## unity
Post-process anti-aliasing smooths geometry edges, not what happens inside a shader. Check the settings that do matter.
```csharp
// MSAA only smooths triangle edges. Alpha-clipped shapes need alpha-to-coverage or a soft edge.
var urp = (UniversalRenderPipelineAsset)GraphicsSettings.currentRenderPipeline;
Debug.Log($"MSAA {urp.msaaSampleCount}x, render scale {urp.renderScale}");

// Test for shimmer: very slow camera motion, not a still frame
cam.transform.position += Vector3.right * 0.05f * Time.deltaTime;
```
## graph
DDXY is fwidth.
> d > DDXY > out: w
> d > Smoothstep(w, -w) > out: crisp at any distance
> UV × tiles > Fraction > Subtract(.5) > Absolute > Divide(DDXY of UV × tiles) > out: distance in pixels
## hlsl
A perspective grid with constant line width that fades instead of shimmering.
```hlsl run
float grid(float2 p, float widthPx)
{
    float2 w = fwidth(p);                                    // from p, never from frac(p)
    float2 d = 0.5 - abs(frac(p) - 0.5);                     // distance to the nearest line
    float2 line_ = 1.0 - smoothstep(widthPx - 0.5, widthPx + 0.5, d / w);
    line_ *= saturate(1.2 - w * 2.0);                        // fade when cells approach pixel size
    return max(line_.x, line_.y);
}
float4 frag(float2 uv)
{
    float horizon = 0.62;
    float3 col = lerp(float3(0.10, 0.07, 0.22), float3(0.04, 0.04, 0.07), saturate((uv.y - horizon) * 3.0));
    if (uv.y < horizon)
    {
        float z = 0.35 / (horizon - uv.y);
        float2 p = float2((uv.x - 0.5) * _Aspect * z * 2.0, z + _Time.y * 0.6);
        float g = max(grid(p, 1.0), grid(p * 0.2, 1.8));
        col = lerp(float3(0.05, 0.05, 0.08), float3(0.35, 0.8, 1.0), g * exp(-z * 0.06));
    }
    return float4(col, 1.0);
}
```
## mistakes
- `fwidth(frac(x))` :: It spikes at each wrap and draws a dotted seam. Take the derivative before `frac`.
- A fixed softness such as 0.01 :: Blurry up close, aliased far away. Let `fwidth` set it.
- Judging shimmer on a still image :: Aliasing is worst in motion. Move the camera slowly.
## exercise num | Stripes at the limit
A quad covers 400 pixels. What is the highest number of stripe pairs (one dark, one light) across it that the pixels can represent?
answer: 400/2
tol: 0.5
trap: 400 :: Each pair needs at least two samples, one for the dark and one for the light stripe.
because: Two pixels per cycle is the Nyquist limit: 200 pairs. In practice, start fading well before that.
hint: How many pixels does one dark-light pair need at the very least?
## exercise bug | Dotted seams
The tile lines are smooth, but a dotted line appears at each tile border.
```hlsl
float x = uv.x * _Tiles;
float f = frac(x);
float w = fwidth(f);
float edge = smoothstep(0.5 - w, 0.5 + w, f);
```
bug: 3
because: `f` jumps from 1 to 0 at each border, so the difference between the two neighbouring pixels is huge there. `x` runs on smoothly and has the same slope everywhere else.
fix: float w = fwidth(x);
hint: What is the difference between neighbouring pixels where `frac` wraps?
## exercise fill | Crisp SDF edge
Complete the line to turn a signed distance `d` (negative inside) into a one-pixel soft mask that is 1 inside.
template: float w = ___(d); float mask = smoothstep(w, ___, d);
blank: fwidth
blank: -w
because: Below -w the result is 1, above w it is 0, with a ramp two pixels wide in between.
hint: Which function gives the change per pixel?
hint: The edges run from outside (positive) to inside (negative).
## check
? Why does a texture not shimmer at a distance, while your `step(0.5, frac(uv * 200))` does?
- [x] The texture has MIP maps, precomputed averages :: Your formula returns one exact sample with no averaging.
- [ ] Textures have a higher resolution :: More resolution makes shimmer worse without MIPs.
- [ ] `step` is inaccurate :: It is exact. The sampling is too sparse.
? A pattern has more than one cycle per pixel. What should the pixel show?
- [x] The pattern's average :: It covers whole cycles, so the average is the honest value.
- [ ] The value at the pixel's centre :: That is the aliased result.
- [ ] Black :: The floor would darken with distance.
