import { describe, expect, it } from 'vitest';
import { computeAerodynamics } from '../src/aerodynamics.js';
import { createDefaultBlueprint } from '../src/catalog.js';
import {
  type FlareDecoy,
  clipSegmentToNearPlane,
  computeBasisFromEuler,
  computeLeadInterceptPoint3D,
  computeRadarContact,
  createInitialAircraftState,
  deriveFlight3DConfig,
  evaluateMissileFlareSpoof,
  projectPoint3D,
  stepAircraftFlight3D,
  updateSeekerLock,
  vec3
} from '../src/engine/flight3d.js';

describe('3D Energy-Maneuverability Flight Physics', () => {
  it('gains airspeed when diving and bleeds airspeed when climbing', () => {
    const bp = createDefaultBlueprint();
    const cfg = deriveFlight3DConfig(bp, computeAerodynamics(bp));
    const levelState = createInitialAircraftState(cfg, 2500);

    // Dive: nose pitched -35 deg down at constant cruise throttle
    let diving = { ...levelState, pitch: (-35 * Math.PI) / 180 };
    for (let i = 0; i < 60; i++) {
      diving = stepAircraftFlight3D(
        diving,
        { pitchInput: 0, rollInput: 0, yawInput: 0, throttleDelta: 0, wepRequested: false },
        cfg,
        1 / 60
      );
    }

    // Climb: nose pitched +35 deg up at same cruise throttle
    let climbing = { ...levelState, pitch: (35 * Math.PI) / 180 };
    for (let i = 0; i < 60; i++) {
      climbing = stepAircraftFlight3D(
        climbing,
        { pitchInput: 0, rollInput: 0, yawInput: 0, throttleDelta: 0, wepRequested: false },
        cfg,
        1 / 60
      );
    }

    expect(diving.speed).toBeGreaterThan(levelState.speed + 5);
    expect(diving.pos.y).toBeLessThan(levelState.pos.y);

    expect(climbing.speed).toBeLessThan(levelState.speed - 5);
    expect(climbing.pos.y).toBeGreaterThan(levelState.pos.y);
  });

  it('triggers stall warning and drops nose when airspeed falls below stall floor', () => {
    const bp = createDefaultBlueprint();
    const cfg = deriveFlight3DConfig(bp, computeAerodynamics(bp));
    let state = {
      ...createInitialAircraftState(cfg, 2000),
      speed: cfg.stallSpeedMs * 0.78,
      pitch: 0.35,
      throttle: 0.1
    };

    const startPitch = state.pitch;
    for (let i = 0; i < 30; i++) {
      state = stepAircraftFlight3D(
        state,
        { pitchInput: 0, rollInput: 0, yawInput: 0, throttleDelta: 0, wepRequested: false },
        cfg,
        1 / 60
      );
    }

    expect(state.stalling).toBe(true);
    expect(state.pitch).toBeLessThan(startPitch);
  });

  it('maps Hangar blueprint parts to distinct 3D speed, stall, radar, and missile capabilities', () => {
    const base = createDefaultBlueprint();
    const interceptorBp = {
      ...base,
      wing: 'swept-delta' as const,
      nose: 'needle-supersonic' as const,
      weapon: 'rubber-homing' as const
    };
    const gliderBp = {
      ...base,
      wing: 'wide-glider' as const,
      nose: 'reinforced-bumper' as const,
      weapon: 'confetti-flak' as const
    };

    const interceptorCfg = deriveFlight3DConfig(interceptorBp, computeAerodynamics(interceptorBp));
    const gliderCfg = deriveFlight3DConfig(gliderBp, computeAerodynamics(gliderBp));

    expect(interceptorCfg.maxMilitarySpeedMs).toBeGreaterThan(gliderCfg.maxMilitarySpeedMs);
    expect(gliderCfg.stallSpeedMs).toBeLessThan(interceptorCfg.stallSpeedMs);
    expect(interceptorCfg.radarRangeM).toBeGreaterThan(gliderCfg.radarRangeM);
    expect(interceptorCfg.missileCapacity).toBeGreaterThan(gliderCfg.missileCapacity);
  });
});

describe('3D Perspective Projection & Near-Plane Clipping', () => {
  it('projects points ahead accurately and hides points behind the camera', () => {
    const camPos = vec3(0, 1000, 0);
    const camBasis = computeBasisFromEuler(0, 0, 0); // Looking +Z (North)
    const w = 1280;
    const h = 720;

    const center = projectPoint3D(vec3(0, 1000, 500), camPos, camBasis, w, h);
    expect(center.visible).toBe(true);
    expect(center.x).toBeCloseTo(w * 0.5, 2);
    expect(center.y).toBeCloseTo(h * 0.5, 2);

    const upperRightNear = projectPoint3D(vec3(120, 1080, 400), camPos, camBasis, w, h);
    const upperRightFar = projectPoint3D(vec3(120, 1080, 900), camPos, camBasis, w, h);
    expect(upperRightNear.visible).toBe(true);
    expect(upperRightNear.x).toBeGreaterThan(w * 0.5);
    expect(upperRightNear.y).toBeLessThan(h * 0.5);
    expect(upperRightNear.scale).toBeGreaterThan(upperRightFar.scale);

    const behind = projectPoint3D(vec3(0, 1000, -100), camPos, camBasis, w, h);
    expect(behind.visible).toBe(false);
  });

  it('clips camera-space segments crossing the near plane cleanly', () => {
    const clipped = clipSegmentToNearPlane(vec3(0, 0, -10), vec3(20, 10, 10), 2);
    expect(clipped).not.toBeNull();
    expect(clipped![0].z).toBeCloseTo(2, 5);
    expect(clipped![1].z).toBeCloseTo(10, 5);

    const whollyBehind = clipSegmentToNearPlane(vec3(0, 0, -20), vec3(5, 5, -1), 2);
    expect(whollyBehind).toBeNull();
  });
});

describe('Air-to-Air PPI Radar, Lead Pip, IR Seeker Lock & Flare Spoofing', () => {
  it('computes accurate nose-up PPI radar bearings, range normalization, and altitude chevrons', () => {
    const playerPos = vec3(0, 1000, 0);

    // Target 2500m due North (+Z) and 600m higher while player flies North (yaw = 0)
    const northHigh = computeRadarContact(playerPos, 0, 1, vec3(0, 1600, 2500), 5000);
    expect(northHigh.inRange).toBe(true);
    expect(northHigh.relX).toBeCloseTo(0, 4);
    expect(northHigh.relY).toBeCloseTo(-0.5, 4); // top of nose-up radar scope
    expect(northHigh.altRelation).toBe('high');

    // Target 2500m due East (+X) and 400m lower while player flies North (yaw = 0)
    const eastLow = computeRadarContact(playerPos, 0, 2, vec3(2500, 600, 0), 5000);
    expect(eastLow.relX).toBeCloseTo(0.5, 4); // right side of radar scope
    expect(eastLow.relY).toBeCloseTo(0, 4);
    expect(eastLow.altRelation).toBe('low');

    // Rotate player heading to East (+PI/2): same East target now appears dead ahead!
    const eastAfterTurn = computeRadarContact(playerPos, Math.PI / 2, 2, vec3(2500, 1000, 0), 5000);
    expect(eastAfterTurn.relX).toBeCloseTo(0, 4);
    expect(eastAfterTurn.relY).toBeCloseTo(-0.5, 4);
    expect(eastAfterTurn.altRelation).toBe('level');
  });

  it('computes 3D gun lead intercept ahead of a crossing bogie', () => {
    const lead = computeLeadInterceptPoint3D(
      vec3(0, 1000, 0),
      vec3(0, 0, 150),
      vec3(0, 1000, 800),
      vec3(180, 0, 0), // crossing to the right (+X)
      800
    );
    expect(lead.x).toBeGreaterThan(100);
    expect(lead.z).toBeLessThan(800); // accounts for player closing velocity
  });

  it('acquires AIM-9F IR missile lock when target stays inside seeker cone and decays when lost', () => {
    const playerPos = vec3(0, 1500, 0);
    const forward = vec3(0, 0, 1);
    const bogies = [{ id: 42, pos: vec3(40, 1510, 1200) }];

    let targetId: number | null = null;
    let progress = 0;
    let state: 'idle' | 'searching' | 'locking' | 'locked' = 'idle';

    // Hold target inside seeker cone for 1.3s
    for (let i = 0; i < 13; i++) {
      const res = updateSeekerLock(playerPos, forward, bogies, targetId, progress, 0.1, 3000);
      targetId = res.targetId;
      progress = res.lockProgress;
      state = res.state;
    }

    expect(targetId).toBe(42);
    expect(progress).toBe(1);
    expect(state).toBe('locked');

    // Move target far outside seeker cone -> lock decays & drops back to searching
    const offCone = [{ id: 42, pos: vec3(1200, 1500, 200) }];
    for (let i = 0; i < 10; i++) {
      const res = updateSeekerLock(playerPos, forward, offCone, targetId, progress, 0.1, 3000);
      targetId = res.targetId;
      progress = res.lockProgress;
      state = res.state;
    }
    expect(progress).toBe(0);
    expect(state).toBe('searching');
  });

  it('spoofs incoming homing IR missiles when hot countermeasure flares are popped in seeker FOV', () => {
    const missilePos = vec3(0, 1200, 0);
    const missileVel = vec3(0, 0, 280); // flying North (+Z) toward target
    const targetPos = vec3(0, 1200, 210);

    // Flare deployed just behind target inside missile forward seeker cone
    const hotFlares: FlareDecoy[] = [
      { pos: vec3(24, 1185, 165), vel: vec3(12, -15, -20), life: 2.8, maxLife: 3.4, heatSignature: 0.92 }
    ];
    const spoofed = evaluateMissileFlareSpoof(missilePos, missileVel, targetPos, hotFlares);
    expect(spoofed).not.toBeNull();
    expect(spoofed!.x).toBeCloseTo(24, 2);

    // Flare behind the missile should NOT spoof it
    const behindFlares: FlareDecoy[] = [
      { pos: vec3(0, 1200, -90), vel: vec3(0, -10, -30), life: 2.8, maxLife: 3.4, heatSignature: 0.95 }
    ];
    expect(evaluateMissileFlareSpoof(missilePos, missileVel, targetPos, behindFlares)).toBeNull();
  });
});
