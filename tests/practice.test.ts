import test from 'node:test';
import assert from 'node:assert/strict';
import { chapters, legacyIdMap, sentences } from '../src/content.ts';
import { legacySentences } from '../src/curriculum/legacy.ts';
import { checkWords, emptyProgress, localDay, normalizeWord, readProgress, recordCompletion, wordsOf } from '../src/practice.ts';

test('all nine scene and difficulty combinations contain ten chapters of twenty sentences', () => {
  assert.equal(chapters.length, 90);
  assert.equal(sentences.length, 1800);
  for (const scene of ['travel', 'work', 'life']) {
    for (const level of ['beginner', 'intermediate', 'advanced']) {
      const collection = sentences.filter(sentence => sentence.scene === scene && sentence.level === level);
      const course = chapters.filter(chapter => chapter.scene === scene && chapter.level === level);
      assert.equal(collection.length, 200, `${scene}/${level}`);
      assert.equal(course.length, 10, `${scene}/${level} chapter count`);
      assert.deepEqual(course.map(chapter => chapter.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      assert.equal(new Set(course.map(chapter => chapter.title)).size, 10, `${scene}/${level} distinct chapter titles`);
      for (const chapter of course) {
        assert.equal(chapter.sentences.length, 20, chapter.id);
        assert.deepEqual(chapter.sentences.map(sentence => sentence.number), Array.from({ length: 20 }, (_, i) => i + 1));
        assert.ok(chapter.sentences.every(sentence => sentence.chapterId === chapter.id && sentence.chapterNumber === chapter.number));
      }
    }
  }
});

test('every life difficulty includes supermarket shopping, public transport, and ordering food', () => {
  for (const level of ['beginner', 'intermediate', 'advanced']) {
    const titles = chapters.filter(chapter => chapter.scene === 'life' && chapter.level === level).map(chapter => chapter.title);
    assert.ok(titles.some(title => /超市|商品/.test(title)), `${level}: shopping`);
    assert.ok(titles.some(title => /公交|地铁/.test(title)), `${level}: public transport`);
    assert.ok(titles.some(title => /点餐|点单/.test(title)), `${level}: ordering food`);
  }
});

test('chapter and sentence IDs are unique and every entry has a Chinese prompt and English answer', () => {
  assert.equal(new Set(chapters.map(chapter => chapter.id)).size, 90);
  assert.equal(new Set(sentences.map(sentence => sentence.id)).size, 1800);
  for (const sentence of sentences) {
    assert.ok(sentence.id.trim(), 'missing sentence ID');
    assert.match(sentence.zh, /[\u4e00-\u9fff]/, sentence.id);
    assert.match(sentence.en, /[A-Za-z]/, sentence.id);
    assert.ok(sentence.topic.trim(), sentence.id);
  }
});

test('all 1800 English answers remain distinct after ignoring capitalization and punctuation', () => {
  const seen = new Map<string, string>();
  for (const sentence of sentences) {
    const normalized = sentence.en.toLowerCase().replace(/[^a-z0-9]/g, '');
    assert.ok(!seen.has(normalized), `${sentence.id} duplicates ${seen.get(normalized)}: ${sentence.en}`);
    seen.set(normalized, sentence.id);
  }
  assert.equal(seen.size, 1800);
});

test('all 108 original sentence IDs map to the same English answer in the expanded curriculum', () => {
  assert.equal(legacySentences.length, 108);
  assert.equal(legacyIdMap.size, 108);
  for (const [oldId, english] of legacySentences) {
    const current = sentences.find(sentence => sentence.id === legacyIdMap.get(oldId));
    assert.ok(current, `missing migration for ${oldId}`);
    assert.equal(current.en, english, oldId);
    assert.ok(oldId.startsWith(`${current.scene}-${current.level}-`), oldId);
  }
  assert.equal(new Set(legacyIdMap.values()).size, 108);
});

test('the opening exercise is the beginner hotel reservation sentence', () => {
  const sentence = sentences[0];
  assert.equal(sentence.scene, 'travel');
  assert.equal(sentence.level, 'beginner');
  assert.equal(sentence.topic, '酒店预订');
  assert.equal(sentence.zh, '我想预订一个房间。');
  assert.equal(sentence.en, "I'd like to book a room.");
});

test('sentence lengths increase with difficulty without creating oversized exercises', () => {
  const ranges = { beginner: [3, 9], intermediate: [7, 15], advanced: [10, 23] };
  for (const sentence of sentences) {
    const [min, max] = ranges[sentence.level];
    const count = wordsOf(sentence.en).length;
    assert.ok(count >= min && count <= max, `${sentence.id}: ${count} words, expected ${min}–${max}`);
  }
});

test('word slots follow whitespace while contractions and hyphenated words stay in one slot', () => {
  assert.deepEqual(wordsOf("  I'd\tlike\nthe check-in desk.  "), ["I'd", 'like', 'the', 'check-in', 'desk.']);
  assert.equal(wordsOf(sentences[0].en).length, 6);
});

test('capitalization, surrounding punctuation, and smart quotation marks do not affect answers', () => {
  for (const [input, expected] of [
    ['HELLO!', 'hello'],
    ['“Room.”', 'room'],
    ['  (PLEASE);  ', 'please'],
    ['I’d', "i'd"],
    ['‘DON’T’', "don't"],
    ['“CHECK-IN,”', 'check-in'],
  ]) assert.equal(normalizeWord(input), expected, input);
});

test('normalization preserves meaningful internal apostrophes, hyphens, and spelling differences', () => {
  assert.notEqual(normalizeWord("I'll"), normalizeWord('ill'));
  assert.notEqual(normalizeWord("we're"), normalizeWord('were'));
  assert.notEqual(normalizeWord('check-in'), normalizeWord('checkin'));
  assert.notEqual(normalizeWord('reservation'), normalizeWord('reservasion'));
});

test('checking marks incorrect and missing words individually', () => {
  assert.deepEqual(checkWords(['Where', 'IS', 'teh'], ['Where', 'is', 'the', 'milk?']), [true, true, false, false]);
  assert.deepEqual(checkWords(['', '   '], ['Can', 'I', 'help?']), [false, false, false]);
});

test('a correctly typed answer passes without requiring printed sentence punctuation', () => {
  assert.deepEqual(checkWords(['i’d', 'LIKE', 'to', 'book', 'a', 'room'], wordsOf(sentences[0].en)), [true, true, true, true, true, true]);
});

test('recording a completion retains exercise positions without mutating the previous progress', () => {
  const before = { completions: [], positions: { 'travel-beginner': 3 } };
  const after = recordCompletion(before, 'sentence-a', '2026-11-26', true);
  assert.deepEqual(before, { completions: [], positions: { 'travel-beginner': 3 } });
  assert.deepEqual(after, {
    completions: [{ id: 'sentence-a', day: '2026-11-26', assisted: true }],
    positions: { 'travel-beginner': 3 },
  });
});

test('repeating the same sentence on the same day counts once', () => {
  let progress = emptyProgress();
  for (let attempt = 0; attempt < 5; attempt++) progress = recordCompletion(progress, 'sentence-a', '2026-11-26', true);
  assert.deepEqual(progress.completions, [{ id: 'sentence-a', day: '2026-11-26', assisted: true }]);
});

test('an independent retry upgrades an assisted completion and later assisted retries do not downgrade it', () => {
  const assisted = recordCompletion(emptyProgress(), 'sentence-a', '2026-11-26', true);
  const independent = recordCompletion(assisted, 'sentence-a', '2026-11-26', false);
  const repeated = recordCompletion(independent, 'sentence-a', '2026-11-26', true);
  assert.equal(assisted.completions[0].assisted, true);
  assert.deepEqual(independent.completions, [{ id: 'sentence-a', day: '2026-11-26', assisted: false }]);
  assert.deepEqual(repeated.completions, independent.completions);
});

test('new days and different sentences are recorded independently', () => {
  let progress = recordCompletion(emptyProgress(), 'sentence-a', '2026-11-26', false);
  progress = recordCompletion(progress, 'sentence-a', '2026-11-27', true);
  progress = recordCompletion(progress, 'sentence-b', '2026-11-27', false);
  assert.deepEqual(progress.completions, [
    { id: 'sentence-a', day: '2026-11-26', assisted: false },
    { id: 'sentence-a', day: '2026-11-27', assisted: true },
    { id: 'sentence-b', day: '2026-11-27', assisted: false },
  ]);
});

test('missing or corrupt saved data safely starts with empty progress', () => {
  for (const raw of [null, '', '{broken', 'null', 'true', '12', '[]', '{}', '{"completions":"wrong"}']) {
    assert.deepEqual(readProgress(raw), { completions: [], positions: {} }, String(raw));
  }
});

test('valid saved progress survives a JSON round trip', () => {
  const expected = {
    completions: [{ id: sentences[0].id, day: '2026-11-26', assisted: false }],
    positions: { 'travel-beginner': 7, 'life-advanced': 0 },
  };
  assert.deepEqual(readProgress(JSON.stringify(expected)), expected);
});

test('partially damaged progress keeps valid entries and rejects malformed records and positions', () => {
  const valid = { id: sentences[0].id, day: '2026-11-26', assisted: true };
  const restored = readProgress(JSON.stringify({
    completions: [valid, null, {}, { ...valid, id: 5 }, { ...valid, day: 'yesterday' }, { ...valid, assisted: 'false' }],
    positions: { 'travel-beginner': 2, 'work-beginner': -1, 'life-beginner': 1.5, 'travel-advanced': '4', 'work-advanced': null },
  }));
  assert.deepEqual(restored, { completions: [valid], positions: { 'travel-beginner': 2 } });
});

test('corrupt completion IDs and impossible calendar dates cannot inflate restored learning totals', () => {
  const valid = { id: sentences[0].id, day: '2024-02-29', assisted: false };
  const restored = readProgress(JSON.stringify({
    completions: [valid, { ...valid, id: '' }, { ...valid, day: '2026-99-99' }, { ...valid, day: '2026-02-30' }],
    positions: {},
  }));
  assert.deepEqual(restored.completions, [valid]);
});

test('daily progress uses local calendar dates, including midnight, month padding, and year boundaries', () => {
  assert.equal(localDay(new Date(2026, 0, 1, 0, 5)), '2026-01-01');
  assert.equal(localDay(new Date(2026, 10, 26, 23, 59)), '2026-11-26');
  assert.equal(localDay(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
  assert.equal(localDay(new Date(2024, 1, 29, 0, 0)), '2024-02-29');
});
