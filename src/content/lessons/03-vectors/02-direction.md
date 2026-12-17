# direction | Length, direction and blending directions
path: 3
minutes: 14
topics: Vector magnitude; Normalization; Direction vectors; Vector interpolation
prereqs: vectors-intro; distance
demo: homing
## what
A vector's **magnitude** is its length: $\lVert\mathbf v\rVert = \sqrt{x^2+y^2+z^2}$. **Normalizing** divides a vector by its length, leaving a **unit vector**: pure direction, length 1.

**Interpolating** two vectors blends them. For directions, the blend has to be normalized again.
## why
"Which way" and "how fast" are separate design decisions. Normalizing pulls them apart so you can set speed on its own. Dot products, reflections and lighting also assume unit vectors, and give quietly wrong results without them.
## intuition
A compass needle always has the same size, whether north is 1 km or 1000 km away. Normalizing turns any arrow into a compass needle.

Now blend two needles. Draw a straight line between their tips: halfway along, you are **inside** the circle, so the needle got shorter. Push it back out to the circle and it is a proper direction again. That is why code says `normalize(lerp(a, b, t))`.
## math
$$\hat{\mathbf v} = \frac{\mathbf v}{\lVert\mathbf v\rVert}$$

For $\mathbf v = (3, 4)$: length 5, direction $(0.6, 0.8)$. Check: $0.36 + 0.64 = 1$.

**Zero vectors** have no direction. $0/0$ is NaN, which spreads to everything it touches. Guard with a tiny number: divide by $\sqrt{\max(\mathbf v\cdot\mathbf v,\;10^{-6})}$.

**Blending unit vectors** $\mathbf a$ and $\mathbf b$ separated by angle $\theta$: the midpoint of a straight lerp has length $\cos(\theta/2)$. At 90° apart that is 0.707. At 180° it is 0, with no direction left at all.

- **nlerp**: lerp, then normalize. Cheap, and slightly faster in the middle of the turn.
- **slerp**: follows the arc at constant speed. It costs trigonometry. Use it for slow, wide turns.
## formula
$$\mathbf v = s\;\frac{\mathbf T-\mathbf P}{\lVert\mathbf T-\mathbf P\rVert}$$
- $\mathbf v$ = velocity that moves towards the target
- $s$ = speed, now independent of distance
- $\mathbf T, \mathbf P$ = target and current position
$$\mathrm{nlerp}(\mathbf a,\mathbf b,t) = \mathrm{normalize}\big(\mathbf a + t\,(\mathbf b-\mathbf a)\big)$$
- $\mathbf a, \mathbf b$ = unit directions
- $t$ = blend, 0 to 1
## try
- Turn off normalization. Projectiles rush when far away and crawl as they arrive.
- With normalization on, set steering to 1 and drag the target in circles. Low steering means a wide turning circle.
- Drag the target onto the emitter and watch the direction field: at the target itself there is no direction.
## application: Magic missiles with character
Homing that aims perfectly looks robotic. Keep the current direction and each frame blend it a little towards the target direction, then normalize. The blend rate is the turn rate, and it becomes your style dial: 2 gives lazy swooping orbs, 15 gives aggressive darts.

Raise the rate over the missile's lifetime and it is guaranteed to hit in the end while still looking loose at launch.
## unity
Steering with a frame-rate independent blend. The [[springs-damping]] lesson explains the exponential.
```csharp
void Update()
{
    Vector3 toTarget = target.position - transform.position;
    if (toTarget.sqrMagnitude > 1e-6f)                          // no direction at distance zero
    {
        float k = 1f - Mathf.Exp(-steering * Time.deltaTime);
        direction = Vector3.Slerp(direction, toTarget.normalized, k).normalized;
    }
    transform.position += direction * speed * Time.deltaTime;
    transform.rotation = Quaternion.LookRotation(direction);    // stretch or trail follows
}
```
## graph
Interpolated normals arrive shorter than 1 in the fragment stage, so normalize them there.
> Target > Subtract(Position) > Normalize > Multiply(speed) > out: velocity
> Normal Vector(World) > Normalize > out: safe to use in dot products
## hlsl
A direction field that points at the mouse, coloured by direction.
```hlsl run
float4 frag(float2 uv)
{
    float2 asp = float2(_Aspect, 1.0);
    float2 cell = (floor(uv * asp * 14.0) + 0.5) / 14.0;       // centre of each tile
    float2 q = uv * asp - cell;
    float2 v = _Mouse * asp - cell;
    float2 d = v * rsqrt(max(dot(v, v), 1e-6));               // safe normalize
    float along = dot(q, d), side = abs(d.x * q.y - d.y * q.x);
    float arrow = step(abs(along), 0.024) * smoothstep(0.009, 0.004, side + max(along, 0.0) * 0.35);
    return float4(arrow * float3(0.5 + 0.5 * d, 1.0) + 0.05, 1.0);
}
```
## mistakes
- Normalizing a vector that can be zero :: Add the guard. A single NaN pixel becomes a black or white square after bloom.
- Using `lerp` on directions and skipping the normalize :: Lighting dims in the middle of the blend, because the vector got shorter.
- Normalizing when you needed the distance :: Once normalized, the length is gone. Store the distance first if you also want falloff.
## exercise num | Set the speed
A velocity is (3, 4) and should keep its direction but have speed 10. What is the new x component?
answer: 3/5*10
trap: 30 :: You multiplied without normalizing. The vector already had length 5.
because: The unit direction is $(0.6, 0.8)$, so the new velocity is $(6, 8)$, which has length 10.
hint: First find the length of (3, 4).
hint: Divide by the length, then multiply by 10.
## exercise mcq | The dim seam
You blend two surface normals 90° apart with a plain `lerp` at t = 0.5 and use the result for lighting. How bright is the surface, compared with a normalized blend?
- [x] About 71% :: The blended vector has length $\cos 45° = 0.707$, and the dot product scales with length.
- [ ] 50% :: The blend factor is 0.5, but the two components combine by Pythagoras.
- [ ] The same :: Only if you normalize again.
hint: Take (1, 0) and (0, 1). Their midpoint is (0.5, 0.5). How long is it?
## exercise fill | Guarded normalize
Complete the line so a zero-length `v` gives zero instead of NaN.
template: float3 dir = v * rsqrt(___(dot(v, v), 1e-6));
blank: max
because: `rsqrt(x)` is $1/\sqrt x$. With `max`, its input never reaches 0, so a zero vector becomes 0 × 1000 = 0.
hint: You want the larger of the two values.
## check
? What is the length of (0.6, 0.8)?
- [x] 1 :: $0.36 + 0.64 = 1$. It is already a unit vector.
- [ ] 1.4 :: Components do not add directly.
- [ ] 0.7 :: That is the average of the components.
? What does normalizing remove from a velocity?
- [x] Its speed :: The length becomes 1 and only direction remains.
- [ ] Its direction :: Direction is what is kept.
- [ ] Its z component :: All components are scaled equally.
