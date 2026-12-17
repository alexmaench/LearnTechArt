# matrices | Matrices as a new set of axes
path: 4
minutes: 16
topics: Matrices; Matrix multiplication; Identity matrices; Basis vectors
prereqs: vectors-intro; polar-rotation
demo: matrix2d
## what
A **matrix** is a grid of numbers that transforms vectors. The plain way to read one: its **columns are the new axes**. Column 1 is where the x arrow lands, column 2 where the y arrow lands.

Those arrows are the **basis vectors**. The **identity matrix** leaves them where they were, so it changes nothing.
## why
Every object's Transform, every bone and every camera is a matrix. When you know that the columns are axes, you can read a matrix in the debugger, build one that aligns an effect to a surface, and spot a mirrored or squashed object at a glance.
## intuition
Give directions on a tilted map: "2 steps along **this** arrow, 3 steps along **that** one." The numbers 2 and 3 stay the same. Change the arrows and you arrive somewhere else.

A matrix is those two arrows. Multiplying a vector by it follows the vector's numbers along the new arrows. Draw a whole grid this way and you see it rotate, stretch or shear as one piece. Straight lines stay straight and the origin stays put.
## math
$$\begin{pmatrix}a&b\\c&d\end{pmatrix}\begin{pmatrix}x\\y\end{pmatrix} = x\begin{pmatrix}a\\c\end{pmatrix} + y\begin{pmatrix}b\\d\end{pmatrix} = \begin{pmatrix}ax+by\\cx+dy\end{pmatrix}$$

The middle form is the meaning, the right form is the calculation: each row dotted with the vector.

**Multiplying matrices** chains transformations. $AB$ means "do $B$ first, then $A$", since the vector sits on the right. Order matters: rotating then stretching differs from stretching then rotating.

**Determinant** $ad - bc$: how much area is scaled. 2 doubles it, 0 flattens everything onto a line, negative means mirrored, which is when triangles turn inside out.

**Rotation matrices** have perpendicular unit columns. Their inverse is simply the transpose: swap rows and columns.
## formula
$$\mathbf v' = M\,\mathbf v = v_x\,\hat{\mathbf x}' + v_y\,\hat{\mathbf y}'$$
- $M$ = matrix whose columns are $\hat{\mathbf x}'$ and $\hat{\mathbf y}'$
- $\mathbf v$ = input vector, read as amounts along each axis
- $\hat{\mathbf x}',\hat{\mathbf y}'$ = the new basis vectors
$$\det M = ad - bc$$
- $\det M$ = signed area scale; 0 means no way back
## try
- Make the two arrows perpendicular and of length 1. You have a pure rotation, and the determinant reads 1.
- Drag the green arrow across the red one. The shape turns coral: it is mirrored.
- Line the arrows up. The shape collapses to a line and the inverse disappears.
## application: Aligning a quad to a hit
You have a hit normal and want a flat scorch quad on the surface. Build the matrix from its meaning: column x is the tangent, column y is the normal, column z is the bitangent. Every vertex (x, y, z) becomes `T*x + N*y + B*z`.

No angles, no Euler order, no gimbal problems. Artists who think "I need to find the rotation" end up fighting quaternions. Think "where should each axis go?" and write it down.
## unity
Set the columns directly. `SetColumn` follows the same convention as this lesson.
```csharp
static Matrix4x4 SurfaceFrame(Vector3 point, Vector3 normal, Vector3 tangent)
{
    Vector3 t = Vector3.ProjectOnPlane(tangent, normal).normalized;
    Vector3 b = Vector3.Cross(t, normal);
    Matrix4x4 m = Matrix4x4.identity;
    m.SetColumn(0, t);                                        // where x goes
    m.SetColumn(1, normal);                                   // where y goes
    m.SetColumn(2, b);                                        // where z goes
    m.SetColumn(3, new Vector4(point.x, point.y, point.z, 1)); // where the origin goes
    return m;
}
```
## graph
Matrix Construction takes rows or columns: check its dropdown.
> Matrix Construction(Column: T, N, B) > Multiply(Position) > out: aligned position
> UV > Subtract(.5) > Multiply(Matrix 2x2) > Add(.5) > out: rotated, scaled or sheared UV
## hlsl
HLSL fills `float2x2` row by row, so the columns you read on paper go in crosswise.
```hlsl run
float4 frag(float2 uv)
{
    float a = _Time.y * 0.5;
    float2 xAxis = float2(cos(a), sin(a));                    // where x lands
    float2 yAxis = float2(-0.6 * sin(a), 1.2);                // where y lands: shear and stretch
    float2x2 M = float2x2(xAxis.x, yAxis.x,
                          xAxis.y, yAxis.y);
    float det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    float2x2 inv = float2x2(yAxis.y, -yAxis.x, -xAxis.y, xAxis.x) / det;
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0) * 6.0;
    float2 g = mul(inv, p);                                   // screen back to grid coordinates
    float2 l = abs(frac(g - 0.5) - 0.5) / fwidth(g);
    float grid = 1.0 - saturate(min(l.x, l.y) - 0.3);
    float unit = step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0);
    return float4(grid * float3(0.4, 0.35, 0.8) + unit * float3(0.1, 0.4, 0.55) + 0.05, 1.0);
}
```
## mistakes
- Reading the order left to right :: In `mul(A, mul(B, v))`, B acts first. The matrix closest to the vector wins.
- Confusing rows and columns when typing a matrix :: A rotation that goes the wrong way is usually a transposed matrix. Swap the two off-diagonal terms.
- Ignoring a negative determinant :: A scale of -1 on one axis flips triangle winding, so the mesh is culled inside out.
## exercise num | Apply a matrix
The x axis lands at (2, 1) and the y axis at (-1, 3). Where does the point (2, 1) go? Give its **y** value.
answer: 2*1+1*3
trap: 3 :: That is the x value: 2 × 2 + 1 × (-1) = 3.
because: $2\,(2,1) + 1\,(-1,3) = (3, 5)$.
hint: Walk 2 steps along the first arrow, then 1 along the second.
## exercise mcq | Read the matrix
What does $\begin{pmatrix}0 & -1\\ 1 & 0\end{pmatrix}$ do?
- [x] Rotates by 90° counter-clockwise :: Column 1 sends x to (0, 1), straight up. Column 2 sends y to (-1, 0), left.
- [ ] Mirrors left and right :: A mirror has a negative determinant. Here it is $0\cdot0 - (-1)\cdot1 = 1$.
- [ ] Swaps x and y :: That would have both off-diagonal terms positive.
hint: Read the columns: where does (1, 0) land?
## exercise place | Drag the y axis
A matrix has its x axis at (1, 0). Drag the point to where the **y axis** must land so the shape is mirrored upside down and stretched to double height.
draw: vec 0 0 1 0 x x̂
draw: vec 0 0 0 1 mute old ŷ
start: 1 1
target: 0 -2
view: -4 4 -3 2
because: The columns are $(1, 0)$ and $(0, -2)$. The determinant is $-2$: mirrored, with twice the area.
hint: Where should a point that was 1 unit up end?
## check
? What are the columns of a transformation matrix?
- [x] Where the original axes land :: Read a matrix as a list of arrows.
- [ ] Rotation angles around x, y and z :: Angles have to be turned into axes first.
- [ ] The rows of its inverse :: That holds only for pure rotations.
? `M = A * B` is applied to a vector on the right. What happens first?
- [x] B :: It touches the vector first.
- [ ] A :: It sits further from the vector.
- [ ] Both at once, order is irrelevant :: Swapping them generally gives a different result.
