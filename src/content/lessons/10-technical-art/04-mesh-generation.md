# mesh-generation | Procedural geometry
path: 10
minutes: 16
topics: Procedural geometry; Mesh generation; Parametric functions
prereqs: splines; cross-product; barycentric
demo: meshgen
## what
**Mesh generation** builds geometry from a formula. Lay out a grid of $(u, v)$ values, push each through a **parametric function** $\mathbf p(u,v)$, and connect neighbours with triangles. Change the function and the same grid becomes a ribbon, a ring, a torus or a blade arc.
## why
VFX need shapes nobody wants to model by hand: slash arcs with perfect UVs, shockwave rings, spiral ribbons, tapered beams, cones with clean flow. A small generator gives you exact vertex density and exact UVs, and any number of variations from a slider.
## intuition
Take a sheet of graph paper. Roll it: a tube. Bend the tube and join the ends: a torus. Cut a narrow strip and wind it round a pole: a spiral ribbon. The squares never change their neighbours, only their positions.

So the job has two independent parts. **Where** each point goes is the formula. **Who** is connected to whom is always the same grid.
## math
With $U$ segments along and $V$ across you need $(U+1)(V+1)$ vertices. The last column has its own vertices even on a closed ring, because its UV is 1, not 0.

**Index** of vertex $(i, j)$: $\;i\,(V+1)+j$.

Each quad has corners $a = (i,j)$, $b = (i+1,j)$, $c = (i,j+1)$, $d = (i+1,j+1)$ and two triangles: $a,b,c$ and $c,b,d$. The winding order decides which side is the front: Unity's front faces run **clockwise**.

**Some formulas**

- Ring: $\big(r\cos2\pi u,\;0,\;r\sin2\pi u\big)$ with $r = \mathrm{lerp}(r_0, r_1, v)$
- Torus: $\big((R+r\cos2\pi v)\cos2\pi u,\; r\sin2\pi v,\; (R+r\cos2\pi v)\sin2\pi u\big)$
- Ribbon along a curve: $\mathbf c(u)+w(u)\,(v-\tfrac12)\,\mathbf s(u)$, where $\mathbf s = \mathrm{normalize}(\mathbf c'\times\mathbf{up})$

**Taper** $w(u) = \sin(\pi u)$ is zero at both ends: a slash.

**Normals** are $\frac{\partial\mathbf p}{\partial u}\times\frac{\partial\mathbf p}{\partial v}$, or let `RecalculateNormals` do it.
## formula
$$\text{index}(i,j)=i\,(V+1)+j$$
- $i$ = step along U, 0 to U
- $j$ = step along V, 0 to V
- $V$ = segments across; V + 1 vertices per column
$$\mathbf p(u,v)=\mathbf c(u)+w(u)\,(v-\tfrac12)\,\mathbf s(u)$$
- $\mathbf c(u)$ = centre curve
- $w(u)$ = width along it
- $\mathbf s(u)$ = unit side direction
## try
- Lower the segments along to 5 on the torus and look at the silhouette.
- Choose Blade arc and drag Draw-on from 0 to 1: a slash appears.
- Follow the counts in the readout while you change the segments. Triangles are always 2 × U × V.
## application: The slash arc you will use for years
Generate a flat arc: inner radius 1, outer radius 2, 120° to 200°, 32 × 2 segments, width tapered at the tail. The important part is the UVs: U runs **along** the swing, V from the inner to the outer edge.

With UVs like that, every slash shader is easy. Scroll a texture along U and it follows the blade. Drive a threshold along U for the reveal and the disappearance. Use V for the hot edge. Save the mesh as an asset, and let the generator give you five variants: wide, thin, long, reversed, spiral.
## unity
A complete generator for the arc. Put it in a `[CreateAssetMenu]` or a context menu to save the result.
```csharp
static Mesh BuildArc(float inner, float outer, float degrees, int U, int V)
{
    var verts = new Vector3[(U + 1) * (V + 1)];
    var uvs = new Vector2[verts.Length];
    var tris = new int[U * V * 6];

    for (int i = 0, k = 0; i <= U; i++)
    for (int j = 0; j <= V; j++, k++)
    {
        float u = i / (float)U, v = j / (float)V;
        float a = u * degrees * Mathf.Deg2Rad;
        float tip = Mathf.Lerp(outer, inner, Mathf.Sin(Mathf.PI * u));   // inner edge bulges in
        float r = Mathf.Lerp(tip, outer, v);
        verts[k] = new Vector3(r * Mathf.Cos(a), 0f, r * Mathf.Sin(a));
        uvs[k] = new Vector2(u, v);
    }
    for (int i = 0, t = 0; i < U; i++)
    for (int j = 0; j < V; j++, t += 6)
    {
        int a = i * (V + 1) + j, b = a + V + 1;
        tris[t] = a;         tris[t + 1] = b;     tris[t + 2] = a + 1;
        tris[t + 3] = a + 1; tris[t + 4] = b;     tris[t + 5] = b + 1;
    }
    var mesh = new Mesh { name = "SlashArc" };
    mesh.SetVertices(verts);
    mesh.SetUVs(0, uvs);
    mesh.SetTriangles(tris, 0);
    mesh.RecalculateNormals();
    mesh.RecalculateTangents();
    mesh.RecalculateBounds();
    return mesh;                              // above 65,535 vertices set indexFormat to UInt32
}
```
## graph
With clean UVs, the shader side is short.
> UV.x > Subtract(progress) > Absolute > Smoothstep(width, 0) > out: the moving slash
> UV.y > Power(6) > Multiply(hot colour) > out: bright outer edge
## hlsl
The same arc in polar coordinates, with the UVs a generator would give you.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - float2(0.5, 0.35)) * float2(_Aspect, 1.0);
    float a = atan2(p.y, p.x) / PI;                         // 0..1 across the upper half
    float u = 1.0 - a;
    float taper = sin(PI * saturate(u));
    float outer = 0.48, inner = lerp(outer, 0.26, taper);
    float v = (length(p) - inner) / max(outer - inner, 0.001);
    float inside = step(0.0, v) * step(v, 1.0) * step(0.0, p.y);
    float t = frac(_Time.y * 0.7) * 1.8;
    float head = smoothstep(t + 0.02, t - 0.02, u), tail = smoothstep(t - 0.75, t, u);
    float streak = 0.7 + 0.3 * sin(v * 40.0 + sin(u * 9.0) * 2.0);
    float m = inside * head * tail * tail * streak;
    float3 col = m * lerp(float3(0.35, 0.25, 1.0), float3(0.8, 1.0, 1.0), pow(saturate(v), 5.0) + 0.3 * tail);
    return float4(col * 1.4 + 0.04, 1.0);
}
```
## mistakes
- Sharing the first and last column on a closed ring :: The UV must be 0 and 1 at the same place, so you need two vertices. Otherwise the texture is squeezed backwards in the last segment.
- The wrong winding order :: The mesh is visible only from behind. Swap two indices per triangle.
- Building the mesh every frame with new arrays :: This creates garbage. Reuse lists, or move the animation to the vertex shader.
## exercise num | Count the vertices
A ribbon has 20 segments along and 2 across. How many vertices?
answer: 21*3
trap: 40 :: That counts quads. Each direction needs one more line of vertices than it has segments.
because: $(20+1)(2+1) = 63$.
hint: 2 segments have 3 rows of points.
## exercise num | Which index?
On that same grid (V = 2), what is the index of the vertex at i = 4, j = 1?
answer: 4*3+1
trap: 9 :: You multiplied by V. Every column has V + 1 vertices.
because: $4\cdot3+1 = 13$.
hint: Each step along U skips a complete column of V + 1 vertices.
## exercise pick | Taper
A lightning trail should be thin at both ends and widest in the middle. Which width function over u?
view: 0 1 0 1.1
- [x] sin(pi*x) :: Zero at 0 and 1, full in the middle.
- [ ] cos(pi*x) :: It goes negative in the second half, so the ribbon flips over.
- [ ] 1-x :: Wide at the start only.
- [ ] abs(2*x-1) :: Thin in the middle, wide at the ends: a bow tie.
hint: Check the values at u = 0, 0.5 and 1.
## check
? What stays the same when you turn a ribbon generator into a torus generator?
- [x] The index pattern :: Only the position formula changes.
- [ ] The vertex positions :: These are what change.
- [ ] The normals :: They follow the new shape.
? Why design the UVs so that U runs along the swing?
- [x] Reveal and scroll become one-dimensional :: One threshold on U is enough.
- [ ] Unity requires it :: Any layout is allowed.
- [ ] It saves vertices :: The number stays the same.
