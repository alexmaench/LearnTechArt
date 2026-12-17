# sdf | Signed distance functions
path: 7
minutes: 17
topics: Signed Distance Functions (SDF); Distance fields; Signed distance fields; Procedural patterns
prereqs: distance; smoothstep
demo: sdf
## what
A **signed distance function** returns the distance from a point to the edge of a shape: positive outside, negative inside, zero exactly on the edge. Store those values for a whole area and you have a **distance field**.
## why
A normal mask only knows "in" or "out". A distance knows how far, so from one value you get a crisp fill, an outline, a glow, a drop shadow, an inner bevel and a morph to another shape, at any resolution. Text in TextMesh Pro works this way, and so does [[raymarching]].
## intuition
Think of a coastline on a map of heights. On the beach the height is 0. Walk inland and you go below sea level, walk out and you climb, always one metre per metre. Every contour line of this landscape is a grown or shrunk version of the shape.

That gives you dials for free. Subtract 5 and the zero line moves outwards: the shape gets fatter and its corners rounder. Take the absolute value and only a thin line around the edge is near zero: an outline.
## math
**Circle**: $d = \lVert\mathbf p\rVert - r$.

**Box** with half-size $\mathbf b$: let $\mathbf q = |\mathbf p| - \mathbf b$. Outside, the distance is the length of the positive part of q. Inside, it is the largest component, which is negative.

$$d = \lVert\max(\mathbf q, 0)\rVert + \min(\max(q_x, q_y), 0)$$

**Combining**: union $\min(a,b)$, intersection $\max(a,b)$, subtraction $\max(a,-b)$. Read `min` as "the nearest of the two edges".

**Smooth union** rounds the crease where the distances are similar:

$$h = \mathrm{saturate}\!\left(\tfrac12+\tfrac{b-a}{2k}\right),\quad d = \mathrm{lerp}(b,a,h) - k\,h(1-h)$$

**Modifying**: $d - r$ rounds and grows, $|d| - w$ makes a hollow ring of thickness $2w$.

**Repeating**: feed `frac(p) - 0.5` and one shape becomes an endless pattern. Use the cell's `floor` to vary each copy.

**Property to protect**: a true distance changes by exactly 1 per unit, $|\nabla d| = 1$. Scaling p breaks this: divide p by s, then multiply the result by s.
## formula
$$d_{\text{box}} = \lVert\max(|\mathbf p|-\mathbf b,0)\rVert+\min\big(\max(|p_x|-b_x,|p_y|-b_y),0\big)$$
- $\mathbf p$ = point relative to the centre
- $\mathbf b$ = half width and half height
$$m = \mathrm{smoothstep}(w,-w,d),\qquad w = \mathrm{fwidth}(d)$$
- $m$ = filled mask with a one-pixel soft edge
- $d$ = signed distance
- $w$ = how much d changes across one pixel
## try
- Choose Smooth union and drag the shapes together and apart: liquid.
- Set Subtract and drag B through A. A moon is one subtraction.
- Add onion rings to any combination. Outlines of merged shapes have no overlaps inside them.
## application: One field, four layers
For a HUD icon or a magic sigil, build the distance once and reuse it.

- Fill: `smoothstep(w, -w, d)`
- Outline: `smoothstep(w, -w, abs(d) - 0.01)`
- Outer glow: `exp(-max(d, 0) * 12)`
- Reveal: animate the threshold from -0.3 to 0 and the sigil grows from its skeleton outwards

Baked into a texture, an SDF stays crisp at 64×64 where a mask would need 512×512. That is a real saving when a spell book holds fifty icons.
## unity
Bake a small SDF texture from a mask. Slow and simple, meant for the editor.
```csharp
// For each output pixel, find the nearest pixel of the opposite state within a radius
static float SignedDistance(bool[,] inside, int x, int y, int radius)
{
    int w = inside.GetLength(0), h = inside.GetLength(1);
    bool here = inside[x, y];
    float best = radius;
    for (int j = Mathf.Max(0, y - radius); j <= Mathf.Min(h - 1, y + radius); j++)
    for (int i = Mathf.Max(0, x - radius); i <= Mathf.Min(w - 1, x + radius); i++)
        if (inside[i, j] != here)
            best = Mathf.Min(best, Mathf.Sqrt((i - x) * (i - x) + (j - y) * (j - y)));
    return here ? -best : best;          // store as 0.5 - 0.5 * d / radius
}
```
## graph
The shape nodes (Ellipse, Rectangle, Polygon) return finished masks, so build the distance yourself.
> UV > Subtract(.5) > Absolute > Subtract(half size) > out: q
> q > Maximum(0) > Length > Add(min(max(q.x, q.y), 0)) > out: box d
> box d > Minimum(circle d) > Smoothstep(w, -w) > out: union mask
## hlsl
A sigil: fill, outline and glow from one distance, plus repetition by angle.
```hlsl run
float box(float2 p, float2 b) { float2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }

float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float a = atan2(p.y, p.x) + _Time.y * 0.3, n = TAU / 6.0;
    a = fmod(a + 100.0 * n, n) - 0.5 * n;                        // fold into one of six sectors
    float2 q = length(p) * float2(cos(a), sin(a));
    float d = abs(length(p) - 0.36) - 0.008;                     // outer ring
    d = min(d, box(q - float2(0.22, 0.0), float2(0.09, 0.012))); // six spokes
    d = min(d, max(length(q - float2(0.30, 0.0)) - 0.045, -(length(q - float2(0.32, 0.0)) - 0.04)));
    d = min(d, abs(length(p) - 0.1) - 0.006);
    float w = fwidth(d);
    float fill = smoothstep(w, -w, d);
    float glow = exp(-max(d, 0.0) * 22.0) * (0.5 + 0.2 * sin(_Time.y * 3.0));
    return float4(fill * float3(0.75, 0.95, 1.0) + glow * float3(0.35, 0.25, 1.0) + 0.03, 1.0);
}
```
## mistakes
- Scaling the coordinates without correcting the distance :: `sdf(p * 2)` returns distances that are twice too large. Divide the result by 2.
- Expecting exact distances after subtracting or intersecting :: `max` gives a lower bound in some areas. Fine for fills, uneven for wide glows.
- A fixed smoothing width :: It blurs up close and aliases far away. Use `fwidth(d)`.
## exercise num | Distance to a box
A box is centred at the origin with half-size (2, 1). What is the signed distance at the point (5, 5)?
answer: length(3,4)
trap: 4 :: That is only the vertical gap. The nearest point of the box is its corner.
because: $\mathbf q = (3, 4)$, both positive, so the nearest point is the corner, 5 units away.
hint: Subtract the half-size from the absolute position.
hint: Both parts are positive, so use Pythagoras.
## exercise fill | Outline
Complete the line for an outline 0.02 wide on both sides of the edge.
template: float outline = smoothstep(w, -w, ___(d) - ___);
blank: abs
blank: 0.02 | .02
because: `abs(d)` is the distance to the edge from either side. Subtracting 0.02 makes everything closer than that count as inside.
hint: You want the new "shape" to be the edge line itself.
## exercise pick | Which is the ring?
A one-dimensional slice through the centre. Which graph is the signed distance of a **ring** with radius 1 and half-thickness 0.2?
view: -2 2 -1.2 1.2
- [x] abs(abs(x)-1)-0.2 :: It dips below zero around x = -1 and x = 1: the two places where the slice cuts the ring.
- [ ] abs(x)-1 :: A filled disc: negative everywhere between -1 and 1.
- [ ] abs(x)-0.2 :: A small disc at the centre.
- [ ] 0.2-abs(abs(x)-1) :: The sign is flipped: everything except the ring counts as inside.
hint: A slice cuts through a ring twice. Where is the function negative?
## check
? What does `min(a, b)` do to two signed distances?
- [x] Joins the shapes :: The nearest edge of either one counts.
- [ ] Keeps only the overlap :: That is max.
- [ ] Averages them :: That would be a morph.
? `d - 0.1` makes a shape...
- [x] Larger, with rounded outer corners :: The zero line moves outwards by 0.1.
- [ ] Smaller :: That is d + 0.1.
- [ ] Softer at the edge :: Softness comes from the smoothstep width.
