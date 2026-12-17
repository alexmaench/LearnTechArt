# randomness | Random numbers, seeds and hashes
path: 7
minutes: 13
topics: Random numbers; Pseudorandom generation; Seeded randomness; Hash functions; White noise
prereqs: functions-graphs
demo: hash
## what
A **pseudorandom** generator produces numbers that look random but follow from a starting value, the **seed**. Same seed, same sequence.

A **hash function** goes straight from an input (a cell, a particle ID) to a random-looking number, with no sequence in between. One hash per pixel gives **white noise**: television static.
## why
Variation makes effects look natural, and repeatability makes them usable. You want each spark to differ, but the replay, the other player's screen and tomorrow's build to match. Shaders have no memory, so there the hash is the only kind of randomness you get.
## intuition
A generator is a pack of cards shuffled in a fixed way: deal from the top and you always get the same order. You cannot see card 500 without dealing 499 first.

A hash is a huge printed table. Look up row 500 directly and it is always the same number. Every pixel can look up its own row at the same time, which is exactly how a GPU works.

A good hash has no visible relation between neighbours: cells 41 and 42 must give unrelated results.
## math
**Uniform** numbers $u\in[0,1)$ are the raw material. Shape them:

- Range: $a + (b-a)\,u$
- Around a centre: $c + s\,(2u - 1)$
- More small than large values: $u^2$ or $u^3$, good for spark sizes
- Bell-shaped: average two or three uniforms
- Chance of 30%: $u < 0.3$

**The classic one-line hash** is `frac(sin(dot(p, k)) * 43758.5453)`. It multiplies a sine by a big number and keeps the digits that are left. It depends on how each GPU computes `sin` for large input, so it can differ between devices and show patterns on mobile.

**Integer hashes** multiply, shift and XOR bits. They are exact on every device and cost about the same.

**Independence**: for two random values per cell, use two different seeds, not the same value twice. Otherwise all the large particles will also be the fast ones.
## formula
$$u = h(\mathbf c, s),\qquad v = a + (b-a)\,u$$
- $h$ = hash, returns 0 up to (but not including) 1
- $\mathbf c$ = cell or particle index, whole numbers
- $s$ = seed; change it to get another independent value
- $a, b$ = range you want
$$P(u > c) = 1 - c$$
- $P$ = share of cells that survive a threshold $c$
## try
- Change only the seed. Every cell changes, but returning to the old seed brings back the same picture.
- Raise "Keep cells above" to 0.98 and increase the cells: a star field.
- Turn on Twinkle. Each star uses a second hash for its phase, so they blink out of step.
## application: Variation without chaos
Give each particle one random seed at birth, as a Custom Vertex Stream in the Particle System. In the shader, derive everything from it: flipbook start frame, UV flip, dissolve offset, brightness ±20%. One number, many uses, as long as each use hashes it with a different constant.

Limit the range of every variation. Sizes between 0.8 and 1.2 look natural. Sizes between 0.1 and 3 look broken. Randomness should disturb a design, not replace it.
## unity
Keep effect randomness separate from gameplay randomness, with its own generator.
```csharp
[SerializeField] uint seed = 1234;                            // must not be 0

void Burst(Vector3 origin, int count)
{
    var rng = new Unity.Mathematics.Random(seed);             // same burst every time
    for (int i = 0; i < count; i++)
    {
        float size  = Mathf.Lerp(0.04f, 0.2f, Mathf.Pow(rng.NextFloat(), 3f));  // mostly small
        float speed = rng.NextFloat(2f, 8f);                  // independent of the size
        Vector3 dir = rng.NextFloat3Direction();
        Spawn(origin, dir * speed, size);
    }
}
// The Particle System has the same idea: turn off Auto Random Seed and set randomSeed.
```
## graph
Random Range is the one-line hash. Feed it whole numbers, or you get static inside each cell.
> UV > Multiply(cells) > Floor > Random Range(0, 1) > out: random A
> floored UV > Add(17.3) > Random Range(0, 1) > out: random B, independent
> Custom Vertex Stream (seed) > Multiply(6.28) > out: random phase per particle
## hlsl
An integer hash building a twinkling star field.
```hlsl run
uint hashU(uint2 q)
{
    uint h = q.x * 374761393u + q.y * 668265263u;
    h = (h ^ (h >> 13u)) * 1274126177u;
    return h ^ (h >> 16u);
}
float hash(float2 cell, float salt)
{
    return float(hashU(uint2(int2(cell + salt * 57.0))) & 0xffffffu) / 16777216.0;
}
float4 frag(float2 uv)
{
    float2 p = uv * float2(_Aspect, 1.0) * 26.0, cell = floor(p), f = p - cell;
    float exists = step(0.72, hash(cell, 1.0));                        // 28% of the cells
    float2 pos = 0.2 + 0.6 * float2(hash(cell, 2.0), hash(cell, 3.0)); // jitter inside the cell
    float size = 0.02 + 0.10 * pow(hash(cell, 4.0), 4.0);              // mostly tiny
    float twinkle = 0.65 + 0.35 * sin(_Time.y * 3.0 + hash(cell, 5.0) * TAU);
    float star = exists * smoothstep(size * 2.0, 0.0, length(f - pos)) * twinkle;
    float3 tint = lerp(float3(0.6, 0.6, 1.0), float3(0.7, 1.0, 1.0), hash(cell, 6.0));
    return float4(star * tint * 1.5 + 0.03, 1.0);
}
```
## mistakes
- Hashing raw UVs instead of cells :: Use `floor` first. Without it, each pixel is its own cell and the effect flickers as the camera moves.
- Reusing one random number for several properties :: Size, speed and colour end up linked. Add a different salt for each.
- Calling `Random.value` in effects when gameplay depends on it :: Effects then change the sequence gameplay sees, and replays drift apart.
## exercise num | Star density
A grid of 50 × 20 cells shows a star where `hash > 0.85`. About how many stars do you expect?
answer: 50*20*0.15
tol: 1
trap: 850 :: That is the number of cells below the threshold.
because: 15% of 1000 cells lie above 0.85, so about 150.
hint: What share of uniform numbers is larger than 0.85?
## exercise mcq | Linked properties
In your burst, all big sparks are bright and all small ones are dim. The shader uses `r = hash(id)` for both size and brightness. What gives independent variation?
- [x] `hash(id, 1)` for size and `hash(id, 2)` for brightness :: Two salts are two unrelated looks at the table.
- [ ] `r` for size and `r * 0.5` for brightness :: Still the same number in another range, so they stay linked.
- [ ] `r` for size and `1 - r` for brightness :: Now the big ones are always dim. Linked in reverse.
hint: Does knowing the size tell you the brightness?
## exercise pick | Mostly small
You want many tiny sparks and a few large ones. x is a uniform random number and y is the size. Which mapping?
view: 0 1 0 1
- [x] x^4 :: Most x values give a small y. Only those close to 1 are large.
- [ ] x :: Every size is equally common.
- [ ] x^0.25 :: Most values come out large.
- [ ] 0.5+0.5*sin(6.28*x) :: Sizes crowd near both ends: many tiny and many huge.
hint: For at least half of the x values, y should be small.
## check
? Why can a shader not use a sequential generator the way C# does?
- [x] Pixels run in parallel and keep no state between them :: Each must get its number from its own coordinates.
- [ ] GPUs cannot multiply integers :: They can, and integer hashes rely on it.
- [ ] Random numbers are too slow :: A hash is only a few instructions.
? The same seed and cell give...
- [x] The same number every time :: That is what makes effects repeatable.
- [ ] A new number each frame :: Only if you add time to the input.
- [ ] A number that depends on the neighbours :: Hashes ignore neighbours.
