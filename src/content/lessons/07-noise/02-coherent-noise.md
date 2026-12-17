# coherent-noise | Value, Perlin and simplex noise
path: 7
minutes: 16
topics: Value noise; Perlin noise; Simplex noise
prereqs: randomness; smoothstep; dot-product
demo: noise {"Grid": 1}
## what
**Coherent noise** is randomness with smooth transitions: neighbouring points have similar values. All types start with random data on a lattice and blend between its points.

- **Value noise** stores a random height at each corner.
- **Perlin** (gradient) **noise** stores a random direction at each corner.
- **Simplex noise** does the same on a lattice of triangles.
## why
Nature is irregular but continuous: clouds, fire, rock, skin, water. Coherent noise is the raw material for all of them. Choosing the type and knowing its range saves you from blocky smoke and from dissolves that never finish.
## intuition
**Value noise**: plant poles of random height on a grid and stretch a cloth over them. The hills always sit exactly on the poles, so you can sense the grid.

**Perlin noise**: at each grid point, fix a small tilted board at ground level, each facing a random way. The cloth follows the boards. It is at height zero on every grid point, and the hills appear in between at irregular places. It looks more natural since nothing peaks on the grid.

**Simplex** uses triangles instead of squares, so there are fewer corners to visit and no horizontal or vertical bias.
## math
For a point $\mathbf p$, split it: cell $\mathbf i = \lfloor\mathbf p\rfloor$, position within it $\mathbf f = \mathbf p - \mathbf i$.

**Value**: hash the four corners and blend them with $u = \mathrm{smoothstep}(\mathbf f)$.

**Perlin**: each corner $\mathbf c$ has a random unit gradient $\mathbf g_c$. Its contribution is a dot product with the vector **from the corner to the point**:

$$n_c = \mathbf g_c\cdot(\mathbf f - \mathbf c)$$

Then blend the four contributions, using smootherstep.

At a corner, $\mathbf f - \mathbf c = 0$, so Perlin noise is exactly 0 there. That is why it looks faded if you sample it only at whole numbers.

**Range**: raw 2D Perlin with unit gradients lies within $\pm\sqrt{1/2}\approx\pm0.707$ and clusters around 0. Implementations scale it differently. Remap before use and check the result with a colour ramp.

**Cost**: corners per sample are $2^n$ on a square lattice (4 in 2D, 8 in 3D) and $n+1$ for simplex (3 in 2D, 4 in 3D).
## formula
$$N(\mathbf p) = \underset{\mathbf c}{\mathrm{blend}}\;\mathbf g_{\mathbf i+\mathbf c}\cdot(\mathbf f-\mathbf c)$$
- $\mathbf i$ = cell, the whole-number part
- $\mathbf f$ = position inside the cell, 0 to 1
- $\mathbf c$ = corner offset, (0,0) to (1,1)
- $\mathbf g$ = random unit vector, from a hash of the corner
$$n_{01} = \tfrac12 + \tfrac12\,a\,N(f\,\mathbf p + \mathbf o)$$
- $f$ = frequency: features per unit
- $a$ = amplitude: contrast
- $\mathbf o$ = offset; animate it to scroll
## try
- Show the lattice with Value noise, then with Perlin. See where the bright spots sit.
- Find a lattice crossing in Perlin mode: it is always mid-grey.
- Raise the amplitude to 2. Contrast increases until the ends clip.
## application: Fire that licks, not crawls
Scrolling one noise texture upwards looks like a moving picture. Multiply or subtract two layers that scroll at different speeds and scales, and shapes appear and vanish on their way up, which is how flames behave.

Then shape it: subtract a vertical gradient so the flame narrows as it rises, and push the result through a steep smoothstep. Use gradient noise for the body. Value noise's blocky peaks show up quickly once you sharpen them.
## unity
`Mathf.PerlinNoise` returns about 0..1 and is 0.4653 at every whole number. Always add a fractional offset.
```csharp
// Organic hover: three independent noise channels
[SerializeField] float amplitude = 0.15f, frequency = 0.6f;
Vector3 home;
float seed;

void Awake() { home = transform.localPosition; seed = Random.value * 100f; }

void Update()
{
    float t = Time.time * frequency;
    Vector3 n = new Vector3(
        Mathf.PerlinNoise(t, seed),
        Mathf.PerlinNoise(t, seed + 31.7f),
        Mathf.PerlinNoise(t, seed + 73.1f)) * 2f - Vector3.one;   // 0..1 to -1..1
    transform.localPosition = home + n * amplitude;
}
```
## graph
Gradient Noise is the Perlin type, Simple Noise is value noise with three octaves. Both return about 0..1.
> UV > Tiling And Offset(scroll up) > Gradient Noise(8) > out: layer A
> UV > Tiling And Offset(scroll faster) > Gradient Noise(14) > Multiply(layer A) > out: flame noise
> flame noise > Subtract(UV.y) > Smoothstep(0, .25) > out: flame mask
## hlsl
Perlin noise from scratch, shaped into a flame.
```hlsl run
float2 grad(float2 c)
{
    float a = frac(sin(dot(c, float2(127.1, 311.7))) * 43758.5453) * TAU;
    return float2(cos(a), sin(a));
}
float perlin(float2 p)
{
    float2 i = floor(p), f = p - i;
    float2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(grad(i), f);
    float b = dot(grad(i + float2(1.0, 0.0)), f - float2(1.0, 0.0));
    float c = dot(grad(i + float2(0.0, 1.0)), f - float2(0.0, 1.0));
    float d = dot(grad(i + float2(1.0, 1.0)), f - float2(1.0, 1.0));
    return lerp(lerp(a, b, u.x), lerp(c, d, u.x), u.y) * 1.414;   // about -1..1
}
float4 frag(float2 uv)
{
    float2 p = float2((uv.x - 0.5) * _Aspect, uv.y);
    float n = perlin(p * 5.0 - float2(0.0, _Time.y * 2.2)) + 0.6 * perlin(p * 11.0 - float2(3.0, _Time.y * 3.6));
    p.x += n * 0.09 * uv.y;                                        // sway more near the tip
    float body = 1.0 - abs(p.x) * 5.0 / (1.15 - uv.y * 0.9);
    float h = saturate(body + n * 0.45 - uv.y * 1.1 + 0.15);
    float3 col = float3(h * 1.8, h * h * 1.4, h * h * h * 1.6) * float3(0.7, 0.9, 1.6);
    return float4(col + 0.03, 1.0);
}
```
## mistakes
- Assuming noise covers 0 to 1 evenly :: It bunches in the middle. A threshold of 0.1 may remove nothing. Remap first.
- Sampling Perlin noise at whole numbers :: You get the same value every time. Multiply the frequency by something that is not an integer, or add 0.5.
- Moving noise in one direction only :: It reads as a sliding image. Combine two layers, or move through a third dimension.
## exercise num | A corner's share
In Perlin noise, the corner at (0, 0) has gradient (0.6, 0.8). The point sits at f = (0.5, 0.25). What is this corner's contribution?
answer: 0.6*0.5+0.8*0.25
because: The dot product of the gradient with the offset from the corner: $0.3 + 0.2 = 0.5$.
trap: 0.75 :: You added the components of f. Multiply each with the matching gradient component first.
hint: Contribution = gradient · (point − corner).
## exercise mcq | Why is it zero?
Your displaced mesh has one vertex at every whole unit and you displace by `perlin(position.xz)`. Nothing moves. Why?
- [x] Perlin noise is 0 at every lattice point :: The offset from the corner is zero, so the dot product is too. Scale the input, for example by 0.37.
- [ ] The amplitude is too low :: Zero times any amplitude is zero.
- [ ] Perlin noise only works in fragment shaders :: It is plain maths and runs in any stage.
hint: What is f when p is a whole number?
## exercise match | One slice of noise
Match the frequency and amplitude of this one-dimensional noise.
f: 0.5+a*noise(f*x)
params: a 0 1 0.05 0.2; f 0.5 6 0.5 1
target: a=0.45 f=3
view: 0 4 -0.2 1.2
because: Frequency squeezes the horizontal axis, amplitude stretches the vertical one. These are the same four dials as in [[functions-graphs]].
hint: Count the bumps first and ignore their height.
## check
? What does Perlin noise store at each lattice point?
- [x] A random direction :: The height there is always 0.
- [ ] A random height :: That is value noise.
- [ ] A random colour :: Any of them can be coloured afterwards.
? Which type shows its grid the most?
- [x] Value noise :: Its extremes sit on the lattice points.
- [ ] Perlin noise :: Less so, with a slight bias at 45° and 90°.
- [ ] Simplex noise :: It has the least direction bias.
