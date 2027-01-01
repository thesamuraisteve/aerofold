import type {
  DecalId,
  DecalSpec,
  NoseId,
  PaperStockId,
  PaperStockSpec,
  PartSpec,
  PlaneBlueprint,
  PropulsionId,
  TailId,
  WeaponId,
  WingId
} from './types.js';

export const WINGS: Record<WingId, PartSpec<WingId>> = {
  'classic-dart': {
    id: 'classic-dart',
    name: 'Classic Dart',
    tagline: 'Balanced Interceptor Fold',
    description: 'Sharp central spine with clean 45-degree creases for dependable speed and predictable turns.',
    stats: { speed: 24, agility: 20, armor: 18, firepower: 10, boost: 16 },
    physics: { maxSpeedBonus: 35, turnBonus: 0.25, stallRes: 0.78 }
  },
  'swept-delta': {
    id: 'swept-delta',
    name: 'Swept Delta',
    tagline: 'High-Mach Arrow Wing',
    description: 'Razor-swept delta geometry slashes air drag for blazing straight-line top speed.',
    stats: { speed: 34, agility: 15, armor: 14, firepower: 14, boost: 20 },
    physics: { maxSpeedBonus: 80, turnBonus: -0.1, stallRes: 0.68 }
  },
  'forward-raptor': {
    id: 'forward-raptor',
    name: 'Forward-Swept Raptor',
    tagline: 'Hyper-Agile Dogfighter',
    description: 'Reverse-swept origami wingtips bite into turns for snap rotations and tight pursuit arcs.',
    stats: { speed: 22, agility: 34, armor: 14, firepower: 14, boost: 16 },
    physics: { maxSpeedBonus: 25, turnBonus: 0.85, stallRes: 0.84 }
  },
  'stealth-diamond': {
    id: 'stealth-diamond',
    name: 'Stealth Diamond',
    tagline: 'Faceted Armored Facade',
    description: 'Layered faceted pleats reinforce the airframe while mounting wider underwing hardpoints.',
    stats: { speed: 24, agility: 18, armor: 30, firepower: 22, boost: 12 },
    physics: { maxSpeedBonus: 35, turnBonus: 0.1, stallRes: 0.76 }
  },
  'wide-glider': {
    id: 'wide-glider',
    name: 'Wide Glider',
    tagline: 'High-Lift Thermal Soarer',
    description: 'Broad double-folded wings catch updrafts effortlessly and resist stalls at low airspeed.',
    stats: { speed: 14, agility: 26, armor: 24, firepower: 10, boost: 26 },
    physics: { maxSpeedBonus: -20, turnBonus: 0.5, stallRes: 0.96 }
  },
  'tomcat-sweep': {
    id: 'tomcat-sweep',
    name: 'Variable-Sweep Tomcat',
    tagline: 'Swing-Wing Carrier Fighter',
    description: 'Swept shoulder gloves and twin-creased wing roots blend high cruise speed with crisp dogfight turns.',
    stats: { speed: 30, agility: 26, armor: 18, firepower: 18, boost: 18 },
    physics: { maxSpeedBonus: 62, turnBonus: 0.45, stallRes: 0.82 }
  }
};

export const TAILS: Record<TailId, PartSpec<TailId>> = {
  'twin-vtail': {
    id: 'twin-vtail',
    name: 'Twin V-Tail',
    tagline: 'Canted Jet Stabilizers',
    description: 'Dual angled origami rudders balance crisp banking stability with high-speed control.',
    stats: { speed: 16, agility: 20, armor: 12, firepower: 8, boost: 12 },
    physics: { turnBonus: 0.35, stallResBonus: 0.06 }
  },
  'canard-delta': {
    id: 'canard-delta',
    name: 'Canard Delta',
    tagline: 'Foreplane Pitch Boost',
    description: 'Forward nose winglets snap the nose onto targets faster than conventional rear fins.',
    stats: { speed: 14, agility: 28, armor: 8, firepower: 10, boost: 10 },
    physics: { turnBonus: 0.75, stallResBonus: 0.04 }
  },
  'high-t': {
    id: 'high-t',
    name: 'High-T Stabilizer',
    tagline: 'Reinforced Glide Tail',
    description: 'Elevated cross-brace tail adds structural rigidity and smooth recovery from heavy gusts.',
    stats: { speed: 10, agility: 14, armor: 24, firepower: 6, boost: 14 },
    physics: { turnBonus: 0.1, stallResBonus: 0.12 }
  },
  'clip-agile': {
    id: 'clip-agile',
    name: 'Clip-Wing Agile',
    tagline: 'Trimmed Roll Tabs',
    description: 'Notched elevator creases cut drag and maximize snap-roll authority in close quarters.',
    stats: { speed: 20, agility: 24, armor: 8, firepower: 8, boost: 14 },
    physics: { turnBonus: 0.55, stallResBonus: 0.02 }
  }
};

export const NOSES: Record<NoseId, PartSpec<NoseId>> = {
  'paperclip-heavy': {
    id: 'paperclip-heavy',
    name: 'Paperclip Heavy Nose',
    tagline: 'Weighted Steel Ballast',
    description: 'Classic clipped steel nose adds forward armor and punchy dive momentum.',
    stats: { speed: 16, agility: 10, armor: 26, firepower: 10, boost: 8 },
    physics: { hpBonus: 42, hitboxDelta: 1, speedBonus: 18 }
  },
  'needle-supersonic': {
    id: 'needle-supersonic',
    name: 'Needle Supersonic',
    tagline: 'Razor Low-Profile Tip',
    description: 'Triple-pinched needle cone shrinks your frontal hitbox and slices effortlessly through headwinds.',
    stats: { speed: 26, agility: 18, armor: 8, firepower: 10, boost: 14 },
    physics: { hpBonus: -10, hitboxDelta: -3.5, speedBonus: 48 }
  },
  'reinforced-bumper': {
    id: 'reinforced-bumper',
    name: 'Reinforced Bumper',
    tagline: 'Multi-Fold Crumple Cone',
    description: 'Thick accordion-folded nose absorbs heavy flak and glancing collisions with ease.',
    stats: { speed: 8, agility: 10, armor: 34, firepower: 8, boost: 6 },
    physics: { hpBonus: 70, hitboxDelta: 3, speedBonus: -12 }
  },
  'twin-intake': {
    id: 'twin-intake',
    name: 'Twin-Intake',
    tagline: 'Ram-Air Jet Ducts',
    description: 'Scooped side folds channel airflow straight to boosters while housing auxiliary weapon mounts.',
    stats: { speed: 20, agility: 14, armor: 16, firepower: 14, boost: 20 },
    physics: { hpBonus: 18, hitboxDelta: 0.5, speedBonus: 26 }
  }
};

export const PROPULSIONS: Record<PropulsionId, PartSpec<PropulsionId>> = {
  'rubber-slingshot': {
    id: 'rubber-slingshot',
    name: 'Rubber-Band Slingshot',
    tagline: 'Elastic Burst Launch',
    description: 'Coiled band tension unleashes explosive short-burst thrust with rapid elastic recharge.',
    stats: { speed: 12, agility: 14, armor: 10, firepower: 4, boost: 24 },
    physics: { boostThrust: 235, boostDrain: 46, energyRegen: 28, cooldown: 0.55 }
  },
  'micro-jet': {
    id: 'micro-jet',
    name: 'Micro-Jet Afterburner',
    tagline: 'Sustained Blue Flame',
    description: 'Miniature paper-cone jet nozzle delivers ferocious top boost speed and blazing trails.',
    stats: { speed: 22, agility: 8, armor: 8, firepower: 8, boost: 34 },
    physics: { boostThrust: 295, boostDrain: 52, energyRegen: 20, cooldown: 0.85 }
  },
  'dual-pulse': {
    id: 'dual-pulse',
    name: 'Dual Pulse Thruster',
    tagline: 'Twin Vectored Nozzles',
    description: 'Synchronized twin pulses enhance cornering acceleration and maintain steady afterburner flow.',
    stats: { speed: 18, agility: 18, armor: 10, firepower: 6, boost: 26 },
    physics: { boostThrust: 255, boostDrain: 40, energyRegen: 24, cooldown: 0.65 }
  },
  'glide-capacitor': {
    id: 'glide-capacitor',
    name: 'Glide-Boost Capacitors',
    tagline: 'Thermal Harvesting Cells',
    description: 'Featherweight foil capacitors sip energy slowly and refill turbo rapidly inside thermal updrafts.',
    stats: { speed: 10, agility: 16, armor: 14, firepower: 4, boost: 30 },
    physics: { boostThrust: 210, boostDrain: 28, energyRegen: 34, cooldown: 0.4 }
  }
};

export const WEAPONS: Record<WeaponId, PartSpec<WeaponId>> = {
  'staple-twin': {
    id: 'staple-twin',
    name: 'Staple Twin-Cannon',
    tagline: 'Rapid Metallic Salvo',
    description: 'Twin wing-mounted staple launchers fire crisp, high-velocity brass darts at a relentless tempo.',
    stats: { speed: 6, agility: 8, armor: 6, firepower: 34, boost: 6 },
    physics: { fireInterval: 0.14, damage: 17, projSpeed: 760 }
  },
  'rubber-homing': {
    id: 'rubber-homing',
    name: 'Rubber-Band Homing Missiles',
    tagline: 'Seeking Elastic Micro-Darts',
    description: 'Guided mini-darts curve smoothly onto nearby bogies—deadly against fast interceptors.',
    stats: { speed: 4, agility: 8, armor: 6, firepower: 38, boost: 4 },
    physics: { fireInterval: 0.34, damage: 30, projSpeed: 560 }
  },
  'confetti-flak': {
    id: 'confetti-flak',
    name: 'Confetti Flak Burst',
    tagline: '5-Pellet Paper Shotgun',
    description: 'Blasts a wide fan of razor-folded confetti shards that shred swarms at close-to-mid range.',
    stats: { speed: 4, agility: 6, armor: 12, firepower: 42, boost: 4 },
    physics: { fireInterval: 0.38, damage: 13, projSpeed: 640 }
  },
  'laser-beam': {
    id: 'laser-beam',
    name: 'Laser-Pointer Beam',
    tagline: 'Instant Piercing Optic Ray',
    description: 'Pocket-laser emitter projects a piercing beam that slices through lined-up paper squadrons.',
    stats: { speed: 8, agility: 6, armor: 4, firepower: 44, boost: 2 },
    physics: { fireInterval: 0.32, damage: 34, projSpeed: 1200 }
  }
};

export const PAPER_STOCKS: Record<PaperStockId, PaperStockSpec> = {
  'notebook-grid': {
    id: 'notebook-grid',
    name: 'Notebook Grid',
    description: 'Classic ruled graph paper with cyan gridlines and crisp crease contrast.',
    defaultPrimary: '#f7f9fc',
    defaultAccent: '#2563eb',
    creaseColor: '#94a3b8',
    pattern: 'notebook'
  },
  'blueprint-cyan': {
    id: 'blueprint-cyan',
    name: 'Blueprint Cyan',
    description: 'Engineering draft vellum printed in deep cobalt with luminous cyan fold guides.',
    defaultPrimary: '#0e4a7b',
    defaultAccent: '#38bdf8',
    creaseColor: '#7dd3fc',
    pattern: 'blueprint'
  },
  'origami-gold': {
    id: 'origami-gold',
    name: 'Origami Gold',
    description: 'Lustrous metallic foil stock that shimmers across banking angles.',
    defaultPrimary: '#f5b82e',
    defaultAccent: '#9a3412',
    creaseColor: '#fef08a',
    pattern: 'gold'
  },
  'stealth-carbon': {
    id: 'stealth-carbon',
    name: 'Stealth Carbon',
    description: 'Matte obsidian fiber weave with neon telemetry trim.',
    defaultPrimary: '#1f2937',
    defaultAccent: '#22d3ee',
    creaseColor: '#475569',
    pattern: 'carbon'
  },
  'crimson-ace': {
    id: 'crimson-ace',
    name: 'Crimson Ace',
    description: 'Squadron-leader scarlet cardstock with championship ivory striping.',
    defaultPrimary: '#dc2626',
    defaultAccent: '#fef3c7',
    creaseColor: '#fca5a5',
    pattern: 'matte'
  },
  'holo-violet': {
    id: 'holo-violet',
    name: 'Holo Violet Foil',
    description: 'Iridescent prism cardstock with violet-cyan shimmer and silver fold highlights.',
    defaultPrimary: '#5b21b6',
    defaultAccent: '#38bdf8',
    creaseColor: '#c4b5fd',
    pattern: 'holo'
  }
};

export const DECALS: Record<DecalId, DecalSpec> = {
  none: { id: 'none', name: 'Clean Fold', description: 'Unmarked crisp paper facets.' },
  'wing-stripes': { id: 'wing-stripes', name: 'Wing Stripes', description: 'Twin racing stripes across each wing panel.' },
  'ace-star': { id: 'ace-star', name: 'Ace Star', description: 'Squadron star emblems stamped on the wings.' },
  'shark-mouth': { id: 'shark-mouth', name: 'Shark Mouth', description: 'Fierce painted nose-art teeth & eyes.' },
  'chevron-bolt': { id: 'chevron-bolt', name: 'Chevron Bolt', description: 'Swept supersonic chevrons along the fuselage.' },
  'roundel-emblem': { id: 'roundel-emblem', name: 'Sky Roundel', description: 'Concentric air-force bullseyes stamped on both wings.' }
};

export const WING_LIST = Object.values(WINGS);
export const TAIL_LIST = Object.values(TAILS);
export const NOSE_LIST = Object.values(NOSES);
export const PROPULSION_LIST = Object.values(PROPULSIONS);
export const WEAPON_LIST = Object.values(WEAPONS);
export const PAPER_STOCK_LIST = Object.values(PAPER_STOCKS);
export const DECAL_LIST = Object.values(DECALS);

export const PRESET_BLUEPRINTS: PlaneBlueprint[] = [
  {
    version: 1,
    id: 'preset-raptor',
    name: 'F-22 Paper Raptor',
    wing: 'forward-raptor',
    tail: 'twin-vtail',
    nose: 'twin-intake',
    propulsion: 'dual-pulse',
    weapon: 'staple-twin',
    paperStock: 'stealth-carbon',
    decal: 'chevron-bolt',
    primaryColor: '#1f2937',
    accentColor: '#22d3ee'
  },
  {
    version: 1,
    id: 'preset-dart',
    name: 'Sky-Grid Supersonic',
    wing: 'swept-delta',
    tail: 'clip-agile',
    nose: 'needle-supersonic',
    propulsion: 'micro-jet',
    weapon: 'laser-beam',
    paperStock: 'notebook-grid',
    decal: 'wing-stripes',
    primaryColor: '#f7f9fc',
    accentColor: '#2563eb'
  },
  {
    version: 1,
    id: 'preset-crimson',
    name: 'Crimson Ace Mk.IV',
    wing: 'classic-dart',
    tail: 'canard-delta',
    nose: 'paperclip-heavy',
    propulsion: 'rubber-slingshot',
    weapon: 'rubber-homing',
    paperStock: 'crimson-ace',
    decal: 'shark-mouth',
    primaryColor: '#dc2626',
    accentColor: '#fef08a'
  },
  {
    version: 1,
    id: 'preset-fortress',
    name: 'Origami Fortress',
    wing: 'stealth-diamond',
    tail: 'high-t',
    nose: 'reinforced-bumper',
    propulsion: 'glide-capacitor',
    weapon: 'confetti-flak',
    paperStock: 'origami-gold',
    decal: 'ace-star',
    primaryColor: '#f5b82e',
    accentColor: '#9a3412'
  }
];

export function createDefaultBlueprint(): PlaneBlueprint {
  return { ...PRESET_BLUEPRINTS[0]! };
}
