# spaces | From object space to the screen
path: 4
minutes: 18
topics: Local, world, view and clip space; Transformations between coordinate spaces; Inverse matrices; Coordinate spaces
prereqs: transforms
demo: spaces
## what
A vertex travels through a chain of **coordinate spaces**. **Object** (local) space is the mesh as modelled. **World** space is the scene. **View** space has the camera at zero. **Clip** space is squeezed so that the visible volume is easy to test, and dividing it by w gives **NDC**, then pixels.

An **inverse matrix** undoes a matrix, so it takes you back one step in the chain.
## why
Each effect has a natural space. Dissolving along an object's height wants object space. Fog on the ground wants world space. Outlines of constant width want clip space. Choosing the wrong one produces the classics: noise that swims when the object moves, or a gradient that rotates with the prop.
## intuition
Think of postal addresses. "Second drawer, left side" (object) makes sense inside one desk. "Room 12, by the window" (world) works for the building. "Two metres in front of me" (view) depends on who is asking. All three describe the same pen.

Matrices translate between address styles. To go the other way, use the inverse: the return ticket.
## math
$$\mathbf p_{\text{clip}} = P\,V\,M\,\mathbf p_{\text{object}}$$

Read right to left. $M$ places the object in the world, $V$ brings the world in front of the camera, $P$ applies the lens.

$V$ is the **inverse** of the camera's own transform. Moving the camera right is the same picture as moving the world left.

**Inverse**: $M^{-1}M = I$. For 2×2:

$$\begin{pmatrix}a&b\\c&d\end{pmatrix}^{-1} = \frac{1}{ad-bc}\begin{pmatrix}d&-b\\-c&a\end{pmatrix}$$

It exists only if the determinant is not zero: once something is flattened, you cannot know what it looked like.

**Perspective** comes from the last step. Clip w holds the distance in front of the camera. Dividing x and y by it makes far things small. Anything with $|x| > w$ or $|y| > w$ is off screen.
## formula
$$\mathbf p_{\text{NDC}} = \frac{\mathbf p_{\text{clip}}.xyz}{\mathbf p_{\text{clip}}.w},\qquad \mathbf p_{\text{clip}} = P V M\,(\mathbf p_{\text{object}},1)$$
- $M$ = object to world: the Transform
- $V$ = world to view: inverse of the camera's transform
- $P$ = projection: field of view, aspect, near and far planes
- $w$ = distance in front of the camera, for a perspective lens
$$(AB)^{-1} = B^{-1}A^{-1}$$
- $A, B$ = matrices. To undo socks then shoes, take off shoes then socks
## try
- Rotate the object. Object space never changes, every later space does.
- Move the camera back. World stays, view z grows, and the pixel drifts towards the centre: that is the divide by w.
- Widen the field of view, then bring the camera closer until the cube has the same size. That is a dolly zoom.
## application: Noise that stays put
A shield made with 3D noise sampled at world position boils when the character runs, because the surface moves through the noise field. Sample in object space and it sticks to the mesh. For ground fog you want the opposite: world space, so the mist stays while characters wade through it.

A hybrid is often the right answer: object-space position multiplied by the object's world scale, so the pattern sticks but keeps the same density on big and small shields.
## unity
The C# names for the same trips.
```csharp
Vector3 world = transform.TransformPoint(localPoint);             // object -> world
Vector3 local = transform.InverseTransformPoint(world);           // world  -> object
Vector3 view  = cam.worldToCameraMatrix.MultiplyPoint(world);     // looks down -z
Vector3 vp    = cam.WorldToViewportPoint(world);                  // 0..1, z = metres in front

// A world-space hit, handed to the shield's object-space shader
shield.material.SetVector("_HitOS", shield.transform.InverseTransformPoint(hit.point));
```
## graph
Position and Normal nodes have a Space dropdown. The Transform node converts anything else.
> Position(Object) > Split > Remap(min height, max height, 0, 1) > out: dissolve along the object
> Position(World) > Multiply(scale) > Gradient Noise > out: noise fixed to the scene
> Position(World) > Subtract(Object Position) > out: world axes, object origin
## hlsl
Each helper is one link of the chain.
```hlsl
float3 ws = TransformObjectToWorld(positionOS);
float3 vs = TransformWorldToView(ws);          // camera at zero, looking down -z
float4 cs = TransformWViewToHClip(vs);
float3 back = TransformWorldToObject(ws);      // inverse matrix: equals positionOS again

// Constant-width outline: push along the normal in clip space
float3 nCS = mul((float3x3)UNITY_MATRIX_VP, TransformObjectToWorldNormal(normalOS));
float2 dir = normalize(nCS.xy) / _ScreenParams.xy * 2.0;   // one pixel
cs.xy += dir * _Pixels * cs.w;                 // times w cancels the later divide
```
## mistakes
- Mixing spaces in one calculation :: Name variables with their space: `positionWS`, `normalOS`, `viewDirWS`. If suffixes differ, you must convert first.
- Assuming view space looks down +z :: Unity's view matrix follows OpenGL: visible points have **negative** z in view space.
- Inverting matrices per pixel :: Unity already provides the inverses. Use them, or invert once on the CPU.
## exercise mcq | Pick the space
A lava rock should glow in its cracks with 3D noise. The rock tumbles, and the cracks must stay on its surface. Where do you sample the noise?
- [x] Object space :: Object positions are fixed to the mesh, whatever its motion.
- [ ] World space :: The rock would move through the noise and the cracks would crawl over it.
- [ ] Screen space :: The cracks would stick to the monitor instead.
hint: In which space does a vertex of the rock keep the same coordinates while it tumbles?
## exercise num | Perspective divide
A vertex has clip-space position (3, 1, 4, 6). What is its NDC x?
answer: 3/6
trap: 3 :: Clip space is before the divide. Divide x by w.
trap: 0.75 :: You divided by z. The divisor is w, the last component.
because: $3/6 = 0.5$: halfway between the centre and the right edge.
hint: NDC = xyz / w.
## exercise bug | The camera matrix
You build a view matrix by hand for a custom render pass. Everything moves in the same direction as the camera instead of the opposite one.
```csharp
Matrix4x4 camToWorld = Matrix4x4.TRS(cam.position, cam.rotation, Vector3.one);
Matrix4x4 view = camToWorld;
view.SetRow(2, -view.GetRow(2));   // Unity's view space looks down -z
cmd.SetViewProjectionMatrices(view, projection);
```
bug: 2
because: The camera's transform takes view coordinates to the world. The view matrix must go from world to view, which is its inverse.
fix: Matrix4x4 view = camToWorld.inverse;
hint: Read the name in line 1 aloud. Which direction do you need?
## check
? Where do you sample noise so fog stays still while the camera moves?
- [x] World space :: Those coordinates do not depend on the camera or the object.
- [ ] View space :: It moves with the camera.
- [ ] Clip space :: Also depends on the camera.
? What is the view matrix?
- [x] The inverse of the camera's object-to-world matrix :: It moves the world into the camera's own coordinates.
- [ ] The camera's transform :: That goes the other way.
- [ ] The lens settings :: Those are in the projection matrix.
