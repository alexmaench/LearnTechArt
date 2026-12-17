# splines | Bézier, Hermite and Catmull-Rom
path: 5
minutes: 16
topics: Hermite interpolation; Bézier curves; Catmull-Rom splines; Curves and splines; Parametric functions
prereqs: lerp-remap; vectors-intro
demo: splines
## what
A **parametric curve** is a position that depends on a single number: $\mathbf p(t)$. As t runs from 0 to 1 the point travels along the path.

- **Bézier** curves are pulled towards control points.
- **Hermite** curves are defined by two ends and the velocity at each.
- **Catmull-Rom** passes through every point you give it.
## why
Beams, lightning guides, trails, ribbons, camera rails, projectile arcs and animation curves are all splines. Unity's AnimationCurve is Hermite, and its Splines package offers Bézier and Catmull-Rom style knots. Pick by what you know: control handles, velocities, or points to hit.
## intuition
Bézier is **lerps of lerps**. Take four points. Lerp between neighbours and you get three moving points. Lerp those and get two. Lerp those and get one. That last point draws the curve. Turn on the construction lines in the figure to watch it.

Hermite is a thrown ball: here is where it starts and how fast, there is where it must land and how fast it must arrive.

Catmull-Rom is joining the dots smoothly: at each dot, head in the direction from the previous dot to the next one.
## math
Expanding the nested lerps of a cubic Bézier gives weights that always add up to 1:

$$\mathbf B(t) = (1-t)^3\mathbf P_0 + 3(1-t)^2t\,\mathbf P_1 + 3(1-t)t^2\,\mathbf P_2 + t^3\,\mathbf P_3$$

The **tangent** is the derivative. At the ends it is $\mathbf B'(0) = 3(\mathbf P_1 - \mathbf P_0)$ and $\mathbf B'(1) = 3(\mathbf P_3-\mathbf P_2)$. So the curve leaves along the first handle and arrives along the last.

**Converting**: a Hermite curve with velocities $\mathbf m_0, \mathbf m_1$ is the Bézier with $\mathbf P_1 = \mathbf P_0 + \mathbf m_0/3$ and $\mathbf P_2 = \mathbf P_3 - \mathbf m_1/3$. Same family, different handles.

**Catmull-Rom** chooses the velocity $\mathbf m_i = \tfrac12(\mathbf P_{i+1} - \mathbf P_{i-1})$ at each point.

**t is not distance.** Equal steps in t bunch up where the curve is slow. For constant speed, build a table of cumulative lengths and look up t from distance.
## formula
$$\mathbf H(t) = (2t^3-3t^2+1)\mathbf P_0 + (t^3-2t^2+t)\mathbf m_0 + (3t^2-2t^3)\mathbf P_1 + (t^3-t^2)\mathbf m_1$$
- $\mathbf P_0, \mathbf P_1$ = end points
- $\mathbf m_0, \mathbf m_1$ = velocities at the ends
- $t$ = parameter, 0 to 1. The weight of $\mathbf P_1$ is smoothstep
$$\mathbf m_i = \tfrac12\,(\mathbf P_{i+1}-\mathbf P_{i-1})$$
- $\mathbf P_{i\pm1}$ = neighbouring points in a Catmull-Rom spline
## try
- In Bézier mode, stack P1 on P0. The curve leaves slowly: a handle of zero length means zero velocity.
- Switch to Catmull-Rom without moving anything. The path now visits P1 and P2.
- Lower the ribbon segments to 5. This is what your trail looks like when it is under-sampled.
## application: A beam that bends with style
A healing beam from staff to ally: $P_0$ and $P_3$ are the two ends, $P_1$ sits in front of the staff along its forward direction, $P_2$ above the ally. The beam always leaves the staff correctly, whatever the angle.

Swing $P_1$ and $P_2$ with slow noise and the beam feels alive while the ends stay attached. Build a ribbon along it: at each sample take the tangent, cross it with the view direction for the width, and scroll the texture by **arc length**, not by t, or the pattern stretches in the bends.
## unity
Sample a Bézier into a LineRenderer with even spacing.
```csharp
static Vector3 Bezier(Vector3 a, Vector3 b, Vector3 c, Vector3 d, float t)
{
    float u = 1f - t;
    return u*u*u*a + 3f*u*u*t*b + 3f*u*t*t*c + t*t*t*d;
}

void Draw(LineRenderer line, Vector3 a, Vector3 b, Vector3 c, Vector3 d, int n = 24)
{
    const int Fine = 96;
    float[] len = new float[Fine + 1];                        // distance travelled at each step
    Vector3 prev = a;
    for (int i = 1; i <= Fine; i++)
    {
        Vector3 p = Bezier(a, b, c, d, i / (float)Fine);
        len[i] = len[i - 1] + Vector3.Distance(prev, p);
        prev = p;
    }
    line.positionCount = n;
    for (int i = 0, k = 1; i < n; i++)
    {
        float s = len[Fine] * i / (n - 1);
        while (k < Fine && len[k] < s) k++;
        float t = (k - 1 + Mathf.InverseLerp(len[k - 1], len[k], s)) / Fine;
        line.SetPosition(i, Bezier(a, b, c, d, t));
    }
}
```
## graph
Bend a straight strip mesh along a curve in the vertex stage: UV.y is t. Three layers of Lerp build a cubic.
> Lerp(P0, P1, t) > Lerp(with Lerp(P1, P2, t)) > out: Q0
> Lerp(P1, P2, t) > Lerp(with Lerp(P2, P3, t)) > out: Q1
> Q0 > Lerp(Q1, t) > out: Vertex Position
## hlsl
A glowing Bézier: each pixel measures its distance to short pieces of the curve.
```hlsl run
float2 bezier(float2 a, float2 b, float2 c, float2 d, float t)
{
    float u = 1.0 - t;
    return u * u * u * a + 3.0 * u * u * t * b + 3.0 * u * t * t * c + t * t * t * d;
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float2 a = float2(-0.7, -0.2), d = float2(0.7, 0.1);
    float2 b = a + float2(0.4, 0.5 + 0.15 * sin(_Time.y)), c = d + float2(-0.2, 0.35 * cos(_Time.y * 0.8));
    float best = 9.0, along = 0.0;
    float2 prev = a;
    for (int i = 1; i <= 32; i++)
    {
        float t = float(i) / 32.0;
        float2 q = bezier(a, b, c, d, t), e = q - prev;
        float h = saturate(dot(p - prev, e) / dot(e, e)), dist = length(p - prev - e * h);
        if (dist < best) { best = dist; along = t; }
        prev = q;
    }
    float pulse = 0.6 + 0.4 * sin(along * 30.0 - _Time.y * 8.0);
    return float4(float3(0.35, 0.6, 1.0) * 0.006 * pulse / (best + 0.004) + 0.04, 1.0);
}
```
## mistakes
- Expecting a Bézier to pass through its middle points :: It only touches the first and last. Use Catmull-Rom when every point must be hit.
- Moving an object with constant steps in t :: Its speed varies. Reparametrize by arc length.
- Joining two Béziers without lining up the handles :: For a smooth join, the handles on both sides of the shared point must lie on one line.
## exercise num | Halfway along
A one-dimensional cubic Bézier has control values 0, 0, 1, 1. What is its value at t = 0.25? Four decimals.
answer: 3*0.75*0.25^2+0.25^3
tol: 0.002
trap: 0.25 :: The curve is not linear. Use the weights.
because: $3(0.75)(0.0625) + 0.0156 = 0.1563$. That equals smoothstep at 0.25: smoothstep **is** this Bézier.
hint: The first two values are 0, so only the last two weights matter.
hint: The weights are 3(1−t)t² and t³.
## exercise place | Aim the handle
The beam starts at P0 and ends at P3, with P2 fixed. Drag **P1** so that the curve leaves P0 straight up, with the handle 2 units long.
draw: dot -3 -2 0 0 a P0
draw: dot 3 -2 0 0 a P3
draw: dot 1 2 0 0 b P2
draw: vec -3 -2 -3 -1 mute leave
start: -1 -1
target: -3 0
view: -4 4 -3 3
because: A Bézier leaves along $P_1 - P_0$. Two units straight up from $(-3,-2)$ is $(-3, 0)$.
hint: The starting direction is the direction from P0 to P1.
## exercise mcq | Pick the spline
A designer places 12 markers in a canyon. The dragon must fly through every marker, smoothly. What do you use?
- [x] Catmull-Rom :: It passes through every point and works out the tangents by itself.
- [ ] One Bézier with 12 control points :: It only touches the first and the last, and one marker changes the whole path.
- [ ] Straight lerps between markers :: It hits every marker, but the direction snaps at each one.
hint: Which curve visits its control points?
## check
? The tangent at the start of a cubic Bézier points...
- [x] From P0 towards P1 :: It is 3(P1 − P0).
- [ ] From P0 towards P3 :: That is the chord.
- [ ] Along the view direction :: The camera plays no role.
? A texture on a ribbon stretches in places. Likely cause?
- [x] UVs follow t instead of distance along the curve :: Equal t steps cover unequal lengths.
- [ ] The texture is too small :: That would blur everywhere, not stretch in places.
- [ ] The curve is Hermite :: Every type has uneven speed.
