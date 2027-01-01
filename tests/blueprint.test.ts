import { describe, expect, it } from 'vitest';
import { decodeBlueprintCode, encodeBlueprintCode, sanitizeBlueprint } from '../src/aerodynamics.js';
import { PRESET_BLUEPRINTS } from '../src/catalog.js';
import type { PlaneBlueprint } from '../src/types.js';

describe('Blueprint Share Code serialization & validation', () => {
  it('round-trips a custom blueprint cleanly via Base64 JSON Share Code (AF1:...)', () => {
    const original: PlaneBlueprint = {
      version: 1,
      id: 'custom-test',
      name: 'Sky Viper X',
      wing: 'stealth-diamond',
      tail: 'canard-delta',
      nose: 'needle-supersonic',
      propulsion: 'micro-jet',
      weapon: 'laser-beam',
      paperStock: 'blueprint-cyan',
      decal: 'shark-mouth',
      primaryColor: '#123456',
      accentColor: '#abcdef'
    };

    const code = encodeBlueprintCode(original);
    expect(code.startsWith('AF1:')).toBe(true);

    const decoded = decodeBlueprintCode(code);
    expect(decoded.ok).toBe(true);
    expect(decoded.blueprint).toBeDefined();
    expect(decoded.blueprint?.name).toBe(original.name);
    expect(decoded.blueprint?.wing).toBe(original.wing);
    expect(decoded.blueprint?.tail).toBe(original.tail);
    expect(decoded.blueprint?.nose).toBe(original.nose);
    expect(decoded.blueprint?.propulsion).toBe(original.propulsion);
    expect(decoded.blueprint?.weapon).toBe(original.weapon);
    expect(decoded.blueprint?.paperStock).toBe(original.paperStock);
    expect(decoded.blueprint?.decal).toBe(original.decal);
    expect(decoded.blueprint?.primaryColor).toBe(original.primaryColor);
    expect(decoded.blueprint?.accentColor).toBe(original.accentColor);
  });

  it('round-trips every preset blueprint without data loss', () => {
    for (const preset of PRESET_BLUEPRINTS) {
      const code = encodeBlueprintCode(preset);
      const res = decodeBlueprintCode(code);
      expect(res.ok).toBe(true);
      expect(res.blueprint?.wing).toBe(preset.wing);
      expect(res.blueprint?.weapon).toBe(preset.weapon);
      expect(res.blueprint?.paperStock).toBe(preset.paperStock);
    }
  });

  it('rejects empty, malformed, invalid-character, and incomplete share codes gracefully', () => {
    expect(decodeBlueprintCode('').ok).toBe(false);
    expect(decodeBlueprintCode('   ').ok).toBe(false);
    expect(decodeBlueprintCode('AF1:%%%invalid%%%').ok).toBe(false);
    expect(decodeBlueprintCode('AF1:not-valid-json').ok).toBe(false);

    // Valid JSON base64, but missing valid aerofold parts
    const randomJson = Buffer.from(JSON.stringify({ hello: 'world' })).toString('base64');
    const missingParts = decodeBlueprintCode(`AF1:${randomJson}`);
    expect(missingParts.ok).toBe(false);
    expect(missingParts.error).toMatch(/part identifiers/i);
  });

  it('sanitizes unknown part IDs, invalid hex colors, and oversized names safely', () => {
    const clean = sanitizeBlueprint({
      name: '   Super Ultra Long Paper Plane Name Beyond Twenty Eight Characters   ',
      wing: 'non-existent-wing',
      tail: 'invalid-tail',
      nose: 'invalid-nose',
      propulsion: 'warp-drive',
      weapon: 'plasma-nuke',
      paperStock: 'origami-gold',
      decal: 'fake-decal',
      primaryColor: 'not-a-hex',
      accentColor: '#zzz'
    });

    expect(clean.name.length).toBeLessThanOrEqual(28);
    expect(clean.wing).toBe('forward-raptor');
    expect(clean.paperStock).toBe('origami-gold');
    // Falls back to origami-gold default hex colors
    expect(clean.primaryColor).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(clean.accentColor).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});
