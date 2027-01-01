import type { EnemyKind, ThermalZone, Vec2 } from '../types.js';

export function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function steerAngleTowards(current: number, target: number, maxStep: number): number {
  const diff = wrapAngle(target - current);
  if (Math.abs(diff) <= maxStep) return wrapAngle(target);
  return wrapAngle(current + Math.sign(diff) * maxStep);
}

export function distanceSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function circlesOverlap(ax: number, ay: number, ar: number, bx: number, by: number, br: number): boolean {
  const r = ar + br;
  return distanceSq(ax, ay, bx, by) <= r * r;
}

/**
 * Checks whether a finite line segment (x1,y1)->(x2,y2) intersects a circle (cx,cy,r).
 * Used for instant piercing laser-beam weapon & boss laser sweep hit detection.
 */
export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return distanceSq(x1, y1, cx, cy) <= r * r;
  let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const nearX = x1 + t * dx;
  const nearY = y1 + t * dy;
  return distanceSq(nearX, nearY, cx, cy) <= r * r;
}

export interface ThermalEffect {
  fx: number;
  fy: number;
  energyBonusPerSec: number;
  inside: boolean;
}

/**
 * Computes combined swirl + lift force from thermal updraft zones on a plane at (x, y).
 */
export function computeThermalEffect(x: number, y: number, thermals: ThermalZone[]): ThermalEffect {
  let fx = 0;
  let fy = 0;
  let energyBonusPerSec = 0;
  let inside = false;

  for (const t of thermals) {
    const dx = x - t.x;
    const dy = y - t.y;
    const dist = Math.hypot(dx, dy);
    if (dist < t.radius && dist > 0.001) {
      inside = true;
      const falloff = 1 - dist / t.radius;
      // Tangential swirl + gentle outward lift slingshot
      const nx = dx / dist;
      const ny = dy / dist;
      const tx = -ny * t.swirlDir;
      const ty = nx * t.swirlDir;
      fx += (tx * t.strength + nx * t.strength * 0.25) * falloff;
      fy += (ty * t.strength + ny * t.strength * 0.25) * falloff;
      energyBonusPerSec += 28 * falloff;
    }
  }

  return { fx, fy, energyBonusPerSec, inside };
}

/**
 * Computes predictive lead-aiming angle for AI dogfighters.
 */
export function computeLeadAimAngle(
  shooterX: number,
  shooterY: number,
  targetX: number,
  targetY: number,
  targetVx: number,
  targetVy: number,
  projectileSpeed: number
): number {
  const dx = targetX - shooterX;
  const dy = targetY - shooterY;
  const dist = Math.hypot(dx, dy);
  const flightTime = Math.min(1.1, dist / Math.max(100, projectileSpeed));
  const leadX = targetX + targetVx * flightTime * 0.65;
  const leadY = targetY + targetVy * flightTime * 0.65;
  return Math.atan2(leadY - shooterY, leadX - shooterX);
}

export interface WaveSpawnPlan {
  wave: number;
  isBossWave: boolean;
  banner: string;
  enemies: Array<{ kind: EnemyKind; count: number }>;
  hpScale: number;
  speedScale: number;
}

export function buildWavePlan(wave: number): WaveSpawnPlan {
  const safeWave = Math.max(1, Math.floor(wave));
  const isBossWave = safeWave % 4 === 0;
  const hpScale = 1 + (safeWave - 1) * 0.14;
  const speedScale = Math.min(1.45, 1 + (safeWave - 1) * 0.045);

  if (isBossWave) {
    const bossIndex = safeWave / 4;
    const bossTitles = ['ORIGAMI VALKYRIE', 'CRIMSON TYPHOON', 'OBSIDIAN SERAPH', 'GOLDEN EMPEROR'];
    const title = bossTitles[(bossIndex - 1) % bossTitles.length]!;
    return {
      wave: safeWave,
      isBossWave: true,
      banner: `WARNING: ACE BOSS — ${title}`,
      enemies: [
        { kind: 'ace-boss', count: 1 },
        { kind: 'scout-dart', count: Math.min(4, 1 + bossIndex) },
        { kind: 'target-drone', count: 2 }
      ],
      hpScale,
      speedScale
    };
  }

  const scouts = 3 + Math.min(5, Math.floor(safeWave * 0.9));
  const interceptors = safeWave >= 2 ? Math.min(5, Math.max(1, Math.floor((safeWave + 1) * 0.65))) : 0;
  const bombers = safeWave >= 3 ? Math.min(3, Math.max(1, Math.floor((safeWave - 1) * 0.5))) : 0;
  const drones = safeWave % 2 === 1 ? 2 : 1;

  const enemies: Array<{ kind: EnemyKind; count: number }> = [{ kind: 'scout-dart', count: scouts }];
  if (interceptors > 0) enemies.push({ kind: 'interceptor', count: interceptors });
  if (bombers > 0) enemies.push({ kind: 'paper-bomber', count: bombers });
  enemies.push({ kind: 'target-drone', count: drones });

  return {
    wave: safeWave,
    isBossWave: false,
    banner: `WAVE ${safeWave} — SCRAMBLE!`,
    enemies,
    hpScale,
    speedScale
  };
}

/**
 * Finds a safe spawn coordinate around the arena edge at least minDistance away from player.
 * When preferTopAndSides is true (e.g. Wave 1), spawns exclusively along the top and upper side edges
 * so bogies never ambush the player from below on launch.
 */
export function pickSafeSpawnPosition(
  width: number,
  height: number,
  player: Vec2,
  minDistance = 320,
  rng: () => number = Math.random,
  preferTopAndSides = false
): Vec2 {
  const margin = 44;
  for (let attempt = 0; attempt < 24; attempt++) {
    let x = margin;
    let y = margin;
    if (preferTopAndSides) {
      const edgeRoll = rng();
      if (edgeRoll < 0.56) {
        // Top edge
        x = width * (0.08 + rng() * 0.84);
        y = -margin;
      } else if (edgeRoll < 0.78) {
        // Upper-right edge
        x = width + margin;
        y = height * (0.06 + rng() * 0.44);
      } else {
        // Upper-left edge
        x = -margin;
        y = height * (0.06 + rng() * 0.44);
      }
    } else {
      const edge = Math.floor(rng() * 4);
      if (edge === 0) {
        x = rng() * width;
        y = -margin;
      } else if (edge === 1) {
        x = width + margin;
        y = rng() * height;
      } else if (edge === 2) {
        x = rng() * width;
        y = height + margin;
      } else {
        x = -margin;
        y = rng() * height;
      }
    }
    if (Math.hypot(x - player.x, y - player.y) >= minDistance) {
      return { x, y };
    }
  }
  // Fallback far upper corner opposite player
  return {
    x: player.x > width / 2 ? -margin : width + margin,
    y: preferTopAndSides ? -margin : player.y > height / 2 ? -margin : height + margin
  };
}
