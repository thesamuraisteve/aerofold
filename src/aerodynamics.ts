import {
  DECALS,
  NOSES,
  PAPER_STOCKS,
  PROPULSIONS,
  TAILS,
  WEAPONS,
  WINGS,
  createDefaultBlueprint
} from './catalog.js';
import type {
  ComputedStats,
  DecalId,
  NoseId,
  PaperStockId,
  PlaneBlueprint,
  PropulsionId,
  TailId,
  WeaponId,
  WingId
} from './types.js';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeAerodynamics(bp: PlaneBlueprint): ComputedStats {
  const wing = WINGS[bp.wing] ?? WINGS['classic-dart'];
  const tail = TAILS[bp.tail] ?? TAILS['twin-vtail'];
  const nose = NOSES[bp.nose] ?? NOSES['paperclip-heavy'];
  const prop = PROPULSIONS[bp.propulsion] ?? PROPULSIONS['dual-pulse'];
  const weapon = WEAPONS[bp.weapon] ?? WEAPONS['staple-twin'];

  const rawSpeed = wing.stats.speed + tail.stats.speed + nose.stats.speed + prop.stats.speed + weapon.stats.speed;
  const rawAgility = wing.stats.agility + tail.stats.agility + nose.stats.agility + prop.stats.agility + weapon.stats.agility;
  const rawArmor = wing.stats.armor + tail.stats.armor + nose.stats.armor + prop.stats.armor + weapon.stats.armor;
  const rawFirepower = wing.stats.firepower + tail.stats.firepower + nose.stats.firepower + prop.stats.firepower + weapon.stats.firepower;
  const rawBoost = wing.stats.boost + tail.stats.boost + nose.stats.boost + prop.stats.boost + weapon.stats.boost;

  // Normalize meaningfully into 20..99 range
  const speed = Math.round(clamp(rawSpeed * 0.94, 22, 99));
  const agility = Math.round(clamp(rawAgility * 0.96, 22, 99));
  const armor = Math.round(clamp(rawArmor * 0.94, 20, 99));
  const firepower = Math.round(clamp(rawFirepower * 1.06, 28, 99));
  const boost = Math.round(clamp(rawBoost * 0.98, 24, 99));

  const overall = Math.round((speed + agility + armor + firepower + boost) / 5);
  const grade: ComputedStats['grade'] =
    overall >= 76 ? 'S' : overall >= 68 ? 'A' : overall >= 60 ? 'B' : 'C';

  // Determine distinct flight profile moniker
  const maxStat = Math.max(speed, agility, armor, firepower, boost);
  let flightProfile = 'Balanced Multirole Jet';
  if (speed === maxStat && speed >= 75) {
    flightProfile = agility >= 74 ? 'Swing-Wing Strike Fighter' : 'Supersonic Interceptor';
  } else if (agility === maxStat && agility >= 75) {
    flightProfile =
      agility >= 84
        ? 'Apex Agile Dogfighter'
        : firepower >= 74
        ? 'Tactical Strike Ace'
        : 'Hyper-Agile Dogfighter';
  } else if (armor === maxStat && armor >= 72) {
    flightProfile = 'Armored Origami Gunship';
  } else if (firepower === maxStat && firepower >= 78) {
    flightProfile = 'Heavy Strike Fighter';
  } else if (boost === maxStat && boost >= 75) {
    flightProfile = 'Thermal Afterburner Racer';
  }

  // Derived continuous physics values
  const maxSpeed = 290 + (wing.physics.maxSpeedBonus ?? 0) + (nose.physics.speedBonus ?? 0) + prop.stats.speed * 2.2;
  const cruiseSpeed = maxSpeed * 0.62;
  const stallResistance = clamp((wing.physics.stallRes ?? 0.78) + (tail.physics.stallResBonus ?? 0), 0.55, 0.99);
  const minSpeed = Math.max(95, maxSpeed * (0.42 - (stallResistance - 0.55) * 0.35));
  const acceleration = 420 + prop.stats.boost * 7 + wing.stats.speed * 3;
  const turnRate = clamp(2.85 + (wing.physics.turnBonus ?? 0) + (tail.physics.turnBonus ?? 0) + nose.stats.agility * 0.025, 2.3, 5.4);

  const maxHp = Math.round(clamp(95 + (nose.physics.hpBonus ?? 0) + wing.stats.armor * 1.4 + tail.stats.armor * 1.1, 75, 240));
  const hitboxRadius = clamp(15 + (nose.physics.hitboxDelta ?? 0) + (wing.id === 'wide-glider' ? 2 : 0), 11, 21);

  const boostThrust = prop.physics.boostThrust ?? 240;
  const boostDrain = prop.physics.boostDrain ?? 44;
  const energyRegen = (prop.physics.energyRegen ?? 24) + (wing.id === 'wide-glider' ? 6 : 0);
  const boostCooldown = prop.physics.cooldown ?? 0.65;

  const fireInterval = weapon.physics.fireInterval ?? 0.16;
  const damage = Math.round((weapon.physics.damage ?? 18) * (1 + (wing.stats.firepower + nose.stats.firepower) * 0.0045));
  const projectileSpeed = weapon.physics.projSpeed ?? 720;

  return {
    speed,
    agility,
    armor,
    firepower,
    boost,
    overall,
    grade,
    flightProfile,
    maxSpeed,
    cruiseSpeed,
    minSpeed,
    acceleration,
    turnRate,
    stallResistance,
    maxHp,
    hitboxRadius,
    boostThrust,
    boostDrain,
    energyRegen,
    boostCooldown,
    fireInterval,
    damage,
    projectileSpeed,
    weaponType: bp.weapon
  };
}

export function sanitizeBlueprint(input: unknown): PlaneBlueprint {
  const fallback = createDefaultBlueprint();
  if (!input || typeof input !== 'object') {
    return fallback;
  }
  const obj = input as Record<string, unknown>;

  const wing: WingId = typeof obj.wing === 'string' && obj.wing in WINGS ? (obj.wing as WingId) : fallback.wing;
  const tail: TailId = typeof obj.tail === 'string' && obj.tail in TAILS ? (obj.tail as TailId) : fallback.tail;
  const nose: NoseId = typeof obj.nose === 'string' && obj.nose in NOSES ? (obj.nose as NoseId) : fallback.nose;
  const propulsion: PropulsionId =
    typeof obj.propulsion === 'string' && obj.propulsion in PROPULSIONS
      ? (obj.propulsion as PropulsionId)
      : fallback.propulsion;
  const weapon: WeaponId =
    typeof obj.weapon === 'string' && obj.weapon in WEAPONS ? (obj.weapon as WeaponId) : fallback.weapon;
  const paperStock: PaperStockId =
    typeof obj.paperStock === 'string' && obj.paperStock in PAPER_STOCKS
      ? (obj.paperStock as PaperStockId)
      : fallback.paperStock;
  const decal: DecalId =
    typeof obj.decal === 'string' && obj.decal in DECALS ? (obj.decal as DecalId) : fallback.decal;

  const stock = PAPER_STOCKS[paperStock];
  const primaryColor =
    typeof obj.primaryColor === 'string' && HEX_COLOR_RE.test(obj.primaryColor)
      ? obj.primaryColor
      : stock.defaultPrimary;
  const accentColor =
    typeof obj.accentColor === 'string' && HEX_COLOR_RE.test(obj.accentColor)
      ? obj.accentColor
      : stock.defaultAccent;

  const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
  const name = (rawName || 'Custom Fold').slice(0, 28);
  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim().slice(0, 48)
      : `bp-${Date.now().toString(36)}`;

  return {
    version: 1,
    id,
    name,
    wing,
    tail,
    nose,
    propulsion,
    weapon,
    paperStock,
    decal,
    primaryColor,
    accentColor
  };
}

const SHARE_PREFIX = 'AF1:';

function toBase64(text: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(text, 'utf8').toString('base64');
  }
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function fromBase64(b64: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(b64, 'base64').toString('utf8');
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeBlueprintCode(bp: PlaneBlueprint): string {
  const clean = sanitizeBlueprint(bp);
  const compact = {
    v: 1,
    n: clean.name,
    w: clean.wing,
    t: clean.tail,
    o: clean.nose,
    p: clean.propulsion,
    g: clean.weapon,
    s: clean.paperStock,
    d: clean.decal,
    c1: clean.primaryColor,
    c2: clean.accentColor
  };
  const b64 = toBase64(JSON.stringify(compact))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `${SHARE_PREFIX}${b64}`;
}

export interface DecodeResult {
  ok: boolean;
  blueprint?: PlaneBlueprint;
  error?: string;
}

export function decodeBlueprintCode(rawCode: string): DecodeResult {
  const trimmed = rawCode.trim();
  if (!trimmed) {
    return { ok: false, error: 'Blueprint share code is empty.' };
  }
  const payload = trimmed.startsWith(SHARE_PREFIX) ? trimmed.slice(SHARE_PREFIX.length) : trimmed;
  if (!/^[A-Za-z0-9\-_=+/]+$/.test(payload)) {
    return { ok: false, error: 'Share code contains invalid characters.' };
  }

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const jsonText = fromBase64(padded);
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Decoded payload is not a valid blueprint object.' };
    }

    // Support both compact keys and full PlaneBlueprint keys
    const expanded: Record<string, unknown> = {
      version: 1,
      id: `imported-${Date.now().toString(36)}`,
      name: parsed.n ?? parsed.name,
      wing: parsed.w ?? parsed.wing,
      tail: parsed.t ?? parsed.tail,
      nose: parsed.o ?? parsed.nose,
      propulsion: parsed.p ?? parsed.propulsion,
      weapon: parsed.g ?? parsed.weapon,
      paperStock: parsed.s ?? parsed.paperStock,
      decal: parsed.d ?? parsed.decal,
      primaryColor: parsed.c1 ?? parsed.primaryColor,
      accentColor: parsed.c2 ?? parsed.accentColor
    };

    // Validate that at least wing + weapon exist in catalog so random JSON isn't silently accepted
    const wingKey = expanded.wing;
    const weaponKey = expanded.weapon;
    if (typeof wingKey !== 'string' || !(wingKey in WINGS) || typeof weaponKey !== 'string' || !(weaponKey in WEAPONS)) {
      return { ok: false, error: 'Share code is missing valid aerofold part identifiers.' };
    }

    return { ok: true, blueprint: sanitizeBlueprint(expanded) };
  } catch {
    return { ok: false, error: 'Could not decode share code. Ensure the entire AF1:... code was copied.' };
  }
}

export function getRadarPolygonPoints(stats: ComputedStats, cx: number, cy: number, radius: number): Array<{ x: number; y: number; label: string; value: number }> {
  const axes: Array<{ label: string; value: number }> = [
    { label: 'SPD', value: stats.speed },
    { label: 'AGL', value: stats.agility },
    { label: 'ARM', value: stats.armor },
    { label: 'PWR', value: stats.firepower },
    { label: 'BST', value: stats.boost }
  ];
  return axes.map((axis, idx) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / axes.length;
    const r = (clamp(axis.value, 0, 100) / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      label: axis.label,
      value: axis.value
    };
  });
}
