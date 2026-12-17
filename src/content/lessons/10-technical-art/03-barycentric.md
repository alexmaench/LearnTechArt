# barycentric | Triangles and barycentric coordinates
path: 10
minutes: 13
topics: Triangle mathematics; Barycentric coordinates
prereqs: cross-product; lerp-remap
demo: barycentric
## what
**Barycentric coordinates** describe a point in a triangle as a mix of its three corners: $\mathbf P = \alpha\mathbf A+\beta\mathbf B+\gamma\mathbf C$, where the three weights add up to 1.

The GPU computes them for every pixel it fills. They are how UVs, normals and colours get from vertices to fragments.
## why
Everything on screen is made of triangles. With barycentrics you can spawn particles evenly over a mesh, draw wireframes in a shader, find the UV at a raycast hit, and understand why a gradient breaks along the diagonal of a quad.
## intuition
Hang a weight on each corner of a triangular tray. The point where it balances is the weighted average. All of the weight on A: the point is A. Equal weights: the middle. Nothing on C: somewhere on the edge AB.

So the three numbers are percentages of ownership. This is a lerp with three ends. A negative percentage means you are outside the tray.
## math
**By area**: the weight of a corner is the area of the sub-triangle **opposite** to it, divided by the whole.

$$\alpha = \frac{\text{area}(PBC)}{\text{area}(ABC)}$$

Areas come from cross products, whose sign tells you on which side P lies. Inside means all three are positive.

**Interpolating** any attribute: $u = \alpha u_A+\beta u_B+\gamma u_C$.

**A random point in a triangle**: take two random numbers and fold.

$$\text{if } u+v>1:\; u=1-u,\;v=1-v,\qquad \mathbf P=\mathbf A+u(\mathbf B-\mathbf A)+v(\mathbf C-\mathbf A)$$

This fills a parallelogram and folds the outer half back in, so it stays uniform.

**Evenly over a mesh**: first choose a triangle with a probability proportional to its area. Otherwise, dense regions get too many particles.

**Distance to the edge**: each weight falls linearly to 0 at the opposite edge, so `min(α, β, γ)` is a map of closeness to the border: a wireframe.

**Perspective**: the GPU divides by w when interpolating, which keeps textures from swimming on tilted triangles.
## formula
$$\mathbf P=\alpha\mathbf A+\beta\mathbf B+\gamma\mathbf C,\qquad\alpha+\beta+\gamma=1$$
- $\alpha,\beta,\gamma$ = weights of the corners
- $\mathbf A,\mathbf B,\mathbf C$ = corners, or any data stored at them
$$\text{area}=\tfrac12\lVert(\mathbf B-\mathbf A)\times(\mathbf C-\mathbf A)\rVert$$
- $\text{area}$ = of the triangle; 0 for a degenerate one
## try
- Drag P onto a corner, then onto an edge. Watch which weights reach 0.
- Pull P out of the triangle: exactly the weight of the opposite corner goes negative.
- Flatten the triangle into a line. There are no coordinates left, which is why tools must remove degenerate triangles.
## application: Wireframe dissolve
Store (1,0,0), (0,1,0), (0,0,1) in the vertex colours of each triangle (its vertices must not be shared). In the shader, `min(r, g, b)` is the closeness to an edge, and `fwidth` gives lines of constant width.

Now animate the line width from thin to full while the fill fades: the object turns into a hologram, triangle by triangle. Add `hash(triangleId)` as a delay and triangles light up at random. Combined with displacement along face normals, that is the "digital reconstruct" spawn effect.
## unity
Even points over a mesh, and the UV at a hit.
```csharp
static Vector3 RandomPoint(Vector3 a, Vector3 b, Vector3 c)
{
    float u = Random.value, v = Random.value;
    if (u + v > 1f) { u = 1f - u; v = 1f - v; }          // fold back inside
    return a + u * (b - a) + v * (c - a);
}

// Any vertex data at a raycast hit, here a painted vertex colour
static Color ColorAt(RaycastHit hit, Mesh mesh)          // needs a MeshCollider
{
    int i = hit.triangleIndex * 3;
    int[] t = mesh.triangles;
    Color[] col = mesh.colors;
    Vector3 w = hit.barycentricCoordinate;
    return col[t[i]] * w.x + col[t[i + 1]] * w.y + col[t[i + 2]] * w.z;
}
```
## graph
With barycentric weights baked in the vertex colours:
> Vertex Color > Split > Minimum(R, G, B) > out: m
> m > Smoothstep(0, DDXY(m) × width) > One Minus > out: wireframe
## hlsl
Barycentric weights from scratch, for colours and a wireframe.
```hlsl run
float cross2(float2 a, float2 b) { return a.x * b.y - a.y * b.x; }

float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float2 A = float2(-0.45, -0.32), B = float2(0.45, -0.28), C = float2(0.15 * sin(_Time.y), 0.38);
    float area = cross2(B - A, C - A);
    float3 w = float3(cross2(B - p, C - p), cross2(C - p, A - p), cross2(A - p, B - p)) / area;
    float m = min(w.x, min(w.y, w.z));
    if (m < 0.0) return float4(0.05, 0.05, 0.07, 1.0);          // outside
    float3 col = w.x * float3(1.0, 0.45, 0.4) + w.y * float3(0.2, 0.85, 0.9) + w.z * float3(0.65, 0.5, 1.0);
    float px = m / fwidth(m);                                    // distance to an edge in pixels
    return float4(lerp(float3(1.0, 1.0, 1.0), col * 0.7, smoothstep(1.5, 3.0, px)), 1.0);
}
```
## mistakes
- Choosing triangles at random without regard to area :: A face with many small triangles gets most of the particles. Weight by area.
- Three random numbers, normalized :: They sum to 1, but crowd the middle. Use the folding method.
- Baking barycentrics on shared vertices :: One vertex cannot be "corner A" for one triangle and "corner B" for its neighbour. Split the vertices first.
## exercise num | Third weight
A hit has α = 0.2 and β = 0.5. What is γ?
answer: 0.3
because: The weights always add up to 1. So two numbers are enough, and GPUs store only two.
trap: 0.7 :: That is the sum of the first two.
hint: They add up to 1.
## exercise num | Interpolated heat
The corners store temperatures 100, 40 and 0. What is the temperature at α = 0.5, β = 0.25, γ = 0.25?
answer: 0.5*100+0.25*40
because: $50 + 10 + 0 = 60$.
trap: 46.67 :: That is the plain average. Use the weights.
hint: Multiply each value by its weight and add.
## exercise place | Find the centre of mass
Drag the point to where all three weights are equal to ⅓.
draw: dot -3 -1 0 0 hot A
draw: dot 3 -1 0 0 a B
draw: dot 0 3.5 0 0 b C
draw: line -3 -1 3 -1 mute
draw: line 3 -1 0 3.5 mute
draw: line 0 3.5 -3 -1 mute
start: -1.5 1.5
target: 0 0.5
view: -4 4 -2 4
because: The average of the corners: $x = 0$, $y = (-1-1+3.5)/3 = 0.5$.
hint: With equal weights, the point is the average of the corners.
## check
? One weight is exactly 0. Where is the point?
- [x] On the edge opposite that corner :: The corner contributes nothing.
- [ ] At that corner :: Then its weight would be 1.
- [ ] Outside :: That needs a negative weight.
? Why do UV gradients sometimes break along a quad's diagonal?
- [x] The quad is two triangles, each interpolated on its own :: Each knows only three of the four corners.
- [ ] The texture is compressed :: That gives blocks, not a diagonal.
- [ ] The normals are wrong :: UVs don't depend on normals.
