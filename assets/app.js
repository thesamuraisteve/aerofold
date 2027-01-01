// src/audio.ts
var SoundEngine = class {
  constructor(muted = false) {
    this.ctx = null;
    this.lastBoostTime = 0;
    this.muted = muted;
  }
  setMuted(muted) {
    this.muted = muted;
  }
  isMuted() {
    return this.muted;
  }
  ensureContext() {
    if (this.muted) return null;
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {
      });
    }
    return this.ctx;
  }
  playFoldClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
  playWeapon(weapon) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (weapon === "staple-twin") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.06);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (weapon === "rubber-homing") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (weapon === "confetti-flak") {
      this.playNoiseBurst(0.11, 900, 0.11);
    } else if (weapon === "laser-beam") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1280, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.16);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.17);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  }
  playBoostPulse() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBoostTime < 0.16) return;
    this.lastBoostTime = now;
    this.playNoiseBurst(0.14, 340, 0.055);
  }
  playEvadeWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.23);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }
  playHit(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playNoiseBurst(heavy ? 0.12 : 0.05, heavy ? 420 : 1200, heavy ? 0.12 : 0.06);
  }
  playExplosion(boss = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(boss ? 0.45 : 0.22, boss ? 280 : 620, boss ? 0.18 : 0.12);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(boss ? 160 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (boss ? 0.42 : 0.2));
    gain.gain.setValueAtTime(boss ? 0.18 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + (boss ? 0.44 : 0.22));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (boss ? 0.45 : 0.23));
  }
  playPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }
  playWaveClear() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }
  playBossWarning() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      const t = now + i * 0.24;
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.linearRampToValueAtTime(145, t + 0.2);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    }
  }
  playNoiseBurst(duration, filterFreq, volume) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.1, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration);
  }
};

// src/catalog.ts
var WINGS = {
  "classic-dart": {
    id: "classic-dart",
    name: "Classic Dart",
    tagline: "Balanced Interceptor Fold",
    description: "Sharp central spine with clean 45-degree creases for dependable speed and predictable turns.",
    stats: { speed: 24, agility: 20, armor: 18, firepower: 10, boost: 16 },
    physics: { maxSpeedBonus: 35, turnBonus: 0.25, stallRes: 0.78 }
  },
  "swept-delta": {
    id: "swept-delta",
    name: "Swept Delta",
    tagline: "High-Mach Arrow Wing",
    description: "Razor-swept delta geometry slashes air drag for blazing straight-line top speed.",
    stats: { speed: 34, agility: 15, armor: 14, firepower: 14, boost: 20 },
    physics: { maxSpeedBonus: 80, turnBonus: -0.1, stallRes: 0.68 }
  },
  "forward-raptor": {
    id: "forward-raptor",
    name: "Forward-Swept Raptor",
    tagline: "Hyper-Agile Dogfighter",
    description: "Reverse-swept origami wingtips bite into turns for snap rotations and tight pursuit arcs.",
    stats: { speed: 22, agility: 34, armor: 14, firepower: 14, boost: 16 },
    physics: { maxSpeedBonus: 25, turnBonus: 0.85, stallRes: 0.84 }
  },
  "stealth-diamond": {
    id: "stealth-diamond",
    name: "Stealth Diamond",
    tagline: "Faceted Armored Facade",
    description: "Layered faceted pleats reinforce the airframe while mounting wider underwing hardpoints.",
    stats: { speed: 24, agility: 18, armor: 30, firepower: 22, boost: 12 },
    physics: { maxSpeedBonus: 35, turnBonus: 0.1, stallRes: 0.76 }
  },
  "wide-glider": {
    id: "wide-glider",
    name: "Wide Glider",
    tagline: "High-Lift Thermal Soarer",
    description: "Broad double-folded wings catch updrafts effortlessly and resist stalls at low airspeed.",
    stats: { speed: 14, agility: 26, armor: 24, firepower: 10, boost: 26 },
    physics: { maxSpeedBonus: -20, turnBonus: 0.5, stallRes: 0.96 }
  },
  "tomcat-sweep": {
    id: "tomcat-sweep",
    name: "Variable-Sweep Tomcat",
    tagline: "Swing-Wing Carrier Fighter",
    description: "Swept shoulder gloves and twin-creased wing roots blend high cruise speed with crisp dogfight turns.",
    stats: { speed: 30, agility: 26, armor: 18, firepower: 18, boost: 18 },
    physics: { maxSpeedBonus: 62, turnBonus: 0.45, stallRes: 0.82 }
  }
};
var TAILS = {
  "twin-vtail": {
    id: "twin-vtail",
    name: "Twin V-Tail",
    tagline: "Canted Jet Stabilizers",
    description: "Dual angled origami rudders balance crisp banking stability with high-speed control.",
    stats: { speed: 16, agility: 20, armor: 12, firepower: 8, boost: 12 },
    physics: { turnBonus: 0.35, stallResBonus: 0.06 }
  },
  "canard-delta": {
    id: "canard-delta",
    name: "Canard Delta",
    tagline: "Foreplane Pitch Boost",
    description: "Forward nose winglets snap the nose onto targets faster than conventional rear fins.",
    stats: { speed: 14, agility: 28, armor: 8, firepower: 10, boost: 10 },
    physics: { turnBonus: 0.75, stallResBonus: 0.04 }
  },
  "high-t": {
    id: "high-t",
    name: "High-T Stabilizer",
    tagline: "Reinforced Glide Tail",
    description: "Elevated cross-brace tail adds structural rigidity and smooth recovery from heavy gusts.",
    stats: { speed: 10, agility: 14, armor: 24, firepower: 6, boost: 14 },
    physics: { turnBonus: 0.1, stallResBonus: 0.12 }
  },
  "clip-agile": {
    id: "clip-agile",
    name: "Clip-Wing Agile",
    tagline: "Trimmed Roll Tabs",
    description: "Notched elevator creases cut drag and maximize snap-roll authority in close quarters.",
    stats: { speed: 20, agility: 24, armor: 8, firepower: 8, boost: 14 },
    physics: { turnBonus: 0.55, stallResBonus: 0.02 }
  }
};
var NOSES = {
  "paperclip-heavy": {
    id: "paperclip-heavy",
    name: "Paperclip Heavy Nose",
    tagline: "Weighted Steel Ballast",
    description: "Classic clipped steel nose adds forward armor and punchy dive momentum.",
    stats: { speed: 16, agility: 10, armor: 26, firepower: 10, boost: 8 },
    physics: { hpBonus: 42, hitboxDelta: 1, speedBonus: 18 }
  },
  "needle-supersonic": {
    id: "needle-supersonic",
    name: "Needle Supersonic",
    tagline: "Razor Low-Profile Tip",
    description: "Triple-pinched needle cone shrinks your frontal hitbox and slices effortlessly through headwinds.",
    stats: { speed: 26, agility: 18, armor: 8, firepower: 10, boost: 14 },
    physics: { hpBonus: -10, hitboxDelta: -3.5, speedBonus: 48 }
  },
  "reinforced-bumper": {
    id: "reinforced-bumper",
    name: "Reinforced Bumper",
    tagline: "Multi-Fold Crumple Cone",
    description: "Thick accordion-folded nose absorbs heavy flak and glancing collisions with ease.",
    stats: { speed: 8, agility: 10, armor: 34, firepower: 8, boost: 6 },
    physics: { hpBonus: 70, hitboxDelta: 3, speedBonus: -12 }
  },
  "twin-intake": {
    id: "twin-intake",
    name: "Twin-Intake",
    tagline: "Ram-Air Jet Ducts",
    description: "Scooped side folds channel airflow straight to boosters while housing auxiliary weapon mounts.",
    stats: { speed: 20, agility: 14, armor: 16, firepower: 14, boost: 20 },
    physics: { hpBonus: 18, hitboxDelta: 0.5, speedBonus: 26 }
  }
};
var PROPULSIONS = {
  "rubber-slingshot": {
    id: "rubber-slingshot",
    name: "Rubber-Band Slingshot",
    tagline: "Elastic Burst Launch",
    description: "Coiled band tension unleashes explosive short-burst thrust with rapid elastic recharge.",
    stats: { speed: 12, agility: 14, armor: 10, firepower: 4, boost: 24 },
    physics: { boostThrust: 235, boostDrain: 46, energyRegen: 28, cooldown: 0.55 }
  },
  "micro-jet": {
    id: "micro-jet",
    name: "Micro-Jet Afterburner",
    tagline: "Sustained Blue Flame",
    description: "Miniature paper-cone jet nozzle delivers ferocious top boost speed and blazing trails.",
    stats: { speed: 22, agility: 8, armor: 8, firepower: 8, boost: 34 },
    physics: { boostThrust: 295, boostDrain: 52, energyRegen: 20, cooldown: 0.85 }
  },
  "dual-pulse": {
    id: "dual-pulse",
    name: "Dual Pulse Thruster",
    tagline: "Twin Vectored Nozzles",
    description: "Synchronized twin pulses enhance cornering acceleration and maintain steady afterburner flow.",
    stats: { speed: 18, agility: 18, armor: 10, firepower: 6, boost: 26 },
    physics: { boostThrust: 255, boostDrain: 40, energyRegen: 24, cooldown: 0.65 }
  },
  "glide-capacitor": {
    id: "glide-capacitor",
    name: "Glide-Boost Capacitors",
    tagline: "Thermal Harvesting Cells",
    description: "Featherweight foil capacitors sip energy slowly and refill turbo rapidly inside thermal updrafts.",
    stats: { speed: 10, agility: 16, armor: 14, firepower: 4, boost: 30 },
    physics: { boostThrust: 210, boostDrain: 28, energyRegen: 34, cooldown: 0.4 }
  }
};
var WEAPONS = {
  "staple-twin": {
    id: "staple-twin",
    name: "Staple Twin-Cannon",
    tagline: "Rapid Metallic Salvo",
    description: "Twin wing-mounted staple launchers fire crisp, high-velocity brass darts at a relentless tempo.",
    stats: { speed: 6, agility: 8, armor: 6, firepower: 34, boost: 6 },
    physics: { fireInterval: 0.14, damage: 17, projSpeed: 760 }
  },
  "rubber-homing": {
    id: "rubber-homing",
    name: "Rubber-Band Homing Missiles",
    tagline: "Seeking Elastic Micro-Darts",
    description: "Guided mini-darts curve smoothly onto nearby bogies\u2014deadly against fast interceptors.",
    stats: { speed: 4, agility: 8, armor: 6, firepower: 38, boost: 4 },
    physics: { fireInterval: 0.34, damage: 30, projSpeed: 560 }
  },
  "confetti-flak": {
    id: "confetti-flak",
    name: "Confetti Flak Burst",
    tagline: "5-Pellet Paper Shotgun",
    description: "Blasts a wide fan of razor-folded confetti shards that shred swarms at close-to-mid range.",
    stats: { speed: 4, agility: 6, armor: 12, firepower: 42, boost: 4 },
    physics: { fireInterval: 0.38, damage: 13, projSpeed: 640 }
  },
  "laser-beam": {
    id: "laser-beam",
    name: "Laser-Pointer Beam",
    tagline: "Instant Piercing Optic Ray",
    description: "Pocket-laser emitter projects a piercing beam that slices through lined-up paper squadrons.",
    stats: { speed: 8, agility: 6, armor: 4, firepower: 44, boost: 2 },
    physics: { fireInterval: 0.32, damage: 34, projSpeed: 1200 }
  }
};
var PAPER_STOCKS = {
  "notebook-grid": {
    id: "notebook-grid",
    name: "Notebook Grid",
    description: "Classic ruled graph paper with cyan gridlines and crisp crease contrast.",
    defaultPrimary: "#f7f9fc",
    defaultAccent: "#2563eb",
    creaseColor: "#94a3b8",
    pattern: "notebook"
  },
  "blueprint-cyan": {
    id: "blueprint-cyan",
    name: "Blueprint Cyan",
    description: "Engineering draft vellum printed in deep cobalt with luminous cyan fold guides.",
    defaultPrimary: "#0e4a7b",
    defaultAccent: "#38bdf8",
    creaseColor: "#7dd3fc",
    pattern: "blueprint"
  },
  "origami-gold": {
    id: "origami-gold",
    name: "Origami Gold",
    description: "Lustrous metallic foil stock that shimmers across banking angles.",
    defaultPrimary: "#f5b82e",
    defaultAccent: "#9a3412",
    creaseColor: "#fef08a",
    pattern: "gold"
  },
  "stealth-carbon": {
    id: "stealth-carbon",
    name: "Stealth Carbon",
    description: "Matte obsidian fiber weave with neon telemetry trim.",
    defaultPrimary: "#1f2937",
    defaultAccent: "#22d3ee",
    creaseColor: "#475569",
    pattern: "carbon"
  },
  "crimson-ace": {
    id: "crimson-ace",
    name: "Crimson Ace",
    description: "Squadron-leader scarlet cardstock with championship ivory striping.",
    defaultPrimary: "#dc2626",
    defaultAccent: "#fef3c7",
    creaseColor: "#fca5a5",
    pattern: "matte"
  },
  "holo-violet": {
    id: "holo-violet",
    name: "Holo Violet Foil",
    description: "Iridescent prism cardstock with violet-cyan shimmer and silver fold highlights.",
    defaultPrimary: "#5b21b6",
    defaultAccent: "#38bdf8",
    creaseColor: "#c4b5fd",
    pattern: "holo"
  }
};
var DECALS = {
  none: { id: "none", name: "Clean Fold", description: "Unmarked crisp paper facets." },
  "wing-stripes": { id: "wing-stripes", name: "Wing Stripes", description: "Twin racing stripes across each wing panel." },
  "ace-star": { id: "ace-star", name: "Ace Star", description: "Squadron star emblems stamped on the wings." },
  "shark-mouth": { id: "shark-mouth", name: "Shark Mouth", description: "Fierce painted nose-art teeth & eyes." },
  "chevron-bolt": { id: "chevron-bolt", name: "Chevron Bolt", description: "Swept supersonic chevrons along the fuselage." },
  "roundel-emblem": { id: "roundel-emblem", name: "Sky Roundel", description: "Concentric air-force bullseyes stamped on both wings." }
};
var WING_LIST = Object.values(WINGS);
var TAIL_LIST = Object.values(TAILS);
var NOSE_LIST = Object.values(NOSES);
var PROPULSION_LIST = Object.values(PROPULSIONS);
var WEAPON_LIST = Object.values(WEAPONS);
var PAPER_STOCK_LIST = Object.values(PAPER_STOCKS);
var DECAL_LIST = Object.values(DECALS);
var PRESET_BLUEPRINTS = [
  {
    version: 1,
    id: "preset-raptor",
    name: "F-22 Paper Raptor",
    wing: "forward-raptor",
    tail: "twin-vtail",
    nose: "twin-intake",
    propulsion: "dual-pulse",
    weapon: "staple-twin",
    paperStock: "stealth-carbon",
    decal: "chevron-bolt",
    primaryColor: "#1f2937",
    accentColor: "#22d3ee"
  },
  {
    version: 1,
    id: "preset-dart",
    name: "Sky-Grid Supersonic",
    wing: "swept-delta",
    tail: "clip-agile",
    nose: "needle-supersonic",
    propulsion: "micro-jet",
    weapon: "laser-beam",
    paperStock: "notebook-grid",
    decal: "wing-stripes",
    primaryColor: "#f7f9fc",
    accentColor: "#2563eb"
  },
  {
    version: 1,
    id: "preset-crimson",
    name: "Crimson Ace Mk.IV",
    wing: "classic-dart",
    tail: "canard-delta",
    nose: "paperclip-heavy",
    propulsion: "rubber-slingshot",
    weapon: "rubber-homing",
    paperStock: "crimson-ace",
    decal: "shark-mouth",
    primaryColor: "#dc2626",
    accentColor: "#fef08a"
  },
  {
    version: 1,
    id: "preset-fortress",
    name: "Origami Fortress",
    wing: "stealth-diamond",
    tail: "high-t",
    nose: "reinforced-bumper",
    propulsion: "glide-capacitor",
    weapon: "confetti-flak",
    paperStock: "origami-gold",
    decal: "ace-star",
    primaryColor: "#f5b82e",
    accentColor: "#9a3412"
  }
];
function createDefaultBlueprint() {
  return { ...PRESET_BLUEPRINTS[0] };
}

// src/aerodynamics.ts
var HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function computeAerodynamics(bp) {
  const wing = WINGS[bp.wing] ?? WINGS["classic-dart"];
  const tail = TAILS[bp.tail] ?? TAILS["twin-vtail"];
  const nose = NOSES[bp.nose] ?? NOSES["paperclip-heavy"];
  const prop = PROPULSIONS[bp.propulsion] ?? PROPULSIONS["dual-pulse"];
  const weapon = WEAPONS[bp.weapon] ?? WEAPONS["staple-twin"];
  const rawSpeed = wing.stats.speed + tail.stats.speed + nose.stats.speed + prop.stats.speed + weapon.stats.speed;
  const rawAgility = wing.stats.agility + tail.stats.agility + nose.stats.agility + prop.stats.agility + weapon.stats.agility;
  const rawArmor = wing.stats.armor + tail.stats.armor + nose.stats.armor + prop.stats.armor + weapon.stats.armor;
  const rawFirepower = wing.stats.firepower + tail.stats.firepower + nose.stats.firepower + prop.stats.firepower + weapon.stats.firepower;
  const rawBoost = wing.stats.boost + tail.stats.boost + nose.stats.boost + prop.stats.boost + weapon.stats.boost;
  const speed = Math.round(clamp(rawSpeed * 0.94, 22, 99));
  const agility = Math.round(clamp(rawAgility * 0.96, 22, 99));
  const armor = Math.round(clamp(rawArmor * 0.94, 20, 99));
  const firepower = Math.round(clamp(rawFirepower * 1.06, 28, 99));
  const boost = Math.round(clamp(rawBoost * 0.98, 24, 99));
  const overall = Math.round((speed + agility + armor + firepower + boost) / 5);
  const grade = overall >= 76 ? "S" : overall >= 68 ? "A" : overall >= 60 ? "B" : "C";
  const maxStat = Math.max(speed, agility, armor, firepower, boost);
  let flightProfile = "Balanced Multirole Jet";
  if (speed === maxStat && speed >= 75) {
    flightProfile = agility >= 74 ? "Swing-Wing Strike Fighter" : "Supersonic Interceptor";
  } else if (agility === maxStat && agility >= 75) {
    flightProfile = agility >= 84 ? "Apex Agile Dogfighter" : firepower >= 74 ? "Tactical Strike Ace" : "Hyper-Agile Dogfighter";
  } else if (armor === maxStat && armor >= 72) {
    flightProfile = "Armored Origami Gunship";
  } else if (firepower === maxStat && firepower >= 78) {
    flightProfile = "Heavy Strike Fighter";
  } else if (boost === maxStat && boost >= 75) {
    flightProfile = "Thermal Afterburner Racer";
  }
  const maxSpeed = 290 + (wing.physics.maxSpeedBonus ?? 0) + (nose.physics.speedBonus ?? 0) + prop.stats.speed * 2.2;
  const cruiseSpeed = maxSpeed * 0.62;
  const stallResistance = clamp((wing.physics.stallRes ?? 0.78) + (tail.physics.stallResBonus ?? 0), 0.55, 0.99);
  const minSpeed = Math.max(95, maxSpeed * (0.42 - (stallResistance - 0.55) * 0.35));
  const acceleration = 420 + prop.stats.boost * 7 + wing.stats.speed * 3;
  const turnRate = clamp(2.85 + (wing.physics.turnBonus ?? 0) + (tail.physics.turnBonus ?? 0) + nose.stats.agility * 0.025, 2.3, 5.4);
  const maxHp = Math.round(clamp(95 + (nose.physics.hpBonus ?? 0) + wing.stats.armor * 1.4 + tail.stats.armor * 1.1, 75, 240));
  const hitboxRadius = clamp(15 + (nose.physics.hitboxDelta ?? 0) + (wing.id === "wide-glider" ? 2 : 0), 11, 21);
  const boostThrust = prop.physics.boostThrust ?? 240;
  const boostDrain = prop.physics.boostDrain ?? 44;
  const energyRegen = (prop.physics.energyRegen ?? 24) + (wing.id === "wide-glider" ? 6 : 0);
  const boostCooldown = prop.physics.cooldown ?? 0.65;
  const fireInterval = weapon.physics.fireInterval ?? 0.16;
  const damage = Math.round((weapon.physics.damage ?? 18) * (1 + (wing.stats.firepower + nose.stats.firepower) * 45e-4));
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
function sanitizeBlueprint(input) {
  const fallback = createDefaultBlueprint();
  if (!input || typeof input !== "object") {
    return fallback;
  }
  const obj = input;
  const wing = typeof obj.wing === "string" && obj.wing in WINGS ? obj.wing : fallback.wing;
  const tail = typeof obj.tail === "string" && obj.tail in TAILS ? obj.tail : fallback.tail;
  const nose = typeof obj.nose === "string" && obj.nose in NOSES ? obj.nose : fallback.nose;
  const propulsion = typeof obj.propulsion === "string" && obj.propulsion in PROPULSIONS ? obj.propulsion : fallback.propulsion;
  const weapon = typeof obj.weapon === "string" && obj.weapon in WEAPONS ? obj.weapon : fallback.weapon;
  const paperStock = typeof obj.paperStock === "string" && obj.paperStock in PAPER_STOCKS ? obj.paperStock : fallback.paperStock;
  const decal = typeof obj.decal === "string" && obj.decal in DECALS ? obj.decal : fallback.decal;
  const stock = PAPER_STOCKS[paperStock];
  const primaryColor = typeof obj.primaryColor === "string" && HEX_COLOR_RE.test(obj.primaryColor) ? obj.primaryColor : stock.defaultPrimary;
  const accentColor = typeof obj.accentColor === "string" && HEX_COLOR_RE.test(obj.accentColor) ? obj.accentColor : stock.defaultAccent;
  const rawName = typeof obj.name === "string" ? obj.name.trim() : "";
  const name = (rawName || "Custom Fold").slice(0, 28);
  const id = typeof obj.id === "string" && obj.id.trim().length > 0 ? obj.id.trim().slice(0, 48) : `bp-${Date.now().toString(36)}`;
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
var SHARE_PREFIX = "AF1:";
function toBase64(text) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(text, "utf8").toString("base64");
  }
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}
function fromBase64(b64) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(b64, "base64").toString("utf8");
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function encodeBlueprintCode(bp) {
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
  const b64 = toBase64(JSON.stringify(compact)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return `${SHARE_PREFIX}${b64}`;
}
function decodeBlueprintCode(rawCode) {
  const trimmed = rawCode.trim();
  if (!trimmed) {
    return { ok: false, error: "Blueprint share code is empty." };
  }
  const payload = trimmed.startsWith(SHARE_PREFIX) ? trimmed.slice(SHARE_PREFIX.length) : trimmed;
  if (!/^[A-Za-z0-9\-_=+/]+$/.test(payload)) {
    return { ok: false, error: "Share code contains invalid characters." };
  }
  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const jsonText = fromBase64(padded);
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "Decoded payload is not a valid blueprint object." };
    }
    const expanded = {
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
    const wingKey = expanded.wing;
    const weaponKey = expanded.weapon;
    if (typeof wingKey !== "string" || !(wingKey in WINGS) || typeof weaponKey !== "string" || !(weaponKey in WEAPONS)) {
      return { ok: false, error: "Share code is missing valid aerofold part identifiers." };
    }
    return { ok: true, blueprint: sanitizeBlueprint(expanded) };
  } catch {
    return { ok: false, error: "Could not decode share code. Ensure the entire AF1:... code was copied." };
  }
}
function getRadarPolygonPoints(stats, cx, cy, radius) {
  const axes = [
    { label: "SPD", value: stats.speed },
    { label: "AGL", value: stats.agility },
    { label: "ARM", value: stats.armor },
    { label: "PWR", value: stats.firepower },
    { label: "BST", value: stats.boost }
  ];
  return axes.map((axis, idx) => {
    const angle = -Math.PI / 2 + idx * Math.PI * 2 / axes.length;
    const r = clamp(axis.value, 0, 100) / 100 * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      label: axis.label,
      value: axis.value
    };
  });
}

// src/renderer/planeRenderer.ts
function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 6 ? clean : "ffffff", 16);
  return {
    r: num >> 16 & 255,
    g: num >> 8 & 255,
    b: num & 255
  };
}
function shadeHex(hex, delta) {
  const { r, g, b } = hexToRgb(hex);
  const clamp2 = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `rgb(${clamp2(r + delta)}, ${clamp2(g + delta)}, ${clamp2(b + delta)})`;
}
function getWingPoints(bp) {
  const noseX = bp.nose === "needle-supersonic" ? 37 : bp.nose === "reinforced-bumper" ? 29 : 33;
  switch (bp.wing) {
    case "swept-delta":
      return {
        noseX,
        leftWing: [
          [noseX, 0],
          [-6, -12],
          [-26, -30],
          [-30, -24],
          [-22, -6]
        ],
        rightWing: [
          [noseX, 0],
          [-6, 12],
          [-26, 30],
          [-30, 24],
          [-22, 6]
        ],
        innerLeft: [
          [noseX, 0],
          [-22, -6],
          [-25, 0]
        ],
        innerRight: [
          [noseX, 0],
          [-22, 6],
          [-25, 0]
        ],
        wingMountX: -8,
        wingMountY: 14
      };
    case "forward-raptor":
      return {
        noseX,
        leftWing: [
          [noseX, 0],
          [8, -9],
          [2, -29],
          [-10, -27],
          [-20, -10],
          [-24, -6]
        ],
        rightWing: [
          [noseX, 0],
          [8, 9],
          [2, 29],
          [-10, 27],
          [-20, 10],
          [-24, 6]
        ],
        innerLeft: [
          [noseX, 0],
          [-20, -7],
          [-26, 0]
        ],
        innerRight: [
          [noseX, 0],
          [-20, 7],
          [-26, 0]
        ],
        wingMountX: -2,
        wingMountY: 16
      };
    case "stealth-diamond":
      return {
        noseX,
        leftWing: [
          [noseX, 0],
          [6, -16],
          [-12, -28],
          [-28, -16],
          [-22, -6]
        ],
        rightWing: [
          [noseX, 0],
          [6, 16],
          [-12, 28],
          [-28, 16],
          [-22, 6]
        ],
        innerLeft: [
          [noseX, 0],
          [-10, -10],
          [-24, -5],
          [-26, 0]
        ],
        innerRight: [
          [noseX, 0],
          [-10, 10],
          [-24, 5],
          [-26, 0]
        ],
        wingMountX: -6,
        wingMountY: 16
      };
    case "wide-glider":
      return {
        noseX,
        leftWing: [
          [noseX, 0],
          [12, -10],
          [-2, -36],
          [-16, -34],
          [-20, -9]
        ],
        rightWing: [
          [noseX, 0],
          [12, 10],
          [-2, 36],
          [-16, 34],
          [-20, 9]
        ],
        innerLeft: [
          [noseX, 0],
          [-18, -8],
          [-25, 0]
        ],
        innerRight: [
          [noseX, 0],
          [-18, 8],
          [-25, 0]
        ],
        wingMountX: 0,
        wingMountY: 18
      };
    case "tomcat-sweep":
      return {
        noseX,
        leftWing: [
          [noseX, 0],
          [12, -8],
          [4, -14],
          [-14, -31],
          [-22, -28],
          [-15, -13],
          [-25, -11],
          [-28, -5]
        ],
        rightWing: [
          [noseX, 0],
          [12, 8],
          [4, 14],
          [-14, 31],
          [-22, 28],
          [-15, 13],
          [-25, 11],
          [-28, 5]
        ],
        innerLeft: [
          [noseX, 0],
          [4, -8],
          [-22, -7],
          [-27, 0]
        ],
        innerRight: [
          [noseX, 0],
          [4, 8],
          [-22, 7],
          [-27, 0]
        ],
        wingMountX: -4,
        wingMountY: 15
      };
    case "classic-dart":
    default:
      return {
        noseX,
        leftWing: [
          [noseX, 0],
          [-20, -25],
          [-26, -21],
          [-22, -6]
        ],
        rightWing: [
          [noseX, 0],
          [-20, 25],
          [-26, 21],
          [-22, 6]
        ],
        innerLeft: [
          [noseX, 0],
          [-22, -6],
          [-26, 0]
        ],
        innerRight: [
          [noseX, 0],
          [-22, 6],
          [-26, 0]
        ],
        wingMountX: -8,
        wingMountY: 13
      };
  }
}
function tracePoly(ctx, pts, yScaleLeft, yScaleRight) {
  if (pts.length === 0) return;
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const sy = y < 0 ? y * yScaleLeft : y * yScaleRight;
    if (i === 0) ctx.moveTo(x, sy);
    else ctx.lineTo(x, sy);
  });
  ctx.closePath();
}
function drawPaperStockOverlay(ctx, bp, pts, yScaleL, yScaleR) {
  const stock = PAPER_STOCKS[bp.paperStock];
  if (!stock || stock.pattern === "matte") return;
  ctx.save();
  tracePoly(ctx, pts, yScaleL, yScaleR);
  ctx.clip();
  if (stock.pattern === "notebook") {
    ctx.strokeStyle = "rgba(59, 130, 246, 0.24)";
    ctx.lineWidth = 0.85;
    for (let x = -34; x <= 38; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, -40);
      ctx.lineTo(x, 40);
      ctx.stroke();
    }
    for (let y = -36; y <= 36; y += 6) {
      ctx.beginPath();
      ctx.moveTo(-34, y);
      ctx.lineTo(38, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(239, 68, 68, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-34, -14 * yScaleL);
    ctx.lineTo(38, -14 * yScaleL);
    ctx.stroke();
  } else if (stock.pattern === "blueprint") {
    ctx.strokeStyle = "rgba(125, 211, 252, 0.26)";
    ctx.lineWidth = 0.8;
    for (let x = -34; x <= 38; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, -40);
      ctx.lineTo(x, 40);
      ctx.stroke();
    }
    for (let y = -36; y <= 36; y += 7) {
      ctx.beginPath();
      ctx.moveTo(-34, y);
      ctx.lineTo(38, y);
      ctx.stroke();
    }
  } else if (stock.pattern === "carbon") {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1.2;
    for (let i = -50; i <= 60; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, -40);
      ctx.lineTo(i + 24, 40);
      ctx.stroke();
    }
  } else if (stock.pattern === "gold") {
    const grad = ctx.createLinearGradient(-28, -28, 34, 28);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.32)");
    grad.addColorStop(0.5, "rgba(254, 240, 138, 0.08)");
    grad.addColorStop(1, "rgba(146, 64, 14, 0.22)");
    ctx.fillStyle = grad;
    ctx.fillRect(-38, -40, 80, 80);
  } else if (stock.pattern === "holo") {
    const grad = ctx.createLinearGradient(-30, -32, 34, 32);
    grad.addColorStop(0, "rgba(56, 189, 248, 0.36)");
    grad.addColorStop(0.35, "rgba(232, 121, 249, 0.26)");
    grad.addColorStop(0.68, "rgba(255, 255, 255, 0.24)");
    grad.addColorStop(1, "rgba(56, 189, 248, 0.28)");
    ctx.fillStyle = grad;
    ctx.fillRect(-38, -40, 80, 80);
    ctx.strokeStyle = "rgba(224, 242, 254, 0.16)";
    ctx.lineWidth = 1;
    for (let i = -44; i <= 54; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, -40);
      ctx.lineTo(i - 18, 40);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = Math.PI / 2 * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}
function renderPaperPlane(ctx, bp, options = {}) {
  const {
    scale = 1,
    bank = 0,
    boosting = false,
    boostIntensity = boosting ? 1 : 0,
    showFoldLines = true,
    showShadow = false,
    hitFlash = 0,
    isPreview = false,
    time = 0,
    barrelRollProgress = 0
  } = options;
  const geom = getWingPoints(bp);
  const stock = PAPER_STOCKS[bp.paperStock];
  const rollSpin = barrelRollProgress > 0 ? Math.cos(barrelRollProgress * Math.PI * 2) : 1;
  const clampedBank = Math.max(-1, Math.min(1, bank));
  const yScaleLeft = Math.max(0.32, (1 - clampedBank * 0.34) * Math.abs(rollSpin));
  const yScaleRight = Math.max(0.32, (1 + clampedBank * 0.34) * Math.abs(rollSpin));
  const leftLight = Math.round(18 - clampedBank * 34);
  const rightLight = Math.round(-16 - clampedBank * 34);
  const leftColor = hitFlash > 0.2 ? "#ffffff" : shadeHex(bp.primaryColor, leftLight);
  const rightColor = hitFlash > 0.2 ? "#ffffff" : shadeHex(bp.primaryColor, rightLight);
  const keelLeftColor = hitFlash > 0.2 ? "#ffffff" : shadeHex(bp.primaryColor, leftLight - 24);
  const keelRightColor = hitFlash > 0.2 ? "#ffffff" : shadeHex(bp.primaryColor, rightLight - 28);
  ctx.save();
  ctx.scale(scale, scale);
  if (showShadow) {
    ctx.save();
    ctx.translate(isPreview ? 8 : 10, isPreview ? 14 : 14);
    ctx.fillStyle = isPreview ? "rgba(2, 6, 23, 0.34)" : "rgba(15, 23, 42, 0.24)";
    tracePoly(ctx, geom.leftWing, yScaleLeft, yScaleRight);
    ctx.fill();
    tracePoly(ctx, geom.rightWing, yScaleLeft, yScaleRight);
    ctx.fill();
    ctx.restore();
  }
  if (boosting || boostIntensity > 0.08 || isPreview) {
    const flamePower = isPreview ? 0.55 + Math.sin(time * 9) * 0.14 : Math.max(0.25, boostIntensity);
    const flicker = 1 + Math.sin(time * 42) * 0.18;
    const drawNozzleFlame = (x, y, len, width, outer, core) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y - width);
      ctx.lineTo(x - len * flicker, y);
      ctx.lineTo(x, y + width);
      ctx.closePath();
      ctx.fillStyle = outer;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y - width * 0.45);
      ctx.lineTo(x - len * 0.58 * flicker, y);
      ctx.lineTo(x, y + width * 0.45);
      ctx.closePath();
      ctx.fillStyle = core;
      ctx.fill();
      ctx.restore();
    };
    if (bp.propulsion === "dual-pulse") {
      drawNozzleFlame(-24, -7 * yScaleLeft, 24 * flamePower, 3.6, "rgba(56, 189, 248, 0.85)", "#e0f2fe");
      drawNozzleFlame(-24, 7 * yScaleRight, 24 * flamePower, 3.6, "rgba(56, 189, 248, 0.85)", "#e0f2fe");
    } else if (bp.propulsion === "micro-jet") {
      drawNozzleFlame(-25, 0, 34 * flamePower, 5.4, "rgba(249, 115, 22, 0.9)", "#fef08a");
      drawNozzleFlame(-25, 0, 22 * flamePower, 3.2, "rgba(56, 189, 248, 0.95)", "#ffffff");
    } else if (bp.propulsion === "glide-capacitor") {
      drawNozzleFlame(-24, 0, 22 * flamePower, 4.4, "rgba(52, 211, 153, 0.8)", "#ecfdf5");
    } else {
      drawNozzleFlame(-24, 0, 20 * flamePower, 4.2, "rgba(251, 191, 36, 0.85)", "#fef9c3");
    }
  }
  if (bp.tail === "canard-delta") {
    const drawCanard = (side) => {
      const ys = side < 0 ? yScaleLeft : yScaleRight;
      ctx.beginPath();
      ctx.moveTo(22, side * 3 * ys);
      ctx.lineTo(13, side * 14 * ys);
      ctx.lineTo(7, side * 11 * ys);
      ctx.lineTo(12, side * 3 * ys);
      ctx.closePath();
      ctx.fillStyle = bp.accentColor;
      ctx.fill();
      ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    drawCanard(-1);
    drawCanard(1);
  }
  tracePoly(ctx, geom.leftWing, yScaleLeft, yScaleRight);
  ctx.fillStyle = leftColor;
  ctx.fill();
  drawPaperStockOverlay(ctx, bp, geom.leftWing, yScaleLeft, yScaleRight);
  tracePoly(ctx, geom.rightWing, yScaleLeft, yScaleRight);
  ctx.fillStyle = rightColor;
  ctx.fill();
  drawPaperStockOverlay(ctx, bp, geom.rightWing, yScaleLeft, yScaleRight);
  if (bp.decal !== "none" && hitFlash < 0.3) {
    ctx.save();
    if (bp.decal === "wing-stripes") {
      const drawStripe = (poly, side) => {
        ctx.save();
        tracePoly(ctx, poly, yScaleLeft, yScaleRight);
        ctx.clip();
        const ys = side < 0 ? yScaleLeft : yScaleRight;
        ctx.fillStyle = bp.accentColor;
        ctx.fillRect(-28, side * 13 * ys - (side < 0 ? 3 : 0), 46, 3.2);
        ctx.fillRect(-28, side * 18.5 * ys - (side < 0 ? 2 : 0), 46, 2);
        ctx.restore();
      };
      drawStripe(geom.leftWing, -1);
      drawStripe(geom.rightWing, 1);
    } else if (bp.decal === "ace-star") {
      ctx.fillStyle = bp.accentColor;
      drawStar(ctx, -10, -14 * yScaleLeft, 5, 5.2, 2.3);
      ctx.fill();
      drawStar(ctx, -10, 14 * yScaleRight, 5, 5.2, 2.3);
      ctx.fill();
    } else if (bp.decal === "chevron-bolt") {
      ctx.strokeStyle = bp.accentColor;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "miter";
      ctx.beginPath();
      ctx.moveTo(-2, -16 * yScaleLeft);
      ctx.lineTo(12, 0);
      ctx.lineTo(-2, 16 * yScaleRight);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-11, -18 * yScaleLeft);
      ctx.lineTo(3, 0);
      ctx.lineTo(-11, 18 * yScaleRight);
      ctx.stroke();
    } else if (bp.decal === "shark-mouth") {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 0.8;
      for (const side of [-1, 1]) {
        const ys = side < 0 ? yScaleLeft : yScaleRight;
        ctx.beginPath();
        ctx.moveTo(geom.noseX - 4, side * 1.5 * ys);
        ctx.lineTo(geom.noseX - 7, side * 4.6 * ys);
        ctx.lineTo(geom.noseX - 10, side * 2.5 * ys);
        ctx.lineTo(geom.noseX - 13, side * 6.2 * ys);
        ctx.lineTo(geom.noseX - 16, side * 3.2 * ys);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = bp.accentColor;
        ctx.beginPath();
        ctx.arc(geom.noseX - 12, side * 7.5 * ys, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
      }
    } else if (bp.decal === "roundel-emblem") {
      for (const side of [-1, 1]) {
        const ys = side < 0 ? yScaleLeft : yScaleRight;
        const rx = -10;
        const ry = side * 14.5 * ys;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.scale(1, ys);
        ctx.fillStyle = bp.accentColor;
        ctx.beginPath();
        ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = bp.accentColor;
        ctx.beginPath();
        ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.strokeStyle = "rgba(15, 23, 42, 0.52)";
  ctx.lineWidth = isPreview ? 1.3 : 1.15;
  tracePoly(ctx, geom.leftWing, yScaleLeft, yScaleRight);
  ctx.stroke();
  tracePoly(ctx, geom.rightWing, yScaleLeft, yScaleRight);
  ctx.stroke();
  tracePoly(ctx, geom.innerLeft, yScaleLeft, yScaleRight);
  ctx.fillStyle = keelLeftColor;
  ctx.fill();
  tracePoly(ctx, geom.innerRight, yScaleLeft, yScaleRight);
  ctx.fillStyle = keelRightColor;
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = hitFlash > 0.2 ? "#ffffff" : "rgba(255, 255, 255, 0.55)";
  ctx.lineWidth = isPreview ? 1.5 : 1.1;
  ctx.beginPath();
  ctx.moveTo(geom.noseX - 1, 0);
  ctx.lineTo(-25, 0);
  ctx.stroke();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.34)";
  ctx.lineWidth = isPreview ? 1.2 : 0.9;
  ctx.beginPath();
  ctx.moveTo(geom.noseX - 2, 0);
  ctx.lineTo(-22, -6 * yScaleLeft);
  ctx.moveTo(geom.noseX - 2, 0);
  ctx.lineTo(-22, 6 * yScaleRight);
  ctx.stroke();
  ctx.restore();
  if (showFoldLines) {
    ctx.save();
    ctx.strokeStyle = stock?.creaseColor ?? "rgba(255,255,255,0.45)";
    ctx.lineWidth = isPreview ? 1.15 : 0.85;
    ctx.setLineDash(isPreview ? [3, 2.5] : [2.5, 2]);
    ctx.beginPath();
    ctx.moveTo(geom.noseX, 0);
    ctx.lineTo(-26, 0);
    ctx.moveTo(geom.noseX * 0.72, -3 * yScaleLeft);
    ctx.lineTo(-18, -16 * yScaleLeft);
    ctx.moveTo(geom.noseX * 0.72, 3 * yScaleRight);
    ctx.lineTo(-18, 16 * yScaleRight);
    ctx.stroke();
    ctx.restore();
  }
  if (boosting && !isPreview) {
    const tipLeft = geom.leftWing[2] ?? geom.leftWing[1];
    const tipRight = geom.rightWing[2] ?? geom.rightWing[1];
    if (tipLeft && tipRight) {
      ctx.save();
      ctx.strokeStyle = "rgba(224, 242, 254, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tipLeft[0], tipLeft[1] * yScaleLeft);
      ctx.lineTo(tipLeft[0] - 18, tipLeft[1] * yScaleLeft);
      ctx.moveTo(tipRight[0], tipRight[1] * yScaleRight);
      ctx.lineTo(tipRight[0] - 18, tipRight[1] * yScaleRight);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (bp.tail === "twin-vtail") {
    for (const side of [-1, 1]) {
      const ys = side < 0 ? yScaleLeft : yScaleRight;
      ctx.beginPath();
      ctx.moveTo(-16, side * 4 * ys);
      ctx.lineTo(-28, side * 12 * ys);
      ctx.lineTo(-31, side * 8 * ys);
      ctx.lineTo(-23, side * 2 * ys);
      ctx.closePath();
      ctx.fillStyle = bp.accentColor;
      ctx.fill();
      ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  } else if (bp.tail === "high-t") {
    ctx.beginPath();
    ctx.moveTo(-22, -13 * yScaleLeft);
    ctx.lineTo(-29, -12 * yScaleLeft);
    ctx.lineTo(-29, 12 * yScaleRight);
    ctx.lineTo(-22, 13 * yScaleRight);
    ctx.closePath();
    ctx.fillStyle = bp.accentColor;
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (bp.tail === "clip-agile") {
    ctx.fillStyle = bp.accentColor;
    ctx.fillRect(-25, -20 * yScaleLeft, 4, 5 * yScaleLeft);
    ctx.fillRect(-25, 15 * yScaleRight, 4, 5 * yScaleRight);
  }
  if (bp.nose === "paperclip-heavy") {
    ctx.save();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(geom.noseX - 2, -2.2);
    ctx.lineTo(geom.noseX - 16, -2.2);
    ctx.arc(geom.noseX - 16, 0, 2.2, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(geom.noseX - 5, 2.2);
    ctx.stroke();
    ctx.restore();
  } else if (bp.nose === "reinforced-bumper") {
    ctx.beginPath();
    ctx.moveTo(geom.noseX + 2, -4);
    ctx.lineTo(geom.noseX + 4, 0);
    ctx.lineTo(geom.noseX + 2, 4);
    ctx.lineTo(geom.noseX - 6, 5.5);
    ctx.lineTo(geom.noseX - 6, -5.5);
    ctx.closePath();
    ctx.fillStyle = bp.accentColor;
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (bp.nose === "twin-intake") {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(8, -7.5 * yScaleLeft, 8, 2.6);
    ctx.fillRect(8, 4.9 * yScaleRight, 8, 2.6);
    ctx.fillStyle = bp.accentColor;
    ctx.fillRect(6, -7.5 * yScaleLeft, 2.5, 2.6);
    ctx.fillRect(6, 4.9 * yScaleRight, 2.5, 2.6);
  } else if (bp.nose === "needle-supersonic") {
    ctx.strokeStyle = bp.accentColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(geom.noseX, 0);
    ctx.lineTo(geom.noseX + 5.5, 0);
    ctx.stroke();
  }
  const wx = geom.wingMountX;
  const wyL = -geom.wingMountY * yScaleLeft;
  const wyR = geom.wingMountY * yScaleRight;
  if (bp.weapon === "staple-twin") {
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(wx - 4, wyL - 1.5, 11, 3);
    ctx.fillRect(wx - 4, wyR - 1.5, 11, 3);
  } else if (bp.weapon === "rubber-homing") {
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.ellipse(wx + 1, wyL, 6, 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(wx + 1, wyR, 6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (bp.weapon === "confetti-flak") {
    ctx.fillStyle = "#ec4899";
    ctx.fillRect(wx - 3, wyL - 2.4, 8, 4.8);
    ctx.fillRect(wx - 3, wyR - 2.4, 8, 4.8);
  } else if (bp.weapon === "laser-beam") {
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(geom.noseX - 18, -1.6, 12, 3.2);
    ctx.fillStyle = "#fecaca";
    ctx.beginPath();
    ctx.arc(geom.noseX - 6, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#334155";
  if (bp.propulsion === "dual-pulse") {
    ctx.fillRect(-26, -8.5 * yScaleLeft, 5, 3.4);
    ctx.fillRect(-26, 5.1 * yScaleRight, 5, 3.4);
  } else {
    ctx.fillRect(-27, -2.6, 5, 5.2);
  }
  ctx.restore();
}

// src/engine/physics.ts
function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
function steerAngleTowards(current, target, maxStep) {
  const diff = wrapAngle(target - current);
  if (Math.abs(diff) <= maxStep) return wrapAngle(target);
  return wrapAngle(current + Math.sign(diff) * maxStep);
}
function distanceSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
function circlesOverlap(ax, ay, ar, bx, by, br) {
  const r = ar + br;
  return distanceSq(ax, ay, bx, by) <= r * r;
}
function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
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
function computeThermalEffect(x, y, thermals) {
  let fx = 0;
  let fy = 0;
  let energyBonusPerSec = 0;
  let inside = false;
  for (const t of thermals) {
    const dx = x - t.x;
    const dy = y - t.y;
    const dist = Math.hypot(dx, dy);
    if (dist < t.radius && dist > 1e-3) {
      inside = true;
      const falloff = 1 - dist / t.radius;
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
function computeLeadAimAngle(shooterX, shooterY, targetX, targetY, targetVx, targetVy, projectileSpeed) {
  const dx = targetX - shooterX;
  const dy = targetY - shooterY;
  const dist = Math.hypot(dx, dy);
  const flightTime = Math.min(1.1, dist / Math.max(100, projectileSpeed));
  const leadX = targetX + targetVx * flightTime * 0.65;
  const leadY = targetY + targetVy * flightTime * 0.65;
  return Math.atan2(leadY - shooterY, leadX - shooterX);
}
function buildWavePlan(wave) {
  const safeWave = Math.max(1, Math.floor(wave));
  const isBossWave = safeWave % 4 === 0;
  const hpScale = 1 + (safeWave - 1) * 0.14;
  const speedScale = Math.min(1.45, 1 + (safeWave - 1) * 0.045);
  if (isBossWave) {
    const bossIndex = safeWave / 4;
    const bossTitles = ["ORIGAMI VALKYRIE", "CRIMSON TYPHOON", "OBSIDIAN SERAPH", "GOLDEN EMPEROR"];
    const title = bossTitles[(bossIndex - 1) % bossTitles.length];
    return {
      wave: safeWave,
      isBossWave: true,
      banner: `WARNING: ACE BOSS \u2014 ${title}`,
      enemies: [
        { kind: "ace-boss", count: 1 },
        { kind: "scout-dart", count: Math.min(4, 1 + bossIndex) },
        { kind: "target-drone", count: 2 }
      ],
      hpScale,
      speedScale
    };
  }
  const scouts = 3 + Math.min(5, Math.floor(safeWave * 0.9));
  const interceptors = safeWave >= 2 ? Math.min(5, Math.max(1, Math.floor((safeWave + 1) * 0.65))) : 0;
  const bombers = safeWave >= 3 ? Math.min(3, Math.max(1, Math.floor((safeWave - 1) * 0.5))) : 0;
  const drones = safeWave % 2 === 1 ? 2 : 1;
  const enemies = [{ kind: "scout-dart", count: scouts }];
  if (interceptors > 0) enemies.push({ kind: "interceptor", count: interceptors });
  if (bombers > 0) enemies.push({ kind: "paper-bomber", count: bombers });
  enemies.push({ kind: "target-drone", count: drones });
  return {
    wave: safeWave,
    isBossWave: false,
    banner: `WAVE ${safeWave} \u2014 SCRAMBLE!`,
    enemies,
    hpScale,
    speedScale
  };
}
function pickSafeSpawnPosition(width, height, player, minDistance = 320, rng = Math.random, preferTopAndSides = false) {
  const margin = 44;
  for (let attempt = 0; attempt < 24; attempt++) {
    let x = margin;
    let y = margin;
    if (preferTopAndSides) {
      const edgeRoll = rng();
      if (edgeRoll < 0.56) {
        x = width * (0.08 + rng() * 0.84);
        y = -margin;
      } else if (edgeRoll < 0.78) {
        x = width + margin;
        y = height * (0.06 + rng() * 0.44);
      } else {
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
  return {
    x: player.x > width / 2 ? -margin : width + margin,
    y: preferTopAndSides ? -margin : player.y > height / 2 ? -margin : height + margin
  };
}

// src/engine/arena.ts
var ENEMY_BLUEPRINTS = {
  "scout-dart": {
    version: 1,
    id: "enemy-scout",
    name: "Scout Dart",
    wing: "classic-dart",
    tail: "clip-agile",
    nose: "needle-supersonic",
    propulsion: "rubber-slingshot",
    weapon: "staple-twin",
    paperStock: "notebook-grid",
    decal: "wing-stripes",
    primaryColor: "#fde68a",
    accentColor: "#d97706"
  },
  interceptor: {
    version: 1,
    id: "enemy-interceptor",
    name: "Agile Interceptor",
    wing: "forward-raptor",
    tail: "canard-delta",
    nose: "twin-intake",
    propulsion: "dual-pulse",
    weapon: "staple-twin",
    paperStock: "crimson-ace",
    decal: "chevron-bolt",
    primaryColor: "#f43f5e",
    accentColor: "#1e1b4b"
  },
  "paper-bomber": {
    version: 1,
    id: "enemy-bomber",
    name: "Heavy Paper Bomber",
    wing: "wide-glider",
    tail: "high-t",
    nose: "reinforced-bumper",
    propulsion: "glide-capacitor",
    weapon: "confetti-flak",
    paperStock: "stealth-carbon",
    decal: "ace-star",
    primaryColor: "#475569",
    accentColor: "#f97316"
  },
  "ace-boss": {
    version: 1,
    id: "enemy-boss",
    name: "Ace Boss Jet",
    wing: "stealth-diamond",
    tail: "twin-vtail",
    nose: "paperclip-heavy",
    propulsion: "micro-jet",
    weapon: "laser-beam",
    paperStock: "origami-gold",
    decal: "shark-mouth",
    primaryColor: "#991b1b",
    accentColor: "#facc15"
  }
};
var DogfightArena = class {
  constructor(canvas, sound, callbacks) {
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.pickups = [];
    this.thermals = [];
    this.clouds = [];
    this.floatingTexts = [];
    this.bossLasers = [];
    this.nextId = 1;
    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.waveBanner = "";
    this.waveBannerTimer = 0;
    this.waveClearDelay = 0;
    this.windAngle = 0.4;
    this.windTargetAngle = 0.4;
    this.windStrength = 28;
    this.windTimer = 8;
    this.inThermal = false;
    this.skyOffsetX = 0;
    this.skyOffsetY = 0;
    this.screenShake = 0;
    this.elapsed = 0;
    this.rafId = null;
    this.lastFrameTime = 0;
    this.running = false;
    this.paused = false;
    this.gameOver = false;
    this.mouseAim = false;
    this.showFoldLines = true;
    this.keys = /* @__PURE__ */ new Set();
    this.mousePos = { x: 640, y: 360 };
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.hudEmitAccum = 0;
    this.handleWindowBlur = () => {
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
    };
    this.handleResize = () => {
      this.resize();
    };
    this.handleKeyDown = (e) => {
      if (!this.running) return;
      const code = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);
      if (code === "KeyE" && !this.paused && !this.gameOver) {
        this.tryBarrelRoll();
      }
    };
    this.handleKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this.handleMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mousePos.x = e.clientX - rect.left;
      this.mousePos.y = e.clientY - rect.top;
    };
    this.handleMouseDown = (e) => {
      if (!this.running || this.paused || this.gameOver) return;
      if (e.button === 0) this.mouseLeftDown = true;
      if (e.button === 2) this.mouseRightDown = true;
    };
    this.handleMouseUp = (e) => {
      if (e.button === 0) this.mouseLeftDown = false;
      if (e.button === 2) this.mouseRightDown = false;
    };
    this.loop = (now) => {
      if (!this.running) return;
      const rawDt = (now - this.lastFrameTime) / 1e3;
      this.lastFrameTime = now;
      const dt = Math.min(0.05, Math.max(1e-3, rawDt));
      if (!this.paused && !this.gameOver) {
        this.update(dt);
      }
      this.render();
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.06) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      this.rafId = requestAnimationFrame(this.loop);
    };
    this.canvas = canvas;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Could not acquire 2D canvas context");
    }
    this.ctx = context;
    this.sound = sound;
    this.callbacks = callbacks;
    this.bindInputs();
    this.resize();
  }
  setOptions(opts) {
    if (opts.mouseAim !== void 0) this.mouseAim = opts.mouseAim;
    if (opts.showFoldLines !== void 0) this.showFoldLines = opts.showFoldLines;
  }
  start(blueprint) {
    this.blueprint = { ...blueprint };
    this.stats = computeAerodynamics(this.blueprint);
    this.resize();
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.bossLasers = [];
    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.screenShake = 0;
    this.elapsed = 0;
    this.paused = false;
    this.gameOver = false;
    this.waveClearDelay = 0;
    this.player = {
      x: this.width * 0.5,
      y: this.height * 0.72,
      vx: 0,
      vy: -this.stats.cruiseSpeed,
      angle: -Math.PI / 2,
      angularVelocity: 0,
      bankAngle: 0,
      hp: this.stats.maxHp,
      maxHp: this.stats.maxHp,
      energy: 100,
      maxEnergy: 100,
      boostCooldownTimer: 0,
      boosting: false,
      fireTimer: 0,
      evadeTimer: 0,
      evadeCooldown: 0,
      invulnTimer: 2.5,
      spawnShieldTimer: 2.5,
      spreadShotTimer: 0,
      overchargeTimer: 0,
      laserActiveTimer: 0,
      laserAngle: -Math.PI / 2,
      trail: []
    };
    this.skyOffsetX = 0;
    this.skyOffsetY = 0;
    this.initEnvironment();
    this.spawnWave(1);
    this.running = true;
    this.lastFrameTime = performance.now();
    this.emitHud();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(this.loop);
  }
  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
  }
  setPaused(paused) {
    if (this.gameOver || !this.running) return;
    this.paused = paused;
    this.lastFrameTime = performance.now();
    this.emitHud();
  }
  togglePause() {
    this.setPaused(!this.paused);
    return this.paused;
  }
  isRunning() {
    return this.running;
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
  }
  bindInputs() {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("mousemove", this.handleMouseMove);
    this.canvas.addEventListener("mousedown", this.handleMouseDown);
    window.addEventListener("mouseup", this.handleMouseUp);
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  destroy() {
    this.stop();
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleWindowBlur);
    window.removeEventListener("resize", this.handleResize);
    this.canvas.removeEventListener("mousemove", this.handleMouseMove);
    this.canvas.removeEventListener("mousedown", this.handleMouseDown);
    window.removeEventListener("mouseup", this.handleMouseUp);
  }
  createOrigamiCloudFacets(radius, variant) {
    const r = radius;
    if (variant % 3 === 0) {
      return [
        {
          points: [
            [-r * 1.15, r * 0.12],
            [-r * 0.45, -r * 0.46],
            [r * 0.05, -r * 0.14],
            [-r * 0.36, r * 0.28]
          ],
          shade: "light"
        },
        {
          points: [
            [-r * 0.45, -r * 0.46],
            [r * 0.36, -r * 0.56],
            [r * 0.58, -r * 0.04],
            [r * 0.05, -r * 0.14]
          ],
          shade: "light"
        },
        {
          points: [
            [r * 0.36, -r * 0.56],
            [r * 1.18, r * 0.06],
            [r * 0.58, -r * 0.04]
          ],
          shade: "mid"
        },
        {
          points: [
            [-r * 0.36, r * 0.28],
            [r * 0.05, -r * 0.14],
            [r * 0.58, -r * 0.04],
            [r * 0.42, r * 0.36]
          ],
          shade: "mid"
        },
        {
          points: [
            [-r * 1.15, r * 0.12],
            [-r * 0.36, r * 0.28],
            [r * 0.42, r * 0.36],
            [r * 1.18, r * 0.06],
            [r * 0.68, r * 0.42],
            [-r * 0.72, r * 0.4]
          ],
          shade: "shadow"
        }
      ];
    }
    if (variant % 3 === 1) {
      return [
        {
          points: [
            [-r * 1.05, r * 0.2],
            [-r * 0.52, -r * 0.36],
            [-r * 0.08, r * 0.05]
          ],
          shade: "light"
        },
        {
          points: [
            [-r * 0.52, -r * 0.36],
            [r * 0.18, -r * 0.5],
            [r * 0.32, r * 0.08],
            [-r * 0.08, r * 0.05]
          ],
          shade: "light"
        },
        {
          points: [
            [r * 0.18, -r * 0.5],
            [r * 1.05, r * 0.14],
            [r * 0.32, r * 0.08]
          ],
          shade: "mid"
        },
        {
          points: [
            [-r * 1.05, r * 0.2],
            [-r * 0.08, r * 0.05],
            [r * 0.32, r * 0.08],
            [r * 1.05, r * 0.14],
            [r * 0.52, r * 0.38],
            [-r * 0.58, r * 0.36]
          ],
          shade: "shadow"
        }
      ];
    }
    return [
      {
        points: [
          [-r * 1.1, 0],
          [-r * 0.15, -r * 0.38],
          [r * 0.12, -r * 0.02]
        ],
        shade: "light"
      },
      {
        points: [
          [-r * 0.15, -r * 0.38],
          [r * 1.1, -r * 0.04],
          [r * 0.12, -r * 0.02]
        ],
        shade: "mid"
      },
      {
        points: [
          [-r * 1.1, 0],
          [r * 0.12, -r * 0.02],
          [-r * 0.08, r * 0.3]
        ],
        shade: "mid"
      },
      {
        points: [
          [r * 0.12, -r * 0.02],
          [r * 1.1, -r * 0.04],
          [-r * 0.08, r * 0.3]
        ],
        shade: "shadow"
      }
    ];
  }
  initEnvironment() {
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      const depth = 0.18 + i % 4 * 0.1 + Math.random() * 0.08;
      const radius = 48 + depth * 95 + Math.random() * 24;
      this.clouds.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        radius,
        depth,
        alpha: 0.12 + depth * 0.24,
        rotation: (Math.random() - 0.5) * 0.18,
        facets: this.createOrigamiCloudFacets(radius, i)
      });
    }
    this.clouds.sort((a, b) => a.depth - b.depth);
    this.thermals = [
      {
        id: this.nextId++,
        x: this.width * 0.22,
        y: this.height * 0.34,
        radius: 104,
        strength: 160,
        swirlDir: 1,
        phase: 0
      },
      {
        id: this.nextId++,
        x: this.width * 0.78,
        y: this.height * 0.62,
        radius: 112,
        strength: 175,
        swirlDir: -1,
        phase: Math.PI
      }
    ];
  }
  spawnWave(waveNum) {
    this.wave = waveNum;
    const plan = buildWavePlan(waveNum);
    this.waveBanner = plan.banner;
    this.waveBannerTimer = 2.4;
    if (plan.isBossWave) {
      this.sound.playBossWarning();
    }
    for (const group of plan.enemies) {
      for (let i = 0; i < group.count; i++) {
        this.spawnEnemy(group.kind, plan.hpScale, plan.speedScale, plan.banner);
      }
    }
  }
  spawnEnemy(kind, hpScale, speedScale, waveTitle) {
    const isOpeningWave = this.wave === 1;
    const pos = pickSafeSpawnPosition(this.width, this.height, this.player, 320, Math.random, isOpeningWave);
    const angle = Math.atan2(this.player.y - pos.y, this.player.x - pos.x);
    if (kind === "target-drone") {
      let dx = this.width * 0.2 + Math.random() * (this.width * 0.6);
      let dy = this.height * 0.18 + Math.random() * (this.height * (isOpeningWave ? 0.26 : 0.56));
      for (let attempt = 0; attempt < 16; attempt++) {
        const cx = 110 + Math.random() * Math.max(80, this.width - 220);
        const cy = 110 + Math.random() * Math.max(80, this.height * (isOpeningWave ? 0.36 : 0.68));
        if (Math.hypot(cx - this.player.x, cy - this.player.y) >= 320) {
          dx = cx;
          dy = cy;
          break;
        }
      }
      this.enemies.push({
        id: this.nextId++,
        kind,
        name: "Origami Supply Crate",
        x: dx,
        y: dy,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        angle: Math.random() * Math.PI * 2,
        bankAngle: 0,
        hp: Math.round(32 * hpScale),
        maxHp: Math.round(32 * hpScale),
        radius: 18,
        speed: 45,
        turnRate: 1,
        fireTimer: 999,
        aiPhaseTimer: 0,
        telegraphTimer: 0,
        telegraphType: "none",
        telegraphAngle: 0,
        scoreValue: 180,
        blueprint: ENEMY_BLUEPRINTS["scout-dart"],
        hitFlash: 0,
        bossPhase: 1
      });
      return;
    }
    const base = kind === "scout-dart" ? { hp: 38, speed: 225, turn: 2.8, radius: 16, score: 150, fire: 1.5 } : kind === "interceptor" ? { hp: 58, speed: 268, turn: 3.7, radius: 17, score: 260, fire: 1.05 } : kind === "paper-bomber" ? { hp: 135, speed: 150, turn: 1.65, radius: 24, score: 420, fire: 1.8 } : { hp: 460, speed: 205, turn: 2.4, radius: 34, score: 1600, fire: 1.1 };
    const maxHp = Math.round(base.hp * hpScale);
    const bossName = kind === "ace-boss" ? waveTitle.replace(/^WARNING:\s*ACE BOSS\s*—\s*/i, "") : ENEMY_BLUEPRINTS[kind].name;
    this.enemies.push({
      id: this.nextId++,
      kind,
      name: bossName,
      x: pos.x,
      y: pos.y,
      vx: Math.cos(angle) * base.speed * 0.6,
      vy: Math.sin(angle) * base.speed * 0.6,
      angle,
      bankAngle: 0,
      hp: maxHp,
      maxHp,
      radius: base.radius,
      speed: base.speed * speedScale,
      turnRate: base.turn,
      fireTimer: (isOpeningWave ? 1.5 : 0.6) + base.fire * (0.4 + Math.random() * 0.7),
      aiPhaseTimer: 2.5,
      telegraphTimer: 0,
      telegraphType: "none",
      telegraphAngle: angle,
      scoreValue: base.score,
      blueprint: ENEMY_BLUEPRINTS[kind],
      hitFlash: 0,
      bossPhase: 1
    });
  }
  tryBarrelRoll() {
    const p = this.player;
    if (p.evadeCooldown > 0 || p.energy < 22) return;
    p.evadeTimer = 0.42;
    p.invulnTimer = Math.max(p.invulnTimer, 0.48);
    p.evadeCooldown = 2.4;
    p.energy = Math.max(0, p.energy - 22);
    p.vx += Math.cos(p.angle) * 190;
    p.vy += Math.sin(p.angle) * 190;
    this.sound.playEvadeWhoosh();
    this.spawnRing(p.x, p.y, "#38bdf8", 36);
    this.addFloatingText(p.x, p.y - 22, "BARREL ROLL!", "#38bdf8", 0.95);
  }
  update(dt) {
    this.elapsed += dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    this.windTimer -= dt;
    if (this.windTimer <= 0) {
      this.windTimer = 9 + Math.random() * 6;
      this.windTargetAngle = wrapAngle(this.windAngle + (Math.random() - 0.5) * 1.9);
      this.windStrength = 18 + Math.random() * 34;
    }
    this.windAngle = steerAngleTowards(this.windAngle, this.windTargetAngle, dt * 0.45);
    for (const t of this.thermals) {
      t.phase += dt * 2.2 * t.swirlDir;
      t.x += Math.cos(this.windAngle) * 10 * dt;
      t.y += Math.sin(this.windAngle) * 10 * dt;
      if (t.x < -t.radius) t.x = this.width + t.radius;
      if (t.x > this.width + t.radius) t.x = -t.radius;
      if (t.y < -t.radius) t.y = this.height + t.radius;
      if (t.y > this.height + t.radius) t.y = -t.radius;
    }
    const wx = Math.cos(this.windAngle) * this.windStrength;
    const wy = Math.sin(this.windAngle) * this.windStrength;
    this.skyOffsetX += (wx * 0.22 - this.player.vx * 0.045) * dt;
    this.skyOffsetY += (wy * 0.22 - this.player.vy * 0.045) * dt;
    for (const c of this.clouds) {
      c.x += (wx * 0.85 - this.player.vx * 0.08) * c.depth * dt;
      c.y += (wy * 0.85 - this.player.vy * 0.08) * c.depth * dt;
      const pad = c.radius * 1.45;
      if (c.x < -pad) c.x = this.width + pad;
      if (c.x > this.width + pad) c.x = -pad;
      if (c.y < -pad) c.y = this.height + pad;
      if (c.y > this.height + pad) c.y = -pad;
    }
    this.updatePlayer(dt, wx, wy);
    this.updateEnemies(dt, wx, wy);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    for (let i = this.bossLasers.length - 1; i >= 0; i--) {
      this.bossLasers[i].life -= dt;
      if (this.bossLasers[i].life <= 0) this.bossLasers.splice(i, 1);
    }
    const hostileRemaining = this.enemies.filter((e) => e.kind !== "target-drone").length;
    if (hostileRemaining === 0) {
      if (this.waveClearDelay <= 0) {
        this.waveClearDelay = 2;
        this.sound.playWaveClear();
        this.addFloatingText(this.width * 0.5, this.height * 0.36, `WAVE ${this.wave} CLEARED!`, "#4ade80", 1.3);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.14));
      } else {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.spawnWave(this.wave + 1);
        }
      }
    }
  }
  updatePlayer(dt, windX, windY) {
    const p = this.player;
    const s = this.stats;
    p.fireTimer = Math.max(0, p.fireTimer - dt);
    p.evadeTimer = Math.max(0, p.evadeTimer - dt);
    p.evadeCooldown = Math.max(0, p.evadeCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.spawnShieldTimer = Math.max(0, p.spawnShieldTimer - dt);
    p.spreadShotTimer = Math.max(0, p.spreadShotTimer - dt);
    p.overchargeTimer = Math.max(0, p.overchargeTimer - dt);
    p.laserActiveTimer = Math.max(0, p.laserActiveTimer - dt);
    const turnLeft = this.keys.has("KeyA") || this.keys.has("ArrowLeft");
    const turnRight = this.keys.has("KeyD") || this.keys.has("ArrowRight");
    const thrustUp = this.keys.has("KeyW") || this.keys.has("ArrowUp");
    const brakeDown = this.keys.has("KeyS") || this.keys.has("ArrowDown");
    const wantsBoost = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.mouseAim && this.mouseRightDown;
    const wantsFire = this.keys.has("Space") || this.mouseAim && this.mouseLeftDown;
    let turnInput = 0;
    if (this.mouseAim) {
      const dx = this.mousePos.x - p.x;
      const dy = this.mousePos.y - p.y;
      if (dx * dx + dy * dy > 196) {
        const desired = Math.atan2(dy, dx);
        const diff = wrapAngle(desired - p.angle);
        turnInput = Math.max(-1, Math.min(1, diff * 2.4));
      }
    }
    if (turnLeft) turnInput = -1;
    if (turnRight) turnInput = 1;
    const effectiveTurnRate = s.turnRate * (p.boosting ? 0.86 : 1);
    p.angularVelocity = turnInput * effectiveTurnRate;
    p.angle = wrapAngle(p.angle + p.angularVelocity * dt);
    const targetBank = Math.max(-1, Math.min(1, turnInput * 0.95));
    p.bankAngle += (targetBank - p.bankAngle) * Math.min(1, dt * 11);
    const thermal = computeThermalEffect(p.x, p.y, this.thermals);
    this.inThermal = thermal.inside;
    const infiniteBoost = p.overchargeTimer > 0;
    if (wantsBoost && (p.energy > 4 || infiniteBoost)) {
      p.boosting = true;
      if (!infiniteBoost) {
        p.energy = Math.max(0, p.energy - s.boostDrain * dt);
        p.boostCooldownTimer = s.boostCooldown;
      }
      this.sound.playBoostPulse();
    } else {
      p.boosting = false;
      if (p.boostCooldownTimer > 0) {
        p.boostCooldownTimer = Math.max(0, p.boostCooldownTimer - dt);
      } else {
        const regenBonus = thermal.energyBonusPerSec * (this.blueprint.propulsion === "glide-capacitor" ? 1.55 : 1);
        p.energy = Math.min(p.maxEnergy, p.energy + (s.energyRegen + regenBonus) * dt);
      }
    }
    let targetSpeed = s.cruiseSpeed;
    if (thrustUp || this.mouseAim) targetSpeed = s.maxSpeed;
    if (brakeDown) targetSpeed = s.minSpeed;
    if (p.boosting) targetSpeed = s.maxSpeed + s.boostThrust * (p.overchargeTimer > 0 ? 1.25 : 1);
    const desiredVx = Math.cos(p.angle) * targetSpeed;
    const desiredVy = Math.sin(p.angle) * targetSpeed;
    const grip = 2.8 + s.stallResistance * 4.8;
    p.vx += (desiredVx - p.vx) * Math.min(1, grip * dt);
    p.vy += (desiredVy - p.vy) * Math.min(1, grip * dt);
    const windFactor = 0.28 + (1 - s.stallResistance) * 0.25;
    p.vx += (windX * windFactor + thermal.fx) * dt;
    p.vy += (windY * windFactor + thermal.fy) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.hp < p.maxHp * 0.35 && Math.random() < dt * 16) {
      this.particles.push({
        x: p.x - Math.cos(p.angle) * 16 + (Math.random() - 0.5) * 8,
        y: p.y - Math.sin(p.angle) * 16 + (Math.random() - 0.5) * 8,
        vx: -p.vx * 0.15 + (Math.random() - 0.5) * 28,
        vy: -p.vy * 0.15 + (Math.random() - 0.5) * 28,
        size: 5 + Math.random() * 4,
        angle: Math.random() * Math.PI * 2,
        vAngle: 2,
        life: 0.45,
        maxLife: 0.45,
        color: "rgba(148, 163, 184, 0.7)",
        shape: "smoke"
      });
    }
    const pad = 26;
    const cushion = 54;
    if (p.x < cushion) p.vx += (cushion - p.x) * 8 * dt;
    if (p.x > this.width - cushion) p.vx -= (p.x - (this.width - cushion)) * 8 * dt;
    if (p.y < cushion) p.vy += (cushion - p.y) * 8 * dt;
    if (p.y > this.height - cushion) p.vy -= (p.y - (this.height - cushion)) * 8 * dt;
    if (p.x < pad) {
      p.x = pad;
      p.vx = Math.abs(p.vx) * 0.45;
    } else if (p.x > this.width - pad) {
      p.x = this.width - pad;
      p.vx = -Math.abs(p.vx) * 0.45;
    }
    if (p.y < pad) {
      p.y = pad;
      p.vy = Math.abs(p.vy) * 0.45;
    } else if (p.y > this.height - pad) {
      p.y = this.height - pad;
      p.vy = -Math.abs(p.vy) * 0.45;
    }
    p.trail.push({
      x: p.x - Math.cos(p.angle) * 20,
      y: p.y - Math.sin(p.angle) * 20,
      life: p.boosting ? 0.52 : 0.34,
      boosting: p.boosting
    });
    for (let i = p.trail.length - 1; i >= 0; i--) {
      p.trail[i].life -= dt;
      if (p.trail[i].life <= 0) p.trail.splice(i, 1);
    }
    if (wantsFire && p.fireTimer <= 0) {
      this.firePlayerWeapon();
    }
  }
  firePlayerWeapon() {
    const p = this.player;
    const s = this.stats;
    p.fireTimer = s.fireInterval * (p.overchargeTimer > 0 ? 0.78 : 1);
    this.sound.playWeapon(s.weaponType);
    const spreadActive = p.spreadShotTimer > 0;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    const noseX = p.x + cos * 26;
    const noseY = p.y + sin * 26;
    if (s.weaponType === "staple-twin") {
      const offsets = spreadActive ? [-13, 0, 13] : [-10, 10];
      const angles = spreadActive ? [-0.08, 0, 0.08] : [0, 0];
      offsets.forEach((off, idx) => {
        const ang = p.angle + (angles[idx] ?? 0);
        const sx = p.x + cos * 14 - sin * off;
        const sy = p.y + sin * 14 + cos * off;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: "staple",
          x: sx,
          y: sy,
          vx: Math.cos(ang) * s.projectileSpeed + p.vx * 0.18,
          vy: Math.sin(ang) * s.projectileSpeed + p.vy * 0.18,
          angle: ang,
          damage: s.damage,
          radius: 5,
          life: 1.1,
          maxLife: 1.1,
          color: "#fef08a",
          homingTurnRate: 0
        });
      });
    } else if (s.weaponType === "rubber-homing") {
      const count = spreadActive ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const fan = (i - (count - 1) / 2) * 0.28;
        const ang = p.angle + fan;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: "homing",
          x: noseX,
          y: noseY,
          vx: Math.cos(ang) * s.projectileSpeed,
          vy: Math.sin(ang) * s.projectileSpeed,
          angle: ang,
          damage: s.damage,
          radius: 6,
          life: 2.1,
          maxLife: 2.1,
          color: "#fb923c",
          homingTurnRate: 4.4
        });
      }
    } else if (s.weaponType === "confetti-flak") {
      const pellets = spreadActive ? 8 : 5;
      const colors = ["#f472b6", "#38bdf8", "#facc15", "#4ade80", "#c084fc"];
      for (let i = 0; i < pellets; i++) {
        const fan = (i / (pellets - 1) - 0.5) * (spreadActive ? 0.65 : 0.44) + (Math.random() - 0.5) * 0.04;
        const ang = p.angle + fan;
        const spd = s.projectileSpeed * (0.9 + Math.random() * 0.2);
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: "flak",
          x: noseX,
          y: noseY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          angle: ang,
          damage: s.damage,
          radius: 5.5,
          life: 0.62,
          maxLife: 0.62,
          color: colors[i % colors.length],
          homingTurnRate: 0
        });
      }
    } else if (s.weaponType === "laser-beam") {
      p.laserActiveTimer = 0.13;
      p.laserAngle = p.angle;
      const beamAngles = spreadActive ? [p.angle - 0.12, p.angle, p.angle + 0.12] : [p.angle];
      const beamLen = 680;
      for (const bAng of beamAngles) {
        const ex = noseX + Math.cos(bAng) * beamLen;
        const ey = noseY + Math.sin(bAng) * beamLen;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (segmentIntersectsCircle(noseX, noseY, ex, ey, e.x, e.y, e.radius + 7)) {
            this.damageEnemy(e, s.damage, e.x, e.y);
          }
        }
      }
    }
  }
  updateEnemies(dt, windX, windY) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.kind === "target-drone") {
        e.angle += dt * 1.4;
        e.x += (e.vx + windX * 0.2) * dt;
        e.y += (e.vy + windY * 0.2) * dt;
        if (e.x < 40 || e.x > this.width - 40) e.vx *= -1;
        if (e.y < 40 || e.y > this.height - 40) e.vy *= -1;
        continue;
      }
      const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);
      let desiredAngle = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.kind === "ace-boss") {
        this.updateBossBehavior(e, dt, distToPlayer, desiredAngle);
      } else {
        if (e.kind === "scout-dart") {
          if (distToPlayer < 130) {
            desiredAngle = wrapAngle(desiredAngle + Math.PI * 0.72);
          }
        } else if (e.kind === "interceptor") {
          desiredAngle = computeLeadAimAngle(e.x, e.y, p.x, p.y, p.vx, p.vy, 470);
          if (distToPlayer < 165) {
            desiredAngle = wrapAngle(desiredAngle + Math.sin(this.elapsed * 2 + e.id) * 0.9);
          }
        } else if (e.kind === "paper-bomber") {
          const orbitOffset = distToPlayer < 240 ? Math.PI * 0.48 : Math.PI * 0.2;
          desiredAngle = wrapAngle(desiredAngle + orbitOffset);
        }
        const prevAngle = e.angle;
        e.angle = steerAngleTowards(e.angle, desiredAngle, e.turnRate * dt);
        const turnDelta = wrapAngle(e.angle - prevAngle) / Math.max(1e-3, dt);
        e.bankAngle += (Math.max(-1, Math.min(1, turnDelta * 0.4)) - e.bankAngle) * Math.min(1, dt * 8);
        e.vx = Math.cos(e.angle) * e.speed;
        e.vy = Math.sin(e.angle) * e.speed;
        e.x += (e.vx + windX * 0.14) * dt;
        e.y += (e.vy + windY * 0.14) * dt;
        e.fireTimer -= dt;
        const aimError = Math.abs(wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - e.angle));
        if (e.fireTimer <= 0 && distToPlayer < 560) {
          if (e.kind === "paper-bomber") {
            e.fireTimer = 1.9;
            for (let s = -1; s <= 1; s++) {
              const ang = Math.atan2(p.y - e.y, p.x - e.x) + s * 0.25;
              this.spawnEnemyProjectile(e.x, e.y, ang, 310, 14, "#fb923c", "boss-orb");
            }
          } else if (aimError < 0.45) {
            e.fireTimer = e.kind === "interceptor" ? 1.15 : 1.75;
            const aimAng = computeLeadAimAngle(e.x, e.y, p.x, p.y, p.vx, p.vy, 430);
            this.spawnEnemyProjectile(e.x, e.y, aimAng, 420, 10, "#f43f5e", "enemy-dart");
          }
        }
      }
      if (e.x < 16 || e.x > this.width - 16 || e.y < 16 || e.y > this.height - 16) {
        const toCenter = Math.atan2(this.height * 0.5 - e.y, this.width * 0.5 - e.x);
        e.angle = steerAngleTowards(e.angle, toCenter, e.turnRate * 1.4 * dt);
      }
      if (e.x < -75) e.x = -72;
      if (e.x > this.width + 75) e.x = this.width + 72;
      if (e.y < -75) e.y = -72;
      if (e.y > this.height + 75) e.y = this.height + 72;
      if (circlesOverlap(p.x, p.y, this.stats.hitboxRadius, e.x, e.y, e.radius * 0.82)) {
        if (p.invulnTimer <= 0) {
          this.damagePlayer(e.kind === "ace-boss" ? 24 : 16);
        }
        const pushAng = Math.atan2(p.y - e.y, p.x - e.x);
        p.vx += Math.cos(pushAng) * 180;
        p.vy += Math.sin(pushAng) * 180;
      }
    }
  }
  updateBossBehavior(e, dt, distToPlayer, angleToPlayer) {
    const hpRatio = e.hp / e.maxHp;
    const nextPhase = hpRatio < 0.35 ? 3 : hpRatio < 0.7 ? 2 : 1;
    if (nextPhase > e.bossPhase) {
      e.bossPhase = nextPhase;
      this.sound.playBossWarning();
      this.screenShake = Math.max(this.screenShake, 12);
      this.spawnRing(e.x, e.y, nextPhase === 3 ? "#ef4444" : "#facc15", 86);
      this.addFloatingText(
        e.x,
        e.y - 36,
        nextPhase === 3 ? "PHASE 3: APEX FRENZY!" : "PHASE 2: OVERDRIVE!",
        nextPhase === 3 ? "#f87171" : "#fde047",
        1.25
      );
    }
    const prevAngle = e.angle;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx = Math.cos(e.angle) * e.speed * 0.45;
      e.vy = Math.sin(e.angle) * e.speed * 0.45;
      if (e.telegraphTimer <= 0) {
        this.executeBossTelegraph(e);
      }
    } else {
      const desired = distToPlayer < 220 ? wrapAngle(angleToPlayer + 1.2) : angleToPlayer;
      e.angle = steerAngleTowards(e.angle, desired, e.turnRate * (1 + (e.bossPhase - 1) * 0.2) * dt);
      e.vx = Math.cos(e.angle) * e.speed * (1 + (e.bossPhase - 1) * 0.12);
      e.vy = Math.sin(e.angle) * e.speed * (1 + (e.bossPhase - 1) * 0.12);
      e.aiPhaseTimer -= dt;
      if (e.aiPhaseTimer <= 0) {
        e.aiPhaseTimer = e.bossPhase === 3 ? 2.4 : 3.2;
        const roll = Math.random();
        if (roll < 0.42) {
          e.telegraphType = "laser-sweep";
          e.telegraphTimer = 0.85;
          e.telegraphAngle = angleToPlayer;
        } else if (roll < 0.78) {
          e.telegraphType = "missile-salvo";
          e.telegraphTimer = 0.65;
          e.telegraphAngle = angleToPlayer;
        } else {
          e.telegraphType = "dash";
          e.telegraphTimer = 0.6;
          e.telegraphAngle = angleToPlayer;
        }
      }
    }
    const turnDelta = wrapAngle(e.angle - prevAngle) / Math.max(1e-3, dt);
    e.bankAngle += (Math.max(-1, Math.min(1, turnDelta * 0.4)) - e.bankAngle) * Math.min(1, dt * 8);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }
  executeBossTelegraph(e) {
    const p = this.player;
    if (e.telegraphType === "laser-sweep") {
      const beamLen = 840;
      const ex = e.x + Math.cos(e.telegraphAngle) * beamLen;
      const ey = e.y + Math.sin(e.telegraphAngle) * beamLen;
      this.sound.playWeapon("laser-beam");
      this.screenShake = Math.max(this.screenShake, 9);
      this.bossLasers.push({ x1: e.x, y1: e.y, x2: ex, y2: ey, life: 0.28, maxLife: 0.28 });
      if (p.invulnTimer <= 0 && segmentIntersectsCircle(e.x, e.y, ex, ey, p.x, p.y, this.stats.hitboxRadius + 8)) {
        this.damagePlayer(22);
      }
      for (let s = 40; s < beamLen; s += 38) {
        this.particles.push({
          x: e.x + Math.cos(e.telegraphAngle) * s,
          y: e.y + Math.sin(e.telegraphAngle) * s,
          vx: (Math.random() - 0.5) * 60,
          vy: (Math.random() - 0.5) * 60,
          size: 4,
          angle: 0,
          vAngle: 0,
          life: 0.25,
          maxLife: 0.25,
          color: "#facc15",
          shape: "spark"
        });
      }
    } else if (e.telegraphType === "missile-salvo") {
      const count = 5 + e.bossPhase * 2;
      for (let k = 0; k < count; k++) {
        const ang = e.telegraphAngle + (k / (count - 1) - 0.5) * 1.15;
        this.spawnEnemyProjectile(e.x, e.y, ang, 370, 14, "#facc15", "boss-orb");
      }
      this.sound.playWeapon("confetti-flak");
    } else if (e.telegraphType === "dash") {
      e.angle = e.telegraphAngle;
      e.vx = Math.cos(e.angle) * e.speed * 2.5;
      e.vy = Math.sin(e.angle) * e.speed * 2.5;
      this.spawnRing(e.x, e.y, "#ef4444", 52);
      this.sound.playEvadeWhoosh();
    }
    e.telegraphType = "none";
  }
  spawnEnemyProjectile(x, y, angle, speed, damage, color, kind) {
    this.projectiles.push({
      id: this.nextId++,
      fromPlayer: false,
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      damage,
      radius: kind === "boss-orb" ? 6.5 : 4.5,
      life: 2.3,
      maxLife: 2.3,
      color,
      homingTurnRate: 0
    });
  }
  updateProjectiles(dt) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      if (pr.fromPlayer && pr.homingTurnRate > 0) {
        if (Math.random() < dt * 28) {
          this.particles.push({
            x: pr.x,
            y: pr.y,
            vx: -pr.vx * 0.08,
            vy: -pr.vy * 0.08,
            size: 3.2,
            angle: 0,
            vAngle: 0,
            life: 0.22,
            maxLife: 0.22,
            color: "rgba(253, 186, 116, 0.7)",
            shape: "smoke"
          });
        }
        if (this.enemies.length > 0) {
          let closest = null;
          let bestDist = 520 * 520;
          for (const e of this.enemies) {
            const d2 = (e.x - pr.x) ** 2 + (e.y - pr.y) ** 2;
            if (d2 < bestDist) {
              bestDist = d2;
              closest = e;
            }
          }
          if (closest) {
            const targetAng = Math.atan2(closest.y - pr.y, closest.x - pr.x);
            const spd = Math.hypot(pr.vx, pr.vy);
            pr.angle = steerAngleTowards(pr.angle, targetAng, pr.homingTurnRate * dt);
            pr.vx = Math.cos(pr.angle) * spd;
            pr.vy = Math.sin(pr.angle) * spd;
          }
        }
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.x < -60 || pr.x > this.width + 60 || pr.y < -60 || pr.y > this.height + 60) {
        this.projectiles.splice(i, 1);
        continue;
      }
      if (pr.fromPlayer) {
        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (circlesOverlap(pr.x, pr.y, pr.radius, e.x, e.y, e.radius)) {
            this.damageEnemy(e, pr.damage, pr.x, pr.y);
            hit = true;
            break;
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      } else {
        if (p.invulnTimer <= 0 && circlesOverlap(pr.x, pr.y, pr.radius, p.x, p.y, this.stats.hitboxRadius)) {
          this.damagePlayer(pr.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }
  damageEnemy(e, dmg, hitX, hitY) {
    e.hp -= dmg;
    e.hitFlash = 1;
    this.sound.playHit(false);
    for (let k = 0; k < 4; k++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.particles.push({
        x: hitX,
        y: hitY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 14,
        life: 0.35,
        maxLife: 0.35,
        color: e.blueprint.primaryColor,
        shape: "scrap"
      });
    }
    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.kills += 1;
      this.combo = Math.min(12, this.combo + 1);
      this.comboTimer = 4.2;
      const gained = Math.round(e.scoreValue * (1 + (this.combo - 1) * 0.25));
      this.score += gained;
      const isBoss = e.kind === "ace-boss";
      this.sound.playExplosion(isBoss);
      this.screenShake = Math.max(this.screenShake, isBoss ? 18 : 7);
      this.spawnConfettiExplosion(e.x, e.y, e.blueprint.primaryColor, e.blueprint.accentColor, isBoss ? 48 : 22);
      this.spawnRing(e.x, e.y, isBoss ? "#facc15" : "#f8fafc", isBoss ? 90 : 44);
      this.addFloatingText(e.x, e.y - 12, `+${gained}${this.combo > 1 ? ` x${this.combo}` : ""}`, isBoss ? "#facc15" : "#fef08a", isBoss ? 1.35 : 1);
      const dropChance = e.kind === "target-drone" || isBoss ? 1 : e.kind === "paper-bomber" ? 0.55 : 0.18;
      if (Math.random() < dropChance) {
        this.spawnPickup(e.x, e.y);
      }
    }
  }
  damagePlayer(dmg) {
    const p = this.player;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.55;
    this.screenShake = Math.max(this.screenShake, 11);
    this.sound.playHit(true);
    this.addFloatingText(p.x, p.y - 24, `-${dmg}`, "#f87171", 1.05);
    if (p.hp <= 0 && !this.gameOver) {
      this.gameOver = true;
      this.sound.playExplosion(true);
      this.spawnConfettiExplosion(p.x, p.y, this.blueprint.primaryColor, this.blueprint.accentColor, 46);
      this.emitHud();
      this.callbacks.onGameOver({
        score: this.score,
        wave: this.wave,
        kills: this.kills,
        grade: this.stats.grade,
        planeName: this.blueprint.name
      });
    }
  }
  spawnPickup(x, y) {
    const r = Math.random();
    const kind = r < 0.42 ? "repair-tape" : r < 0.72 ? "overcharge-boost" : "spread-shot";
    this.pickups.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 35,
      vy: (Math.random() - 0.5) * 35,
      radius: 15,
      life: 12,
      bobPhase: Math.random() * Math.PI * 2
    });
  }
  updatePickups(dt) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.bobPhase += dt * 4.5;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= 0.98;
      pk.vy *= 0.98;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(p.x - pk.x, p.y - pk.y);
      if (dist < 115 && dist > 1) {
        pk.x += (p.x - pk.x) / dist * 190 * dt;
        pk.y += (p.y - pk.y) / dist * 190 * dt;
      }
      if (circlesOverlap(p.x, p.y, this.stats.hitboxRadius + 8, pk.x, pk.y, pk.radius)) {
        this.sound.playPickup();
        if (pk.kind === "repair-tape") {
          const heal = Math.round(p.maxHp * 0.35);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.addFloatingText(pk.x, pk.y - 16, `REPAIR TAPE +${heal} HP`, "#4ade80", 1.05);
        } else if (pk.kind === "overcharge-boost") {
          p.energy = p.maxEnergy;
          p.overchargeTimer = 7;
          this.addFloatingText(pk.x, pk.y - 16, "OVERCHARGE BOOST!", "#38bdf8", 1.05);
        } else {
          p.spreadShotTimer = 9;
          this.addFloatingText(pk.x, pk.y - 16, "SPREAD-SHOT ONLINE!", "#f472b6", 1.05);
        }
        this.spawnRing(pk.x, pk.y, "#4ade80", 34);
        this.pickups.splice(i, 1);
      }
    }
  }
  spawnConfettiExplosion(x, y, primary, accent, count) {
    const palette = [primary, accent, "#fef08a", "#38bdf8", "#f472b6", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 260;
      const life = 0.45 + Math.random() * 0.7;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 4 + Math.random() * 6,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 16,
        life,
        maxLife: life,
        color: palette[i % palette.length],
        shape: "confetti"
      });
    }
  }
  spawnRing(x, y, color, size) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      angle: 0,
      vAngle: 0,
      life: 0.36,
      maxLife: 0.36,
      color,
      shape: "ring"
    });
  }
  addFloatingText(x, y, text, color, scale = 1) {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
      scale
    });
  }
  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.angle += pt.vAngle * dt;
    }
  }
  updateFloatingTexts(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }
  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, "#061529");
    sky.addColorStop(0.38, "#0c294b");
    sky.addColorStop(0.76, "#144270");
    sky.addColorStop(1, "#1d5a8a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);
    const horizonGlow = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.92,
      40,
      this.width * 0.5,
      this.height * 0.85,
      Math.max(this.width, this.height) * 0.72
    );
    horizonGlow.addColorStop(0, "rgba(56, 189, 248, 0.16)");
    horizonGlow.addColorStop(0.55, "rgba(14, 165, 233, 0.05)");
    horizonGlow.addColorStop(1, "rgba(6, 21, 41, 0)");
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, this.width, this.height);
    const minorStep = 64;
    const majorStep = 128;
    const minorOffX = (this.skyOffsetX % minorStep + minorStep) % minorStep;
    const minorOffY = (this.skyOffsetY % minorStep + minorStep) % minorStep;
    const majorOffX = (this.skyOffsetX * 1.45 % majorStep + majorStep) % majorStep;
    const majorOffY = (this.skyOffsetY * 1.45 % majorStep + majorStep) % majorStep;
    ctx.strokeStyle = "rgba(125, 211, 252, 0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = minorOffX; x < this.width; x += minorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = minorOffY; y < this.height; y += minorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.095)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = majorOffX; x < this.width; x += majorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = majorOffY; y < this.height; y += majorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.16)";
    ctx.beginPath();
    for (let x = majorOffX; x < this.width; x += majorStep) {
      for (let y = majorOffY; y < this.height; y += majorStep) {
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
      }
    }
    ctx.stroke();
    if (this.screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
    }
    for (const c of this.clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rotation);
      ctx.save();
      ctx.translate(7 * c.depth + 3, 10 * c.depth + 5);
      ctx.fillStyle = `rgba(3, 10, 22, ${(c.alpha * 0.42).toFixed(3)})`;
      for (const facet of c.facets) {
        ctx.beginPath();
        facet.points.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      for (const facet of c.facets) {
        ctx.beginPath();
        facet.points.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        if (facet.shade === "light") {
          ctx.fillStyle = `rgba(224, 242, 254, ${(c.alpha * 0.92).toFixed(3)})`;
        } else if (facet.shade === "mid") {
          ctx.fillStyle = `rgba(186, 230, 253, ${(c.alpha * 0.72).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(125, 211, 252, ${(c.alpha * 0.46).toFixed(3)})`;
        }
        ctx.fill();
        ctx.strokeStyle = `rgba(224, 242, 254, ${(c.alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const t of this.thermals) {
      ctx.save();
      ctx.translate(t.x, t.y);
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, t.radius);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.22)");
      grad.addColorStop(0.65, "rgba(56, 189, 248, 0.08)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(125, 211, 252, 0.22)";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (let v = 0; v < 8; v++) {
        const va = t.phase * 0.35 + v * Math.PI * 2 / 8;
        const vx = Math.cos(va) * t.radius * 0.94;
        const vy = Math.sin(va) * t.radius * 0.94;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(125, 211, 252, 0.42)";
      ctx.lineWidth = 1.6;
      for (let arc = 0; arc < 3; arc++) {
        const a0 = t.phase + arc * Math.PI * 2 / 3;
        ctx.beginPath();
        ctx.arc(0, 0, t.radius * (0.4 + arc * 0.2), a0, a0 + 1.15);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(186, 230, 253, 0.62)";
      ctx.font = "700 10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("\u25B2 UPDRAFT", 0, 4);
      ctx.restore();
    }
    ctx.save();
    const wCos = Math.cos(this.windAngle);
    const wSin = Math.sin(this.windAngle);
    const perpX = -wSin;
    const perpY = wCos;
    for (let i = 0; i < 14; i++) {
      const layerSpeed = 1.6 + i % 3 * 0.85;
      const len = 46 + i % 4 * 20;
      const sx = ((i * 211 + this.elapsed * this.windStrength * layerSpeed * wCos) % (this.width + 160) + (this.width + 160)) % (this.width + 160) - 80;
      const sy = ((i * 139 + this.elapsed * this.windStrength * layerSpeed * wSin) % (this.height + 160) + (this.height + 160)) % (this.height + 160) - 80;
      const ex = sx + wCos * len;
      const ey = sy + wSin * len;
      const waveAmp = Math.sin(this.elapsed * 2.4 + i * 1.3) * 5;
      const cx = (sx + ex) * 0.5 + perpX * waveAmp;
      const cy = (sy + ey) * 0.5 + perpY * waveAmp;
      const rGrad = ctx.createLinearGradient(sx, sy, ex, ey);
      const alpha = 0.08 + i % 3 * 0.05;
      rGrad.addColorStop(0, "rgba(224, 242, 254, 0)");
      rGrad.addColorStop(0.45, `rgba(186, 230, 253, ${alpha.toFixed(3)})`);
      rGrad.addColorStop(1, "rgba(224, 242, 254, 0)");
      ctx.strokeStyle = rGrad;
      ctx.lineWidth = i % 3 === 2 ? 1.8 : 1.15;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
    }
    ctx.restore();
    for (const pk of this.pickups) {
      const bob = Math.sin(pk.bobPhase) * 4;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      const color = pk.kind === "repair-tape" ? "#4ade80" : pk.kind === "overcharge-boost" ? "#38bdf8" : "#f472b6";
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, pk.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pk.kind === "repair-tape" ? "+" : pk.kind === "overcharge-boost" ? "\u26A1" : "\u2726", 0, 0.5);
      ctx.restore();
    }
    if (this.player.trail.length > 1) {
      for (let i = 1; i < this.player.trail.length; i++) {
        const a = this.player.trail[i - 1];
        const b = this.player.trail[i];
        const alpha = Math.max(0, Math.min(1, b.life / 0.5));
        ctx.strokeStyle = b.boosting ? `rgba(56, 189, 248, ${(alpha * 0.72).toFixed(3)})` : `rgba(241, 245, 249, ${(alpha * 0.35).toFixed(3)})`;
        ctx.lineWidth = b.boosting ? 5 * alpha : 2.6 * alpha;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    if (this.player.laserActiveTimer > 0) {
      const p = this.player;
      const spreadActive = p.spreadShotTimer > 0;
      const angles = spreadActive ? [p.laserAngle - 0.12, p.laserAngle, p.laserAngle + 0.12] : [p.laserAngle];
      const alpha = p.laserActiveTimer / 0.13;
      for (const ang of angles) {
        const sx = p.x + Math.cos(ang) * 26;
        const sy = p.y + Math.sin(ang) * 26;
        const ex = sx + Math.cos(ang) * 680;
        const ey = sy + Math.sin(ang) * 680;
        ctx.strokeStyle = `rgba(239, 68, 68, ${(alpha * 0.75).toFixed(3)})`;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 242, 242, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    }
    for (const e of this.enemies) {
      if (e.telegraphTimer > 0) {
        ctx.save();
        if (e.telegraphType === "laser-sweep") {
          ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 780, e.y + Math.sin(e.telegraphAngle) * 780);
          ctx.stroke();
        } else {
          ctx.strokeStyle = e.telegraphType === "dash" ? "rgba(239, 68, 68, 0.8)" : "rgba(250, 204, 21, 0.8)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + 14 + Math.sin(this.elapsed * 26) * 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      if (e.kind === "target-drone") {
        ctx.fillStyle = e.hitFlash > 0.2 ? "#ffffff" : "#fef3c7";
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(-16, 0);
        ctx.lineTo(0, -16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(16, 0);
        ctx.moveTo(0, -16);
        ctx.lineTo(0, 16);
        ctx.stroke();
      } else {
        const enemyScale = e.kind === "ace-boss" ? 1.55 : e.kind === "paper-bomber" ? 1.15 : 0.78;
        renderPaperPlane(ctx, e.blueprint, {
          scale: enemyScale,
          bank: e.bankAngle,
          boosting: e.kind === "ace-boss",
          showFoldLines: this.showFoldLines,
          showShadow: true,
          hitFlash: e.hitFlash,
          time: this.elapsed
        });
      }
      ctx.restore();
      if (e.hp < e.maxHp && e.kind !== "ace-boss") {
        const bw = 34;
        const bx = e.x - bw / 2;
        const by = e.y - e.radius - 12;
        ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillStyle = "#f43f5e";
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }
    for (const bl of this.bossLasers) {
      const alpha = Math.max(0, bl.life / bl.maxLife);
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 14 * alpha;
      ctx.beginPath();
      ctx.moveTo(bl.x1, bl.y1);
      ctx.lineTo(bl.x2, bl.y2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 4.5 * alpha;
      ctx.beginPath();
      ctx.moveTo(bl.x1, bl.y1);
      ctx.lineTo(bl.x2, bl.y2);
      ctx.stroke();
      ctx.restore();
    }
    if (!this.gameOver) {
      const p = this.player;
      const hasSpawnShield = p.spawnShieldTimer > 0;
      const blinkHide = !hasSpawnShield && p.invulnTimer > 0 && p.evadeTimer <= 0 && Math.floor(this.elapsed * 20) % 2 === 0;
      if (!blinkHide) {
        ctx.save();
        ctx.translate(p.x, p.y);
        if (hasSpawnShield) {
          const shieldFade = Math.min(1, p.spawnShieldTimer / 0.55);
          const pulse = 0.78 + Math.sin(this.elapsed * 14) * 0.22;
          const shieldR = 38 + Math.sin(this.elapsed * 8) * 2.2;
          const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, shieldR + 8);
          aura.addColorStop(0, `rgba(56, 189, 248, ${(0.04 * shieldFade).toFixed(3)})`);
          aura.addColorStop(0.7, `rgba(56, 189, 248, ${(0.22 * shieldFade * pulse).toFixed(3)})`);
          aura.addColorStop(1, "rgba(56, 189, 248, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 0, shieldR + 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.rotate(this.elapsed * 1.4);
          ctx.strokeStyle = `rgba(125, 211, 252, ${(0.88 * shieldFade * pulse).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let v = 0; v < 6; v++) {
            const a = v * Math.PI * 2 / 6;
            const vx = Math.cos(a) * shieldR;
            const vy = Math.sin(a) * shieldR;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.rotate(-this.elapsed * 3.1);
          ctx.strokeStyle = `rgba(224, 242, 254, ${(0.72 * shieldFade).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, shieldR - 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        if (p.evadeTimer > 0) {
          ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.rotate(p.angle);
        const barrelProgress = p.evadeTimer > 0 ? 1 - p.evadeTimer / 0.42 : 0;
        renderPaperPlane(ctx, this.blueprint, {
          scale: 0.92,
          bank: p.bankAngle,
          boosting: p.boosting || p.overchargeTimer > 0,
          boostIntensity: p.boosting ? 1 : p.overchargeTimer > 0 ? 0.65 : 0,
          showFoldLines: this.showFoldLines,
          showShadow: true,
          time: this.elapsed,
          barrelRollProgress: barrelProgress
        });
        ctx.restore();
      }
    }
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle);
      ctx.fillStyle = pr.color;
      if (pr.kind === "staple") {
        ctx.fillRect(-7, -1.8, 14, 3.6);
      } else if (pr.kind === "homing") {
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-6, -4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 4);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === "flak") {
        ctx.fillRect(-4, -3, 8, 6);
      } else if (pr.kind === "enemy-dart") {
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-5, -3.2);
        ctx.lineTo(-5, 3.2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.shape === "ring") {
        const radius = pt.size * (1.25 - alpha * 0.85);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, radius), 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.shape === "smoke") {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.3 - alpha * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle);
        ctx.fillStyle = pt.color;
        if (pt.shape === "confetti") {
          ctx.fillRect(-pt.size * 0.6, -pt.size * 0.35, pt.size * 1.2, pt.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.moveTo(pt.size, 0);
          ctx.lineTo(-pt.size * 0.6, pt.size * 0.6);
          ctx.lineTo(-pt.size * 0.4, -pt.size * 0.6);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ft.color;
      ctx.font = `800 ${Math.round(14 * ft.scale)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = 4;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    if (this.mouseAim && !this.paused && !this.gameOver) {
      ctx.save();
      ctx.translate(this.mousePos.x, this.mousePos.y);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.moveTo(-18, 0);
      ctx.lineTo(-7, 0);
      ctx.moveTo(7, 0);
      ctx.lineTo(18, 0);
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 18);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  emitHud() {
    const bossEntity = this.enemies.find((e) => e.kind === "ace-boss") ?? null;
    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      energy: Math.round(this.player.energy),
      maxEnergy: this.player.maxEnergy,
      score: this.score,
      wave: this.wave,
      kills: this.kills,
      combo: this.combo,
      comboTimer: this.comboTimer,
      enemiesRemaining: this.enemies.filter((e) => e.kind !== "target-drone").length,
      evadeReadyRatio: Math.max(0, Math.min(1, 1 - this.player.evadeCooldown / 2.4)),
      spreadShotTimer: this.player.spreadShotTimer,
      overchargeTimer: this.player.overchargeTimer,
      windAngle: this.windAngle,
      windStrength: this.windStrength,
      inThermal: this.inThermal,
      boss: bossEntity ? {
        name: bossEntity.name,
        hp: Math.max(0, Math.ceil(bossEntity.hp)),
        maxHp: bossEntity.maxHp,
        phase: bossEntity.bossPhase
      } : null,
      waveBanner: this.waveBannerTimer > 0 ? this.waveBanner : "",
      waveBannerAlpha: this.waveBannerTimer > 0 ? Math.min(1, this.waveBannerTimer / 0.6) : 0,
      paused: this.paused,
      gameOver: this.gameOver
    });
  }
};

// src/storage.ts
var KEYS = {
  BLUEPRINTS: "aerofold:v1:blueprints",
  ACTIVE: "aerofold:v1:active",
  LEADERBOARD: "aerofold:v1:leaderboard",
  SETTINGS: "aerofold:v1:settings"
};
function getDefaultStorage() {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
  }
  return null;
}
function loadSavedBlueprints(store = getDefaultStorage()) {
  if (!store) return [];
  try {
    const raw = store.getItem(KEYS.BLUEPRINTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => sanitizeBlueprint(item));
  } catch {
    return [];
  }
}
function saveBlueprintToHangar(bp, store = getDefaultStorage()) {
  const clean = sanitizeBlueprint(bp);
  const list = loadSavedBlueprints(store);
  const idx = list.findIndex((item) => item.id === clean.id);
  if (idx >= 0) {
    list[idx] = clean;
  } else {
    list.unshift(clean);
  }
  const trimmed = list.slice(0, 16);
  if (store) {
    try {
      store.setItem(KEYS.BLUEPRINTS, JSON.stringify(trimmed));
    } catch {
    }
  }
  return trimmed;
}
function deleteBlueprintFromHangar(id, store = getDefaultStorage()) {
  const list = loadSavedBlueprints(store).filter((item) => item.id !== id);
  if (store) {
    try {
      store.setItem(KEYS.BLUEPRINTS, JSON.stringify(list));
    } catch {
    }
  }
  return list;
}
function loadActiveBlueprint(store = getDefaultStorage()) {
  if (!store) return null;
  try {
    const raw = store.getItem(KEYS.ACTIVE);
    if (!raw) return null;
    return sanitizeBlueprint(JSON.parse(raw));
  } catch {
    return null;
  }
}
function saveActiveBlueprint(bp, store = getDefaultStorage()) {
  if (!store) return;
  try {
    store.setItem(KEYS.ACTIVE, JSON.stringify(sanitizeBlueprint(bp)));
  } catch {
  }
}
function loadLeaderboard(store = getDefaultStorage()) {
  if (!store) return [];
  try {
    const raw = store.getItem(KEYS.LEADERBOARD);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => Boolean(e && typeof e.score === "number" && typeof e.planeName === "string")).sort((a, b) => b.score - a.score).slice(0, 10);
  } catch {
    return [];
  }
}
function recordScore(entry, store = getDefaultStorage()) {
  const list = loadLeaderboard(store);
  const full = {
    ...entry,
    id: `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date: (/* @__PURE__ */ new Date()).toLocaleDateString(void 0, { month: "short", day: "numeric" })
  };
  list.push(full);
  list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, 10);
  if (store) {
    try {
      store.setItem(KEYS.LEADERBOARD, JSON.stringify(top));
    } catch {
    }
  }
  return top;
}
function loadSettings(store = getDefaultStorage()) {
  const defaults = { muted: false, mouseAim: false, showFoldLines: true };
  if (!store) return defaults;
  try {
    const raw = store.getItem(KEYS.SETTINGS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      muted: Boolean(parsed.muted),
      mouseAim: Boolean(parsed.mouseAim),
      showFoldLines: parsed.showFoldLines !== void 0 ? Boolean(parsed.showFoldLines) : true
    };
  } catch {
    return defaults;
  }
}
function saveSettings(settings, store = getDefaultStorage()) {
  if (!store) return;
  try {
    store.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
  }
}

// src/ui/hangar.ts
var HangarController = class {
  constructor(initialBlueprint, sound, showFoldLines, callbacks) {
    this.activeTab = "airframe";
    this.showFoldLines = true;
    this.previewRaf = null;
    this.previewTime = 0;
    this.previewPitch = 0;
    this.previewYaw = -0.35;
    this.isDraggingPreview = false;
    this.lastDragX = 0;
    this.lastDragY = 0;
    this.previewBlueprintOverride = null;
    this.hoveredPartDelta = null;
    this.blueprint = { ...initialBlueprint };
    this.sound = sound;
    this.showFoldLines = showFoldLines;
    this.callbacks = callbacks;
    const canvas = document.getElementById("hangar-preview-canvas");
    if (!canvas) throw new Error("Missing #hangar-preview-canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Missing 2D context for hangar preview");
    this.previewCanvas = canvas;
    this.previewCtx = ctx;
    this.bindStaticControls();
    this.renderAll();
    this.startPreviewLoop();
  }
  getBlueprint() {
    return { ...this.blueprint };
  }
  refreshLeaderboard() {
    const container = document.getElementById("leaderboard-list");
    if (!container) return;
    const entries = loadLeaderboard();
    if (entries.length === 0) {
      container.innerHTML = `<div class="empty-note">No sorties logged yet. Launch a flight to claim the #1 Ace spot!</div>`;
      return;
    }
    container.innerHTML = entries.map(
      (e, idx) => `
      <div class="lb-row">
        <span class="lb-rank">#${idx + 1}</span>
        <span class="lb-name">${escapeHtml(e.planeName)}</span>
        <span class="lb-meta">W${e.wave} \xB7 ${e.kills}K</span>
        <span class="lb-grade grade-${e.grade.toLowerCase()}">${e.grade}</span>
        <span class="lb-score">${e.score.toLocaleString()}</span>
      </div>`
    ).join("");
  }
  stopPreview() {
    if (this.previewRaf !== null) {
      cancelAnimationFrame(this.previewRaf);
      this.previewRaf = null;
    }
  }
  resumePreview() {
    if (this.previewRaf === null) {
      this.startPreviewLoop();
    }
  }
  bindStaticControls() {
    document.querySelectorAll("[data-builder-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.builderTab;
        if (!tab) return;
        this.activeTab = tab;
        this.sound.playFoldClick();
        this.renderTabs();
        this.renderPartPanel();
      });
    });
    const nameInput = document.getElementById("plane-name-input");
    if (nameInput) {
      nameInput.value = this.blueprint.name;
      nameInput.addEventListener("input", () => {
        this.blueprint.name = nameInput.value.slice(0, 28) || "Custom Fold";
        saveActiveBlueprint(this.blueprint);
      });
    }
    const foldToggle = document.getElementById("toggle-fold-lines");
    if (foldToggle) {
      foldToggle.checked = this.showFoldLines;
      foldToggle.addEventListener("change", () => {
        this.showFoldLines = foldToggle.checked;
        this.callbacks.onShowFoldLinesChange(this.showFoldLines);
        this.sound.playFoldClick();
      });
    }
    document.getElementById("btn-launch-sortie")?.addEventListener("click", () => {
      this.sound.playFoldClick();
      saveActiveBlueprint(this.blueprint);
      this.callbacks.onLaunch(this.getBlueprint());
    });
    document.getElementById("btn-randomize")?.addEventListener("click", () => {
      this.sound.playFoldClick();
      const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
      const stock = pick(PAPER_STOCK_LIST);
      const adjectives = ["Mach", "Origami", "Sky", "Razor", "Paper", "Aero", "Stratos", "Vortex"];
      const nouns = ["Falcon", "Dart", "Viper", "Talon", "Spear", "Mirage", "Comet", "Raptor"];
      this.blueprint = {
        ...this.blueprint,
        id: `custom-${Date.now().toString(36)}`,
        name: `${pick(adjectives)} ${pick(nouns)}`,
        wing: pick(WING_LIST).id,
        tail: pick(TAIL_LIST).id,
        nose: pick(NOSE_LIST).id,
        propulsion: pick(PROPULSION_LIST).id,
        weapon: pick(WEAPON_LIST).id,
        paperStock: stock.id,
        decal: pick(DECAL_LIST).id,
        primaryColor: stock.defaultPrimary,
        accentColor: stock.defaultAccent
      };
      this.syncInputsAndRender();
    });
    document.getElementById("btn-save-blueprint")?.addEventListener("click", () => {
      this.saveCurrentBlueprint();
    });
    document.getElementById("btn-export-code")?.addEventListener("click", () => {
      const code = encodeBlueprintCode(this.blueprint);
      const input = document.getElementById("share-code-input");
      if (input) {
        input.value = code;
        input.select();
      }
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(code).catch(() => {
        });
      }
      this.sound.playFoldClick();
      this.showToast("Blueprint Share Code copied to clipboard!");
    });
    const doImport = () => {
      const input = document.getElementById("share-code-input");
      const code = input?.value ?? "";
      const res = decodeBlueprintCode(code);
      if (!res.ok || !res.blueprint) {
        this.showToast(res.error ?? "Invalid Share Code", true);
        return;
      }
      this.blueprint = res.blueprint;
      this.sound.playPickup();
      this.syncInputsAndRender();
      this.showToast(`Loaded "${this.blueprint.name}" from Share Code!`);
    };
    document.getElementById("btn-import-code")?.addEventListener("click", doImport);
    document.getElementById("share-code-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        doImport();
      }
    });
    this.previewCanvas.addEventListener("pointerdown", (e) => {
      this.isDraggingPreview = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.previewCanvas.setPointerCapture?.(e.pointerId);
    });
    this.previewCanvas.addEventListener("pointermove", (e) => {
      if (!this.isDraggingPreview) return;
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.previewYaw += dx * 0.012;
      this.previewPitch = Math.max(-0.9, Math.min(0.9, this.previewPitch + dy * 0.012));
    });
    this.previewCanvas.addEventListener("pointerup", () => {
      this.isDraggingPreview = false;
    });
    this.previewCanvas.addEventListener("pointercancel", () => {
      this.isDraggingPreview = false;
    });
    this.previewCanvas.addEventListener("dblclick", () => {
      this.previewYaw = -0.35;
      this.previewPitch = 0;
    });
  }
  syncInputsAndRender() {
    const nameInput = document.getElementById("plane-name-input");
    if (nameInput) nameInput.value = this.blueprint.name;
    const shareInput = document.getElementById("share-code-input");
    if (shareInput && document.activeElement !== shareInput) {
      shareInput.value = encodeBlueprintCode(this.blueprint);
    }
    saveActiveBlueprint(this.blueprint);
    this.renderAll();
  }
  renderAll() {
    this.renderTabs();
    this.renderPartPanel();
    this.renderStats();
    this.refreshLeaderboard();
  }
  renderTabs() {
    document.querySelectorAll("[data-builder-tab]").forEach((btn) => {
      const isActive = btn.dataset.builderTab === this.activeTab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
  }
  renderPartPanel() {
    const panel = document.getElementById("builder-panel-content");
    if (!panel) return;
    if (this.activeTab === "airframe") {
      panel.innerHTML = `
        ${this.renderPartGroup("Wing Geometry", "wing", WING_LIST, this.blueprint.wing)}
        ${this.renderPartGroup("Tail & Stabilizers", "tail", TAIL_LIST, this.blueprint.tail)}
        ${this.renderPartGroup("Nose & Weighting", "nose", NOSE_LIST, this.blueprint.nose)}
      `;
    } else if (this.activeTab === "systems") {
      panel.innerHTML = `
        ${this.renderPartGroup("Propulsion / Boosters", "propulsion", PROPULSION_LIST, this.blueprint.propulsion)}
        ${this.renderPartGroup("Weapon Pods", "weapon", WEAPON_LIST, this.blueprint.weapon)}
      `;
    } else if (this.activeTab === "finish") {
      panel.innerHTML = `
        <div class="part-section">
          <div class="section-head"><span>Paper Stock</span><span class="section-hint">Surface Texture & Fold Sheen</span></div>
          <div class="part-grid compact-grid">
            ${PAPER_STOCK_LIST.map(
        (s) => `
              <button type="button" class="part-card ${this.blueprint.paperStock === s.id ? "selected" : ""}" data-pick-stock="${s.id}">
                <div class="stock-swatch-row">
                  <span class="swatch" style="background:${s.defaultPrimary};border-color:${s.defaultAccent}"></span>
                  <span class="part-title">${escapeHtml(s.name)}</span>
                </div>
                <p class="part-desc">${escapeHtml(s.description)}</p>
              </button>`
      ).join("")}
          </div>
        </div>
        <div class="part-section">
          <div class="section-head"><span>Custom Paint & Trim</span><span class="section-hint">Live Hex Colors</span></div>
          <div class="color-row">
            <label class="color-picker-chip">
              <span>Primary Paper</span>
              <input id="color-primary" type="color" value="${this.blueprint.primaryColor}" />
            </label>
            <label class="color-picker-chip">
              <span>Accent / Decal</span>
              <input id="color-accent" type="color" value="${this.blueprint.accentColor}" />
            </label>
          </div>
        </div>
        <div class="part-section">
          <div class="section-head"><span>Squadron Decals</span><span class="section-hint">Wing & Nose Art</span></div>
          <div class="part-grid compact-grid">
            ${DECAL_LIST.map(
        (d) => `
              <button type="button" class="part-card ${this.blueprint.decal === d.id ? "selected" : ""}" data-pick-decal="${d.id}">
                <div class="part-title">${escapeHtml(d.name)}</div>
                <p class="part-desc">${escapeHtml(d.description)}</p>
              </button>`
      ).join("")}
          </div>
        </div>
      `;
    } else {
      const saved = loadSavedBlueprints();
      const activeStats = computeAerodynamics(this.blueprint);
      panel.innerHTML = `
        <div class="part-section">
          <div class="section-head"><span>Featured Presets</span><span class="section-hint">Flight-Tested Prototypes</span></div>
          <div class="part-grid preset-grid">
            ${PRESET_BLUEPRINTS.map((p) => {
        const st = computeAerodynamics(p);
        const isCurrent = this.blueprint.id === p.id;
        return `
              <button type="button" class="part-card preset-card ${isCurrent ? "selected" : ""}" data-load-preset="${p.id}">
                <div class="part-top-row">
                  <span class="stock-swatch-row">
                    <span class="swatch" style="background:${p.primaryColor};border-color:${p.accentColor}"></span>
                    <span class="part-title">${escapeHtml(p.name)}</span>
                  </span>
                  <span class="mini-grade grade-${st.grade.toLowerCase()}">${st.grade}</span>
                </div>
                <div class="part-tag">${escapeHtml(st.flightProfile)}</div>
                <div class="preset-stat-strip">
                  <span>SPD <strong>${st.speed}</strong></span>
                  <span>AGL <strong>${st.agility}</strong></span>
                  <span>ARM <strong>${st.armor}</strong></span>
                  <span>PWR <strong>${st.firepower}</strong></span>
                </div>
              </button>`;
      }).join("")}
          </div>
        </div>
        <div class="part-section">
          <div class="section-head"><span>Saved Hangar Blueprints (${saved.length})</span><span class="section-hint">Stored Locally</span></div>
          ${saved.length === 0 ? `<div class="empty-hangar-callout">
                  <div class="callout-lead">
                    <span class="swatch callout-swatch" style="background:${this.blueprint.primaryColor};border-color:${this.blueprint.accentColor}"></span>
                    <div class="callout-copy">
                      <strong>Save "${escapeHtml(this.blueprint.name)}" to your Hangar</strong>
                      <span>${escapeHtml(activeStats.flightProfile)} \xB7 Class ${activeStats.grade} (${activeStats.overall}) \u2014 store custom folds locally or share them with AF1 codes.</span>
                    </div>
                  </div>
                  <button type="button" class="mini-btn accent-mini callout-save-btn" data-save-current-inline>\u{1F4BE} Save Current Design</button>
                </div>` : `<div class="saved-list">
                  ${saved.map((bp) => {
        const st = computeAerodynamics(bp);
        return `
                      <div class="saved-item">
                        <button type="button" class="saved-load-btn" data-load-saved="${bp.id}">
                          <span class="swatch" style="background:${bp.primaryColor};border-color:${bp.accentColor}"></span>
                          <span class="saved-info">
                            <strong>${escapeHtml(bp.name)}</strong>
                            <small>${escapeHtml(st.flightProfile)} \xB7 OVR ${st.overall}</small>
                          </span>
                        </button>
                        <button type="button" class="icon-danger-btn" data-delete-saved="${bp.id}" title="Delete blueprint" aria-label="Delete ${escapeHtml(bp.name)}">\u2715</button>
                      </div>`;
      }).join("")}
                </div>`}
        </div>
      `;
    }
    this.attachDynamicPanelListeners(panel);
  }
  renderPartGroup(title, slot, list, currentId) {
    return `
      <div class="part-section">
        <div class="section-head"><span>${title}</span><span class="section-hint">Click to fold \xB7 Hover for stat preview</span></div>
        <div class="part-grid">
          ${list.map(
      (item) => `
            <button type="button" class="part-card ${item.id === currentId ? "selected" : ""}" data-slot="${slot}" data-part-id="${item.id}">
              <div class="part-top-row">
                <span class="part-title">${escapeHtml(item.name)}</span>
                ${item.id === currentId ? '<span class="equipped-pill">EQUIPPED</span>' : ""}
              </div>
              <div class="part-tag">${escapeHtml(item.tagline)}</div>
              <p class="part-desc">${escapeHtml(item.description)}</p>
            </button>`
    ).join("")}
        </div>
      </div>
    `;
  }
  attachDynamicPanelListeners(panel) {
    panel.querySelectorAll("[data-slot]").forEach((btn) => {
      const slot = btn.dataset.slot;
      const partId = btn.dataset.partId;
      if (!slot || !partId) return;
      btn.addEventListener("click", () => {
        this.blueprint[slot] = partId;
        this.hoveredPartDelta = null;
        this.previewBlueprintOverride = null;
        this.sound.playFoldClick();
        saveActiveBlueprint(this.blueprint);
        this.renderPartPanel();
        this.renderStats();
      });
      btn.addEventListener("mouseenter", () => {
        const currentStats = computeAerodynamics(this.blueprint);
        const testBp = { ...this.blueprint, [slot]: partId };
        const nextStats = computeAerodynamics(testBp);
        this.previewBlueprintOverride = testBp;
        this.hoveredPartDelta = {
          speed: nextStats.speed - currentStats.speed,
          agility: nextStats.agility - currentStats.agility,
          armor: nextStats.armor - currentStats.armor,
          firepower: nextStats.firepower - currentStats.firepower,
          boost: nextStats.boost - currentStats.boost
        };
        this.renderStats();
      });
      btn.addEventListener("mouseleave", () => {
        if (this.hoveredPartDelta || this.previewBlueprintOverride) {
          this.hoveredPartDelta = null;
          this.previewBlueprintOverride = null;
          this.renderStats();
        }
      });
    });
    panel.querySelectorAll("[data-pick-stock]").forEach((btn) => {
      const stockId = btn.dataset.pickStock;
      const stock = PAPER_STOCKS[stockId];
      if (!stock) return;
      btn.addEventListener("click", () => {
        this.blueprint.paperStock = stockId;
        this.blueprint.primaryColor = stock.defaultPrimary;
        this.blueprint.accentColor = stock.defaultAccent;
        this.previewBlueprintOverride = null;
        this.sound.playFoldClick();
        saveActiveBlueprint(this.blueprint);
        this.renderPartPanel();
        this.renderStats();
      });
      btn.addEventListener("mouseenter", () => {
        this.previewBlueprintOverride = {
          ...this.blueprint,
          paperStock: stockId,
          primaryColor: stock.defaultPrimary,
          accentColor: stock.defaultAccent
        };
      });
      btn.addEventListener("mouseleave", () => {
        this.previewBlueprintOverride = null;
      });
    });
    panel.querySelectorAll("[data-pick-decal]").forEach((btn) => {
      const decalId = btn.dataset.pickDecal;
      btn.addEventListener("click", () => {
        this.blueprint.decal = decalId;
        this.previewBlueprintOverride = null;
        this.sound.playFoldClick();
        saveActiveBlueprint(this.blueprint);
        this.renderPartPanel();
        this.renderStats();
      });
      btn.addEventListener("mouseenter", () => {
        this.previewBlueprintOverride = { ...this.blueprint, decal: decalId };
      });
      btn.addEventListener("mouseleave", () => {
        this.previewBlueprintOverride = null;
      });
    });
    const primaryInput = panel.querySelector("#color-primary");
    primaryInput?.addEventListener("input", () => {
      this.blueprint.primaryColor = primaryInput.value;
      saveActiveBlueprint(this.blueprint);
    });
    const accentInput = panel.querySelector("#color-accent");
    accentInput?.addEventListener("input", () => {
      this.blueprint.accentColor = accentInput.value;
      saveActiveBlueprint(this.blueprint);
    });
    panel.querySelectorAll("[data-load-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = PRESET_BLUEPRINTS.find((p) => p.id === btn.dataset.loadPreset);
        if (!preset) return;
        this.blueprint = { ...preset };
        this.sound.playFoldClick();
        this.syncInputsAndRender();
      });
    });
    panel.querySelectorAll("[data-load-saved]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = loadSavedBlueprints().find((b) => b.id === btn.dataset.loadSaved);
        if (!found) return;
        this.blueprint = { ...found };
        this.sound.playFoldClick();
        this.syncInputsAndRender();
      });
    });
    panel.querySelectorAll("[data-delete-saved]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.deleteSaved;
        if (!id) return;
        deleteBlueprintFromHangar(id);
        this.sound.playFoldClick();
        this.renderPartPanel();
      });
    });
    panel.querySelector("[data-save-current-inline]")?.addEventListener("click", () => {
      this.saveCurrentBlueprint();
    });
  }
  saveCurrentBlueprint() {
    this.sound.playPickup();
    if (this.blueprint.id.startsWith("preset-")) {
      this.blueprint.id = `bp-${Date.now().toString(36)}`;
    }
    saveBlueprintToHangar(this.blueprint);
    saveActiveBlueprint(this.blueprint);
    this.showToast(`Saved "${this.blueprint.name}" to Hangar`);
    if (this.activeTab === "hangar") this.renderPartPanel();
  }
  renderStats() {
    const stats = computeAerodynamics(this.blueprint);
    const shareInput = document.getElementById("share-code-input");
    if (shareInput && document.activeElement !== shareInput && !this.previewBlueprintOverride) {
      shareInput.value = encodeBlueprintCode(this.blueprint);
    }
    const profileEl = document.getElementById("stat-flight-profile");
    if (profileEl) profileEl.textContent = stats.flightProfile;
    const gradeEl = document.getElementById("stat-grade-badge");
    if (gradeEl) {
      gradeEl.textContent = `CLASS ${stats.grade} \xB7 ${stats.overall}`;
      gradeEl.className = `grade-badge grade-${stats.grade.toLowerCase()}`;
    }
    const barsEl = document.getElementById("stat-bars-container");
    if (barsEl) {
      const rows = [
        { key: "speed", label: "Top Speed", value: stats.speed, color: "#38bdf8" },
        { key: "agility", label: "Agility", value: stats.agility, color: "#34d399" },
        { key: "armor", label: "Armor HP", value: stats.armor, color: "#fbbf24" },
        { key: "firepower", label: "Firepower", value: stats.firepower, color: "#f43f5e" },
        { key: "boost", label: "Boost / Lift", value: stats.boost, color: "#a78bfa" }
      ];
      barsEl.innerHTML = rows.map((r) => {
        const delta = this.hoveredPartDelta?.[r.key] ?? 0;
        const deltaHtml = delta !== 0 ? `<span class="stat-delta ${delta > 0 ? "pos" : "neg"}">${delta > 0 ? `+${delta}` : delta}</span>` : "";
        return `
          <div class="stat-row">
            <div class="stat-meta">
              <span>${r.label}</span>
              <span><strong>${r.value}</strong> ${deltaHtml}</span>
            </div>
            <div class="stat-track">
              <div class="stat-fill" style="width:${r.value}%;background:${r.color}"></div>
            </div>
          </div>`;
      }).join("");
    }
    const physEl = document.getElementById("physics-readout");
    if (physEl) {
      physEl.innerHTML = `
        <span class="stat-pill"><strong>${Math.round(stats.maxSpeed)}</strong><em>kt</em></span>
        <span class="stat-pill"><strong>${stats.maxHp}</strong><em>HP</em></span>
        <span class="stat-pill"><strong>${stats.turnRate.toFixed(1)}</strong><em>rad/s</em></span>
        <span class="stat-pill"><strong>${Math.round(stats.stallResistance * 100)}%</strong><em>lift</em></span>
      `;
    }
    const radarSvg = document.getElementById("stat-radar-svg");
    if (radarSvg) {
      const cx = 86;
      const cy = 86;
      const maxR = 60;
      const pts = getRadarPolygonPoints(stats, cx, cy, maxR);
      const rings = [0.33, 0.66, 1].map((factor) => {
        const ringPts = Array.from({ length: 5 }, (_, i) => {
          const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
          return `${(cx + Math.cos(a) * maxR * factor).toFixed(1)},${(cy + Math.sin(a) * maxR * factor).toFixed(1)}`;
        }).join(" ");
        return `<polygon points="${ringPts}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>`;
      });
      const spokes = Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
        const x2 = cx + Math.cos(a) * maxR;
        const y2 = cy + Math.sin(a) * maxR;
        const lx = cx + Math.cos(a) * (maxR + 15);
        const ly = cy + Math.sin(a) * (maxR + 15);
        return `
          <line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(148,163,184,0.2)" stroke-width="1"/>
          <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#94a3b8" font-size="9" font-weight="700">${pts[i].label}</text>
        `;
      });
      const polyString = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      radarSvg.innerHTML = `
        ${rings.join("")}
        ${spokes.join("")}
        <polygon points="${polyString}" fill="rgba(56,189,248,0.26)" stroke="#38bdf8" stroke-width="2" />
        ${pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#e0f2fe" />`).join("")}
      `;
    }
  }
  startPreviewLoop() {
    const tick = () => {
      this.previewTime += 0.016;
      this.drawPreview();
      this.previewRaf = requestAnimationFrame(tick);
    };
    this.previewRaf = requestAnimationFrame(tick);
  }
  drawPreview() {
    const canvas = this.previewCanvas;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width || 480));
    const h = Math.max(180, Math.floor(rect.height || 260));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = this.previewCtx;
    ctx.save();
    ctx.scale(dpr, dpr);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, "#0f365c");
    bg.addColorStop(1, "#081b31");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += 24) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y < h; y += 24) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const bankWave = this.isDraggingPreview ? this.previewPitch : Math.sin(this.previewTime * 1.45) * 0.52 + this.previewPitch * 0.4;
    const floatY = Math.sin(this.previewTime * 2.1) * 5;
    const yaw = this.previewYaw + Math.sin(this.previewTime * 0.7) * 0.08;
    const activeBp = this.previewBlueprintOverride ?? this.blueprint;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5 + floatY);
    ctx.rotate(yaw);
    const scale = Math.min(w, h) / 108;
    renderPaperPlane(ctx, activeBp, {
      scale,
      bank: bankWave,
      boosting: true,
      showFoldLines: this.showFoldLines,
      showShadow: true,
      isPreview: true,
      time: this.previewTime
    });
    ctx.restore();
    if (this.showFoldLines) {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(22, h * 0.5);
      ctx.lineTo(w - 22, h * 0.5);
      ctx.moveTo(w * 0.5, 18);
      ctx.lineTo(w * 0.5, h - 26);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = this.previewBlueprintOverride ? "#fde047" : "rgba(186, 230, 253, 0.78)";
    ctx.font = "600 10px ui-monospace, monospace";
    const prefix = this.previewBlueprintOverride ? "PREVIEW // " : "SPEC // ";
    ctx.fillText(`${prefix}${activeBp.wing.toUpperCase()} \xB7 ${activeBp.weapon.toUpperCase()}`, 14, h - 14);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(186, 230, 253, 0.65)";
    ctx.fillText("DRAG TO BANK \xB7 DBL-CLICK RESET", w - 14, h - 14);
    ctx.restore();
  }
  showToast(msg, isError = false) {
    const el = document.getElementById("hangar-toast");
    if (!el) return;
    el.textContent = msg;
    el.className = `toast visible ${isError ? "toast-error" : ""}`;
    window.setTimeout(() => {
      el.classList.remove("visible");
    }, 2600);
  }
};
function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// src/main.ts
function bootstrap() {
  const settings = loadSettings();
  const sound = new SoundEngine(settings.muted);
  const initialBlueprint = loadActiveBlueprint() ?? createDefaultBlueprint();
  const hangarView = document.getElementById("hangar-view");
  const arenaView = document.getElementById("arena-view");
  const arenaCanvas = document.getElementById("arena-canvas");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameOverOverlay = document.getElementById("gameover-overlay");
  const muteBtn = document.getElementById("btn-toggle-mute");
  const mouseAimBtn = document.getElementById("btn-toggle-mouse");
  const arenaMuteBtn = document.getElementById("arena-btn-mute");
  const arenaMouseBtn = document.getElementById("arena-btn-mouse");
  const syncSettingsUi = () => {
    const muteLabel = settings.muted ? "\u{1F507} Audio Off" : "\u{1F50A} Audio On";
    muteBtn.textContent = muteLabel;
    muteBtn.setAttribute("aria-pressed", String(!settings.muted));
    arenaMuteBtn.textContent = settings.muted ? "\u{1F507}" : "\u{1F50A}";
    arenaMuteBtn.setAttribute("aria-pressed", String(!settings.muted));
    const mouseLabel = settings.mouseAim ? "\u{1F5B1} Mouse Aim: ON" : "\u2328 Keyboard Aim";
    mouseAimBtn.textContent = mouseLabel;
    mouseAimBtn.setAttribute("aria-pressed", String(settings.mouseAim));
    arenaMouseBtn.textContent = settings.mouseAim ? "\u{1F5B1} Mouse" : "\u2328 Keys";
    arenaMouseBtn.setAttribute("aria-pressed", String(settings.mouseAim));
    sound.setMuted(settings.muted);
    arena.setOptions({ mouseAim: settings.mouseAim, showFoldLines: settings.showFoldLines });
    saveSettings(settings);
  };
  let hangar;
  const arena = new DogfightArena(arenaCanvas, sound, {
    onHudUpdate: (hud) => updateArenaHud(hud),
    onGameOver: (res) => {
      recordScore({
        planeName: res.planeName,
        score: res.score,
        wave: res.wave,
        kills: res.kills,
        grade: res.grade
      });
      hangar.refreshLeaderboard();
      const summary = document.getElementById("gameover-summary");
      if (summary) {
        summary.innerHTML = `
          <div class="go-stat"><span>Score</span><strong>${res.score.toLocaleString()}</strong></div>
          <div class="go-stat"><span>Wave Reached</span><strong>Wave ${res.wave}</strong></div>
          <div class="go-stat"><span>Bogies Folded</span><strong>${res.kills}</strong></div>
          <div class="go-stat"><span>Airframe</span><strong>${res.planeName} (${res.grade})</strong></div>
        `;
      }
      gameOverOverlay.classList.remove("hidden");
    }
  });
  const launchSortie = (bp) => {
    hangar.stopPreview();
    hangarView.classList.add("hidden");
    arenaView.classList.remove("hidden");
    pauseOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    arena.setOptions({ mouseAim: settings.mouseAim, showFoldLines: settings.showFoldLines });
    arena.start(bp);
  };
  const returnToHangar = () => {
    arena.stop();
    arenaView.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    hangarView.classList.remove("hidden");
    hangar.refreshLeaderboard();
    hangar.resumePreview();
  };
  hangar = new HangarController(initialBlueprint, sound, settings.showFoldLines, {
    onLaunch: launchSortie,
    onShowFoldLinesChange: (show) => {
      settings.showFoldLines = show;
      syncSettingsUi();
    }
  });
  syncSettingsUi();
  const toggleMute = () => {
    settings.muted = !settings.muted;
    syncSettingsUi();
    if (!settings.muted) sound.playFoldClick();
  };
  const toggleMouseAim = () => {
    settings.mouseAim = !settings.mouseAim;
    syncSettingsUi();
    sound.playFoldClick();
  };
  muteBtn.addEventListener("click", toggleMute);
  arenaMuteBtn.addEventListener("click", toggleMute);
  mouseAimBtn.addEventListener("click", toggleMouseAim);
  arenaMouseBtn.addEventListener("click", toggleMouseAim);
  document.getElementById("arena-btn-pause")?.addEventListener("click", () => {
    const isPaused = arena.togglePause();
    pauseOverlay.classList.toggle("hidden", !isPaused);
  });
  document.getElementById("btn-resume")?.addEventListener("click", () => {
    arena.setPaused(false);
    pauseOverlay.classList.add("hidden");
  });
  document.getElementById("btn-restart-sortie")?.addEventListener("click", () => {
    launchSortie(hangar.getBlueprint());
  });
  document.getElementById("btn-gameover-retry")?.addEventListener("click", () => {
    launchSortie(hangar.getBlueprint());
  });
  document.getElementById("btn-pause-hangar")?.addEventListener("click", returnToHangar);
  document.getElementById("btn-gameover-hangar")?.addEventListener("click", returnToHangar);
  window.addEventListener("keydown", (e) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
    if ((e.code === "KeyP" || e.code === "Escape") && arena.isRunning()) {
      const isPaused = arena.togglePause();
      pauseOverlay.classList.toggle("hidden", !isPaused);
    } else if (e.code === "KeyM") {
      toggleMute();
    } else if (e.code === "KeyR" && !gameOverOverlay.classList.contains("hidden")) {
      launchSortie(hangar.getBlueprint());
    }
  });
}
function updateArenaHud(hud) {
  const hpFill = document.getElementById("hud-hp-fill");
  const hpText = document.getElementById("hud-hp-text");
  if (hpFill && hpText) {
    const pct = Math.max(0, Math.min(100, hud.hp / Math.max(1, hud.maxHp) * 100));
    hpFill.style.width = `${pct.toFixed(1)}%`;
    hpFill.style.background = pct < 30 ? "#ef4444" : pct < 60 ? "#f59e0b" : "#22c55e";
    hpText.textContent = `${hud.hp}/${hud.maxHp}`;
  }
  const boostFill = document.getElementById("hud-boost-fill");
  const boostText = document.getElementById("hud-boost-text");
  if (boostFill && boostText) {
    boostFill.style.width = `${hud.energy}%`;
    boostText.textContent = hud.overchargeTimer > 0 ? `OVERCHARGE ${hud.overchargeTimer.toFixed(1)}s` : `${hud.energy}%`;
  }
  const evadeEl = document.getElementById("hud-evade-status");
  if (evadeEl) {
    evadeEl.textContent = hud.evadeReadyRatio >= 0.99 ? "E: ROLL READY" : `E: ${Math.round(hud.evadeReadyRatio * 100)}%`;
    evadeEl.classList.toggle("ready", hud.evadeReadyRatio >= 0.99);
  }
  const scoreEl = document.getElementById("hud-score");
  if (scoreEl) scoreEl.textContent = hud.score.toLocaleString();
  const waveEl = document.getElementById("hud-wave");
  if (waveEl) waveEl.textContent = `WAVE ${hud.wave} \xB7 ${hud.enemiesRemaining} BOGIES`;
  const comboEl = document.getElementById("hud-combo");
  if (comboEl) {
    comboEl.textContent = hud.combo > 1 ? `x${hud.combo} COMBO` : "";
    comboEl.classList.toggle("active", hud.combo > 1);
  }
  const buffsEl = document.getElementById("hud-buffs");
  if (buffsEl) {
    const tags = [];
    if (hud.spreadShotTimer > 0) tags.push(`<span class="buff-pill buff-spread">SPREAD ${hud.spreadShotTimer.toFixed(1)}s</span>`);
    if (hud.overchargeTimer > 0) tags.push(`<span class="buff-pill buff-boost">TURBO ${hud.overchargeTimer.toFixed(1)}s</span>`);
    if (hud.inThermal) tags.push(`<span class="buff-pill buff-thermal">UPDRAFT +LIFT</span>`);
    buffsEl.innerHTML = tags.join("");
  }
  const windArrow = document.getElementById("hud-wind-arrow");
  if (windArrow) {
    windArrow.style.transform = `rotate(${hud.windAngle * 180 / Math.PI}deg)`;
  }
  const windSpeed = document.getElementById("hud-wind-speed");
  if (windSpeed) {
    windSpeed.textContent = `${Math.round(hud.windStrength)} kt`;
  }
  const bossBar = document.getElementById("hud-boss-bar");
  if (bossBar) {
    if (hud.boss) {
      bossBar.classList.remove("hidden");
      const nameEl = document.getElementById("hud-boss-name");
      const fillEl = document.getElementById("hud-boss-fill");
      if (nameEl) nameEl.textContent = `${hud.boss.name} \xB7 PHASE ${hud.boss.phase}`;
      if (fillEl) fillEl.style.width = `${(hud.boss.hp / Math.max(1, hud.boss.maxHp) * 100).toFixed(1)}%`;
    } else {
      bossBar.classList.add("hidden");
    }
  }
  const bannerEl = document.getElementById("hud-wave-banner");
  if (bannerEl) {
    if (hud.waveBanner && hud.waveBannerAlpha > 0.01) {
      bannerEl.textContent = hud.waveBanner;
      bannerEl.style.opacity = hud.waveBannerAlpha.toFixed(3);
      bannerEl.classList.remove("hidden");
    } else {
      bannerEl.style.opacity = "0";
      bannerEl.classList.add("hidden");
    }
  }
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
//# sourceMappingURL=app.js.map
