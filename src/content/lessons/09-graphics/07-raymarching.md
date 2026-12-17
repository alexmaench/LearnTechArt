# raymarching | Ray marching distance fields
path: 9
minutes: 16
topics: Ray marching
prereqs: sdf; ray-intersections
demo: raymarch
## what
**Ray marching** walks along a ray in steps until it hits something. **Sphere tracing** is the clever version for signed distance functions: the SDF tells you how far you can go without hitting anything, so you step exactly that far.
## why
It renders shapes no mesh can: blobs that merge, endless fractals, melting surfaces, volumes of gas. In games it is used for energy cores, portals, clouds and liquids in bottles, usually inside a simple box or sphere mesh.
## intuition
You are in a pitch-dark room with a device that tells you only the distance to the nearest wall, not its direction. If it says 3 metres, you can walk 3 metres in **any** direction without a bump. Walk them straight ahead and ask again: 1.2 metres. Then 0.3. Then 0.02. You have arrived.

In open space you take giant strides. Skimming past a pillar, the strides get short although you never hit it. That is where ray marching spends its time, and why edges cost more than centres.
## math
$$t_{i+1} = t_i + d(\mathbf O + t_i\,\mathbf d)$$

Stop when $d < \varepsilon$ (hit), when $t$ is beyond the far limit (miss), or when the steps run out.

**Why it is safe**: a correct SDF never overestimates. If it can, through displacement, twisting or non-uniform scale, multiply the step by 0.5 to 0.8.

**Normals** are the gradient of the distance field: sample it a little to each side along the three axes.

$$\hat{\mathbf n} = \mathrm{normalize}\big(d(\mathbf p+\boldsymbol\varepsilon_x)-d(\mathbf p-\boldsymbol\varepsilon_x),\;\dots\big)$$

That is 6 more evaluations. A tetrahedron pattern needs only 4.

**Volumes** use fixed steps instead, because there is no surface: at each step add light and lose transparency, as in [[integrals]].

**Glow for free**: remember the smallest distance met on the way, or add up $e^{-k d}$. Rays that only just miss get a halo.
## formula
$$t \leftarrow t + s\,d(\mathbf O+t\,\mathbf d)\quad\text{until } d<\varepsilon\,t$$
- $t$ = distance travelled
- $d(\cdot)$ = signed distance of the scene
- $s$ = step scale, 1 for exact distances, lower if distorted
- $\varepsilon$ = tolerance; scaled by t because far pixels cover more
$$\hat{\mathbf n}=\frac{\nabla d}{\lVert\nabla d\rVert}$$
- $\nabla d$ = gradient of the distance field at the hit
## try
- Aim just past the box's corner and count the steps. Compare with a direct hit on its centre.
- Set the step scale above 1.3. The ray jumps into a shape or misses it.
- Open "Raymarched energy core" in the Lab and raise the surface ripple until it breaks up.
## application: Liquid in a bottle
Draw the bottle normally. Inside it, use a box or sphere mesh whose fragment shader marches a plane SDF, tilted by the bottle's motion: the liquid surface. Drive the tilt with the spring from [[springs-damping]] and it sloshes.

Keep it affordable. March in object space, starting at the mesh surface rather than at the camera. Limit it to 24 to 40 steps. Stop at scene depth. Use `smin` for droplets that merge into the surface. The whole effect stays within the pixels of one bottle.
## unity
Start at the mesh and end at the scene. Both need the depth texture and object-space rays.
```csharp
// Passes the bottle's slosh to the shader as the liquid's surface normal, in object space
void LateUpdate()
{
    Vector3 velocity = (transform.position - last) / Mathf.Max(Time.deltaTime, 1e-4f);
    last = transform.position;
    tilt = spring.Step(Vector3.ClampMagnitude(-velocity * 0.15f, 0.6f), Time.deltaTime);
    Vector3 surfaceWS = (Vector3.up + tilt).normalized;
    material.SetVector("_SurfaceNormalOS", transform.InverseTransformDirection(surfaceWS));
}
```
## graph
Shader Graph has no loops. Put the march in a Custom Function node that reads a file, and use nodes for the rest.
> Camera Position > Transform(World to Object) > out: ray origin
> Position(Object) > Subtract(ray origin) > Normalize > out: ray direction
> ray origin, ray direction > Custom Function(March.hlsl) > out: colour, alpha
## hlsl
A complete sphere tracer: merging blobs, normals, light and a near-miss glow.
```hlsl run
float smin(float a, float b, float k) { float h = saturate(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1.0 - h); }

float scene(float3 p)
{
    float t = _Time.y;
    float a = length(p - float3(0.75 * sin(t), 0.35 * cos(t * 1.3), 0.0)) - 0.55;
    float b = length(p + float3(0.75 * sin(t), 0.35 * cos(t * 0.9), 0.0)) - 0.45;
    return smin(smin(a, b, 0.5), p.y + 0.95, 0.35);            // blobs melt into the floor
}
float3 normalAt(float3 p)
{
    const float2 k = float2(1.0, -1.0); const float e = 0.0015;  // tetrahedron: 4 samples
    return normalize(k.xyy * scene(p + k.xyy * e) + k.yyx * scene(p + k.yyx * e)
                   + k.yxy * scene(p + k.yxy * e) + k.xxx * scene(p + k.xxx * e));
}
float4 frag(float2 uv)
{
    float3 ro = float3(0.0, 0.4, -3.4), rd = normalize(float3((uv - 0.5) * float2(_Aspect, 1.0), 1.1));
    float t = 0.0, nearest = 9.0; bool hit = false;
    for (int i = 0; i < 72; i++)
    {
        float d = scene(ro + rd * t);
        nearest = min(nearest, d / max(t, 0.001));
        if (d < 0.001 * t) { hit = true; break; }
        t += d;
        if (t > 14.0) break;
    }
    float3 sky = float3(0.05, 0.05, 0.09) + 0.25 * exp(-nearest * 30.0) * float3(0.4, 0.5, 1.0), col = sky;
    if (hit)
    {
        float3 n = normalAt(ro + rd * t), L = normalize(float3(0.5, 0.8, -0.5));
        float rim = pow(1.0 - saturate(dot(n, -rd)), 4.0);
        col = float3(0.32, 0.24, 0.7) * (0.15 + saturate(dot(n, L))) + rim * float3(0.3, 0.8, 1.0);
        col = lerp(sky, col, exp(-t * t * 0.012));
    }
    return float4(col, 1.0);
}
```
## mistakes
- A fixed tiny epsilon :: Far away, rays creep forwards for ever. Scale it with the distance.
- Displacing the SDF with noise and keeping full steps :: The distance is no longer safe: holes and slices appear. Shorten the steps.
- Marching from the camera for a small effect :: Start at the mesh surface, where the pixel already is.
## exercise num | Three steps
A ray starts 8 units in front of a wall and looks straight at it. How far has it travelled after **one** sphere-tracing step?
answer: 8
trap: 4 :: There is no halving: the SDF gives the full distance to the wall.
because: The nearest surface lies straight ahead, so the first step lands on it. Head-on rays converge at once.
hint: What does the SDF return at the start?
## exercise num | At an angle
Same wall, 8 units away, but the ray meets it at 60° to the wall's normal. Distance travelled after the first step is 8. How far is the ray from the wall now?
answer: 8-8*cos(radians(60))
trap: 0 :: It moved 8 units, but at an angle: only part of it towards the wall.
because: Each step covers only $\cos60° = 0.5$ of the remaining gap, so the gap halves each time. Grazing rays need many steps.
hint: How much of the 8 units goes straight towards the wall?
## exercise mcq | Broken surface
You add `0.2 * sin(20 * p.x)` to an SDF and the object gets slices missing. Why?
- [x] The distance is now overestimated in places, so rays jump through thin parts :: The sine's slope reaches 4, far above the safe 1. Multiply the steps by a small factor, or lower amplitude × frequency.
- [ ] The normals are wrong :: That would break the lighting, not cut holes.
- [ ] 72 steps are too few :: Running out of steps gives soft errors at edges, not slices.
hint: What has to be true of an SDF for the step to be safe?
## check
? Where does sphere tracing need the most steps?
- [x] Where rays pass close to surfaces :: The safe distance stays small for a long way.
- [ ] In empty space :: There it takes the longest strides.
- [ ] At head-on hits :: These converge fastest.
? How do you get the normal of a raymarched surface?
- [x] From the gradient of the distance field :: It points in the direction in which the distance grows fastest: straight out.
- [ ] From the ray direction :: That is where you look from.
- [ ] From the mesh :: The mesh is only a container.
