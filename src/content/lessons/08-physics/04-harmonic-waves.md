# harmonic-waves | Springs, pendulums and waves
path: 8
minutes: 16
topics: Springs; Pendulums; Waves; Harmonic motion
prereqs: springs-damping; unit-circle
demo: harmonic
## what
**Harmonic motion** is what happens when a force always pulls back to the middle, in proportion to the distance: the result is a sine wave in time. Springs do it exactly, pendulums nearly.

A **wave** is harmonic motion passed along from neighbour to neighbour: a sine in both time **and** space.
## why
Chains, lanterns, antennae, cloth, grass, water, sound bars and energy beams all swing or ripple. With the period formula you can make a lantern swing at the right speed for its size, and with the wave formula you can make a whole field move with one expression.
## intuition
A child on a swing takes the same time per swing whether you push gently or firmly. Only the length of the ropes matters. Long ropes swing slowly, so slow swinging reads as **large**.

A stadium wave: each person just stands up and sits down, with a small delay relative to their neighbour. Nobody runs around the stadium, yet the wave does. Delay that depends on position is all a wave is.
## math
**Spring**: $\ddot x = -\frac km x$ has the solution $x = A\cos(\omega t+\varphi)$ with $\omega = \sqrt{k/m}$ and period $T = 2\pi\sqrt{m/k}$.

**Pendulum**: $\ddot\theta = -\frac gL\sin\theta$. For small angles $\sin\theta\approx\theta$, so it acts like a spring with $\omega = \sqrt{g/L}$:

$$T \approx 2\pi\sqrt{L/g}$$

1 m gives 2.0 s, 25 cm gives 1.0 s. Mass does not appear. The approximation is good up to about 30° and is 18% off at 90°.

**Travelling wave**: $y = A\sin(kx - \omega t)$.

- Wave number $k = 2\pi/\lambda$, for wavelength $\lambda$
- Speed of the crests: $c = \omega/k$

**Water** is special: long waves travel faster, $\omega = \sqrt{g\,k}$ in deep water. Use it to set the speed of each layer and your ocean looks right at once.

**Gerstner waves** also move points sideways, by $Q A\cos(kx-\omega t)$. Points bunch up at the crests, which makes sharp crests and flat troughs.
## formula
$$T = 2\pi\sqrt{\frac Lg}$$
- $T$ = time for one full swing, there and back
- $L$ = length from pivot to weight
- $g$ = gravity
$$y = A\sin(kx-\omega t),\quad k=\frac{2\pi}{\lambda},\quad \omega_{\text{water}}=\sqrt{g\,k}$$
- $\lambda$ = wavelength, crest to crest
- $k$ = wave number, radians per unit of length
- $\omega$ = radians per second; $\omega/k$ is the speed of the crests
## try
- Start the pendulum at 20°, then at 150°. The dashed prediction holds for the first and drifts apart for the second.
- Quadruple the length from 0.5 to 2: the period only doubles, because it follows the square root.
- In the Lab's wave builder, raise the steepness until loops appear at the crests. That is the limit.
## application: A field of grass that breathes
Base sway: `sin(dot(windDir, pos.xz) * k - time * ω)` sends broad bands across the field. Add a second, smaller wave at about 2.7 times the frequency in a slightly different direction so the bands break up. Multiply by height squared so the roots stay put and the blade bends instead of shearing.

For gusts, scroll low-frequency noise along the wind and use it to scale the **amplitude**. Never scale the frequency: changing $\omega$ while time runs makes the phase jump, the bug from [[integrals]].
## unity
A lantern that swings at the correct pace for its size, with no Rigidbody.
```csharp
[SerializeField] float length = 0.6f, damping = 0.4f;
float angle, angularVelocity;                                  // radians, radians per second
Vector3 lastPos, lastVel;

void FixedUpdate()
{
    float dt = Time.fixedDeltaTime;
    Vector3 vel = (transform.position - lastPos) / dt;
    float pivotAccel = (vel.x - lastVel.x) / dt;               // moving the hook drives the swing
    lastPos = transform.position;
    lastVel = vel;

    float accel = -(9.81f * Mathf.Sin(angle) + pivotAccel * Mathf.Cos(angle)) / length - damping * angularVelocity;
    angularVelocity += accel * dt;                             // semi-implicit Euler
    angle += angularVelocity * dt;
    lantern.localRotation = Quaternion.Euler(0f, 0f, angle * Mathf.Rad2Deg);
}
```
## graph
Feed world position into the phase and every object in the scene joins one wave.
> Position(World) > Dot Product(wind direction) > Multiply(k) > Subtract(Time × ω) > Sine > out: wave
> wave > Multiply(UV.y²) > Multiply(wind direction) > Add(Position) > out: Vertex Position
## hlsl
Four Gerstner-style layers with deep-water speeds, drawn as a cross-section.
```hlsl run
float2 wave(float x0, float lambda, float amp, float steep, float phase)
{
    float k = TAU / lambda, w = sqrt(9.8 * k);                 // long waves travel faster
    float a = k * x0 - w * _Time.y * 0.35 + phase;
    return amp * float2(steep * cos(a), sin(a));
}
float4 frag(float2 uv)
{
    float2 p = float2(uv.x * _Aspect * 4.0, (uv.y - 0.5) * 4.0);
    float x0 = p.x, h = 0.0;
    for (int i = 0; i < 4; i++)                                // find which point landed at this x
    {
        float2 o = wave(x0, 4.2, 0.30, 0.8, 0.0) + wave(x0, 2.3, 0.14, 0.8, 1.3) + wave(x0, 1.1, 0.06, 0.7, 4.1) + wave(x0, 0.6, 0.03, 0.6, 2.2);
        x0 = p.x - o.x; h = o.y;
    }
    float d = h - p.y;
    float water = smoothstep(-0.015, 0.015, d);
    float foam = smoothstep(0.16, 0.0, d) * water * smoothstep(0.1, 0.45, h);
    float3 deep = lerp(float3(0.25, 0.5, 0.85), float3(0.07, 0.08, 0.28), saturate(d * 0.7));
    return float4(lerp(float3(0.05, 0.05, 0.08), deep, water) + foam * 0.6, 1.0);
}
```
## mistakes
- Giving every lantern the same period :: Period depends on length. Small charms should swing quickly, chandeliers slowly.
- Using `sin(x - t)` with one frequency for water :: It looks like corrugated iron. Sum three or more wavelengths that are not whole multiples, each with its own speed.
- Forgetting to update the normals :: The surface moves but the lighting stays flat. Derive them from the wave's derivative, $A k\cos(\cdot)$.
## exercise num | Chandelier
A chandelier hangs from a 4 m chain. How long is one full swing, with g = 9.8 m/s²? One decimal.
answer: 2*pi*sqrt(4/9.8)
tol: 0.06
unit: s
trap: 2*pi*sqrt(9.8/4) :: You inverted the fraction. Longer chains must swing more slowly.
because: $2\pi\sqrt{4/9.8}\approx 4.0$ s. Twice the period of a 1 m pendulum.
hint: T = 2π × √(L / g)
## exercise num | Crest speed
A wave `sin(3.0 * x - 6.0 * t)` runs along a beam. How fast do its crests travel?
answer: 6/3
unit: units/s
trap: 18 :: Divide, don't multiply: speed = ω / k.
because: A crest stays where $3x - 6t$ is constant, so $x$ grows by 2 for each second.
hint: For a crest, 3x − 6t must stay the same. If t grows by 1, by how much must x grow?
## exercise mcq | It looks like a toy
Your giant robot's hanging cables look like they belong to a model kit. They swing with a 0.5 s period. What sells the size?
- [x] Lengthen the period to several seconds :: Slow swinging says long: 0.5 s is the period of a 6 cm pendulum.
- [ ] Increase the swing angle :: Bigger angles look livelier, not larger.
- [ ] Add more damping :: They come to rest sooner, at the same toy-like speed.
hint: What length does a 0.5 s period imply?
## check
? What sets the period of a small pendulum swing?
- [x] Its length and gravity :: Mass and (small) amplitude drop out.
- [ ] Its mass :: Heavy and light swing together.
- [ ] How hard you push :: For small angles the period does not change.
? What turns a field of separate oscillators into a travelling wave?
- [x] A phase that depends on position :: Neighbours do the same thing slightly later.
- [ ] A shared phase :: Everything then moves up and down together.
- [ ] A random phase :: That gives independent jiggling, not a wave.
