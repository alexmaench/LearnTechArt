import { useState } from 'react';
import type { Exercise } from '../../content/types';
import { Rich } from '../../lib/rich';
import { useStore } from '../../lib/store';
import { BugHunt, Choices, FillBlank, MatchCurve, Numeric, PickCurve, PlacePoint } from './kinds';

/** What an exercise widget reports: whether it was right, and why, in terms of the learner's own answer. */
export interface Verdict {
  ok: boolean;
  why: string;
}
const KIND = {
  mcq: 'Choose',
  num: 'Calculate',
  fill: 'Complete the formula',
  pick: 'Read the curve',
  match: 'Match the curve',
  place: 'Place the point',
  bug: 'Find the bug',
};
const LEVEL = ['', 'Warm-up', 'Applied', 'Challenge'];

export function ExerciseCard({ ex, lesson }: { ex: Exercise; lesson: string }) {
  const solved = useStore((s) => s.lessons[lesson]?.solved.includes(ex.id)),
    attempt = useStore((s) => s.attempt);
  const [v, setV] = useState<Verdict | null>(null),
    [hints, setHints] = useState(0);
  const submit = (r: Verdict) => {
    setV(r);
    attempt(lesson, ex.id, r.ok);
  };
  const props = { submit, locked: !!v?.ok, clear: () => setV(null) };
  return (
    <article className={'ex ' + (solved ? 'ex-solved' : '')}>
      <header>
        <h3>{ex.title}</h3>
        <span>
          {KIND[ex.type]}, {LEVEL[ex.level].toLowerCase()}
          {solved ? ', solved' : ''}
        </span>
      </header>
      <Rich>{ex.prompt}</Rich>
      {ex.type === 'mcq' && <Choices ex={ex} {...props} />}
      {ex.type === 'num' && <Numeric ex={ex} {...props} />}
      {ex.type === 'fill' && <FillBlank ex={ex} {...props} />}
      {ex.type === 'pick' && <PickCurve ex={ex} {...props} />}
      {ex.type === 'match' && <MatchCurve ex={ex} {...props} />}
      {ex.type === 'place' && <PlacePoint ex={ex} {...props} />}
      {ex.type === 'bug' && <BugHunt ex={ex} {...props} />}
      <div aria-live="polite">
        {v && (
          <div className={'verdict ' + (v.ok ? 'verdict-ok' : 'verdict-no')}>
            <strong>{v.ok ? 'Correct.' : 'Not yet.'}</strong>
            <Rich>{v.why + (v.ok && ex.because && !v.why.startsWith(ex.because) ? '\n\n' + ex.because : '')}</Rich>
          </div>
        )}
      </div>
      {ex.hints.length > 0 && !v?.ok && (
        <div className="hints">
          {ex.hints.slice(0, hints).map((h, i) => (
            <div key={i}>
              <b>Hint {i + 1}</b>
              <Rich>{h}</Rich>
            </div>
          ))}
          {hints < ex.hints.length && (
            <button className="btn btn-quiet" onClick={() => setHints(hints + 1)}>
              {hints ? 'Show the next hint' : 'Show a hint'} ({ex.hints.length - hints} left)
            </button>
          )}
        </div>
      )}
    </article>
  );
}
