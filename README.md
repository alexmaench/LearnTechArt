# Math for VFX

An interactive course on the mathematics behind real-time VFX, shaders and technical art: 10 paths, 48 lessons, 144 exercises, 54 live figures, an HLSL sandbox and an effect lab. Runs entirely in the browser. No account, no backend.

## Run it

Requires Node 20.19 or newer.

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # static site in dist/
npm run build:single   # everything in one HTML file, dist-single/index.html (opens by double-click)
npm test               # checks every lesson, formula, answer and link
```

Progress, notes, bookmarks and sketches are stored in this browser's localStorage. Use Notebook > Copy backup to move them.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/content/lessons/` | One markdown file per lesson. No code needed to edit or add one. |
| `src/content/` | Path definitions, function reference, lesson parser, content tests |
| `src/demos/` | Interactive figures, grouped by subject. Pure data plus a draw function or HLSL source |
| `src/engine/` | What runs the figures: 2D plot, HLSL-to-WebGL runner, 3D stage, controls |
| `src/components/`, `src/pages/` | Interface, including the exercise widgets |
| `src/lib/` | Maths kit, safe expression parser, search, router, progress store |

## Add a lesson

Create `src/content/lessons/<path folder>/<order>-<id>.md`. File order is course order. Copy an existing lesson and keep its headings; `npm test` names anything missing.

- Header: `# id | Title`, then `path`, `minutes`, `topics` (must match `paths.ts`), `prereqs` (lesson ids, `;` separated) and `demo` (a figure id, optionally followed by a JSON preset).
- Text supports `**bold**`, `` `code` ``, `$tex$`, `$$tex$$` and `[[lesson-id]]` links.
- Formulas: a `$$...$$` line followed by `- $symbol$ = meaning`.
- Code: fence with `csharp` or `hlsl`. `hlsl run` adds an "Edit in sandbox" button.
- Shader Graph rows start with `>`, for example `> UV > Length > out: d`.

Exercises are `## exercise <type> | Title`, with optional `hint:` lines:

| Type | Fields |
| --- | --- |
| `mcq` | `- [x] answer :: why` and `- [ ] answer :: why` |
| `num` | `answer:` (an expression, so it is computed, not typed), `tol:`, `unit:`, `trap: value :: why this mistake happens`, `because:` |
| `fill` | `template:` with `___`, one `blank: a \| b` per gap, `because:` |
| `pick` | `view: x0 x1 y0 y1`, choices whose text is a function of x |
| `match` | `f:`, `params: k min max step start; ...`, `target: k=value`, `view:` |
| `place` | `draw: vec x0 y0 x1 y1 colour label`, `start:`, `target:`, `tol:` |
| `bug` | a code fence, `bug: line`, `fix:`, `because:` |

## Add a figure

Add an object to a file in `src/demos/`. `kind: '2d'` draws in maths units through `Plot`, `kind: 'shader'` runs the HLSL you give it (each slider `Foo` becomes `_Foo`), `kind: '3d'` gets a Three.js scene.

Shader figures run through a macro layer in `src/engine/hlsl.ts` that maps HLSL to GLSL ES 3.0. It is stricter than Unity: write `1.0`, not `1`, where a float is expected.
