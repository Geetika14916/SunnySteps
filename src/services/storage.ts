export interface LevelRecord {
  stars: 1 | 2 | 3;
  bestMoves: number;
  firefly: boolean;
}

export interface PlayerProgress {
  currentLevelId: number;
  unlockedLevelId: number;
  sunstones: number;
  records: Record<number, LevelRecord>;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  adsRemoved: boolean;
}

const STORAGE_KEY = 'sunnystep_v2_progress';

const DEFAULT_PROGRESS: PlayerProgress = {
  currentLevelId: 1,
  unlockedLevelId: 1,
  sunstones: 0,
  records: {},
  soundEnabled: true,
  hapticsEnabled: true,
  adsRemoved: false,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, records: {} };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      records: parsed.records ?? {},
    };
  } catch {
    return { ...DEFAULT_PROGRESS, records: {} };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues in restricted webviews
  }
}

