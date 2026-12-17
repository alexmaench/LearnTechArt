/** Minimal HLSL / C# highlighter. Output is React nodes, never raw HTML. */
import type { ReactNode } from 'react';
const KEY =
  /^(return|if|else|for|while|const|static|struct|void|public|private|class|using|new|in|out|inout|var|ref|readonly|this|true|false|null|break|continue|override|float[234]?(x[234])?|half[234]?|int[234]?|uint[234]?|bool|string|SerializeField|Range|foreach)$/;
const FN =
  /^(lerp|saturate|frac|smoothstep|step|dot|cross|normalize|length|distance|reflect|refract|sin|cos|tan|atan2|abs|pow|exp|exp2|log|log2|sqrt|rsqrt|min|max|clamp|floor|ceil|round|fmod|mul|ddx|ddy|fwidth|sign|transpose|rcp|sincos|lerpangle|Vector[234]|Mathf|Quaternion|Matrix4x4|Transform|Rigidbody|Mesh|Color|AnimationCurve|ParticleSystem|MonoBehaviour|SAMPLE_TEXTURE2D|TransformObjectToWorld|TransformWorldToHClip)$/;
const RE = /(\/\/[^\n]*|"[^"\n]*"|\b\d[\d.]*(?:e[-+]?\d+)?f?\b|[A-Za-z_]\w*|\s+|[^\w\s])/g;
export function highlight(code: string): ReactNode[] {
  return (code.match(RE) ?? []).map((t, i) => {
    const c = t.startsWith('//')
      ? 'h-com'
      : t.startsWith('"')
        ? 'h-str'
        : /^\d/.test(t)
          ? 'h-num'
          : KEY.test(t)
            ? 'h-key'
            : FN.test(t)
              ? 'h-fn'
              : /^_[A-Z]/.test(t)
                ? 'h-prop'
                : '';
    return c ? (
      <span key={i} className={c}>
        {t}
      </span>
    ) : (
      t
    );
  });
}
