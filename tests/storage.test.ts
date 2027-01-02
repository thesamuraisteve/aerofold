import { describe, expect, it } from 'vitest';
import { createDefaultBlueprint } from '../src/catalog.js';
import { createDefaultControlBindings } from '../src/controls.js';
import {
  deleteBlueprintFromHangar,
  loadActiveBlueprint,
  loadLeaderboard,
  loadSavedBlueprints,
  loadSettings,
  recordScore,
  saveActiveBlueprint,
  saveBlueprintToHangar,
  saveSettings,
  type StorageLike
} from '../src/storage.js';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    }
  };
}

describe('Hangar & Leaderboard local persistence', () => {
  it('saves, updates, lists, and deletes custom plane blueprints', () => {
    const store = createMemoryStorage();
    const bp1 = { ...createDefaultBlueprint(), id: 'bp-1', name: 'Origami Ace' };
    const bp2 = { ...createDefaultBlueprint(), id: 'bp-2', name: 'Paper Phantom' };

    saveBlueprintToHangar(bp1, store);
    saveBlueprintToHangar(bp2, store);
    expect(loadSavedBlueprints(store)).toHaveLength(2);

    // Updating same ID replaces rather than duplicates
    saveBlueprintToHangar({ ...bp1, name: 'Origami Ace Mk.II' }, store);
    const loaded = loadSavedBlueprints(store);
    expect(loaded).toHaveLength(2);
    expect(loaded.find((b) => b.id === 'bp-1')?.name).toBe('Origami Ace Mk.II');

    deleteBlueprintFromHangar('bp-2', store);
    expect(loadSavedBlueprints(store).map((b) => b.id)).toEqual(['bp-1']);
  });

  it('persists active blueprint and user settings cleanly', () => {
    const store = createMemoryStorage();
    const bp = { ...createDefaultBlueprint(), name: 'Active Dart', wing: 'swept-delta' as const };
    saveActiveBlueprint(bp, store);
    expect(loadActiveBlueprint(store)?.wing).toBe('swept-delta');

    const customSettings = {
      muted: true,
      mouseAim: true,
      showFoldLines: false,
      mouseSensitivity: 1.4,
      invertMouseY: true,
      bindings: { ...createDefaultControlBindings(), launchMissile: 'KeyG' }
    };
    saveSettings(customSettings, store);
    expect(loadSettings(store)).toEqual(customSettings);
  });

  it('sorts leaderboard scores descending and caps entries at top 10', () => {
    const store = createMemoryStorage();
    for (let i = 1; i <= 13; i++) {
      recordScore(
        {
          planeName: `Plane ${i}`,
          score: i * 1000,
          wave: i,
          kills: i * 3,
          grade: 'A'
        },
        store
      );
    }

    const board = loadLeaderboard(store);
    expect(board).toHaveLength(10);
    expect(board[0]?.score).toBe(13000);
    expect(board[9]?.score).toBe(4000);
  });

  it('recovers gracefully from corrupted storage payloads', () => {
    const store = createMemoryStorage();
    store.setItem('aerofold:v1:blueprints', '{not-json');
    store.setItem('aerofold:v1:leaderboard', 'corrupt');
    store.setItem('aerofold:v1:settings', 'oops');

    expect(loadSavedBlueprints(store)).toEqual([]);
    expect(loadLeaderboard(store)).toEqual([]);
    expect(loadSettings(store)).toEqual({
      muted: false,
      mouseAim: true,
      showFoldLines: true,
      mouseSensitivity: 1.0,
      invertMouseY: false,
      bindings: createDefaultControlBindings()
    });
  });
});
