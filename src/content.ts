import { travelChapters } from './curriculum/travel.ts';
import { workChapters } from './curriculum/work.ts';
import { lifeChapters } from './curriculum/life.ts';
import { legacySentences } from './curriculum/legacy.ts';
import type { ChapterSeed, SceneId, LevelId } from './curriculum/types.ts';
export type { SceneId, LevelId } from './curriculum/types.ts';

export interface Sentence {
  id: string;
  scene: SceneId;
  level: LevelId;
  chapterId: string;
  chapterNumber: number;
  number: number;
  topic: string;
  zh: string;
  en: string;
}
export interface Chapter {
  id: string;
  scene: SceneId;
  level: LevelId;
  number: number;
  title: string;
  sentences: Sentence[];
}

function makeChapters(scene: SceneId, seeds: ChapterSeed[]): Chapter[] {
  const counts = { beginner: 0, intermediate: 0, advanced: 0 };
  return seeds.map(seed => {
    const number = ++counts[seed.level];
    const id = `${scene}-${seed.level}-${number}`;
    return {
      id, scene, level: seed.level, number, title: seed.title,
      sentences: seed.sentences.map(([zh, en], index) => ({
        id: `${id}-${index + 1}`, scene, level: seed.level, chapterId: id,
        chapterNumber: number, number: index + 1, topic: seed.title, zh, en,
      })),
    };
  });
}

export const chapters = [
  ...makeChapters('travel', travelChapters),
  ...makeChapters('work', workChapters),
  ...makeChapters('life', lifeChapters),
];
export const sentences = chapters.flatMap(chapter => chapter.sentences);
const byEnglish = new Map(sentences.map(s => [s.en, s.id]));
export const legacyIdMap = new Map(legacySentences.flatMap(([oldId, en]) => {
  const id = byEnglish.get(en);
  return id ? [[oldId, id] as const] : [];
}));
