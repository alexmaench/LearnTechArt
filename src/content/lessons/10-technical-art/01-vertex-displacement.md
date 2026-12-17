# vertex-displacement | Vertex displacement and deformers
path: 10
minutes: 15
topics: Vertex displacement; Mesh deformation
prereqs: spaces; harmonic-waves; normals
demo: vertex
## what
**Vertex displacement** moves a mesh's vertices in the vertex shader before it is drawn. A **deformer** is a function from position to position: bend, twist, wave, inflate, squash.
## why
Flags, water, foliage, jelly, breathing creatures, ground that bulges before an eruption, beams that wobble: all real geometry with real silhouettes, at almost no CPU cost. For a technical artist, it often replaces bones, blend shapes and simulation.
## intuition
A mesh is a net of points. The shader asks each point "where do you want to be right now?" and the point answers knowing only its own position, normal, UV and the time. If neighbouring points give similar answers, the surface stays smooth.

There are only as many points as you modelled. A wave between two vertices cannot exist. And the light still believes in the old shape until you tell it about the new one.
## math
**Along the normal**: $\mathbf p' = \mathbf p + \hat{\mathbf n}\,a(\mathbf p, t)$, with $a$ from a sine, noise or a texture.

**Twist** about y: rotate the xz part by an angle that grows with height, $\theta = k\,y$.

**Squash and stretch**: scale one axis by $s$ and the other two by $1/\sqrt s$. Volume $s\cdot\frac1{\sqrt s}\cdot\frac1{\sqrt s} = 1$ is kept.

**New normals**, three ways:

1. **Analytic**: for $y = A\sin(kx)$ the slope is $Ak\cos(kx)$, so $\mathbf n = \mathrm{normalize}(-Ak\cos(kx),1,0)$. Fast and exact.
2. **Neighbours**: displace two extra points, a little along the tangent and the bitangent, and take the cross product. It works for any deformer and costs three evaluations.
3. **`ddx`/`ddy`** of the position in the fragment shader: cheap, but faceted.

**Density**: you need at least 6 to 8 vertices per wavelength for a wave to look round.

**Bounds**: Unity culls by the original bounding box. If vertices leave it, the mesh pops out of view at the screen edge.
## formula
$$\mathbf n'=\mathrm{normalize}\Big(\big(f(\mathbf p+\varepsilon\mathbf T)-f(\mathbf p)\big)\times\big(f(\mathbf p+\varepsilon\mathbf B)-f(\mathbf p)\big)\Big)$$
- $f$ = the deformer, position in, position out
- $\mathbf T,\mathbf B$ = tangent and bitangent at the vertex
- $\varepsilon$ = small offset, e.g. 1% of the detail size. If the result points inwards, swap the two
$$\text{stretch}: \big(x,y,z\big)\to\big(\tfrac{x}{\sqrt s},\;s\,y,\;\tfrac{z}{\sqrt s}\big)$$
- $s$ = stretch along y; 1 is no change
## try
- Turn off Recompute normals with a strong sine. The outline moves and the shading stays flat.
- Turn on the wireframe and raise the frequency until waves break up: too few vertices.
- Use Twist on the sphere with the wireframe on. Rings stay rings, they only rotate by different amounts.
## application: Ground that swells before the eruption
Take a dense disc mesh on the terrain. Displacement: a smoothstep dome of the distance to the centre, plus cracks from Voronoi edges. Height follows an ease-in over 0.8 s, with noise of rising amplitude on top as trembling. At the burst, set it back to 0 in one frame behind the flash.

Mask with vertex colours: paint the outer ring black and multiply, so the border never moves and no gap opens to the terrain. Painted masks are the cheapest control you can give to an artist.
## unity
Two checks for every displaced mesh: enough bounds, and shadows that use the same function.
```csharp
[SerializeField] float maxDisplacement = 0.5f;

void Awake()
{
    var rend = GetComponent<MeshRenderer>();
    Bounds b = rend.localBounds;
    b.Expand(maxDisplacement * 2f);          // grows each side by maxDisplacement
    rend.localBounds = b;                    // otherwise the mesh is culled too early
}
// In a hand-written shader, the ShadowCaster and DepthOnly passes must call the same Displace().
// Shader Graph does that for you when you connect Vertex Position.
```
## graph
Vertex inputs are object space. Nodes that sample textures there must be the LOD version.
> Position(Object) > Dot Product(direction) > Multiply(k) > Add(Time × ω) > Sine > Multiply(A) > Multiply(Normal) > Add(Position) > out: Vertex Position
> Position.y > Multiply(twist) > out: angle
> Position > Rotate About Axis(Y, angle) > out: Vertex Position, twisted
## hlsl
Displacement with exact normals by neighbours, as an include for a Custom Function node.
```hlsl
float3 Deform(float3 p, float3 n)
{
    float a = sin(dot(p, float3(1.0, 0.7, 0.4)) * _Freq - _Time.y * _Speed);
    return p + n * (a * _Amp);
}

void DeformVertex_float(float3 posOS, float3 nrmOS, float4 tanOS, out float3 outPos, out float3 outNrm)
{
    const float e = 0.01;
    float3 T = tanOS.xyz, B = cross(nrmOS, T) * tanOS.w;
    outPos = Deform(posOS, nrmOS);
    float3 dT = Deform(posOS + T * e, nrmOS) - outPos;
    float3 dB = Deform(posOS + B * e, nrmOS) - outPos;
    outNrm = normalize(cross(dT, dB));
    if (dot(outNrm, nrmOS) < 0.0) outNrm = -outNrm;     // mirrored UVs flip the frame
}
```
## mistakes
- Leaving the normals as they were :: The lighting contradicts the shape. Recompute them, or go unlit on purpose.
- Displacing a mesh with split normals :: At hard edges and UV seams, one position has several vertices with different normals, and it cracks open. Use a smoothed direction stored in a UV channel.
- Displacing by noise in world space on a moving object :: The surface boils as it travels. Use object space.
## exercise num | Keep the volume
A slime is stretched to 4 times its height. By what factor must its width and depth be scaled to keep the volume?
answer: 1/sqrt(4)
trap: 0.25 :: With both width and depth at 0.25 the volume drops to a quarter. The two share the job.
because: $4\cdot0.5\cdot0.5 = 1$.
hint: Height × width × depth must stay the same.
## exercise num | Enough vertices?
Your flag shader has a wavelength of 0.5 m and the flag is 2 m long. With 8 vertices per wave, how many segments does it need along its length?
answer: 2/0.5*8
tol: 0.5
trap: 4 :: That is the number of waves. Multiply by 8.
because: 4 waves × 8 = 32 segments.
hint: How many waves fit on the flag?
## exercise bug | Analytic normal
The wave is `p.y += A * sin(k * p.x)`. The shading is right on the crests and wrong on the slopes.
```hlsl
p.y += _A * sin(_K * p.x);
float slope = _A * cos(_K * p.x);
float3 n = normalize(float3(-slope, 1.0, 0.0));
```
bug: 2
because: The chain rule adds a factor of k: the derivative of $\sin(kx)$ is $k\cos(kx)$. Without it, dense waves look too flat.
fix: float slope = _A * _K * cos(_K * p.x);
hint: What is the derivative of sin(kx)?
## check
? A displaced mesh disappears near the edge of the screen. Why?
- [x] It is culled by its original bounding box :: Expand the renderer's bounds.
- [ ] The near plane cuts it :: That happens close to the camera, not at the sides.
- [ ] The shader runs out of precision :: This shows as jitter.
? Which normal method works for **any** deformer?
- [x] Displacing two neighbours and taking the cross product :: It only needs the function itself.
- [ ] The analytic derivative :: You have to derive it anew for every function.
- [ ] Keeping the original normal :: It is only right when nothing moves.
