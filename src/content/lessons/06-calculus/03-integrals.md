# integrals | Integrals: adding up change
path: 6
minutes: 14
topics: Integrals; Numerical integration
prereqs: derivatives
demo: integral
## what
An **integral** adds up infinitely many tiny pieces. The integral of speed over time is distance travelled. On a graph it is the **area under the curve**.

It is the reverse of the derivative: one takes you from position to speed, the other from speed back to position.
## why
Every simulation integrates: velocity into position, acceleration into velocity. Fog, light shafts and volumetric clouds add up density along a ray. And one of the most common shader bugs, a scrolling texture that **jumps** when you change its speed, is a missing integral.
## intuition
You drive for an hour at changing speeds and want to know how far you went. Look at the speedometer once a minute, multiply that speed by one minute, and add it to a running total. Look more often and the total gets better.

That running total is an integral. Multiplying your **current** speed by the **total** time is different, and wrong: it pretends that you drove at this speed all along. Touch the accelerator and your whole past changes.
## math
$$\int_0^T v(t)\,dt \approx \sum_{i=0}^{n-1} v(t_i)\,\Delta t, \qquad \Delta t = \frac Tn$$

Where you sample within each slice matters:

- **Left rule** uses the start of the slice. Its error halves when you double n.
- **Midpoint** uses the centre. Its error falls to a quarter when you double n, at the same cost.
- **Trapezoid** averages both ends, with similar accuracy.

**Exact integrals** to know: $\int x^n dx = \frac{x^{n+1}}{n+1}$ and $\int e^{-kx}dx = -\frac1k e^{-kx}$.

The second gives fog: light that loses a share $k$ per metre keeps $e^{-kd}$ after $d$ metres (Beer-Lambert law).

**The scroll bug**: `offset = speed * time` is right only for constant speed. For a speed that changes, $\text{offset} = \int \text{speed}\,dt$, so accumulate it each frame.
## formula
$$\text{phase} \mathrel{+}= s(t)\,\Delta t$$
- $\text{phase}$ = accumulated scroll, kept between frames
- $s(t)$ = speed right now
- $\Delta t$ = frame time
$$T = e^{-\int \sigma\,ds}\;\approx\; e^{-\sum_i \sigma_i\,\Delta s}$$
- $T$ = transmittance: share of light that gets through
- $\sigma_i$ = fog density at sample i
- $\Delta s$ = step length along the ray
## try
- Set 4 steps and switch from Left to Midpoint. Same number of samples, much smaller error.
- Compare "speed × time" in the readout with the exact distance. That gap is the jump you see on screen.
- Set the speed ramp to 0. Every method is now exact, which is why the bug hides until someone animates the speed.
## application: Charging a beam without the jump
An energy beam scrolls at speed 1 and should ramp to 6 while the player charges. With `uv.x - _Time.y * _Speed` the texture races through hundreds of repeats during the ramp, forwards or backwards, because the whole elapsed time is rescaled.

Accumulate a phase in C# and send that. Wrap it at the texture's tiling period to protect precision. It costs one line per material, and every scroll, rotation and pulse with a variable speed needs it.
## unity
One small component fixes the bug for good.
```csharp
using UnityEngine;

public class ScrollPhase : MonoBehaviour
{
    public float speed = 1f;                                  // animate this freely
    [SerializeField] Renderer target;
    static readonly int Phase = Shader.PropertyToID("_Phase");
    MaterialPropertyBlock block;
    float phase;

    void Awake() => block = new MaterialPropertyBlock();

    void Update()
    {
        phase = Mathf.Repeat(phase + speed * Time.deltaTime, 1f);   // integral, wrapped
        target.GetPropertyBlock(block);
        block.SetFloat(Phase, phase);
        target.SetPropertyBlock(block);
    }
}
```
## graph
A graph has no memory, so the integral must arrive as a property.
> Phase (property) > Combine(x) > Add(UV) > Sample Texture > out: smooth scroll
> Density > Multiply(thickness) > Negate > Exponential(Base E) > out: light that gets through
## hlsl
Light passing through a puff of fog: a midpoint sum along each view ray.
```hlsl run
float density(float3 p)
{
    float n = sin(p.x * 7.0 + _Time.y) * sin(p.y * 8.0 - _Time.y * 0.7) * sin(p.z * 7.0);
    return max(0.0, 1.0 - dot(p, p) * 1.1 + n * 0.45) * 2.4;
}
float4 frag(float2 uv)
{
    float3 ro = float3((uv - 0.5) * float2(_Aspect, 1.0) * 2.6, -1.2);
    const int N = 24;
    float ds = 2.4 / float(N), through = 1.0;
    float3 light = float3(0.0, 0.0, 0.0);
    for (int i = 0; i < N; i++)
    {
        float3 p = ro + float3(0.0, 0.0, (float(i) + 0.5) * ds);     // midpoint of the slice
        float s = density(p);
        float T = exp(-s * ds);                                      // share passing this slice
        light += through * (1.0 - T) * lerp(float3(0.25, 0.15, 0.6), float3(0.6, 0.9, 1.0), saturate(p.y + 0.5));
        through *= T;
    }
    return float4(light + through * float3(0.05, 0.05, 0.08), 1.0);
}
```
## mistakes
- `_Time.y * _Speed` with an animated speed :: The offset jumps. Accumulate the phase instead.
- Forgetting to multiply by the step length :: Fog gets thicker when you raise the sample count. Each slice must contribute density × length.
- Starting every ray at the same offset :: Low sample counts give visible bands. Jitter the start by a per-pixel hash and the bands turn into fine noise.
## exercise num | Two speeds
A texture scrolls at 2 units/s for 3 s, then at 5 units/s for 1 s. What offset has it reached?
answer: 2*3+5*1
trap: 20 :: That is current speed × total time: the scroll bug itself.
because: Add each piece: $6 + 5 = 11$. With `speed * time` it would leap from 6 to 15 at the moment of the change.
hint: Work out each stretch separately and add them.
## exercise bug | The jumping belt
A conveyor belt shader is fine until a script changes `speed`. Then the texture jumps.
```csharp
void Update()
{
    speed = Mathf.MoveTowards(speed, targetSpeed, accel * Time.deltaTime);
    offset = Time.time * speed;
    material.SetFloat("_Offset", offset);
}
```
bug: 4
because: This multiplies the whole elapsed time by the current speed. The offset must grow by speed × frame time.
fix: offset += speed * Time.deltaTime;
hint: After 100 s, what happens to `offset` when speed goes from 1.0 to 1.1?
## exercise mcq | Better sampling
Your volumetric shader takes 16 samples per ray at the start of each slice, and looks banded and slightly wrong. What improves accuracy at no cost?
- [x] Sample at the centre of each slice :: The midpoint rule's error shrinks with the square of the step.
- [ ] Sample at the end of each slice :: That has the same error as the start, in the other direction.
- [ ] Skip every other sample and double its weight :: That is fewer samples and more error.
hint: Within one slice, which point represents the whole slice best?
## check
? What does the area under an acceleration curve give you?
- [x] The change in velocity :: Integrate once for velocity, again for position.
- [ ] The distance travelled :: That needs a second integration.
- [ ] The force :: Force is mass × acceleration, with no area involved.
? Light passes through fog of density 0.5 per metre for 2 m. How much gets through?
- [x] $e^{-1} \approx 37\%$ :: The sum of density × length is 1.
- [ ] 0% :: Exponential loss never reaches zero.
- [ ] 50% :: That would be density × length of 0.69.
