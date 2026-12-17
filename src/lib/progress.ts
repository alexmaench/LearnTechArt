import { useMemo } from 'react';
import { BY_ID, LESSONS } from '../content';
import type { Lesson } from '../content/types';
import { PASS, useStore, type LessonRecord } from './store';

/** 0..1. Exercises and the check each count as one unit of work. */
export const fraction = (l: Lesson, r?: LessonRecord) =>
  !r
    ? 0
    : r.done
      ? 1
      : (r.solved.filter((s) => l.exercises.some((e) => e.id === s)).length + ((r.check ?? 0) >= PASS ? 1 : 0)) /
        (l.exercises.length + 1);
export type Status = 'done' | 'started' | 'ready' | 'waiting';
export function useProgress() {
  const lessons = useStore((s) => s.lessons);
  return useMemo(() => {
    const done = (id: string) => !!lessons[id]?.done;
    const status = (l: Lesson): Status =>
      done(l.id) ? 'done' : lessons[l.id]?.visited ? 'started' : l.prereqs.every(done) ? 'ready' : 'waiting';
    const ready = (l: Lesson) => !done(l.id) && l.prereqs.every(done);
    const recent = Object.entries(lessons)
      .filter(([id, r]) => r.visited && BY_ID.has(id))
      .sort((a, b) => b[1].visited! - a[1].visited!);
    const last = recent[0] ? BY_ID.get(recent[0][0])! : undefined;
    // Finish what is open; otherwise the next unlocked lesson, preferring the path you are on.
    const next =
      last && !done(last.id)
        ? last
        : (LESSONS.find((l) => last && l.path === last.path && ready(l)) ??
          LESSONS.find(ready) ??
          LESSONS.find((l) => !done(l.id)));
    const review = LESSONS.flatMap((l) =>
      l.exercises
        .filter((e) => (lessons[l.id]?.attempts[e.id] ?? 0) > 0 && !lessons[l.id]!.solved.includes(e.id))
        .map((e) => ({ lesson: l, ex: e })),
    );
    const all = (ls: Lesson[]) => (ls.length ? ls.reduce((s, l) => s + fraction(l, lessons[l.id]), 0) / ls.length : 0);
    return {
      lessons,
      done,
      status,
      next,
      review,
      of: all,
      total: all(LESSONS),
      doneCount: LESSONS.filter((l) => done(l.id)).length,
      solved: LESSONS.reduce((n, l) => n + l.exercises.filter((e) => lessons[l.id]?.solved.includes(e.id)).length, 0),
      exerciseCount: LESSONS.reduce((n, l) => n + l.exercises.length, 0),
      fraction: (l: Lesson) => fraction(l, lessons[l.id]),
    };
  }, [lessons]);
}
