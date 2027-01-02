import { describe, expect, it } from 'vitest';
import {
  createDefaultControlBindings,
  formatKeyCodeLabel,
  rebindControlAction,
  sanitizeControlBindings
} from '../src/controls.js';
import { computeBasisFromEuler, computeVirtualInstructorInputs, vec3 } from '../src/engine/flight3d.js';
import {
  MISSILE_SPECS,
  createMissileLoadout,
  createRealMissile3D,
  evaluateMissileDlz,
  stepRealMissile3D
} from '../src/engine/missiles.js';
import { loadSettings } from '../src/storage.js';

describe('Customizable Flight Controls & War Thunder Mouse Aim Defaults', () => {
  it('defaults to War Thunder Mouse Aim ON with valid default keybinds', () => {
    const settings = loadSettings(null);
    expect(settings.mouseAim).toBe(true);
    expect(settings.mouseSensitivity).toBe(1.0);
    expect(settings.invertMouseY).toBe(false);
    expect(settings.bindings.launchMissile).toBe('KeyF');
    expect(settings.bindings.cycleMissile).toBe('KeyR');
    expect(settings.bindings.deployCountermeasures).toBe('KeyX');
  });

  it('rebinds actions cleanly and swaps conflicting keys without leaving any action unbound', () => {
    const defaults = createDefaultControlBindings();
    const res = rebindControlAction(defaults, 'launchMissile', 'KeyX');
    expect(res.bindings.launchMissile).toBe('KeyX');
    expect(res.swappedWith).toBe('deployCountermeasures');
    expect(res.bindings.deployCountermeasures).toBe('KeyF');
  });

  it('sanitizes malformed control bindings and formats readable key labels', () => {
    const clean = sanitizeControlBindings({ launchMissile: 'KeyG', pitchUp: 123, bogus: 'KeyZ' });
    expect(clean.launchMissile).toBe('KeyG');
    expect(clean.pitchUp).toBe('KeyS');
    expect(formatKeyCodeLabel('KeyG')).toBe('G');
    expect(formatKeyCodeLabel('ShiftLeft')).toBe('SHIFT');
    expect(formatKeyCodeLabel('Space')).toBe('SPACE');
  });

  it('steers aircraft smoothly with War Thunder Virtual Instructor scaled by mouse sensitivity', () => {
    const basis = computeBasisFromEuler(0, 0, 0); // flying due North (+Z)
    const desiredRightUp = vec3(0.42, 0.18, 0.89);
    const normal = computeVirtualInstructorInputs(basis, desiredRightUp, 0, 1.0);
    const highSens = computeVirtualInstructorInputs(basis, desiredRightUp, 0, 1.6);

    expect(normal.rollInput).toBeGreaterThan(0); // banks right wing down toward cursor
    expect(normal.pitchInput).toBeGreaterThan(0); // pulls nose up toward cursor
    expect(highSens.pitchInput).toBeGreaterThanOrEqual(normal.pitchInput);
  });
});

describe('Real-Life Modeled Air-to-Air Missiles (AIM-9X, AIM-120C, AIM-7M)', () => {
  it('distributes balanced AIM-9X, AIM-120C, and AIM-7M missile racks from total capacity', () => {
    const rack = createMissileLoadout(8);
    expect(rack.aim9x).toBeGreaterThanOrEqual(2);
    expect(rack.aim120c).toBeGreaterThanOrEqual(1);
    expect(rack.aim7m).toBeGreaterThanOrEqual(1);
    expect(rack.aim9x + rack.aim120c + rack.aim7m).toBe(8);
  });

  it('progresses through authentic Boost -> Sustain -> Coast rocket motor phases', () => {
    const m = createRealMissile3D({
      id: 1,
      archetype: 'aim120c',
      fromPlayer: true,
      pos: vec3(0, 2000, 0),
      launchDir: vec3(0, 0, 1),
      launcherSpeed: 220,
      targetId: 99
    });
    const startSpeed = m.speed;
    expect(m.phase).toBe('boost');

    // Step 1.5s -> still in boost, accelerating strongly
    for (let i = 0; i < 30; i++) {
      stepRealMissile3D(m, { targetPos: vec3(0, 2000, 6000), targetVel: vec3(0, 0, 0), flares: [], chaff: [] }, 0.05);
    }
    expect(m.phase).toBe('boost');
    expect(m.speed).toBeGreaterThan(startSpeed + 250);

    // Step another 2.0s -> enters sustain phase
    for (let i = 0; i < 40; i++) {
      stepRealMissile3D(m, { targetPos: vec3(0, 2000, 8000), targetVel: vec3(0, 0, 0), flares: [], chaff: [] }, 0.05);
    }
    expect(m.phase).toBe('sustain');

    // Step another 3.5s -> rocket motor burns out, enters aerodynamic coast phase
    for (let i = 0; i < 70; i++) {
      stepRealMissile3D(m, { targetPos: vec3(0, 2000, 12000), targetVel: vec3(0, 0, 0), flares: [], chaff: [] }, 0.05);
    }
    expect(m.phase).toBe('coast');
  });

  it('uses Proportional Navigation + Proximity Fuze to intercept a crossing bogie', () => {
    const m = createRealMissile3D({
      id: 2,
      archetype: 'aim9x',
      fromPlayer: true,
      pos: vec3(0, 1800, 0),
      launchDir: vec3(0, 0, 1),
      launcherSpeed: 230,
      targetId: 10
    });
    let targetPos = vec3(120, 1820, 1100);
    const targetVel = vec3(145, 0, 40); // crossing fast to the right
    let hit = false;

    for (let i = 0; i < 160; i++) {
      targetPos = {
        x: targetPos.x + targetVel.x * 0.025,
        y: targetPos.y + targetVel.y * 0.025,
        z: targetPos.z + targetVel.z * 0.025
      };
      const res = stepRealMissile3D(m, { targetPos, targetVel, flares: [], chaff: [] }, 0.025);
      if (res.detonated) {
        hit = true;
        break;
      }
    }
    expect(hit).toBe(true);
  });

  it('spoofs AIM-9X IR missiles with flares while AIM-120C radar missiles ignore thermal flares', () => {
    const hotFlares = [
      { pos: vec3(20, 1500, 160), vel: vec3(8, -10, -20), life: 3.0, maxLife: 3.4, heatSignature: 0.95 }
    ];

    const irMissile = createRealMissile3D({
      id: 3,
      archetype: 'aim9x',
      fromPlayer: false,
      pos: vec3(0, 1500, 0),
      launchDir: vec3(0, 0, 1),
      launcherSpeed: 260,
      targetId: null
    });
    irMissile.age = 0.4;
    const irRes = stepRealMissile3D(
      irMissile,
      { targetPos: vec3(0, 1500, 220), targetVel: vec3(0, 0, 180), flares: hotFlares, chaff: [] },
      0.02
    );
    expect(irRes.spoofedBy).toBe('flare');

    const radarMissile = createRealMissile3D({
      id: 4,
      archetype: 'aim120c',
      fromPlayer: false,
      pos: vec3(0, 1500, 0),
      launchDir: vec3(0, 0, 1),
      launcherSpeed: 260,
      targetId: null
    });
    radarMissile.age = 0.4;
    const radarRes = stepRealMissile3D(
      radarMissile,
      { targetPos: vec3(0, 1500, 220), targetVel: vec3(0, 0, 180), flares: hotFlares, chaff: [] },
      0.02
    );
    expect(radarRes.spoofedBy).toBeNull();
    expect(MISSILE_SPECS.aim120c.flareSusceptibility).toBe(0);
  });

  it('computes accurate Dynamic Launch Zone (DLZ) no-escape and max-range envelopes', () => {
    const aim9Near = evaluateMissileDlz('aim9x', 1200);
    const aim9Far = evaluateMissileDlz('aim9x', 4800);
    const amraamFar = evaluateMissileDlz('aim120c', 4800);

    expect(aim9Near.inNoEscape).toBe(true);
    expect(aim9Far.inMaxRange).toBe(false);
    expect(amraamFar.inMaxRange).toBe(true);
  });
});
