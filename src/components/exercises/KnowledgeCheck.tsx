import { useMemo, useState } from 'react';
import type { Choice, Quiz } from '../../content/types';
import { Inline, Rich } from '../../lib/rich';
import { PASS, useStore } from '../../lib/store';
import { shuffled } from './kinds';

export function KnowledgeCheck({ quiz, lesson }: { quiz: Quiz[]; lesson: string }) {
  const best = useStore((s) => s.lessons[lesson]?.check),
    save = useStore((s) => s.check);
  const [a, setA] = useState<(Choice | undefined)[]>([]),
    [shown, setShown] = useState(false);
  const opts = useMemo(() => quiz.map((q) => shuffled(q.choices, q.prompt)), [quiz]);
  const right = a.filter((c) => c?.ok).length,
    all = quiz.every((_, i) => a[i]);
  return (
    <div className="check">
      <p className="text-mute">
        Answer all {quiz.length}, then check them together.{' '}
        {best !== undefined && `Best so far: ${Math.round(best * quiz.length)} of ${quiz.length}.`}
      </p>
      <ol>
        {quiz.map((q, i) => (
          <li key={i}>
            <Rich>{q.prompt}</Rich>
            <div className="choices">
              {opts[i].map((c) => (
                <button
                  key={c.text}
                  aria-pressed={a[i] === c}
                  disabled={shown}
                  className={a[i] === c ? (shown ? (c.ok ? 'is-ok' : 'is-no') : 'is-sel') : ''}
                  onClick={() => {
                    const n = [...a];
                    n[i] = c;
                    setA(n);
                  }}
                >
                  <Inline>{c.text}</Inline>
                </button>
              ))}
            </div>
            {shown && a[i] && (
              <div className={'verdict ' + (a[i]!.ok ? 'verdict-ok' : 'verdict-no')}>
                <strong>{a[i]!.ok ? 'Correct.' : 'Not quite.'}</strong>
                <Rich>{a[i]!.why}</Rich>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!shown ? (
        <button
          className="btn btn-main"
          disabled={!all}
          onClick={() => {
            setShown(true);
            save(lesson, right / quiz.length);
          }}
        >
          Check my answers
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <strong>
            {right} of {quiz.length} right.
          </strong>
          <span className="text-mute">
            {right / quiz.length >= PASS ? 'You passed this check.' : 'Reread the feedback above, then try again.'}
          </span>
          <button
            className="btn"
            onClick={() => {
              setA([]);
              setShown(false);
            }}
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
