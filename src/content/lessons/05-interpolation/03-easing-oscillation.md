# easing-oscillation | Easing, curves and looping motion
path: 5
minutes: 15
topics: Easing functions; Animation curves; Time-based animation; Oscillation
prereqs: smoothstep; unit-circle
demo: easing
## what
An **easing function** reshapes time. You give it progress from 0 to 1, and it returns adjusted progress, usually also from 0 to 1, with its own rhythm. An **animation curve** is an easing drawn by hand. **Oscillation** is motion that returns to where it started and repeats.
## why
The same flash, ring and smoke can read as a feather or a sledgehammer depending only on timing. Easing is where impact comes from. Linear motion is the most common sign of unfinished VFX.
## intuition
Clap your hands and watch them in slow motion: gradual build-up, fast finish, sudden stop. A hit in a game works in reverse: everything happens in the first few frames, then settles.

- **Ease out** (fast, then slow): things thrown, expanding or released. Use it for most impacts.
- **Ease in** (slow, then fast): gathering, anticipation, being sucked in.
- **Overshoot**: past the target and back. Springy, alive, playful.
## math
First turn age into progress: $t = \mathrm{saturate}(\text{age}/\text{duration})$. Then shape it, then use it: $v = \mathrm{lerp}(A, B, \mathrm{ease}(t))$.

**Powers** make ease-in: $t^2$, $t^3$, $t^5$. Higher powers wait longer and finish faster.

**Flip twice** to turn any ease-in into an ease-out: $1 - f(1-t)$. Reverse time, then reverse the value. With $f = t^3$ that is $1-(1-t)^3$. At $t = 0.2$ it has already covered $1 - 0.512 = 49\%$ of the way.

**Oscillation**: $\sin(2\pi f t + \varphi)$ repeats $f$ times per second. Multiply by $e^{-kt}$ to let it ring out.

**Looping without a pop**: the value and the slope must match at the seam. Sine does this for free. `frac(t)` jumps, so hide the jump by fading to zero there, or cross-fade two copies half a cycle apart.
## formula
$$v = \mathrm{lerp}\big(A, B, 1-(1-t)^n\big)$$
- $t$ = progress, age divided by duration, clamped to 0..1
- $n$ = sharpness of the ease-out: 2 soft, 3 standard, 5 violent
- $A, B$ = start and end value
$$v = e^{-k t}\,\sin(2\pi f\,t + \varphi)$$
- $f$ = cycles per second (Hz)
- $\varphi$ = phase in radians: an offset per particle stops them moving in step
- $k$ = how quickly the ringing dies
## try
- Compare Quad in and Quad out at the same duration. Same distance, opposite feeling.
- Set Expo out to 0.2 s, then Back out to 0.4 s. Which would you use for a hammer, which for a coin?
- Switch to the damped sine and raise the frequency: that is a struck metal plate.
## application: Anatomy of a hit effect
Layers with different eases sell an impact. Flash: scale to full in one frame, then fade with a steep ease-out over 0.08 s. Ring: expand with $1-(1-t)^3$ over 0.3 s while alpha falls. Debris: physics. Smoke: ease-out size over 1 s, alpha that holds and then drops.

Anticipation is the mirror image. Before the hit, pull particles inwards with an ease-in over 0.3 s. Slow build, sharp release, long settle: the same shape at every scale, from one spark to a boss attack.
## unity
Curves in the Particle System use normalized lifetime as t. In code, sample a curve or use a formula.
```csharp
[SerializeField] AnimationCurve scaleCurve = new(
    new Keyframe(0f, 0f, 0f, 12f),        // arrives fast: steep outgoing tangent
    new Keyframe(0.25f, 1.15f, 0f, 0f),   // overshoot
    new Keyframe(1f, 1f, 0f, 0f));        // settle

IEnumerator Pop(Transform target, float duration)
{
    for (float age = 0f; age < duration; age += Time.deltaTime)
    {
        target.localScale = Vector3.one * scaleCurve.Evaluate(age / duration);
        yield return null;
    }
    target.localScale = Vector3.one * scaleCurve.Evaluate(1f);   // always land exactly
}
```
## graph
Drive one-shot effects with a Custom Data or Vertex Alpha age, not the global Time node.
> Vertex Color A (age) > One Minus > Power(3) > One Minus > out: ease out cubic
> Time > Multiply(2π f) > Add(random phase) > Sine > Remap(-1 1, .6 1) > out: pulsing glow
## hlsl
Three layers, three eases, one clock.
```hlsl run
float easeOut(float t, float n) { return 1.0 - pow(1.0 - saturate(t), n); }

float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float d = length(p), age = fmod(_Time.y, 1.4);
    float flash = (1.0 - easeOut(age / 0.12, 2.0)) * exp(-d * 5.0) * 3.0;
    float rt = saturate(age / 0.5);
    float ring = smoothstep(0.05 * (1.0 - rt) + 0.002, 0.0, abs(d - 0.45 * easeOut(rt, 3.0))) * (1.0 - rt);
    float st = saturate(age / 1.2);
    float smoke = smoothstep(0.28 * easeOut(st, 4.0) + 0.01, 0.0, d) * (1.0 - st) * 0.5;
    float3 col = flash * float3(1.0, 0.95, 1.0) + ring * float3(0.4, 0.8, 1.0) + smoke * float3(0.4, 0.25, 0.8);
    return float4(col + 0.03, 1.0);
}
```
## mistakes
- Using global time for a one-shot effect :: Every copy plays in sync and starts mid-way. Use the particle's own age.
- Ease-in on an impact :: The hit feels late. Impacts need their biggest change in the first frames.
- Easing a value that does not reach 0 and 1 :: Without `saturate`, pow gets negative input after the end and returns NaN.
## exercise num | How far already?
A ring expands with $1-(1-t)^3$ over 0.5 s to a radius of 2 m. How large is it after 0.1 s?
answer: 2*(1-0.8^3)
unit: m
trap: 0.4 :: That is linear growth. Apply the ease to t = 0.2 first.
trap: 0.488 :: That is the eased progress. Multiply by the final radius.
because: $t = 0.2$, eased $1 - 0.8^3 = 0.488$, times 2 m gives $0.976$ m. Nearly half of the size in a fifth of the time.
hint: t is age divided by duration.
hint: (1 − 0.2) cubed is 0.512.
## exercise pick | Choose the timing
A black hole pulls debris in: slow at first, then snatching it at the end. Which progress curve?
view: 0 1 0 1
- [x] x^4 :: Ease-in. Little happens at first, then most of the distance is covered at the end.
- [ ] 1-(1-x)^4 :: Ease-out, the shape of an explosion.
- [ ] x :: Constant speed feels mechanical.
- [ ] smoothstep(0,1,x) :: It slows down at the end: the debris would settle gently.
hint: Where should the curve be steepest: at the start or at the end?
## exercise match | Ring it out
Match the struck-metal wobble: `exp(-k * x) * sin(f * x)`.
f: exp(-k*x)*sin(f*x)
params: k 0 6 0.5 0.5; f 2 24 1 6
target: k=2 f=14
view: 0 2 -1 1
because: Frequency sets the crossings, decay sets the envelope. Match the crossings first, since they do not depend on k.
hint: Ignore height at first and line up the zero crossings with f.
## check
? Turn the ease-in `t * t` into an ease-out:
- [x] `1 - (1 - t) * (1 - t)` :: Flip time, flip the value.
- [ ] `1 - t * t` :: That starts at 1 and goes down.
- [ ] `sqrt(t * t)` :: That is just t for positive values.
? Particles in a pulsing cloud blink in unison. Best fix?
- [x] Add a random phase per particle inside the sine :: Same motion, different starting point.
- [ ] Multiply the sine by a random number :: They differ in strength but still peak together.
- [ ] Lower the frequency :: They still blink together, more slowly.
