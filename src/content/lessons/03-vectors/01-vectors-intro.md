# vectors-intro | Vectors: arrows you can add
path: 3
minutes: 14
topics: What vectors are; Vector components; Addition and subtraction; Scalar multiplication
prereqs: coordinates
demo: vectors
## what
A **vector** is a step: so far along x, so far along y, so far along z. Its **components** are those numbers, written $(3, 1)$ or `float3(0, 2, 0)`. It has a direction and a length but no fixed location.

A **point** is a place. Subtracting two points gives the vector that leads from one to the other.
## why
Velocity, force, wind, normals, light direction, UV offset and even colour are stored as vectors. Particle motion is vector addition repeated every frame. Knowing which way `A - B` points prevents half of all "why does it fly backwards?" moments.
## intuition
Directions to a café: "3 blocks east, 1 block north." That is a vector. It works from any corner you start at.

- **Adding** means following one set of directions and then the other. Place the arrows tip to tail.
- **Scaling** stretches the arrow. Multiplying by a negative number turns it round.
- **Subtracting** answers "how do I get there from here?" Target minus start. Say it aloud as "**to** minus **from**".
## math
Everything happens per component:

$$\mathbf a + \mathbf b = (a_x+b_x,\;a_y+b_y,\;a_z+b_z), \qquad s\,\mathbf a = (s a_x,\;s a_y,\;s a_z)$$

Motion is one line: new position = old position + velocity × time.

$$\mathbf p' = \mathbf p + \mathbf v\,\Delta t$$

Units agree: metres = metres + (metres per second) × seconds. When something moves at different speeds on different machines, a $\Delta t$ is missing.

A useful way to keep points and directions apart: point − point = vector, point + vector = point, vector + vector = vector. Point + point has no meaning, except inside an average.
## formula
$$\mathbf d = \mathbf P_{\text{to}} - \mathbf P_{\text{from}}$$
- $\mathbf d$ = vector from one point to the other, including the distance
- $\mathbf P_{\text{to}}$ = where you want to go
- $\mathbf P_{\text{from}}$ = where you are
$$\mathbf p_{n+1} = \mathbf p_n + \mathbf v\,\Delta t$$
- $\mathbf p_n$ = position this frame
- $\mathbf v$ = velocity in units per second
- $\Delta t$ = seconds since the last frame
## try
- In A + B, drag B onto the opposite of A. The sum shrinks to nothing: equal and opposite forces cancel.
- In A − B, look at the faint arrow. It starts at B's tip and ends at A's tip.
- In s · A, slide s through zero. The arrow collapses and comes out the other side.
## application: Trails that inherit motion
Sparks from a moving sword look detached if each starts with only its own random velocity. Add a share of the sword's velocity: `v = spark + sword * 0.4`. The sparks now stream behind the swing.

The sword's velocity is itself a subtraction: (tip position now − tip position last frame) / deltaTime. In the Particle System this is the Inherit Velocity module, and the 0.4 is its multiplier.
## unity
Measure the velocity of any transform and hand it to the particles.
```csharp
using UnityEngine;

public class EmitterVelocity : MonoBehaviour
{
    [SerializeField] ParticleSystem sparks;
    [SerializeField, Range(0f, 1f)] float inherit = 0.4f;
    Vector3 last;

    void OnEnable() => last = transform.position;

    void LateUpdate()
    {
        if (Time.deltaTime <= 0f) return;                       // paused
        Vector3 velocity = (transform.position - last) / Time.deltaTime;  // to - from
        last = transform.position;

        var emit = new ParticleSystem.EmitParams
        {
            position = transform.position,
            velocity = velocity * inherit + Random.insideUnitSphere * 1.5f
        };
        sparks.Emit(emit, 2);                                   // simulation space: World
    }
}
```
## graph
Wind on foliage or cloth is a vector scaled by a mask and added to the position.
> Wind Direction > Multiply(strength) > Multiply(height mask) > Add(Position) > out: Vertex Position
## hlsl
Vectors in 2D: each streak is a point that moves by velocity × age.
```hlsl run
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float age = frac(_Time.y * 0.7);
    float2 wind = float2(0.35, 0.05);
    float glow = 0.0;
    for (int i = 0; i < 14; i++)
    {
        float a = float(i) * 2.39996;                                // spread directions
        float2 burst = float2(cos(a), sin(a)) * (0.25 + 0.2 * frac(float(i) * 0.618));
        float2 velocity = burst + wind;                              // add: explosion plus wind
        float2 pos = velocity * age + float2(-0.2, 0.0);
        float2 q = p - pos;
        glow += 0.0007 / (dot(q, q) + 0.0004) * (1.0 - age);
    }
    return float4(glow * float3(0.45, 0.6, 1.0) + 0.04, 1.0);
}
```
## mistakes
- Subtracting in the wrong order :: `target - self` points at the target. `self - target` points away from it.
- Forgetting `deltaTime` when adding velocity :: The effect runs twice as fast at 120 fps as at 60.
- Adding two positions :: Offsets are vectors, positions are points. If you add positions, the result depends on where the world origin happens to be.
## exercise num | Component by component
A particle at (1, 2) moves with velocity (6, -3) units per second. What is its y after 0.5 s?
answer: 2-3*0.5
trap: -1 :: You added the whole velocity. Multiply by 0.5 s first.
trap: 3.5 :: The y velocity is negative, so the particle moves down.
because: $2 + (-3)(0.5) = 0.5$. The x part, 6, has no influence on y.
hint: Components never mix. Look only at the y values.
## exercise place | Resulting velocity
A spark gets velocity **A** from the explosion and **B** from the wind. Drag the point to the tip of its total velocity.
draw: vec 0 0 1 2 a A
draw: vec 0 0 2 -0.5 b B
start: 0 -1.5
target: 3 1.5
view: -4 4 -2.5 3
because: $(1+2,\;2-0.5) = (3, 1.5)$. Drawn tip to tail, B continues from A's tip.
hint: Slide B so it starts at the tip of A.
## exercise bug | Homing missile flees
The missile flies straight away from its target.
```csharp
Vector3 toTarget = transform.position - target.position;
Vector3 direction = toTarget.normalized;
velocity = direction * speed;
transform.position += velocity * Time.deltaTime;
```
bug: 1
because: "To minus from": the vector to the target is target minus self.
fix: Vector3 toTarget = target.position - transform.position;
hint: Put the missile at 0 and the target at 10. Which sign does line 1 give?
## check
? Which expression is the vector from the camera to the object?
- [x] `objectPos - cameraPos` :: To minus from.
- [ ] `cameraPos - objectPos` :: That leads from the object to the camera. It is the "view direction" most shaders use.
- [ ] `objectPos + cameraPos` :: Adding two points has no geometric meaning.
? What happens to a velocity multiplied by -0.5?
- [x] It reverses and halves :: The sign flips direction, the size scales length.
- [ ] It stops :: Only multiplying by 0 does that.
- [ ] It slows but keeps direction :: The minus sign turns it around.
