# gradients | Partial derivatives and the gradient
path: 6
minutes: 15
topics: Partial derivatives; Gradients
prereqs: derivatives; dot-product
demo: gradient
## what
When a value depends on several inputs, such as height over x and y, a **partial derivative** measures the slope along one of them while the others stay fixed.

Put the partial derivatives in a vector and you have the **gradient**. It points in the direction of steepest increase, and its length is how steep that is.
## why
The gradient turns any scalar field into directions. Height gives normals. Density gives smoke a force away from crowded places. A distance field gives the direction to the nearest surface. Noise gives flow. It is the bridge between textures and vectors.
## intuition
Stand on a hillside in fog. Take one step east and note how much you climbed. Come back, take one step north and note that too. Those two numbers are enough to know which way is straight uphill: if east climbed 2 and north climbed 1, uphill is "2 east for every 1 north".

Walk at right angles to it and you stay level. That is a contour line on a map. So water runs against the gradient, and paths along the contour swirl round the hill.
## math
$$\nabla h = \left(\frac{\partial h}{\partial x},\;\frac{\partial h}{\partial y}\right)$$

For $h = x^2 + 3y$: hold y still and get $\partial h/\partial x = 2x$; hold x still and get $\partial h/\partial y = 3$. At $(1, 0)$ the gradient is $(2, 3)$.

**Slope in any direction** $\hat{\mathbf u}$ is $\nabla h\cdot\hat{\mathbf u}$. A dot product is largest when the directions agree, and this is why the gradient points straight uphill.

**Normal of a height field.** Two vectors lie in the surface: $(1, 0, h_x)$ and $(0, 1, h_y)$. Their cross product is $(-h_x, -h_y, 1)$. Normalize and you have the normal. The minus signs mean normals lean **away** from the slope.

**Rotating the gradient by 90°** gives $(h_y, -h_x)$: a flow along the contours that never piles up. With noise as $h$ this is curl noise, used in [[particle-sim]].
## formula
$$\mathbf N = \mathrm{normalize}\left(-\frac{\partial h}{\partial x},\;-\frac{\partial h}{\partial y},\;1\right)$$
- $h$ = height as a function of x and y
- $\partial h/\partial x$ = slope when only x changes
- $\mathbf N$ = surface normal, with z as the up axis (tangent space)
$$\frac{\partial h}{\partial x}\approx\frac{h(x+\varepsilon,y)-h(x-\varepsilon,y)}{2\varepsilon}$$
- $\varepsilon$ = small step, about one texel for textures
## try
- Drag the probe to a summit. The gradient vanishes and the normal points straight up.
- Set particles to Downhill, then Along contours. Same field, rotated by 90°.
- Raise the ripple frequency. Small height, large slope: fine detail dominates normals.
## application: Distortion from any mask
Refraction effects need a direction to push the background. Take the gradient of the mask you already have: for a shockwave ring, $\nabla(\text{ring})$ points across the ring, so the background bends outwards on one side and inwards on the other, as a real pressure wave would.

This replaces a hand-painted distortion texture, follows the ring at every size, and costs two extra evaluations of the mask. The same goes for heat haze over a fire: the gradient of the flame's noise.
## unity
Bake normals from a height map on the CPU, for generated terrain or splats.
```csharp
static Color[] NormalsFromHeight(float[] h, int size, float strength)
{
    var result = new Color[size * size];
    float At(int x, int y) => h[Wrap(y, size) * size + Wrap(x, size)];
    for (int y = 0; y < size; y++)
    for (int x = 0; x < size; x++)
    {
        float dx = (At(x + 1, y) - At(x - 1, y)) * 0.5f * strength;   // slope per texel
        float dy = (At(x, y + 1) - At(x, y - 1)) * 0.5f * strength;
        Vector3 n = new Vector3(-dx, -dy, 1f).normalized;
        result[y * size + x] = new Color(n.x * .5f + .5f, n.y * .5f + .5f, n.z * .5f + .5f);
    }
    return result;
    static int Wrap(int i, int n) => ((i % n) + n) % n;
}
```
## graph
Normal From Height uses screen derivatives: quick, but slightly blocky. Two offset samples look better.
> UV > Add(ε, 0) > Height function > Subtract(Height) > Divide(ε) > out: slope x
> slope x, slope y > Negate > Combine(z = 1) > Normalize > out: normal TS
> Ring mask > two offsets > Multiply(strength) > Add(Screen Position) > Scene Color > out: distortion
## hlsl
The gradient of a ring used to bend a background.
```hlsl run
float ring(float2 p, float r) { return exp(-pow(abs(length(p) - r) * 12.0, 2.0)); }

float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float t = frac(_Time.y * 0.5), r = t * 0.8;
    const float e = 0.004;
    float2 g = float2(ring(p + float2(e, 0.0), r) - ring(p - float2(e, 0.0), r),
                      ring(p + float2(0.0, e), r) - ring(p - float2(0.0, e), r)) / (2.0 * e);
    float2 q = p - g * 0.006 * (1.0 - t);                    // push the lookup along the gradient
    float checker = fmod(abs(floor(q.x * 12.0) + floor(q.y * 12.0)), 2.0);
    float3 col = lerp(float3(0.09, 0.08, 0.14), float3(0.26, 0.22, 0.48), checker);
    return float4(col + ring(p, r) * (1.0 - t) * float3(0.1, 0.25, 0.3), 1.0);
}
```
## mistakes
- Dropping the minus signs in the normal :: Bumps become dents. A quick test: light from the right must brighten the right side of a bump.
- Scaling the finished normal to change strength :: Scale the two slopes **before** normalizing. Scaling afterwards changes nothing useful.
- Sampling with an offset smaller than a texel :: Both reads fall on the same blended texels and the normals look stepped.
## exercise num | Partial derivative
For $h(x, y) = 2x^2 + 5xy$, what is $\partial h/\partial x$ at the point (1, 2)?
answer: 4*1+5*2
trap: 4 :: Do not drop the second term: with y fixed, 5xy has slope 5y.
trap: 12 :: That is the height itself at (1, 2).
because: Holding y fixed, $\partial h/\partial x = 4x + 5y = 14$.
hint: Treat y as if it were a plain number such as 2.
## exercise place | Which way is uphill?
At the origin, one step in +x raises the height by 2 and one step in +y lowers it by 1. Drag the point to the tip of the gradient.
draw: circle 0 0 1 0 mute
start: 0 1.5
target: 2 -1
view: -4 4 -3 3
because: The gradient is simply (slope along x, slope along y) = $(2, -1)$.
hint: The components of the gradient are the two slopes you were given.
## exercise mcq | Flow choice
You want embers to circle around bright spots of a noise texture instead of collecting there. Which velocity?
- [x] The gradient rotated by 90° :: It runs along the contour lines, so particles go round peaks.
- [ ] The gradient :: They climb to the bright spots and pile up.
- [ ] Minus the gradient :: They drain into the dark spots and pile up there.
hint: Which direction neither climbs nor descends?
## check
? The gradient at a point is perpendicular to...
- [x] The contour line through that point :: Along a contour the height does not change.
- [ ] The x axis :: Only by chance.
- [ ] The surface normal :: That is 3D. The gradient of a height lives in the flat xy plane.
? Why is the normal $(-h_x, -h_y, 1)$ and not $(h_x, h_y, 1)$?
- [x] A surface that rises to the right faces left :: The normal leans away from the uphill side.
- [ ] Convention only :: A wrong sign turns bumps into dents.
- [ ] To keep it unit length :: Signs do not change length.
