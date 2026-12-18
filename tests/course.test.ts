import test from 'node:test';
import assert from 'node:assert/strict';
import { chapters, legacyIdMap, sentences } from '../src/content.ts';
import { legacySentences } from '../src/curriculum/legacy.ts';
import { completedIds, completeSentence, emptyCourseProgress, firstUnanswered, isChapterCleared, loadCourseProgress } from '../src/course-progress.ts';

const chapter = chapters[0];
const anotherChapter = chapters[1];
const today = '2026-11-26';
const tomorrow = '2026-11-27';

test('a chapter stays uncleared from zero through nineteen completed sentences and clears at twenty', () => {
  let progress = emptyCourseProgress();
  assert.equal(isChapterCleared(chapter, completedIds(progress)), false);
  for (let index = 0; index < chapter.sentences.length; index++) {
    progress = completeSentence(progress, chapter, chapter.sentences[index].id, false, today);
    assert.equal(isChapterCleared(chapter, completedIds(progress)), index === 19, `${index + 1} completed`);
  }
  assert.equal(progress.completions.length, 20);
  assert.equal(progress.runs[chapter.id].length, 20);
  assert.equal(firstUnanswered(chapter, progress.runs[chapter.id]), -1);
});

test('finishing sentences in any order clears only their own chapter', () => {
  let progress = emptyCourseProgress();
  for (const sentence of [...chapter.sentences].reverse()) {
    progress = completeSentence(progress, chapter, sentence.id, true, today);
  }
  assert.equal(isChapterCleared(chapter, completedIds(progress)), true);
  assert.equal(isChapterCleared(anotherChapter, completedIds(progress)), false);
});

test('repeating a sentence cannot inflate a chapter run, daily count, or clearance', () => {
  let progress = emptyCourseProgress();
  for (let attempt = 0; attempt < 25; attempt++) {
    progress = completeSentence(progress, chapter, chapter.sentences[0].id, true, today);
  }
  assert.equal(progress.completions.length, 1);
  assert.equal(completedIds(progress).size, 1);
  assert.deepEqual(progress.runs[chapter.id], [chapter.sentences[0].id]);
  assert.equal(isChapterCleared(chapter, completedIds(progress)), false);
});

test('retries on different days keep separate daily records but count one mastered sentence', () => {
  const id = chapter.sentences[0].id;
  let progress = completeSentence(emptyCourseProgress(), chapter, id, true, today);
  progress = completeSentence(progress, chapter, id, false, today);
  progress = completeSentence(progress, chapter, id, true, tomorrow);
  assert.deepEqual(progress.completions, [
    { id, day: today, assisted: false },
    { id, day: tomorrow, assisted: true },
  ]);
  assert.equal(completedIds(progress).size, 1);
  assert.equal(progress.runs[chapter.id].length, 1);
});

test('replaying a cleared chapter resets the current run while preserving its permanent cleared state', () => {
  let progress = emptyCourseProgress();
  for (const sentence of chapter.sentences) {
    progress = completeSentence(progress, chapter, sentence.id, false, today);
  }
  const replay = { ...progress, runs: { ...progress.runs, [chapter.id]: [] } };
  const restored = loadCourseProgress(JSON.stringify(replay));
  assert.equal(isChapterCleared(chapter, completedIds(restored)), true);
  assert.equal(firstUnanswered(chapter, restored.runs[chapter.id]), 0);
  const retried = completeSentence(restored, chapter, chapter.sentences[0].id, true, tomorrow);
  assert.equal(isChapterCleared(chapter, completedIds(retried)), true);
  assert.deepEqual(retried.runs[chapter.id], [chapter.sentences[0].id]);
  assert.equal(retried.completions.filter(completion => completion.day === today).length, 20);
  assert.equal(retried.completions.filter(completion => completion.day === tomorrow).length, 1);
});

test('firstUnanswered returns the first missing sentence, regardless of run order or unrelated IDs', () => {
  assert.equal(firstUnanswered(chapter, []), 0);
  assert.equal(firstUnanswered(chapter, [anotherChapter.sentences[0].id]), 0);
  assert.equal(firstUnanswered(chapter, [chapter.sentences[2].id, chapter.sentences[0].id]), 1);
  assert.equal(firstUnanswered(chapter, chapter.sentences.slice(0, 19).map(sentence => sentence.id)), 19);
  assert.equal(firstUnanswered(chapter, chapter.sentences.map(sentence => sentence.id)), -1);
});

test('attempting to complete a sentence belonging to another chapter is rejected without mutation', () => {
  const progress = completeSentence(emptyCourseProgress(), chapter, chapter.sentences[0].id, false, today);
  const before = structuredClone(progress);
  assert.strictEqual(completeSentence(progress, chapter, anotherChapter.sentences[0].id, false, today), progress);
  assert.strictEqual(completeSentence(progress, chapter, 'unknown-sentence', false, today), progress);
  assert.deepEqual(progress, before);
});

test('completing a sentence preserves other chapter runs and the previous state', () => {
  const previous = completeSentence(emptyCourseProgress(), anotherChapter, anotherChapter.sentences[0].id, false, today);
  const snapshot = structuredClone(previous);
  const next = completeSentence(previous, chapter, chapter.sentences[0].id, false, today);
  assert.deepEqual(previous, snapshot);
  assert.deepEqual(next.runs, {
    [anotherChapter.id]: [anotherChapter.sentences[0].id],
    [chapter.id]: [chapter.sentences[0].id],
  });
  assert.equal(next.completions.length, 2);
});

test('empty, malformed, and unsupported course saves recover to an empty version two state', () => {
  for (const raw of [null, '', 'null', '{broken', '[]', '{}', '{"version":1}', '{"version":2,"completions":"broken"}']) {
    assert.deepEqual(loadCourseProgress(raw), { version: 2, completions: [], runs: {} }, String(raw));
  }
});

test('valid course progress survives saving and loading without losing its current run', () => {
  let progress = completeSentence(emptyCourseProgress(), chapter, chapter.sentences[2].id, false, today);
  progress = completeSentence(progress, chapter, chapter.sentences[0].id, true, tomorrow);
  assert.deepEqual(loadCourseProgress(JSON.stringify(progress)), progress);
});

test('restoring runs removes unknown chapters, foreign sentence IDs, invalid values, and duplicates', () => {
  const restored = loadCourseProgress(JSON.stringify({
    version: 2,
    completions: [chapter.sentences[0].id, chapter.sentences[2].id, anotherChapter.sentences[0].id].map(id => ({ id, day: today, assisted: false })),
    runs: {
      [chapter.id]: [chapter.sentences[0].id, chapter.sentences[0].id, null, 12, anotherChapter.sentences[0].id, 'unknown', chapter.sentences[2].id],
      [anotherChapter.id]: 'broken run',
      'unknown-chapter': [chapter.sentences[1].id],
    },
  }));
  assert.deepEqual(restored.runs, { [chapter.id]: [chapter.sentences[0].id, chapter.sentences[2].id] });
  assert.equal(firstUnanswered(chapter, restored.runs[chapter.id]), 1);
});

test('a restored run cannot skip sentences that have no supporting completion record', () => {
  const id = chapter.sentences[0].id;
  const restored = loadCourseProgress(JSON.stringify({
    version: 2,
    completions: [{ id, day: today, assisted: false }],
    runs: { [chapter.id]: chapter.sentences.map(sentence => sentence.id) },
  }));
  assert.deepEqual(restored.runs[chapter.id], [id]);
  assert.equal(firstUnanswered(chapter, restored.runs[chapter.id]), 1);
  assert.equal(isChapterCleared(chapter, completedIds(restored)), false);
});

test('restoring completion history rejects unknown sentences and malformed dates without losing good records', () => {
  const valid = { id: chapter.sentences[0].id, day: today, assisted: false };
  const restored = loadCourseProgress(JSON.stringify({
    version: 2,
    completions: [valid, { ...valid, id: 'unknown-sentence' }, { ...valid, day: '2026-02-30' }, { ...valid, assisted: 'false' }, null],
  }));
  assert.deepEqual(restored, { version: 2, completions: [valid], runs: {} });
});

test('duplicated restored completion records never increase mastered-sentence or chapter-clearance counts', () => {
  const completion = { id: chapter.sentences[0].id, day: today, assisted: false };
  const restored = loadCourseProgress(JSON.stringify({ version: 2, completions: Array(20).fill(completion), runs: {} }));
  assert.equal(completedIds(restored).size, 1);
  assert.equal(isChapterCleared(chapter, completedIds(restored)), false);
});

test('all 108 legacy completions migrate by ID while retaining completion dates and assistance flags', () => {
  const oldCompletions = legacySentences.map(([id], index) => ({ id, day: index % 2 ? tomorrow : today, assisted: index % 3 === 0 }));
  const migrated = loadCourseProgress(null, JSON.stringify({ completions: oldCompletions, positions: { 'travel-beginner': 8 } }));
  assert.equal(migrated.version, 2);
  assert.equal(migrated.completions.length, 108);
  assert.equal(completedIds(migrated).size, 108);
  for (const [index, completion] of migrated.completions.entries()) {
    assert.deepEqual(completion, { ...oldCompletions[index], id: legacyIdMap.get(oldCompletions[index].id) });
    const sentence = sentences.find(sentence => sentence.id === completion.id)!;
    assert.ok(migrated.runs[sentence.chapterId].includes(completion.id));
  }
  assert.equal(Object.values(migrated.runs).flat().length, 108);
});

test('damaged new saves fall back to valid legacy progress and discard unknown legacy IDs', () => {
  const oldId = legacySentences[0][0];
  const legacy = JSON.stringify({ completions: [
    { id: oldId, day: today, assisted: false },
    { id: 'unknown-old-sentence', day: today, assisted: false },
  ], positions: {} });
  const expectedId = legacyIdMap.get(oldId)!;
  const migrated = loadCourseProgress('{broken', legacy);
  assert.deepEqual(migrated.completions, [{ id: expectedId, day: today, assisted: false }]);
  assert.deepEqual(migrated.runs, { [chapter.id]: [expectedId] });
});

test('a valid empty version two save takes precedence over old progress', () => {
  const legacy = JSON.stringify({ completions: [{ id: legacySentences[0][0], day: today, assisted: false }], positions: {} });
  assert.deepEqual(loadCourseProgress(JSON.stringify(emptyCourseProgress()), legacy), emptyCourseProgress());
});
