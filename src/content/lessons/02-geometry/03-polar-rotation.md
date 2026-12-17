# polar-rotation | Rotation and polar coordinates
path: 2
minutes: 16
topics: Rotations; Polar coordinates
prereqs: unit-circle; distance
demo: polar
## what
**Polar coordinates** name a point by its distance from the centre and its angle: $(r, \theta)$ instead of $(x, y)$. **Rotation** adds to that angle and leaves the distance alone.
## why
Anything that spins, spirals, radiates or wraps round a centre becomes simple in polar form. A spiral galaxy in x and y is a headache. In polar coordinates it is stripes.
## intuition
Take a fan of paper. Folded flat, its creases are straight parallel lines. Open it into a circle and they radiate from the centre. Polar coordinates are that opening: paint vertical stripes on a $(\theta, r)$ sheet, wrap it, and you get spokes. Paint horizontal stripes and you get rings. Paint diagonal stripes and you get a spiral.

So design the pattern flat, where it is easy, and let the coordinates bend it.
## math
**To polar**: $r = \sqrt{x^2+y^2}$ and $\theta = \operatorname{atan2}(y, x)$. Use `atan2`, not `atan(y/x)`, because the division loses which quadrant you are in.

**From polar**: $x = r\cos\theta$, $y = r\sin\theta$.

**Rotation** by $\alpha$: the new angle is $\theta + \alpha$. Expanding $\cos(\theta+\alpha)$ and $\sin(\theta+\alpha)$ gives a version that needs no `atan2`:

$$x' = x\cos\alpha - y\sin\alpha, \qquad y' = x\sin\alpha + y\cos\alpha$$

**Swirl**: make $\alpha$ depend on $r$. Points near the centre turn more than points far away.

**The seam**: `atan2` jumps from $\pi$ to $-\pi$ along the negative x axis. A pattern repeats cleanly across it only if it contains a whole number of cycles per turn, which is why the number of arms must be an integer.
## formula
$$m = \cos\big(n\,\theta + k\,r - \omega t\big)$$
- $n$ = number of arms, a whole number
- $\theta$ = angle from `atan2`, $-\pi$ to $\pi$
- $k$ = twist: how much the arms bend as they go outwards
- $r$ = distance from the centre
- $\omega$ = spin speed
$$\begin{pmatrix}x'\\y'\end{pmatrix} = \begin{pmatrix}\cos\alpha & -\sin\alpha\\ \sin\alpha & \cos\alpha\end{pmatrix}\begin{pmatrix}x\\y\end{pmatrix}$$
- $\alpha$ = angle in radians, counter-clockwise when y points up
## try
- Set Twist to 0 for straight rays, then push it up. The spokes bend into a spiral without any new code.
- Raise the rings. Each term in the cosine adds one behaviour.
- Open the Rotation and swirl playground and compare rotating by a constant with rotating by a falloff.
## application: Portal distortion
Scroll a tiling noise texture in polar space: `uv = float2(angle / TAU * 3, log(r) + time)`. The noise streams into the centre, and the `log` keeps its features in proportion as they shrink, so the flow looks endless.

Two details separate a good portal from a tutorial one. The tiling along the angle must be a whole number, or a seam line appears. And texture reads across the `atan2` jump produce a thin line of wrong MIP level, because the GPU sees a huge UV change between neighbouring pixels: sample with explicit gradients or a fixed MIP.
## unity
Rotating a 2D offset on the CPU, for example to sweep a beam emitter.
```csharp
static Vector2 Rotate(Vector2 v, float degrees)
{
    float a = degrees * Mathf.Deg2Rad;
    float s = Mathf.Sin(a), c = Mathf.Cos(a);
    return new Vector2(v.x * c - v.y * s, v.x * s + v.y * c);
}
```
## graph
Unity's Polar Coordinates node returns radius in R (already doubled, 1 at the edge) and the angle in G as -0.5 to 0.5, not radians.
> UV > Polar Coordinates(center .5) > Split > out: R and G
> G > Multiply(arms) > Add(R × twist) > Subtract(Time) > Multiply(2π) > Cosine > out: spiral
> UV > Twirl(center .5, strength) > out: ready-made swirl
## hlsl
A portal: polar coordinates feeding a tiling pattern.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float r = length(p) + 0.0001, a = atan2(p.y, p.x);
    float2 polar = float2(a / TAU, log(r));                       // a tube seen from its end
    float w = sin((polar.x * 6.0 + polar.y * 1.5) * TAU + _Time.y * 4.0);
    float w2 = sin((polar.x * -9.0 + polar.y * 2.5) * TAU + _Time.y * 5.0);
    float v = pow(saturate(0.5 + 0.3 * w + 0.2 * w2), 2.0);
    float mask = smoothstep(0.46, 0.34, r) * smoothstep(0.0, 0.15, r);
    float ring = exp(-abs(r - 0.38) * 40.0);
    float3 col = lerp(float3(0.25, 0.1, 0.7), float3(0.3, 0.9, 1.0), v) * v * mask + ring * float3(0.5, 0.7, 1.0);
    return float4(col, 1.0);
}
```
## mistakes
- Swapping the arguments of atan2 :: It is `atan2(y, x)`. Swapped, the angle starts at the top and runs clockwise.
- Rotating without moving the pivot to zero :: Subtract 0.5 first and add it back after, or the texture swings around its corner.
- Expecting the image to rotate the same way as the UVs :: Rotating the coordinates by +30° makes the picture appear rotated by -30°.
- Using 2.5 arms :: A visible seam appears on the left side. Keep arm counts whole.
## exercise num | Angle of a direction
A hit direction is (-1, 1). What angle does `atan2(y, x)` return, in degrees?
answer: degrees(atan2(1,-1))
unit: degrees
tol: 0.5
trap: -45 :: That is what `atan(y / x)` returns. Dividing lost the information that x is negative.
trap: 45 :: That would be (1, 1). Here x points left.
because: The direction is up and to the left, halfway between 90° and 180°: 135°.
hint: Sketch it: one step left, one step up.
## exercise bug | Spin around the middle
The texture should spin around its centre. It swings around the bottom left corner.
```hlsl
float s = sin(_Angle), c = cos(_Angle);
float2 p = uv;
p = float2(p.x * c - p.y * s, p.x * s + p.y * c);
float4 col = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, p + 0.5);
```
bug: 2
because: A rotation always turns around (0, 0). Subtracting 0.5 puts the texture centre there; the `+ 0.5` in line 4 already moves it back.
fix: float2 p = uv - 0.5;
hint: Which point does a rotation leave in place?
hint: Line 4 adds 0.5 back. Where was it removed?
## exercise mcq | Read the pattern
What does `step(0.5, frac(r * 10.0 + theta / TAU))` draw, with r the radius and theta from `atan2`?
- [x] A single spiral that winds outwards :: One turn adds exactly 1 to the input, which is one stripe. Each ring connects to the next one out.
- [ ] Ten separate rings :: That is `frac(r * 10)` without the angle term.
- [ ] Ten straight rays :: Rays need the angle multiplied and no radius.
hint: Follow the pattern around one full turn. By how much does the input change?
## check
? What does polar coordinate r hold?
- [x] Distance from the centre :: And theta holds the direction.
- [ ] Rotation in radians :: That is theta.
- [ ] The red channel :: In Unity's node the radius does arrive in the R output, but that is only packing.
? Why must a radial pattern repeat a whole number of times per turn?
- [x] The angle jumps at ±π, and only whole cycles line up there :: The end of the last cycle meets the start of the first.
- [ ] Trig functions need integers :: They accept any number.
- [ ] To keep the shader cheap :: Cost does not change.
