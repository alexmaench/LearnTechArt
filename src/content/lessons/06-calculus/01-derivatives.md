# derivatives | Limits, slopes and derivatives
path: 6
minutes: 15
topics: Limits; Derivatives; Rates of change; Slopes
prereqs: functions-graphs
demo: derivative
## what
A **derivative** is how fast something is changing right now. On a graph it is the **slope** of the curve at one point. For a position over time it is velocity; for a velocity it is acceleration.

A **limit** is the value something approaches as you get closer and closer to a point, even if you can never stand exactly on it.
## why
Normals come from slopes of a height. Anti-aliasing comes from how quickly a value changes between pixels. Good animation timing is about velocity, not position. And GPUs compute derivatives for you, for free, in `ddx` and `ddy`.
## intuition
Your phone can work out your speed from GPS: distance between two positions divided by the time between them. Use positions an hour apart and you get an average. Use positions one second apart and you get a good idea of "now".

Keep shrinking the gap. The answer settles on a single number. That number is the derivative, and "settles on" is the limit. You cannot use a gap of zero, since $0/0$ says nothing, but you can see where it is heading.
## math
$$f'(x) = \lim_{h\to0}\frac{f(x+h)-f(x)}{h}$$

Try $f(x) = x^2$: $\frac{(x+h)^2 - x^2}{h} = \frac{2xh + h^2}{h} = 2x + h$. As $h$ shrinks, only $2x$ remains.

Rules that cover most shader work:

- Power: $(x^n)' = n\,x^{n-1}$
- $(\sin x)' = \cos x$, $(\cos x)' = -\sin x$, $(e^{kx})' = k\,e^{kx}$
- Chain: $\big(f(g(x))\big)' = f'(g(x))\cdot g'(x)$. So $(\sin 3x)' = 3\cos 3x$.

**Numerically** you pick a small $h$. The **central difference** samples on both sides and is far more accurate for the same step:

$$f'(x) \approx \frac{f(x+h)-f(x-h)}{2h}$$

Too small an $h$ also fails: two nearly equal floats subtract to noise. Around 0.001 to 0.01 of the feature size works well.
## formula
$$f'(x) \approx \frac{f(x+h)-f(x-h)}{2h}$$
- $f'(x)$ = slope of f at x
- $h$ = small step
- $2h$ = distance between the two samples; forgetting the 2 doubles the slope
$$\mathrm{ddx}(v) \approx v(\text{pixel}+1) - v(\text{pixel})$$
- $v$ = any value in a fragment shader
- $\text{pixel}$ = position on screen; the pair belongs to the same 2×2 block
## try
- Use x²/2 and shrink h. The estimate marches towards the exact slope.
- Switch from Forward to Central at the same h and compare the error.
- Choose |x| at x = 0. Left and right disagree, so there is no slope: on a mesh this is a hard edge.
## application: Reading animation by its speed
Two camera shakes have the same amplitude. One feels violent, one feels drunk. The difference is the derivative: $A\sin(\omega t)$ has a top speed of $A\omega$. Double the frequency and the perceived violence doubles too, even though the camera moves no further.

Use it to keep things comfortable. Halve the amplitude when you double the frequency and the top speed stays the same. The same thinking tells you how far a motion trail should stretch: in proportion to speed, so to the derivative of position.
## unity
Estimate velocity and acceleration from positions, then drive a shader with them.
```csharp
Vector3 lastPos, lastVel;

void FixedUpdate()
{
    float dt = Time.fixedDeltaTime;
    Vector3 vel = (transform.position - lastPos) / dt;        // first derivative
    Vector3 acc = (vel - lastVel) / dt;                       // second derivative
    lastPos = transform.position;
    lastVel = vel;
    trail.material.SetFloat("_Stretch", vel.magnitude * 0.05f);
    if (acc.magnitude > 80f) sparks.Emit(6);                  // sudden change: an impact
}
```
## graph
DDX, DDY and DDXY work only in the fragment stage.
> Position(World) > DDX > out: edge along screen x
> Position(World) > DDY > Cross Product(DDX Position) > Normalize > out: faceted normal
## hlsl
A curve and its derivative. `fwidth` keeps the line thickness constant.
```hlsl run
float f(float x) { return 0.22 * sin(x * 6.0 + _Time.y) + 0.08 * sin(x * 15.0); }
float slope(float x) { const float h = 0.002; return (f(x + h) - f(x - h)) / (2.0 * h); }

float line_(float y) { return 1.0 - smoothstep(1.0, 2.2, abs(y) / fwidth(y)); }

float4 frag(float2 uv)
{
    float x = uv.x * 2.0, y = uv.y - 0.5;
    float curve = line_(y - f(x));
    float deriv = line_(y - slope(x) * 0.12);              // scaled down to fit
    float steep = saturate(abs(slope(x)) * 0.4);           // colour by steepness
    float3 col = 0.05 + curve * lerp(float3(0.2, 0.85, 0.9), float3(1.0, 0.45, 0.4), steep);
    return float4(col + deriv * float3(0.35, 0.25, 0.6), 1.0);
}
```
## mistakes
- Dividing by h instead of 2h in a central difference :: The normals come out too strong. Check with f(x) = x: the slope must be exactly 1.
- Making h as small as possible :: Precision noise takes over and you see speckled normals.
- Using `ddx` inside a branch or loop with a changing count :: Neighbouring pixels may take different paths and the result is undefined. Compute it first, outside.
## exercise num | Peak speed
A camera shake is `0.2 * sin(30 * t)` metres. What is its highest speed?
answer: 0.2*30
unit: m/s
trap: 0.2 :: That is the amplitude. The speed is the derivative.
because: The derivative is $0.2\cdot30\cos(30t)$ and cosine peaks at 1, so 6 m/s.
hint: Use the chain rule on sin(30t).
hint: What is the largest value cosine can have?
## exercise pick | Derivative of smoothstep
Which curve shows the **slope** of smoothstep between 0 and 1?
view: -0.2 1.2 -0.5 2
- [x] step(0,x)*step(x,1)*6*x*(1-x) :: Zero at both ends and steepest in the middle, where it reaches 1.5.
- [ ] step(0,x)*step(x,1) :: That is the slope of a linear ramp: it jumps at both ends.
- [ ] smoothstep(0,1,x) :: That is smoothstep itself.
- [ ] step(0,x)*step(x,1)*2*x :: That is the slope of x², which ends abruptly.
hint: Where is smoothstep flat? The slope must be 0 there.
## exercise bug | Normals too strong
The lighting looks as if the height were doubled.
```hlsl
const float h = 0.005;
float l = height(p - float2(h, 0)), r = height(p + float2(h, 0));
float b = height(p - float2(0, h)), t = height(p + float2(0, h));
float2 slope = float2(r - l, t - b) / h;
float3 n = normalize(float3(-slope, 1.0));
```
bug: 4
because: Left and right samples are 2h apart, so the difference must be divided by 2h.
fix: float2 slope = float2(r - l, t - b) / (2.0 * h);
hint: How far apart are the two samples r and l?
## check
? On a height map, where is the derivative zero?
- [x] On peaks, valley floors and flat areas :: No height is gained by a small step.
- [ ] On the steepest slope :: There it is largest.
- [ ] Everywhere the height is zero :: Height and slope are independent.
? What does `fwidth(uv.x * 10)` tell you?
- [x] Roughly how much that value changes across one pixel :: It is the sum of the absolute ddx and ddy.
- [ ] The width of the texture :: It knows nothing about textures.
- [ ] The number of stripes :: That is 10 per UV unit.
