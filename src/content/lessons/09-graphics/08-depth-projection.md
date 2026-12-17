# depth-projection | Screen space, projection and depth
path: 9
minutes: 17
topics: Depth reconstruction; Screen-space coordinates; Projection matrices; Camera projection
prereqs: spaces; exponents-logs
demo: depth
## what
The **projection matrix** is the camera's lens: it turns view space into clip space. The **depth buffer** stores how far each pixel's surface is, in an encoded form. **Depth reconstruction** decodes that back into distance, or into a full world position.
## why
Soft particles, shield intersections, water foam, ground fog, screen-space decals, outlines and scan effects all compare "how far is the scene here?" with something else. They are among the effects that make a game look finished, and they all use two or three lines of this maths.
## intuition
Hold a thumb at arm's length and it covers a house. Size on screen is size divided by distance. That division is all of perspective.

Depth is stored with a similar division. The buffer spends most of its precision close to the camera, where you would notice errors, and crams the far landscape into what is left. So raw depth looks almost uniform, and you must decode it before comparing distances.
## math
**Lens**: with vertical field of view $\alpha$, the scale is $k = 1/\tan(\alpha/2)$. A point at view position $(x, y)$ and distance $z$ lands at

$$x_{ndc} = \frac{k}{\text{aspect}}\,\frac xz,\qquad y_{ndc} = k\,\frac yz$$

60° gives $k = 1.73$, 30° gives 3.73: a longer lens.

**Screen UV**: $\mathbf{uv} = \mathbf{ndc}\cdot0.5+0.5$ (with V flipped on some platforms).

**Depth**: modern platforms use **reversed Z**: near is 1, far is 0.

$$d_{raw} = \frac{n\,(f-z)}{z\,(f-n)} \quad\Longleftrightarrow\quad z = \frac{n\,f}{n+d_{raw}(f-n)}$$

That second form is `LinearEyeDepth`. `Linear01Depth` is $z/f$.

**Precision**: half of the raw range covers the distance up to about $2n$. Moving the near plane from 0.01 to 0.1 gives you ten times more useful precision. The far plane hardly matters.

**World position**: multiply the point $(\mathbf{ndc}, d_{raw}, 1)$ by the inverse view-projection matrix and divide by w. This undoes the whole chain.
## formula
$$z_{eye}=\frac{n\,f}{n+d_{raw}\,(f-n)}$$
- $z_{eye}$ = distance along the camera's forward axis, in metres
- $d_{raw}$ = value in the depth buffer (reversed Z)
- $n, f$ = near and far plane
$$\alpha=\mathrm{saturate}\left(\frac{z_{scene}-z_{particle}}{s}\right)$$
- $z_{scene}$ = eye depth of the opaque scene at this pixel
- $z_{particle}$ = eye depth of the effect's own pixel, `screenPos.w`
- $s$ = fade distance in metres
## try
- Set the near plane to 0.05 and look at the tick marks: they mark equal steps of raw depth.
- Move it to 1 m. The precision spreads out.
- Follow the soft particle's alpha as the surface moves. The fade happens in front of it, over s metres.
## application: Intersection glow and scan waves
The same difference, `sceneEye - ownEye`, gives two famous looks. Divide by a width and saturate: soft particles. Take `1 - saturate(diff / width)`: a bright line wherever a shield touches the ground or a character steps through it.

For a **scan wave**, reconstruct the world position of every pixel in a full-screen pass. Compute its distance from the scanner and light the pixels where `abs(distance - radius)` is small. The wave runs over terrain, props and characters, with no extra geometry.
## unity
Both URP textures must be switched on: Depth Texture for depth, Opaque Texture for colour.
```csharp
// Scan wave for a full-screen material (Full Screen Pass Renderer Feature)
IEnumerator Scan(Vector3 origin, float maxRadius, float speed)
{
    scanMaterial.SetVector("_Origin", origin);
    for (float r = 0f; r < maxRadius; r += speed * Time.deltaTime)
    {
        scanMaterial.SetFloat("_Radius", r);
        scanMaterial.SetFloat("_Strength", 1f - r / maxRadius);
        yield return null;
    }
    scanMaterial.SetFloat("_Strength", 0f);
}
```
## graph
Scene Depth in Eye mode is already linear. Screen Position in Raw mode has the pixel's own eye depth in W.
> Scene Depth(Eye) > Subtract(Screen Position Raw, W) > Divide(width) > Saturate > out: soft particle alpha
> soft particle alpha > One Minus > Power(4) > Multiply(glow colour) > out: intersection line
## hlsl
URP helpers for soft particles and for world position from depth.
```hlsl
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/DeclareDepthTexture.hlsl"

float SoftFade(float4 screenPos, float fadeMetres)          // screenPos from ComputeScreenPos
{
    float2 uv = screenPos.xy / screenPos.w;                 // the perspective divide
    float scene = LinearEyeDepth(SampleSceneDepth(uv), _ZBufferParams);
    return saturate((scene - screenPos.w) / fadeMetres);    // w is this pixel's eye depth
}

float ScanWave(float2 uv, float3 origin, float radius, float width)
{
    float3 world = ComputeWorldSpacePosition(uv, SampleSceneDepth(uv), UNITY_MATRIX_I_VP);
    float d = distance(world, origin) - radius;
    return smoothstep(0.0, 0.1, -d) * smoothstep(-width, 0.0, d);   // sharp front, soft tail
}
```
## mistakes
- Comparing raw depth with metres :: Decode first with `LinearEyeDepth`, or use Eye mode in the node.
- Forgetting that transparent objects don't write depth :: Scene depth shows what lies behind them. One transparent shield cannot detect another.
- Using eye depth as distance from the camera :: It is measured along the forward axis. For spheres around the camera, reconstruct the position and use `length`.
## exercise num | Soft fade
The wall is 12 m away and a smoke pixel is at 11.4 m. The fade distance is 2 m. What is the soft alpha?
answer: 0.6/2
trap: 0.6 :: That is the gap in metres. Divide by the fade distance.
because: $(12-11.4)/2 = 0.3$. At the wall it reaches 0, so no hard cut is visible.
hint: Gap divided by fade distance.
## exercise num | Decode depth
Near = 0.5, far = 100.5, raw depth = 0.1 (reversed Z). What is the eye depth in metres? Two decimals.
answer: 0.5*100.5/(0.5+0.1*100)
tol: 0.03
unit: m
trap: 10.05 :: Depth is not linear, so 10% of the raw range is not 10% of the distance.
because: $50.25 / 10.5 = 4.79$ m. Nine tenths of the raw range lie closer than that.
hint: z = n·f / (n + d·(f − n))
## exercise mcq | Flickering far away
Distant decals flicker against the walls they lie on (z-fighting). The near plane is at 0.01 and the far plane at 1000. What helps most?
- [x] Move the near plane to 0.1 :: Depth precision at a distance is proportional to the near distance: ten times better.
- [ ] Move the far plane to 500 :: Barely a change. The far half of the range uses very few depth values anyway.
- [ ] Use a larger texture for the decal :: Z-fighting is about depth, not colour.
hint: In the figure, which of the two planes changes the shape of the curve?
## check
? What does `screenPos.w` hold in a perspective camera?
- [x] The pixel's own eye depth :: It is the value perspective divides by.
- [ ] Always 1 :: That is true for an orthographic camera.
- [ ] The scene's depth behind it :: You have to sample that.
? The field of view gets narrower. What happens to k = 1/tan(fov/2)?
- [x] It grows: things look larger :: That is zooming in.
- [ ] It shrinks :: That is a wider lens.
- [ ] Nothing, only the aspect changes :: The field of view is precisely what k contains.
