# filtering | Texture sampling and filtering
path: 9
minutes: 14
topics: Texture sampling; Bilinear interpolation; Trilinear interpolation; Texture filtering
prereqs: uv-patterns; lerp-remap; exponents-logs
demo: filtering
## what
**Sampling** reads a texture at a UV. Since the UV almost never falls exactly on one texel, the GPU blends neighbours: that is **filtering**.

- **Point** takes the nearest texel.
- **Bilinear** blends the four nearest.
- **Trilinear** also blends two MIP levels.
## why
Filter settings decide whether a mask is crisp or smeared, whether a flipbook bleeds into the next frame, whether distant ground shimmers and how much a texture read costs. They also explain why a 32-pixel gradient shows steps.
## intuition
Imagine lamps on a grid, one per texel, each at the **centre** of its square. Standing exactly under one, you get only its light. Between four of them, you get a mix weighted by how close you are to each.

Now fly high up: a single pixel covers hundreds of lamps. Reading four would be a lottery, and it flickers as you move. MIP maps are the answer: the averages were computed beforehand, at half size, quarter size, and so on. Pick the size at which one texel is about one pixel.
## math
**Bilinear** is three lerps. Convert to texel space and step back half a texel, since centres lie at .5:

$$\mathbf p = \mathbf{uv}\cdot N - 0.5,\quad \mathbf i=\lfloor\mathbf p\rfloor,\quad \mathbf f=\mathbf p-\mathbf i$$

$$T = \mathrm{lerp}\big(\mathrm{lerp}(t_{00},t_{10},f_x),\,\mathrm{lerp}(t_{01},t_{11},f_x),\,f_y\big)$$

The four weights, such as $(1-f_x)(1-f_y)$ for $t_{00}$, always add up to 1.

**Choosing the MIP**: work out how many texels one pixel covers, $\rho$, from the derivatives of the UV. Then

$$\lambda = \log_2\rho$$

$\rho = 1$ is MIP 0, $\rho = 8$ is MIP 3. Trilinear blends levels $\lfloor\lambda\rfloor$ and $\lfloor\lambda\rfloor+1$ with the fraction of $\lambda$, so no line shows where one level changes to the next.

**Memory**: $1 + \tfrac14+\tfrac1{16}+\dots = \tfrac43$. A full MIP chain costs one third extra.

**Anisotropic** filtering takes several samples along the stretched direction when a surface is seen at a shallow angle.
## formula
$$T=(1-f_x)(1-f_y)\,t_{00}+f_x(1-f_y)\,t_{10}+(1-f_x)f_y\,t_{01}+f_xf_y\,t_{11}$$
- $t_{00}\dots t_{11}$ = the four nearest texels
- $f_x, f_y$ = position between their centres, 0 to 1
$$\lambda=\log_2\max\left(\left\lVert\tfrac{\partial\mathbf{uv}}{\partial s_x}\right\rVert,\left\lVert\tfrac{\partial\mathbf{uv}}{\partial s_y}\right\rVert\right)N$$
- $\lambda$ = MIP level; below 0 means the texture is magnified
- $N$ = texture size in texels
- $s_x, s_y$ = screen pixels
## try
- Switch between Point and Bilinear with the texel centres marked. At each centre both give the same value.
- Choose Smooth weights: the creases along the lines between texels disappear. Same four reads.
- Turn trilinear off and drag the MIP slider slowly. The sudden change is what you would see as a line on the ground.
## application: Clean flipbooks and dissolve masks
**Bleeding frames**: bilinear at the edge of a flipbook cell reads the neighbouring frame, and higher MIPs do so much more. Leave an empty margin in every cell and limit the number of MIP levels.

**Missing detail on dissolves**: MIPs average noise towards mid-grey. From a distance a threshold of 0.8 then removes everything at once. Use a lower threshold range with distance, or turn MIPs off for small masks.

**Data textures** such as flow maps and normals should be marked as non-colour (sRGB off), or the filter blends and decodes values that were never brightness.
## unity
Create textures from code with the correct sampling for their purpose.
```csharp
// Lookup table: exact values, no neighbours, no MIPs, not a colour
var lut = new Texture2D(256, 1, TextureFormat.RHalf, mipChain: false, linear: true)
{
    filterMode = FilterMode.Bilinear,
    wrapMode = TextureWrapMode.Clamp          // Repeat would blend the last texel with the first
};

// Texel centres: sample pixel i of n at (i + 0.5) / n
for (int i = 0; i < 256; i++)
    lut.SetPixel(i, 0, new Color(curve.Evaluate((i + 0.5f) / 256f), 0, 0));
lut.Apply(updateMipmaps: false);
```
## graph
Use a Sampler State node to override filter and wrap without touching the import settings.
> UV > Sample Texture 2D(Sampler State: Linear, Clamp) > out: filtered
> UV > Sample Texture 2D LOD(LOD 3) > out: blurred, also allowed in the vertex stage
## hlsl
Bilinear by hand, next to smoothed weights: the "better filtering" trick for magnified masks.
```hlsl run
float texel(float2 ij) { return step(0.5, frac(sin(dot(ij, float2(12.9898, 78.233))) * 43758.5453)); }

float4 frag(float2 uv)
{
    const float N = 9.0;
    float2 p = uv * float2(_Aspect, 1.0) * N - 0.5;          // texel centres at half integers
    float2 i = floor(p), f = p - i;
    float split = step(0.5, uv.x);
    float2 w = lerp(f, f * f * f * (f * (f * 6.0 - 15.0) + 10.0), split);   // right half: smooth
    float t = lerp(lerp(texel(i), texel(i + float2(1.0, 0.0)), w.x),
                   lerp(texel(i + float2(0.0, 1.0)), texel(i + float2(1.0, 1.0)), w.x), w.y);
    float bar = smoothstep(0.004, 0.002, abs(uv.x - 0.5));
    return float4(lerp(float3(0.08, 0.07, 0.14), float3(0.6, 0.5, 1.0), t) + bar, 1.0);
}
```
## mistakes
- Forgetting the half texel :: A lookup at `i / n` reads between two texels. Use `(i + 0.5) / n`.
- Using `SAMPLE_TEXTURE2D` in a vertex shader :: There are no screen derivatives there, so no MIP can be chosen. Use the LOD version.
- Leaving MIPs on for screen-space textures and lookup tables :: They are never minified, and wrong levels get picked at discontinuities.
## exercise num | Blend four texels
The four texels are t00 = 0, t10 = 1, t01 = 0, t11 = 1. What does bilinear return at f = (0.25, 0.6)?
answer: 0.25
trap: 0.15 :: You multiplied fx and fy. Do the two horizontal lerps first, then blend them.
because: Both rows give $\mathrm{lerp}(0,1,0.25)=0.25$. The vertical blend of two equal numbers changes nothing.
hint: Do the bottom row first: lerp(t00, t10, fx).
## exercise num | Pick the MIP
A 1024-texel texture is drawn 64 pixels wide on screen. Which MIP level fits?
answer: log2(1024/64)
because: One pixel covers 16 texels and $\log_2 16 = 4$. Level 4 is 64 texels wide: one texel per pixel.
trap: 16 :: That is how many texels one pixel covers. The level is the log2 of this.
hint: How many texels lie under one pixel?
## exercise mcq | Seam in the portal
Your polar-coordinate portal has a thin noisy line where the angle wraps from 1 to 0. Texture and tiling are correct. Why?
- [x] The UV jump between two neighbouring pixels makes the GPU choose a tiny MIP :: The derivative is huge there. Sample with a fixed LOD, or pass derivatives computed without the jump.
- [ ] The texture is too low in resolution :: That would blur everywhere.
- [ ] `atan2` is imprecise there :: The value is right, only its derivative across pixels is wrong.
hint: How does the GPU decide which MIP level to read?
## check
? How many texels does one trilinear sample blend?
- [x] 8 :: Four from each of two MIP levels.
- [ ] 4 :: That is bilinear.
- [ ] 3 :: The "tri" counts the directions: U, V and MIP.
? What do MIP maps mainly prevent?
- [x] Shimmering when textures are minified :: Each pixel reads a prepared average.
- [ ] Blur when textures are magnified :: MIP 0 is the sharpest there is.
- [ ] High memory use :: They add a third.
