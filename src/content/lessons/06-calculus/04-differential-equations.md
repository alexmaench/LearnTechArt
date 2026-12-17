# differential-equations | Stepping through time
path: 6
minutes: 15
topics: Differential equations
prereqs: integrals; springs-damping
demo: ode
## what
A **differential equation** describes how something changes, based on its current state: "the hotter it is, the faster it cools". It gives a rule for the next moment, not the final answer.

**Solving** it means following the rule through time, usually in small steps.
## why
Particles, cloth, springs, smoke and fire are all rules of this kind. The way you take the steps decides whether your simulation is stable, loses energy or blows up. Changing the order of two lines can be the difference.
## intuition
Imagine a field of arrows painted on the ground. The rule: from wherever you stand, walk in the direction of the arrow under your feet. Every starting point gives one path.

On a computer you take a step, look down, take the next. With long steps you follow an arrow that is already out of date. On a circular field you step along the tangent each time, always ending slightly outside. The orbit spirals out, and your simulation gains energy from nowhere.
## math
A spring: $\ddot x = -\omega^2 x$. Split it into two first-order rules: $\dot x = v$ and $\dot v = -\omega^2x$.

**Explicit Euler** uses the old values for both:

$$x_{n+1} = x_n + v_n\Delta t,\qquad v_{n+1} = v_n + a_n\Delta t$$

For the spring, the amplitude grows by $\sqrt{1+\omega^2\Delta t^2}$ per step. Always above 1, so it always explodes sooner or later.

**Semi-implicit Euler** updates the velocity first and then uses the **new** velocity:

$$v_{n+1} = v_n + a_n\Delta t,\qquad x_{n+1} = x_n + v_{n+1}\Delta t$$

Same cost, and stable while $\omega\,\Delta t < 2$. Use this one by default.

**Runge-Kutta 4** samples the slope four times per step. Very accurate, four times the cost. Good for precomputed paths, rarely for particles.

**Exact steps** exist for simple rules. Drag, $\dot v = -kv$, has the solution $v\,e^{-k\Delta t}$, which is stable for any step.
## formula
$$\mathbf v \mathrel{+}= \mathbf a\,\Delta t,\qquad \mathbf x \mathrel{+}= \mathbf v\,\Delta t$$
- $\mathbf a$ = acceleration at the current position
- $\mathbf v$ = velocity, updated **first**
- $\mathbf x$ = position, updated with the new velocity
- $\Delta t$ = time step
$$\omega\,\Delta t < 2$$
- $\omega$ = stiffest frequency in the system, $\sqrt{k/m}$. Above the limit the simulation blows up
## try
- Keep damping at 0 and raise Δt. Explicit Euler spirals out while semi-implicit only wobbles.
- Add a little damping. It hides explicit Euler's error, and that is why the bug survives in so many projects.
- Set Δt to 0.6. Even Runge-Kutta starts to lose energy.
## application: Temperature-driven colour
Give each ember a temperature that follows $\dot T = -k\,(T - T_{\text{air}})$. The solution is exponential, so you can compute it directly from age in the shader: `T = lerp(air, start, exp(-k * age))`. Map T through a blackbody gradient for colour and brightness.

Now every ember cools like an object instead of following an arbitrary gradient over its lifetime. Give larger embers a smaller k and they stay bright longer, which is right physically and also reads well.
## unity
A fixed time step keeps a custom simulation stable and identical on every machine.
```csharp
const float Step = 1f / 120f;
float accumulator;

void Update()
{
    accumulator = Mathf.Min(accumulator + Time.deltaTime, 0.1f);   // no spiral after a hitch
    while (accumulator >= Step)
    {
        for (int i = 0; i < count; i++)
        {
            Vector3 a = gravity - stiffness * (pos[i] - anchor[i]);
            vel[i] = (vel[i] + a * Step) * Mathf.Exp(-drag * Step);  // velocity first, exact drag
            pos[i] += vel[i] * Step;
        }
        accumulator -= Step;
    }
}
```
## graph
A graph cannot step through time. Use closed-form solutions of age.
> Age > Multiply(-k) > Exponential(Base E) > Lerp(air, start temperature) > Sample Gradient > out: ember colour
## hlsl
Following a flow field: each pixel takes eight steps upstream and reads a pattern there.
```hlsl run
float2 field(float2 p)                                  // the rule: velocity at a place
{
    return float2(-p.y, p.x) / (0.15 + dot(p, p)) * 0.12
         + 0.15 * float2(sin(p.y * 5.0 + _Time.y), cos(p.x * 5.0 - _Time.y * 0.8));
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0) * 2.0;
    for (int i = 0; i < 8; i++)
    {
        float2 mid = p - field(p) * 0.05;               // midpoint method: look half a step ahead
        p -= field(mid) * 0.1;
    }
    float v = 0.5 + 0.5 * sin(p.x * 9.0) * sin(p.y * 9.0);
    float3 col = lerp(float3(0.08, 0.05, 0.2), float3(0.35, 0.8, 1.0), smoothstep(0.4, 1.0, v));
    return float4(col, 1.0);
}
```
## mistakes
- Position before velocity :: That is explicit Euler: springs gain energy. Swap the two lines.
- Simulating with the raw frame time :: One long frame can launch everything into space. Use fixed steps and cap the backlog.
- `v -= k * v * dt` for strong drag :: When k × dt goes over 1 the velocity flips sign, and above 2 it grows. Use `v *= exp(-k * dt)`.
## exercise bug | The spring that explodes
This custom spring vibrates harder and harder until it disappears.
```csharp
Vector3 a = stiffness * (target - pos);
pos += vel * dt;
vel += a * dt;
transform.position = pos;
```
bug: 2
because: The position moves with the old velocity: explicit Euler. Move this line below the velocity update and the method becomes semi-implicit and stable.
fix: (move below line 3) pos += vel * dt;
hint: Which value should be updated first?
## exercise num | Stability limit
A spring has stiffness/mass = 3600, so ω = 60 rad/s. What is the largest stable step for semi-implicit Euler? Three decimals.
answer: 2/60
tol: 0.0007
unit: s
trap: 2/3600 :: Use ω, the square root of stiffness over mass.
because: $\omega\,\Delta t < 2$ gives $\Delta t < 0.033$ s. At 30 fps this spring is right on the edge.
hint: The condition is ω × Δt < 2.
## exercise num | One step of drag
Velocity is 10, drag k is 4, the step is 0.1 s. What does the **exact** update give? Two decimals.
answer: 10*exp(-0.4)
trap: 6 :: That is the approximation `v - k * v * dt`. The exact form uses an exponential.
because: $10\,e^{-0.4} \approx 6.70$. The simple version removes too much, and the gap grows with the step.
hint: v × exp(−k × dt)
## check
? What makes semi-implicit Euler better than explicit Euler here?
- [x] Position uses the velocity that was just updated :: Energy then stays bounded instead of growing.
- [ ] It samples the force twice :: It samples once, the same as explicit Euler.
- [ ] It uses a smaller step :: The step is the same.
? A frame hitches for 0.5 s. What protects a custom simulation?
- [x] Fixed small steps with a capped backlog :: It neither takes one giant step nor tries to catch up for ever.
- [ ] One step of 0.5 s :: This is how things explode.
- [ ] Multiplying forces by the frame rate :: That adds a new dependence on the frame rate.
