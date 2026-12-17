# dot-product | Dot product: how much do they agree?
path: 3
minutes: 15
topics: Dot product
prereqs: direction; unit-circle
demo: dot-light
## what
The **dot product** multiplies matching components and adds them up: $\mathbf a\cdot\mathbf b = a_xb_x + a_yb_y + a_zb_z$. The result is one number.

For unit vectors that number is the **cosine of the angle between them**: 1 when they point the same way, 0 at right angles, -1 when opposite.
## why
It is the most useful question in graphics: "are these two directions alike?" Diffuse light, rim light, vision cones, snow on top of rocks, one-sided force fields and fading a trail when seen edge-on are all one dot product with a curve on top.
## intuition
Hold a torch over a table. Straight down, the beam makes a tight bright circle. Tilt it and the same light spreads over a longer patch, so each bit gets less. The dot product of surface direction and light direction is exactly that factor.

Another picture: the dot product is the **shadow** one arrow casts on another. If $\mathbf b$ has length 1, then $\mathbf a\cdot\mathbf b$ is how far $\mathbf a$ reaches along $\mathbf b$. Negative means it reaches backwards.
## math
Two formulas give the same number:

$$\mathbf a\cdot\mathbf b = a_xb_x + a_yb_y + a_zb_z = \lVert\mathbf a\rVert\,\lVert\mathbf b\rVert\cos\theta$$

The left one is cheap to compute, the right one tells you what it means.

Example: $\mathbf a = (3,1)$, $\mathbf b = (1,2)$. Dot = $3 + 2 = 5$. Lengths are $\sqrt{10}$ and $\sqrt 5$, so $\cos\theta = 5/\sqrt{50} = 0.707$ and $\theta = 45°$.

**Compare cosines, not angles.** To test "within 30°", check `dot > cos(30°)`. Cosine **falls** as the angle grows, so the test uses "greater than". No `acos` is needed.

**Remapping**: the raw range is -1 to 1. `saturate` keeps the front half; `* 0.5 + 0.5` keeps everything but softens it.
## formula
$$\hat{\mathbf n}\cdot\hat{\mathbf l} = \cos\theta$$
- $\hat{\mathbf n}$ = unit surface normal
- $\hat{\mathbf l}$ = unit direction **towards** the light
- $\theta$ = angle between them
$$\text{inside cone} \iff \hat{\mathbf d}\cdot\hat{\mathbf f} > \cos\alpha$$
- $\hat{\mathbf d}$ = unit direction to the thing being tested
- $\hat{\mathbf f}$ = unit forward direction of the cone
- $\alpha$ = half-angle of the cone, not the full opening
## try
- Drag L until N·L is zero. The terminator on the ball sits exactly there.
- Switch to half Lambert: the dark side opens up. Valve used this look in Half-Life.
- In Cone mode, widen the angle and compare its cosine in the readout. A wider cone has a smaller number.
## application: Directional masks on props
"Snow on top": `saturate(dot(normalWS, up))`, then sharpen with a smoothstep. Add noise to the dot product **before** the smoothstep and the snow line breaks up naturally instead of following a perfect latitude.

Swap `up` for the hit direction and the same three nodes give you frost spreading from the side that was struck, blood on the near side, or a shield that lights up only where the shot came from.
## unity
A vision cone, with no trigonometry per enemy.
```csharp
[SerializeField, Range(1f, 179f)] float fieldOfView = 90f;
float cosHalf;
void OnValidate() => cosHalf = Mathf.Cos(fieldOfView * 0.5f * Mathf.Deg2Rad);
void Awake() => OnValidate();

bool CanSee(Vector3 target)
{
    Vector3 to = (target - transform.position).normalized;
    return Vector3.Dot(transform.forward, to) > cosHalf;
}
```
## graph
Keep both inputs in the same space, World for both here.
> Normal Vector(World) > Dot Product(0, 1, 0) > Add(noise) > Smoothstep(.4, .6) > out: snow mask
> Normal Vector(World) > Dot Product(Main Light Direction) > Saturate > out: diffuse
## hlsl
A lit ball, from a normal and one dot product, with a rim from a second.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0) * 2.4;
    float r2 = dot(p, p);                                   // squared length is a dot too
    if (r2 > 1.0) return float4(0.05, 0.05, 0.07, 1.0);
    float3 N = float3(p, sqrt(1.0 - r2));
    float3 L = normalize(float3(cos(_Time.y), 0.6, sin(_Time.y)));
    float3 V = float3(0.0, 0.0, 1.0);
    float diffuse = saturate(dot(N, L));
    float rim = pow(1.0 - saturate(dot(N, V)), 3.0);
    float3 col = float3(0.45, 0.35, 0.95) * (diffuse + 0.08) + rim * float3(0.2, 0.7, 0.9);
    return float4(col, 1.0);
}
```
## mistakes
- Using vectors that are not unit length :: The result is scaled by both lengths, so thresholds stop meaning angles. Normalize first.
- Passing the direction the light travels :: Lighting needs the direction **to** the light. With the wrong sign the dark side lights up.
- Dotting vectors from different spaces :: An object-space normal with a world-space light looks right until the object rotates.
## exercise num | Angle test
A turret sees 35° to each side of its forward direction. Which value do you compare the dot product with? Three decimals.
answer: cos(radians(35))
tol: 0.002
trap: cos(radians(70)) :: 70° is the full opening. The dot product measures the angle from the centre line, so use the half-angle.
trap: cos(35) :: That treated 35 as radians. Convert first.
because: $\cos 35° \approx 0.819$. Directions with a dot above it are inside.
hint: The dot product of unit vectors is the cosine of the angle between them.
## exercise pick | Front half only
Horizontal axis: angle between normal and light, 0 to 180° (0 to π). Which curve is `saturate(dot(N, L))`?
view: 0 3.1416 -1.1 1.1
- [x] saturate(cos(x)) :: Cosine falls to 0 at 90°, and saturate holds it there for the side facing away.
- [ ] cos(x) :: Without saturate the dark side goes negative and would subtract light.
- [ ] cos(x)*0.5+0.5 :: This is the wrapped version: still 0.5 at 90°.
- [ ] saturate(1-x/3.1416) :: A straight line. The dot product follows a cosine instead.
hint: What is the value at 90°, the middle of the plot?
## exercise mcq | Reading a sign
`dot(velocity, surfaceNormal)` is negative. What is the particle doing?
- [x] Moving into the surface :: The normal points out, so a velocity that disagrees with it goes in. This is the "is this a real collision?" test.
- [ ] Moving away from it :: That would be a positive dot product.
- [ ] Sliding along it :: Then the dot would be 0.
hint: The normal points away from the surface. Does the velocity agree with it?
## check
? Two unit vectors have dot product 0. They are...
- [x] Perpendicular :: $\cos 90° = 0$.
- [ ] Identical :: That gives 1.
- [ ] Opposite :: That gives -1.
? Why compare with a cosine instead of calling `acos`?
- [x] It is cheaper and gives the same decision :: Cosine is steadily decreasing from 0° to 180°, so the order is preserved, only reversed.
- [ ] `acos` is less exact by design :: Precision near ±1 does suffer, but the main point is the needless cost.
- [ ] `acos` returns degrees :: It returns radians.
