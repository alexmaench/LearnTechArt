import { useState } from 'react';
import { highlight } from '../lib/highlight';
import { go } from '../lib/router';

export const pending = { code: '' };
export const openSandbox = (code: string) => {
  pending.code = code;
  go('lab', 'sandbox');
};

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [s, set] = useState('');
  return (
    <button
      className="btn btn-quiet"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set('Copied');
        } catch {
          set('Copy blocked: select the text instead');
        }
        setTimeout(() => set(''), 1800);
      }}
    >
      {s || label}
    </button>
  );
}
export function CodeBlock({ code, lang, sandbox }: { code: string; lang: 'hlsl' | 'csharp'; sandbox?: string }) {
  return (
    <figure className="code">
      <figcaption>
        <span>{lang === 'hlsl' ? 'HLSL' : 'Unity C#'}</span>
        <span className="flex">
          {sandbox && (
            <button className="btn btn-quiet" onClick={() => openSandbox(sandbox)}>
              Edit in sandbox
            </button>
          )}
          <CopyButton text={code} />
        </span>
      </figcaption>
      <pre tabIndex={0}>
        <code>{highlight(code)}</code>
      </pre>
    </figure>
  );
}
