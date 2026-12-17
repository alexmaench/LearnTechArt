# cross-product | Cross product and surface frames
path: 3
minutes: 15
topics: Cross product; Normal vectors; Tangent and bitangent vectors
prereqs: dot-product
demo: cross3d
## what
The **cross product** takes two 3D vectors and returns a third that is perpendicular to both. Its length is the area of the parallelogram they span.

A **normal** is the unit vector that sticks straight out of a surface. A **tangent** lies in the surface along the U direction, and the **bitangent** lies in it along V.
## why
Whenever an effect has to sit on, grow from or wrap around a surface, you need a complete set of axes there: which way is out, which way is sideways, which way is up the surface. Decals, impact discs, ribbons, billboards and normal maps all build that frame with cross products.
## intuition
Point your left thumb along A and your left index finger along B. In Unity your middle finger, held at a right angle to both, points along A × B. (Unity is left-handed; many textbooks use the right hand.)

Two sticks crossing on a table define the table. The cross product gives the table's "up". If the sticks line up, they define no table, and the answer is zero.
## math
$$\mathbf a\times\mathbf b = (a_yb_z - a_zb_y,\;\; a_zb_x - a_xb_z,\;\; a_xb_y - a_yb_x)$$

**Length**: $\lVert\mathbf a\times\mathbf b\rVert = \lVert\mathbf a\rVert\lVert\mathbf b\rVert\sin\theta$. Dot measures agreement with cosine, cross measures disagreement with sine.

**Order matters**: $\mathbf b\times\mathbf a = -(\mathbf a\times\mathbf b)$.

**Triangle normal**: for corners $P_0, P_1, P_2$, use $(P_1-P_0)\times(P_2-P_0)$ and normalize. Half its length is the triangle's area.

**Building a frame from a normal alone**: pick any helper direction that is not parallel to $\mathbf N$, then

$$\mathbf T = \mathrm{normalize}(\mathbf H\times\mathbf N),\qquad \mathbf B = \mathbf N\times\mathbf T$$

B needs no normalizing: N and T are perpendicular unit vectors, so the sine is 1.
## formula
$$\lVert\mathbf a\times\mathbf b\rVert = \lVert\mathbf a\rVert\,\lVert\mathbf b\rVert\sin\theta$$
- $\mathbf a\times\mathbf b$ = perpendicular to both inputs
- $\theta$ = angle between them; at 0° or 180° the result is the zero vector
$$\mathbf B = (\mathbf N\times\mathbf T)\; w$$
- $\mathbf N$ = surface normal
- $\mathbf T$ = tangent, along increasing U
- $\mathbf B$ = bitangent, along increasing V
- $w$ = +1 or -1, stored in `tangentOS.w`, flips the frame on mirrored UVs
## try
- Push the angle to 0° or 180°. The blue arrow shrinks to nothing: no plane, no normal.
- Go past 90°. The area falls again although the vectors point further apart.
- Switch to the orthonormal frame and tilt the surface. All three axes stay at right angles and unit length.
## application: Impact decals that line up
A bullet hole only needs the normal: align its forward axis and spin it at random. A slash mark also needs a direction **in** the surface. Take the sword's swing direction, remove the part along the normal, and use it as the tangent. The bitangent follows from a cross product, and the slash now runs along the swing on walls, floors and ramps alike.

This projection-plus-cross recipe is called Gram-Schmidt, and it is how every stable "look at" matrix is built.
## unity
Place an impact effect aligned with a surface and with the hit direction.
```csharp
static Quaternion AlignToSurface(Vector3 normal, Vector3 travel)
{
    Vector3 forward = Vector3.ProjectOnPlane(travel, normal);      // travel, flattened
    if (forward.sqrMagnitude < 1e-6f)                              // head-on hit: any will do
        forward = Vector3.Cross(normal, Mathf.Abs(normal.x) < 0.9f ? Vector3.right : Vector3.up);
    return Quaternion.LookRotation(forward, normal);               // z along travel, y along normal
}
```
## graph
Shader Graph can give you all three axes; you need the maths when you change them.
> Normal Vector(World) > Cross Product(Tangent Vector World) > out: bitangent
> DDX(Position) > Cross Product(DDY Position) > Normalize > out: flat face normal
## hlsl
Frame from a normal, for decals and ribbons with no tangents in the mesh.
```hlsl
void FrameFromNormal(float3 N, out float3 T, out float3 B)
{
    // Any helper works as long as it is not parallel to N
    float3 H = abs(N.y) < 0.99 ? float3(0, 1, 0) : float3(1, 0, 0);
    T = normalize(cross(H, N));
    B = cross(N, T);
}

// Camera-facing ribbon: width runs across both the curve and the view direction
float3 side = normalize(cross(curveTangentWS, viewDirWS));
positionWS += side * (uv.y - 0.5) * _Width;
```
## mistakes
- Using a fixed helper vector everywhere :: When the normal lines up with it, the result is zero and the effect vanishes or flickers. Switch helpers near parallel.
- Swapping the two inputs :: The normal flips, and lighting or culling turns inside out.
- Forgetting the sign in `tangent.w` :: On mirrored UVs the bitangent points the wrong way and normal maps look inverted on one half of the character.
## exercise num | Area from two edges
Two edges of a triangle are (4, 0, 0) and (0, 3, 0). What is the triangle's area?
answer: 12/2
trap: 12 :: That is the parallelogram. A triangle is half of it.
because: The cross product is $(0, 0, 12)$, length 12, and half of it is 6.
hint: The cross product's length is the parallelogram's area.
## exercise mcq | Find the perpendicular
In Unity's axes, what is `cross((1,0,0), (0,1,0))`?
- [x] (0, 0, 1) :: The z component is $1\cdot1 - 0\cdot0 = 1$. In Unity's left-handed world that points forward.
- [ ] (0, 0, -1) :: That is the result with the inputs swapped.
- [ ] (1, 1, 0) :: That is the sum, which lies in the same plane instead of sticking out of it.
hint: Use the formula. Only the last component has a product that is not zero.
## exercise bug | Ribbon disappears
The ribbon should face the camera. It vanishes whenever the curve points at the viewer, and its width changes with the angle.
```hlsl
float3 view = normalize(_WorldSpaceCameraPos - positionWS);
float3 side = cross(curveTangentWS, view);
positionWS += side * (uv.y - 0.5) * _Width;
```
bug: 2
because: The length of a cross product is the sine of the angle, so the width shrinks as the curve turns towards you. Normalizing fixes the width. The exact head-on case still needs a fallback helper vector.
fix: float3 side = normalize(cross(curveTangentWS, view));
hint: How long is a cross product when the two vectors are nearly parallel?
## check
? What does a cross product of length 0 tell you?
- [x] The vectors are parallel, or one of them is zero :: sin 0° = 0: there is no plane between them.
- [ ] They are perpendicular :: Then the length is at its largest.
- [ ] They are both unit vectors :: Unit vectors give the sine of their angle.
? You have N and T, unit and perpendicular. How do you get the third axis?
- [x] `cross(N, T)` :: It is already unit length.
- [ ] `N + T` :: That lies between them, at 45°.
- [ ] `dot(N, T)` :: That is a single number, 0 here.
