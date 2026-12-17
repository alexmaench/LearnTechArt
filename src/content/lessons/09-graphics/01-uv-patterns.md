# uv-patterns | UVs, tiling and distortion
path: 9
minutes: 15
topics: UV coordinates; Procedural patterns
prereqs: coordinates; functions-graphs
demo: uv
## what
**UV coordinates** say which part of a texture lands where on a surface: U across, V up, usually 0 to 1. They are plain numbers, so you can scale, shift, rotate, fold and bend them **before** the texture is read.
## why
Most shader-driven VFX are UV tricks: scrolling energy, flipbooks, heat haze, flow maps, kaleidoscopes, tiling grids. Change the coordinates and any texture becomes an effect, usually for the price of a few additions.
## intuition
Don't think of moving the picture. Think of every pixel as a person with a note saying where to look. To scroll the picture left, change every note to "a bit further right". This is why UV operations seem to run backwards: multiplying by 2 makes the picture smaller.

`frac` is a clock hand: it counts 0 to 1 and starts over. Give it UVs times five and every pixel believes it is in one of five small copies.
## math
**Tiling and offset**: $\mathbf{uv}' = \mathbf{uv}\cdot\mathbf s + \mathbf o$.

**Cells**: split a scaled UV in two.

$$\text{id} = \lfloor\mathbf{uv}'\rfloor,\qquad \text{local} = \mathbf{uv}' - \lfloor\mathbf{uv}'\rfloor = \mathrm{frac}(\mathbf{uv}')$$

Draw with `local`, vary with `hash(id)`. That pair is behind nearly all procedural patterns.

**Mirror**: $|\mathrm{frac}(x/2)\cdot2-1|$ goes up and comes back down, so neighbouring tiles match at their borders.

**Brick**: shift every other row by half a tile: $x \mathrel{+}= \tfrac12\,(\lfloor y\rfloor \bmod 2)$.

**Distortion**: add a small vector: $\mathbf{uv}' = \mathbf{uv} + s\,(\mathbf n - 0.5)$. The $-0.5$ centres the noise; without it the picture shifts as well as ripples.

**Order matters**: distort then tile bends the grid itself. Tile then distort bends the contents of each tile.
## formula
$$\mathbf{uv}' = R_\theta(\mathbf{uv}-\mathbf c)\,\mathbf s+\mathbf c+\mathbf o$$
- $\mathbf c$ = pivot, usually (0.5, 0.5)
- $R_\theta$ = rotation by θ
- $\mathbf s$ = tiling; larger means more and smaller copies
- $\mathbf o$ = offset; add time to scroll
$$\text{frame uv} = \frac{(\text{col},\;\text{rows}-1-\text{row}) + \mathbf{uv}}{(\text{columns},\;\text{rows})}$$
- $\text{col}, \text{row}$ = flipbook cell, counted from the top left
## try
- Set the pattern to UV colours with Wrap on Repeat, then Mirror. With Mirror the hard colour jumps disappear.
- Raise the wave distortion to 0.03: heat haze. At 0.15: under water.
- Choose Truchet. One tile, flipped at random, makes an endless maze.
## application: Flow maps without the reset
A flow map stores a direction per texel. Moving UVs along it works for a moment, then everything is stretched beyond recognition. So restart: move by `frac(time)`. Now it jumps once per cycle.

The classic fix uses two copies, half a cycle apart. Each is invisible at the moment it resets, because you blend with `abs(frac(t) * 2 - 1)`. Lava, rivers, swirling portals and the surface of gas giants all use these twelve lines.
## unity
`material.mainTextureOffset` creates a new material instance per renderer. A property block doesn't.
```csharp
static readonly int MainST = Shader.PropertyToID("_BaseMap_ST");
MaterialPropertyBlock block;

void SetTiling(Renderer r, Vector2 tiling, Vector2 offset)
{
    block ??= new MaterialPropertyBlock();
    r.GetPropertyBlock(block);
    block.SetVector(MainST, new Vector4(tiling.x, tiling.y, offset.x, offset.y)); // xy scale, zw offset
    r.SetPropertyBlock(block);
}
```
## graph
Tiling And Offset, Rotate, Polar Coordinates, Twirl and Flipbook all output a changed UV.
> UV > Tiling And Offset(5, 5) > Fraction > out: local
> UV > Tiling And Offset(5, 5) > Floor > Random Range > out: random per tile
> Noise > Subtract(.5) > Multiply(strength) > Add(UV) > Sample Texture > out: distorted
## hlsl
The two-phase flow map, with a procedural texture and flow.
```hlsl run
float tex(float2 p)                                            // stands in for a tiling texture
{
    p = abs(frac(p) - 0.5);
    return smoothstep(0.42, 0.30, max(p.x, p.y)) * (0.6 + 0.4 * smoothstep(0.12, 0.16, length(p)));
}
float2 flow(float2 p) { return float2(-p.y, p.x) * exp(-dot(p, p) * 3.0) * 1.6; }

float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0), v = flow(p);
    float t = _Time.y * 0.5, a = frac(t), b = frac(t + 0.5);
    float A = tex((p - v * (a - 0.5)) * 8.0);                  // phase A
    float B = tex((p - v * (b - 0.5)) * 8.0 + 0.5);            // phase B, half a cycle later
    float w = abs(a * 2.0 - 1.0);                              // A is hidden when it resets
    float m = lerp(A, B, w);
    return float4(m * lerp(float3(0.25, 0.15, 0.6), float3(0.4, 0.9, 1.0), saturate(length(v))) + 0.04, 1.0);
}
```
## mistakes
- Uncentred distortion :: Adding noise in 0..1 also shifts the image. Subtract 0.5 first.
- Using `fmod` on coordinates that can be negative :: It returns negative remainders and the pattern mirrors at zero. Use `frac`, or `x - y * floor(x / y)`.
- Scrolling a texture set to Clamp :: The edge pixels smear across the surface. Set the wrap mode to Repeat.
## exercise num | Which tile?
With tiling 4, what is the local U inside its tile at uv.x = 0.7?
answer: frac(0.7*4)
trap: 2 :: That is the tile's index. The local coordinate is what is left over.
trap: 2.8 :: Now take only the fractional part.
because: $0.7\cdot4 = 2.8$: 80% of the way across the third tile (index 2).
hint: Multiply, then drop the whole part.
## exercise fill | Flipbook cell
Complete the code that picks the column and row of `frame` in a sheet with `cols` columns.
template: float col = fmod(frame, ___); float row = ___(frame / cols);
blank: cols
blank: floor
because: Column is the remainder, row is how many complete rows came before.
hint: Frame 5 in a 4-column sheet is in column 1 of row 1, counting from 0.
## exercise pick | Seamless mirror
Which curve repeats a 0..1 texture coordinate so that neighbouring tiles always meet without a seam?
view: 0 4 -0.2 1.2
- [x] 1-abs(frac(x/2)*2-1) :: Up, then back down. The value at the end of one tile is the value at the start of the next.
- [ ] frac(x) :: It jumps from 1 to 0 at every border: a seam, unless the texture itself tiles.
- [ ] saturate(x) :: Clamp: the last pixel is smeared for ever.
- [ ] 0.5+0.5*sin(6.28*x) :: No jump, but the texture gets squeezed near the ends.
hint: A seam is a jump in the curve.
## check
? Multiplying UVs by 3 makes the texture...
- [x] Appear three times, each copy smaller :: Each pixel looks three times further along.
- [ ] Three times larger :: Divide for that.
- [ ] Brighter :: Coordinates carry no brightness.
? You want each tile to have its own random brightness. Which input goes into the hash?
- [x] `floor(uv * n)` :: The same for all pixels of a tile.
- [ ] `frac(uv * n)` :: The same in every tile, different within it: every tile gets identical static.
- [ ] `uv` :: Different for every pixel.
