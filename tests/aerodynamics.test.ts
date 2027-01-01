import { describe, expect, it } from 'vitest';
import { computeAerodynamics, getRadarPolygonPoints } from '../src/aerodynamics.js';
import { PRESET_BLUEPRINTS, createDefaultBlueprint } from '../src/catalog.js';
import type { PlaneBlueprint } from '../src/types.js';

describe('Aerodynamics stat math & physical trade-offs', () => {
  it('gives Swept Delta higher top speed than Wide Glider while Wide Glider has superior stall resistance', () => {
    const base = createDefaultBlueprint();
    const delta = computeAerodynamics({ ...base, wing: 'swept-delta' });
    const glider = computeAerodynamics({ ...base, wing: 'wide-glider' });

    expect(delta.speed).toBeGreaterThan(glider.speed);
    expect(delta.maxSpeed).toBeGreaterThan(glider.maxSpeed);
    expect(glider.stallResistance).toBeGreaterThan(delta.stallResistance);
    expect(glider.minSpeed).toBeLessThan(delta.minSpeed);
  });

  it('gives Forward-Swept Raptor + Canard Delta maximum agility turn rate over heavy glider setups', () => {
    const base = createDefaultBlueprint();
    const dogfighter = computeAerodynamics({ ...base, wing: 'forward-raptor', tail: 'canard-delta' });
    const heavy = computeAerodynamics({ ...base, wing: 'swept-delta', tail: 'high-t' });

    expect(dogfighter.agility).toBeGreaterThan(heavy.agility);
    expect(dogfighter.turnRate).toBeGreaterThan(heavy.turnRate);
  });

  it('trades off Nose armor HP vs hitbox radius and speed (Reinforced Bumper vs Needle Supersonic)', () => {
    const base = createDefaultBlueprint();
    const bumper = computeAerodynamics({ ...base, nose: 'reinforced-bumper' });
    const needle = computeAerodynamics({ ...base, nose: 'needle-supersonic' });

    expect(bumper.maxHp).toBeGreaterThan(needle.maxHp);
    expect(bumper.hitboxRadius).toBeGreaterThan(needle.hitboxRadius);
    expect(needle.maxSpeed).toBeGreaterThan(bumper.maxSpeed);
  });

  it('differentiates Propulsion systems across boost thrust, drain, and energy regeneration', () => {
    const base = createDefaultBlueprint();
    const jet = computeAerodynamics({ ...base, propulsion: 'micro-jet' });
    const cap = computeAerodynamics({ ...base, propulsion: 'glide-capacitor' });

    expect(jet.boostThrust).toBeGreaterThan(cap.boostThrust);
    expect(cap.boostDrain).toBeLessThan(jet.boostDrain);
    expect(cap.energyRegen).toBeGreaterThan(jet.energyRegen);
    expect(cap.boostCooldown).toBeLessThan(jet.boostCooldown);
  });

  it('computes valid bounded stats, grades, and distinct flight profiles for every preset blueprint', () => {
    const profiles = new Set<string>();
    for (const bp of PRESET_BLUEPRINTS) {
      const stats = computeAerodynamics(bp);
      expect(stats.speed).toBeGreaterThanOrEqual(20);
      expect(stats.speed).toBeLessThanOrEqual(99);
      expect(stats.agility).toBeGreaterThanOrEqual(20);
      expect(stats.armor).toBeGreaterThanOrEqual(20);
      expect(stats.firepower).toBeGreaterThanOrEqual(20);
      expect(stats.boost).toBeGreaterThanOrEqual(20);
      expect(['S', 'A', 'B', 'C']).toContain(stats.grade);
      expect(stats.flightProfile.length).toBeGreaterThan(4);
      profiles.add(stats.flightProfile);
    }
    expect(profiles.size).toBe(PRESET_BLUEPRINTS.length);
  });

  it('supports Variable-Sweep Tomcat wing with balanced high speed and agility', () => {
    const base = createDefaultBlueprint();
    const tomcat = computeAerodynamics({ ...base, wing: 'tomcat-sweep', paperStock: 'holo-violet', decal: 'roundel-emblem' });
    const glider = computeAerodynamics({ ...base, wing: 'wide-glider' });

    expect(tomcat.maxSpeed).toBeGreaterThan(glider.maxSpeed);
    expect(tomcat.turnRate).toBeGreaterThan(3.5);
  });

  it('scales weapon damage slightly with airframe firepower hardpoints', () => {
    const base: PlaneBlueprint = { ...createDefaultBlueprint(), weapon: 'staple-twin' };
    const light = computeAerodynamics({ ...base, wing: 'wide-glider', nose: 'reinforced-bumper' });
    const diamond = computeAerodynamics({ ...base, wing: 'stealth-diamond', nose: 'twin-intake' });
    expect(diamond.damage).toBeGreaterThanOrEqual(light.damage);
  });

  it('generates 5 radar chart polygon vertices within the specified radius', () => {
    const stats = computeAerodynamics(createDefaultBlueprint());
    const cx = 100;
    const cy = 100;
    const maxR = 60;
    const pts = getRadarPolygonPoints(stats, cx, cy, maxR);
    expect(pts).toHaveLength(5);
    expect(pts.map((p) => p.label)).toEqual(['SPD', 'AGL', 'ARM', 'PWR', 'BST']);
    for (const pt of pts) {
      const dist = Math.hypot(pt.x - cx, pt.y - cy);
      expect(dist).toBeLessThanOrEqual(maxR + 0.001);
      expect(dist).toBeGreaterThan(5);
    }
  });
});
