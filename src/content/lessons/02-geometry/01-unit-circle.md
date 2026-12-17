# unit-circle | Angles, radians, sine and cosine
path: 2
minutes: 15
topics: Angles and radians; Degrees vs radians; Sine, cosine and tangent; Unit circle
prereqs: functions-graphs; coordinates
demo: unit-circle
## what
An **angle** measures how far something has turned. **Degrees** cut a full turn into 360. **Radians** measure the distance travelled around a circle of radius 1: a full turn is $2\pi \approx 6.283$.

On that unit circle, the point at angle $\theta$ is $(\cos\theta, \sin\theta)$. **Tangent** is $\sin\theta/\cos\theta$, the slope of the line from the centre.
## why
Sine and cosine turn one steadily growing number, time, into smooth back-and-forth motion. Orbiting particles, pulsing glows, flags, waves and rotations are all built on them. Shader functions only accept radians, so mixing the two units is a daily source of bugs.
## intuition
Walk around a circular track of radius 1. After walking a distance equal to the radius you have turned exactly one radian. That is all a radian is: distance walked divided by radius.

Now watch your shadow. With the sun overhead, your shadow on the floor slides left and right: that is **cosine**. With the sun at the side, your shadow on the wall goes up and down: that is **sine**. They are the same motion a quarter turn apart.
## math
Conversion uses the ratio of one full turn: $\text{radians} = \text{degrees} \times \frac{\pi}{180}$.

Useful values: $90° = \pi/2 \approx 1.571$, $180° = \pi \approx 3.142$, $45° = \pi/4 \approx 0.785$.

Because the point lies on a circle of radius 1, Pythagoras gives $\sin^2\theta + \cos^2\theta = 1$. Knowing one, you can rebuild the other up to its sign.

In a right triangle with angle $\theta$: sine is opposite over hypotenuse, cosine is adjacent over hypotenuse, tangent is opposite over adjacent. Tangent blows up at $90°$, where the adjacent side becomes zero.
## formula
$$\mathbf p = \mathbf c + r\,(\cos\theta,\; \sin\theta), \qquad \theta = \omega t + \varphi$$
- $\mathbf p$ = position on the circle
- $\mathbf c$ = centre
- $r$ = radius
- $\omega$ = angular speed in radians per second; $2\pi$ is one turn per second
- $\varphi$ = phase: where each particle starts
$$\text{rad} = \text{deg}\cdot\frac{\pi}{180}$$
- $\pi$ = half a turn in radians, 3.14159…
## try
- Find the two angles where sine is 0.5. Any height except the top and bottom is visited twice per turn.
- Drag towards 90° and watch tangent race to infinity, then return from minus infinity.
- Read cosine at some angle, then sine at that angle plus 90°. They match.
## application: Orbiting charge-up particles
For a spell charge, spawn N particles with phase $\varphi_i = 2\pi i / N$ so they spread evenly. Shrink the radius over time and raise $\omega$: they spiral in and speed up, which reads as energy gathering.

Offset the height by `sin` at twice the orbit frequency and the ring tilts into a saddle. Give each particle a slightly different $\omega$ and the ring breaks into a swarm. Every one of those looks is one term in the same formula.
## unity
`Mathf.Sin` takes radians, while `Transform.Rotate` and the Inspector use degrees.
```csharp
using UnityEngine;

public class OrbitRing : MonoBehaviour
{
    [SerializeField] Transform[] items;
    [SerializeField] float radius = 1.5f, turnsPerSecond = 0.5f;

    void Update()
    {
        float omega = turnsPerSecond * 2f * Mathf.PI;          // turns -> radians
        for (int i = 0; i < items.Length; i++)
        {
            float phase = 2f * Mathf.PI * i / items.Length;
            float a = Time.time * omega + phase;
            items[i].localPosition = new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * radius;
        }
    }
}
```
## graph
Sine and Cosine nodes expect radians. Use Degrees To Radians when a property is in degrees.
> Time > Multiply(2π × turns per second) > Sine > Multiply(radius) > out: y
> Time > Multiply(2π × turns per second) > Cosine > Multiply(radius) > out: x
## hlsl
A dot that orbits, with its fading trail, drawn from the angle alone.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float3 col = float3(0.05, 0.05, 0.08);
    for (int i = 0; i < 24; i++)
    {
        float a = _Time.y * 3.0 - float(i) * 0.09;        // earlier angles make the trail
        float2 c = 0.3 * float2(cos(a), sin(a));
        float k = 1.0 - float(i) / 24.0;
        col += k * k * float3(0.25, 0.7, 1.0) * 0.0009 / (dot(p - c, p - c) + 0.0006);
    }
    return float4(col, 1.0);
}
```
## mistakes
- Passing degrees to `sin` :: `sin(90)` is 0.894, not 1. Use `sin(radians(90.0))`.
- Letting the angle grow forever :: After hours, a large angle loses precision and motion stutters. Wrap it with `fmod(angle, TAU)` or `Mathf.Repeat`.
- Forgetting that sine goes negative :: For a glow, remap with `* 0.5 + 0.5`, or half of every cycle is clipped to black.
## exercise num | Turn speed
A portal ring should complete one full turn every 4 seconds. What angular speed do you use, in radians per second?
answer: 2*pi/4
unit: rad/s
trap: 90 :: That is the answer in degrees per second. Shader trig functions need radians.
trap: 0.25 :: That is turns per second. Multiply by the radians in one turn.
because: One turn is $2\pi$, so $\omega = 2\pi/4 \approx 1.571$ rad/s.
hint: How many radians is a full turn?
hint: Speed is angle divided by time.
## exercise place | Put the particle on the ring
The ring has radius 2 and is centred at the origin. Drag the point to where a particle sits at **120°**.
draw: circle 0 0 2 0 a
draw: vec 0 0 2 0 b 0°
start: 2 0
target: 2*cos(radians(120)) 2*sin(radians(120))
tol: 0.25
view: -4 4 -3 3
because: $2\,(\cos 120°, \sin 120°) = (-1, 1.73)$. Past 90° the cosine is negative, so the particle is left of centre.
hint: 90° is straight up. 120° is a little further, counter-clockwise.
hint: x = 2 × cos(120°) = 2 × (-0.5).
## exercise bug | The orbit that jitters
Designers enter a speed in degrees per second. The object jumps around instead of orbiting.
```csharp
float angle = Time.time * degreesPerSecond;
float x = Mathf.Cos(angle) * radius;
float z = Mathf.Sin(angle) * radius;
transform.localPosition = new Vector3(x, 0f, z);
```
bug: 1
because: `Mathf.Cos` reads its input as radians. At 90 degrees per second the code turns 90 **radians** per second, about 14 full turns, so successive frames land almost anywhere.
fix: float angle = Time.time * degreesPerSecond * Mathf.Deg2Rad;
hint: Which unit do `Mathf.Cos` and `Mathf.Sin` expect?
## check
? How many radians is 180°?
- [x] $\pi$ :: Half of a full $2\pi$ turn.
- [ ] $2\pi$ :: That is a full turn, 360°.
- [ ] 1 :: One radian is about 57.3°.
? You have cos θ = 0.6 and the angle is between 0° and 90°. What is sin θ?
- [x] 0.8 :: $\sqrt{1 - 0.36} = 0.8$.
- [ ] 0.4 :: The squares add to 1, not the values themselves.
- [ ] 0.6 :: They are equal only at 45°, where both are 0.707.
