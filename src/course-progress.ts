import { chapters, legacyIdMap, sentences, type Chapter } from './content.ts';
import { localDay, readProgress, recordCompletion, type Completion } from './practice.ts';

export interface CourseProgress {
  version: 2;
  completions: Completion[];
  runs: Record<string, string[]>;
}

export const emptyCourseProgress = (): CourseProgress => ({ version: 2, completions: [], runs: {} });

export function loadCourseProgress(raw: string | null, legacy: string | null = null): CourseProgress {
  const knownIds = new Set(sentences.map(s => s.id));
  try {
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved?.version === 2 && Array.isArray(saved.completions)) {
        const completions = readProgress(JSON.stringify(saved)).completions.filter(c => knownIds.has(c.id));
        const runs: Record<string, string[]> = {};
        for (const chapter of chapters) {
          const run = saved.runs?.[chapter.id];
          if (Array.isArray(run)) runs[chapter.id] = [...new Set(run.filter((id: unknown): id is string => typeof id === 'string' && chapter.sentences.some(s => s.id === id) && completions.some(c => c.id === id)))];
        }
        return { version: 2, completions, runs };
      }
    }
  } catch { /* Recover usable earlier records if the new save is damaged. */ }
  const completions = readProgress(legacy).completions.flatMap(c => {
    const id = legacyIdMap.get(c.id);
    return id ? [{ ...c, id }] : [];
  });
  const runs: Record<string, string[]> = {};
  for (const chapter of chapters) {
    const solved = chapter.sentences.filter(s => completions.some(c => c.id === s.id)).map(s => s.id);
    if (solved.length) runs[chapter.id] = solved;
  }
  return { version: 2, completions, runs };
}

export function completedIds(progress: CourseProgress): Set<string> {
  return new Set(progress.completions.map(c => c.id));
}

export function isChapterCleared(chapter: Chapter, completed: Set<string>): boolean {
  return chapter.sentences.every(s => completed.has(s.id));
}

export function firstUnanswered(chapter: Chapter, run: string[]): number {
  return chapter.sentences.findIndex(s => !run.includes(s.id));
}

export function completeSentence(progress: CourseProgress, chapter: Chapter, id: string, assisted: boolean, day = localDay()): CourseProgress {
  if (!chapter.sentences.some(s => s.id === id)) return progress;
  const completions = recordCompletion({ completions: progress.completions, positions: {} }, id, day, assisted).completions;
  const run = [...new Set([...(progress.runs[chapter.id] ?? []), id])];
  return { version: 2, completions, runs: { ...progress.runs, [chapter.id]: run } };
}
