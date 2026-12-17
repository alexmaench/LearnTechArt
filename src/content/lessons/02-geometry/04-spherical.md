# spherical | Spherical coordinates and even emission
path: 2
minutes: 14
topics: Spherical coordinates
prereqs: polar-rotation
demo: spherical
## what
**Spherical coordinates** place a point in 3D with a radius and two angles: the **azimuth** $\theta$ turns around the vertical axis, and the **polar angle** $\varphi$ tilts down from straight up. Longitude and latitude, with latitude counted from the pole.
## why
Explosions, fountains, cone emitters and sky shaders all work in directions, and a direction is two angles. There is also a trap here that shows up in production: choosing both angles at random does not spread particles evenly.
## intuition
Think of lines on a globe. Near the equator, one degree of longitude covers 111 km. Near the pole it covers almost nothing. If you pick longitude and latitude at random, you hand the same number of particles to the tiny ring at the pole as to the huge ring at the equator. The result has two bright dots at top and bottom.

Archimedes found the cure: slice a sphere into bands of equal **height** and every band has the same surface area. So pick the height at random instead of the angle.
## math
With y up, as in Unity:

$$x = r\sin\varphi\cos\theta,\quad y = r\cos\varphi,\quad z = r\sin\varphi\sin\theta$$

The factor $\sin\varphi$ is the radius of the horizontal ring at that tilt: 0 at the pole, $r$ at the equator.

**Uniform directions**: take random numbers $u_1, u_2$ in $[0,1)$. Set $\theta = 2\pi u_1$ and choose the height $y = 1 - 2u_2$, then $\sin\varphi = \sqrt{1-y^2}$.

**Inside a cone** of half-angle $\varphi_{\max}$: let the height run between $\cos\varphi_{\max}$ and 1 instead.

**Filling a ball**: volume grows with $r^3$, so use $r = R\,\sqrt[3]{u_3}$. A plain random radius crowds the centre. For a flat disc the same reasoning gives $r = R\sqrt{u}$.
## formula
$$\mathbf d = \big(\sin\varphi\cos\theta,\;\cos\varphi,\;\sin\varphi\sin\theta\big)$$
- $\mathbf d$ = unit direction
- $\theta$ = azimuth, 0 to $2\pi$
- $\varphi$ = polar angle from the up axis, 0 to $\pi$
$$y = \mathrm{lerp}(1,\cos\varphi_{\max},u_2),\qquad \sin\varphi=\sqrt{1-y^2}$$
- $u_2$ = uniform random number, 0 to 1
- $\varphi_{\max}$ = cone half-angle; 180° gives the whole sphere
## try
- Switch between Naive and Uniform while looking straight down at the pole.
- Lower the maximum polar angle to 30°. You have a shotgun cone.
- Set φ to 90° and sweep θ: the arrow stays on the equator and you are back to the unit circle.
## application: Directing an explosion
A uniform sphere looks like a dandelion. Real blasts are biased: more debris goes up and away from the ground. Keep the uniform method but remap the random number: `u2 * u2` pulls directions towards the axis, giving a fountain core with a few wide stragglers.

Add speed that depends on the angle (faster near the axis) and the silhouette turns from a ball into a plume. You are designing two curves, density over angle and speed over angle, which is easier to art-direct than a turbulence slider.
## unity
`Random.onUnitSphere` is already uniform. Write your own when you need a cone or a bias.
```csharp
static Vector3 InCone(Vector3 axis, float halfAngleDeg, float bias = 1f)
{
    float u = Mathf.Pow(Random.value, bias);                       // bias > 1: tighter core
    float y = Mathf.Lerp(1f, Mathf.Cos(halfAngleDeg * Mathf.Deg2Rad), u);
    float s = Mathf.Sqrt(Mathf.Max(0f, 1f - y * y));
    float a = Random.value * 2f * Mathf.PI;
    Vector3 local = new Vector3(s * Mathf.Cos(a), y, s * Mathf.Sin(a));
    return Quaternion.FromToRotation(Vector3.up, axis) * local;
}
```
## graph
A sky or sphere shader goes the other way, from a direction to two angles used as UVs.
> View Direction > Normalize > Split > out: x, y, z
> Arctangent2(z, x) > Divide(2π) > Add(.5) > out: U
> y > Arccosine > Divide(π) > One Minus > out: V
## hlsl
Latitude and longitude drawn on a fake sphere, spinning.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0) * 2.4;
    float r2 = dot(p, p);
    if (r2 > 1.0) return float4(0.05, 0.05, 0.07, 1.0);
    float3 n = float3(p, sqrt(1.0 - r2));                     // point on the unit sphere
    float theta = atan2(n.x, n.z) + _Time.y * 0.4;            // azimuth
    float phi = acos(n.y);                                    // polar angle
    float2 g = abs(frac(float2(theta, phi) / PI * 12.0) - 0.5);
    float line_ = smoothstep(0.44, 0.48, max(g.x, g.y));
    float3 col = lerp(float3(0.14, 0.11, 0.32) * (0.4 + n.z), float3(0.3, 0.85, 1.0), line_ * n.z);
    return float4(col, 1.0);
}
```
## mistakes
- Picking φ uniformly at random :: Particles pile up at the poles. Pick the height uniformly, then take `acos`.
- Mixing conventions between sources :: Maths texts often put z up and swap the names θ and φ. Check which angle starts at the up axis.
- Filling a sphere with `direction * Random.value` :: The centre gets crowded. Use the cube root of the random number for an even fill.
## exercise num | Height from the angle
An ember leaves at a polar angle of 60° from straight up, with speed 8. What is the upward part of its velocity?
answer: 8*cos(radians(60))
trap: 8*sin(radians(60)) :: That is the sideways part. The polar angle is measured from the up axis, so up uses cosine.
because: $y = r\cos\varphi = 8 \times 0.5 = 4$.
hint: At an angle of 0° the whole speed points up. Which function is 1 at 0°?
## exercise mcq | Two bright dots
Your burst has dense clusters straight up and straight down. The code picks `theta = random * 2π` and `phi = random * π`. What fixes it?
- [x] `phi = acos(1 - 2 * random)` :: This spreads the height evenly, so every band of the sphere gets particles in proportion to its area.
- [ ] Use more particles :: The clusters get denser too. The distribution itself is uneven.
- [ ] `theta = random * π` :: That removes half of the sphere and leaves both clusters.
hint: Equal steps in φ do not cover equal areas.
hint: Bands of equal height do have equal area.
## exercise fill | Even disc
Complete the code so particles fill a disc of radius `R` evenly.
template: float r = R * ___(u); float2 pos = r * float2(cos(a), ___(a));
blank: sqrt
blank: sin
because: Area grows with $r^2$, so half of the particles must land beyond $r = 0.707R$. The square root does exactly that.
hint: Half of a disc's area lies outside 70.7% of its radius.
## check
? In the formula, what is sin φ geometrically?
- [x] The radius of the horizontal ring at that tilt :: It is 0 at the poles and largest at the equator.
- [ ] The height above the equator :: That is cos φ.
- [ ] The distance from the centre :: That is r, and it does not change with the angles.
? A cone emitter with half-angle 180° covers...
- [x] The whole sphere :: The height then runs from 1 to -1.
- [ ] Half a sphere :: That is 90°.
- [ ] Nothing :: 0° is the case with a single direction.
