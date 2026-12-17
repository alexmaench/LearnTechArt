# lerp-remap | Lerp, inverse lerp, remap and clamp
path: 5
minutes: 14
topics: Linear interpolation (Lerp); Inverse Lerp; Remapping; Clamping
prereqs: expressions
demo: lerp
## what
**Lerp** answers "what value lies t of the way from A to B?" **Inverse lerp** asks the question backwards: "how far along from A to B is this value?" Doing one after the other is a **remap**: it carries a value from one range to another. **Clamping** keeps a value inside limits.
## why
These four operations connect everything to everything. Health 0–100 to glow 0–3. Distance 5–20 m to fade 1–0. Noise 0.2–0.8 to dissolve 0–1. If you can remap, any number in the game can drive any parameter.
## intuition
Two rulers side by side, one from 2 to 10, one from 0 to 5. Put a finger on the first ruler and ask what percentage of the way along you are. Find the same percentage on the second ruler. You have just remapped, and the percentage is **t**.

t is the common currency. Inverse lerp changes any unit **into** t, lerp changes t **into** any unit.
## math
Start at $A$ and add a share of the difference:

$$v = A + (B-A)\,t$$

Solve for $t$: subtract $A$, divide by $(B - A)$. That is inverse lerp:

$$t = \frac{v-A}{B-A}$$

Example: distance 14 in the range 5 to 20 gives $t = 9/15 = 0.6$. Fading from 1 to 0 gives $1 + (0-1)\cdot0.6 = 0.4$.

**Outside 0..1** lerp keeps going along the same line. HLSL's `lerp` and `Mathf.LerpUnclamped` do this. `Mathf.Lerp` clamps t for you. Overshoot is sometimes exactly what you want (see [[easing-oscillation]]).

**Reversed ranges work.** Use $A = 20$, $B = 5$ and t rises as you get closer. No `1 - x` needed.
## formula
$$\mathrm{remap}(v) = C + (D-C)\,\frac{v-A}{B-A}$$
- $v$ = input value
- $A, B$ = input range; they must differ
- $C, D$ = output range, in either order
$$\mathrm{saturate}(x) = \min(1,\max(0,x))$$
- $x$ = any number; saturate is clamp to 0..1
## try
- Set T to 1.3 with clamping off, then on. Extrapolation versus a hard stop.
- Swap C and D. The output runs backwards with no extra maths.
- Make A equal to B. Inverse lerp becomes undefined: nothing lies between two equal numbers.
## application: Distance-based effects budget
Fade expensive refraction out between 15 m and 25 m, then switch the material off. `saturate((25 - d) / (25 - 15))` is an inverse lerp with a reversed range: 1 up close, 0 from 25 m.

Feed the same t into several lerps: distortion 0.08 → 0, particle count 200 → 40, scroll speed 1 → 0.3. One percentage, many outputs, and all of them change together so the transition feels like one event.
## unity
Both directions exist in `Mathf`. The combination is worth a helper.
```csharp
static float Remap(float v, float a, float b, float c, float d)
{
    if (Mathf.Approximately(a, b)) return c;                  // avoid dividing by zero
    return Mathf.LerpUnclamped(c, d, Mathf.Clamp01((v - a) / (b - a)));
}

void Update()
{
    float d = Vector3.Distance(cam.position, transform.position);
    material.SetFloat("_Distortion", Remap(d, 15f, 25f, 0.08f, 0f));
}
```
## graph
Shader Graph has every one of them as a node. Remap does not clamp: add Saturate when you need it.
> Noise > Remap(.2 .8, 0 1) > Saturate > out: full-range noise
> Distance > Inverse Lerp(25, 15) > Saturate > Lerp(far colour, near colour) > out: colour
## hlsl
Remapping a mask to squeeze contrast out of a soft gradient.
```hlsl run
float invLerp(float a, float b, float v) { return (v - a) / (b - a); }
float remap(float v, float a, float b, float c, float d) { return lerp(c, d, saturate(invLerp(a, b, v))); }

float4 frag(float2 uv)
{
    float d = length((uv - 0.5) * float2(_Aspect, 1.0));
    float hot = remap(d, 0.0, 0.5, 1.0, 0.0);               // reversed output: bright centre
    float pulse = remap(sin(_Time.y * 3.0), -1.0, 1.0, 0.6, 1.0);
    float core = remap(hot, 0.6, 0.9, 0.0, 1.0);            // keep only the top of the range
    float3 col = lerp(float3(0.07, 0.06, 0.15), float3(0.45, 0.3, 1.0), hot * pulse);
    return float4(lerp(col, float3(0.8, 1.0, 1.0), core), 1.0);
}
```
## mistakes
- Forgetting that HLSL lerp does not clamp :: A t of 1.2 gives a value past B, and a colour past white. Saturate t unless you want that.
- Swapping input and output ranges in a remap :: Order is value, from-range, to-range. Test with v = A: you must get C.
- `lerp(current, target, 0.1)` every frame as smoothing :: It depends on the frame rate. Use `1 - exp(-k * dt)` as t.
## exercise num | Fade with distance
A glow should be 1 at 4 m and 0 at 12 m, linear in between. What is it at 10 m?
answer: (12-10)/(12-4)
trap: 0.75 :: That is how far along you are from 4 to 12. The glow runs the other way.
because: $t = (10-4)/(12-4) = 0.75$, then lerp from 1 to 0 gives $0.25$.
hint: How far along from 4 to 12 is 10, as a fraction?
hint: At that fraction, go from 1 towards 0.
## exercise fill | Write the inverse
Complete inverse lerp so `a` gives 0 and `b` gives 1.
template: float t = (v - ___) / (___);
blank: a
blank: b - a | b-a
because: At v = a the top is 0. At v = b top and bottom are equal, so the result is 1.
hint: The top must be zero when v equals a.
## exercise match | Recover the contrast
The target shows a soft noise mask after remapping. Find the input range that was stretched to 0..1: below `lo` the output is 0, above `hi` it is 1.
f: saturate((x-lo)/(hi-lo))
params: lo 0 0.5 0.05 0; hi 0.55 1 0.05 1
target: lo=0.3 hi=0.7
view: 0 1 -0.1 1.1
because: This is the Levels tool from any image editor: black point 0.3, white point 0.7.
hint: Where does the target leave 0? That is lo.
## check
? `lerp(10, 20, 1.5)` in HLSL returns...
- [x] 25 :: 10 + 10 × 1.5. HLSL does not clamp t.
- [ ] 20 :: That is what `Mathf.Lerp` in C# would return.
- [ ] 15 :: That is t = 0.5.
? Health runs from 0 to 80 and you need 0..1. Which expression?
- [x] `health / 80` :: Inverse lerp with A = 0 simplifies to a division.
- [ ] `health * 80` :: That makes it larger.
- [ ] `lerp(0, 80, health)` :: That goes from 0..1 into 0..80, the wrong way.
