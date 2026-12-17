# fresnel-refraction | Fresnel, reflection and refraction
path: 9
minutes: 16
topics: Fresnel equations; Refraction mathematics; Reflection (rendering)
prereqs: dot-product; projection-reflection
demo: fresnel
## what
When light meets a boundary such as air to water, some is **reflected** and the rest passes through, bent: that is **refraction**. The **Fresnel equations** give the share of each. The flatter the viewing angle, the more is reflected.
## why
Fresnel is the most used formula in stylized VFX: rim glow on shields, ghosts, holograms, bubbles and pickups. Refraction brings heat haze, glass, water and cloaking. Knowing the physics tells you where to follow it and where to exaggerate.
## intuition
Look straight down into a lake and you see the bottom. Look across it and you see the sky. Same water, different angle.

For bending, picture a shopping trolley rolling at an angle from tarmac onto grass. The first wheel to reach the grass slows down while the other keeps going, and the trolley turns. Light slows down in glass, so it turns towards the normal. Coming out, it turns away. If the angle is too flat, it cannot get out at all and is reflected completely.
## math
**Snell's law**: $n_1\sin\theta_1 = n_2\sin\theta_2$. The index $n$ says how much slower light is: air 1.0, water 1.33, glass 1.5, diamond 2.4.

From 30° in air into glass: $\sin\theta_2 = 0.5/1.5 = 0.333$, so $\theta_2 = 19.5°$.

**Total internal reflection** occurs when $\sin\theta_2$ would have to exceed 1. From glass to air, past $\arcsin(1/1.5) = 41.8°$.

**Head-on reflectance**: $F_0 = \left(\frac{n_1-n_2}{n_1+n_2}\right)^2$. Glass: $0.04$. Nearly all non-metals are between 0.02 and 0.05.

**Schlick's approximation** is accurate enough for all real-time work:

$$F = F_0 + (1-F_0)(1-\cos\theta)^5$$

**The artist's Fresnel** drops $F_0$ and lets you choose the power: $(1-\hat{\mathbf n}\cdot\hat{\mathbf v})^p$. At $p=5$ it is physical, at 2 to 3 it is a wide glow, at 8 a hair-thin rim.
## formula
$$F = F_0+(1-F_0)\,(1-\hat{\mathbf n}\cdot\hat{\mathbf v})^5$$
- $F$ = share of light reflected, 0 to 1
- $F_0$ = reflectance when looking straight on
- $\hat{\mathbf n}$ = unit surface normal
- $\hat{\mathbf v}$ = unit direction from the surface to the camera
$$\mathbf t=\eta\,\mathbf i+\big(\eta c-\sqrt{1-\eta^2(1-c^2)}\big)\hat{\mathbf n}$$
- $\mathbf t$ = refracted direction
- $\mathbf i$ = incoming unit direction
- $\eta$ = ratio $n_1/n_2$: 1/1.5 from air into glass
- $c$ = $-\mathbf i\cdot\hat{\mathbf n}$, the cosine of the incoming angle
## try
- Drag the ray from straight down towards the surface. Up to about 60° almost nothing changes, then it shoots up.
- Swap the indices (1.5 above, 1 below) and find the critical angle.
- Set the rim power to 2 and 8 and compare both to the exact curve.
## application: A force field in five terms
1. Rim: `pow(1 - dot(N, V), 3)` × colour.
2. Intersection glow: scene depth minus own depth, inverted (see [[depth-projection]]).
3. Pattern: hexagons or noise in object space, visible mainly where the rim is.
4. Hit ripple: a ring growing from the hit point in object space.
5. Refraction: shift the screen UV by `normalVS.xy * rim * 0.03` and read Scene Color.

Render the back faces too, at lower strength. With `abs(dot(N, V))` both sides work, and the sphere gains volume.
## unity
Screen-space refraction reads the opaque texture. It must be enabled, or you get grey.
```csharp
// URP asset: Opaque Texture = On. Check it at run time when a shader needs it:
var cam = Camera.main.GetUniversalAdditionalCameraData();
cam.requiresColorOption = CameraOverrideOption.On;
cam.requiresDepthOption = CameraOverrideOption.On;

// F0 from an index of refraction, for a material property
static float F0(float ior) { float r = (ior - 1f) / (ior + 1f); return r * r; }   // 1.5 -> 0.04
```
## graph
The Fresnel Effect node is the artist's version, with a power input.
> Fresnel Effect(power 3) > Multiply(HDR colour) > out: Emission
> Normal Vector(View) > Split XY > Multiply(strength) > Add(Screen Position) > Scene Color > out: refracted background
## hlsl
A glass ball: refract, reflect and mix by Fresnel, over a checkered background.
```hlsl run
float3 background(float3 d)
{
    float2 q = d.xy / max(abs(d.z), 0.05) * 3.0;
    float c = fmod(abs(floor(q.x + _Time.y * 0.5) + floor(q.y)), 2.0);
    return lerp(float3(0.08, 0.07, 0.16), float3(0.45, 0.35, 0.9), c) * exp(-length(q) * 0.12);
}
float4 frag(float2 uv)
{
    float3 rd = normalize(float3((uv - 0.5) * float2(_Aspect, 1.0), 1.2)), ro = float3(0.0, 0.0, -3.0);
    float b = dot(ro, rd), h = b * b - dot(ro, ro) + 1.0;
    if (h < 0.0) return float4(background(rd), 1.0);
    float3 p = ro + rd * (-b - sqrt(h)), n = normalize(p);
    float F = 0.04 + 0.96 * pow(1.0 - saturate(dot(n, -rd)), 5.0);
    float3 t1 = refract(rd, n, 1.0 / 1.5);                       // into the glass
    float3 p2 = p - 2.0 * dot(p, t1) * t1;                       // straight to the far side
    float3 t2 = refract(t1, -normalize(p2), 1.5);                // and out again
    if (dot(t2, t2) < 0.01) t2 = reflect(t1, -normalize(p2));    // total internal reflection
    float3 sky = lerp(float3(0.1, 0.1, 0.2), float3(0.6, 0.9, 1.0), saturate(reflect(rd, n).y * 0.5 + 0.5));
    return float4(lerp(background(t2) * 0.95, sky, F), 1.0);
}
```
## mistakes
- Skipping `saturate` on the dot product :: On back faces it goes negative, and `pow` of a number above 1 explodes. Or use `abs` for two-sided rims.
- Using a Fresnel rim on flat or hard-edged meshes :: One normal per face means one value per face. Give it smooth normals.
- Passing n2/n1 to `refract` :: It wants incoming over outgoing: `1.0 / 1.5` going into glass.
## exercise num | Rim brightness
What does `pow(1 - dot(N, V), 3)` return where the surface is seen at 60° from its normal?
answer: (1-cos(radians(60)))^3
tol: 0.003
trap: 0.5 :: That is the dot product, and also 1 minus it. Now raise it to the third power.
because: $\cos60° = 0.5$, so $0.5^3 = 0.125$.
hint: The dot product is the cosine of 60°.
## exercise num | Into the water
A laser enters water (n = 1.33) from air at 45°. What is its angle in the water, in degrees? One decimal.
answer: degrees(asin(sin(radians(45))/1.33))
tol: 0.3
unit: degrees
trap: 33.8 :: You divided the angle. Snell's law works on sines.
because: $\sin\theta_2 = 0.707/1.33 = 0.532$, which is $32.1°$.
hint: sin θ₂ = sin 45° / 1.33
## exercise pick | Wider rim
x is the angle between normal and view, 0 to 90° (0 to 1.57). Which curve gives the **widest**, softest rim that is still zero at the centre?
view: 0 1.5708 0 1
- [x] (1-cos(x))^1 :: Power 1: it spreads far in from the edge.
- [ ] (1-cos(x))^5 :: The physical one: tight to the edge.
- [ ] (1-cos(x))^12 :: A hairline.
- [ ] 0.4+0.6*(1-cos(x))^5 :: It does not reach zero at the centre: that is a high F0, like metal.
hint: Lower powers hold their value further from the edge.
## check
? Why does nearly every smooth object show a bright edge?
- [x] Reflectance rises towards 100% at grazing angles :: True for every material.
- [ ] Edges receive more light :: They reflect more of what arrives.
- [ ] Cameras sharpen edges :: It happens with the naked eye too.
? `refract` returns (0, 0, 0). What happened?
- [x] Total internal reflection :: No refracted ray exists. Use the reflected one.
- [ ] The normal is missing :: That would give an unbent or odd ray.
- [ ] The index is 1 :: Then the ray passes straight through.
