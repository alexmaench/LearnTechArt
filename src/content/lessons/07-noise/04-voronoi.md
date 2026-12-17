# voronoi | Voronoi and cellular noise
path: 7
minutes: 14
topics: Voronoi mathematics; Cellular noise
prereqs: randomness; distance
demo: voronoi
## what
Scatter points at random. A **Voronoi diagram** gives every location to its nearest point, dividing the plane into cells. **Cellular noise** (Worley noise) is the distance to that nearest point, called **F1**. **F2** is the distance to the second nearest.
## why
Nature is full of cells: cracked mud, scales, foam, stained glass, caustics, shattered ice, hexagonal shields. One function covers all of them, and the cell ID lets each piece act on its own, for example breaking off at its own time.
## intuition
Drop several pebbles into a still pond at the same moment. The rings spread until they meet, and where they meet they form straight borders. Each border is equally far from two pebbles. Those are the cell walls.

Every pixel asks the same question: "who is closest?" The answer "how far" gives a smooth bump per cell. The answer "who" gives a flat colour per cell.
## math
Checking all points for all pixels would be far too slow. So put **one random point in each grid cell**. The nearest point must then be in your own cell or one of its 8 neighbours: 9 checks.

$$F_1(\mathbf p) = \min_{j\in\{-1,0,1\}^2}\lVert \mathbf j + \mathbf r(\mathbf i+\mathbf j) - \mathbf f\rVert$$

Here $\mathbf i = \lfloor\mathbf p\rfloor$, $\mathbf f = \mathbf p - \mathbf i$, and $\mathbf r$ is the random position in a cell.

**Borders**: $F_2 - F_1$ is zero on every border, so a threshold draws lines. Their thickness varies, because $F_2-F_1$ grows faster where the two points lie further apart. For even lines, measure the distance to the perpendicular bisector between the two nearest points $\mathbf a$ and $\mathbf b$ (vectors from the pixel):

$$d = \tfrac12(\mathbf a+\mathbf b)\cdot\frac{\mathbf b-\mathbf a}{\lVert\mathbf b-\mathbf a\rVert}$$

**Jitter** 0 puts each point in its cell centre and you get squares. 1 gives full irregularity.

**The metric** shapes the cells: Manhattan distance gives angular, circuit-like cells.
## formula
$$F_1(\mathbf p)=\min_i\lVert\mathbf p-\mathbf s_i\rVert$$
- $\mathbf s_i$ = scattered feature points
- $F_1$ = distance to the nearest
- $F_2$ = distance to the second nearest, never smaller than $F_1$
$$\text{crack} = 1-\mathrm{smoothstep}(0, w, d)$$
- $d$ = distance to the border
- $w$ = line width, in cell units
## try
- Compare F2 − F1 with Edges. Look at the line thickness near long and short borders.
- Set jitter to 0, then raise it slowly. A grid relaxes into organic cells.
- Choose Cell ID. Flat values per cell are what you need for shatter effects.
## application: Caustics and shattering
**Caustics**: take F1 from two layers that move in different directions, use the smaller one, raise it to a power of 3 to 5, and project it on the pool floor. The bright web that appears is a good stand-in for real focused light.

**Shattering shield**: use the cell ID as a random delay. Each cell dissolves when `time > delay + distance from the hit * 0.2`. Cells vanish one at a time, spreading out from the impact, while the Edges output lights the seams before they go.
## unity
Cells are useful on the CPU too, for spreading spawn points evenly.
```csharp
// Jittered grid: random, but never clumped. One point per cell, like Voronoi's feature points.
static IEnumerable<Vector2> JitteredPoints(int columns, int rows, float jitter, int seed)
{
    var rng = new System.Random(seed);
    for (int y = 0; y < rows; y++)
    for (int x = 0; x < columns; x++)
    {
        float jx = 0.5f + jitter * ((float)rng.NextDouble() - 0.5f);
        float jy = 0.5f + jitter * ((float)rng.NextDouble() - 0.5f);
        yield return new Vector2((x + jx) / columns, (y + jy) / rows);
    }
}
```
## graph
The Voronoi node gives F1 as Out and a random value per cell as Cells. It has no edge output.
> UV > Voronoi(angle: Time, density) > Power(4) > out: caustics
> Voronoi Cells > Add(distance from hit × .2) > Step(Time) > out: cells that survive
## hlsl
Cells breaking away, outwards from the mouse.
```hlsl run
float2 hash2(float2 p) { return frac(sin(float2(dot(p, float2(127.1, 311.7)), dot(p, float2(269.5, 183.3)))) * 43758.5453); }

float4 frag(float2 uv)
{
    float2 asp = float2(_Aspect, 1.0), p = uv * asp * 8.0, i = floor(p), f = p - i;
    float F1 = 9.0; float2 a = float2(0.0, 0.0), id = i;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
    {
        float2 o = float2(float(x), float(y)), d = o + hash2(i + o) - f;
        if (dot(d, d) < F1) { F1 = dot(d, d); a = d; id = i + o; }
    }
    float edge = 9.0;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++)
    {
        float2 o = float2(float(x), float(y)), b = o + hash2(i + o) - f;
        if (dot(b - a, b - a) > 0.0001) edge = min(edge, dot(0.5 * (a + b), normalize(b - a)));
    }
    float2 centre = (id + hash2(id)) / 8.0;
    float delay = length(centre - _Mouse * asp) * 1.6 + hash2(id).x * 0.35;
    float t = fmod(_Time.y, 3.0) - delay;
    float alive = 1.0 - smoothstep(0.35, 0.45, t);
    float heat = smoothstep(0.0, 0.35, t) * alive;
    float seam = 1.0 - smoothstep(0.02, 0.06, edge);
    float3 col = alive * lerp(float3(0.16, 0.13, 0.32), float3(0.5, 0.8, 1.0), heat * 0.7) + seam * alive * float3(0.3, 0.5, 1.0) * (0.3 + heat);
    return float4(col + 0.03, 1.0);
}
```
## mistakes
- Checking only the pixel's own cell :: The nearest point is often next door. You see hard seams along the grid. Check all 3 × 3.
- Using `F2 - F1` when you need lines of even width :: Use the distance to the bisector, as above.
- Comparing squared F1 with plain F2 :: Comparing squares among themselves is fine. Take the root before mixing them with real distances.
## exercise num | Work per pixel
One Voronoi lookup in 2D checks a 3 × 3 block of cells. How many cells does the same approach check in 3D?
answer: 3^3
trap: 12 :: The block grows in every direction: 3 × 3 × 3.
because: 27 hashes per sample. That is why 3D Voronoi is usually baked into a texture.
hint: Add a third direction, with three cells in it.
## exercise mcq | Choose the output
A stained-glass window needs a flat random colour in each cell and dark lead lines of even width. Which outputs?
- [x] Cell ID for colour, bisector distance for lines :: The ID is constant within a cell and the bisector distance is true width.
- [ ] F1 for colour, F2 for lines :: F1 varies inside a cell, so the glass would have gradients. F2 is not zero at borders.
- [ ] F1 for colour, F2 − F1 for lines :: The lines come out with uneven thickness, and the colours are not flat.
hint: Which output has the same value everywhere in a cell?
## exercise place | Which cell?
Two feature points are drawn. Drag the marker to the point on the line between them that lies **exactly on the cell border**.
draw: dot -2 -1 0 0 a A
draw: dot 2 1 0 0 b B
draw: line -2 -1 2 1 mute
start: -1.2 1.5
target: 0 0
view: -4 4 -2.5 2.5
because: The border is equally far from A and B. On the line between them that is the midpoint, $\tfrac12(A+B) = (0,0)$.
hint: A border is where two distances are equal.
## check
? What is the value of F2 − F1 on a cell border?
- [x] 0 :: The two nearest points are equally far away.
- [ ] 1 :: Nothing fixes it to 1.
- [ ] The cell size :: It is a difference of two equal distances.
? Why is one random point per grid cell enough for a fast search?
- [x] The nearest point can only be in the neighbouring cells :: So 9 checks replace thousands.
- [ ] Random points never overlap :: True here, but speed comes from the limited search.
- [ ] The GPU sorts them :: No sorting takes place.
