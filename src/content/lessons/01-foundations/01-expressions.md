# expressions | Expressions, equations and thresholds
path: 1
minutes: 14
topics: Arithmetic and algebra; Variables and expressions; Equations and inequalities
prereqs:
demo: linear
## what
An **expression** is a recipe that turns numbers into a number: `3.5 - 1.0 * age`. A **variable** such as `age` is a named slot whose value changes. An **equation** says two expressions are equal and asks when; an **inequality** asks when one is bigger.

Those four ideas cover most of what a shader does. A fragment shader is one long expression, evaluated once per pixel, with the pixel's position as the variable.
## why
Every slider you expose, every "fade out after 2 seconds" and every dissolve edge is an expression with a threshold. If you can solve for the variable, you can set the number you need instead of scrubbing a slider until it looks right.

- "When is this particle invisible?" is an equation in `age`.
- "Which pixels survive the alpha clip?" is an inequality.
## intuition
Picture a glow that starts at brightness 3.5 and loses 1 unit every second. Draw it and you get a straight slope going down. The question "when does it hit 1?" is the question "where does the slope cross the horizontal line at height 1?"

Solving an equation is undoing steps. To get `age` alone, peel off whatever was done to it, last step first: subtract the start value, then divide by the rate. Do the same to both sides and the balance holds.
## math
Start with $y = m\,t + b$, where $m$ is the rate and $b$ the starting value. We want the time when $y = T$.

$$m\,t + b = T \;\Rightarrow\; m\,t = T - b \;\Rightarrow\; t = \frac{T-b}{m}$$

Check with numbers: $b = 3.5$, $m = -1$, $T = 1$ gives $t = (1 - 3.5)/(-1) = 2.5$ seconds.

**Inequalities** behave the same way with one trap: multiplying or dividing by a negative number flips the sign. From $-t + 3.5 > 1$ we get $-t > -2.5$, and so $t < 2.5$.

**Order of operations** in shader code: brackets, then `*` and `/`, then `+` and `-`. So `uv * 2 - 1` scales first and shifts second, while `(uv - 1) * 2` is a different function.
## formula
$$t = \frac{T - b}{m}$$
- $t$ = the moment the value reaches the threshold
- $T$ = threshold you want to hit
- $b$ = value at time zero
- $m$ = change per second; negative when fading out, and it must not be zero
$$\mathrm{step}(e, x) = \begin{cases}1 & x \ge e\\ 0 & x < e\end{cases}$$
- $e$ = edge: the threshold
- $x$ = value being tested. This is an inequality that returns a number, so it can be multiplied into a mask
## try
- Set the rate to 0. There is either no solution or every moment is a solution; that is what dividing by zero is warning you about.
- Make the rate positive. The shaded region jumps to the other side of the crossing: the inequality flipped.
- Find a rate that makes a glow starting at 3 reach 0.5 in exactly 2 seconds. Work it out first, then check.
## application: Driving a dissolve from particle lifetime
A dissolve keeps a pixel when `noise > threshold`. If the noise texture runs from 0 to 1, a threshold of 0 keeps everything and a threshold of 1 removes everything. So you map normalized age straight onto the threshold and the effect starts full and ends empty.

Two practical details come from the algebra. Real noise textures rarely reach 0 or 1, so a texture that spans 0.2 to 0.8 wastes 20% of the lifetime at each end: solve `0.2 + 0.6 * age` to line it up. And a glowing edge is a second inequality: light the pixels where `noise - threshold` lies between 0 and the edge width.
## unity
Solve for the rate in C#, so designers type a duration instead of a speed.
```csharp
using UnityEngine;

public class GlowFade : MonoBehaviour
{
    [SerializeField] float startBrightness = 3.5f;
    [SerializeField] float cutoff = 0.05f;
    [SerializeField, Min(0.01f)] float duration = 2f;
    static readonly int Brightness = Shader.PropertyToID("_Brightness");
    MaterialPropertyBlock block;
    Renderer rend;
    float age;

    void Awake() { rend = GetComponent<Renderer>(); block = new MaterialPropertyBlock(); }

    void Update()
    {
        age += Time.deltaTime;
        float rate = (cutoff - startBrightness) / duration;   // m = (T - b) / t
        block.SetFloat(Brightness, Mathf.Max(0f, startBrightness + rate * age));
        rend.SetPropertyBlock(block);
    }
}
```
## graph
Custom Data or Vertex Color alpha usually carries the particle's normalized age into the graph.
> Noise > Subtract(threshold) > Step(0) > out: alpha
> Vertex Color A > Multiply(0.6) > Add(0.2) > out: threshold matched to the noise range
## hlsl
The dissolve test and its edge, as two inequalities.
```hlsl run
float4 frag(float2 uv)
{
    float n = 0.5 + 0.25 * sin(uv.x * 18.0) + 0.25 * sin(uv.y * 14.0 + uv.x * 9.0);  // stand-in noise, 0..1
    float threshold = 0.5 + 0.5 * sin(_Time.y);
    float d = n - threshold;                                  // positive means "survives"
    float alive = step(0.0, d);
    float edge  = alive * step(d, 0.06);                      // inside AND close to the limit
    return float4(alive * float3(0.2, 0.16, 0.36) + edge * float3(0.4, 1.0, 1.2), 1.0);
}
```
## mistakes
- `uv * 2 - 1` and `(uv - 1) * 2` treated as the same :: The first maps 0..1 to -1..1. The second maps it to -2..0. Read the operations in the order they run.
- Forgetting to flip an inequality when dividing by a negative :: Test one easy value, such as t = 0, on both sides before trusting it.
- Dividing by a slider that can reach 0 :: Guard it: `max(duration, 0.001)`. A zero gives infinity or NaN, and NaN spreads through bloom into black squares.
## exercise num | Fade-out time
A muzzle flash has brightness `6 - 40 * age`. After how many seconds is it fully dark (brightness 0)?
answer: 6/40
unit: s
trap: 40/6 :: You divided the rate by the start value. Undo the steps in order: 40 × age must equal 6.
because: Setting $6 - 40t = 0$ gives $40t = 6$, so $t = 0.15$ s. That is about 9 frames at 60 fps, a good length for a flash.
hint: "Fully dark" means the expression equals 0.
hint: Move the 40 × age to the other side: 40 × age = 6.
## exercise mcq | Which pixels survive?
A shader runs `clip(0.4 - noise)`. `clip` discards the pixel when its argument is negative. Which pixels stay visible?
- [x] Those where noise is at most 0.4 :: `0.4 - noise >= 0` rearranges to `noise <= 0.4`. The dark parts of the noise survive, the opposite of the usual dissolve.
- [ ] Those where noise is at least 0.4 :: Try noise = 0.9: 0.4 - 0.9 = -0.5, which is negative, so that pixel is discarded.
- [ ] Exactly 40% of the pixels :: Only if noise values are evenly spread from 0 to 1. Most noise bunches around its middle, so the threshold is not a percentage.
hint: Try two pixels by hand: noise = 0.1 and noise = 0.9.
## exercise bug | The fade that never starts
This particle should fade from 1 to 0 over `_Duration` seconds. It flashes off immediately instead when the duration is longer than 1 second, and pops when it is shorter.
```hlsl
float age = _Time.y - _SpawnTime;
float fade = 1.0 - age * _Duration;
fade = saturate(fade);
col.a *= fade;
```
bug: 2
because: The fade should reach 0 when age equals the duration, so age must be **divided** by it: $1 - d/d = 0$. Multiplying makes long durations fade faster.
fix: float fade = 1.0 - age / _Duration;
hint: At what age should `fade` be 0? Put that age into line 2.
## check
? A value follows $y = 2t + 1$. When does it reach 7?
- [x] $t = 3$ :: $2t = 6$, so $t = 3$.
- [ ] $t = 4$ :: $2 \cdot 4 + 1 = 9$. Subtract the 1 before dividing.
- [ ] $t = 3.5$ :: That is 7 / 2: the starting value was not subtracted first.
? Which code maps 0..1 to -1..1?
- [x] `x * 2.0 - 1.0` :: 0 becomes -1 and 1 becomes 1.
- [ ] `(x - 1.0) * 2.0` :: 0 becomes -2 and 1 becomes 0.
- [ ] `x - 0.5` :: That centres the range but only spans -0.5 to 0.5.
? What does `step(0.3, x) * step(x, 0.6)` describe?
- [x] 1 only where x is between 0.3 and 0.6 :: Multiplying two masks means AND.
- [ ] 1 wherever x is above 0.3 :: The second step turns it off again above 0.6.
- [ ] Always 0 :: Try x = 0.5: both steps return 1.
