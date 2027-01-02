import type { ComputedStats, PlaneBlueprint } from '../types.js';
import { wrapAngle } from './physics.js';

export const METERS_TO_FEET = 3.28084;
export const MS_TO_KNOTS = 1.94384;
export const GRAVITY_MS2 = 9.81;
export const MAX_ALTITUDE_M = 7620; // 25,000 ft
export const MIN_ALTITUDE_M = 16; // soft ground cushion floor

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Basis3D {
  right: Vec3;
  up: Vec3;
  forward: Vec3;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number; // camera-space depth (> 0 is in front)
  scale: number;
  visible: boolean;
}

export interface Flight3DConfig {
  maxMilitarySpeedMs: number;
  wepBonusSpeedMs: number;
  cruiseSpeedMs: number;
  stallSpeedMs: number;
  maxThrustAccel: number;
  wepThrustAccel: number;
  dragCoeff: number;
  pitchRateRad: number;
  rollRateRad: number;
  yawRateRad: number;
  maxTurnG: number;
  afterburnerBurnRate: number;
  afterburnerRegenRate: number;
  radarRangeM: number;
  seekerRangeM: number;
  missileCapacity: number;
  flareCapacity: number;
  cannonFireInterval: number;
  cannonDamage: number;
  muzzleVelocityMs: number;
  maxHp: number;
  hitboxRadiusM: number;
}

export interface AircraftState3D {
  pos: Vec3;
  vel: Vec3;
  yaw: number; // 0 = +Z (North), +PI/2 = +X (East)
  pitch: number; // + = nose up, - = nose down
  roll: number; // + = right wing down (right bank)
  speed: number; // m/s true airspeed
  throttle: number; // 0..1.1 (1.0 = MIL, 1.1 = WEP afterburner)
  afterburnerFuel: number; // 0..100
  wepActive: boolean;
  gLoad: number;
  aoaDeg: number;
  climbRateFpm: number;
  stalling: boolean;
  pullUpWarning: boolean;
  overGWarning: boolean;
  pitchRate: number;
  rollRate: number;
}

export interface FlightControlInput {
  pitchInput: number; // -1..1 (+1 = pitch nose up)
  rollInput: number; // -1..1 (+1 = roll right)
  yawInput: number; // -1..1 (+1 = rudder right)
  throttleDelta: number; // -1..1 rate of throttle change
  wepRequested: boolean;
}

export interface RadarContact {
  id: number;
  relX: number; // -1..1 normalized on scope (+right)
  relY: number; // -1..1 normalized on scope (-up / nose-forward)
  rangeM: number;
  relBearingRad: number;
  altDiffFt: number;
  altRelation: 'high' | 'level' | 'low';
  inRange: boolean;
}

export type SeekerLockState = 'idle' | 'searching' | 'locking' | 'locked';

export interface SeekerUpdateResult {
  targetId: number | null;
  lockProgress: number; // 0..1
  state: SeekerLockState;
  offBoresightRad: number;
}

export interface FlareDecoy {
  pos: Vec3;
  vel: Vec3;
  life: number;
  maxLife: number;
  heatSignature: number; // 0..1
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function add3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

export function len3(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function normalize3(v: Vec3): Vec3 {
  const l = len3(v);
  if (l < 1e-6) return { x: 0, y: 0, z: 1 };
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

export function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Computes orthonormal aircraft basis (right, up, forward) from yaw, pitch, roll.
 * World convention: +X = East, +Y = Up, +Z = North (heading 000 deg).
 * Positive roll banks the right wing down.
 */
export function computeBasisFromEuler(yaw: number, pitch: number, roll: number): Basis3D {
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const sr = Math.sin(roll);
  const cr = Math.cos(roll);

  const forward: Vec3 = {
    x: sy * cp,
    y: sp,
    z: cy * cp
  };

  // Horizontal unrolled right vector
  const r0: Vec3 = {
    x: cy,
    y: 0,
    z: -sy
  };

  // Unrolled up vector (forward x r0)
  const u0: Vec3 = {
    x: -sp * sy,
    y: cp,
    z: -sp * cy
  };

  const right: Vec3 = {
    x: r0.x * cr - u0.x * sr,
    y: r0.y * cr - u0.y * sr,
    z: r0.z * cr - u0.z * sr
  };

  const up: Vec3 = {
    x: u0.x * cr + r0.x * sr,
    y: u0.y * cr + r0.y * sr,
    z: u0.z * cr + r0.z * sr
  };

  return { right, up, forward };
}

/**
 * Converts world point to camera-local coordinates (cx=right, cy=up, cz=forward).
 */
export function worldToCamera(point: Vec3, camPos: Vec3, camBasis: Basis3D): Vec3 {
  const dx = point.x - camPos.x;
  const dy = point.y - camPos.y;
  const dz = point.z - camPos.z;
  return {
    x: dx * camBasis.right.x + dy * camBasis.right.y + dz * camBasis.right.z,
    y: dx * camBasis.up.x + dy * camBasis.up.y + dz * camBasis.up.z,
    z: dx * camBasis.forward.x + dy * camBasis.forward.y + dz * camBasis.forward.z
  };
}

/**
 * Perspective projects a 3D world coordinate onto 2D viewport coordinates.
 */
export function projectPoint3D(
  worldPos: Vec3,
  camPos: Vec3,
  camBasis: Basis3D,
  width: number,
  height: number,
  fovRad = (68 * Math.PI) / 180,
  nearZ = 1.2
): ProjectedPoint {
  const cam = worldToCamera(worldPos, camPos, camBasis);
  if (cam.z <= nearZ) {
    return { x: width * 0.5, y: height * 0.5, z: cam.z, scale: 0, visible: false };
  }
  const focal = (height * 0.5) / Math.tan(fovRad * 0.5);
  const scale = focal / cam.z;
  return {
    x: width * 0.5 + cam.x * scale,
    y: height * 0.5 - cam.y * scale,
    z: cam.z,
    scale,
    visible: true
  };
}

/**
 * Clips a camera-space 3D line segment against z = nearZ so terrain and HUD lines never invert behind the camera.
 */
export function clipSegmentToNearPlane(a: Vec3, b: Vec3, nearZ = 1.5): [Vec3, Vec3] | null {
  if (a.z < nearZ && b.z < nearZ) return null;
  if (a.z >= nearZ && b.z >= nearZ) return [a, b];

  const t = (nearZ - a.z) / (b.z - a.z);
  const hit: Vec3 = {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: nearZ
  };
  return a.z < nearZ ? [hit, b] : [a, hit];
}

/**
 * Projects an already camera-space point to screen coordinates.
 */
export function projectCameraPoint(
  cam: Vec3,
  width: number,
  height: number,
  fovRad = (68 * Math.PI) / 180
): { x: number; y: number; scale: number } {
  const focal = (height * 0.5) / Math.tan(fovRad * 0.5);
  const scale = focal / Math.max(0.1, cam.z);
  return {
    x: width * 0.5 + cam.x * scale,
    y: height * 0.5 - cam.y * scale,
    scale
  };
}

/**
 * Speed of sound at altitude (ISA simplified), m/s.
 */
export function speedOfSoundAtAltitude(altMeters: number): number {
  return Math.max(295, 340.3 - 0.004 * clamp(altMeters, 0, 11000));
}

/**
 * Maps Hangar Blueprint & Aerodynamics stats into realistic 3D War Thunder / DCS flight performance.
 */
export function deriveFlight3DConfig(bp: PlaneBlueprint, stats: ComputedStats): Flight3DConfig {
  // Wing geometry drives top speed, G-turn authority, and stall speed
  const speedRatio = (stats.speed - 20) / 79; // 0..1
  const agilityRatio = (stats.agility - 20) / 79;
  const boostRatio = (stats.boost - 20) / 79;

  const maxMilitarySpeedMs = 205 + speedRatio * 95; // ~400 to ~583 kt
  const wepBonusSpeedMs = 48 + boostRatio * 55 + (stats.boostThrust - 200) * 0.22; // +93..220 kt on WEP
  const cruiseSpeedMs = maxMilitarySpeedMs * 0.72;
  const stallSpeedMs = clamp(82 - (stats.stallResistance - 0.55) * 58, 52, 86); // ~101..167 kt

  // Tail + wing geometry drive roll & pitch authority
  const tailPitchBonus = bp.tail === 'canard-delta' ? 0.24 : bp.tail === 'clip-agile' ? 0.14 : bp.tail === 'twin-vtail' ? 0.08 : 0;
  const tailRollBonus = bp.tail === 'clip-agile' ? 0.45 : bp.tail === 'twin-vtail' ? 0.24 : bp.tail === 'canard-delta' ? 0.18 : 0;
  const pitchRateRad = clamp(1.05 + agilityRatio * 0.72 + tailPitchBonus, 0.95, 2.05);
  const rollRateRad = clamp(2.1 + agilityRatio * 1.35 + tailRollBonus, 1.9, 4.1);
  const yawRateRad = clamp(0.55 + agilityRatio * 0.35, 0.48, 1.05);
  const maxTurnG = clamp(6.2 + agilityRatio * 3.8 + (bp.wing === 'forward-raptor' ? 0.7 : 0), 6.0, 10.8);

  // Propulsion drives thrust & afterburner endurance
  const maxThrustAccel = 26 + boostRatio * 16 + speedRatio * 8;
  const wepThrustAccel = maxThrustAccel * 1.62 + (stats.boostThrust - 210) * 0.08;
  const dragCoeff = maxThrustAccel / (maxMilitarySpeedMs * maxMilitarySpeedMs);
  const afterburnerBurnRate = clamp(stats.boostDrain * 0.34, 8, 22);
  const afterburnerRegenRate = clamp(stats.energyRegen * 0.42, 7, 18);

  // Nose controls armor & radar/seeker range
  const noseRadarBonus =
    bp.nose === 'needle-supersonic'
      ? 1400
      : bp.nose === 'twin-intake'
      ? 950
      : bp.nose === 'paperclip-heavy'
      ? 450
      : 0;
  const radarRangeM = 4600 + noseRadarBonus;
  const seekerRangeM = 2800 + noseRadarBonus * 0.5;

  // Weapons + hardpoints control cannon & Fox-2 missile capacity
  const wingHardpointBonus = bp.wing === 'stealth-diamond' || bp.wing === 'tomcat-sweep' ? 2 : 0;
  const noseHardpointBonus = bp.nose === 'twin-intake' ? 1 : 0;
  const baseMissiles = bp.weapon === 'rubber-homing' ? 7 : bp.weapon === 'confetti-flak' ? 4 : 5;
  const missileCapacity = baseMissiles + wingHardpointBonus + noseHardpointBonus;
  const flareCapacity = bp.tail === 'high-t' || bp.wing === 'wide-glider' ? 18 : 14;

  const muzzleVelocityMs =
    bp.weapon === 'laser-beam' ? 1350 : bp.weapon === 'staple-twin' ? 920 : bp.weapon === 'confetti-flak' ? 740 : 780;

  return {
    maxMilitarySpeedMs,
    wepBonusSpeedMs,
    cruiseSpeedMs,
    stallSpeedMs,
    maxThrustAccel,
    wepThrustAccel,
    dragCoeff,
    pitchRateRad,
    rollRateRad,
    yawRateRad,
    maxTurnG,
    afterburnerBurnRate,
    afterburnerRegenRate,
    radarRangeM,
    seekerRangeM,
    missileCapacity,
    flareCapacity,
    cannonFireInterval: stats.fireInterval,
    cannonDamage: stats.damage,
    muzzleVelocityMs,
    maxHp: stats.maxHp,
    hitboxRadiusM: clamp(stats.hitboxRadius * 0.65, 7.5, 14)
  };
}

export function createInitialAircraftState(config: Flight3DConfig, altitudeM = 1380): AircraftState3D {
  const speed = Math.max(config.cruiseSpeedMs, config.stallSpeedMs * 1.45);
  return {
    pos: { x: 0, y: altitudeM, z: 0 },
    vel: { x: 0, y: 0, z: speed },
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed,
    throttle: 0.62,
    afterburnerFuel: 100,
    wepActive: false,
    gLoad: 1.0,
    aoaDeg: 2.2,
    climbRateFpm: 0,
    stalling: false,
    pullUpWarning: false,
    overGWarning: false,
    pitchRate: 0,
    rollRate: 0
  };
}

/**
 * Advances 3D energy-maneuverability flight physics by dt seconds.
 * - Climbing bleeds speed via gravity component (-g * sin(pitch))
 * - Diving builds speed via gravity component (+g * sin(-pitch))
 * - High-G maneuvers bleed energy via induced drag
 * - Dropping below stallSpeedMs triggers stall nose-drop & warning
 * - Soft ground pull-up cushion prevents instant floor clipping
 */
export function stepAircraftFlight3D(
  state: AircraftState3D,
  input: FlightControlInput,
  config: Flight3DConfig,
  dt: number
): AircraftState3D {
  const safeDt = clamp(dt, 0.001, 0.05);

  // Throttle & WEP Afterburner economy
  let throttle = clamp(state.throttle + input.throttleDelta * safeDt * 0.75, 0.05, 1.0);
  let afterburnerFuel = state.afterburnerFuel;
  let wepActive = false;

  if (input.wepRequested && afterburnerFuel > 1.5) {
    wepActive = true;
    throttle = 1.1;
    afterburnerFuel = Math.max(0, afterburnerFuel - config.afterburnerBurnRate * safeDt);
  } else {
    afterburnerFuel = Math.min(100, afterburnerFuel + config.afterburnerRegenRate * safeDt);
  }

  // Control authority scales smoothly with dynamic pressure (drops near stall)
  const speedRatio = clamp((state.speed - config.stallSpeedMs * 0.6) / (config.cruiseSpeedMs - config.stallSpeedMs * 0.6), 0.25, 1.2);
  const controlAuthority = clamp(speedRatio, 0.28, 1.05);

  // Smooth pitch & roll rate response
  const targetRollRate = clamp(input.rollInput, -1, 1) * config.rollRateRad * controlAuthority;
  const targetPitchRate = clamp(input.pitchInput, -1, 1) * config.pitchRateRad * controlAuthority;

  const rollRate = state.rollRate + (targetRollRate - state.rollRate) * Math.min(1, safeDt * 10);
  let pitchRate = state.pitchRate + (targetPitchRate - state.pitchRate) * Math.min(1, safeDt * 8.5);

  let roll = wrapAngle(state.roll + rollRate * safeDt);
  let pitch = state.pitch;
  let yaw = state.yaw;

  // Pitching while banked rotates in local aircraft frame -> projects into world pitch + world yaw turn!
  const cosRoll = Math.cos(roll);
  const sinRoll = Math.sin(roll);

  // Coordinated bank-to-turn component (banking naturally curves the heading)
  const bankTurnRate = clamp(Math.sin(roll) * (GRAVITY_MS2 * 1.45) / Math.max(70, state.speed), -1.15, 1.15);
  const pullTurnYawRate = pitchRate * sinRoll * 1.08;
  const rudderYawRate = clamp(input.yawInput, -1, 1) * config.yawRateRad * controlAuthority;

  const worldPitchRate = pitchRate * cosRoll;
  const worldYawRate = pullTurnYawRate + bankTurnRate * 0.62 + rudderYawRate;

  pitch += worldPitchRate * safeDt;
  yaw = wrapAngle(yaw + worldYawRate * safeDt);

  // Stall behavior when airspeed drops below stall floor
  const stalling = state.speed < config.stallSpeedMs;
  if (stalling) {
    // Nose drops gently toward -18 deg to regain airspeed
    const stallDrop = (config.stallSpeedMs - state.speed) / Math.max(1, config.stallSpeedMs);
    pitch += (-0.34 - pitch) * Math.min(1, safeDt * (1.2 + stallDrop * 2.5));
    pitchRate = Math.min(pitchRate, 0);
  }

  // Clamp pitch safely to prevent gimbal lock while permitting steep vertical climbs/dives
  pitch = clamp(pitch, -1.36, 1.36);

  // Compute G-load from centripetal turn acceleration + gravity projection
  const turnAngVel = Math.hypot(pitchRate, worldYawRate * Math.cos(pitch));
  const rawG = Math.cos(pitch) * Math.cos(roll) + (state.speed * turnAngVel * Math.sign(pitchRate || 1)) / GRAVITY_MS2;
  const targetG = clamp(rawG, -3.2, config.maxTurnG);
  const gLoad = state.gLoad + (targetG - state.gLoad) * Math.min(1, safeDt * 9);

  // Air density factor (slight thrust & drag drop at high altitude)
  const altRatio = clamp(state.pos.y / MAX_ALTITUDE_M, 0, 1);
  const airDensity = 1 - altRatio * 0.42;

  // Energy-Maneuverability acceleration: Thrust - Parasitic Drag - Induced Turn Drag - Gravity * sin(pitch)
  const thrustAccel = wepActive
    ? config.wepThrustAccel * (0.72 + 0.28 * airDensity)
    : throttle * config.maxThrustAccel * (0.75 + 0.25 * airDensity);

  const parasiticDrag = config.dragCoeff * state.speed * state.speed * (0.65 + 0.35 * airDensity);
  const excessG = Math.max(0, Math.abs(gLoad) - 1.15);
  const inducedDrag = excessG * excessG * 0.85;
  // Energy exchange scaled so steep climbs visibly bleed knots unless WEP is engaged, and dives accelerate strongly
  const gravityAccel = -GRAVITY_MS2 * 2.85 * Math.sin(pitch);

  const maxSpeedCap = config.maxMilitarySpeedMs + (wepActive ? config.wepBonusSpeedMs : config.wepBonusSpeedMs * 0.35);
  let speed = state.speed + (thrustAccel - parasiticDrag - inducedDrag + gravityAccel) * safeDt;
  speed = clamp(speed, config.stallSpeedMs * 0.58, maxSpeedCap * 1.18);

  const basis = computeBasisFromEuler(yaw, pitch, roll);
  const vel = scale3(basis.forward, speed);

  let nextX = state.pos.x + vel.x * safeDt;
  let nextY = state.pos.y + vel.y * safeDt;
  let nextZ = state.pos.z + vel.z * safeDt;

  // Service ceiling gentle nose leveling near 25,000 ft
  if (nextY > MAX_ALTITUDE_M) {
    nextY = MAX_ALTITUDE_M;
    if (pitch > 0) pitch *= 0.9;
  }

  // Soft ground floor & GPWS pull-up warning
  const altFt = nextY * METERS_TO_FEET;
  const climbRateFpm = vel.y * METERS_TO_FEET * 60;
  const pullUpWarning = altFt < 680 && (vel.y < -14 || pitch < -0.14);

  if (nextY < MIN_ALTITUDE_M) {
    nextY = MIN_ALTITUDE_M;
    if (pitch < 0.08) {
      pitch = 0.14;
      roll *= 0.65;
    }
  }

  const aoaDeg = clamp(
    2.0 + pitchRate * 7.5 + (stalling ? 11.5 : Math.max(0, (config.cruiseSpeedMs - speed) * 0.05)),
    -6,
    26
  );
  const overGWarning = Math.abs(gLoad) >= 7.6;

  return {
    pos: { x: nextX, y: nextY, z: nextZ },
    vel,
    yaw,
    pitch,
    roll,
    speed,
    throttle,
    afterburnerFuel,
    wepActive,
    gLoad,
    aoaDeg,
    climbRateFpm,
    stalling,
    pullUpWarning,
    overGWarning,
    pitchRate,
    rollRate
  };
}

/**
 * Computes air-to-air PPI radar scope coordinates (nose-up) and altitude relation for a target bogie.
 */
export function computeRadarContact(
  playerPos: Vec3,
  playerYaw: number,
  targetId: number,
  targetPos: Vec3,
  radarRangeM: number
): RadarContact {
  const dx = targetPos.x - playerPos.x;
  const dz = targetPos.z - playerPos.z;
  const rangeM = Math.hypot(dx, dz);

  // Bearing from North (+Z) toward East (+X)
  const worldBearing = Math.atan2(dx, dz);
  const relBearingRad = wrapAngle(worldBearing - playerYaw);
  const normR = Math.min(1, rangeM / Math.max(1, radarRangeM));

  const relX = Math.sin(relBearingRad) * normR;
  const relY = -Math.cos(relBearingRad) * normR;

  const altDiffFt = (targetPos.y - playerPos.y) * METERS_TO_FEET;
  const altRelation: RadarContact['altRelation'] =
    altDiffFt > 350 ? 'high' : altDiffFt < -350 ? 'low' : 'level';

  return {
    id: targetId,
    relX,
    relY,
    rangeM,
    relBearingRad,
    altDiffFt,
    altRelation,
    inRange: rangeM <= radarRangeM
  };
}

/**
 * Computes 3D gun lead intercept point for HUD lead-indicator pip.
 * Accounts for shooter velocity inheritance and target velocity vector.
 */
export function computeLeadInterceptPoint3D(
  shooterPos: Vec3,
  shooterVel: Vec3,
  targetPos: Vec3,
  targetVel: Vec3,
  muzzleVelocityMs: number
): Vec3 {
  const relVel = sub3(targetVel, shooterVel);
  let dist = dist3(shooterPos, targetPos);
  let t = clamp(dist / Math.max(120, muzzleVelocityMs), 0, 2.2);

  // 2-iteration refinement for accurate intercept at oblique crossing angles
  for (let i = 0; i < 2; i++) {
    const predicted = add3(targetPos, scale3(relVel, t));
    dist = dist3(shooterPos, predicted);
    t = clamp(dist / Math.max(120, muzzleVelocityMs), 0, 2.2);
  }

  return add3(targetPos, scale3(relVel, t));
}

export interface SeekerTargetCandidate {
  id: number;
  pos: Vec3;
}

/**
 * Updates AIM-9F Sidewinder IR missile seeker lock acquisition.
 * Targets inside seekerConeRad and seekerRangeM build lockProgress toward 1.0 ('locked').
 */
export function updateSeekerLock(
  playerPos: Vec3,
  playerForward: Vec3,
  candidates: SeekerTargetCandidate[],
  currentTargetId: number | null,
  currentLockProgress: number,
  dt: number,
  seekerRangeM = 3000,
  seekerConeRad = (12.5 * Math.PI) / 180,
  lockTimeSec = 1.15
): SeekerUpdateResult {
  let bestId: number | null = null;
  let bestAngle = seekerConeRad;

  for (const c of candidates) {
    const rel = sub3(c.pos, playerPos);
    const d = len3(rel);
    if (d < 45 || d > seekerRangeM) continue;
    const dir = scale3(rel, 1 / d);
    const cosAng = clamp(dot3(playerForward, dir), -1, 1);
    const ang = Math.acos(cosAng);
    // Slight stickiness bias toward currently tracked target
    const scoreAng = c.id === currentTargetId ? ang * 0.78 : ang;
    if (ang <= seekerConeRad && scoreAng < bestAngle) {
      bestAngle = scoreAng;
      bestId = c.id;
    }
  }

  if (bestId === null) {
    const decayed = Math.max(0, currentLockProgress - dt * 1.4);
    return {
      targetId: decayed > 0.05 ? currentTargetId : null,
      lockProgress: decayed,
      state: candidates.length > 0 ? 'searching' : 'idle',
      offBoresightRad: Math.PI
    };
  }

  const sameTarget = bestId === currentTargetId;
  const baseProgress = sameTarget ? currentLockProgress : 0;
  // Tighter centering locks slightly faster
  const centerBonus = 1 + (1 - clamp(bestAngle / seekerConeRad, 0, 1)) * 0.35;
  const nextProgress = clamp(baseProgress + (dt / Math.max(0.2, lockTimeSec)) * centerBonus, 0, 1);

  return {
    targetId: bestId,
    lockProgress: nextProgress,
    state: nextProgress >= 0.999 ? 'locked' : 'locking',
    offBoresightRad: bestAngle
  };
}

/**
 * Evaluates whether an active homing IR missile is decoyed/spoofed by nearby thermal flares.
 * Returns the decoy flare position if spoofed, or null if the missile stays locked on its original target.
 */
export function evaluateMissileFlareSpoof(
  missilePos: Vec3,
  missileVel: Vec3,
  targetPos: Vec3,
  flares: FlareDecoy[],
  spoofRadiusM = 240,
  seekerFovCos = Math.cos((68 * Math.PI) / 180)
): Vec3 | null {
  if (flares.length === 0) return null;
  const missileDir = normalize3(missileVel);
  const distToTarget = dist3(missilePos, targetPos);

  let bestFlare: Vec3 | null = null;
  let bestScore = 0;

  for (const flare of flares) {
    if (flare.life <= 0 || flare.heatSignature <= 0.15) continue;
    const toFlare = sub3(flare.pos, missilePos);
    const flareDist = len3(toFlare);
    if (flareDist > spoofRadiusM || flareDist < 2) continue;

    // Must be inside missile's forward seeker FOV
    const cosAng = dot3(missileDir, scale3(toFlare, 1 / flareDist));
    if (cosAng < seekerFovCos) continue;

    // Flare is effective when near the target's wake or closer to the missile than the target
    const flareToTarget = dist3(flare.pos, targetPos);
    if (flareToTarget > spoofRadiusM * 1.15 && flareDist > distToTarget * 1.15) continue;

    const score = flare.heatSignature * cosAng * (1 - flareDist / (spoofRadiusM * 1.1));
    if (score > bestScore) {
      bestScore = score;
      bestFlare = flare.pos;
    }
  }

  return bestScore >= 0.18 ? bestFlare : null;
}

/**
 * Converts heading yaw (rad, 0 = North, +PI/2 = East) to 0..359 compass degrees.
 */
export function yawToHeadingDeg(yawRad: number): number {
  const deg = ((yawRad * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}

/**
 * Computes War Thunder-style Virtual Instructor pitch, roll & rudder inputs
 * to smoothly fly the aircraft's nose crosshair onto a desired 3D aim direction.
 * - Rolls wings into the turn so elevator lift pulls the nose directly onto the cursor
 * - Levels wings cleanly when aligned with the mouse aim circle
 * - Scales smoothly with mouseSensitivity
 */
export function computeVirtualInstructorInputs(
  basis: Basis3D,
  desiredWorldDir: Vec3,
  currentRoll: number,
  sensitivity = 1.0
): { pitchInput: number; rollInput: number; yawInput: number } {
  const dir = normalize3(desiredWorldDir);
  const gain = clamp(sensitivity, 0.4, 2.2);
  // Error expressed in aircraft local frame
  const errRight = dot3(dir, basis.right);
  const errUp = dot3(dir, basis.up);
  const errForward = dot3(dir, basis.forward);

  const angleOff = Math.acos(clamp(errForward, -1, 1));

  // Fine-aim zone: level wings smoothly and use crisp nose pitch + rudder to hold pip on target
  if (angleOff < 0.065) {
    return {
      pitchInput: clamp(errUp * 10.5 * gain, -1, 1),
      rollInput: clamp(-currentRoll * 1.9 + errRight * 2.6 * gain, -1, 1),
      yawInput: clamp(errRight * 6.5 * gain, -1, 1)
    };
  }

  // War Thunder Instructor bank-to-turn: compute desired roll toward horizontal target offset
  const worldHorizRight = normalize3({ x: basis.forward.z, y: 0, z: -basis.forward.x });
  const horizOffset = dot3(dir, worldHorizRight);
  const vertOffset = dir.y - basis.forward.y;
  // Steep high-G bank for wide turns, gentler bank for mild course corrections
  const targetBank = clamp(horizOffset * (2.65 + Math.min(1.1, angleOff * 0.9)), -1.32, 1.32);
  const rollErr = wrapAngle(targetBank - currentRoll);

  // Pull positive elevator proportional to alignment with the target direction in the banked lift plane
  const liftPull = errUp * 4.4 * gain + (Math.abs(horizOffset) > 0.25 && vertOffset > -0.25 ? Math.abs(horizOffset) * 0.35 : 0);

  return {
    pitchInput: clamp(liftPull, -1, 1),
    rollInput: clamp(rollErr * 2.85 * gain, -1, 1),
    yawInput: clamp(errRight * 2.1 * gain, -0.85, 0.85)
  };
}
