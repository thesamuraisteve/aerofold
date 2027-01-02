import { sanitizeBlueprint } from './aerodynamics.js';
import { createDefaultControlBindings, sanitizeControlBindings } from './controls.js';
import type { LeaderboardEntry, PlaneBlueprint, UserSettings } from './types.js';

const KEYS = {
  BLUEPRINTS: 'aerofold:v1:blueprints',
  ACTIVE: 'aerofold:v1:active',
  LEADERBOARD: 'aerofold:v1:leaderboard',
  SETTINGS: 'aerofold:v1:settings'
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

export function loadSavedBlueprints(store: StorageLike | null = getDefaultStorage()): PlaneBlueprint[] {
  if (!store) return [];
  try {
    const raw = store.getItem(KEYS.BLUEPRINTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => sanitizeBlueprint(item));
  } catch {
    return [];
  }
}

export function saveBlueprintToHangar(
  bp: PlaneBlueprint,
  store: StorageLike | null = getDefaultStorage()
): PlaneBlueprint[] {
  const clean = sanitizeBlueprint(bp);
  const list = loadSavedBlueprints(store);
  const idx = list.findIndex((item) => item.id === clean.id);
  if (idx >= 0) {
    list[idx] = clean;
  } else {
    list.unshift(clean);
  }
  const trimmed = list.slice(0, 16);
  if (store) {
    try {
      store.setItem(KEYS.BLUEPRINTS, JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors
    }
  }
  return trimmed;
}

export function deleteBlueprintFromHangar(
  id: string,
  store: StorageLike | null = getDefaultStorage()
): PlaneBlueprint[] {
  const list = loadSavedBlueprints(store).filter((item) => item.id !== id);
  if (store) {
    try {
      store.setItem(KEYS.BLUEPRINTS, JSON.stringify(list));
    } catch {
      // Ignore quota errors
    }
  }
  return list;
}

export function loadActiveBlueprint(store: StorageLike | null = getDefaultStorage()): PlaneBlueprint | null {
  if (!store) return null;
  try {
    const raw = store.getItem(KEYS.ACTIVE);
    if (!raw) return null;
    return sanitizeBlueprint(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveActiveBlueprint(bp: PlaneBlueprint, store: StorageLike | null = getDefaultStorage()): void {
  if (!store) return;
  try {
    store.setItem(KEYS.ACTIVE, JSON.stringify(sanitizeBlueprint(bp)));
  } catch {
    // Ignore quota errors
  }
}

export function loadLeaderboard(store: StorageLike | null = getDefaultStorage()): LeaderboardEntry[] {
  if (!store) return [];
  try {
    const raw = store.getItem(KEYS.LEADERBOARD);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is LeaderboardEntry => Boolean(e && typeof e.score === 'number' && typeof e.planeName === 'string'))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function recordScore(
  entry: Omit<LeaderboardEntry, 'id' | 'date'>,
  store: StorageLike | null = getDefaultStorage()
): LeaderboardEntry[] {
  const list = loadLeaderboard(store);
  const full: LeaderboardEntry = {
    ...entry,
    id: `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  };
  list.push(full);
  list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, 10);
  if (store) {
    try {
      store.setItem(KEYS.LEADERBOARD, JSON.stringify(top));
    } catch {
      // Ignore quota errors
    }
  }
  return top;
}

export function loadSettings(store: StorageLike | null = getDefaultStorage()): UserSettings {
  const defaults: UserSettings = {
    muted: false,
    mouseAim: true,
    showFoldLines: true,
    mouseSensitivity: 1.0,
    invertMouseY: false,
    bindings: createDefaultControlBindings()
  };
  if (!store) return defaults;
  try {
    const raw = store.getItem(KEYS.SETTINGS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    const sens = typeof parsed.mouseSensitivity === 'number' && Number.isFinite(parsed.mouseSensitivity)
      ? Math.max(0.4, Math.min(2.2, parsed.mouseSensitivity))
      : 1.0;
    return {
      muted: Boolean(parsed.muted),
      mouseAim: parsed.mouseAim !== undefined ? Boolean(parsed.mouseAim) : true,
      showFoldLines: parsed.showFoldLines !== undefined ? Boolean(parsed.showFoldLines) : true,
      mouseSensitivity: sens,
      invertMouseY: Boolean(parsed.invertMouseY),
      bindings: sanitizeControlBindings(parsed.bindings)
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: UserSettings, store: StorageLike | null = getDefaultStorage()): void {
  if (!store) return;
  try {
    store.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}
