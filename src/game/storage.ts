import {
  CAR_CATALOG,
  createDefaultSave,
  createDefaultSettings,
  TRACK_CATALOG,
} from './catalog';
import { GameSettings, PlayerSave } from './types';

const SAVE_KEY = 'turbo_racing_3d_save_v1';
const SETTINGS_KEY = 'turbo_racing_3d_settings_v1';

export function loadPlayerSave(): PlayerSave {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerSave>;
    const validCarIds = new Set(CAR_CATALOG.map((c) => c.id));
    const validTrackIds = new Set(TRACK_CATALOG.map((t) => t.id));
    const unlocked = Array.isArray(parsed.unlockedCarIds)
      ? parsed.unlockedCarIds.filter((id) => validCarIds.has(id))
      : [];
    if (!unlocked.includes('apex-gt')) unlocked.unshift('apex-gt');
    const selectedCarId =
      parsed.selectedCarId && unlocked.includes(parsed.selectedCarId)
        ? parsed.selectedCarId
        : 'apex-gt';
    const selectedTrackId =
      parsed.selectedTrackId && validTrackIds.has(parsed.selectedTrackId)
        ? parsed.selectedTrackId
        : 'coastal';
    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
        ? Math.max(0, Math.floor(parsed.coins))
        : fallback.coins,
      selectedCarId,
      unlockedCarIds: unlocked,
      selectedTrackId,
      carPaints: parsed.carPaints && typeof parsed.carPaints === 'object' ? parsed.carPaints : {},
      unlockedPaints: Array.isArray(parsed.unlockedPaints) && parsed.unlockedPaints.length > 0
        ? parsed.unlockedPaints
        : fallback.unlockedPaints,
      upgrades: parsed.upgrades && typeof parsed.upgrades === 'object' ? parsed.upgrades : {},
      bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      racesCompleted: typeof parsed.racesCompleted === 'number' ? parsed.racesCompleted : 0,
      racesWon: typeof parsed.racesWon === 'number' ? parsed.racesWon : 0,
    };
  } catch {
    return fallback;
  }
}

export function persistPlayerSave(save: PlayerSave): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function loadSettings(): GameSettings {
  const fallback = createDefaultSettings();
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sfxVolume: clampNum(parsed.sfxVolume, 0, 1, fallback.sfxVolume),
      musicVolume: clampNum(parsed.musicVolume, 0, 1, fallback.musicVolume),
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : fallback.muted,
      quality:
        parsed.quality === 'auto' ||
        parsed.quality === 'high' ||
        parsed.quality === 'medium' ||
        parsed.quality === 'low'
          ? parsed.quality
          : fallback.quality,
      steeringSensitivity: clampNum(
        parsed.steeringSensitivity,
        0.6,
        1.5,
        fallback.steeringSensitivity,
      ),
      touchControls:
        parsed.touchControls === 'always' ||
        parsed.touchControls === 'auto' ||
        parsed.touchControls === 'hidden'
          ? parsed.touchControls
          : fallback.touchControls,
      autoAccelerate:
        typeof parsed.autoAccelerate === 'boolean'
          ? parsed.autoAccelerate
          : fallback.autoAccelerate,
      cameraMode:
        parsed.cameraMode === 'chase' ||
        parsed.cameraMode === 'far' ||
        parsed.cameraMode === 'hood'
          ? parsed.cameraMode
          : fallback.cameraMode,
    };
  } catch {
    return fallback;
  }
}

export function persistSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}
