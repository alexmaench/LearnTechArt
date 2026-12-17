/** Live HLSL editor. Errors keep the last working version on screen. */
import { useEffect, useRef, useState } from 'react';
import { FBM } from '../demos/noise';
import { ShaderCanvas } from '../engine/Stages';
import { reducedMotion } from '../engine/useStage';
import { useStore } from '../lib/store';
import { CopyButton, pending } from './CodeBlock';

const PRESETS: [string, string][] = [
  [
    'Impact ring',
    `static const float _Life = 1.2;

float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0);
    float t = frac(_Time.y / _Life);                 // 0..1 over the effect's life
    float grow = 1.0 - pow(1.0 - t, 3.0);            // ease out: fast start, soft stop
    float d = abs(length(p) - 0.42 * grow);          // distance to the ring
    float ring = smoothstep(0.09 * (1.0 - t), 0.0, d);
    float fade = 1.0 - smoothstep(0.5, 1.0, t);
    float3 col = lerp(float3(0.4, 0.3, 1.0), float3(0.5, 1.0, 1.0), ring) * ring * fade * 1.6;
    return float4(col, 1.0);
}`,
  ],
  [
    'Dissolve with a hot edge',
    `${FBM}

float4 frag(float2 uv)
{
    float2 p = uv * float2(_Aspect, 1.0);
    float n = fbm(p * 5.0, 5.0, 0.5, 2.0, 2.0) * 0.5 + 0.5;
    float cut = n - (0.5 - 0.35 * cos(_Time.y));        // threshold moves back and forth
    float alive = step(0.0, cut);
    float edge = alive * (1.0 - smoothstep(0.0, 0.06, cut));
    float3 base = float3(0.16, 0.13, 0.30) + uv.y * 0.1;
    return float4(base * alive + edge * float3(0.5, 1.2, 1.5), 1.0);
}`,
  ],
  [
    'Force field',
    `float hex(float2 p)                                   // distance to a hexagon edge
{
    p = abs(p);
    return max(dot(p, float2(0.5, 0.866025)), p.x);
}
float4 frag(float2 uv)
{
    float2 p = (uv - 0.5) * float2(_Aspect, 1.0) * 2.2, m = (_Mouse - 0.5) * float2(_Aspect, 1.0) * 2.2;
    float r = length(p);
    if (r > 1.0) return float4(0.05, 0.05, 0.07, 1.0);
    float z = sqrt(1.0 - r * r);                       // fake a sphere normal
    float2 q = p / (0.6 + 0.4 * z) * 5.0;
    float2 s = float2(1.0, 1.7320508), a = frac(q / s) * s - s * 0.5, b = frac(q / s + 0.5) * s - s * 0.5;
    float2 g = dot(a, a) < dot(b, b) ? a : b;
    float line_ = smoothstep(0.40, 0.49, hex(g));
    float rim = pow(1.0 - z, 2.5);
    float d = length(p - m), hit = exp(-8.0 * abs(d - frac(_Time.y * 0.8) * 1.5)) * exp(-d * 1.5);
    float3 col = float3(0.35, 0.3, 1.0) * rim * 1.6 + float3(0.2, 0.8, 1.0) * line_ * (0.15 + rim + 2.0 * hit);
    return float4(col + hit * 0.25, 1.0);
}`,
  ],
  [
    'Blank',
    `float4 frag(float2 uv)
{
    return float4(uv, 0.5 + 0.5 * sin(_Time.y), 1.0);
}`,
  ],
];
// Unsaved code survives a reload of the tab.
const DRAFT = 'vfx-math-draft';
const readDraft = () => {
  try {
    return sessionStorage.getItem(DRAFT) ?? '';
  } catch {
    return '';
  }
};
const writeDraft = (s: string) => {
  try {
    sessionStorage.setItem(DRAFT, s);
  } catch {
    /* storage blocked: the draft lives as long as the page */
  }
};
export function Sandbox() {
  const [code, setCode] = useState(() => {
      const c = pending.code || readDraft() || PRESETS[0][1];
      pending.code = '';
      return c;
    }),
    [live, setLive] = useState(code),
    [err, setErr] = useState(''),
    [run, setRun] = useState(!reducedMotion()),
    [name, setName] = useState('');
  const clock = useRef({ t: 0 }),
    ed = useRef<HTMLTextAreaElement>(null),
    { sketches, saveSketch, deleteSketch } = useStore();
  useEffect(() => {
    writeDraft(code);
    const id = setTimeout(() => setLive(code), 250);
    return () => clearTimeout(id);
  }, [code]);
  const bad = Number(err.match(/^Line (\d+)/)?.[1] ?? 0);
  return (
    <div className="sandbox">
      <div className="demo-stage demo-tall">
        <ShaderCanvas hlsl={live} running={run} clock={clock} label="Your shader" onError={setErr} mouse />
      </div>
      <div>
        <div className="mb-2 flex flex-wrap gap-2">
          {PRESETS.map(([n, c]) => (
            <button key={n} className="btn" onClick={() => setCode(c)}>
              {n}
            </button>
          ))}
          <button className="btn" onClick={() => setRun(!run)}>
            {run ? 'Pause' : 'Play'}
          </button>
          <CopyButton text={code} />
        </div>
        <div className="editor">
          <pre aria-hidden>
            {code.split('\n').map((_, i) => (
              <span key={i} className={i + 1 === bad ? 'is-bad' : ''}>
                {i + 1}
                {'\n'}
              </span>
            ))}
          </pre>
          <textarea
            id="sandbox-code"
            ref={ed}
            value={code}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            rows={code.split('\n').length + 1}
            aria-label="HLSL code"
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && !e.shiftKey) {
                e.preventDefault();
                const t = e.currentTarget,
                  s = t.selectionStart;
                setCode(code.slice(0, s) + '    ' + code.slice(t.selectionEnd));
                requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
              }
              if (e.key === 'Escape') e.currentTarget.blur();
            }}
          />
        </div>
        <p className={'mt-2 min-h-[3em] whitespace-pre-wrap ' + (err ? 'text-hot' : 'text-mute')} aria-live="polite">
          {err ? err + '\nThe last working version is still running.' : 'Compiled. Changes run as you type.'}
        </p>
      </div>
      <div className="sandbox-help">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              saveSketch(name.trim(), code);
              setName('');
            }
          }}
        >
          <label className="grow">
            Save this sketch as
            <input
              id="sketch-name"
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shield hit v1"
            />
          </label>
          <button className="btn btn-main" disabled={!name.trim()}>
            Save sketch
          </button>
        </form>
        {sketches.length > 0 && (
          <ul className="plain-list">
            {sketches.map((s) => (
              <li key={s.name} className="flex items-center gap-2">
                <button className="btn grow text-left" onClick={() => setCode(s.code)}>
                  {s.name}
                </button>
                <button className="btn btn-quiet" aria-label={`Delete ${s.name}`} onClick={() => deleteSketch(s.name)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
        <details>
          <summary>What you can use here, and how it differs from Unity</summary>
          <ul className="prose">
            <li>
              <code>frag(float2 uv)</code> runs once per pixel; <code>uv</code> goes from (0, 0) bottom left to (1, 1)
              top right.
            </li>
            <li>
              <code>_Time.y</code> is seconds, <code>_Mouse</code> is the pointer in UV space, <code>_Aspect</code> is
              width divided by height (use <code>_ScreenParams.x / _ScreenParams.y</code> in Unity).
            </li>
            <li>
              HLSL names work: <code>float3</code>, <code>lerp</code>, <code>frac</code>, <code>saturate</code>,{' '}
              <code>atan2</code>, <code>mul</code>, <code>ddx</code>.
            </li>
            <li>
              This runner is stricter than Unity: write <code>1.0</code>, not <code>1</code>, wherever a float is
              expected, and give <code>pow</code>, <code>step</code> and <code>max</code> matching vector sizes.
            </li>
            <li>Textures are not available. Generate the pattern with maths instead.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
