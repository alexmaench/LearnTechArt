# projection-reflection | Projection, sliding and reflection
path: 3
minutes: 14
topics: Projection; Reflection
prereqs: dot-product
demo: reflect
## what
**Projection** is the part of one vector that lies along another: its shadow. What remains is the perpendicular part. **Reflection** flips the part that goes into a surface and keeps the part that runs along it.
## why
Sparks that bounce, water that slides down a windscreen, laser ricochets, mirror-like highlights and the direction of impact debris all start by splitting a velocity into "into the wall" and "along the wall".
## intuition
Throw a ball at a wall at an angle. Two things happen independently. Its speed **towards** the wall reverses. Its speed **along** the wall carries on as if nothing happened. Reflection is that and nothing more.

Once split, you can treat the halves differently. Weaken the reversed half and the ball bounces lower. Weaken the sliding half and the wall feels rough. Delete the reversed half and the object slides.
## math
With a unit normal $\hat{\mathbf n}$, the part along it is

$$\mathbf v_n = (\mathbf v\cdot\hat{\mathbf n})\,\hat{\mathbf n}, \qquad \mathbf v_t = \mathbf v - \mathbf v_n$$

The dot product gives the length of the shadow, and $\hat{\mathbf n}$ gives its direction. The remainder $\mathbf v_t$ lies in the surface.

Reflection keeps $\mathbf v_t$ and negates $\mathbf v_n$:

$$\mathbf r = \mathbf v_t - \mathbf v_n = \mathbf v - 2\,\mathbf v_n$$

Example: $\mathbf v = (3, -4)$ on a floor with $\hat{\mathbf n} = (0, 1)$. The dot is $-4$, so $\mathbf v_n = (0, -4)$ and $\mathbf r = (3, -4) - (0, -8) = (3, 4)$.
## formula
$$\mathbf r = \mathbf v - 2(\mathbf v\cdot\hat{\mathbf n})\,\hat{\mathbf n}$$
- $\mathbf r$ = outgoing direction, same length as $\mathbf v$
- $\mathbf v$ = incoming vector, pointing **into** the surface
- $\hat{\mathbf n}$ = unit normal, pointing out
$$\mathbf v' = (1-f)\,\mathbf v_t - e\,\mathbf v_n$$
- $e$ = restitution: 1 is a perfect bounce, 0 none
- $f$ = friction: share of the sliding speed lost per hit
## try
- Set bounciness to 0. Only the violet "slide" part survives: this is how character controllers move along walls.
- Set friction to 1 and bounciness to 1. Everything leaves straight along the normal.
- Tilt the surface under a fixed incoming ray. The outgoing ray turns by **twice** the tilt.
## application: Impact debris with intent
Debris from a hit should say something about the shot. Use the reflection of the bullet's direction as the main cone axis: grazing shots throw sparks forwards along the surface, head-on shots throw them straight back.

Then blend towards the normal by material. Metal keeps the reflection (fast, narrow sparks), dirt leans to the normal (a soft upward puff). One lerp between two directions covers a whole set of surface types.
## unity
The Collision module's Dampen and Bounce are $f$ and $e$. In code:
```csharp
void OnCollisionEnter(Collision hit)
{
    ContactPoint c = hit.GetContact(0);
    Vector3 incoming = lastVelocity.normalized;               // store it in FixedUpdate
    Vector3 mirror = Vector3.Reflect(incoming, c.normal);
    Vector3 axis = Vector3.Slerp(c.normal, mirror, metalness).normalized;
    Instantiate(sparks, c.point, Quaternion.LookRotation(axis));
}
```
## graph
Reflection Probe nodes do this internally; for a custom matcap or light streak, build it yourself.
> View Direction(World) > Negate > Reflection(Normal World) > out: reflected view
> reflected view > Dot Product(light direction) > Saturate > Power(80) > out: highlight
## hlsl
A beam bouncing between the two edges of the screen.
```hlsl run
float segment(float2 p, float2 a, float2 b)
{
    float2 ab = b - a;
    float t = saturate(dot(p - a, ab) / dot(ab, ab));       // projection, clamped to the segment
    return length(p - a - ab * t);
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float2 pos = float2(-0.5 * _Aspect, -0.1), dir = normalize(float2(1.0, 0.9 + 0.5 * sin(_Time.y * 0.5)));
    float d = 1.0;
    for (int i = 0; i < 5; i++)
    {
        float wall = dir.y > 0.0 ? 0.42 : -0.42;
        float2 hit = pos + dir * ((wall - pos.y) / dir.y);
        d = min(d, segment(p, pos, hit));
        pos = hit;
        dir = reflect(dir, float2(0.0, -sign(wall)));
    }
    float walls = smoothstep(0.004, 0.0, abs(abs(p.y) - 0.42));
    return float4(float3(0.3, 0.55, 1.0) * (0.006 / (d + 0.003)) + walls * 0.35 + 0.04, 1.0);
}
```
## mistakes
- A normal that is not unit length :: The formula uses it twice, so a normal of length 2 makes the correction four times too strong.
- Giving `reflect` a vector that points out of the surface :: HLSL's `reflect` expects the incoming direction. For highlights, negate the view direction first.
- Bouncing a particle that already leaves the wall :: Only reflect when `dot(v, n) < 0`, or it gets stuck jittering inside the surface.
## exercise num | Floor bounce
A spark hits a flat floor (normal (0, 1)) with velocity (2, -6). Restitution is 0.5 and there is no friction. What is its y velocity afterwards?
answer: 6*0.5
trap: 6 :: That is a perfect bounce. Restitution keeps only half of the speed.
trap: -3 :: The sign must flip: after the hit it moves up.
because: The part into the floor is $-6$; it flips and halves to $+3$. The x velocity stays 2.
hint: Only the y part goes into this floor.
## exercise place | Predict the ricochet
A laser travels along **v** and hits a horizontal surface at the origin, normal pointing up. Drag the point to the tip of the reflected vector.
draw: line -4 0 4 0 mute
draw: vec -2 2.5 0 0 a v
draw: vec 0 0 0 1 mute N
start: 0 1.8
target: 2 2.5
view: -4 4 -1 3.5
because: $\mathbf v = (2, -2.5)$. The part along the normal flips: $(2, 2.5)$.
hint: Work out v first: tip minus tail.
hint: Keep x and flip y.
## exercise fill | Slide along the wall
Complete the code so `slide` is the velocity with the part into the wall removed.
template: float3 slide = v - ___(v, N) * ___;
blank: dot
blank: N
because: `dot(v, N) * N` is the projection onto the normal. Subtract it once to slide, twice to reflect.
hint: The projection is a number times a direction.
## check
? Subtracting `dot(v, n) * n` once gives a slide. Subtracting it twice gives...
- [x] A reflection :: The first removes the inward part, the second adds it back reversed.
- [ ] Zero :: The part along the surface is never touched.
- [ ] The same slide :: The second subtraction pushes the vector out of the surface.
? For a light streak you need the reflected view ray. What goes into `reflect`?
- [x] The direction from the camera to the surface :: That is the incoming ray.
- [ ] The direction from the surface to the camera :: That points out. Negate it first.
- [ ] The normal twice :: The first argument is the ray.
