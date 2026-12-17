# springs-damping | Springs, damping and frame rate
path: 5
minutes: 16
topics: Spring interpolation; Damping
prereqs: easing-oscillation; exponents-logs
demo: spring
## what
**Damping** moves a value towards a target by a fixed share of the remaining gap per unit of time: fast when far, slow when near. A **spring** also remembers its velocity, so it can overshoot and wobble before it settles.

Unlike an ease, neither needs a start or an end. They can chase a target that keeps moving.
## why
Camera follow, weapon sway, UI that reacts, a slime that jiggles, a lantern that swings after the player stops. Eases break when the target changes half-way. Springs do not care, and they carry momentum over.
## intuition
Damping is walking home and always covering half of what is left in the next minute. You rush at first, then crawl.

A spring is a dog on an elastic lead. It races towards you, shoots past, is pulled back, shoots past again, a little less each time. Two dials describe it fully: how fast it swings (**frequency**) and how quickly it calms down (**damping ratio**).
## math
**The frame-rate trap.** `x = lerp(x, target, 0.1)` each frame leaves 90% of the gap per frame. After one second at 60 fps: $0.9^{60} = 0.0018$. At 30 fps: $0.9^{30} = 0.042$, 23 times more gap left over. The same game feels different on every machine.

**The fix**: ask for the share over time, not per frame. Exponentials have the property $e^{-k(a+b)} = e^{-ka}e^{-kb}$, so splitting a second into any number of frames gives the same result:

$$x \leftarrow \mathrm{lerp}(x, x_T, 1-e^{-k\,\Delta t})$$

**The spring**: the pull grows with the distance, and friction grows with the speed:

$$a = \omega^2(x_T - x) - 2\zeta\omega\,v$$

- $\zeta < 1$: overshoots. $\zeta = 1$: fastest arrival without overshoot. $\zeta > 1$: sluggish.
- Overshoot as a fraction of the jump is $e^{-\pi\zeta/\sqrt{1-\zeta^2}}$: about 37% at $\zeta = 0.3$, about 5% at $\zeta = 0.7$.
## formula
$$x \leftarrow x_T + (x - x_T)\,e^{-k\,\Delta t}$$
- $x$ = current value
- $x_T$ = target, free to move
- $k$ = speed; half of the gap is closed every $0.693/k$ seconds
- $\Delta t$ = frame time
$$a = \omega^2(x_T-x) - 2\zeta\omega v,\qquad \omega = 2\pi f$$
- $f$ = wobbles per second
- $\zeta$ = damping ratio: 0 never stops, 1 does not wobble
- $v$ = current velocity, kept between frames
## try
- Drop the frame rate to 10 and watch the coral line leave the violet one. Only the naive version changes.
- Set ζ to 0.2, 0.5, 1 and 2. Four materials: jelly, rubber, hydraulic door, honey.
- Raise the frequency and keep ζ. The number of visible wobbles stays the same, they just happen sooner.
## application: Follow-through on a floating core
A boss has a glowing core with three rings. Give each ring the same target, the core's position, with a different spring: 3 Hz at ζ 0.5, 2 Hz at 0.4, 1.2 Hz at 0.3. When the boss dashes, the rings trail off in sequence and settle one after another. No animation clips, and it responds to every move.

Use the spring's **velocity** too. Feed it to a stretch along the direction of travel, and squash across it to keep the volume. That is one of the cheapest ways to add weight.
## unity
`Mathf.SmoothDamp` is a critically damped spring (ζ = 1). For wobble, write your own.
```csharp
[System.Serializable]
public struct Spring
{
    public float frequency, damping;          // e.g. 2.5 Hz, 0.4
    Vector3 x, v;

    public void Reset(Vector3 at) { x = at; v = Vector3.zero; }

    public Vector3 Step(Vector3 target, float dt)
    {
        float w = 2f * Mathf.PI * frequency;
        int n = Mathf.Max(1, Mathf.CeilToInt(dt * w));        // small steps stay stable
        float h = dt / n;
        for (int i = 0; i < n; i++)
        {
            v += (w * w * (target - x) - 2f * damping * w * v) * h;   // velocity first
            x += v * h;
        }
        return x;
    }
}
```
## graph
A graph keeps no memory between frames. Use the closed form for one-shot pops, and real springs in C#.
> Age > Multiply(-ζω) > Exponential(Base E) > out: envelope
> Age > Multiply(ω) > Cosine > Multiply(envelope) > One Minus > out: pop
## hlsl
A bubble that pops in, using the closed-form spring.
```hlsl run
float springPop(float t, float freq, float zeta)          // 0 -> overshoot -> 1
{
    float w = TAU * freq, wd = w * sqrt(1.0 - zeta * zeta);
    return 1.0 - exp(-zeta * w * t) * (cos(wd * t) + zeta * w / wd * sin(wd * t));
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float t = fmod(_Time.y, 2.0), s = springPop(t, 2.2, 0.25);
    float stretch = 1.0 + 0.25 * (s - 1.0);
    p = p * float2(stretch, 1.0 / stretch);                // squash keeps the area
    float d = length(p) - 0.26 * s;
    float body = smoothstep(0.004, -0.004, d), rim = smoothstep(-0.09, 0.0, d) * body;
    return float4(body * float3(0.2, 0.14, 0.5) + rim * float3(0.35, 0.8, 1.0) + 0.04, 1.0);
}
```
## mistakes
- `lerp(x, target, speed * Time.deltaTime)` as a fix :: It is closer but still wrong at low frame rates, and above 1 it overshoots. Use `1 - exp(-speed * dt)`.
- A stiff spring with a long time step :: It explodes. Sub-step, or lower the frequency.
- Resetting velocity when the target changes :: The spring's charm is that it keeps going. Only reset on teleports.
## exercise num | Any frame rate
With `t = 1 - exp(-k * dt)` and k = 5, what fraction of the gap is **left** after half a second? Three decimals.
answer: exp(-2.5)
tol: 0.002
trap: 1-exp(-2.5) :: That is the share already covered. The question asks what is left.
because: $e^{-5 \cdot 0.5} = e^{-2.5} \approx 0.082$, whatever the frame rate.
hint: The gap shrinks by the factor exp(-k × time).
## exercise fill | Frame-rate independent follow
Complete the smoothing so it behaves the same at 30 and 144 fps.
template: x = Mathf.Lerp(x, target, 1f - Mathf.___(-speed * ___));
blank: Exp
blank: Time.deltaTime | dt
because: The exponential turns "share per second" into "share in this frame".
hint: You need e to the power of minus speed times the frame time.
## exercise match | Tune the settle
Match the target by setting the damping ratio z and the angular frequency w.
f: 1-exp(-z*w*x)*cos(w*x*sqrt(1-z*z))
params: z 0.05 0.9 0.05 0.6; w 2 20 1 5
target: z=0.2 w=12
view: 0 2 -0.1 1.8
because: The spacing of the peaks gives the frequency. How much lower each peak is than the last gives the damping.
hint: Match the time of the first peak with w.
hint: Then match its height with z.
## check
? Which damping ratio gets a UI panel to its place fastest without overshooting?
- [x] 1 :: Critical damping.
- [ ] 0 :: It never settles.
- [ ] 3 :: It creeps in slowly.
? Why is a per-frame `lerp(x, target, 0.1)` wrong?
- [x] The result depends on how many frames fit in a second :: 0.9 to the power of 60 is not 0.9 to the power of 30.
- [ ] Lerp is not smooth :: The motion is smooth, only its speed changes.
- [ ] 0.1 is too small :: Any constant has the same problem.
