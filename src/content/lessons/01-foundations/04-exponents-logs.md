# exponents-logs | Exponents, logarithms and falloff
path: 1
minutes: 15
topics: Scientific notation; Exponents and logarithms
prereqs: functions-graphs
demo: falloff
## what
An **exponent** counts repeated multiplication: $2^5 = 2\cdot2\cdot2\cdot2\cdot2 = 32$. A **logarithm** asks the reverse: "2 to the what is 32?" So $\log_2 32 = 5$.

**Scientific notation** writes a number as a digit part and a power of ten: $0.00001 = 1 \times 10^{-5}$, typed `1e-5` in code.
## why
Light, glow, fog and damping fade by proportion, not by fixed steps. Those are exponentials. Artists also use `pow` as a contrast dial on every mask, and MIP levels and camera exposure are both counted in powers of two.
## intuition
Linear fading removes the same **amount** every step: 1, 0.8, 0.6, 0.4... and hits zero with a visible edge. Exponential fading removes the same **fraction**: 1, 0.5, 0.25, 0.125... It drops fast, then lingers, never quite reaching zero. That long tail is what makes a glow look like light instead of a gradient.

`pow(x, n)` on a 0..1 mask is different: both ends stay fixed at 0 and 1 and only the middle moves. A higher n pulls the middle down, so the bright part shrinks to a tight core.
## math
Rules worth knowing by heart: $b^m b^n = b^{m+n}$, $(b^m)^n = b^{mn}$, $b^0 = 1$, $b^{-n} = 1/b^n$, $b^{1/2} = \sqrt b$.

**Exponential decay**: $f(d) = e^{-kd}$. Its half-distance is where it drops to one half:

$$e^{-kd} = \tfrac12 \;\Rightarrow\; -kd = \ln\tfrac12 \;\Rightarrow\; d = \frac{\ln 2}{k} \approx \frac{0.693}{k}$$

That turns the mystery value $k$ into an artist-friendly one: ask for a half-distance $h$ and set $k = 0.693/h$.

**Logs and doublings**: $\log_2$ counts how many times you can halve something. A 1024-pixel texture has $\log_2 1024 = 10$ halvings, so 11 MIP levels including the original.

**Scientific notation in shaders**: `1e-5` is the usual guard against dividing by zero. HDR colours go the other way: an exposure of +3 stops multiplies brightness by $2^3 = 8$.
## formula
$$f(d) = e^{-k\,d}, \qquad k = \frac{\ln 2}{h}$$
- $d$ = distance or time, zero or more
- $k$ = decay rate; larger fades faster
- $h$ = the distance at which half the brightness is left
- $e$ = 2.718…, the base that `exp` uses
$$m' = m^{\,n}$$
- $m$ = mask from 0 to 1
- $n$ = contrast: above 1 tightens, below 1 swells, 1 does nothing
$$\log_2 x = \frac{\ln x}{\ln 2}$$
- $x$ = positive number; logs of zero or negatives do not exist
## try
- Match power and exponential so both are half bright at the same distance. Compare the tails: one ends at distance 1, the other does not.
- Set n below 1. The mask swells and its rim gets hard, useful for a hot core with a defined edge.
- Raise k on the inverse square. Its tail stays much longer than the exponential's.
## application: A two-layer glow
A single falloff looks either fuzzy or weak. Layer two: a tight one for the core, `exp(-d * 18)`, and a wide one for the halo, `0.3 * exp(-d * 4)`. Because exponentials never reach zero, subtract the value at the quad's edge, or you will see the square border of the sprite once bloom picks it up.

Colour the halo, keep the core near white, and drive overall intensity in stops (`exp2(stops)`) so each +1 on the slider looks like an equal step in brightness.
## unity
HDR intensity in Unity's colour picker is already in stops: intensity 3 means colour × 2³.
```csharp
// Perceptually even intensity control, and fog-style decay from a half-distance
static Color WithStops(Color c, float stops) => c * Mathf.Pow(2f, stops);
static float DecayRate(float halfDistance) => 0.6931472f / Mathf.Max(halfDistance, 1e-4f);

void Apply(Material m, Color tint, float stops, float halfDistance)
{
    m.SetColor("_EmissionColor", WithStops(tint, stops));
    m.SetFloat("_Decay", DecayRate(halfDistance));
}
```
## graph
Set the Exponential node to Base E for falloff, or Base 2 for stops.
> Distance > Multiply(-18) > Exponential(Base E) > out: core
> Distance > Multiply(-4) > Exponential(Base E) > Multiply(.3) > Add(core) > out: glow
> Mask > Saturate > Power(n) > out: contrast
## hlsl
Core plus halo, with the value at the border removed.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float d = length(p) * 2.0;                             // 1 at the top edge
    float glow = exp(-d * 18.0) * 1.5 + 0.45 * (exp(-d * 4.0) - exp(-4.0));
    glow = max(glow, 0.0) * exp2(0.6 * sin(_Time.y * 3.0)); // flicker in stops
    return float4(glow * lerp(float3(0.35, 0.35, 1.0), float3(1.0, 1.0, 1.0), saturate(glow)), 1.0);
}
```
## mistakes
- Using `pow` on a value that can go below 0 or above 1 :: Wrap it in `saturate` first. Negative bases give NaN, and values above 1 explode instead of adding contrast.
- Expecting an exponential glow to reach zero at the sprite edge :: Subtract its edge value or multiply by a `smoothstep` window.
- Reading `1e-5` as minus something :: It is a tiny positive number, 0.00001.
## exercise num | Choose the decay rate
You want a heat haze to lose half its strength every 3 metres, using `exp(-k * d)`. What is k, to three decimals?
answer: log(2)/3
tol: 0.002
trap: 0.5/3 :: Half the strength is not 0.5 divided by the distance. Solve exp(-3k) = 0.5 using a logarithm.
because: $e^{-3k} = 0.5$ gives $3k = \ln 2$, so $k \approx 0.231$.
hint: Write it as an equation: exp(-k × 3) = 0.5.
hint: Take the natural log of both sides. ln(0.5) is -ln(2), which is -0.693.
## exercise pick | Tighten the core
The artist wants the bright centre smaller while the edge stays at 0 and the peak at 1. Which curve is the right new mask response?
view: 0 1 0 1
- [x] pow(x,3) :: The ends stay put and the middle drops, so only values near 1 remain bright.
- [ ] pow(x,0.4) :: This swells the mask: mid values get brighter, and the core looks bigger.
- [ ] x*0.5 :: This dims everything, including the peak.
- [ ] saturate(x*2) :: This clips the top half to full brightness, making the core larger and flat.
hint: Which curve leaves 0 and 1 untouched but lowers 0.5?
## exercise num | Count the MIPs
How many times can you halve a 2048-pixel texture before it is 1 pixel wide?
answer: log2(2048)
trap: 12 :: There are 12 MIP levels including the full-size one, but only 11 halvings.
trap: 1024 :: That is the result of one halving. The question is how many halvings there are.
because: $2^{11} = 2048$, so $\log_2 2048 = 11$. The MIP chain has 12 levels counting level 0.
hint: 2 to which power is 2048?
## check
? Exposure goes up by 2 stops. Brightness is multiplied by...
- [x] 4 :: $2^2 = 4$.
- [ ] 2 :: That is one stop.
- [ ] 20 :: Stops are powers of two, not tens.
? Why does an exponential falloff look more like light than a linear one?
- [x] It loses a constant fraction per unit, so it has a soft tail and no visible end :: The eye notices the kink where a linear ramp hits zero.
- [ ] It is brighter everywhere :: It is darker than linear in the middle range.
- [ ] It reaches zero sooner :: It never reaches zero.
