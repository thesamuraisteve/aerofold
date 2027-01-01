import { describe, expect, it } from 'vitest';
import {
  buildWavePlan,
  circlesOverlap,
  computeLeadAimAngle,
  computeThermalEffect,
  pickSafeSpawnPosition,
  segmentIntersectsCircle,
  steerAngleTowards,
  wrapAngle
} from '../src/engine/physics.js';
import type { ThermalZone } from '../src/types.js';

describe('Physics, collision, AI targeting & wave scaling', () => {
  it('wraps angles into [-PI, PI] and steers via the shortest angular arc', () => {
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(Math.PI, 5);
    expect(wrapAngle(-Math.PI * 3)).toBeCloseTo(-Math.PI, 5);

    // Steering from +170 deg towards -170 deg should cross +180/-180, not go backwards 340 deg
    const start = (170 * Math.PI) / 180;
    const target = (-170 * Math.PI) / 180;
    const stepped = steerAngleTowards(start, target, (15 * Math.PI) / 180);
    // Expected: 170 + 15 = 185 deg -> -175 deg
    expect(stepped).toBeCloseTo((-175 * Math.PI) / 180, 4);
  });

  it('detects circle-circle overlaps accurately at boundary and separation', () => {
    expect(circlesOverlap(0, 0, 10, 18, 0, 10)).toBe(true);
    expect(circlesOverlap(0, 0, 10, 20, 0, 10)).toBe(true);
    expect(circlesOverlap(0, 0, 10, 21, 0, 10)).toBe(false);
  });

  it('detects piercing laser line-segment vs circle intersections accurately', () => {
    // Horizontal beam from (0,0) to (500,0)
    expect(segmentIntersectsCircle(0, 0, 500, 0, 250, 8, 12)).toBe(true);
    expect(segmentIntersectsCircle(0, 0, 500, 0, 250, 25, 12)).toBe(false);
    // Behind origin should NOT hit
    expect(segmentIntersectsCircle(0, 0, 500, 0, -50, 0, 12)).toBe(false);
    // Beyond end of beam should NOT hit
    expect(segmentIntersectsCircle(0, 0, 500, 0, 540, 0, 12)).toBe(false);
  });

  it('computes swirling thermal updraft forces & energy regen inside zone and zero outside', () => {
    const thermals: ThermalZone[] = [
      { id: 1, x: 200, y: 200, radius: 100, strength: 160, swirlDir: 1, phase: 0 }
    ];

    const outside = computeThermalEffect(400, 400, thermals);
    expect(outside.inside).toBe(false);
    expect(outside.fx).toBe(0);
    expect(outside.fy).toBe(0);
    expect(outside.energyBonusPerSec).toBe(0);

    const inside = computeThermalEffect(240, 200, thermals);
    expect(inside.inside).toBe(true);
    expect(Math.hypot(inside.fx, inside.fy)).toBeGreaterThan(50);
    expect(inside.energyBonusPerSec).toBeGreaterThan(10);
    // At (240, 200) -> dx=+40, dy=0 -> tangent (+swirlDir) points +Y
    expect(inside.fy).toBeGreaterThan(0);
  });

  it('leads moving targets ahead of their current position for AI interceptors', () => {
    // Shooter at (0,0), target at (300, 0) moving downward (+Y) at 200 px/s
    const directAngle = 0;
    const leadAngle = computeLeadAimAngle(0, 0, 300, 0, 0, 200, 500);
    expect(leadAngle).toBeGreaterThan(directAngle);
    expect(leadAngle).toBeLessThan(Math.PI / 3);
  });

  it('picks safe enemy spawn coordinates outside the minimum player distance', () => {
    const player = { x: 640, y: 360 };
    for (let i = 0; i < 25; i++) {
      const pos = pickSafeSpawnPosition(1280, 720, player, 260);
      expect(Math.hypot(pos.x - player.x, pos.y - player.y)).toBeGreaterThanOrEqual(260);
    }
  });

  it('spawns opening-wave enemies cleanly near top/side edges at least 320px from lower-center player', () => {
    const player = { x: 640, y: 720 * 0.72 };
    for (let i = 0; i < 40; i++) {
      const pos = pickSafeSpawnPosition(1280, 720, player, 320, Math.random, true);
      expect(Math.hypot(pos.x - player.x, pos.y - player.y)).toBeGreaterThanOrEqual(320);
      expect(pos.y).toBeLessThanOrEqual(720 * 0.52);
    }
  });

  it('scales enemy composition and triggers Ace Boss waves every 4th wave', () => {
    const w1 = buildWavePlan(1);
    const w3 = buildWavePlan(3);
    const w4 = buildWavePlan(4);
    const w8 = buildWavePlan(8);

    expect(w1.isBossWave).toBe(false);
    expect(w1.enemies.some((g) => g.kind === 'scout-dart')).toBe(true);

    expect(w3.enemies.some((g) => g.kind === 'interceptor')).toBe(true);
    expect(w3.enemies.some((g) => g.kind === 'paper-bomber')).toBe(true);
    expect(w3.hpScale).toBeGreaterThan(w1.hpScale);

    expect(w4.isBossWave).toBe(true);
    expect(w4.enemies.some((g) => g.kind === 'ace-boss')).toBe(true);
    expect(w4.banner).toContain('ACE BOSS');

    expect(w8.isBossWave).toBe(true);
    expect(w8.hpScale).toBeGreaterThan(w4.hpScale);
    expect(w8.banner).not.toBe(w4.banner);
  });
});
