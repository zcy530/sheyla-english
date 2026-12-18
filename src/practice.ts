export function wordsOf(sentence: string): string[] {
  return sentence.trim().split(/\s+/);
}

// Typographic punctuation and capitalization do not affect this spelling exercise.
export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

export function checkWords(values: string[], expected: string[]): boolean[] {
  return expected.map((word, index) => normalizeWord(values[index] ?? '') === normalizeWord(word));
}

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export interface Completion { id: string; day: string; assisted: boolean }
export interface Progress { completions: Completion[]; positions: Record<string, number> }
export const emptyProgress = (): Progress => ({ completions: [], positions: {} });

function isCalendarDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

export function readProgress(raw: string | null): Progress {
  try {
    const data = JSON.parse(raw ?? 'null');
    if (!data || !Array.isArray(data.completions)) return emptyProgress();
    return {
      completions: data.completions.filter((c: Completion) => c && typeof c.id === 'string' && c.id.trim() && isCalendarDay(c.day) && typeof c.assisted === 'boolean'),
      positions: Object.fromEntries(Object.entries(data.positions ?? {}).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isInteger(entry[1]) && entry[1] >= 0)),
    };
  } catch { return emptyProgress(); }
}

export function recordCompletion(progress: Progress, id: string, day: string, assisted: boolean): Progress {
  const existing = progress.completions.find(c => c.id === id && c.day === day);
  if (existing) {
    return { ...progress, completions: progress.completions.map(c => c === existing ? { ...c, assisted: c.assisted && assisted } : c) };
  }
  return { ...progress, completions: [...progress.completions, { id, day, assisted }] };
}
