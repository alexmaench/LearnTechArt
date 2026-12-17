# ray-intersections | Rays against planes and spheres
path: 9
minutes: 15
topics: Ray-plane intersections; Ray-sphere intersections; Geometric intersections
prereqs: dot-product; expressions
demo: ray
## what
A **ray** is a starting point and a direction: $\mathbf O + t\,\mathbf d$ with $t\ge0$. An **intersection** asks for which $t$ the ray meets a shape. The smallest positive $t$ is the first hit.
## why
Mouse picking, laser beams, portals with depth, fake interiors behind windows, planet atmospheres, eye shaders and volumetric fog spheres are all rays against simple shapes. Solved exactly, with no marching and no mesh, at a handful of instructions per pixel.
## intuition
Walk straight ahead in the dark with a tape measure. "How many steps until I touch the wall?" For a flat wall, take the gap between you and the wall and divide by how quickly you close it. Walk parallel to it and you never arrive.

For a ball, first find the point of your path that passes closest to its centre. If that is further away than the radius, you miss. If not, the ball's surface is the same distance before and after that point: one way in, one way out.
## math
**Plane** through $\mathbf Q$ with normal $\hat{\mathbf n}$. A point lies on it when $(\mathbf p-\mathbf Q)\cdot\hat{\mathbf n} = 0$. Insert the ray and solve for $t$:

$$t = \frac{(\mathbf Q-\mathbf O)\cdot\hat{\mathbf n}}{\mathbf d\cdot\hat{\mathbf n}}$$

The top is the gap, the bottom the closing speed. Near 0 the ray is parallel.

**Sphere** with centre $\mathbf S$ and radius $r$. Let $\mathbf m = \mathbf O-\mathbf S$. Requiring $\lVert\mathbf m+t\,\mathbf d\rVert^2 = r^2$, with unit $\mathbf d$, gives

$$t^2 + 2bt + c = 0,\quad b = \mathbf m\cdot\mathbf d,\quad c = \mathbf m\cdot\mathbf m - r^2$$

$$t = -b\pm\sqrt{b^2-c}$$

The number under the root, the **discriminant**, decides: negative is a miss, zero a graze, positive two hits. The nearer is $-b-\sqrt{\cdot}$. If it is negative while the farther is positive, you are **inside** the sphere.

The difference $2\sqrt{b^2-c}$ is how much of the ray lies inside: the thickness, ready for fog.
## formula
$$t=-b\pm\sqrt{b^2-c},\quad b=(\mathbf O-\mathbf S)\cdot\mathbf d,\quad c=\lVert\mathbf O-\mathbf S\rVert^2-r^2$$
- $\mathbf O$ = ray origin, often the camera
- $\mathbf d$ = ray direction, which must be unit length
- $\mathbf S, r$ = sphere centre and radius
- $t$ = distance along the ray; negative lies behind you
$$t=\frac{(\mathbf Q-\mathbf O)\cdot\hat{\mathbf n}}{\mathbf d\cdot\hat{\mathbf n}}$$
- $\mathbf Q$ = any point on the plane
- $\hat{\mathbf n}$ = plane normal
## try
- Graze the sphere and watch the discriminant pass through 0 as the two hits merge.
- Drag the ray's origin into the sphere. One t turns negative.
- Aim above the horizon. The plane's t is negative, so nothing is hit.
## application: Fog sphere with soft contact
Draw a sphere mesh, and in the fragment shader intersect the view ray with the mathematical sphere. The path length inside, $2\sqrt{b^2-c}$, gives the density: `1 - exp(-length * density)`. The middle is dense and the rim fades by itself.

Then shorten the exit distance to the scene depth. Objects inside the fog now darken it correctly and there are no hard intersection lines. One quad's worth of pixels, no ray marching: a favourite for glowing lamps, poison clouds and atmospheres.
## unity
`Plane.Raycast` and `Physics.Raycast` do this on the CPU.
```csharp
// Where does the mouse point on the ground? For placing area effects.
bool GroundPoint(Camera cam, Vector2 mouse, float groundY, out Vector3 point)
{
    Ray ray = cam.ScreenPointToRay(mouse);
    var ground = new Plane(Vector3.up, new Vector3(0f, groundY, 0f));
    if (ground.Raycast(ray, out float t))      // false when parallel or behind
    {
        point = ray.GetPoint(t);               // O + t * d
        return true;
    }
    point = default;
    return false;
}
```
## graph
Short enough for a Custom Function node. The plane version works with plain nodes.
> Plane Point > Subtract(Camera Position) > Dot Product(normal) > out: gap
> gap > Divide(Dot Product of view ray and normal) > Multiply(view ray) > Add(Camera Position) > out: hit
## hlsl
A fog ball resting on a floor, with exact thickness.
```hlsl run
float2 raySphere(float3 ro, float3 rd, float3 c, float r)      // (enter, exit)
{
    float3 m = ro - c;
    float b = dot(m, rd), h = b * b - dot(m, m) + r * r;
    if (h < 0.0) return float2(-1.0, -1.0);
    h = sqrt(h);
    return float2(-b - h, -b + h);
}
float4 frag(float2 uv)
{
    float3 ro = float3(0.0, 1.1, -4.0), rd = normalize(float3((uv - 0.5) * float2(_Aspect, 1.0), 1.0) + float3(0.0, -0.18, 0.0));
    float tFloor = rd.y < -0.001 ? -ro.y / rd.y : 1000.0;
    float3 col = float3(0.05, 0.05, 0.09);
    if (tFloor < 60.0)
    {
        float2 q = (ro + rd * tFloor).xz;
        col = lerp(col, lerp(float3(0.10, 0.09, 0.17), float3(0.17, 0.15, 0.28), fmod(abs(floor(q.x) + floor(q.y)), 2.0)), exp(-tFloor * 0.07));
    }
    float2 s = raySphere(ro, rd, float3(1.3 * sin(_Time.y * 0.6), 0.55, 0.3), 1.0);
    float inside = max(0.0, min(s.y, tFloor) - max(s.x, 0.0));  // the floor cuts the fog off
    float fog = 1.0 - exp(-inside * inside * 1.1);
    return float4(lerp(col, float3(0.45, 0.7, 1.0), fog), 1.0);
}
```
## mistakes
- A direction that is not normalized :: The short sphere formula assumes length 1. Normalize, or keep the full quadratic.
- Accepting negative t :: You hit things behind the camera. Check the sign.
- Dividing by `dot(d, n)` without a test :: Rays parallel to the plane give infinity. Return a miss when it is near 0.
## exercise num | Hit the floor
A camera at height 3 looks along (0.8, -0.6, 0). At which t does the ray reach the floor, y = 0?
answer: 3/0.6
trap: 3 :: That is the vertical gap. Divide by how fast the ray goes down.
because: $3 - 0.6\,t = 0$, so $t = 5$.
hint: The height along the ray is 3 − 0.6t.
## exercise num | Into the sphere
A ray starts at (0, 0, -5), direction (0, 0, 1). The sphere is at the origin with radius 2. What is t at the first hit?
answer: 5-2
trap: 7 :: That is the exit on the far side.
because: $b = -5$, $c = 25-4 = 21$, root of $25-21 = 2$, so $t = 5-2 = 3$.
hint: The ray goes right through the centre, so you can see it without the formula.
## exercise mcq | Reading the numbers
For a sphere test you get t₀ = -1.5 and t₁ = 2.5. What does that mean?
- [x] The camera is inside the sphere :: The entry lies behind it, the exit ahead. For fog, integrate from 0 to 2.5.
- [ ] The sphere is behind the camera :: Then both would be negative.
- [ ] The ray misses :: Then the root would not exist at all.
hint: Negative means behind the start. Where is the entry, and where is the exit?
## check
? What tells you that a ray misses a sphere?
- [x] $b^2-c$ is negative :: No real solution exists.
- [ ] $b$ is negative :: That means the centre is ahead of you.
- [ ] $t_0$ equals $t_1$ :: That is a grazing hit.
? Why is $2\sqrt{b^2-c}$ useful for fog?
- [x] It is the length of the ray inside the sphere :: Density depends on distance travelled.
- [ ] It is the distance to the sphere :: That is t₀.
- [ ] It is the diameter :: Only for rays through the centre.
