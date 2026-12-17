# particle-sim | Particle simulation and flow
path: 8
minutes: 16
topics: Particle simulation; Fluid-inspired movement; Particle systems in practice
prereqs: forces-drag; gradients; coherent-noise
demo: particles
## what
A **particle simulation** repeats one loop for each particle: age it, add up the forces, update velocity, update position. Everything else is choosing the forces.

**Fluid-inspired** motion fakes smoke and liquid by moving particles through a velocity field that behaves like a fluid: one that swirls without squeezing particles together.
## why
The Particle System runs exactly this loop. When you know what each module adds to it, you can predict how they interact, and you can tell which look needs a simulation, which needs only a noise field, and which needs no simulation at all.
## intuition
Dust in a sunbeam has no plan. It rides the air. If you can describe the air, you do not need to describe the dust.

Air cannot pile up: whatever flows into a spot has to flow out. Random pushes break that rule. Particles gather in some places and leave holes in others, and it looks like static. A field built from **curl** respects the rule: it only goes round in circles, so particles swirl and stay evenly spread. That is the look of smoke.
## math
Per step, for each particle:

$$\mathbf v \leftarrow \Big(\mathbf v + \sum\mathbf a_i\,\Delta t\Big)e^{-k\Delta t},\qquad \mathbf x\leftarrow\mathbf x+\mathbf v\,\Delta t$$

**Curl noise.** Take a smooth noise $\psi(x,y)$ as a landscape and walk along its contour lines:

$$\mathbf u = \left(\frac{\partial\psi}{\partial y},\;-\frac{\partial\psi}{\partial x}\right)$$

Its divergence is $\frac{\partial^2\psi}{\partial x\partial y}-\frac{\partial^2\psi}{\partial y\partial x}=0$: nothing piles up anywhere.

**As velocity or as force?** Set $\mathbf v = \mathbf u$ for thin smoke that follows the air exactly. Add $\mathbf u$ as an acceleration for things with inertia, such as embers, which then swing wide in the curves.

**Vortex**: velocity at right angles to the radius, $\mathbf u = \omega\,(-y, x)$, with falloff. Add a pull inwards for a drain, a push upwards for a tornado.

**Budget**: alive particles = rate × lifetime. 200 per second living 3 s means 600 alive. Cost on screen comes mostly from overdraw, which is area × layers, not from the count.
## formula
$$\mathbf u = \nabla^{\perp}\psi = \left(\partial_y\psi,\;-\partial_x\psi\right)$$
- $\psi$ = smooth scalar noise, the stream function
- $\mathbf u$ = flow velocity, tangent to the contours of ψ
$$N_{\text{alive}} = \text{rate}\times\text{lifetime}$$
- $N_{\text{alive}}$ = particles at once, in steady state; set Max Particles above it
- $\text{rate}$ = particles per second
- $\text{lifetime}$ = average life in seconds
## try
- Load Smoke and set the curl to 0. It becomes a column of soap bubbles: all the life was in the curl.
- Load Sparks, then raise the drag to 4. They turn into snow.
- Load Vortex and reverse the sign of the swirl. Then lower the drag until it flings particles out.
## application: Three smokes, one system
**Cigarette**: low launch speed, high drag, curl strength that grows with age, so it starts as a smooth ribbon and breaks up. **Explosion**: high launch speed, very high drag, weak curl, fast growth in size. **Portal mist**: no launch speed, vortex plus inward pull, curl at high frequency.

Growth is the detail most people miss. Smoke spreads out as it slows, so size over lifetime should rise as speed falls, and alpha should fall as the area grows: spread the same ink over a larger circle.
## unity
The Noise module is curl-like turbulence. Its settings map onto the maths above.
```csharp
void SetupSmoke(ParticleSystem ps)
{
    var main = ps.main;
    main.startLifetime = 3f;
    main.startSpeed = 1.2f;
    main.gravityModifier = -0.05f;                        // buoyancy: rises
    main.maxParticles = 400;                              // above rate * lifetime

    var emission = ps.emission;
    emission.rateOverTime = 100f;

    var noise = ps.noise;
    noise.enabled = true;
    noise.strength = new ParticleSystem.MinMaxCurve(0.8f, AnimationCurve.Linear(0, 0, 1, 1)); // grows with age
    noise.frequency = 0.4f;                               // low = large swirls
    noise.scrollSpeed = 0.3f;                             // the field itself evolves
    noise.octaveCount = 2;
    noise.damping = true;

    var limit = ps.limitVelocityOverLifetime;
    limit.enabled = true;
    limit.drag = 1.5f;
}
```
## graph
Stateless flow: bend the UVs of the sprite with curl noise so that the smoke churns inside each particle.
> UV > Gradient Noise(offset up) > Subtract(Noise offset down) > out: flow x
> UV > Gradient Noise(offset left) > Subtract(Noise offset right) > out: flow y
> flow > Multiply(strength × age) > Add(UV) > Sample Texture > out: evolving smoke
## hlsl
Curl noise as a flow field, made visible by carrying dye along it.
```hlsl run
float hash(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float noise(float2 p)
{
    float2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return lerp(lerp(hash(i), hash(i + float2(1.0, 0.0)), u.x), lerp(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x), u.y);
}
float2 curl(float2 p)
{
    const float e = 0.02;
    float dy = noise(p + float2(0.0, e)) - noise(p - float2(0.0, e));
    float dx = noise(p + float2(e, 0.0)) - noise(p - float2(e, 0.0));
    return float2(dy, -dx) / (2.0 * e);
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0) * 3.0;
    for (int i = 0; i < 16; i++)                              // trace back along the flow
        p -= (curl(p * 1.3 + float2(0.0, _Time.y * 0.15)) * 0.35 + float2(0.0, 0.5)) * 0.06;
    float dye = smoothstep(0.35, 0.0, abs(p.x)) * (0.7 + 0.3 * sin(p.y * 14.0 + _Time.y * 4.0));
    float3 col = lerp(float3(0.05, 0.05, 0.08), float3(0.55, 0.45, 1.0), dye * smoothstep(1.1, 0.2, uv.y));
    return float4(col, 1.0);
}
```
## mistakes
- Random force per frame as turbulence :: The pushes average out and you see jitter. Use smooth noise of position and time.
- Max Particles below rate × lifetime :: Emission stutters: bursts, then gaps.
- Fixing a thin effect with more particles :: Use fewer, larger ones with better textures. Overdraw is what costs.
## exercise num | Particle budget
A smoke emitter produces 80 particles per second, each living 4 to 6 s (5 on average). How many are alive at once in steady state?
answer: 80*5
tol: 1
because: Rate × average lifetime = 400. Set Max Particles above it, so to 500.
trap: 80 :: That counts one second of emission only.
hint: Think of it as a queue: how many enter during the time one stays?
## exercise mcq | Clumps
Your embers drift through a noise field and after a few seconds form clumps and empty spots. The velocity is `(noise(p), noise(p + 17))`. What fixes it?
- [x] Use the curl of one noise instead :: Its divergence is zero, so the flow never gathers particles.
- [ ] Use a higher frequency :: More and smaller clumps.
- [ ] Emit more particles :: They end up in the same clumps.
hint: Which kind of field has as much flowing out of every spot as flowing in?
## exercise fill | Curl from noise
Complete the curl velocity. `dx` and `dy` are the slopes of the noise along x and y.
template: float2 velocity = float2(___, ___) * _Strength;
blank: dy
blank: -dx
because: The gradient is (dx, dy). Turned by 90° it becomes (dy, −dx), which runs along the contour lines.
hint: The velocity must be perpendicular to the gradient: their dot product is 0.
hint: dx·A + dy·B = 0. Try A = dy.
## check
? What is the order of one simulation step?
- [x] Forces, velocity, position :: Semi-implicit Euler, which is stable.
- [ ] Position, forces, velocity :: That moves with stale velocity.
- [ ] Velocity, position, forces :: The forces would arrive a step late.
? Smoke particles grow to twice their diameter. To look like the same amount of smoke, alpha should go to about...
- [x] One quarter :: Area grows with the square of the diameter.
- [ ] One half :: That would be right if area grew linearly.
- [ ] The same :: The smoke would seem to multiply.
