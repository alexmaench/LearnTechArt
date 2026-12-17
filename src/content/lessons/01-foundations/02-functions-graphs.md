# functions-graphs | Functions and reading graphs
path: 1
minutes: 13
topics: Functions; Graphs and plotting
prereqs: expressions
demo: transforms
## what
A **function** takes an input and returns exactly one output: $f(x)$. Its **graph** shows every input along the horizontal axis and the matching output as height.

`sin`, `frac`, `smoothstep` and `abs` are functions. So is a curve in the Particle System's Size over Lifetime module.
## why
Shader work is choosing a function and then bending it into shape. If you can look at a mask on screen and picture its graph, you know what to change: "it is too wide" means scale the input, "it is too dim" means scale the output.
## intuition
Think of a function as a machine with two dials before the input and two after the output.

- **Outside** the function, changes act on the result and do what you expect: `* 2` doubles height, `+ 1` lifts it.
- **Inside**, changes act on the input and feel backwards: `x * 2` squeezes the graph to half its width, `x - 1` moves it to the **right**.

Why backwards? With `f(x - 1)`, you need x = 1 to feed the machine a 0. Whatever used to happen at 0 now happens at 1.
## math
Every adjustment of this kind fits one template:

$$y = A\,f\big(B\,(x - C)\big) + D$$

For $f = \sin$, frequency is $B$ and the pattern repeats every $2\pi / B$. For time, replace $x$ with $t$ and $C$ becomes a delay.

**Composition** means feeding one function into another: `smoothstep(0, 1, frac(x))` first wraps x into 0..1, then eases it. Read it inside out. Order matters: `frac(smoothstep(0, 1, x))` is a single ramp, not a repeating one.

**Domain and range** are the allowed inputs and possible outputs. `pow(x, 0.5)` needs $x \ge 0$; `sin` always returns a value in $[-1, 1]$. Most black or exploding pixels are an input outside the domain.
## formula
$$y = A\,f\big(B\,(x - C)\big) + D$$
- $f$ = base shape, such as sin or frac
- $A$ = output scale: strength. Negative flips it upside down
- $B$ = input scale: frequency, or speed when the input is time
- $C$ = input shift: where, or when, it starts
- $D$ = output shift: the resting value
## try
- Pick `sin`, then find A and D that make it swing exactly between 0 and 1. (You will need this constantly.)
- Pick `frac` and raise B. Each unit of x now holds more repeats: that is texture tiling.
- Set A negative on `abs`. A valley becomes a peak: a cheap soft highlight.
## application: Shaping a scanline
A hologram scanline is one function with four decisions. Start with `frac(uv.y * 40 - time)`: B = 40 gives forty lines, the moving C makes them climb. Pass it through `smoothstep` to soften the edge, scale by A = 0.3 so it only tints, and add D = 0.7 so dark lines never go fully black.

When art direction says "fewer, stronger, slower lines", each word maps to one number: B, A, and the speed inside C.
## unity
`AnimationCurve` is a function you draw by hand. Evaluate it with a 0..1 input and apply the same four dials in code.
```csharp
[SerializeField] AnimationCurve shape = AnimationCurve.EaseInOut(0, 0, 1, 1);
[SerializeField] float strength = 1f, duration = 0.5f, delay = 0.1f, rest = 0f;

float Evaluate(float age)
{
    float x = Mathf.Clamp01((age - delay) / duration);  // C, then B = 1 / duration
    return strength * shape.Evaluate(x) + rest;         // A, then D
}
```
## graph
Put Multiply and Subtract **before** the function node to change width and position, and **after** it to change strength.
> UV.y > Multiply(40) > Subtract(Time) > Fraction > Smoothstep(0, .5) > Multiply(.3) > Add(.7) > out: scanlines
## hlsl
The hologram lines, with each dial labelled.
```hlsl run
float4 frag(float2 uv)
{
    const float A = 0.45, B = 24.0, D = 0.55;
    float x = B * uv.y - _Time.y * 2.0;          // B: how many. Moving offset: C
    float saw = frac(x);
    float lines_ = A * smoothstep(0.0, 0.6, saw) + D;
    float body = smoothstep(0.35, 0.15, abs(uv.x - 0.5));
    return float4(float3(0.2, 0.75, 1.0) * lines_ * body, 1.0);
}
```
## mistakes
- Adding to the input and expecting a move to the right :: `f(x + 1)` moves left. To delay an animation, subtract the delay from time.
- Scaling the output to change frequency :: `3 * sin(x)` is taller, `sin(3 * x)` is faster.
- Feeding a negative number to `pow` :: The result is undefined on the GPU. Wrap the base in `saturate` or `abs`.
## exercise match | Match the pulse
Adjust A, B and D until your curve sits on the target. This is the "make it swing between two values" problem.
f: A*sin(B*x)+D
params: A 0 2 0.1 1; B 0.5 6 0.5 1; D -1 2 0.1 0
target: A=0.5 B=3 D=0.5
view: 0 6.28 -1.5 2.5
because: A sine swings between $D - A$ and $D + A$. For 0 to 1 you need both to be one half, which is the `* 0.5 + 0.5` you see in almost every shader.
hint: Read the target's highest and lowest points. D is the middle.
hint: Count the full waves across the plot, which is 2π wide. That is B.
## exercise pick | Delay it
Which graph shows `smoothstep(0, 1, x - 1)`, an ease that should start one second late?
view: -0.5 3 -0.3 1.3
- [x] smoothstep(0,1,x-1) :: At x = 1 the input to smoothstep is 0, so that is where the rise begins.
- [ ] smoothstep(0,1,x+1) :: This one is `x + 1`: it finished rising before x = 0.
- [ ] smoothstep(0,1,x)-1 :: The -1 is outside here, so the curve dropped instead of moving sideways. It is mostly off the bottom of the plot.
- [ ] smoothstep(0,1,x*0.5) :: Multiplying the input by 0.5 stretches the ease to twice the length without delaying it.
hint: At which x is `x - 1` equal to 0?
## exercise num | Repeats on screen
A shader uses `frac(uv.x * B)`. You want each stripe to be 0.125 UV units wide. What is B?
answer: 1/0.125
trap: 0.125 :: That would stretch one stripe across eight full UV widths. B counts stripes per UV unit.
because: One repeat happens every time $B \cdot u$ grows by 1, so the width is $1/B$. A width of 0.125 needs $B = 8$.
hint: One full repeat happens when `uv.x * B` increases by 1.
## check
? In `A * sin(B * (t - C)) + D`, which one makes a pulse faster?
- [x] B :: It scales time before the sine sees it.
- [ ] A :: That changes how far it swings.
- [ ] C :: That delays it without changing its speed.
? What is the range of `0.5 * sin(x) + 0.5`?
- [x] 0 to 1 :: The half shrinks -1..1 to -0.5..0.5, then the shift lifts it.
- [ ] -0.5 to 0.5 :: That is before adding the 0.5.
- [ ] 0.5 to 1 :: The sine goes negative, so the result drops below 0.5.
