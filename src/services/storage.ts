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
  seenTips: string[];
  freeHintsDate: string;
  freeHintsUsed: number;
  starberriesSpent: number;
  ownedSkins: string[];
  equippedSkin: string;
  ownedThemes: string[];
  equippedTheme: string;
  bonusHints: number;
  dailyGiftDate: string;
  dailyGiftStreak: number;
  dailyAdCoinsDate: string;
  dailyAdCoinsEarned: number;
  questClaims: string[];
}

export const DAILY_FREE_HINTS = 2;
export const DAILY_CHECKIN_REWARD = 5;
export const AD_COIN_REWARD = 10;
export const DAILY_AD_COIN_CAP = 50;

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getFreeHintsLeft(progress: PlayerProgress): number {
  if (progress.freeHintsDate !== getTodayKey()) return DAILY_FREE_HINTS;
  return Math.max(0, DAILY_FREE_HINTS - progress.freeHintsUsed);
}

export function getAvailableStarberries(progress: PlayerProgress): number {
  const earned = Object.values(progress.records).filter((r) => r.firefly).length;
  return Math.max(0, earned - progress.starberriesSpent);
}

export function canClaimDailyGift(progress: PlayerProgress): boolean {
  return progress.dailyGiftDate !== getTodayKey();
}

export function getDailyAdCoinsEarned(progress: PlayerProgress): number {
  return progress.dailyAdCoinsDate === getTodayKey() ? progress.dailyAdCoinsEarned : 0;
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
  seenTips: [],
  freeHintsDate: getTodayKey(),
  freeHintsUsed: 0,
  starberriesSpent: 0,
  ownedSkins: ['snow'],
  equippedSkin: 'snow',
  ownedThemes: ['amber'],
  equippedTheme: 'amber',
  bonusHints: 0,
  dailyGiftDate: '',
  dailyGiftStreak: 0,
  dailyAdCoinsDate: getTodayKey(),
  dailyAdCoinsEarned: 0,
  questClaims: [],
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROGRESS,
        records: {},
        seenTips: [],
        ownedSkins: ['snow'],
        ownedThemes: ['amber'],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      records: parsed.records ?? {},
      seenTips: Array.isArray(parsed.seenTips) ? parsed.seenTips : [],
      freeHintsDate: typeof parsed.freeHintsDate === 'string' ? parsed.freeHintsDate : getTodayKey(),
      freeHintsUsed: typeof parsed.freeHintsUsed === 'number' ? parsed.freeHintsUsed : 0,
      starberriesSpent: typeof parsed.starberriesSpent === 'number' ? parsed.starberriesSpent : 0,
      ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0 ? parsed.ownedSkins : ['snow'],
      equippedSkin: typeof parsed.equippedSkin === 'string' ? parsed.equippedSkin : 'snow',
      ownedThemes: Array.isArray(parsed.ownedThemes) && parsed.ownedThemes.length > 0 ? parsed.ownedThemes : ['amber'],
      equippedTheme: typeof parsed.equippedTheme === 'string' ? parsed.equippedTheme : 'amber',
      bonusHints: typeof parsed.bonusHints === 'number' ? parsed.bonusHints : 0,
      dailyGiftDate: typeof parsed.dailyGiftDate === 'string' ? parsed.dailyGiftDate : '',
      dailyGiftStreak: typeof parsed.dailyGiftStreak === 'number' ? parsed.dailyGiftStreak : 0,
      dailyAdCoinsDate: typeof parsed.dailyAdCoinsDate === 'string' ? parsed.dailyAdCoinsDate : getTodayKey(),
      dailyAdCoinsEarned: typeof parsed.dailyAdCoinsEarned === 'number' ? parsed.dailyAdCoinsEarned : 0,
      questClaims: Array.isArray(parsed.questClaims) ? parsed.questClaims : [],
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      records: {},
      seenTips: [],
      ownedSkins: ['snow'],
      ownedThemes: ['amber'],
    };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues in restricted webviews
  }
}

