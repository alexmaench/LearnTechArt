# normals | Normal maps and tangent space
path: 9
minutes: 15
topics: Normals; Tangent space; Surface gradients
prereqs: gradients; cross-product; matrices
demo: normalmap
## what
A **normal map** stores a direction per texel so that a flat surface catches light as if it had detail. The directions are given in **tangent space**: a local frame on the surface, with x along U (tangent), y along V (bitangent) and z straight out (normal).
## why
Normals make sprites, smoke, liquids, shields and decals react to light. Many VFX bugs come from here too: inverted bumps, seams on mirrored UVs, detail that vanishes when two maps are blended.
## intuition
Give directions to someone standing on a globe: "face north, turn slightly right, look up". The instructions work anywhere on the globe since they refer to the local ground. That is tangent space. One normal map then fits a wall, a sphere or a running character.

The usual blue colour is simply "straight out": $(0, 0, 1)$ stored as $(0.5, 0.5, 1)$. Red leans right, green leans up.
## math
**Packing**: components run from -1 to 1, textures from 0 to 1, so store $n\cdot0.5+0.5$ and read $c\cdot2-1$.

**From height**: with slopes $h_u, h_v$ and strength $s$,

$$\mathbf n_{ts} = \mathrm{normalize}(-s\,h_u,\;-s\,h_v,\;1)$$

**To world space**: the axes of the frame are the columns of a matrix.

$$\mathbf n_{ws} = n_x\mathbf T + n_y\mathbf B + n_z\mathbf N$$

**Two-channel storage**: compressed formats keep only x and y. Since the length is 1, $z = \sqrt{1-x^2-y^2}$.

**Blending two maps** by averaging flattens both. Add the **slopes** instead, the surface gradient way:

$$\mathbf n = \mathrm{normalize}\left(\frac{\mathbf a_{xy}}{a_z}+\frac{\mathbf b_{xy}}{b_z},\;1\right)$$

because $-x/z$ and $-y/z$ are the slopes themselves, and the slopes of two heights added together add up as well.

**Green channel**: OpenGL style (Unity) has +y up, DirectX style has it down. The wrong one swaps bumps and dents along the vertical.
## formula
$$\mathbf n_{ws}=\mathrm{normalize}\big(n_x\mathbf T+n_y\mathbf B+n_z\mathbf N\big)$$
- $n_x,n_y,n_z$ = tangent-space normal after unpacking
- $\mathbf T,\mathbf B,\mathbf N$ = world-space frame of the surface
$$\mathbf n_{ts}=\mathrm{normalize}(-s\,h_u,-s\,h_v,1)$$
- $h_u,h_v$ = slope of the height along U and V
- $s$ = strength; scales slopes, not the normal
## try
- Switch to the normal map view. Find a bump: its right side is redder, its top greener.
- Flip the green channel in the Lit view. The light seems to come from below.
- Raise the strength from 0 to 3 in the Normal map view and watch the blue fade as slopes grow.
## application: Smoke that takes light
Flat smoke sprites look pasted on. Derive a normal from the smoke's own density (its gradient), or bake **six-way lighting** maps: brightness with light from left, right, top, bottom, front and back. At run time blend the six by the light direction in the particle's frame.

That frame is tangent space again. For camera-facing particles T, B and N are the camera's right, up and back axes. If you rotate the particle, rotate the frame too, or the light turns with the sprite: the most common mistake with lit smoke.
## unity
Set the Texture Type to Normal Map so that Unity compresses and unpacks it properly. For generated meshes, ask for tangents.
```csharp
mesh.RecalculateNormals();
mesh.RecalculateTangents();                 // needs normals AND UVs; fills tangent.w with the sign

// Lit billboards: Particle System Renderer
var r = GetComponent<ParticleSystemRenderer>();
r.normalDirection = 0.6f;                   // 1 = facing the camera, lower bends outwards: rounder
r.SetActiveVertexStreams(new List<ParticleSystemVertexStream> {
    ParticleSystemVertexStream.Position, ParticleSystemVertexStream.Normal,
    ParticleSystemVertexStream.Tangent,  ParticleSystemVertexStream.Color,
    ParticleSystemVertexStream.UV });
```
## graph
In a Lit graph the Fragment Normal input expects tangent space unless you change it in Graph Settings.
> Sample Texture 2D(type: Normal) > Normal Strength(.8) > out: A
> A > Normal Blend(detail normal, Reoriented) > out: Normal (Tangent Space)
> Height > Normal From Height(strength) > out: normal without a texture
## hlsl
Normals from a height function, lit, with a correct blend of coarse and fine detail.
```hlsl run
float2 slopeOf(float2 p, float f, float amp)               // exact slopes of amp * sin * sin
{
    return amp * f * float2(cos(p.x * f) * sin(p.y * f), sin(p.x * f) * cos(p.y * f));
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float2 big = slopeOf(p, 14.0, 0.045), fine = slopeOf(p + 3.0, 70.0, 0.005);
    float3 n = normalize(float3(-(big + fine), 1.0));       // slopes add, then normalize once
    float3 L = normalize(float3((_Mouse - uv) * float2(_Aspect, 1.0), 0.28));
    float3 H = normalize(L + float3(0.0, 0.0, 1.0));
    float diff = saturate(dot(n, L)), spec = pow(saturate(dot(n, H)), 70.0);
    return float4(float3(0.28, 0.24, 0.5) * (diff + 0.12) + spec * float3(0.5, 0.9, 1.0), 1.0);
}
```
## mistakes
- Importing the map as a plain colour texture :: sRGB decoding bends all directions. Use the Normal Map type.
- Lerping two normals to combine them :: Detail is halved. Add slopes, or use Normal Blend.
- Rotating UVs without rotating the normal :: The bumps turn, their light does not. Rotate n.xy by the same angle.
## exercise num | Unpack
A texel stores red = 0.75. What is the x component of the normal?
answer: 0.75*2-1
because: $0.75\cdot2-1 = 0.5$: leaning to the right.
trap: 0.75 :: Stored values are shifted into 0..1. Undo that first.
hint: 0.5 must map to 0, and 1 must map to 1.
## exercise num | Rebuild z
A two-channel normal map gives x = 0.6 and y = 0. What is z?
answer: sqrt(1-0.36)
trap: 0.4 :: The squares add to 1, not the components.
because: $\sqrt{1-0.36-0} = 0.8$.
hint: A unit vector has x² + y² + z² = 1.
## exercise mcq | Stronger bumps
You want twice the bump height. Which operation is right?
- [x] Multiply x and y by 2, then normalize :: With z near 1, that doubles the slopes.
- [ ] Multiply the whole normal by 2 and normalize :: That gives back the same normal.
- [ ] Multiply z by 2, then normalize :: This makes the surface flatter.
hint: Slope is −x/z. Which change doubles it?
## check
? Why are normal maps mostly blue?
- [x] Most normals point straight out, and z is stored in the blue channel :: (0, 0, 1) packs to (0.5, 0.5, 1).
- [ ] Blue compresses best :: It has no advantage.
- [ ] The light is blue :: No light is stored in it.
? What is stored in `tangent.w`?
- [x] The sign of the bitangent :: It handles mirrored UVs.
- [ ] The length of the tangent :: The tangent is unit length.
- [ ] The normal's strength :: That is a material setting.
