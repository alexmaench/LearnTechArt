# skinning | Skinning mathematics
path: 10
minutes: 14
topics: Skinning mathematics
prereqs: transforms; spaces
demo: skinning
## what
**Skinning** moves a mesh with a skeleton. Each vertex has up to four bones with **weights** that add up to 1. Its position is the weighted average of where each bone would carry it: **linear blend skinning**.
## why
Effects live on characters: dissolves, frost, burning edges, auras, trails from hands. You have to know which position you are working with, before or after skinning. And when elbows collapse, a technical artist should know why and what to do about it.
## intuition
Glue a sticker to a lampshade with two arms. Arm one says "you belong here", arm two says "you belong there". The sticker settles in between, closer to the arm that is glued more firmly.

Now the problem: turn the arms 180° apart. "Between" two opposite points on a circle is the centre. The skin falls in on itself at the joint: the **candy-wrapper** effect. An average of positions does not know that it should travel round the circle.
## math
Each bone has two matrices.

- The **bind pose** $B_i^{-1}$: from mesh space into the bone's space, stored when the mesh was rigged.
- The **current** matrix $M_i$: from the bone to where it is now.

$$\mathbf v' = \sum_i w_i\,(M_i\,B_i^{-1})\,\mathbf v$$

$M_iB_i^{-1}$ reads as "undo the rest pose, apply the current pose". If nothing has moved, the two cancel and the vertex stays put.

You can blend the **matrices** first and transform once, with the same result.

**Why it collapses**: two rotations by $0$ and $\theta$, each with weight ½, put a point at radius $r$ at distance $r\cos(\theta/2)$ from the joint. At 90° that is 71%, at 180° it is 0.

**Remedies**: helper bones that take half of the twist, corrective blend shapes, or **dual quaternion** skinning, which blends rotations instead of positions and keeps the radius but tends to bulge.

**Normals** use the 3×3 part, then normalize.
## formula
$$\mathbf v'=\sum_{i=1}^{4}w_i\,M_i\,B_i^{-1}\,\mathbf v,\qquad\sum_i w_i=1$$
- $\mathbf v$ = vertex in the rest pose, mesh space
- $B_i^{-1}$ = inverse bind pose of bone i (`mesh.bindposes[i]`)
- $M_i$ = current matrix of bone i
- $w_i$ = weight of bone i
$$r' = r\cos\frac\theta2$$
- $r'$ = radius left at a joint with equal weights
- $\theta$ = angle between the two bones
## try
- Bend to 90° and read the width at the joint: 71%. At 150° it is down to 26%.
- Make the blend width small. The bend gets sharp and the pinch moves into one spot.
- Switch to Blend the angle. The joint keeps its width, at the cost of a slightly wrong inner side.
## application: Dissolve that sticks to a character
A dissolve driven by object-space height looks fine in the T-pose. Once the character crouches, skinned positions change and the dissolve line slides across the body. You need the **rest position**.

In the shader, the position has already been skinned. So bake the rest pose into a spare UV channel (xyz into UV2), or paint a mask. Noise, frost and burn effects then stay put on the skin while the character moves. This trick comes up in almost every character effect.
## unity
Bake rest positions into a UV channel, at import or from an editor tool.
```csharp
static Mesh WithRestPositions(Mesh source, int channel = 2)
{
    Mesh mesh = Object.Instantiate(source);
    mesh.name = source.name + "_RestPos";
    var rest = new List<Vector3>();
    mesh.GetVertices(rest);                          // rest pose: before any skinning
    mesh.SetUVs(channel, rest);                      // Vector3 UVs, readable as UV2.xyz
    mesh.UploadMeshData(markNoLongerReadable: false);
    return mesh;
}

// Spawn particles on the moving skin
var shape = particles.shape;
shape.shapeType = ParticleSystemShapeType.SkinnedMeshRenderer;
shape.skinnedMeshRenderer = body;
```
## graph
Position(Object) is the skinned position. The baked UV is the one that sticks.
> UV2 (rest position) > Gradient Noise 3D > Add(rest height) > Step(threshold) > out: dissolve fixed to the skin
## hlsl
Linear blend skinning, as a compute or vertex shader does it.
```hlsl
StructuredBuffer<float4x4> _Skin;      // M_i * inverse bind pose, computed once per bone

void Skin(inout float3 pos, inout float3 nrm, uint4 idx, float4 w)
{
    float4x4 m = _Skin[idx.x] * w.x + _Skin[idx.y] * w.y
               + _Skin[idx.z] * w.z + _Skin[idx.w] * w.w;
    pos = mul(m, float4(pos, 1.0)).xyz;
    nrm = normalize(mul((float3x3)m, nrm));   // exact for rotation and even scale
}
```
## mistakes
- Weights that don't add up to 1 :: The vertex drifts towards the origin as the character moves away from it. Normalize the weights after painting.
- Using the skinned position for noise or gradients :: The pattern swims. Bake the rest position.
- Forgetting the bind pose :: The mesh is transformed twice and explodes when the first frame is drawn.
## exercise num | Blend two bones
Bone A carries a vertex to x = 2, bone B to x = 6. The weights are 0.75 and 0.25. What is the final x?
answer: 0.75*2+0.25*6
trap: 4 :: That would be equal weights.
because: $1.5 + 1.5 = 3$, closer to bone A.
hint: Multiply each result by its weight and add.
## exercise num | The pinch
A forearm twists by 120° over one joint with equal weights. What share of its radius is left at the joint?
answer: cos(radians(60))
trap: cos(radians(120)) :: Use half of the angle.
because: $\cos60° = 0.5$. Spreading the twist over two helper bones leaves 87% at each.
hint: r' = r × cos(θ/2)
## exercise mcq | The sliding frost
Frost on your character is drawn with noise at `Position (Object)`. The pattern crawls over the arms when they move. What do you do?
- [x] Sample the noise at a rest position baked into a UV channel :: Rest positions are attached to the vertices and never change.
- [ ] Sample it in world space :: It would crawl even more.
- [ ] Use the normal instead of the position :: Normals are skinned too.
hint: What does Position (Object) contain after skinning?
## check
? What does the inverse bind pose do?
- [x] Takes a vertex from mesh space into the bone's own space :: Then the current bone matrix can carry it along.
- [ ] Resets the character to its T-pose :: No pose is changed.
- [ ] Inverts the weights :: Weights are unrelated.
? Why does linear blending shrink a twisted joint?
- [x] It averages positions along a straight line instead of an arc :: The chord lies inside the circle.
- [ ] The weights add up to less than 1 :: They add up to exactly 1.
- [ ] There are too few bones :: More bones hide it by making each angle smaller, but the cause is the straight average.
