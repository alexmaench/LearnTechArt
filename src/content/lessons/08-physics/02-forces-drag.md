# forces-drag | Forces, mass and drag
path: 8
minutes: 14
topics: Newton's laws; Forces; Drag
prereqs: motion; differential-equations
demo: drag
## what
**Newton's laws** in effect terms: things keep their velocity until a force acts (1), acceleration is force divided by mass (2), and every push has an equal push back (3).

**Drag** is the force of the air, directed against the motion relative to the air and stronger at higher speed. It leads to a **terminal velocity**, where drag balances gravity.
## why
Drag is what separates smoke from sparks and feathers from bolts. In most VFX, gravity and drag alone decide what a particle seems to be made of. Wind only works properly once drag is there to couple the particle to the air.
## intuition
Put your hand out of a car window. At walking pace you feel nothing, at 100 km/h it is pushed back hard. The air resists speed.

Drop a feather and a bolt. Gravity accelerates both alike. The feather is light for its size, so a small air force is enough to stop it speeding up. Within a fraction of a second it drifts at constant speed. The bolt would need to fall for many seconds.

So drag is "how much the air owns you". Smoke belongs to the air entirely: it simply goes where the wind goes.
## math
Add all the forces and divide by the mass:

$$\mathbf a = \frac{1}{m}\sum\mathbf F$$

**Linear drag**: $\mathbf F = -k(\mathbf v - \mathbf w)$, with $\mathbf w$ the wind. The minus sign and the **relative** velocity are the important parts.

**Terminal velocity**: set $mg = kv$ and get $v_\infty = mg/k$.

**Approach**: $v(t) = v_\infty + (v_0 - v_\infty)\,e^{-(k/m)t}$. The time constant is $m/k$: after three of them you are 95% there.

**Quadratic drag**, $F = c\,v^2$, is the real law for fast objects in air. It brakes explosions very hard at first and then lets go: particles burst out, then hang. Terminal speed is $\sqrt{mg/c}$.

The Particle System's Drag in Limit Velocity over Lifetime, with "Multiply by Velocity" on, behaves like the quadratic type.
## formula
$$\mathbf v \leftarrow \mathbf w + \frac{m\,\mathbf g}{k} + \Big(\mathbf v-\mathbf w-\frac{m\,\mathbf g}{k}\Big)e^{-\frac km\Delta t}$$
- $\mathbf w$ = wind velocity
- $k$ = drag coefficient; larger means more air-bound
- $m$ = mass
- $m\mathbf g/k$ = terminal velocity relative to the air
- $\Delta t$ = time step; this form is exact for any step
$$v_\infty = \frac{m\,g}{k}$$
- $v_\infty$ = speed at which drag cancels gravity
## try
- Raise the drag and watch the curve flatten sooner and lower.
- Multiply the mass by 5. The terminal speed is 5 times higher, and it takes 5 times as long to get there.
- Set the updraft so that the terminal speed is zero. The particle hovers: embers over a fire.
## application: Explosion with weight
Emit all debris at high speed, 15 to 25 m/s, and give each class its own drag. Dust: drag 6, so it stops almost at once and forms the cloud. Pebbles: drag 1. Shrapnel: 0.1, which flies out of frame.

From one burst you get a layered explosion: a fast shock, a body that hangs in the air, and fragments raining out. The "hang" is drag at work, and it is the part that feels big.
## unity
Wind as an air velocity, not as a force: particles approach it instead of accelerating for ever.
```csharp
void FixedUpdate()
{
    Vector3 air = windZoneVelocity + Vector3.up * updraft;
    Vector3 terminal = air + Physics.gravity * (mass / drag);
    velocity = terminal + (velocity - terminal) * Mathf.Exp(-drag / mass * Time.fixedDeltaTime);
    transform.position += velocity * Time.fixedDeltaTime;
}
```
## graph
Drag with no gravity has a closed form, so explosions can run in a vertex shader.
> age > Multiply(-k) > Exponential(Base E) > One Minus > Divide(k) > Multiply(v0) > out: offset after age seconds
## hlsl
The same burst with three different drags, computed from age.
```hlsl run
float hash(float n) { return frac(sin(n * 78.233) * 43758.5453); }

float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float age = fmod(_Time.y, 2.2);
    float3 col = float3(0.03, 0.03, 0.05);
    for (int i = 0; i < 60; i++)
    {
        float id = float(i), kind = fmod(id, 3.0);
        float k = kind == 0.0 ? 9.0 : kind == 1.0 ? 3.0 : 0.7;        // dust, pebbles, shrapnel
        float a = hash(id) * TAU, v = (1.2 + hash(id + 0.3)) * (kind == 2.0 ? 0.35 : 1.0);
        float2 pos = v * float2(cos(a), sin(a)) * (1.0 - exp(-k * age)) / k;
        pos.y -= 0.12 * age * age / (1.0 + k);                         // heavy ones fall more
        float r = kind == 0.0 ? 0.05 + 0.05 * age : 0.006;
        float g = exp(-dot(p - pos, p - pos) / (r * r)) * saturate(1.0 - age / 2.0);
        col += g * (kind == 0.0 ? float3(0.10, 0.07, 0.22) : kind == 1.0 ? float3(0.5, 0.4, 1.0) : float3(0.6, 1.0, 1.0));
    }
    return float4(col, 1.0);
}
```
## mistakes
- Adding wind as a constant force with no drag :: Particles accelerate without limit. Wind needs drag to act through.
- Making big things heavy by raising gravity :: Gravity accelerates everything equally. Weight shows through low drag and long time constants.
- `v *= 0.95` every frame as drag :: It depends on the frame rate. Use `v *= exp(-k * dt)`.
## exercise num | Terminal speed
An ash flake has mass 0.02 kg and linear drag 0.1. With g = 10 m/s², at what speed does it end up falling?
answer: 0.02*10/0.1
unit: m/s
because: Drag balances weight when $0.1\,v = 0.02\cdot10$, so $v = 2$ m/s.
trap: 0.2 :: That is the weight. Divide it by the drag coefficient.
hint: At terminal speed the two forces are equal.
## exercise mcq | Hover
That ash flake falls at 2 m/s in still air. How do you make it hover over a fire?
- [x] Add an updraft of 2 m/s :: Relative to the rising air it still falls at 2 m/s, so it stays in place.
- [ ] Set its mass to 0 :: It would follow the air exactly and stop reacting to anything else.
- [ ] Double its drag :: It falls at 1 m/s, but it still falls.
hint: Drag works on velocity relative to the air.
## exercise pick | Explosion particle
A particle is shot out fast, with strong drag and no gravity. Which graph shows its **distance from the centre** over time?
view: 0 3 0 1.2
- [x] 1-exp(-3*x) :: It shoots out, slows, and hangs at a fixed distance, v₀/k.
- [ ] 0.35*x :: No drag: it would keep going for ever.
- [ ] 0.12*x*x :: It speeds up, as if something kept pushing it.
- [ ] exp(-3*x) :: That is its speed, not its distance.
hint: Speed starts high and decays. What does the total distance do?
## check
? Two particles have the same drag coefficient, one is twice as heavy. The heavy one...
- [x] Falls twice as fast in the end and takes longer to get there :: Both terminal speed and time constant are proportional to mass.
- [ ] Falls equally fast :: That holds only without air.
- [ ] Reaches its final speed sooner :: The time constant m/k is larger.
? In `F = -k * (v - wind)`, what happens when v equals the wind?
- [x] Drag is zero: the particle rides along :: There is no motion relative to the air.
- [ ] The particle stops :: No force means it keeps its velocity.
- [ ] Drag is at its maximum :: It grows with the difference, which is zero.
