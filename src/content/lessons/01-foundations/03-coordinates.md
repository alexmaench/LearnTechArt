# coordinates | Coordinates, ratios and aspect
path: 1
minutes: 13
topics: Coordinate systems; Cartesian coordinates; Ratios and proportions
prereqs: expressions
demo: coords
## what
A **coordinate system** is an agreement: where zero is, which way each axis points, and how long one unit is. **Cartesian** coordinates use perpendicular axes, so a point is a list of distances along them: $(x, y)$.

A **ratio** compares two sizes by division. Aspect ratio is width divided by height.
## why
The same pixel is (0.75, 0.5) in UV, (0.5, 0) when centred, and (1440, 540) on a full HD screen. Shaders convert between these constantly. Most "my circle is an egg" and "it scales from the corner" problems are coordinate problems.
## intuition
Coordinates are addresses, and you can rewrite the address book. UV space puts zero in the bottom left corner, which is handy for textures. But effects usually grow from the middle, so we move zero to the centre by subtracting 0.5.

Now imagine drawing a circle on a rubber sheet and stretching the sheet to 16:9. UVs do this: 0 to 1 covers 1920 pixels across but only 1080 up. One unit of U is longer than one unit of V. To get a round circle, scale x by the aspect ratio so that a unit is the same length both ways.
## math
**Changing origin**: subtract the new origin. $p' = p - c$.

**Changing unit**: multiply by how many new units fit in an old one. UV to pixels is $\text{pixel} = uv \times \text{resolution}$.

Put together, UV to centred, square coordinates:

$$p = (uv - 0.5) \times \left(\tfrac{w}{h},\; 1\right)$$

Now $p_y$ spans $-0.5$ to $0.5$ and $p_x$ spans $\pm\tfrac12\tfrac wh$, about $\pm 0.89$ on a 16:9 screen.

**Proportion**: two ratios are equal. If a 256-pixel texture covers 1 m and you need the same density on 3 m, then $256/1 = x/3$ and $x = 768$. This is texel density.
## formula
$$p = (uv - c)\,\cdot\,(a, 1), \qquad a = \frac{w}{h}$$
- $uv$ = position from 0 to 1
- $c$ = the point that should become zero, often (0.5, 0.5)
- $a$ = aspect ratio: width over height, 1.78 for 16:9
$$\frac{\text{texels}_1}{\text{metres}_1} = \frac{\text{texels}_2}{\text{metres}_2}$$
- $\text{texels}$ = texture pixels used along the surface
- $\text{metres}$ = world size they are stretched over
## try
- Drag the point to the corners and read all four systems. Which values are the same in two systems?
- Toggle aspect correction and resize the window. The corrected circle stays round.
- Raise the grid cells. The highlighted cell index is `floor(uv * cells)`, and that is how tiles get their own ID.
## application: A screen-space vignette that scales properly
A damage vignette should hug the screen edge on every device. Without aspect correction the dark area is an ellipse that matches the screen, which is often what you want here. A circular "heartbeat" pulse in the centre is the opposite case: without correction it becomes an egg on ultrawide monitors.

So decide per effect: UV-proportional for things that frame the screen, aspect-corrected for shapes the player knows are round.
## unity
Flipbooks are coordinate conversion too: pick a cell, then scale and offset into it.
```csharp
// Scale and offset for one frame of a flipbook, counted from the top left
static Vector4 FlipbookST(int frame, int columns, int rows)
{
    int col = frame % columns;
    int row = frame / columns;
    Vector2 size = new Vector2(1f / columns, 1f / rows);
    return new Vector4(size.x, size.y, col * size.x, 1f - (row + 1) * size.y); // V points up
}
```
## graph
The Screen node gives width and height for the aspect ratio.
> UV > Subtract(.5) > Multiply(aspect, 1) > Length > out: round distance
> UV > Multiply(cells) > Floor > out: cell index
## hlsl
A centred circle that stays round at any resolution.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = uv - 0.5;              // zero in the middle
    p.x *= _Aspect;                   // one unit is now the same length on both axes
    float circle = step(length(p), 0.3);
    float egg = step(length(uv - 0.5), 0.3);     // for comparison
    return float4(0.1 + circle * 0.25, 0.1 + egg * 0.3, 0.15 + circle * 0.8, 1.0);
}
```
## mistakes
- Scaling UVs without centring them :: `uv * 2` zooms from the corner. Subtract the pivot, scale, then add the pivot back.
- Multiplying the wrong axis by the aspect ratio :: With aspect = width / height, correct x. If you correct y, divide instead.
- Assuming V always points up :: Unity UVs start bottom left, but many image tools and some render targets start top left. A flipped flipbook is this mistake.
## exercise num | Pixels to UV
On a 1920 × 1080 screen, what is the U coordinate of pixel x = 480?
answer: 480/1920
trap: 480/1080 :: U runs along the width, so divide by 1920.
because: $480 / 1920 = 0.25$: a quarter of the way across.
hint: U goes from 0 to 1 across the whole width.
## exercise fill | Zoom around a pivot
Complete the line so a texture zooms around its centre. With `zoom = 2` the pattern should appear twice as large.
template: float2 uv2 = (uv - ___) / zoom + ___;
blank: 0.5 | float2(0.5,0.5) | .5
blank: 0.5 | float2(0.5,0.5) | .5
because: Move the pivot to zero, scale, move it back. We **divide** by zoom because reading a smaller range of UVs makes the picture bigger.
hint: Which UV must stay where it is when you zoom?
hint: The same value goes in both blanks: you remove the pivot, then restore it.
## exercise mcq | Choosing the correction
Your shield effect draws a circle with `length(uv - 0.5)` on a quad that is 3 units wide and 1 unit tall. What do you see?
- [x] An ellipse, three times wider than tall :: UV still runs 0 to 1 along both sides, so equal UV distances cover three times more space across.
- [ ] A perfect circle :: Only when the quad is square. The shader has no idea about the quad's shape unless you tell it.
- [ ] An ellipse, three times taller than wide :: Each U unit is the longer one here, so shapes stretch horizontally.
hint: How many world units does a step of 0.1 in U cover? And in V?
## check
? What does `uv * 2 - 1` do?
- [x] Puts zero in the centre and makes the edges -1 and 1 :: This is the standard centred range, also used by normalized device coordinates.
- [ ] Moves the image left by one :: It also scales, and the visible effect is a remap of the whole range.
- [ ] Tiles the texture twice :: The range does span two units, but it starts at -1. Tiling comes from the wrap mode.
? A 512 px texture covers 2 m. What gives the same texel density on a 6 m wall?
- [x] 1536 px of texture along the wall :: 256 px per metre × 6 m.
- [ ] 512 px :: That is three times blurrier.
- [ ] 170 px :: That divides where it should multiply.
