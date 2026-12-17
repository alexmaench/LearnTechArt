# impulse-collision | Momentum, impulse and collisions
path: 8
minutes: 15
topics: Momentum; Impulse; Collision mathematics
prereqs: projection-reflection; forces-drag
demo: bounce
## what
**Momentum** is mass times velocity. An **impulse** is a sudden change of momentum, a whole push delivered in an instant. A **collision** is two objects exchanging an impulse along the line where they touch.
## why
Explosions throw props by impulse. Particle collisions need to find the hit point, bounce and not sink into the floor. And the size of the impulse tells you how big the dust puff, the sound and the camera shake should be.
## intuition
A ping-pong ball and a bowling ball meet. The ping-pong ball flies off and the bowling ball hardly notices. Both received the same push in opposite directions. The same push changes a light thing's velocity a lot and a heavy thing's a little.

Only the part of the motion that brings them **together** matters. Two cars scraping along each other exchange almost nothing, two that meet head-on exchange everything.
## math
Momentum $\mathbf p = m\mathbf v$. An impulse $\mathbf J$ changes it: $\Delta\mathbf v = \mathbf J/m$. In a collision the total is **conserved**: what one gains the other loses.

**Two discs.** Let $\hat{\mathbf n}$ point from A to B. Approach speed: $v_n = (\mathbf v_b - \mathbf v_a)\cdot\hat{\mathbf n}$, negative when closing. With restitution $e$:

$$J = \frac{-(1+e)\,v_n}{\frac1{m_a}+\frac1{m_b}},\qquad \mathbf v_a \mathrel{-}= \frac{J}{m_a}\hat{\mathbf n},\qquad \mathbf v_b \mathrel{+}= \frac{J}{m_b}\hat{\mathbf n}$$

For a wall, $1/m_b = 0$, and this becomes the reflection formula with restitution.

**Detecting.** Discs overlap when the distance is less than the sum of the radii. For a plane with point $\mathbf Q$ and normal $\hat{\mathbf n}$, the signed distance is $s = (\mathbf p-\mathbf Q)\cdot\hat{\mathbf n}$, and a particle of radius $r$ hits when $s < r$.

**Resolving** takes two steps: push the object out by the overlap, then change its velocity. Skip the first and it sinks. Skip the second and it sticks.

**Energy** $\tfrac12mv^2$ is conserved only for $e = 1$. A ball with restitution $e$ bounces to $e^2$ of its previous height.
## formula
$$J = \frac{-(1+e)\,(\mathbf v_b-\mathbf v_a)\cdot\hat{\mathbf n}}{1/m_a+1/m_b}$$
- $J$ = size of the impulse
- $e$ = restitution, 0 (clay) to 1 (perfect bounce)
- $\hat{\mathbf n}$ = unit contact normal from A to B
- $m_a, m_b$ = masses; use 1/m = 0 for fixed objects
$$\Delta\mathbf v = \frac{\mathbf J}{m}$$
- $\Delta\mathbf v$ = change in velocity, instant
- $\mathbf J$ = impulse, in kg·m/s
## try
- With restitution 1, watch total energy stay constant through hundreds of hits. Lower it to 0.9 and see how fast the energy goes.
- Raise the mass ratio. The light cyan discs get thrown, the heavy violet ones hardly turn.
- Add gravity and set restitution to 0.5: a box of settling marbles.
## application: Impact size from impulse
Don't spawn the same dust for every collision. Read the impulse and map it: below 2 nothing, 2 to 10 a small puff, above 10 a burst with debris and shake. An inverse lerp gives a 0..1 "strength" that drives count, size, volume and shake together.

For explosions, scale the impulse by distance with a smooth falloff and add a little upward bias: `direction = normalize(toObject + up * 0.4)`. The lift keeps props from scraping along the floor and gives the eye time to enjoy the arc.
## unity
Unity reports the impulse of each collision. `ForceMode.Impulse` applies one.
```csharp
void OnCollisionEnter(Collision c)
{
    float strength = Mathf.InverseLerp(2f, 10f, c.impulse.magnitude);
    if (strength <= 0f) return;
    ContactPoint p = c.GetContact(0);
    var puff = Instantiate(dust, p.point, Quaternion.LookRotation(p.normal));
    var main = puff.main;
    main.startSizeMultiplier *= Mathf.Lerp(0.5f, 2f, strength);
    puff.Emit(Mathf.RoundToInt(Mathf.Lerp(4, 40, strength)));
}

void Explode(Vector3 centre, float radius, float power)
{
    foreach (Collider hit in Physics.OverlapSphere(centre, radius))
        if (hit.attachedRigidbody is { } body)
            body.AddExplosionForce(power, centre, radius, 0.4f, ForceMode.Impulse);
}
```
## graph
Collisions need memory, so they belong to the Particle System or C#. A graph can fake a resting contact.
> Position(World).y > Subtract(floor height) > Maximum(0) > Add(floor height) > out: never below the floor
> age > Absolute(Sine) > Multiply(Exponential(-k age)) > out: fake bounce height
## hlsl
One particle against a floor plane, for a compute shader or custom simulation.
```hlsl
void CollidePlane(inout float3 p, inout float3 v, float3 Q, float3 N, float r)
{
    float s = dot(p - Q, N) - r;                 // gap between surface and particle
    if (s >= 0.0) return;                        // no contact
    p -= s * N;                                  // 1. push out (s is negative)
    float vn = dot(v, N);
    if (vn < 0.0)                                // 2. only if still moving in
    {
        float3 vt = v - vn * N;
        v = vt * (1.0 - _Friction) - _Restitution * vn * N;
    }
}
```
## mistakes
- Reversing the velocity on every overlapping frame :: The particle jitters inside the wall. Only act when it moves **into** the surface.
- Fast particles that pass through thin walls :: They skip from one side to the other in a single step. Use a ray from the old to the new position, or smaller steps.
- Confusing impulse with force :: A force acts over time and needs a time step. An impulse is the complete push.
## exercise num | Kick a barrel
An explosion gives a 20 kg barrel an impulse of 90 kg·m/s. How fast does it leave?
answer: 90/20
unit: m/s
trap: 1800 :: Divide the impulse by the mass. A heavier object should move more slowly.
because: $\Delta v = J/m = 4.5$ m/s.
hint: Impulse = mass × change of velocity.
## exercise num | Second bounce
A ball falls from 2 m and bounces with restitution 0.5. How high does the first bounce go?
answer: 2*0.5^2
unit: m
trap: 1 :: Restitution halves the **speed**. Height depends on the speed squared.
because: Speed is multiplied by 0.5, and height goes with $v^2$, so $2\cdot0.25 = 0.5$ m.
hint: How does peak height depend on launch speed?
## exercise bug | Sinking sparks
Sparks hit the floor, lose their bounce and then slowly sink through it.
```hlsl
float gap = dot(pos - _FloorPoint, N) - _Radius;
if (gap < 0.0) {
    float vn = dot(vel, N);
    if (vn < 0.0) vel -= (1.0 + _Bounce) * vn * N;
    pos += gap * N;
}
```
bug: 5
because: `gap` is negative inside the floor, so `pos += gap * N` pushes the spark deeper. Subtracting it moves the spark back up to the surface.
fix: pos -= gap * N;
hint: What sign does `gap` have when the spark is below the surface?
hint: In which direction does line 5 move it?
## check
? A light and a heavy object collide. Which one receives the larger impulse?
- [x] Neither: equal and opposite :: The light one changes velocity more because its mass is smaller.
- [ ] The light one :: It gets the larger velocity change, not the larger impulse.
- [ ] The heavy one :: Equal pushes are Newton's third law.
? Restitution 0 means...
- [x] No bounce: the inward speed is removed :: Motion along the surface can continue.
- [ ] The object stops completely :: Only if friction removes the sliding part as well.
- [ ] A perfect bounce :: That is 1.
