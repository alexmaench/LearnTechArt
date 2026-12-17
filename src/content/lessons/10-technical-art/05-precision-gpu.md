# precision-gpu | Numerical precision and GPU cost
path: 10
minutes: 15
topics: Numerical precision; Optimization and GPU considerations
prereqs: exponents-logs; filtering
demo: precision
## what
Computers store decimals as **floating-point** numbers: a fixed count of significant digits plus an exponent. `float` has about 7 digits, `half` about 3. Large numbers therefore have large gaps between neighbours.

**GPU cost** is a budget of milliseconds per frame, spent mostly on pixels covered × work per pixel.
## why
Two kinds of bug show up late and on other people's machines: effects that stutter after the game has run for hours, and effects that look fine on PC and fall apart on a phone or a standalone headset. Both are predictable once you can do this arithmetic.
## intuition
You have a ruler with 1000 marks that you can stretch. Stretched over 1 metre, the marks are 1 mm apart. Over 1 kilometre they are 1 metre apart, and you can no longer measure a coin. A float is such a ruler: it stretches with the size of the number.

For cost, picture painting a wall. It matters little how many brush strokes you know (vertices). It matters how large the wall is, how many coats you apply (overdraw) and how elaborate each coat is (shader).
## math
A float with $m$ mantissa bits has the gap

$$\text{gap}(x) = 2^{\lfloor\log_2|x|\rfloor - m}$$

with $m = 23$ for `float` and $m = 10$ for `half`.

- `half` at 100: $2^{6-10} = 0.0625$. UVs scrolled to 100 move in steps of 1/16 of a tile.
- `half` maximum: 65504.
- `float` at 10 000 m from the origin: $2^{13-23} \approx 1$ mm. At 100 km it is 8 mm: vertices jitter.

**Subtracting nearly equal numbers** removes the good digits and leaves the noise. That is why tiny steps ruin derivatives.

**Pixel cost**:

$$\text{shaded pixels} = \text{screen pixels}\times\text{coverage}\times\text{layers}$$

20 smoke sprites that each cover a quarter of a 1920×1080 screen: $2.07\text{M}\cdot0.25\cdot20 = 10.4$ million shaded pixels, five full screens.

**Rough costs**: add, multiply, saturate: 1. `sin`, `pow`, `exp`, `sqrt`: a few. Texture read: cheap if it is in the cache, expensive if scattered. Dependent reads and `discard` hurt tile-based mobile GPUs.

**Move work up**: per pixel → per vertex → per object → baked texture. Each step down in frequency saves by orders of magnitude.
## formula
$$\text{gap}(x)=2^{\lfloor\log_2|x|\rfloor-m}$$
- $x$ = size of the stored number
- $m$ = mantissa bits: 23 for float, 10 for half
$$\text{cost}\propto W\,H\cdot c\cdot n\cdot k$$
- $W, H$ = render resolution
- $c$ = share of the screen one particle covers
- $n$ = overlapping layers
- $k$ = instructions and texture reads per pixel
## try
- Choose half and raise the time step by step. From 2⁶ = 64 s on, the wave turns into stairs.
- Switch to float. The same thing happens only after days: 2²⁰ s is 12 days.
- Turn on Wrap time first. The problem is gone in both.
## application: Making smoke affordable
Profile first: if halving the render scale makes the effect much cheaper, you are limited by pixels, not by vertices.

1. **Trim the sprites**: an octagon instead of a quad removes 20 to 30% of empty pixels.
2. **Fewer, larger, better** particles: 12 with a good flipbook beat 80 with a blurry dot.
3. **Pack** four masks into RGBA and read once instead of four times.
4. **Bake** the FBM to a texture.
5. Draw the smoke at half resolution and blend it back: a quarter of the cost.

Set a budget early, such as 2 ms for all VFX on the target device, and test the worst case: everything at once, camera inside the smoke.
## unity
Keep the time that reaches your shaders small, and the world close to the origin.
```csharp
void Update()
{
    // Wrapped at a whole number of loops, so nobody sees the reset
    phase = Mathf.Repeat(phase + speed * Time.deltaTime, 1f);
    material.SetFloat(PhaseId, phase);

    // Large worlds: pull everything back when the player strays too far
    if (player.position.sqrMagnitude > 2000f * 2000f)
    {
        Vector3 shift = -player.position;
        foreach (Transform root in worldRoots) root.position += shift;
        foreach (ParticleSystem ps in worldSpaceEffects) ShiftParticles(ps, shift);
    }
}
```
## graph
Set precision in the Graph Inspector: Half for colours and masks, Single for positions, time and UVs. Overrides work per node.
> Phase (0 to 1) > Multiply(2π) > Sine > out: safe oscillation
> Time > Fraction > out: wrapped, but the Time node is already large by then
## hlsl
The same wave with `half` and `float` precision, simulated so you can see it here.
```hlsl run
float quantize(float x, float bits)                         // round as a float with few bits would
{
    float gap = exp2(floor(log2(max(abs(x), 1e-6))) - bits);
    return floor(x / gap + 0.5) * gap;
}
float4 frag(float2 uv)
{
    float uptime = 180.0 + uv.x * 2.0 + frac(_Time.y * 0.2);   // three minutes into the game
    float exact  = 0.12 * sin(uptime * TAU);
    float coarse = 0.12 * sin(quantize(uptime, 10.0) * TAU);   // half: gap is 0.125 s here
    float top = abs(uv.y - 0.74 - exact), bottom = abs(uv.y - 0.27 - coarse);
    float3 col = smoothstep(0.012, 0.004, top) * float3(0.25, 0.85, 0.95);
    col += smoothstep(0.012, 0.004, bottom) * float3(1.0, 0.5, 0.45);
    return float4(col + 0.04, 1.0);
}
```
## mistakes
- Using `half` for time, world position or long scrolling UVs :: It runs out of digits within a minute. Use `float` there and `half` for colours, masks and directions.
- Testing precision on a PC only :: Desktop GPUs usually run `half` as `float`. Test on the device.
- Optimizing the vertex count of smoke quads :: Four vertices were never the problem. Look at overdraw and the fragment shader.
## exercise num | How coarse is it?
A `half` (10 bits) holds the value 300. How large is the gap to the next number it can store?
answer: 2^(floor(log2(300))-10)
trap: 0.0625 :: That is the gap between 64 and 128. 300 lies between 256 and 512.
because: $\lfloor\log_2300\rfloor = 8$, so $2^{8-10} = 0.25$.
hint: 300 lies between 2⁸ and 2⁹.
## exercise num | Overdraw bill
15 explosion sprites each cover 40% of the screen. How many full screens' worth of pixels do you shade?
answer: 15*0.4
tol: 0.02
because: $15\cdot0.4 = 6$ full screens. On a headset, for each eye.
trap: 0.4 :: That is the coverage of one sprite. They overlap, and every layer is shaded.
hint: Coverage × number of layers.
## exercise mcq | What to cut first?
Your fire costs 3 ms. With the render scale at 50% it costs 0.9 ms. What should you work on?
- [x] Overdraw and the fragment shader :: Cost follows the pixels almost one to one.
- [ ] The vertex count :: It is the same at both resolutions, so it cannot explain the difference.
- [ ] The C# script :: CPU time does not depend on render scale.
hint: What changes when you lower the resolution: vertices or pixels?
## check
? Which values are safe in `half`?
- [x] Colours, masks and unit vectors :: They are small, and three digits are enough. Very bright HDR still fits.
- [ ] World positions :: Beyond a few metres the steps become visible.
- [ ] Seconds since start :: The steps grow as the game runs.
? Why does wrapping the phase in C# help, while `frac(_Time.y)` in the shader may not?
- [x] In the shader the large number has already lost its digits :: Wrapping must happen before precision is lost.
- [ ] C# is faster :: Speed is not the point.
- [ ] `frac` does not work with time :: It works, but on a rounded input.
