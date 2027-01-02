import {
  type Basis3D,
  type FlareDecoy,
  GRAVITY_MS2,
  type Vec3,
  add3,
  clamp,
  cross3,
  dist3,
  dot3,
  evaluateMissileFlareSpoof,
  len3,
  normalize3,
  projectPoint3D,
  scale3,
  sub3,
  vec3
} from './flight3d.js';

export type MissileArchetypeId = 'aim9x' | 'aim120c' | 'aim7m';

export type MissileGuidanceKind = 'ir' | 'arh' | 'sarh';

export type MissileFlightPhase = 'boost' | 'sustain' | 'coast' | 'ballistic';

export interface MissileSpec {
  id: MissileArchetypeId;
  code: string;
  name: string;
  foxCall: 'FOX 1' | 'FOX 2' | 'FOX 3';
  guidance: MissileGuidanceKind;
  guidanceLabel: string;
  maxRangeM: number;
  noEscapeRangeM: number;
  minRangeM: number;
  seekerConeDeg: number;
  lockTimeSec: number;
  boostDurationSec: number;
  boostAccelMs2: number;
  sustainDurationSec: number;
  sustainAccelMs2: number;
  maxSpeedMs: number;
  minManeuverSpeedMs: number;
  dragCoeff: number;
  maxLoadG: number;
  navGainN: number; // Proportional Navigation constant (real missiles: 3.5..5.0)
  proximityFuzeM: number;
  damage: number;
  flareSusceptibility: number; // 0 = immune to flares, 1 = standard IR seeker
  chaffSusceptibility: number; // 0 = immune to chaff, 1 = radar seeker
  loftAngleRad: number; // Midcourse upward loft for BVR energy preservation
  pitbullRangeM: number; // Active terminal seeker range (ARH only)
  maxLifetimeSec: number;
  bodyLengthM: number;
  bodyColor: string;
  noseColor: string;
  finColor: string;
  smokeColor: string;
  flameColor: string;
}

export const MISSILE_SPECS: Record<MissileArchetypeId, MissileSpec> = {
  aim9x: {
    id: 'aim9x',
    code: 'AIM-9X',
    name: 'AIM-9X Sidewinder',
    foxCall: 'FOX 2',
    guidance: 'ir',
    guidanceLabel: 'IR ALL-ASPECT',
    maxRangeM: 3400,
    noEscapeRangeM: 1850,
    minRangeM: 180,
    seekerConeDeg: 18,
    lockTimeSec: 0.95,
    boostDurationSec: 2.4,
    boostAccelMs2: 340,
    sustainDurationSec: 0,
    sustainAccelMs2: 0,
    maxSpeedMs: 850, // ~Mach 2.5
    minManeuverSpeedMs: 145,
    dragCoeff: 0.00022,
    maxLoadG: 35,
    navGainN: 4.2,
    proximityFuzeM: 22,
    damage: 115,
    flareSusceptibility: 0.95,
    chaffSusceptibility: 0,
    loftAngleRad: 0,
    pitbullRangeM: 3400,
    maxLifetimeSec: 9.5,
    bodyLengthM: 3.0,
    bodyColor: '#f1f5f9',
    noseColor: '#1e293b',
    finColor: '#334155',
    smokeColor: 'rgba(241, 245, 249, 0.72)',
    flameColor: '#fb923c'
  },
  aim120c: {
    id: 'aim120c',
    code: 'AIM-120C',
    name: 'AIM-120C AMRAAM',
    foxCall: 'FOX 3',
    guidance: 'arh',
    guidanceLabel: 'ACTIVE RADAR (BVR)',
    maxRangeM: 6400,
    noEscapeRangeM: 3300,
    minRangeM: 420,
    seekerConeDeg: 14,
    lockTimeSec: 1.25,
    boostDurationSec: 2.1,
    boostAccelMs2: 390,
    sustainDurationSec: 4.0,
    sustainAccelMs2: 115,
    maxSpeedMs: 1220, // ~Mach 3.6
    minManeuverSpeedMs: 175,
    dragCoeff: 0.00014,
    maxLoadG: 30,
    navGainN: 4.5,
    proximityFuzeM: 26,
    damage: 138,
    flareSusceptibility: 0.0, // Radar missile ignores thermal flares!
    chaffSusceptibility: 0.65,
    loftAngleRad: 0.24,
    pitbullRangeM: 1800,
    maxLifetimeSec: 14.0,
    bodyLengthM: 3.7,
    bodyColor: '#e2e8f0',
    noseColor: '#f8fafc',
    finColor: '#475569',
    smokeColor: 'rgba(226, 232, 240, 0.65)',
    flameColor: '#fde047'
  },
  aim7m: {
    id: 'aim7m',
    code: 'AIM-7M',
    name: 'AIM-7M Sparrow',
    foxCall: 'FOX 1',
    guidance: 'sarh',
    guidanceLabel: 'SEMI-ACTIVE RADAR',
    maxRangeM: 5200,
    noEscapeRangeM: 2500,
    minRangeM: 340,
    seekerConeDeg: 12,
    lockTimeSec: 1.15,
    boostDurationSec: 2.6,
    boostAccelMs2: 360,
    sustainDurationSec: 2.8,
    sustainAccelMs2: 95,
    maxSpeedMs: 1120, // ~Mach 3.3
    minManeuverSpeedMs: 165,
    dragCoeff: 0.00017,
    maxLoadG: 22,
    navGainN: 3.8,
    proximityFuzeM: 25,
    damage: 128,
    flareSusceptibility: 0.0,
    chaffSusceptibility: 0.85,
    loftAngleRad: 0.14,
    pitbullRangeM: 0,
    maxLifetimeSec: 12.0,
    bodyLengthM: 3.6,
    bodyColor: '#cbd5e1',
    noseColor: '#ffffff',
    finColor: '#1e293b',
    smokeColor: 'rgba(248, 250, 252, 0.82)',
    flameColor: '#f97316'
  }
};

export const MISSILE_ORDER: MissileArchetypeId[] = ['aim9x', 'aim120c', 'aim7m'];

export interface ChaffCloud {
  pos: Vec3;
  vel: Vec3;
  life: number;
  maxLife: number;
  rcsStrength: number; // 0..1 radar cross section bloom
}

export interface RealMissile3D {
  id: number;
  archetype: MissileArchetypeId;
  fromPlayer: boolean;
  pos: Vec3;
  prevPos: Vec3;
  vel: Vec3;
  speed: number;
  age: number;
  maxLife: number;
  phase: MissileFlightPhase;
  targetId: number | null;
  spoofedTarget: Vec3 | null;
  pitbullActive: boolean;
  damage: number;
  currentG: number;
  trail: Array<{ pos: Vec3; burning: boolean }>;
}

export function createMissileLoadout(totalMissiles: number): Record<MissileArchetypeId, number> {
  const total = Math.max(4, totalMissiles);
  const aim9x = Math.max(2, Math.ceil(total * 0.5));
  const aim120c = Math.max(1, Math.floor(total * 0.34));
  const aim7m = Math.max(1, total - aim9x - aim120c);
  return { aim9x, aim120c, aim7m };
}

export function createRealMissile3D(params: {
  id: number;
  archetype: MissileArchetypeId;
  fromPlayer: boolean;
  pos: Vec3;
  launchDir: Vec3;
  launcherSpeed: number;
  targetId: number | null;
  damageBonus?: number;
}): RealMissile3D {
  const spec = MISSILE_SPECS[params.archetype];
  const dir = normalize3(params.launchDir);
  const initialSpeed = Math.max(180, params.launcherSpeed + 45);
  return {
    id: params.id,
    archetype: params.archetype,
    fromPlayer: params.fromPlayer,
    pos: { ...params.pos },
    prevPos: { ...params.pos },
    vel: scale3(dir, initialSpeed),
    speed: initialSpeed,
    age: 0,
    maxLife: spec.maxLifetimeSec,
    phase: 'boost',
    targetId: params.targetId,
    spoofedTarget: null,
    pitbullActive: spec.guidance === 'ir',
    damage: Math.round(spec.damage + (params.damageBonus ?? 0)),
    currentG: 1,
    trail: [{ pos: { ...params.pos }, burning: true }]
  };
}

export interface MissileStepContext {
  targetPos: Vec3 | null;
  targetVel: Vec3 | null;
  launcherForward?: Vec3; // Used for SARH illumination check
  launcherPos?: Vec3;
  flares: FlareDecoy[];
  chaff: ChaffCloud[];
}

export interface MissileStepResult {
  detonated: boolean;
  expired: boolean;
  spoofedBy: 'flare' | 'chaff' | null;
  wentPitbull: boolean;
}

function evaluateChaffSpoof(
  missilePos: Vec3,
  missileVel: Vec3,
  targetPos: Vec3,
  targetVel: Vec3,
  chaffClouds: ChaffCloud[],
  susceptibility: number
): Vec3 | null {
  if (susceptibility <= 0 || chaffClouds.length === 0) return null;
  const mDir = normalize3(missileVel);
  const tSpeed = len3(targetVel);
  // Radar chaff works much better when target is beaming/notching (perpendicular to missile line of sight)
  const los = normalize3(sub3(targetPos, missilePos));
  const aspectCos = tSpeed > 20 ? Math.abs(dot3(normalize3(targetVel), los)) : 1;
  const notchBonus = 1 + (1 - aspectCos) * 0.85;

  let best: Vec3 | null = null;
  let bestScore = 0;

  for (const c of chaffClouds) {
    if (c.life <= 0) continue;
    const toChaff = sub3(c.pos, missilePos);
    const d = len3(toChaff);
    if (d < 8 || d > 360) continue;
    const cosAng = dot3(mDir, scale3(toChaff, 1 / d));
    if (cosAng < 0.45) continue;
    const score = c.rcsStrength * susceptibility * notchBonus * cosAng * (1 - d / 400);
    if (score > bestScore) {
      bestScore = score;
      best = c.pos;
    }
  }
  return bestScore >= 0.32 ? best : null;
}

/**
 * Closest point distance between segment AB and point P (for fast supersonic proximity fuze checks).
 */
export function pointToSegmentDistance3D(a: Vec3, b: Vec3, p: Vec3): number {
  const ab = sub3(b, a);
  const abLenSq = dot3(ab, ab);
  if (abLenSq < 1e-6) return dist3(a, p);
  const t = clamp(dot3(sub3(p, a), ab) / abLenSq, 0, 1);
  const closest = add3(a, scale3(ab, t));
  return dist3(closest, p);
}

/**
 * Advances a realistically modeled air-to-air missile by dt seconds:
 * - Boost -> Sustain -> Coast propulsion stages + quadratic aerodynamic drag + gravity
 * - True 3D Proportional Navigation (PN) guidance clamped to structural G limit & airspeed authority
 * - Midcourse lofting on BVR radar missiles (AIM-120C, AIM-7M)
 * - Realistic countermeasure physics (IR flares decoy AIM-9X; radar chaff decoys AIM-7M/AIM-120C)
 * - Proximity fuze CPA check along supersonic movement segment
 */
export function stepRealMissile3D(
  m: RealMissile3D,
  ctx: MissileStepContext,
  dt: number
): MissileStepResult {
  const spec = MISSILE_SPECS[m.archetype];
  const safeDt = clamp(dt, 0.001, 0.05);
  m.age += safeDt;

  if (m.age >= m.maxLife || m.pos.y < 8) {
    return { detonated: false, expired: true, spoofedBy: null, wentPitbull: false };
  }

  // 1. Determine propulsion phase
  const boostEnd = spec.boostDurationSec;
  const sustainEnd = boostEnd + spec.sustainDurationSec;
  let thrustAccel = 0;
  if (m.age <= boostEnd) {
    m.phase = 'boost';
    thrustAccel = spec.boostAccelMs2;
  } else if (m.age <= sustainEnd) {
    m.phase = 'sustain';
    thrustAccel = spec.sustainAccelMs2;
  } else if (m.speed >= spec.minManeuverSpeedMs) {
    m.phase = 'coast';
  } else {
    m.phase = 'ballistic';
  }

  // 2. Countermeasure spoofing (only if not already decoyed and target exists)
  let spoofedBy: 'flare' | 'chaff' | null = null;
  if (!m.spoofedTarget && ctx.targetPos && m.age > 0.25) {
    if (spec.flareSusceptibility > 0 && ctx.flares.length > 0) {
      const flarePos = evaluateMissileFlareSpoof(m.pos, m.vel, ctx.targetPos, ctx.flares, 260);
      if (flarePos) {
        m.spoofedTarget = { ...flarePos };
        spoofedBy = 'flare';
      }
    } else if (spec.chaffSusceptibility > 0 && ctx.chaff.length > 0 && ctx.targetVel) {
      const chaffPos = evaluateChaffSpoof(
        m.pos,
        m.vel,
        ctx.targetPos,
        ctx.targetVel,
        ctx.chaff,
        spec.chaffSusceptibility
      );
      if (chaffPos) {
        m.spoofedTarget = { ...chaffPos };
        spoofedBy = 'chaff';
      }
    }
  }

  // 3. Determine active tracking target + SARH illumination / ARH Pitbull logic
  let wentPitbull = false;
  let trackPos: Vec3 | null = m.spoofedTarget;
  let trackVel: Vec3 = vec3(0, 0, 0);

  if (!trackPos && ctx.targetPos) {
    const distToTgt = dist3(m.pos, ctx.targetPos);
    if (spec.guidance === 'arh' && !m.pitbullActive && distToTgt <= spec.pitbullRangeM) {
      m.pitbullActive = true;
      wentPitbull = true;
    }

    let hasGuidanceSignal = true;
    // Semi-Active Radar Homing (AIM-7M) loses guidance if launcher turns > 65 deg off target
    if (spec.guidance === 'sarh' && ctx.launcherForward && ctx.launcherPos) {
      const toTgtFromLauncher = normalize3(sub3(ctx.targetPos, ctx.launcherPos));
      if (dot3(ctx.launcherForward, toTgtFromLauncher) < Math.cos((65 * Math.PI) / 180)) {
        hasGuidanceSignal = false;
      }
    }

    // Seeker gimbal cone limit (68 deg off missile nose)
    if (hasGuidanceSignal) {
      const mDir = normalize3(m.vel);
      const toTgtDir = normalize3(sub3(ctx.targetPos, m.pos));
      if (dot3(mDir, toTgtDir) > Math.cos((72 * Math.PI) / 180)) {
        trackPos = ctx.targetPos;
        trackVel = ctx.targetVel ?? vec3(0, 0, 0);
      }
    }
  }

  // 4. True 3D Proportional Navigation (PN) lateral acceleration
  const curDir = normalize3(m.vel);
  let lateralAccel = vec3(0, 0, 0);

  if (trackPos && m.phase !== 'ballistic') {
    const rVec = sub3(trackPos, m.pos);
    const rDist = len3(rVec);
    if (rDist > 1) {
      // Midcourse BVR lofting: bias aim upward during boost/sustain when far away
      let effectiveTarget = trackPos;
      if (spec.loftAngleRad > 0 && rDist > 1900 && !m.pitbullActive && m.age < sustainEnd + 1.2) {
        effectiveTarget = {
          x: trackPos.x,
          y: trackPos.y + Math.min(850, rDist * Math.tan(spec.loftAngleRad) * 0.65),
          z: trackPos.z
        };
      }

      const relR = sub3(effectiveTarget, m.pos);
      const relRSq = Math.max(1, dot3(relR, relR));
      const relV = sub3(trackVel, m.vel);
      // Angular velocity of Line-of-Sight vector: omega = (R x V_rel) / |R|^2
      const losOmega = scale3(cross3(relR, relV), 1 / relRSq);
      // PN acceleration perpendicular to missile velocity: a_pn = N * (omega x V_m) + lead bias
      const pnAccel = scale3(cross3(losOmega, m.vel), spec.navGainN);
      // Add gentle pure-pursuit centering for very slow/stationary targets or initial rail turn
      const wantDir = normalize3(relR);
      const perpErr = sub3(wantDir, scale3(curDir, dot3(wantDir, curDir)));
      const combined = add3(pnAccel, scale3(perpErr, m.speed * 2.1));

      // Remove component along curDir so guidance only turns the missile
      const pureLat = sub3(combined, scale3(curDir, dot3(combined, curDir)));
      const latMag = len3(pureLat);

      // Aerodynamic G-authority scales with dynamic pressure, capped at structural maxLoadG
      const speedAuthority = clamp((m.speed / Math.max(180, spec.maxSpeedMs * 0.55)) ** 1.4, 0.2, 1.0);
      const maxAccelMs2 = spec.maxLoadG * GRAVITY_MS2 * speedAuthority;
      if (latMag > 1e-4) {
        const clampedMag = Math.min(latMag, maxAccelMs2);
        lateralAccel = scale3(pureLat, clampedMag / latMag);
        m.currentG = clampedMag / GRAVITY_MS2;
      } else {
        m.currentG = 1;
      }
    }
  } else {
    m.currentG = 1;
  }

  // 5. Longitudinal acceleration: thrust - parasitic drag - induced turn drag - gravity
  const altDensity = clamp(1 - m.pos.y / 14000, 0.45, 1.0);
  const parasiticDrag = spec.dragCoeff * m.speed * m.speed * altDensity;
  const inducedDrag = Math.max(0, m.currentG - 2) * 1.45;
  const gravityAlong = -GRAVITY_MS2 * curDir.y;

  const nextSpeed = clamp(
    m.speed + (thrustAccel - parasiticDrag - inducedDrag + gravityAlong) * safeDt,
    60,
    spec.maxSpeedMs
  );

  // Apply lateral PN acceleration + slight gravity droop when ballistic
  const gravDroop = m.phase === 'ballistic' ? vec3(0, -GRAVITY_MS2, 0) : vec3(0, 0, 0);
  const turnedVel = add3(add3(m.vel, scale3(lateralAccel, safeDt)), scale3(gravDroop, safeDt));
  const nextDir = normalize3(turnedVel);

  m.prevPos = { ...m.pos };
  m.speed = nextSpeed;
  m.vel = scale3(nextDir, nextSpeed);
  m.pos = add3(m.pos, scale3(m.vel, safeDt));

  const burning = m.phase === 'boost' || m.phase === 'sustain';
  m.trail.push({ pos: { ...m.pos }, burning });
  if (m.trail.length > 34) m.trail.shift();

  // 6. Supersonic Proximity Fuze CPA check against live target (only if not spoofed)
  let detonated = false;
  if (!m.spoofedTarget && ctx.targetPos && m.age > 0.14) {
    const cpa = pointToSegmentDistance3D(m.prevPos, m.pos, ctx.targetPos);
    if (cpa <= spec.proximityFuzeM) {
      detonated = true;
    }
  }

  return { detonated, expired: false, spoofedBy, wentPitbull };
}

/**
 * Computes Dynamic Launch Zone (DLZ) envelope status for the HUD.
 */
export function evaluateMissileDlz(
  archetype: MissileArchetypeId,
  rangeM: number
): { inMaxRange: boolean; inNoEscape: boolean; tooClose: boolean; normalizedBar: number } {
  const spec = MISSILE_SPECS[archetype];
  return {
    inMaxRange: rangeM <= spec.maxRangeM && rangeM >= spec.minRangeM,
    inNoEscape: rangeM <= spec.noEscapeRangeM && rangeM >= spec.minRangeM,
    tooClose: rangeM < spec.minRangeM,
    normalizedBar: clamp(1 - rangeM / spec.maxRangeM, 0, 1)
  };
}

/**
 * Renders a realistically modeled 3D air-to-air missile:
 * - Cylindrical tapered fuselage with seeker nose cone
 * - Cruciform forward canards/strakes & tail delta fins
 * - Supersonic Mach-diamond rocket motor plume during Boost / Sustain
 * - Thick billowing smoke contrail during motor burn + subtle vapor trail during coast
 */
export function renderRealMissile3D(
  ctx: CanvasRenderingContext2D,
  m: RealMissile3D,
  camPos: Vec3,
  camBasis: Basis3D,
  width: number,
  height: number,
  fovRad: number
): void {
  const spec = MISSILE_SPECS[m.archetype];

  // 1. Render rocket exhaust contrail (thick smoke when burning, wispy when coasting)
  if (m.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < m.trail.length; i++) {
      const a = m.trail[i - 1]!;
      const b = m.trail[i]!;
      const pa = projectPoint3D(a.pos, camPos, camBasis, width, height, fovRad);
      const pb = projectPoint3D(b.pos, camPos, camBasis, width, height, fovRad);
      if (!pa.visible || !pb.visible) continue;
      const t = i / m.trail.length;
      const smokeW = a.burning ? Math.max(1.5, Math.min(9, pa.scale * 2.2 * t)) : Math.max(0.8, pa.scale * 0.7 * t);
      ctx.globalAlpha = a.burning ? t * 0.72 : t * 0.25;
      ctx.strokeStyle = m.fromPlayer ? spec.smokeColor : 'rgba(254, 202, 202, 0.75)';
      ctx.lineWidth = smokeW;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Project 3D missile body, seeker dome, and cruciform fins
  const forward = normalize3(m.vel);
  const upRef = Math.abs(forward.y) > 0.92 ? vec3(1, 0, 0) : vec3(0, 1, 0);
  const right = normalize3(cross3(upRef, forward));
  const up = normalize3(cross3(forward, right));

  // Scale slightly above 1:1 at long range so missile silhouette reads cleanly in 3D sky
  const centerProj = projectPoint3D(m.pos, camPos, camBasis, width, height, fovRad);
  if (!centerProj.visible) return;

  const visualScale = Math.max(1.8, Math.min(4.8, 1.8 + centerProj.z / 700));
  const halfLen = spec.bodyLengthM * 0.5 * visualScale;
  const finSpan = 0.72 * visualScale;

  const noseTip = add3(m.pos, scale3(forward, halfLen * 1.25));
  const noseBase = add3(m.pos, scale3(forward, halfLen * 0.72));
  const tailPos = add3(m.pos, scale3(forward, -halfLen));
  const canardPos = add3(m.pos, scale3(forward, halfLen * 0.35));

  const pNose = projectPoint3D(noseTip, camPos, camBasis, width, height, fovRad);
  const pNoseBase = projectPoint3D(noseBase, camPos, camBasis, width, height, fovRad);
  const pTail = projectPoint3D(tailPos, camPos, camBasis, width, height, fovRad);
  if (!pNose.visible || !pTail.visible) return;

  const bodyPx = clamp(centerProj.scale * 0.42 * visualScale, 2.2, 7.5);

  ctx.save();
  ctx.lineCap = 'round';

  // Tail cruciform delta fins (horizontal + vertical)
  const finPairs: Array<[Vec3, Vec3]> = [
    [add3(tailPos, scale3(right, -finSpan)), add3(tailPos, scale3(right, finSpan))],
    [add3(tailPos, scale3(up, -finSpan)), add3(tailPos, scale3(up, finSpan))],
    [add3(canardPos, scale3(right, -finSpan * 0.6)), add3(canardPos, scale3(right, finSpan * 0.6))],
    [add3(canardPos, scale3(up, -finSpan * 0.6)), add3(canardPos, scale3(up, finSpan * 0.6))]
  ];
  ctx.strokeStyle = spec.finColor;
  ctx.lineWidth = Math.max(1.4, bodyPx * 0.55);
  for (const [fa, fb] of finPairs) {
    const pfa = projectPoint3D(fa, camPos, camBasis, width, height, fovRad);
    const pfb = projectPoint3D(fb, camPos, camBasis, width, height, fovRad);
    if (!pfa.visible || !pfb.visible) continue;
    ctx.beginPath();
    ctx.moveTo(pfa.x, pfa.y);
    ctx.lineTo(pfb.x, pfb.y);
    ctx.stroke();
  }

  // Main cylindrical fuselage
  ctx.strokeStyle = m.fromPlayer ? spec.bodyColor : '#fca5a5';
  ctx.lineWidth = bodyPx;
  ctx.beginPath();
  ctx.moveTo(pTail.x, pTail.y);
  ctx.lineTo(pNoseBase.x, pNoseBase.y);
  ctx.stroke();

  // Seeker radome / IR nose cone
  ctx.strokeStyle = m.fromPlayer ? spec.noseColor : '#ef4444';
  ctx.lineWidth = Math.max(1.8, bodyPx * 0.85);
  ctx.beginPath();
  ctx.moveTo(pNoseBase.x, pNoseBase.y);
  ctx.lineTo(pNose.x, pNose.y);
  ctx.stroke();

  // Active Rocket Motor Mach-Diamond Flame Plume during Boost / Sustain
  if (m.phase === 'boost' || m.phase === 'sustain') {
    const flameLen = (m.phase === 'boost' ? 1.35 : 0.72) * halfLen;
    const flameTip = add3(tailPos, scale3(forward, -flameLen));
    const pFlame = projectPoint3D(flameTip, camPos, camBasis, width, height, fovRad);
    if (pFlame.visible) {
      ctx.strokeStyle = m.fromPlayer ? spec.flameColor : '#ff4d5e';
      ctx.lineWidth = Math.max(2.6, bodyPx * 1.45);
      ctx.beginPath();
      ctx.moveTo(pTail.x, pTail.y);
      ctx.lineTo(pFlame.x, pFlame.y);
      ctx.stroke();

      // White-hot core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.4, bodyPx * 0.65);
      ctx.beginPath();
      ctx.moveTo(pTail.x, pTail.y);
      ctx.lineTo((pTail.x + pFlame.x) * 0.5, (pTail.y + pFlame.y) * 0.5);
      ctx.stroke();
    }
  }

  ctx.restore();
}
