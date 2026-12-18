export type SceneId = 'travel' | 'work' | 'life';
export type LevelId = 'beginner' | 'intermediate' | 'advanced';

export interface ChapterSeed {
  level: LevelId;
  title: string;
  sentences: [zh: string, en: string][];
}
