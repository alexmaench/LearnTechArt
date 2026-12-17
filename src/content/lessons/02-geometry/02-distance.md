# distance | Pythagoras, distance and circles
path: 2
minutes: 13
topics: Pythagorean theorem; Triangles; Circles and spheres; Distance calculations
prereqs: coordinates
demo: radial
## what
In a right-angled triangle, the square of the longest side equals the sum of the squares of the other two: $c^2 = a^2 + b^2$. Any two points form such a triangle, so this gives the **distance** between them.

A **circle** is every point at the same distance from a centre. A **sphere** is the same idea in 3D.
## why
`length(uv - 0.5)` may be the most used line in VFX. It makes glows, rings, vignettes, shockwaves, shield hits and proximity fades. All of them are "how far am I from that point?" followed by a decision.
## intuition
To walk from one corner of a park to the opposite corner you can go along two sides or cut across. The cut is shorter than both sides added up but longer than either one. Pythagoras says exactly how long.

Each pixel on your quad does this sum for itself. Colour by the answer and you get a smooth cone of values: 0 at the centre, rising in every direction equally. Cut that cone at one height and the outline is a circle.
## math
For points $P$ and $C$, the triangle's sides are the differences $\Delta x = P_x - C_x$ and $\Delta y = P_y - C_y$:

$$d = \sqrt{\Delta x^2 + \Delta y^2}$$

In 3D add one more term: $d = \sqrt{\Delta x^2 + \Delta y^2 + \Delta z^2}$.

**Skip the root when comparing.** $d < r$ exactly when $d^2 < r^2$, and $d^2$ is a single dot product. Useful inside loops over many points.

**Circles**: perimeter $2\pi r$, area $\pi r^2$. **Spheres**: surface $4\pi r^2$, volume $\tfrac43\pi r^3$. Area grows with the square: an explosion that doubles its radius needs four times the particles to keep the same density on its surface.

**Triangles**: area is half of base times height. Angles add up to 180°.
## formula
$$d = \lVert \mathbf P - \mathbf C \rVert = \sqrt{(P_x - C_x)^2 + (P_y - C_y)^2}$$
- $\mathbf P$ = this pixel or particle
- $\mathbf C$ = centre of the effect
- $d$ = distance, never negative
$$m = 1 - \mathrm{smoothstep}(r - s,\; r,\; d)$$
- $m$ = mask: 1 inside, 0 outside
- $r$ = radius
- $s$ = softness: width of the fade, measured inwards from the radius
## try
- Give the ring a width. The code takes `abs(d - r)`: distance to the circle's line rather than to its centre.
- Switch to Manhattan and Chebyshev. Change how you measure distance and the "circle" becomes a diamond or a square.
- Set softness almost to zero and look at the stair-stepped edge. The [[aliasing]] lesson fixes it.
## application: Shockwave from one distance
A ground shockwave is a ring whose radius grows with time: `abs(d - t * speed)` measures how far each pixel is from the moving front. A thin `smoothstep` on that value gives the crest.

Make the front crisp and the tail soft by treating the sign separately: where `d - t * speed` is negative (behind the wave) use a wide falloff, where it is positive use a narrow one. The asymmetry is what reads as movement even in a still frame.
## unity
Compare squared distances when you check many objects each frame.
```csharp
// Fade every emitter near the player without a single square root
void FadeNear(Vector3 player, float radius, IReadOnlyList<Transform> emitters)
{
    float r2 = radius * radius;
    foreach (Transform e in emitters)
    {
        float d2 = (e.position - player).sqrMagnitude;
        if (d2 < r2) SetFade(e, 1f - Mathf.Sqrt(d2) / radius);   // root only when needed
    }
}
```
## graph
The Distance node does the subtraction and length in one step.
> UV > Distance(center) > Subtract(radius) > Absolute > Smoothstep(width, 0) > out: ring
> Position(World) > Distance(player position) > Divide(range) > Saturate > out: proximity fade
## hlsl
An expanding shockwave with a sharp front and a soft tail.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float t = frac(_Time.y * 0.6);
    float s = length(p) - t * 0.75;                     // signed distance to the wave front
    float front = smoothstep(0.015, 0.0, s);            // ahead of it: cut off fast
    float tail  = smoothstep(-0.22, 0.0, s);            // behind it: fade slowly
    float wave = front * tail * tail * (1.0 - t);
    return float4(wave * lerp(float3(0.4, 0.3, 1.0), float3(0.7, 1.0, 1.0), tail) * 1.6, 1.0);
}
```
## mistakes
- Adding the differences without squaring :: `abs(dx) + abs(dy)` gives diamonds. Square, add, root.
- Comparing squared distance with an unsquared radius :: If you skip the root, square the radius too.
- Doubling the radius and expecting double the coverage :: Area goes up four times, and so does overdraw.
## exercise num | Proximity check
The player is at (2, 1) and an ember emitter at (5, 5). How far apart are they?
answer: length(3,4)
trap: 7 :: That is the walk along both sides. Square 3 and 4 before adding.
trap: 25 :: That is the squared distance. Take the square root.
because: The differences are 3 and 4, so $\sqrt{9 + 16} = 5$.
hint: Subtract the positions first.
## exercise fill | Make it a ring
Complete the line so the mask is 1 on a circle of radius `_R` and fades over `_W` to both sides.
template: float ring = smoothstep(_W, 0.0, ___(d - ___));
blank: abs
blank: _R | r
because: `d - _R` is zero on the circle, negative inside, positive outside. `abs` folds both sides together, so the mask depends only on how far you are from the line.
hint: You want the distance to the line of the circle, not to its centre.
hint: A value 0.1 inside and a value 0.1 outside should give the same brightness.
## exercise mcq | Particle budget
An explosion shell emits 200 particles on a sphere of radius 1 and looks right. You double the radius. How many particles keep the same spacing?
- [x] 800 :: Surface area is $4\pi r^2$. Twice the radius is four times the area.
- [ ] 400 :: Spacing would look sparser: the surface grew by a factor of 4, not 2.
- [ ] 1600 :: A factor of 8 is right for filling the volume, not for covering the shell.
hint: Does a shell grow with r, r² or r³?
## check
? What does `abs(length(p) - 0.3)` measure?
- [x] Distance to the circle of radius 0.3 :: It is 0 on the line and grows both ways.
- [ ] Distance to the centre, minus 30% :: Inside the circle the value rises again towards the centre.
- [ ] Whether the pixel is inside :: The `abs` removed the sign, so inside and outside look alike.
? Which test matches `length(v) < r` without a square root?
- [x] `dot(v, v) < r * r` :: `dot(v, v)` is the squared length.
- [ ] `dot(v, v) < r` :: The right side also has to be squared.
- [ ] `v.x + v.y < r` :: That is a different shape altogether.
