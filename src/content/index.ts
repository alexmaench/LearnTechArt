import { parseLesson } from './parse';
import { PATHS } from './paths';
import type { Lesson } from './types';

const files = import.meta.glob('./lessons/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
/** Files sort by path folder and their numeric prefix, so order on disk is order in the course. */
export const LESSONS: Lesson[] = Object.keys(files)
  .sort()
  .map((f) => parseLesson(files[f], f));
export const BY_ID = new Map(LESSONS.map((l) => [l.id, l]));
export const lessonTitle = (id: string) => BY_ID.get(id)?.title ?? id;
export { PATHS };
export const lessonsIn = (n: number) => LESSONS.filter((l) => l.path === n);
/** Syllabus topic -> lessons that teach it. Topics may be taught outside their home path. */
export const TOPIC_LESSONS = new Map<string, Lesson[]>();
for (const l of LESSONS) for (const t of l.topics) TOPIC_LESSONS.set(t, [...(TOPIC_LESSONS.get(t) ?? []), l]);
