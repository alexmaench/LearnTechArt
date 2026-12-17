# motion | Velocity, gravity and projectiles
path: 8
minutes: 14
topics: Position, velocity and acceleration; Gravity; Projectile motion
prereqs: vectors-intro; integrals
demo: projectile
## what
**Position** is where something is, **velocity** how fast that changes, **acceleration** how fast the velocity changes. Near the ground, **gravity** is a constant acceleration straight down: 9.8 m/s².

A **projectile** is anything that flies with only gravity acting on it. Its path is a parabola.
## why
Sparks, debris, droplets, fountains and grenades all follow this one formula. And since it is closed-form, a vertex shader can place a particle from its age alone: no simulation, no memory, thousands of particles for almost nothing.
## intuition
Throw a ball sideways and, at the same moment, drop another one. They land together. Sideways motion and falling do not know about each other.

So treat them separately. Across: constant speed, equal distances in equal times. Down: the speed grows by 9.8 m/s every second. Draw both on one sheet and the parabola appears by itself.
## math
Integrate a constant acceleration once for velocity and again for position:

$$\mathbf v(t) = \mathbf v_0 + \mathbf g\,t,\qquad \mathbf p(t) = \mathbf p_0 + \mathbf v_0\,t + \tfrac12\mathbf g\,t^2$$

Launch at speed $v$ and angle $\theta$, on flat ground:

- Highest point when the upward speed is 0: $t = v\sin\theta/g$, height $h = \dfrac{(v\sin\theta)^2}{2g}$
- Flight time is twice that: $2v\sin\theta/g$
- Range: $R = v^2\sin(2\theta)/g$, longest at 45°

**Designing backwards.** For a jump or spark that reaches height $h$: $v_y = \sqrt{2gh}$. Artists know the height they want, not the speed.

**Scale matters.** Falling 1 m takes $\sqrt{2/9.8} = 0.45$ s. If your debris takes 1 s for that, it looks like a miniature or a giant in slow motion. You can use this on purpose.
## formula
$$\mathbf p(t)=\mathbf p_0+\mathbf v_0\,t+\tfrac12\,\mathbf g\,t^2$$
- $\mathbf p_0$ = start position
- $\mathbf v_0$ = start velocity
- $\mathbf g$ = gravity vector, such as (0, -9.8, 0)
- $t$ = age in seconds, not normalized
$$v_y=\sqrt{2\,g\,h}$$
- $v_y$ = upward speed needed
- $h$ = peak height you want
## try
- Compare 30° and 60° without drag: same range, different character. High arcs read as heavy lobs, low ones as fast shots.
- Halve gravity. Everything seems larger or on the moon.
- Add spread to see how one formula with random start velocities becomes a fountain.
## application: Stateless debris in the vertex shader
Build one mesh from 500 small shards. Store a random direction and speed in each shard's vertex colour or a UV channel. In the vertex shader compute age from a `_StartTime` property and apply the ballistic formula. One draw call, no CPU, no particle system.

Let shards land: solve for the time at which height reaches the floor and clamp the age there. They stop dead at ground level, and with a fade-out nobody misses the bounce.
## unity
Launch so that the projectile lands on a target after a chosen time.
```csharp
// Solve p(t) = target for v0: gives an arc that always hits, whatever the distance
static Vector3 LaunchVelocity(Vector3 from, Vector3 to, float time)
{
    return (to - from) / time - 0.5f * Physics.gravity * time;
}

// Particle System: Start Speed for a wanted height, with Gravity Modifier m
static float SpeedForHeight(float height, float m = 1f)
{
    return Mathf.Sqrt(2f * -Physics.gravity.y * m * height);
}
```
## graph
Age in seconds comes from Time minus a start time, or from a custom vertex stream.
> Time > Subtract(_StartTime) > out: age
> age > Multiply(start velocity) > Add(gravity × .5 × age²) > Add(Position) > out: Vertex Position
## hlsl
Stateless sparks: each computed from its age only.
```hlsl run
float hash(float n) { return frac(sin(n * 91.345) * 47453.5453); }

float4 frag(float2 uv)
{
    float2 p = float2((uv.x - 0.5) * _Aspect, uv.y - 0.12);
    float burst = floor(_Time.y / 1.6), age = _Time.y - burst * 1.6;
    float glow = 0.0;
    for (int i = 0; i < 40; i++)
    {
        float id = float(i) + burst * 40.0;
        float a = radians(90.0 + (hash(id) - 0.5) * 70.0), v = 0.7 + 0.7 * hash(id + 0.5);
        float2 v0 = v * float2(cos(a), sin(a));
        float land = 2.0 * v0.y / 1.6;                        // when height returns to 0
        float t = min(age, land);
        float2 pos = v0 * t + 0.5 * float2(0.0, -1.6) * t * t;
        float2 q = p - pos;
        glow += 0.00010 / (dot(q, q) + 0.00004) * saturate(1.0 - age / 1.5);
    }
    float ground = smoothstep(0.003, 0.0, abs(p.y)) * 0.15;
    return float4(glow * float3(0.5, 0.75, 1.0) + ground + 0.03, 1.0);
}
```
## mistakes
- Dropping the one half in front of g·t² :: Objects fall twice as far. The half comes from integrating.
- Using normalized lifetime as t :: Gravity then depends on each particle's lifetime. Use seconds.
- Halving the size of everything but not the gravity :: Small things seem to fall too slowly or too fast. Scale gravity with the world.
## exercise num | Fountain height
A water jet should reach a height of 5 m. Gravity is 10 m/s². What upward speed do the particles need?
answer: sqrt(2*10*5)
unit: m/s
trap: 100 :: That is $2gh$. Take its square root.
trap: 50 :: That is g × h. Use $v = \sqrt{2gh}$.
because: $\sqrt{2\cdot10\cdot5} = 10$ m/s. It takes exactly 1 s to get up there.
hint: At the top, all the upward speed has been used up.
hint: v² = 2 × g × h.
## exercise num | Where is it now?
A spark starts at height 1 m with an upward velocity of 6 m/s. With g = 10 m/s², how high is it after 0.5 s?
answer: 1+6*0.5-0.5*10*0.25
unit: m
trap: 1.5 :: You left out the one half in front of g·t².
trap: 4 :: That ignores gravity.
because: $1 + 3 - 1.25 = 2.75$ m.
hint: p = p₀ + v·t − ½·g·t²
## exercise match | Fit the arc
Match the target path by setting the launch speed v (upwards) and gravity g. Horizontal speed is 1.
f: v*x-0.5*g*x*x
params: v 2 12 0.5 4; g 2 20 1 5
target: v=8 g=12
view: 0 1.6 -1 4
because: The slope at the start is v and the curvature is g. Match the start first.
hint: Near x = 0 gravity has had no time to act. Match the starting slope.
## check
? Two drops leave a fountain with the same upward speed but different sideways speeds. Which lands first?
- [x] They land together :: Falling does not depend on sideways motion.
- [ ] The slower one :: It travels less far, in the same time.
- [ ] The faster one :: It travels further, in the same time.
? What is the velocity at the top of the arc?
- [x] Purely horizontal :: Only the upward part is zero.
- [ ] Zero :: Only if it was thrown straight up.
- [ ] Pointing down :: That begins right after the top.
