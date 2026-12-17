# transforms | Translate, rotate, scale and the fourth number
path: 4
minutes: 16
topics: Translation matrices; Rotation matrices; Scaling matrices; Transformation matrices; Homogeneous coordinates; Spatial transformations
prereqs: matrices
demo: trs
## what
A **transformation matrix** combines scale, rotation and translation. A 3×3 matrix cannot translate, since it always keeps the origin in place. Adding one dimension solves that: **homogeneous coordinates** store a position as $(x, y, z, 1)$ and a direction as $(x, y, z, 0)$.
## why
Unity stores every Transform as Translate × Rotate × Scale. Parents, bones and instanced meshes multiply these together. Knowing the order explains why a child shears when its parent is scaled unevenly, and why a direction must never be transformed like a position.
## intuition
Put a sticker on a ruler at 10 cm. Spin the ruler about its zero mark and the sticker sweeps a big arc. Now slide the ruler back so the sticker sits at zero, spin, and the sticker turns on the spot. Same two moves, different order, different result.

The fourth number is a switch for translation. Positions have it on (1) and get moved. Directions have it off (0): "north" stays north when you move house.
## math
In 2D with the extra coordinate:

$$T = \begin{pmatrix}1&0&t_x\\0&1&t_y\\0&0&1\end{pmatrix}\quad R = \begin{pmatrix}\cos\theta&-\sin\theta&0\\ \sin\theta&\cos\theta&0\\0&0&1\end{pmatrix}\quad S = \begin{pmatrix}s_x&0&0\\0&s_y&0\\0&0&1\end{pmatrix}$$

Multiply $T$ by $(x, y, 1)$: the last column is multiplied by 1 and gets added. With $(x, y, 0)$ it vanishes.

$M = T\,R\,S$ applies scale first, in the object's own axes, then rotation, then translation. This order keeps the three controls independent: changing the rotation never moves the pivot.

**Uneven scale and normals.** Squash a sphere flat and its normals must lean the other way to stay perpendicular. Normals transform with the **inverse transpose**, $(M^{-1})^{\mathsf T}$. For rotations and even scales this equals the plain matrix, up to length.
## formula
$$M = T\,R\,S,\qquad \begin{pmatrix}\mathbf p'\\1\end{pmatrix} = M\begin{pmatrix}\mathbf p\\1\end{pmatrix}$$
- $S$ = scale, applied first, along the object's own axes
- $R$ = rotation about the pivot
- $T$ = translation, applied last
- $w$ = fourth component: 1 for positions, 0 for directions
$$\mathbf n' = \mathrm{normalize}\big((M^{-1})^{\mathsf T}\,\mathbf n\big)$$
- $\mathbf n$ = normal. Needed only when the scale is uneven
## try
- With T·R·S, sweep the rotation. The pivot stays put.
- Switch to R·T·S and sweep again: now it orbits the world origin. Useful, when you want an orbit.
- With S·R·T, set scale x and y apart and rotate. The shape shears: this is a child under an unevenly scaled parent.
## application: Vertex animation that respects the pivot
Coins, leaves and shards in a single mesh can each spin around their own centre without any bones. Bake each piece's pivot into a UV channel. In the vertex shader: subtract the pivot, rotate, add it back. That is $T\,R\,T^{-1}$, the same trick as rotating UVs around 0.5.

A thousand spinning shards then cost one draw call. Add `age * velocity` to the last translation and you have a shatter effect.
## unity
Compose a matrix for GPU instancing, and treat points and directions correctly.
```csharp
Matrix4x4 m = Matrix4x4.TRS(position, rotation, scale);       // T * R * S

Vector3 worldPoint  = m.MultiplyPoint3x4(localPoint);         // w = 1: translated
Vector3 worldVector = m.MultiplyVector(localDirection);       // w = 0: not translated
Vector3 worldNormal = m.inverse.transpose.MultiplyVector(localNormal).normalized;

Graphics.RenderMeshInstanced(new RenderParams(material), mesh, 0, matrices);
```
## graph
The Transform node has a Type setting: Position, Direction or Normal. It picks w = 1, w = 0 or the inverse transpose.
> Position(Object) > Subtract(pivot) > Rotate About Axis(angle) > Add(pivot) > out: spin in place
> Normal Vector(Object) > Transform(Object to World, Normal) > out: correct world normal
## hlsl
Position, direction and normal each have their own function in URP.
```hlsl
float3 positionWS = TransformObjectToWorld(positionOS);        // w = 1
float3 directionWS = TransformObjectToWorldDir(directionOS);   // w = 0, normalized
float3 normalWS = TransformObjectToWorldNormal(normalOS);      // inverse transpose

// Spin a shard about its own pivot, stored in UV2 and UV3
float s = sin(_Angle), c = cos(_Angle);
float3 q = positionOS - pivot;                                 // pivot to zero
q.xz = mul(float2x2(c, -s, s, c), q.xz);
positionOS = q + pivot;                                        // and back
```
## mistakes
- Transforming a direction as a position :: The object's location leaks into it, so the effect works at the origin and breaks elsewhere.
- Scaling a parent unevenly and rotating the child :: The result is a shear that no Transform can represent. Keep uneven scale on the leaf mesh.
- Using the object matrix for normals under uneven scale :: Lighting tilts. Use the Normal type, or the inverse transpose.
## exercise mcq | Why does it orbit?
Your rotating pickup circles the world origin instead of spinning in place. The code does `mul(R, mul(T, p))`. What is wrong?
- [x] It translates first, then rotates about the origin :: The matrix next to the vector acts first. Use `mul(T, mul(R, p))`.
- [ ] The rotation angle is in degrees :: That gives a wrong angle, not an orbit.
- [ ] The scale is missing :: A missing scale is just a scale of 1.
hint: Which matrix touches `p` first?
hint: A rotation matrix always turns around (0, 0, 0).
## exercise num | Follow the order
A point at (1, 0) is scaled by 2, then rotated by 90° counter-clockwise, then translated by (3, 1). What is its final **y**?
answer: 2+1
trap: 1 :: After the rotation the point sits at (0, 2), so there is some y to keep.
trap: 2 :: Do not forget the translation.
because: $(1,0)\to(2,0)\to(0,2)\to(3,3)$.
hint: Go one step at a time and write each position down.
## exercise bug | Wind that depends on position
The grass sways correctly near the world origin, but stretches wildly far away from it.
```hlsl
float3 windOS = float3(0.2, 0.0, 0.0) * mask;
float3 windWS = mul(UNITY_MATRIX_M, float4(windOS, 1.0)).xyz;
float3 posWS = TransformObjectToWorld(positionOS);
posWS += windWS * sin(_Time.y);
```
bug: 2
because: Wind is an offset, so it needs w = 0. With w = 1 the object's world position is added to it and then multiplied by the sine.
fix: float3 windWS = mul(UNITY_MATRIX_M, float4(windOS, 0.0)).xyz;
hint: Is wind a place or a direction?
## check
? What does w = 0 do in a 4×4 multiplication?
- [x] Switches translation off :: The translation column is multiplied by 0.
- [ ] Scales the vector to zero :: x, y and z are still rotated and scaled.
- [ ] Marks the vector as normalized :: Length is not affected by w.
? In `T * R * S`, which happens first to the vertex?
- [x] Scale :: It is nearest the vector.
- [ ] Translation :: It is last, which keeps the pivot where you placed it.
- [ ] Rotation :: It sits in the middle.
