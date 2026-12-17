# fbm-warping | FBM and domain warping
path: 7
minutes: 15
topics: Fractal Brownian Motion (FBM); Domain warping
prereqs: coherent-noise
demo: fbm
## what
**Fractal Brownian motion** (FBM) adds several layers of noise, each with finer detail and less strength than the last. The layers are called **octaves**.

**Domain warping** bends the coordinates with noise before sampling the noise, turning soft blobs into swirls and filaments.
## why
One layer of noise looks like blurry blobs. Real smoke has billows with smaller billows on them. FBM is the recipe for that, and domain warping makes it look like it flows. Between them they cover most smoke, cloud, fire, nebula and magic textures.
## intuition
Draw a coastline. First the big bays, then the coves, then the rocks. Each pass adds smaller shapes and pushes the line less. That is FBM.

For warping, print the noise on a rubber sheet and drag a messy finger across it. Straight edges fold into curls. What you drag with is another noise, so the folds look natural.
## math
$$\mathrm{fbm}(\mathbf p) = \sum_{i=0}^{n-1} g^i\,N(l^i\mathbf p)$$

- **Lacunarity** $l$: how much finer each octave is, usually 2. Using 2.02 or so stops lattices from lining up.
- **Gain** $g$: how much weaker. At 0.5, each octave has half the strength. Higher is rougher, lower is softer.

**Range**: amplitudes add up to $\frac{1-g^n}{1-g}$, close to 2 for $g = 0.5$. Divide by the sum to keep the result stable when you change the number of octaves.

**When to stop**: an octave whose features are smaller than two pixels adds only flicker and cost. At 256 pixels, base frequency 4 allows about $\log_2(256/2/4) = 5$ doublings.

**Domain warp**: $f(\mathbf p) = \mathrm{fbm}\big(\mathbf p + w\,\mathbf q(\mathbf p)\big)$, where $\mathbf q$ is a vector made of two independent noises. It folds space, so its gradients get large where folds pile up: those are the filaments.

**Variants**: $|N|$ gives creases (turbulence). $1-|N|$ gives ridges: lightning, veins, mountain crests.
## formula
$$n(\mathbf p) = \mathrm{fbm}\big(\mathbf p + w\,\mathbf q(\mathbf p)\big)$$
- $\mathbf q$ = two-channel noise, low frequency is enough
- $w$ = warp strength: 0 none, 1 smoky, 3 marbled
$$A_i = g^i,\qquad f_i = f_0\,l^i$$
- $A_i$ = strength of octave i
- $f_i$ = frequency of octave i
- $g$ = gain, 0 to 1
- $l$ = lacunarity, about 2
## try
- In Grayscale with warp 0, step the octaves from 1 to 8. After which one can you no longer tell the difference?
- Raise the gain to 0.8: sand. Lower it to 0.3: fog.
- Choose Plasma and sweep the warp. The bright lines are the places where noise crosses 0.5.
## application: Smoke sheets that hold up
Tile-able smoke for particles has three jobs: a clear silhouette, broad light and dark shapes, and some detail. Use 2 low octaves for the shapes, warp them, then add 2 or 3 octaves for detail at low gain. A single slider for "detail" that only drives the gain is easier to direct than an octave count.

Animate by moving the warp input slowly and the main input hardly at all. The smoke then churns in place and evolves, instead of sliding through the sprite.
## unity
FBM in real time costs per octave and per overlapping particle. Bake it when you can.
```csharp
// Bake a tiling FBM texture once, in the editor or at load
static float Fbm(Vector2 uv, int octaves, float gain, int baseFreq)
{
    float sum = 0, amp = 1, total = 0;
    int freq = baseFreq;                                      // whole numbers keep it tiling
    for (int i = 0; i < octaves; i++)
    {
        sum += amp * Unity.Mathematics.noise.pnoise(
            new Unity.Mathematics.float2(uv.x, uv.y) * freq + 0.5f,
            new Unity.Mathematics.float2(freq, freq));        // periodic Perlin, -1..1
        total += amp;
        amp *= gain;
        freq *= 2;
    }
    return sum / total * 0.5f + 0.5f;
}
```
## graph
Build one octave as a Sub Graph with inputs for scale and strength, then chain copies.
> UV > Gradient Noise(4) > Multiply(.5) > out: A
> UV > Gradient Noise(8) > Multiply(.25) > Add(A) > out: B
> UV > Gradient Noise(2) > Subtract(.5) > Multiply(warp) > Add(UV) > out: warped UV for A and B
## hlsl
Ridged, warped noise: electric plasma.
```hlsl run
float hash(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float noise(float2 p)
{
    float2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f);
    return lerp(lerp(hash(i), hash(i + float2(1.0, 0.0)), u.x),
                lerp(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x), u.y) * 2.0 - 1.0;
}
float fbm(float2 p)
{
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.02 + 17.3; a *= 0.5; }
    return s;
}
float4 frag(float2 uv)
{
    float2 p = uv * float2(_Aspect, 1.0) * 3.0;
    float t = _Time.y * 0.25;
    float2 q = float2(fbm(p + t), fbm(p + float2(5.2, 1.3) - t));   // where to bend
    float n = fbm(p + 1.8 * q);
    float ridge = pow(1.0 - abs(n), 14.0);                          // thin line where n crosses 0
    float3 col = ridge * float3(0.55, 0.6, 1.6) + (n * 0.5 + 0.5) * float3(0.10, 0.05, 0.25);
    return float4(col, 1.0);
}
```
## mistakes
- Adding octaves until it looks detailed :: Each one costs as much as the first. Above 5 you rarely see a change in motion. Fix the shapes before adding detail.
- Using the same noise for both warp channels :: The warp then moves everything along one diagonal. Offset the second channel's input.
- Leaving the sum unnormalized :: Changing octaves also changes brightness and the dissolve's timing. Divide by the total amplitude.
## exercise num | Strength of an octave
With gain 0.5 and a first octave of strength 1, how strong is the fourth octave?
answer: 0.5^3
trap: 0.0625 :: The first octave has index 0, so the fourth has been halved three times.
because: $1 \to 0.5 \to 0.25 \to 0.125$.
hint: Write down the strengths one by one, beginning with 1.
## exercise mcq | Too soft
Art direction says: "the smoke has good big shapes but feels like cotton wool; give it some grit". What do you change first?
- [x] Raise the gain :: The finer octaves gain strength and the big shapes stay where they are.
- [ ] Raise the base frequency :: The big shapes shrink too, and those were approved.
- [ ] Raise the warp :: This changes the shapes into swirls, not the surface into grit.
hint: Which control affects only the fine octaves?
## exercise fill | Ridged noise
Complete the line that turns noise `n` (range -1 to 1) into thin bright lines where it crosses zero.
template: float ridge = pow(___ - abs(___), _Sharpness);
blank: 1 | 1.0
blank: n
because: `abs(n)` is 0 at the crossing and grows to both sides. Subtracting it from 1 puts the peak on the crossing, and `pow` thins it.
hint: Where should the result be 1?
## check
? Lacunarity of 2 means each octave...
- [x] Has twice the frequency of the one before :: Features are half the size.
- [ ] Is twice as strong :: Strength is the gain, and it goes down.
- [ ] Costs twice as much :: Every octave costs the same.
? Domain warping changes...
- [x] Where the noise is sampled :: The coordinates are bent before the lookup.
- [ ] The colours of the result :: That is a gradient map.
- [ ] The number of octaves :: They are separate controls.
