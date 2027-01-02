// src/audio.ts
var SoundEngine = class {
  constructor(muted = false) {
    this.ctx = null;
    this.lastBoostTime = 0;
    this.lastWarningTime = 0;
    this.lastRwrTime = 0;
    // Continuous AIM-9 Sidewinder IR seeker tone nodes
    this.seekerOsc1 = null;
    this.seekerOsc2 = null;
    this.seekerGain = null;
    this.muted = muted;
  }
  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopContinuous();
    }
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
  stopContinuous() {
    if (this.seekerGain && this.ctx) {
      try {
        this.seekerGain.gain.setTargetAtTime(1e-4, this.ctx.currentTime, 0.03);
      } catch {
      }
    }
  }
  /**
   * Synthesizes authentic AIM-9 Sidewinder IR seeker audio:
   * - searching: faint low raspy growl (~135 Hz)
   * - locking: rising urgent harmonic growl (220 Hz -> 680 Hz)
   * - locked: piercing high-pitched lock tone (~980 Hz dual-harmonic)
   */
  updateSeekerTone(state, lockProgress, active) {
    if (!active || this.muted || state === "idle") {
      this.stopContinuous();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running") return;
    if (!this.seekerOsc1 || !this.seekerOsc2 || !this.seekerGain) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc1.type = "sawtooth";
      osc2.type = "square";
      filter.type = "bandpass";
      filter.frequency.value = 900;
      filter.Q.value = 2.4;
      gain.gain.value = 1e-4;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      this.seekerOsc1 = osc1;
      this.seekerOsc2 = osc2;
      this.seekerGain = gain;
    }
    const now = ctx.currentTime;
    if (state === "locked") {
      this.seekerOsc1.frequency.setTargetAtTime(985, now, 0.025);
      this.seekerOsc2.frequency.setTargetAtTime(1480, now, 0.025);
      this.seekerGain.gain.setTargetAtTime(0.038, now, 0.03);
    } else if (state === "locking") {
      const baseFreq = 210 + lockProgress * 520;
      this.seekerOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.seekerOsc2.frequency.setTargetAtTime(baseFreq * 1.49, now, 0.04);
      this.seekerGain.gain.setTargetAtTime(0.026 + lockProgress * 0.012, now, 0.04);
    } else {
      const wobble = 132 + Math.sin(now * 26) * 14;
      this.seekerOsc1.frequency.setTargetAtTime(wobble, now, 0.05);
      this.seekerOsc2.frequency.setTargetAtTime(wobble * 1.5, now, 0.05);
      this.seekerGain.gain.setTargetAtTime(8e-3, now, 0.06);
    }
  }
  playFox2Launch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(0.46, 1350, 0.14);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.24);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.45);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.46);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }
  playFlarePop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(0.16, 2600, 0.09);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }
  playMissileWarningBeep() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastRwrTime < 0.38) return;
    this.lastRwrTime = now;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.setValueAtTime(880, now + 0.085);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.17);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
  playCockpitWarning(kind) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastWarningTime < 0.52) return;
    this.lastWarningTime = now;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === "pullup" ? "sawtooth" : "triangle";
    const f1 = kind === "pullup" ? 920 : kind === "stall" ? 540 : 720;
    const f2 = kind === "pullup" ? 1240 : kind === "stall" ? 420 : 620;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.linearRampToValueAtTime(f2, now + 0.14);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }
  playSplashConfirm() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [660, 990];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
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
    this.playNoiseBurst(0.16, 320, 0.06);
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

// src/controls.ts
var CONTROL_ACTION_LIST = [
  { action: "pitchDown", label: "Pitch Nose Down", category: "Flight Surfaces", description: "Manual elevator override down" },
  { action: "pitchUp", label: "Pitch Nose Up", category: "Flight Surfaces", description: "Manual elevator override up (pull Gs)" },
  { action: "rollLeft", label: "Roll Left", category: "Flight Surfaces", description: "Bank left wing down (ailerons)" },
  { action: "rollRight", label: "Roll Right", category: "Flight Surfaces", description: "Bank right wing down (ailerons)" },
  { action: "yawLeft", label: "Rudder Left", category: "Flight Surfaces", description: "Yaw nose left" },
  { action: "yawRight", label: "Rudder Right", category: "Flight Surfaces", description: "Yaw nose right" },
  { action: "throttleUp", label: "Throttle Up / WEP", category: "Propulsion", description: "Increase thrust (hold at 100% for afterburner)" },
  { action: "throttleDown", label: "Throttle Down / Airbrake", category: "Propulsion", description: "Reduce thrust to slow for tight turns" },
  { action: "fireCannon", label: "Fire Nose Cannon", category: "Weapons & Countermeasures", description: "Primary gun (also Left Mouse Button)" },
  { action: "launchMissile", label: "Launch Air-to-Air Missile", category: "Weapons & Countermeasures", description: "Fire locked Fox-1/2/3 missile (also Right Click)" },
  { action: "cycleMissile", label: "Cycle Missile Type", category: "Weapons & Countermeasures", description: "Switch AIM-9X / AIM-120C / AIM-7M" },
  { action: "deployCountermeasures", label: "Deploy Flares & Chaff", category: "Weapons & Countermeasures", description: "Eject IR flares + radar chaff bundle" },
  { action: "toggleCamera", label: "Switch Chase / Cockpit", category: "View & Systems", description: "Toggle 3D Chase Cam and DCS Glass Cockpit" },
  { action: "toggleAimMode", label: "Switch Mouse / Stick Aim", category: "View & Systems", description: "Toggle War Thunder Mouse Aim vs Manual Stick" },
  { action: "pause", label: "Pause Sortie", category: "View & Systems", description: "Pause flight and open tactical menu" }
];
var DEFAULT_CONTROL_BINDINGS = {
  pitchDown: "KeyW",
  pitchUp: "KeyS",
  rollLeft: "KeyA",
  rollRight: "KeyD",
  yawLeft: "KeyQ",
  yawRight: "KeyE",
  throttleUp: "ShiftLeft",
  throttleDown: "ControlLeft",
  fireCannon: "Space",
  launchMissile: "KeyF",
  cycleMissile: "KeyR",
  deployCountermeasures: "KeyX",
  toggleCamera: "KeyC",
  toggleAimMode: "KeyV",
  pause: "KeyP"
};
function createDefaultControlBindings() {
  return { ...DEFAULT_CONTROL_BINDINGS };
}
function sanitizeControlBindings(raw) {
  const base = createDefaultControlBindings();
  if (!raw || typeof raw !== "object") return base;
  const record = raw;
  for (const key of Object.keys(base)) {
    const val = record[key];
    if (typeof val === "string" && val.trim().length > 0 && val.length <= 24) {
      base[key] = val.trim();
    }
  }
  return base;
}
function rebindControlAction(bindings, action, newCode) {
  const next = { ...bindings };
  const prevCode = bindings[action];
  let swappedWith = null;
  for (const other of Object.keys(next)) {
    if (other !== action && next[other] === newCode) {
      next[other] = prevCode;
      swappedWith = other;
      break;
    }
  }
  next[action] = newCode;
  return { bindings: next, swappedWith };
}
function formatKeyCodeLabel(code) {
  if (!code) return "?";
  if (code.startsWith("Key") && code.length === 4) return code.slice(3);
  if (code.startsWith("Digit") && code.length === 6) return code.slice(5);
  switch (code) {
    case "Space":
      return "SPACE";
    case "ShiftLeft":
    case "ShiftRight":
      return "SHIFT";
    case "ControlLeft":
    case "ControlRight":
      return "CTRL";
    case "AltLeft":
    case "AltRight":
      return "ALT";
    case "ArrowUp":
      return "UP";
    case "ArrowDown":
      return "DOWN";
    case "ArrowLeft":
      return "LEFT";
    case "ArrowRight":
      return "RIGHT";
    case "Tab":
      return "TAB";
    case "Backquote":
      return "`";
    case "BracketLeft":
      return "[";
    case "BracketRight":
      return "]";
    default:
      return code.replace(/^Numpad/, "NUM ").toUpperCase();
  }
}
function matchesBinding(code, bindingCode) {
  if (code === bindingCode) return true;
  if (bindingCode === "ShiftLeft" && code === "ShiftRight") return true;
  if (bindingCode === "ControlLeft" && code === "ControlRight") return true;
  if (bindingCode === "AltLeft" && code === "AltRight") return true;
  return false;
}
function isActionPressed(keys, bindings, action) {
  const code = bindings[action];
  if (keys.has(code)) return true;
  if (code === "ShiftLeft" && keys.has("ShiftRight")) return true;
  if (code === "ControlLeft" && keys.has("ControlRight")) return true;
  if (code === "AltLeft" && keys.has("AltRight")) return true;
  return false;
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

// src/engine/physics.ts
function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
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

// src/engine/flight3d.ts
var METERS_TO_FEET = 3.28084;
var MS_TO_KNOTS = 1.94384;
var GRAVITY_MS2 = 9.81;
var MAX_ALTITUDE_M = 7620;
var MIN_ALTITUDE_M = 16;
function clamp2(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function vec3(x, y, z) {
  return { x, y, z };
}
function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
function scale3(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}
function dot3(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
function cross3(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}
function len3(v) {
  return Math.hypot(v.x, v.y, v.z);
}
function normalize3(v) {
  const l = len3(v);
  if (l < 1e-6) return { x: 0, y: 0, z: 1 };
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
function computeBasisFromEuler(yaw, pitch, roll) {
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const sr = Math.sin(roll);
  const cr = Math.cos(roll);
  const forward = {
    x: sy * cp,
    y: sp,
    z: cy * cp
  };
  const r0 = {
    x: cy,
    y: 0,
    z: -sy
  };
  const u0 = {
    x: -sp * sy,
    y: cp,
    z: -sp * cy
  };
  const right = {
    x: r0.x * cr - u0.x * sr,
    y: r0.y * cr - u0.y * sr,
    z: r0.z * cr - u0.z * sr
  };
  const up = {
    x: u0.x * cr + r0.x * sr,
    y: u0.y * cr + r0.y * sr,
    z: u0.z * cr + r0.z * sr
  };
  return { right, up, forward };
}
function worldToCamera(point, camPos, camBasis) {
  const dx = point.x - camPos.x;
  const dy = point.y - camPos.y;
  const dz = point.z - camPos.z;
  return {
    x: dx * camBasis.right.x + dy * camBasis.right.y + dz * camBasis.right.z,
    y: dx * camBasis.up.x + dy * camBasis.up.y + dz * camBasis.up.z,
    z: dx * camBasis.forward.x + dy * camBasis.forward.y + dz * camBasis.forward.z
  };
}
function projectPoint3D(worldPos, camPos, camBasis, width, height, fovRad = 68 * Math.PI / 180, nearZ = 1.2) {
  const cam = worldToCamera(worldPos, camPos, camBasis);
  if (cam.z <= nearZ) {
    return { x: width * 0.5, y: height * 0.5, z: cam.z, scale: 0, visible: false };
  }
  const focal = height * 0.5 / Math.tan(fovRad * 0.5);
  const scale = focal / cam.z;
  return {
    x: width * 0.5 + cam.x * scale,
    y: height * 0.5 - cam.y * scale,
    z: cam.z,
    scale,
    visible: true
  };
}
function clipSegmentToNearPlane(a, b, nearZ = 1.5) {
  if (a.z < nearZ && b.z < nearZ) return null;
  if (a.z >= nearZ && b.z >= nearZ) return [a, b];
  const t = (nearZ - a.z) / (b.z - a.z);
  const hit = {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: nearZ
  };
  return a.z < nearZ ? [hit, b] : [a, hit];
}
function projectCameraPoint(cam, width, height, fovRad = 68 * Math.PI / 180) {
  const focal = height * 0.5 / Math.tan(fovRad * 0.5);
  const scale = focal / Math.max(0.1, cam.z);
  return {
    x: width * 0.5 + cam.x * scale,
    y: height * 0.5 - cam.y * scale,
    scale
  };
}
function speedOfSoundAtAltitude(altMeters) {
  return Math.max(295, 340.3 - 4e-3 * clamp2(altMeters, 0, 11e3));
}
function deriveFlight3DConfig(bp, stats) {
  const speedRatio = (stats.speed - 20) / 79;
  const agilityRatio = (stats.agility - 20) / 79;
  const boostRatio = (stats.boost - 20) / 79;
  const maxMilitarySpeedMs = 205 + speedRatio * 95;
  const wepBonusSpeedMs = 48 + boostRatio * 55 + (stats.boostThrust - 200) * 0.22;
  const cruiseSpeedMs = maxMilitarySpeedMs * 0.72;
  const stallSpeedMs = clamp2(82 - (stats.stallResistance - 0.55) * 58, 52, 86);
  const tailPitchBonus = bp.tail === "canard-delta" ? 0.24 : bp.tail === "clip-agile" ? 0.14 : bp.tail === "twin-vtail" ? 0.08 : 0;
  const tailRollBonus = bp.tail === "clip-agile" ? 0.45 : bp.tail === "twin-vtail" ? 0.24 : bp.tail === "canard-delta" ? 0.18 : 0;
  const pitchRateRad = clamp2(1.05 + agilityRatio * 0.72 + tailPitchBonus, 0.95, 2.05);
  const rollRateRad = clamp2(2.1 + agilityRatio * 1.35 + tailRollBonus, 1.9, 4.1);
  const yawRateRad = clamp2(0.55 + agilityRatio * 0.35, 0.48, 1.05);
  const maxTurnG = clamp2(6.2 + agilityRatio * 3.8 + (bp.wing === "forward-raptor" ? 0.7 : 0), 6, 10.8);
  const maxThrustAccel = 26 + boostRatio * 16 + speedRatio * 8;
  const wepThrustAccel = maxThrustAccel * 1.62 + (stats.boostThrust - 210) * 0.08;
  const dragCoeff = maxThrustAccel / (maxMilitarySpeedMs * maxMilitarySpeedMs);
  const afterburnerBurnRate = clamp2(stats.boostDrain * 0.34, 8, 22);
  const afterburnerRegenRate = clamp2(stats.energyRegen * 0.42, 7, 18);
  const noseRadarBonus = bp.nose === "needle-supersonic" ? 1400 : bp.nose === "twin-intake" ? 950 : bp.nose === "paperclip-heavy" ? 450 : 0;
  const radarRangeM = 4600 + noseRadarBonus;
  const seekerRangeM = 2800 + noseRadarBonus * 0.5;
  const wingHardpointBonus = bp.wing === "stealth-diamond" || bp.wing === "tomcat-sweep" ? 2 : 0;
  const noseHardpointBonus = bp.nose === "twin-intake" ? 1 : 0;
  const baseMissiles = bp.weapon === "rubber-homing" ? 7 : bp.weapon === "confetti-flak" ? 4 : 5;
  const missileCapacity = baseMissiles + wingHardpointBonus + noseHardpointBonus;
  const flareCapacity = bp.tail === "high-t" || bp.wing === "wide-glider" ? 18 : 14;
  const muzzleVelocityMs = bp.weapon === "laser-beam" ? 1350 : bp.weapon === "staple-twin" ? 920 : bp.weapon === "confetti-flak" ? 740 : 780;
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
    hitboxRadiusM: clamp2(stats.hitboxRadius * 0.65, 7.5, 14)
  };
}
function createInitialAircraftState(config, altitudeM = 1380) {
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
    gLoad: 1,
    aoaDeg: 2.2,
    climbRateFpm: 0,
    stalling: false,
    pullUpWarning: false,
    overGWarning: false,
    pitchRate: 0,
    rollRate: 0
  };
}
function stepAircraftFlight3D(state, input, config, dt) {
  const safeDt = clamp2(dt, 1e-3, 0.05);
  let throttle = clamp2(state.throttle + input.throttleDelta * safeDt * 0.75, 0.05, 1);
  let afterburnerFuel = state.afterburnerFuel;
  let wepActive = false;
  if (input.wepRequested && afterburnerFuel > 1.5) {
    wepActive = true;
    throttle = 1.1;
    afterburnerFuel = Math.max(0, afterburnerFuel - config.afterburnerBurnRate * safeDt);
  } else {
    afterburnerFuel = Math.min(100, afterburnerFuel + config.afterburnerRegenRate * safeDt);
  }
  const speedRatio = clamp2((state.speed - config.stallSpeedMs * 0.6) / (config.cruiseSpeedMs - config.stallSpeedMs * 0.6), 0.25, 1.2);
  const controlAuthority = clamp2(speedRatio, 0.28, 1.05);
  const targetRollRate = clamp2(input.rollInput, -1, 1) * config.rollRateRad * controlAuthority;
  const targetPitchRate = clamp2(input.pitchInput, -1, 1) * config.pitchRateRad * controlAuthority;
  const rollRate = state.rollRate + (targetRollRate - state.rollRate) * Math.min(1, safeDt * 10);
  let pitchRate = state.pitchRate + (targetPitchRate - state.pitchRate) * Math.min(1, safeDt * 8.5);
  let roll = wrapAngle(state.roll + rollRate * safeDt);
  let pitch = state.pitch;
  let yaw = state.yaw;
  const cosRoll = Math.cos(roll);
  const sinRoll = Math.sin(roll);
  const bankTurnRate = clamp2(Math.sin(roll) * (GRAVITY_MS2 * 1.45) / Math.max(70, state.speed), -1.15, 1.15);
  const pullTurnYawRate = pitchRate * sinRoll * 1.08;
  const rudderYawRate = clamp2(input.yawInput, -1, 1) * config.yawRateRad * controlAuthority;
  const worldPitchRate = pitchRate * cosRoll;
  const worldYawRate = pullTurnYawRate + bankTurnRate * 0.62 + rudderYawRate;
  pitch += worldPitchRate * safeDt;
  yaw = wrapAngle(yaw + worldYawRate * safeDt);
  const stalling = state.speed < config.stallSpeedMs;
  if (stalling) {
    const stallDrop = (config.stallSpeedMs - state.speed) / Math.max(1, config.stallSpeedMs);
    pitch += (-0.34 - pitch) * Math.min(1, safeDt * (1.2 + stallDrop * 2.5));
    pitchRate = Math.min(pitchRate, 0);
  }
  pitch = clamp2(pitch, -1.36, 1.36);
  const turnAngVel = Math.hypot(pitchRate, worldYawRate * Math.cos(pitch));
  const rawG = Math.cos(pitch) * Math.cos(roll) + state.speed * turnAngVel * Math.sign(pitchRate || 1) / GRAVITY_MS2;
  const targetG = clamp2(rawG, -3.2, config.maxTurnG);
  const gLoad = state.gLoad + (targetG - state.gLoad) * Math.min(1, safeDt * 9);
  const altRatio = clamp2(state.pos.y / MAX_ALTITUDE_M, 0, 1);
  const airDensity = 1 - altRatio * 0.42;
  const thrustAccel = wepActive ? config.wepThrustAccel * (0.72 + 0.28 * airDensity) : throttle * config.maxThrustAccel * (0.75 + 0.25 * airDensity);
  const parasiticDrag = config.dragCoeff * state.speed * state.speed * (0.65 + 0.35 * airDensity);
  const excessG = Math.max(0, Math.abs(gLoad) - 1.15);
  const inducedDrag = excessG * excessG * 0.85;
  const gravityAccel = -GRAVITY_MS2 * 2.85 * Math.sin(pitch);
  const maxSpeedCap = config.maxMilitarySpeedMs + (wepActive ? config.wepBonusSpeedMs : config.wepBonusSpeedMs * 0.35);
  let speed = state.speed + (thrustAccel - parasiticDrag - inducedDrag + gravityAccel) * safeDt;
  speed = clamp2(speed, config.stallSpeedMs * 0.58, maxSpeedCap * 1.18);
  const basis = computeBasisFromEuler(yaw, pitch, roll);
  const vel = scale3(basis.forward, speed);
  let nextX = state.pos.x + vel.x * safeDt;
  let nextY = state.pos.y + vel.y * safeDt;
  let nextZ = state.pos.z + vel.z * safeDt;
  if (nextY > MAX_ALTITUDE_M) {
    nextY = MAX_ALTITUDE_M;
    if (pitch > 0) pitch *= 0.9;
  }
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
  const aoaDeg = clamp2(
    2 + pitchRate * 7.5 + (stalling ? 11.5 : Math.max(0, (config.cruiseSpeedMs - speed) * 0.05)),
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
function computeRadarContact(playerPos, playerYaw, targetId, targetPos, radarRangeM) {
  const dx = targetPos.x - playerPos.x;
  const dz = targetPos.z - playerPos.z;
  const rangeM = Math.hypot(dx, dz);
  const worldBearing = Math.atan2(dx, dz);
  const relBearingRad = wrapAngle(worldBearing - playerYaw);
  const normR = Math.min(1, rangeM / Math.max(1, radarRangeM));
  const relX = Math.sin(relBearingRad) * normR;
  const relY = -Math.cos(relBearingRad) * normR;
  const altDiffFt = (targetPos.y - playerPos.y) * METERS_TO_FEET;
  const altRelation = altDiffFt > 350 ? "high" : altDiffFt < -350 ? "low" : "level";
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
function computeLeadInterceptPoint3D(shooterPos, shooterVel, targetPos, targetVel, muzzleVelocityMs) {
  const relVel = sub3(targetVel, shooterVel);
  let dist = dist3(shooterPos, targetPos);
  let t = clamp2(dist / Math.max(120, muzzleVelocityMs), 0, 2.2);
  for (let i = 0; i < 2; i++) {
    const predicted = add3(targetPos, scale3(relVel, t));
    dist = dist3(shooterPos, predicted);
    t = clamp2(dist / Math.max(120, muzzleVelocityMs), 0, 2.2);
  }
  return add3(targetPos, scale3(relVel, t));
}
function updateSeekerLock(playerPos, playerForward, candidates, currentTargetId, currentLockProgress, dt, seekerRangeM = 3e3, seekerConeRad = 12.5 * Math.PI / 180, lockTimeSec = 1.15) {
  let bestId = null;
  let bestAngle = seekerConeRad;
  for (const c of candidates) {
    const rel = sub3(c.pos, playerPos);
    const d = len3(rel);
    if (d < 45 || d > seekerRangeM) continue;
    const dir = scale3(rel, 1 / d);
    const cosAng = clamp2(dot3(playerForward, dir), -1, 1);
    const ang = Math.acos(cosAng);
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
      state: candidates.length > 0 ? "searching" : "idle",
      offBoresightRad: Math.PI
    };
  }
  const sameTarget = bestId === currentTargetId;
  const baseProgress = sameTarget ? currentLockProgress : 0;
  const centerBonus = 1 + (1 - clamp2(bestAngle / seekerConeRad, 0, 1)) * 0.35;
  const nextProgress = clamp2(baseProgress + dt / Math.max(0.2, lockTimeSec) * centerBonus, 0, 1);
  return {
    targetId: bestId,
    lockProgress: nextProgress,
    state: nextProgress >= 0.999 ? "locked" : "locking",
    offBoresightRad: bestAngle
  };
}
function evaluateMissileFlareSpoof(missilePos, missileVel, targetPos, flares, spoofRadiusM = 240, seekerFovCos = Math.cos(68 * Math.PI / 180)) {
  if (flares.length === 0) return null;
  const missileDir = normalize3(missileVel);
  const distToTarget = dist3(missilePos, targetPos);
  let bestFlare = null;
  let bestScore = 0;
  for (const flare of flares) {
    if (flare.life <= 0 || flare.heatSignature <= 0.15) continue;
    const toFlare = sub3(flare.pos, missilePos);
    const flareDist = len3(toFlare);
    if (flareDist > spoofRadiusM || flareDist < 2) continue;
    const cosAng = dot3(missileDir, scale3(toFlare, 1 / flareDist));
    if (cosAng < seekerFovCos) continue;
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
function yawToHeadingDeg(yawRad) {
  const deg = yawRad * 180 / Math.PI % 360;
  return (deg + 360) % 360;
}
function computeVirtualInstructorInputs(basis, desiredWorldDir, currentRoll, sensitivity = 1) {
  const dir = normalize3(desiredWorldDir);
  const gain = clamp2(sensitivity, 0.4, 2.2);
  const errRight = dot3(dir, basis.right);
  const errUp = dot3(dir, basis.up);
  const errForward = dot3(dir, basis.forward);
  const angleOff = Math.acos(clamp2(errForward, -1, 1));
  if (angleOff < 0.065) {
    return {
      pitchInput: clamp2(errUp * 10.5 * gain, -1, 1),
      rollInput: clamp2(-currentRoll * 1.9 + errRight * 2.6 * gain, -1, 1),
      yawInput: clamp2(errRight * 6.5 * gain, -1, 1)
    };
  }
  const worldHorizRight = normalize3({ x: basis.forward.z, y: 0, z: -basis.forward.x });
  const horizOffset = dot3(dir, worldHorizRight);
  const vertOffset = dir.y - basis.forward.y;
  const targetBank = clamp2(horizOffset * (2.65 + Math.min(1.1, angleOff * 0.9)), -1.32, 1.32);
  const rollErr = wrapAngle(targetBank - currentRoll);
  const liftPull = errUp * 4.4 * gain + (Math.abs(horizOffset) > 0.25 && vertOffset > -0.25 ? Math.abs(horizOffset) * 0.35 : 0);
  return {
    pitchInput: clamp2(liftPull, -1, 1),
    rollInput: clamp2(rollErr * 2.85 * gain, -1, 1),
    yawInput: clamp2(errRight * 2.1 * gain, -0.85, 0.85)
  };
}

// src/engine/missiles.ts
var MISSILE_SPECS = {
  aim9x: {
    id: "aim9x",
    code: "AIM-9X",
    name: "AIM-9X Sidewinder",
    foxCall: "FOX 2",
    guidance: "ir",
    guidanceLabel: "IR ALL-ASPECT",
    maxRangeM: 3400,
    noEscapeRangeM: 1850,
    minRangeM: 180,
    seekerConeDeg: 18,
    lockTimeSec: 0.95,
    boostDurationSec: 2.4,
    boostAccelMs2: 340,
    sustainDurationSec: 0,
    sustainAccelMs2: 0,
    maxSpeedMs: 850,
    // ~Mach 2.5
    minManeuverSpeedMs: 145,
    dragCoeff: 22e-5,
    maxLoadG: 35,
    navGainN: 4.2,
    proximityFuzeM: 22,
    damage: 115,
    flareSusceptibility: 0.95,
    chaffSusceptibility: 0,
    loftAngleRad: 0,
    pitbullRangeM: 3400,
    maxLifetimeSec: 9.5,
    bodyLengthM: 3,
    bodyColor: "#f1f5f9",
    noseColor: "#1e293b",
    finColor: "#334155",
    smokeColor: "rgba(241, 245, 249, 0.72)",
    flameColor: "#fb923c"
  },
  aim120c: {
    id: "aim120c",
    code: "AIM-120C",
    name: "AIM-120C AMRAAM",
    foxCall: "FOX 3",
    guidance: "arh",
    guidanceLabel: "ACTIVE RADAR (BVR)",
    maxRangeM: 6400,
    noEscapeRangeM: 3300,
    minRangeM: 420,
    seekerConeDeg: 14,
    lockTimeSec: 1.25,
    boostDurationSec: 2.1,
    boostAccelMs2: 390,
    sustainDurationSec: 4,
    sustainAccelMs2: 115,
    maxSpeedMs: 1220,
    // ~Mach 3.6
    minManeuverSpeedMs: 175,
    dragCoeff: 14e-5,
    maxLoadG: 30,
    navGainN: 4.5,
    proximityFuzeM: 26,
    damage: 138,
    flareSusceptibility: 0,
    // Radar missile ignores thermal flares!
    chaffSusceptibility: 0.65,
    loftAngleRad: 0.24,
    pitbullRangeM: 1800,
    maxLifetimeSec: 14,
    bodyLengthM: 3.7,
    bodyColor: "#e2e8f0",
    noseColor: "#f8fafc",
    finColor: "#475569",
    smokeColor: "rgba(226, 232, 240, 0.65)",
    flameColor: "#fde047"
  },
  aim7m: {
    id: "aim7m",
    code: "AIM-7M",
    name: "AIM-7M Sparrow",
    foxCall: "FOX 1",
    guidance: "sarh",
    guidanceLabel: "SEMI-ACTIVE RADAR",
    maxRangeM: 5200,
    noEscapeRangeM: 2500,
    minRangeM: 340,
    seekerConeDeg: 12,
    lockTimeSec: 1.15,
    boostDurationSec: 2.6,
    boostAccelMs2: 360,
    sustainDurationSec: 2.8,
    sustainAccelMs2: 95,
    maxSpeedMs: 1120,
    // ~Mach 3.3
    minManeuverSpeedMs: 165,
    dragCoeff: 17e-5,
    maxLoadG: 22,
    navGainN: 3.8,
    proximityFuzeM: 25,
    damage: 128,
    flareSusceptibility: 0,
    chaffSusceptibility: 0.85,
    loftAngleRad: 0.14,
    pitbullRangeM: 0,
    maxLifetimeSec: 12,
    bodyLengthM: 3.6,
    bodyColor: "#cbd5e1",
    noseColor: "#ffffff",
    finColor: "#1e293b",
    smokeColor: "rgba(248, 250, 252, 0.82)",
    flameColor: "#f97316"
  }
};
var MISSILE_ORDER = ["aim9x", "aim120c", "aim7m"];
function createMissileLoadout(totalMissiles) {
  const total = Math.max(4, totalMissiles);
  const aim9x = Math.max(2, Math.ceil(total * 0.5));
  const aim120c = Math.max(1, Math.floor(total * 0.34));
  const aim7m = Math.max(1, total - aim9x - aim120c);
  return { aim9x, aim120c, aim7m };
}
function createRealMissile3D(params) {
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
    phase: "boost",
    targetId: params.targetId,
    spoofedTarget: null,
    pitbullActive: spec.guidance === "ir",
    damage: Math.round(spec.damage + (params.damageBonus ?? 0)),
    currentG: 1,
    trail: [{ pos: { ...params.pos }, burning: true }]
  };
}
function evaluateChaffSpoof(missilePos, missileVel, targetPos, targetVel, chaffClouds, susceptibility) {
  if (susceptibility <= 0 || chaffClouds.length === 0) return null;
  const mDir = normalize3(missileVel);
  const tSpeed = len3(targetVel);
  const los = normalize3(sub3(targetPos, missilePos));
  const aspectCos = tSpeed > 20 ? Math.abs(dot3(normalize3(targetVel), los)) : 1;
  const notchBonus = 1 + (1 - aspectCos) * 0.85;
  let best = null;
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
function pointToSegmentDistance3D(a, b, p) {
  const ab = sub3(b, a);
  const abLenSq = dot3(ab, ab);
  if (abLenSq < 1e-6) return dist3(a, p);
  const t = clamp2(dot3(sub3(p, a), ab) / abLenSq, 0, 1);
  const closest = add3(a, scale3(ab, t));
  return dist3(closest, p);
}
function stepRealMissile3D(m, ctx, dt) {
  const spec = MISSILE_SPECS[m.archetype];
  const safeDt = clamp2(dt, 1e-3, 0.05);
  m.age += safeDt;
  if (m.age >= m.maxLife || m.pos.y < 8) {
    return { detonated: false, expired: true, spoofedBy: null, wentPitbull: false };
  }
  const boostEnd = spec.boostDurationSec;
  const sustainEnd = boostEnd + spec.sustainDurationSec;
  let thrustAccel = 0;
  if (m.age <= boostEnd) {
    m.phase = "boost";
    thrustAccel = spec.boostAccelMs2;
  } else if (m.age <= sustainEnd) {
    m.phase = "sustain";
    thrustAccel = spec.sustainAccelMs2;
  } else if (m.speed >= spec.minManeuverSpeedMs) {
    m.phase = "coast";
  } else {
    m.phase = "ballistic";
  }
  let spoofedBy = null;
  if (!m.spoofedTarget && ctx.targetPos && m.age > 0.25) {
    if (spec.flareSusceptibility > 0 && ctx.flares.length > 0) {
      const flarePos = evaluateMissileFlareSpoof(m.pos, m.vel, ctx.targetPos, ctx.flares, 260);
      if (flarePos) {
        m.spoofedTarget = { ...flarePos };
        spoofedBy = "flare";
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
        spoofedBy = "chaff";
      }
    }
  }
  let wentPitbull = false;
  let trackPos = m.spoofedTarget;
  let trackVel = vec3(0, 0, 0);
  if (!trackPos && ctx.targetPos) {
    const distToTgt = dist3(m.pos, ctx.targetPos);
    if (spec.guidance === "arh" && !m.pitbullActive && distToTgt <= spec.pitbullRangeM) {
      m.pitbullActive = true;
      wentPitbull = true;
    }
    let hasGuidanceSignal = true;
    if (spec.guidance === "sarh" && ctx.launcherForward && ctx.launcherPos) {
      const toTgtFromLauncher = normalize3(sub3(ctx.targetPos, ctx.launcherPos));
      if (dot3(ctx.launcherForward, toTgtFromLauncher) < Math.cos(65 * Math.PI / 180)) {
        hasGuidanceSignal = false;
      }
    }
    if (hasGuidanceSignal) {
      const mDir = normalize3(m.vel);
      const toTgtDir = normalize3(sub3(ctx.targetPos, m.pos));
      if (dot3(mDir, toTgtDir) > Math.cos(72 * Math.PI / 180)) {
        trackPos = ctx.targetPos;
        trackVel = ctx.targetVel ?? vec3(0, 0, 0);
      }
    }
  }
  const curDir = normalize3(m.vel);
  let lateralAccel = vec3(0, 0, 0);
  if (trackPos && m.phase !== "ballistic") {
    const rVec = sub3(trackPos, m.pos);
    const rDist = len3(rVec);
    if (rDist > 1) {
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
      const losOmega = scale3(cross3(relR, relV), 1 / relRSq);
      const pnAccel = scale3(cross3(losOmega, m.vel), spec.navGainN);
      const wantDir = normalize3(relR);
      const perpErr = sub3(wantDir, scale3(curDir, dot3(wantDir, curDir)));
      const combined = add3(pnAccel, scale3(perpErr, m.speed * 2.1));
      const pureLat = sub3(combined, scale3(curDir, dot3(combined, curDir)));
      const latMag = len3(pureLat);
      const speedAuthority = clamp2((m.speed / Math.max(180, spec.maxSpeedMs * 0.55)) ** 1.4, 0.2, 1);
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
  const altDensity = clamp2(1 - m.pos.y / 14e3, 0.45, 1);
  const parasiticDrag = spec.dragCoeff * m.speed * m.speed * altDensity;
  const inducedDrag = Math.max(0, m.currentG - 2) * 1.45;
  const gravityAlong = -GRAVITY_MS2 * curDir.y;
  const nextSpeed = clamp2(
    m.speed + (thrustAccel - parasiticDrag - inducedDrag + gravityAlong) * safeDt,
    60,
    spec.maxSpeedMs
  );
  const gravDroop = m.phase === "ballistic" ? vec3(0, -GRAVITY_MS2, 0) : vec3(0, 0, 0);
  const turnedVel = add3(add3(m.vel, scale3(lateralAccel, safeDt)), scale3(gravDroop, safeDt));
  const nextDir = normalize3(turnedVel);
  m.prevPos = { ...m.pos };
  m.speed = nextSpeed;
  m.vel = scale3(nextDir, nextSpeed);
  m.pos = add3(m.pos, scale3(m.vel, safeDt));
  const burning = m.phase === "boost" || m.phase === "sustain";
  m.trail.push({ pos: { ...m.pos }, burning });
  if (m.trail.length > 34) m.trail.shift();
  let detonated = false;
  if (!m.spoofedTarget && ctx.targetPos && m.age > 0.14) {
    const cpa = pointToSegmentDistance3D(m.prevPos, m.pos, ctx.targetPos);
    if (cpa <= spec.proximityFuzeM) {
      detonated = true;
    }
  }
  return { detonated, expired: false, spoofedBy, wentPitbull };
}
function evaluateMissileDlz(archetype, rangeM) {
  const spec = MISSILE_SPECS[archetype];
  return {
    inMaxRange: rangeM <= spec.maxRangeM && rangeM >= spec.minRangeM,
    inNoEscape: rangeM <= spec.noEscapeRangeM && rangeM >= spec.minRangeM,
    tooClose: rangeM < spec.minRangeM,
    normalizedBar: clamp2(1 - rangeM / spec.maxRangeM, 0, 1)
  };
}
function renderRealMissile3D(ctx, m, camPos, camBasis, width, height, fovRad) {
  const spec = MISSILE_SPECS[m.archetype];
  if (m.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < m.trail.length; i++) {
      const a = m.trail[i - 1];
      const b = m.trail[i];
      const pa = projectPoint3D(a.pos, camPos, camBasis, width, height, fovRad);
      const pb = projectPoint3D(b.pos, camPos, camBasis, width, height, fovRad);
      if (!pa.visible || !pb.visible) continue;
      const t = i / m.trail.length;
      const smokeW = a.burning ? Math.max(1.5, Math.min(9, pa.scale * 2.2 * t)) : Math.max(0.8, pa.scale * 0.7 * t);
      ctx.globalAlpha = a.burning ? t * 0.72 : t * 0.25;
      ctx.strokeStyle = m.fromPlayer ? spec.smokeColor : "rgba(254, 202, 202, 0.75)";
      ctx.lineWidth = smokeW;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const forward = normalize3(m.vel);
  const upRef = Math.abs(forward.y) > 0.92 ? vec3(1, 0, 0) : vec3(0, 1, 0);
  const right = normalize3(cross3(upRef, forward));
  const up = normalize3(cross3(forward, right));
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
  const bodyPx = clamp2(centerProj.scale * 0.42 * visualScale, 2.2, 7.5);
  ctx.save();
  ctx.lineCap = "round";
  const finPairs = [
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
  ctx.strokeStyle = m.fromPlayer ? spec.bodyColor : "#fca5a5";
  ctx.lineWidth = bodyPx;
  ctx.beginPath();
  ctx.moveTo(pTail.x, pTail.y);
  ctx.lineTo(pNoseBase.x, pNoseBase.y);
  ctx.stroke();
  ctx.strokeStyle = m.fromPlayer ? spec.noseColor : "#ef4444";
  ctx.lineWidth = Math.max(1.8, bodyPx * 0.85);
  ctx.beginPath();
  ctx.moveTo(pNoseBase.x, pNoseBase.y);
  ctx.lineTo(pNose.x, pNose.y);
  ctx.stroke();
  if (m.phase === "boost" || m.phase === "sustain") {
    const flameLen = (m.phase === "boost" ? 1.35 : 0.72) * halfLen;
    const flameTip = add3(tailPos, scale3(forward, -flameLen));
    const pFlame = projectPoint3D(flameTip, camPos, camBasis, width, height, fovRad);
    if (pFlame.visible) {
      ctx.strokeStyle = m.fromPlayer ? spec.flameColor : "#ff4d5e";
      ctx.lineWidth = Math.max(2.6, bodyPx * 1.45);
      ctx.beginPath();
      ctx.moveTo(pTail.x, pTail.y);
      ctx.lineTo(pFlame.x, pFlame.y);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.4, bodyPx * 0.65);
      ctx.beginPath();
      ctx.moveTo(pTail.x, pTail.y);
      ctx.lineTo((pTail.x + pFlame.x) * 0.5, (pTail.y + pFlame.y) * 0.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// src/renderer/hud3d.ts
var HUD_GREEN = "#42ff87";
var HUD_GREEN_DIM = "rgba(66, 255, 135, 0.45)";
var HUD_GREEN_FAINT = "rgba(66, 255, 135, 0.2)";
var HUD_AMBER = "#fbbf24";
var HUD_RED = "#ff4d5e";
var HUD_SHADOW = "rgba(2, 16, 12, 0.85)";
function weaponShortLabel(w) {
  switch (w) {
    case "staple-twin":
      return "STAPLE 20MM";
    case "rubber-homing":
      return "HOMING DART";
    case "confetti-flak":
      return "FLAK POD";
    case "laser-beam":
      return "OPTIC LASER";
  }
}
function setHudStyle(ctx, color = HUD_GREEN, lineWidth = 1.6) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.shadowColor = HUD_SHADOW;
  ctx.shadowBlur = 4;
}
function headingLabel(deg) {
  const d = (Math.round(deg) % 360 + 360) % 360;
  if (d === 0) return "N";
  if (d === 90) return "E";
  if (d === 180) return "S";
  if (d === 270) return "W";
  return String(d).padStart(3, "0");
}
function renderHud3D(ctx, p) {
  const { width, height, aircraft, config, time } = p;
  const cx = width * 0.5;
  const cy = height * 0.5;
  if (Math.abs(aircraft.gLoad) > 7.4) {
    const gRatio = clamp2((Math.abs(aircraft.gLoad) - 7.4) / 3.4, 0, 0.72);
    const vig = ctx.createRadialGradient(cx, cy, height * 0.22, cx, cy, Math.max(width, height) * 0.65);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, aircraft.gLoad < 0 ? `rgba(140, 12, 24, ${gRatio * 0.75})` : `rgba(2, 6, 14, ${gRatio})`);
    ctx.save();
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  if (p.cameraMode === "cockpit") {
    drawCockpitCanopyFrame(ctx, width, height);
  }
  drawTargetSymbology(ctx, p);
  drawPitchLadderAndFpv(ctx, p);
  drawHeadingTape(ctx, p);
  drawAirspeedTape(ctx, p);
  drawAltitudeTape(ctx, p);
  drawSeekerAndAimReticle(ctx, p);
  drawPpiRadarScope(ctx, p);
  drawWeaponsStatusPanel(ctx, p);
  drawWarningsAndCallouts(ctx, p, time);
}
function drawCockpitCanopyFrame(ctx, w, h) {
  ctx.save();
  const glassW = Math.min(430, w * 0.38);
  const glassH = Math.min(330, h * 0.46);
  const gx = (w - glassW) * 0.5;
  const gy = h * 0.13;
  const glassGrad = ctx.createLinearGradient(gx, gy, gx, gy + glassH);
  glassGrad.addColorStop(0, "rgba(34, 211, 138, 0.09)");
  glassGrad.addColorStop(0.5, "rgba(16, 185, 129, 0.03)");
  glassGrad.addColorStop(1, "rgba(34, 211, 138, 0.07)");
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(gx + 22, gy);
  ctx.lineTo(gx + glassW - 22, gy);
  ctx.lineTo(gx + glassW, gy + 26);
  ctx.lineTo(gx + glassW - 14, gy + glassH);
  ctx.lineTo(gx + 14, gy + glassH);
  ctx.lineTo(gx, gy + 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.34)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = "rgba(66, 255, 135, 0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.88)";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(-10, h * 0.85);
  ctx.quadraticCurveTo(w * 0.06, h * 0.22, w * 0.2, -10);
  ctx.moveTo(w + 10, h * 0.85);
  ctx.quadraticCurveTo(w * 0.94, h * 0.22, w * 0.8, -10);
  ctx.stroke();
  ctx.strokeStyle = "rgba(100, 116, 139, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, h * 0.85);
  ctx.quadraticCurveTo(w * 0.068, h * 0.22, w * 0.208, -10);
  ctx.moveTo(w + 2, h * 0.85);
  ctx.quadraticCurveTo(w * 0.932, h * 0.22, w * 0.792, -10);
  ctx.stroke();
  ctx.fillStyle = "rgba(9, 15, 28, 0.9)";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 22);
  ctx.quadraticCurveTo(w * 0.25, h - 52, w * 0.35, h - 48);
  ctx.lineTo(w * 0.65, h - 48);
  ctx.quadraticCurveTo(w * 0.75, h - 52, w, h - 22);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}
function drawPitchLadderAndFpv(ctx, p) {
  const { width, height, aircraft, fovRad } = p;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const pxPerRad = height * 0.5 / Math.tan(fovRad * 0.5);
  const clipR = Math.min(width, height) * 0.31;
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - clipR * 1.05, cy - clipR * 0.95, clipR * 2.1, clipR * 1.85);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-aircraft.roll);
  setHudStyle(ctx, HUD_GREEN, 1.5);
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.textBaseline = "middle";
  for (let deg = -40; deg <= 40; deg += 5) {
    const rad = deg * Math.PI / 180;
    const dy = (aircraft.pitch - rad) * pxPerRad;
    if (Math.abs(dy) > clipR * 1.15) continue;
    if (deg === 0) {
      ctx.save();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = HUD_GREEN;
      ctx.beginPath();
      ctx.moveTo(-142, dy);
      ctx.lineTo(-34, dy);
      ctx.moveTo(34, dy);
      ctx.lineTo(142, dy);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const isMajor = deg % 10 === 0;
    const halfSpan = isMajor ? 72 : 44;
    const innerGap = 24;
    const tickDir = deg > 0 ? 7 : -7;
    ctx.save();
    ctx.lineWidth = isMajor ? 1.5 : 1.1;
    if (deg < 0) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(-halfSpan, dy);
    ctx.lineTo(-innerGap, dy);
    ctx.lineTo(-innerGap, dy + tickDir);
    ctx.moveTo(halfSpan, dy);
    ctx.lineTo(innerGap, dy);
    ctx.lineTo(innerGap, dy + tickDir);
    ctx.stroke();
    ctx.setLineDash([]);
    if (isMajor) {
      const label = (deg > 0 ? "+" : "") + String(deg);
      ctx.textAlign = "right";
      ctx.fillText(label, -halfSpan - 6, dy);
      ctx.textAlign = "left";
      ctx.fillText(label, halfSpan + 6, dy);
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  const arcR = Math.min(width, height) * 0.27;
  const arcCy = cy + 8;
  setHudStyle(ctx, HUD_GREEN_DIM, 1.3);
  ctx.beginPath();
  ctx.arc(cx, arcCy, arcR, Math.PI * 0.24, Math.PI * 0.76);
  ctx.stroke();
  const bankMarks = [-60, -45, -30, -15, 0, 15, 30, 45, 60];
  for (const deg of bankMarks) {
    const a = Math.PI * 0.5 + deg * Math.PI / 180;
    const len = deg % 30 === 0 ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * arcR, arcCy + Math.sin(a) * arcR);
    ctx.lineTo(cx + Math.cos(a) * (arcR + len), arcCy + Math.sin(a) * (arcR + len));
    ctx.stroke();
  }
  const clampedRoll = clamp2(aircraft.roll, -Math.PI / 2.4, Math.PI / 2.4);
  const caretA = Math.PI * 0.5 - clampedRoll;
  const tipX = cx + Math.cos(caretA) * (arcR - 2);
  const tipY = arcCy + Math.sin(caretA) * (arcR - 2);
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(caretA + Math.PI * 0.5);
  setHudStyle(ctx, HUD_GREEN, 1.6);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-5, 9);
  ctx.lineTo(5, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (p.fpvScreen.visible) {
    const fx = clamp2(p.fpvScreen.x, cx - clipR, cx + clipR);
    const fy = clamp2(p.fpvScreen.y, cy - clipR, cy + clipR);
    setHudStyle(ctx, HUD_GREEN, 1.8);
    ctx.beginPath();
    ctx.arc(fx, fy, 6.5, 0, Math.PI * 2);
    ctx.moveTo(fx - 18, fy);
    ctx.lineTo(fx - 6.5, fy);
    ctx.moveTo(fx + 6.5, fy);
    ctx.lineTo(fx + 18, fy);
    ctx.moveTo(fx, fy - 6.5);
    ctx.lineTo(fx, fy - 14);
    ctx.stroke();
  }
  const bx = p.boresightScreen.x;
  const by = p.boresightScreen.y;
  setHudStyle(ctx, HUD_GREEN, 1.7);
  ctx.beginPath();
  ctx.moveTo(bx - 16, by);
  ctx.lineTo(bx - 6, by);
  ctx.lineTo(bx, by + 5);
  ctx.lineTo(bx + 6, by);
  ctx.lineTo(bx + 16, by);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function drawHeadingTape(ctx, p) {
  const { width, aircraft, radarContacts, lockedTargetId } = p;
  const cx = width * 0.5;
  const tapeW = Math.min(380, width * 0.36);
  const tapeY = 44;
  const pxPerDeg = tapeW / 70;
  const hdg = yawToHeadingDeg(aircraft.yaw);
  ctx.save();
  ctx.fillStyle = "rgba(4, 18, 16, 0.42)";
  ctx.fillRect(cx - tapeW * 0.5 - 6, tapeY - 26, tapeW + 12, 34);
  ctx.beginPath();
  ctx.rect(cx - tapeW * 0.5, tapeY - 26, tapeW, 34);
  ctx.clip();
  setHudStyle(ctx, HUD_GREEN, 1.4);
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.beginPath();
  ctx.moveTo(cx - tapeW * 0.5, tapeY);
  ctx.lineTo(cx + tapeW * 0.5, tapeY);
  ctx.stroke();
  const startDeg = Math.floor(hdg / 5) * 5 - 40;
  for (let d = startDeg; d <= startDeg + 85; d += 5) {
    const x = cx + (d - hdg) * pxPerDeg;
    if (x < cx - tapeW * 0.5 - 12 || x > cx + tapeW * 0.5 + 12) continue;
    const isMajor = d % 10 === 0;
    ctx.beginPath();
    ctx.moveTo(x, tapeY);
    ctx.lineTo(x, tapeY - (isMajor ? 9 : 5));
    ctx.stroke();
    if (d % 30 === 0 || isMajor && d % 10 === 0 && tapeW >= 320) {
      if (d % 10 === 0) {
        ctx.fillText(headingLabel(d), x, tapeY - 11);
      }
    }
  }
  const lockedContact = radarContacts.find((c) => c.id === lockedTargetId) ?? radarContacts[0];
  if (lockedContact) {
    const relDeg = lockedContact.relBearingRad * 180 / Math.PI;
    const bx = clamp2(cx + relDeg * pxPerDeg, cx - tapeW * 0.48, cx + tapeW * 0.48);
    setHudStyle(ctx, lockedContact.id === lockedTargetId ? HUD_RED : HUD_AMBER, 1.5);
    ctx.beginPath();
    ctx.moveTo(bx, tapeY + 1);
    ctx.lineTo(bx - 5, tapeY + 8);
    ctx.lineTo(bx + 5, tapeY + 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  setHudStyle(ctx, HUD_GREEN, 1.6);
  ctx.fillStyle = "rgba(4, 20, 16, 0.78)";
  ctx.fillRect(cx - 26, tapeY + 5, 52, 20);
  ctx.strokeRect(cx - 26, tapeY + 5, 52, 20);
  ctx.fillStyle = HUD_GREEN;
  ctx.beginPath();
  ctx.moveTo(cx, tapeY);
  ctx.lineTo(cx - 4, tapeY + 5);
  ctx.lineTo(cx + 4, tapeY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.font = "800 12px ui-monospace, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(Math.round(hdg) % 360).padStart(3, "0"), cx, tapeY + 15.5);
  ctx.restore();
}
function drawAirspeedTape(ctx, p) {
  const { width, height, aircraft, config } = p;
  const iasKt = aircraft.speed * MS_TO_KNOTS;
  const mach = aircraft.speed / speedOfSoundAtAltitude(aircraft.pos.y);
  const tapeX = Math.max(82, width * 0.14);
  const cy = height * 0.5;
  const tapeH = Math.min(270, height * 0.39);
  const topY = cy - tapeH * 0.5;
  const botY = cy + tapeH * 0.5;
  const pxPerKt = tapeH / 160;
  ctx.save();
  ctx.fillStyle = "rgba(4, 18, 16, 0.36)";
  ctx.fillRect(tapeX - 58, topY, 62, tapeH);
  ctx.beginPath();
  ctx.rect(tapeX - 58, topY, 62, tapeH);
  ctx.clip();
  setHudStyle(ctx, HUD_GREEN, 1.4);
  ctx.beginPath();
  ctx.moveTo(tapeX, topY);
  ctx.lineTo(tapeX, botY);
  ctx.stroke();
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const startKt = Math.max(0, Math.floor(iasKt / 20) * 20 - 100);
  for (let kt = startKt; kt <= startKt + 220; kt += 10) {
    const y = cy - (kt - iasKt) * pxPerKt;
    if (y < topY - 12 || y > botY + 12) continue;
    const isMajor = kt % 20 === 0;
    const isStallZone = kt <= config.stallSpeedMs * MS_TO_KNOTS;
    setHudStyle(ctx, isStallZone ? HUD_RED : HUD_GREEN, isMajor ? 1.4 : 1);
    ctx.beginPath();
    ctx.moveTo(tapeX, y);
    ctx.lineTo(tapeX - (isMajor ? 10 : 6), y);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(String(kt), tapeX - 13, y);
    }
  }
  ctx.restore();
  ctx.save();
  const boxCol = aircraft.stalling ? HUD_RED : HUD_GREEN;
  setHudStyle(ctx, boxCol, 1.6);
  ctx.fillStyle = "rgba(4, 20, 16, 0.85)";
  ctx.beginPath();
  ctx.moveTo(tapeX - 64, cy - 12);
  ctx.lineTo(tapeX - 6, cy - 12);
  ctx.lineTo(tapeX + 2, cy);
  ctx.lineTo(tapeX - 6, cy + 12);
  ctx.lineTo(tapeX - 64, cy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = boxCol;
  ctx.font = "800 13px ui-monospace, Consolas, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(String(Math.round(iasKt)), tapeX - 10, cy + 0.5);
  ctx.font = "700 10px ui-monospace, Consolas, monospace";
  ctx.textAlign = "right";
  ctx.fillStyle = HUD_GREEN_DIM;
  ctx.fillText("IAS KT", tapeX - 2, topY - 10);
  const infoY = botY + 18;
  setHudStyle(ctx, HUD_GREEN, 1.2);
  ctx.font = "700 12px ui-monospace, Consolas, monospace";
  ctx.fillText(`M ${mach.toFixed(2)}`, tapeX - 2, infoY);
  const thrColor = aircraft.wepActive ? "#fb923c" : HUD_GREEN;
  setHudStyle(ctx, thrColor, 1.2);
  const thrText = aircraft.wepActive ? "WEP 110%" : `THR ${Math.round(aircraft.throttle * 100)}%`;
  ctx.fillText(thrText, tapeX - 2, infoY + 17);
  const abW = 58;
  const abX = tapeX - abW - 2;
  const abY = infoY + 26;
  ctx.strokeStyle = HUD_GREEN_DIM;
  ctx.lineWidth = 1;
  ctx.strokeRect(abX, abY, abW, 6);
  ctx.fillStyle = aircraft.wepActive ? "#f97316" : "#38bdf8";
  ctx.fillRect(abX + 1, abY + 1, (abW - 2) * clamp2(aircraft.afterburnerFuel, 0, 100) / 100, 4);
  const gColor = aircraft.overGWarning ? HUD_RED : Math.abs(aircraft.gLoad) > 5.5 ? HUD_AMBER : HUD_GREEN;
  setHudStyle(ctx, gColor, 1.2);
  ctx.font = "700 12px ui-monospace, Consolas, monospace";
  ctx.fillText(`${aircraft.gLoad.toFixed(1)} G`, tapeX - 2, topY - 40);
  setHudStyle(ctx, aircraft.stalling ? HUD_RED : HUD_GREEN, 1.2);
  ctx.fillText(`\u03B1 ${aircraft.aoaDeg.toFixed(1)}\xB0`, tapeX - 2, topY - 25);
  ctx.restore();
}
function drawAltitudeTape(ctx, p) {
  const { width, height, aircraft } = p;
  const altFt = aircraft.pos.y * METERS_TO_FEET;
  const tapeX = width - Math.max(82, width * 0.14);
  const cy = height * 0.5;
  const tapeH = Math.min(270, height * 0.39);
  const topY = cy - tapeH * 0.5;
  const botY = cy + tapeH * 0.5;
  const pxPerFt = tapeH / 1600;
  ctx.save();
  ctx.fillStyle = "rgba(4, 18, 16, 0.36)";
  ctx.fillRect(tapeX - 4, topY, 68, tapeH);
  ctx.beginPath();
  ctx.rect(tapeX - 4, topY, 68, tapeH);
  ctx.clip();
  setHudStyle(ctx, HUD_GREEN, 1.4);
  ctx.beginPath();
  ctx.moveTo(tapeX, topY);
  ctx.lineTo(tapeX, botY);
  ctx.stroke();
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const startFt = Math.max(0, Math.floor(altFt / 200) * 200 - 1e3);
  for (let ft = startFt; ft <= startFt + 2200; ft += 100) {
    const y = cy - (ft - altFt) * pxPerFt;
    if (y < topY - 12 || y > botY + 12) continue;
    const isMajor = ft % 200 === 0;
    setHudStyle(ctx, ft <= 500 ? HUD_AMBER : HUD_GREEN, isMajor ? 1.4 : 1);
    ctx.beginPath();
    ctx.moveTo(tapeX, y);
    ctx.lineTo(tapeX + (isMajor ? 10 : 6), y);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(String(ft), tapeX + 13, y);
    }
  }
  ctx.restore();
  ctx.save();
  const boxCol = aircraft.pullUpWarning ? HUD_RED : HUD_GREEN;
  setHudStyle(ctx, boxCol, 1.6);
  ctx.fillStyle = "rgba(4, 20, 16, 0.85)";
  ctx.beginPath();
  ctx.moveTo(tapeX - 2, cy);
  ctx.lineTo(tapeX + 6, cy - 12);
  ctx.lineTo(tapeX + 68, cy - 12);
  ctx.lineTo(tapeX + 68, cy + 12);
  ctx.lineTo(tapeX + 6, cy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = boxCol;
  ctx.font = "800 13px ui-monospace, Consolas, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(String(Math.round(altFt)).padStart(4, "0"), tapeX + 10, cy + 0.5);
  ctx.font = "700 10px ui-monospace, Consolas, monospace";
  ctx.fillStyle = HUD_GREEN_DIM;
  ctx.fillText("ALT FT", tapeX + 2, topY - 10);
  const vsi = Math.round(aircraft.climbRateFpm / 10) * 10;
  const vsiSign = vsi >= 0 ? "+" : "";
  setHudStyle(ctx, vsi < -3500 && altFt < 1800 ? HUD_AMBER : HUD_GREEN, 1.2);
  ctx.font = "700 12px ui-monospace, Consolas, monospace";
  ctx.fillText(`VSI ${vsiSign}${vsi}`, tapeX + 2, botY + 18);
  if (altFt < 2e3) {
    setHudStyle(ctx, altFt < 650 ? HUD_RED : HUD_AMBER, 1.2);
    ctx.fillText(`RALT ${Math.round(altFt)}`, tapeX + 2, botY + 35);
  }
  ctx.restore();
}
function drawTargetSymbology(ctx, p) {
  const { width, height, targets, incomingMissiles, time } = p;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const margin = 44;
  ctx.save();
  for (const t of targets) {
    const onScreen = t.visible && t.screenX > 16 && t.screenX < width - 16 && t.screenY > 16 && t.screenY < height - 16;
    if (onScreen) {
      const boxColor = t.isLocked ? HUD_RED : t.isPrimary ? HUD_AMBER : HUD_GREEN;
      const r = t.kind === "ace-boss" ? 24 : t.isPrimary || t.isLocked ? 18 : 14;
      const corner = 6;
      setHudStyle(ctx, boxColor, t.isLocked ? 2 : 1.4);
      ctx.beginPath();
      ctx.moveTo(t.screenX - r, t.screenY - r + corner);
      ctx.lineTo(t.screenX - r, t.screenY - r);
      ctx.lineTo(t.screenX - r + corner, t.screenY - r);
      ctx.moveTo(t.screenX + r - corner, t.screenY - r);
      ctx.lineTo(t.screenX + r, t.screenY - r);
      ctx.lineTo(t.screenX + r, t.screenY - r + corner);
      ctx.moveTo(t.screenX + r, t.screenY + r - corner);
      ctx.lineTo(t.screenX + r, t.screenY + r);
      ctx.lineTo(t.screenX + r - corner, t.screenY + r);
      ctx.moveTo(t.screenX - r + corner, t.screenY + r);
      ctx.lineTo(t.screenX - r, t.screenY + r);
      ctx.lineTo(t.screenX - r, t.screenY + r - corner);
      ctx.stroke();
      if (t.isLocked) {
        const pulse = 1 + Math.sin(time * 16) * 0.14;
        const dr = (r + 5) * pulse;
        ctx.beginPath();
        ctx.moveTo(t.screenX, t.screenY - dr);
        ctx.lineTo(t.screenX + dr, t.screenY);
        ctx.lineTo(t.screenX, t.screenY + dr);
        ctx.lineTo(t.screenX - dr, t.screenY);
        ctx.closePath();
        ctx.stroke();
      }
      const kmStr = t.rangeM >= 1e3 ? `${(t.rangeM / 1e3).toFixed(1)} km` : `${Math.round(t.rangeM)} m`;
      ctx.font = "700 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(t.name.toUpperCase(), t.screenX, t.screenY - r - 6);
      ctx.textBaseline = "top";
      ctx.fillText(kmStr, t.screenX, t.screenY + r + 5);
      if (t.hpRatio < 0.99 || t.kind === "ace-boss") {
        const bw = r * 2;
        const bx = t.screenX - r;
        const by = t.screenY - r - 4;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(bx, by, bw, 3);
        ctx.fillStyle = t.hpRatio > 0.4 ? HUD_AMBER : HUD_RED;
        ctx.fillRect(bx, by, bw * clamp2(t.hpRatio, 0, 1), 3);
      }
      if ((t.isPrimary || t.isLocked) && t.leadVisible && t.leadScreenX !== void 0 && t.leadScreenY !== void 0 && t.rangeM < 2600) {
        const lx = t.leadScreenX;
        const ly = t.leadScreenY;
        ctx.save();
        setHudStyle(ctx, "rgba(255, 255, 255, 0.85)", 1.25);
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(t.screenX, t.screenY);
        ctx.lineTo(lx, ly);
        ctx.stroke();
        ctx.setLineDash([]);
        setHudStyle(ctx, t.isLocked ? "#fde047" : "#f8fafc", 1.7);
        ctx.beginPath();
        ctx.arc(lx, ly, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (t.isPrimary || t.isLocked || t.kind === "ace-boss") {
      const ang = t.offscreenAngle;
      const edgeR = Math.min(cx, cy) - margin;
      const ex = clamp2(cx + Math.cos(ang) * edgeR * 1.4, margin, width - margin);
      const ey = clamp2(cy + Math.sin(ang) * edgeR, margin + 24, height - margin - 24);
      const col = t.isLocked ? HUD_RED : HUD_AMBER;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      setHudStyle(ctx, col, 1.8);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  for (const m of incomingMissiles) {
    if (!m.visible) continue;
    const flash = Math.sin(time * 24) > 0;
    setHudStyle(ctx, flash ? HUD_RED : "#ffffff", 1.9);
    ctx.beginPath();
    ctx.moveTo(m.screenX, m.screenY - 11);
    ctx.lineTo(m.screenX + 11, m.screenY);
    ctx.lineTo(m.screenX, m.screenY + 11);
    ctx.lineTo(m.screenX - 11, m.screenY);
    ctx.closePath();
    ctx.stroke();
    ctx.font = "800 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`MSL ${Math.round(m.rangeM)}M`, m.screenX, m.screenY - 15);
  }
  ctx.restore();
}
function drawSeekerAndAimReticle(ctx, p) {
  const {
    boresightScreen,
    seekerState,
    seekerLockProgress,
    selectedMissile,
    missileLoadout,
    lockedTargetRangeM,
    bindings,
    mouseAim,
    mouseX,
    mouseY,
    time
  } = p;
  const bx = boresightScreen.x;
  const by = boresightScreen.y;
  const spec = MISSILE_SPECS[selectedMissile];
  const selectedAmmo = missileLoadout[selectedMissile] ?? 0;
  const launchKey = formatKeyCodeLabel(bindings.launchMissile);
  ctx.save();
  if (selectedAmmo > 0) {
    const outerR = spec.guidance === "ir" ? 68 : spec.guidance === "arh" ? 58 : 52;
    const dlz = lockedTargetRangeM !== null ? evaluateMissileDlz(selectedMissile, lockedTargetRangeM) : null;
    if (seekerState === "locked") {
      const pulse = 1 + Math.sin(time * 18) * 0.045;
      const lockCol = dlz && !dlz.inMaxRange ? HUD_AMBER : HUD_RED;
      setHudStyle(ctx, lockCol, 2);
      ctx.beginPath();
      ctx.arc(bx, by, outerR * 0.72 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      if (dlz && lockedTargetRangeM !== null) {
        const barX = bx + outerR * 0.92;
        const barH = 66;
        const barY = by - barH * 0.5;
        ctx.strokeStyle = HUD_GREEN_DIM;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(barX, barY, 7, barH);
        const rneRatio = clamp2(1 - spec.noEscapeRangeM / spec.maxRangeM, 0.2, 0.8);
        ctx.fillStyle = "rgba(255, 77, 94, 0.35)";
        ctx.fillRect(barX + 1, barY + barH * rneRatio, 5, barH * (1 - rneRatio) - 1);
        const caretY = barY + barH * clamp2(lockedTargetRangeM / spec.maxRangeM, 0, 1);
        ctx.fillStyle = dlz.inNoEscape ? HUD_RED : HUD_GREEN;
        ctx.fillRect(barX - 4, caretY - 2, 15, 4);
      }
      ctx.font = "800 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      const cue = dlz?.inNoEscape ? `SHOOT \xB7 ${spec.code} ${spec.foxCall} [${launchKey}]` : `${spec.guidance.toUpperCase()} LOCK \xB7 ${spec.code} [${launchKey}]`;
      ctx.fillText(cue, bx, by + outerR * 0.72 + 16);
    } else if (seekerState === "locking") {
      setHudStyle(ctx, HUD_AMBER, 1.6);
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(bx, by, outerR * (1 - seekerLockProgress * 0.25), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(
        bx,
        by,
        outerR * (1 - seekerLockProgress * 0.25) - 5,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + seekerLockProgress * Math.PI * 2
      );
      ctx.stroke();
      ctx.font = "700 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${spec.code} SEEKING ${Math.round(seekerLockProgress * 100)}%`, bx, by + outerR + 12);
    } else {
      setHudStyle(ctx, HUD_GREEN_FAINT, 1.1);
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(bx, by, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (mouseAim) {
    ctx.save();
    const dist = Math.hypot(mouseX - bx, mouseY - by);
    if (dist > 14) {
      setHudStyle(ctx, "rgba(255, 255, 255, 0.42)", 1.15);
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(mouseX, mouseY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    setHudStyle(ctx, "#ffffff", 1.75);
    ctx.beginPath();
    ctx.arc(mouseX, mouseY, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mouseX - 26, mouseY);
    ctx.lineTo(mouseX - 16, mouseY);
    ctx.moveTo(mouseX + 16, mouseY);
    ctx.lineTo(mouseX + 26, mouseY);
    ctx.moveTo(mouseX, mouseY - 26);
    ctx.lineTo(mouseX, mouseY - 16);
    ctx.moveTo(mouseX, mouseY + 16);
    ctx.lineTo(mouseX, mouseY + 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mouseX, mouseY, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawPpiRadarScope(ctx, p) {
  const { width, height, time, config, radarContacts, lockedTargetId, incomingMissiles } = p;
  const r = Math.min(82, Math.max(62, Math.min(width, height) * 0.11));
  const rx = width - r - 24;
  const ry = height - r - 24;
  ctx.save();
  const bg = ctx.createRadialGradient(rx, ry, 4, rx, ry, r);
  bg.addColorStop(0, "rgba(6, 36, 26, 0.88)");
  bg.addColorStop(1, "rgba(3, 18, 15, 0.92)");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(rx, ry, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(rx, ry, r - 1, 0, Math.PI * 2);
  ctx.clip();
  const sweepAngle = time * 2.3 % (Math.PI * 2);
  for (let i = 0; i < 8; i++) {
    const a1 = sweepAngle - i * 0.08;
    const a2 = sweepAngle - (i + 1) * 0.08;
    ctx.fillStyle = `rgba(66, 255, 135, ${0.18 * (8 - i) / 8})`;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.arc(rx, ry, r, a2, a1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = HUD_GREEN_FAINT;
  ctx.lineWidth = 1;
  const innerRingRatio = clamp2(2e3 / config.radarRangeM, 0.3, 0.55);
  ctx.beginPath();
  ctx.arc(rx, ry, r * innerRingRatio, 0, Math.PI * 2);
  ctx.arc(rx, ry, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rx - r, ry);
  ctx.lineTo(rx + r, ry);
  ctx.moveTo(rx, ry - r);
  ctx.lineTo(rx, ry + r);
  ctx.stroke();
  ctx.strokeStyle = "rgba(66, 255, 135, 0.25)";
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx - r * Math.sin(0.52), ry - r * Math.cos(0.52));
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx + r * Math.sin(0.52), ry - r * Math.cos(0.52));
  ctx.stroke();
  ctx.strokeStyle = HUD_GREEN;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx + Math.cos(sweepAngle) * r, ry + Math.sin(sweepAngle) * r);
  ctx.stroke();
  for (const c of radarContacts) {
    const bx = rx + c.relX * (r - 8);
    const by = ry + c.relY * (r - 8);
    const isLocked = c.id === lockedTargetId;
    if (isLocked) {
      ctx.strokeStyle = HUD_RED;
      ctx.fillStyle = HUD_RED;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx, by - 6);
      ctx.lineTo(bx + 6, by);
      ctx.lineTo(bx, by + 6);
      ctx.lineTo(bx - 6, by);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = c.inRange ? HUD_GREEN : HUD_AMBER;
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = "800 9px ui-monospace, Consolas, monospace";
    ctx.fillStyle = isLocked ? "#fecdd3" : HUD_GREEN;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const glyph = c.altRelation === "high" ? "^" : c.altRelation === "low" ? "v" : "=";
    ctx.fillText(glyph, bx + 5, by);
  }
  for (const m of incomingMissiles) {
    const mx = rx + clamp2(m.relRadarX, -0.95, 0.95) * (r - 8);
    const my = ry + clamp2(m.relRadarY, -0.95, 0.95) * (r - 8);
    ctx.fillStyle = Math.sin(time * 24) > 0 ? HUD_RED : "#ffffff";
    ctx.beginPath();
    ctx.moveTo(mx, my - 4);
    ctx.lineTo(mx + 4, my + 4);
    ctx.lineTo(mx - 4, my + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rx, ry - 5);
  ctx.lineTo(rx, ry + 5);
  ctx.moveTo(rx - 5, ry + 1);
  ctx.lineTo(rx + 5, ry + 1);
  ctx.stroke();
  ctx.restore();
  setHudStyle(ctx, HUD_GREEN_DIM, 2);
  ctx.beginPath();
  ctx.arc(rx, ry, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = "700 10px ui-monospace, Consolas, monospace";
  ctx.fillStyle = HUD_GREEN;
  ctx.textAlign = "center";
  ctx.fillText(`A/A RADAR \xB7 ${(config.radarRangeM / 1e3).toFixed(1)} KM`, rx, ry - r - 8);
  ctx.fillStyle = HUD_GREEN_DIM;
  ctx.fillText("2KM", rx + 12, ry - r * innerRingRatio + 10);
  ctx.restore();
}
function drawWeaponsStatusPanel(ctx, p) {
  const {
    height,
    weaponType,
    hp,
    maxHp,
    selectedMissile,
    missileLoadout,
    flares,
    maxFlares,
    cameraMode,
    mouseAim,
    bindings
  } = p;
  const x = 22;
  const panelW = 264;
  const panelH = 148;
  const y = height - panelH - 22;
  const spec = MISSILE_SPECS[selectedMissile];
  const selAmmo = missileLoadout[selectedMissile] ?? 0;
  const fireKey = formatKeyCodeLabel(bindings.fireCannon);
  const mslKey = formatKeyCodeLabel(bindings.launchMissile);
  const cycKey = formatKeyCodeLabel(bindings.cycleMissile);
  const cmKey = formatKeyCodeLabel(bindings.deployCountermeasures);
  const camKey = formatKeyCodeLabel(bindings.toggleCamera);
  const aimKey = formatKeyCodeLabel(bindings.toggleAimMode);
  ctx.save();
  ctx.fillStyle = "rgba(4, 18, 16, 0.76)";
  ctx.strokeStyle = HUD_GREEN_DIM;
  ctx.lineWidth = 1.3;
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeRect(x, y, panelW, panelH);
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  const hpPct = clamp2(hp / Math.max(1, maxHp), 0, 1);
  const hpCol = hpPct < 0.3 ? HUD_RED : hpPct < 0.6 ? HUD_AMBER : HUD_GREEN;
  setHudStyle(ctx, hpCol, 1);
  ctx.fillText(`AIRFRAME`, x + 10, y + 9);
  ctx.textAlign = "right";
  ctx.fillText(`${Math.ceil(hp)}/${maxHp}`, x + panelW - 10, y + 9);
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(x + 10, y + 25, panelW - 20, 7);
  ctx.fillStyle = hpCol;
  ctx.fillRect(x + 10, y + 25, (panelW - 20) * hpPct, 7);
  ctx.textAlign = "left";
  setHudStyle(ctx, HUD_GREEN, 1);
  ctx.fillText(`GUN: ${weaponShortLabel(weaponType)}`, x + 10, y + 40);
  ctx.textAlign = "right";
  ctx.fillText(`[${fireKey}/LMB]`, x + panelW - 10, y + 40);
  ctx.textAlign = "left";
  const mCol = selAmmo > 0 ? HUD_AMBER : HUD_RED;
  setHudStyle(ctx, mCol, 1);
  ctx.fillText(`${spec.code} (${spec.foxCall}): ${selAmmo}`, x + 10, y + 59);
  ctx.textAlign = "right";
  ctx.fillText(`[${mslKey}/RMB]`, x + panelW - 10, y + 59);
  ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
  let pillX = x + 10;
  for (const id of MISSILE_ORDER) {
    const s = MISSILE_SPECS[id];
    const cnt = missileLoadout[id] ?? 0;
    const isSel = id === selectedMissile;
    const wPill = 76;
    ctx.fillStyle = isSel ? "rgba(251, 191, 36, 0.22)" : "rgba(15, 23, 42, 0.65)";
    ctx.strokeStyle = isSel ? HUD_AMBER : "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = isSel ? 1.4 : 1;
    ctx.fillRect(pillX, y + 76, wPill, 18);
    ctx.strokeRect(pillX, y + 76, wPill, 18);
    ctx.fillStyle = cnt > 0 ? isSel ? "#fde68a" : "#cbd5e1" : "#64748b";
    ctx.textAlign = "center";
    ctx.fillText(`${s.code.replace("AIM-", "")} x${cnt}`, pillX + wPill * 0.5, y + 81);
    pillX += wPill + 7;
  }
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.textAlign = "left";
  setHudStyle(ctx, flares > 0 ? "#fde047" : HUD_RED, 1);
  ctx.fillText(`FLARE+CHAFF: ${flares}/${maxFlares}`, x + 10, y + 102);
  ctx.textAlign = "right";
  ctx.fillText(`[${cmKey}]`, x + panelW - 10, y + 102);
  ctx.textAlign = "left";
  setHudStyle(ctx, HUD_GREEN_DIM, 1);
  ctx.font = "700 9.5px ui-monospace, Consolas, monospace";
  ctx.fillText(
    `CYCLE [${cycKey}] \xB7 CAM:${cameraMode === "chase" ? "CHASE" : "COCKPIT"} [${camKey}] \xB7 ${mouseAim ? "WT MOUSE" : "STICK"} [${aimKey}]`,
    x + 10,
    y + 124
  );
  ctx.restore();
}
function drawWarningsAndCallouts(ctx, p, time) {
  const { width, height, aircraft, incomingMissiles, callout } = p;
  const cx = width * 0.5;
  const flash = Math.sin(time * 18) > -0.25;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let warnY = height * 0.22;
  const drawWarningBadge = (text, color) => {
    ctx.font = "900 14px ui-monospace, Consolas, monospace";
    const tw = ctx.measureText(text).width + 24;
    ctx.fillStyle = "rgba(20, 4, 8, 0.82)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.fillRect(cx - tw * 0.5, warnY - 13, tw, 26);
    ctx.strokeRect(cx - tw * 0.5, warnY - 13, tw, 26);
    setHudStyle(ctx, color, 1);
    ctx.fillText(text, cx, warnY + 0.5);
    warnY += 32;
  };
  if (incomingMissiles.length > 0 && flash) {
    const cmKey = formatKeyCodeLabel(p.bindings.deployCountermeasures);
    drawWarningBadge(`\u26A0 MISSILE WARNING \u2014 FLARE/CHAFF [${cmKey}] \u26A0`, HUD_RED);
  }
  if (aircraft.pullUpWarning && flash) {
    drawWarningBadge("PULL UP \xB7 TERRAIN", HUD_RED);
  }
  if (aircraft.stalling && flash) {
    drawWarningBadge("STALL \xB7 NOSE DOWN / THROTTLE UP", HUD_AMBER);
  }
  if (aircraft.overGWarning && flash) {
    drawWarningBadge(`OVER-G \xB7 ${aircraft.gLoad.toFixed(1)}G`, HUD_AMBER);
  }
  if (callout && callout.timer > 0) {
    const alpha = clamp2(callout.timer / Math.min(0.45, callout.maxTimer), 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = "900 17px ui-monospace, Consolas, monospace";
    setHudStyle(ctx, callout.color, 1.5);
    ctx.fillText(callout.text, cx, height * 0.74);
  }
  ctx.restore();
}

// src/renderer/plane3d.ts
var SUN_DIR = normalize3({ x: 0.45, y: 0.78, z: -0.42 });
function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 6 ? clean : "ffffff", 16);
  return {
    r: num >> 16 & 255,
    g: num >> 8 & 255,
    b: num & 255
  };
}
function shadeColor(hex, factor) {
  const { r, g, b } = hexToRgb(hex);
  const c = (n) => Math.max(0, Math.min(255, Math.round(n * factor)));
  return `rgb(${c(r)}, ${c(g)}, ${c(b)})`;
}
function localToWorld(local, origin, basis, scale) {
  const lx = local.x * scale;
  const ly = local.y * scale;
  const lz = local.z * scale;
  return {
    x: origin.x + basis.right.x * lx + basis.up.x * ly + basis.forward.x * lz,
    y: origin.y + basis.right.y * lx + basis.up.y * ly + basis.forward.y * lz,
    z: origin.z + basis.right.z * lx + basis.up.z * ly + basis.forward.z * lz
  };
}
function buildPaperJetMesh(bp, throttle, wepActive, time) {
  const tris = [];
  const stock = PAPER_STOCKS[bp.paperStock];
  const base = bp.primaryColor;
  const accent = bp.accentColor;
  const crease = stock?.creaseColor ?? "#cbd5e1";
  const noseZ = bp.nose === "needle-supersonic" ? 9.4 : bp.nose === "reinforced-bumper" ? 7.4 : 8.4;
  const tailZ = -6.8;
  let tipX = 6.2;
  let tipZ = -5.2;
  let tipY = 0.55;
  let midX = 2.6;
  let midZ = -0.2;
  let rearX = 4.6;
  let rearZ = -6.2;
  switch (bp.wing) {
    case "swept-delta":
      tipX = 6;
      tipZ = -6.4;
      tipY = 0.35;
      midX = 2.4;
      midZ = -1.8;
      rearX = 5.4;
      rearZ = -6.8;
      break;
    case "forward-raptor":
      tipX = 6.5;
      tipZ = 1.4;
      tipY = 0.85;
      midX = 2.2;
      midZ = 2;
      rearX = 4.8;
      rearZ = -2.2;
      break;
    case "stealth-diamond":
      tipX = 6.4;
      tipZ = -2.6;
      tipY = 0.25;
      midX = 3.2;
      midZ = 1.6;
      rearX = 2.8;
      rearZ = -6.5;
      break;
    case "wide-glider":
      tipX = 8.4;
      tipZ = -1.2;
      tipY = 1.05;
      midX = 3;
      midZ = 2.4;
      rearX = 7.2;
      rearZ = -3.8;
      break;
    case "tomcat-sweep":
      tipX = 7.2;
      tipZ = -4.2;
      tipY = 0.45;
      midX = 3;
      midZ = 1.4;
      rearX = 5.6;
      rearZ = -5.6;
      break;
    case "classic-dart":
    default:
      tipX = 5.8;
      tipZ = -5;
      tipY = 0.65;
      midX = 2.3;
      midZ = 0.5;
      rearX = 4.4;
      rearZ = -6.1;
      break;
  }
  const nose = { x: 0, y: 0.15, z: noseZ };
  const spineMid = { x: 0, y: 0.55, z: 0.8 };
  const spineTail = { x: 0, y: 0.35, z: tailZ };
  const keelFront = { x: 0, y: -0.95, z: 2.2 };
  const keelBack = { x: 0, y: -1.35, z: tailZ + 0.4 };
  const leftRootFront = { x: -1.25, y: 0.12, z: 1.5 };
  const rightRootFront = { x: 1.25, y: 0.12, z: 1.5 };
  const leftRootRear = { x: -1.55, y: 0.06, z: tailZ + 0.5 };
  const rightRootRear = { x: 1.55, y: 0.06, z: tailZ + 0.5 };
  const leftMid = { x: -midX, y: 0.25, z: midZ };
  const rightMid = { x: midX, y: 0.25, z: midZ };
  const leftTip = { x: -tipX, y: tipY, z: tipZ };
  const rightTip = { x: tipX, y: tipY, z: tipZ };
  const leftRear = { x: -rearX, y: tipY * 0.72, z: rearZ };
  const rightRear = { x: rearX, y: tipY * 0.72, z: rearZ };
  tris.push(
    { a: nose, b: leftRootFront, c: spineMid, color: base, stroke: crease },
    { a: nose, b: spineMid, c: rightRootFront, color: base, stroke: crease },
    { a: spineMid, b: leftRootFront, c: leftRootRear, color: base, stroke: crease },
    { a: spineMid, b: leftRootRear, c: spineTail, color: base, stroke: crease },
    { a: spineMid, b: rightRootRear, c: rightRootFront, color: base, stroke: crease },
    { a: spineMid, b: spineTail, c: rightRootRear, color: base, stroke: crease },
    // Lower keel sides (iconic folded paper-airplane belly fin!)
    { a: nose, b: keelFront, c: leftRootFront, color: shadeColor(base, 0.78), stroke: crease },
    { a: nose, b: rightRootFront, c: keelFront, color: shadeColor(base, 0.74), stroke: crease },
    { a: leftRootFront, b: keelFront, c: keelBack, color: shadeColor(base, 0.72), stroke: crease },
    { a: leftRootFront, b: keelBack, c: leftRootRear, color: shadeColor(base, 0.68), stroke: crease },
    { a: rightRootFront, b: keelBack, c: keelFront, color: shadeColor(base, 0.68), stroke: crease },
    { a: rightRootFront, b: rightRootRear, c: keelBack, color: shadeColor(base, 0.64), stroke: crease }
  );
  tris.push(
    // Left wing
    { a: nose, b: leftMid, c: leftRootFront, color: base, stroke: crease },
    { a: leftRootFront, b: leftMid, c: leftTip, color: base, stroke: crease },
    { a: leftRootFront, b: leftTip, c: leftRear, color: base, stroke: crease },
    { a: leftRootFront, b: leftRear, c: leftRootRear, color: base, stroke: crease },
    // Right wing
    { a: nose, b: rightRootFront, c: rightMid, color: base, stroke: crease },
    { a: rightRootFront, b: rightTip, c: rightMid, color: base, stroke: crease },
    { a: rightRootFront, b: rightRear, c: rightTip, color: base, stroke: crease },
    { a: rightRootFront, b: rightRootRear, c: rightRear, color: base, stroke: crease }
  );
  if (bp.decal !== "none") {
    const stripeInnerL = { x: -2, y: 0.34, z: -0.6 };
    const stripeOuterL = { x: -tipX * 0.68, y: tipY * 0.66 + 0.14, z: tipZ * 0.65 };
    const stripeRearL = { x: -rearX * 0.62, y: tipY * 0.56 + 0.14, z: rearZ * 0.72 };
    const stripeInnerR = { x: 2, y: 0.34, z: -0.6 };
    const stripeOuterR = { x: tipX * 0.68, y: tipY * 0.66 + 0.14, z: tipZ * 0.65 };
    const stripeRearR = { x: rearX * 0.62, y: tipY * 0.56 + 0.14, z: rearZ * 0.72 };
    tris.push(
      { a: stripeInnerL, b: stripeOuterL, c: stripeRearL, color: accent },
      { a: stripeInnerR, b: stripeRearR, c: stripeOuterR, color: accent }
    );
    if (bp.decal === "chevron-bolt" || bp.decal === "shark-mouth") {
      tris.push(
        {
          a: { x: 0, y: 0.58, z: noseZ * 0.62 },
          b: { x: -1.6, y: 0.32, z: noseZ * 0.2 },
          c: { x: 0, y: 0.58, z: noseZ * 0.34 },
          color: accent
        },
        {
          a: { x: 0, y: 0.58, z: noseZ * 0.62 },
          b: { x: 0, y: 0.58, z: noseZ * 0.34 },
          c: { x: 1.6, y: 0.32, z: noseZ * 0.2 },
          color: accent
        }
      );
    }
  }
  if (bp.tail === "twin-vtail") {
    for (const side of [-1, 1]) {
      const f0 = { x: side * 1.15, y: 0.25, z: -3.2 };
      const f1 = { x: side * 1.35, y: 0.22, z: -6.7 };
      const f2 = { x: side * 2.55, y: 2.35, z: -7.1 };
      const f3 = { x: side * 2.05, y: 2.15, z: -4.8 };
      tris.push(
        { a: f0, b: f1, c: f2, color: accent, stroke: crease },
        { a: f0, b: f2, c: f3, color: accent, stroke: crease }
      );
    }
  } else if (bp.tail === "canard-delta") {
    for (const side of [-1, 1]) {
      tris.push({
        a: { x: side * 0.7, y: 0.22, z: 4.8 },
        b: { x: side * 3.1, y: 0.45, z: 2.5 },
        c: { x: side * 1, y: 0.2, z: 2.2 },
        color: accent,
        stroke: crease
      });
    }
    tris.push({
      a: { x: 0, y: 0.4, z: -3.4 },
      b: { x: 0, y: 0.35, z: -6.9 },
      c: { x: 0, y: 2.25, z: -6.5 },
      color: accent,
      stroke: crease
    });
  } else if (bp.tail === "high-t") {
    tris.push(
      {
        a: { x: 0, y: 0.4, z: -3.6 },
        b: { x: 0, y: 0.35, z: -6.9 },
        c: { x: 0, y: 2.6, z: -6.7 },
        color: accent,
        stroke: crease
      },
      {
        a: { x: -3, y: 2.55, z: -6.8 },
        b: { x: 3, y: 2.55, z: -6.8 },
        c: { x: 0, y: 2.6, z: -5.4 },
        color: accent,
        stroke: crease
      }
    );
  } else {
    for (const side of [-1, 1]) {
      tris.push({
        a: { x: side * tipX * 0.92, y: tipY, z: tipZ + 1 },
        b: { x: side * tipX, y: tipY, z: tipZ - 0.8 },
        c: { x: side * (tipX + 0.5), y: tipY + 1.45, z: tipZ - 1.1 },
        color: accent,
        stroke: crease
      });
    }
    tris.push({
      a: { x: 0, y: 0.4, z: -4.2 },
      b: { x: 0, y: 0.35, z: -6.8 },
      c: { x: 0, y: 1.75, z: -6.6 },
      color: accent,
      stroke: crease
    });
  }
  if (bp.nose === "reinforced-bumper") {
    tris.push(
      { a: { x: 0, y: 0.3, z: noseZ + 0.9 }, b: { x: -1.1, y: 0.1, z: noseZ - 1.4 }, c: { x: 1.1, y: 0.1, z: noseZ - 1.4 }, color: accent }
    );
  } else if (bp.nose === "twin-intake") {
    for (const side of [-1, 1]) {
      tris.push({
        a: { x: side * 1.1, y: -0.25, z: 3.2 },
        b: { x: side * 1.9, y: -0.15, z: 1.6 },
        c: { x: side * 1.3, y: 0.2, z: 1.6 },
        color: "#0f172a"
      });
    }
  } else if (bp.nose === "paperclip-heavy") {
    tris.push({
      a: { x: -0.35, y: 0.35, z: noseZ - 0.4 },
      b: { x: 0.35, y: 0.35, z: noseZ - 0.4 },
      c: { x: 0, y: 0.5, z: noseZ - 3 },
      color: "#cbd5e1"
    });
  }
  const cFront = { x: 0, y: 0.62, z: 4.1 };
  const cTop = { x: 0, y: 1.28, z: 1.6 };
  const cRear = { x: 0, y: 0.62, z: -1.2 };
  const cLeft = { x: -0.78, y: 0.45, z: 1.5 };
  const cRight = { x: 0.78, y: 0.45, z: 1.5 };
  tris.push(
    { a: cFront, b: cLeft, c: cTop, color: "#38bdf8", alpha: 0.85 },
    { a: cFront, b: cTop, c: cRight, color: "#0ea5e9", alpha: 0.85 },
    { a: cTop, b: cLeft, c: cRear, color: "#0369a1", alpha: 0.85 },
    { a: cTop, b: cRear, c: cRight, color: "#0284c7", alpha: 0.85 }
  );
  const flameIntensity = wepActive ? 1.35 : Math.max(0.28, throttle * 0.82);
  const flicker = 1 + Math.sin(time * 48) * 0.14;
  const coneLen = (wepActive ? 6.2 : 2.9) * flameIntensity * flicker;
  const outerCol = wepActive ? "#f97316" : bp.propulsion === "glide-capacitor" ? "#34d399" : "#38bdf8";
  const coreCol = wepActive ? "#fef08a" : "#e0f2fe";
  const addAfterburnerCone = (nx, ny, nz, radius) => {
    const tip = { x: nx, y: ny, z: nz - coneLen };
    const coreTip = { x: nx, y: ny, z: nz - coneLen * 0.56 };
    const pTop = { x: nx, y: ny + radius, z: nz };
    const pBot = { x: nx, y: ny - radius, z: nz };
    const pL = { x: nx - radius, y: ny, z: nz };
    const pR = { x: nx + radius, y: ny, z: nz };
    tris.push(
      { a: pTop, b: pR, c: pBot, color: "#1e293b" },
      { a: pTop, b: pBot, c: pL, color: "#0f172a" }
    );
    tris.push(
      { a: pTop, b: pR, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 },
      { a: pR, b: pBot, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 },
      { a: pBot, b: pL, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 },
      { a: pL, b: pTop, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 }
    );
    const cr = radius * 0.52;
    const cTopP = { x: nx, y: ny + cr, z: nz - 0.1 };
    const cBotP = { x: nx, y: ny - cr, z: nz - 0.1 };
    const cLP = { x: nx - cr, y: ny, z: nz - 0.1 };
    const cRP = { x: nx + cr, y: ny, z: nz - 0.1 };
    tris.push(
      { a: cTopP, b: cRP, c: coreTip, color: coreCol, emissive: true, alpha: 0.95 },
      { a: cBotP, b: cLP, c: coreTip, color: coreCol, emissive: true, alpha: 0.95 }
    );
  };
  if (bp.propulsion === "dual-pulse" || bp.wing === "tomcat-sweep") {
    addAfterburnerCone(-1.15, -0.15, tailZ, 0.58);
    addAfterburnerCone(1.15, -0.15, tailZ, 0.58);
  } else {
    addAfterburnerCone(0, -0.12, tailZ, 0.76);
  }
  return { tris, leftTip, rightTip };
}
function renderPaperPlane3D(ctx, bp, worldPos, planeBasis, camPos, camBasis, width, height, options = {}) {
  const {
    scale = 1,
    wepActive = false,
    throttle = 0.75,
    showFoldLines = true,
    hitFlash = 0,
    time = 0,
    fovRad = 68 * Math.PI / 180
  } = options;
  const centerCam = worldToCamera(worldPos, camPos, camBasis);
  if (centerCam.z <= 2.5) {
    return { visible: false, screenX: 0, screenY: 0, depth: centerCam.z };
  }
  const centerProj = projectCameraPoint(centerCam, width, height, fovRad);
  const { tris, leftTip, rightTip } = buildPaperJetMesh(bp, throttle, wepActive, time);
  const drawList = [];
  for (const tri of tris) {
    const wa = localToWorld(tri.a, worldPos, planeBasis, scale);
    const wb = localToWorld(tri.b, worldPos, planeBasis, scale);
    const wc = localToWorld(tri.c, worldPos, planeBasis, scale);
    const ca = worldToCamera(wa, camPos, camBasis);
    const cb = worldToCamera(wb, camPos, camBasis);
    const cc = worldToCamera(wc, camPos, camBasis);
    if (ca.z <= 1.2 || cb.z <= 1.2 || cc.z <= 1.2) continue;
    const pa = projectCameraPoint(ca, width, height, fovRad);
    const pb = projectCameraPoint(cb, width, height, fovRad);
    const pc = projectCameraPoint(cc, width, height, fovRad);
    let fill = tri.color;
    if (hitFlash > 0.15) {
      fill = "#ffffff";
    } else if (!tri.emissive && tri.color.startsWith("#")) {
      const e1 = sub3(wb, wa);
      const e2 = sub3(wc, wa);
      const normal = normalize3(cross3(e1, e2));
      const lit = Math.abs(dot3(normal, SUN_DIR));
      const shade = 0.62 + lit * 0.48;
      fill = shadeColor(tri.color, shade);
    }
    drawList.push({
      ax: pa.x,
      ay: pa.y,
      bx: pb.x,
      by: pb.y,
      cx: pc.x,
      cy: pc.y,
      avgZ: (ca.z + cb.z + cc.z) / 3,
      fill,
      stroke: showFoldLines && !tri.emissive ? tri.stroke : void 0,
      alpha: tri.alpha ?? 1
    });
  }
  drawList.sort((a, b) => b.avgZ - a.avgZ);
  ctx.save();
  ctx.lineJoin = "round";
  for (const d of drawList) {
    ctx.globalAlpha = d.alpha;
    ctx.beginPath();
    ctx.moveTo(d.ax, d.ay);
    ctx.lineTo(d.bx, d.by);
    ctx.lineTo(d.cx, d.cy);
    ctx.closePath();
    ctx.fillStyle = d.fill;
    ctx.fill();
    if (d.stroke) {
      ctx.strokeStyle = d.stroke;
      ctx.lineWidth = centerCam.z < 90 ? 1 : 0.65;
      ctx.globalAlpha = d.alpha * 0.52;
      ctx.stroke();
    }
  }
  ctx.restore();
  const wLeft = localToWorld(leftTip, worldPos, planeBasis, scale);
  const wRight = localToWorld(rightTip, worldPos, planeBasis, scale);
  const cLeft = worldToCamera(wLeft, camPos, camBasis);
  const cRight = worldToCamera(wRight, camPos, camBasis);
  return {
    visible: true,
    screenX: centerProj.x,
    screenY: centerProj.y,
    depth: centerCam.z,
    leftTipScreen: cLeft.z > 1.2 ? projectCameraPoint(cLeft, width, height, fovRad) : void 0,
    rightTipScreen: cRight.z > 1.2 ? projectCameraPoint(cRight, width, height, fovRad) : void 0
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
    name: "Viper Interceptor",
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
    name: "Origami Bomber",
    wing: "wide-glider",
    tail: "high-t",
    nose: "reinforced-bumper",
    propulsion: "glide-capacitor",
    weapon: "confetti-flak",
    paperStock: "stealth-carbon",
    decal: "ace-star",
    primaryColor: "#64748b",
    accentColor: "#f97316"
  },
  "ace-boss": {
    version: 1,
    id: "enemy-boss",
    name: "Ace Boss",
    wing: "stealth-diamond",
    tail: "twin-vtail",
    nose: "paperclip-heavy",
    propulsion: "micro-jet",
    weapon: "laser-beam",
    paperStock: "origami-gold",
    decal: "shark-mouth",
    primaryColor: "#dc2626",
    accentColor: "#facc15"
  }
};
var SUPPLY_DRONE_BLUEPRINT = {
  version: 1,
  id: "supply-drone",
  name: "Supply Drone",
  wing: "wide-glider",
  tail: "high-t",
  nose: "reinforced-bumper",
  propulsion: "glide-capacitor",
  weapon: "staple-twin",
  paperStock: "origami-gold",
  decal: "ace-star",
  primaryColor: "#38bdf8",
  accentColor: "#fde047"
};
var SUN_DIR2 = normalize3({ x: 0.42, y: 0.36, z: 0.83 });
var BASE_FOV_RAD = 68 * Math.PI / 180;
var DogfightArena = class {
  constructor(canvas, sound, callbacks) {
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.hp = 120;
    this.maxHp = 120;
    this.missiles = 6;
    this.maxMissiles = 6;
    this.selectedMissile = "aim9x";
    this.missileLoadout = createMissileLoadout(6);
    this.flares = 14;
    this.maxFlares = 14;
    this.flareCooldown = 0;
    this.missileCooldown = 0;
    this.fireTimer = 0;
    this.invulnTimer = 2.5;
    this.cameraMode = "chase";
    this.camYaw = 0;
    this.camPitch = 0;
    this.camRoll = 0;
    this.currentFovRad = BASE_FOV_RAD;
    this.seekerTargetId = null;
    this.seekerLockProgress = 0;
    this.seekerState = "idle";
    this.enemies = [];
    this.projectiles = [];
    this.activeMissiles = [];
    this.flareDecoys = [];
    this.chaffClouds = [];
    this.particles = [];
    this.laserBeams = [];
    this.clouds = [];
    this.mountains = [];
    this.leftContrail = [];
    this.rightContrail = [];
    this.nextId = 1;
    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.waveBanner = "";
    this.waveBannerTimer = 0;
    this.waveClearDelay = 0;
    this.callout = null;
    this.screenShake = 0;
    this.elapsed = 0;
    this.rafId = null;
    this.lastFrameTime = 0;
    this.running = false;
    this.paused = false;
    this.gameOver = false;
    this.mouseAim = true;
    this.mouseSensitivity = 1;
    this.invertMouseY = false;
    this.bindings = createDefaultControlBindings();
    this.showFoldLines = true;
    this.keys = /* @__PURE__ */ new Set();
    this.mousePos = { x: 640, y: 360 };
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.hudEmitAccum = 0;
    this.contrailAccum = 0;
    this.handleContextMenu = (e) => {
      e.preventDefault();
    };
    this.handleWindowBlur = () => {
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.sound.stopContinuous();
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
      if (this.paused || this.gameOver) return;
      if (matchesBinding(code, this.bindings.toggleCamera)) {
        this.toggleCameraMode();
      } else if (matchesBinding(code, this.bindings.launchMissile)) {
        this.tryFireSelectedMissile();
      } else if (matchesBinding(code, this.bindings.cycleMissile)) {
        this.cycleSelectedMissile();
      } else if (matchesBinding(code, this.bindings.deployCountermeasures)) {
        this.tryPopFlares();
      } else if (matchesBinding(code, this.bindings.toggleAimMode)) {
        this.callbacks.onMouseAimToggle?.();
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
      if (e.button === 2) {
        this.mouseRightDown = true;
        this.tryFireSelectedMissile();
      }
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
    if (opts.mouseSensitivity !== void 0) this.mouseSensitivity = opts.mouseSensitivity;
    if (opts.invertMouseY !== void 0) this.invertMouseY = opts.invertMouseY;
    if (opts.bindings !== void 0) this.bindings = { ...opts.bindings };
  }
  getCameraMode() {
    return this.cameraMode;
  }
  toggleCameraMode() {
    this.cameraMode = this.cameraMode === "chase" ? "cockpit" : "chase";
    this.sound.playFoldClick();
    this.triggerCallout(
      this.cameraMode === "cockpit" ? "DCS GLASS COCKPIT VIEW" : "3D CHASE CAMERA",
      "#42ff87",
      1.3
    );
    this.callbacks.onCameraModeChange?.(this.cameraMode);
    return this.cameraMode;
  }
  start(blueprint) {
    this.blueprint = { ...blueprint };
    this.stats = computeAerodynamics(this.blueprint);
    this.flightConfig = deriveFlight3DConfig(this.blueprint, this.stats);
    this.resize();
    this.aircraft = createInitialAircraftState(this.flightConfig, 1380);
    this.camYaw = this.aircraft.yaw;
    this.camPitch = this.aircraft.pitch;
    this.camRoll = this.aircraft.roll;
    this.currentFovRad = BASE_FOV_RAD;
    this.hp = this.flightConfig.maxHp;
    this.maxHp = this.flightConfig.maxHp;
    this.missileLoadout = createMissileLoadout(this.flightConfig.missileCapacity);
    this.selectedMissile = "aim9x";
    this.missiles = this.missileLoadout.aim9x + this.missileLoadout.aim120c + this.missileLoadout.aim7m;
    this.maxMissiles = this.missiles;
    this.flares = this.flightConfig.flareCapacity;
    this.maxFlares = this.flightConfig.flareCapacity;
    this.flareCooldown = 0;
    this.missileCooldown = 0;
    this.fireTimer = 0;
    this.invulnTimer = 2.8;
    this.cameraMode = "chase";
    this.seekerTargetId = null;
    this.seekerLockProgress = 0;
    this.seekerState = "searching";
    this.enemies = [];
    this.projectiles = [];
    this.activeMissiles = [];
    this.flareDecoys = [];
    this.chaffClouds = [];
    this.particles = [];
    this.laserBeams = [];
    this.leftContrail = [];
    this.rightContrail = [];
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
    this.callout = null;
    this.mousePos = { x: this.width * 0.5, y: this.height * 0.48 };
    this.initEnvironment3D();
    this.spawnWave(1);
    this.callbacks.onCameraModeChange?.(this.cameraMode);
    this.running = true;
    this.lastFrameTime = performance.now();
    this.emitHud();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(this.loop);
  }
  stop() {
    this.running = false;
    this.sound.stopContinuous();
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
    if (paused) this.sound.stopContinuous();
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
    this.canvas.addEventListener("contextmenu", this.handleContextMenu);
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
    this.canvas.removeEventListener("contextmenu", this.handleContextMenu);
  }
  triggerCallout(text, color = "#42ff87", duration = 1.65) {
    this.callout = { text, color, timer: duration, maxTimer: duration };
  }
  initEnvironment3D() {
    this.clouds = [];
    for (let i = 0; i < 32; i++) {
      const ang = i / 32 * Math.PI * 2 + i % 5 * 0.25;
      const dist = 600 + i * 397 % 3400;
      this.clouds.push({
        pos: {
          x: Math.sin(ang) * dist,
          y: 650 + i * 211 % 3100,
          z: Math.cos(ang) * dist + 900
        },
        scale: 52 + i * 37 % 85,
        yaw: i * 0.7 % (Math.PI * 2)
      });
    }
    this.mountains = [];
    for (let i = 0; i < 22; i++) {
      const ang = i / 22 * Math.PI * 2;
      const ringDist = 2400 + i % 3 * 1450;
      const height = 220 + i * 97 % 340;
      this.mountains.push({
        x: Math.sin(ang) * ringDist,
        z: Math.cos(ang) * ringDist + 1100,
        radius: 340 + i * 61 % 280,
        height,
        colorA: i % 2 === 0 ? "#0d345c" : "#103c68",
        colorB: i % 2 === 0 ? "#08203a" : "#0a2746"
      });
    }
  }
  spawnWave(waveNum) {
    this.wave = waveNum;
    const plan = buildWavePlan(waveNum);
    this.waveBanner = plan.banner;
    this.waveBannerTimer = 2.6;
    if (plan.isBossWave) {
      this.sound.playBossWarning();
    }
    let spawnIndex = 0;
    for (const group of plan.enemies) {
      for (let i = 0; i < group.count; i++) {
        this.spawnEnemy3D(group.kind, plan.hpScale, plan.speedScale, plan.banner, spawnIndex++);
      }
    }
  }
  spawnEnemy3D(kind, hpScale, speedScale, waveTitle, index) {
    const pBasis = computeBasisFromEuler(this.aircraft.yaw, 0, 0);
    const spreadAngles = [-0.28, 0.24, -0.05, 0.42, -0.45, 0.14, -0.18, 0.34];
    const relAng = spreadAngles[index % spreadAngles.length] + (Math.random() - 0.5) * 0.12;
    const dist = kind === "ace-boss" ? 1950 : 950 + index % 4 * 320 + Math.random() * 260;
    const altOffset = (index % 3 - 1) * 210 + (Math.random() - 0.5) * 140;
    const dirX = Math.sin(this.aircraft.yaw + relAng);
    const dirZ = Math.cos(this.aircraft.yaw + relAng);
    const spawnPos = {
      x: this.aircraft.pos.x + dirX * dist,
      y: clamp2(this.aircraft.pos.y + altOffset, 420, 4200),
      z: this.aircraft.pos.z + dirZ * dist
    };
    const heading = wrapAngle(this.aircraft.yaw + Math.PI + (Math.random() - 0.5) * 0.8);
    if (kind === "target-drone") {
      const dronePos = {
        x: this.aircraft.pos.x + pBasis.forward.x * (1200 + index * 200) + pBasis.right.x * (index % 2 === 0 ? -420 : 420),
        y: clamp2(this.aircraft.pos.y + 110, 600, 3200),
        z: this.aircraft.pos.z + pBasis.forward.z * (1200 + index * 200) + pBasis.right.z * (index % 2 === 0 ? -420 : 420)
      };
      const maxHp2 = Math.round(35 * hpScale);
      this.enemies.push({
        id: this.nextId++,
        kind,
        name: "SUPPLY DRONE",
        pos: dronePos,
        vel: { x: Math.sin(heading) * 65, y: 0, z: Math.cos(heading) * 65 },
        yaw: heading,
        pitch: 0,
        roll: 0,
        speed: 70,
        turnRate: 0.45,
        hp: maxHp2,
        maxHp: maxHp2,
        radius: 26,
        scale: 1.5,
        fireTimer: 999,
        missileTimer: 999,
        aiTimer: 2,
        orbitSign: index % 2 === 0 ? 1 : -1,
        preferredAlt: dronePos.y,
        scoreValue: 200,
        blueprint: SUPPLY_DRONE_BLUEPRINT,
        hitFlash: 0,
        bossPhase: 1,
        trail: []
      });
      return;
    }
    const spec = kind === "scout-dart" ? { hp: 46, speed: 128, turn: 0.92, radius: 22, scale: 1.55, score: 180, fire: 2.2, missile: 999 } : kind === "interceptor" ? { hp: 68, speed: 158, turn: 1.25, radius: 23, scale: 1.65, score: 300, fire: 1.65, missile: 9.5 } : kind === "paper-bomber" ? { hp: 145, speed: 102, turn: 0.58, radius: 34, scale: 2.35, score: 480, fire: 2, missile: 13 } : { hp: 460, speed: 148, turn: 1.05, radius: 44, scale: 3, score: 1800, fire: 1.2, missile: 6.5 };
    const maxHp = Math.round(spec.hp * hpScale);
    const bossName = kind === "ace-boss" ? waveTitle.replace(/^WARNING:\s*ACE BOSS\s*—\s*/i, "") : ENEMY_BLUEPRINTS[kind].name;
    this.enemies.push({
      id: this.nextId++,
      kind,
      name: bossName,
      pos: spawnPos,
      vel: { x: Math.sin(heading) * spec.speed, y: 0, z: Math.cos(heading) * spec.speed },
      yaw: heading,
      pitch: 0,
      roll: 0,
      speed: spec.speed * speedScale,
      turnRate: spec.turn,
      hp: maxHp,
      maxHp,
      radius: spec.radius,
      scale: spec.scale,
      fireTimer: 1.8 + Math.random() * spec.fire,
      missileTimer: spec.missile < 100 ? 4.5 + Math.random() * spec.missile : 999,
      aiTimer: 2 + Math.random() * 3,
      orbitSign: index % 2 === 0 ? 1 : -1,
      preferredAlt: clamp2(spawnPos.y, 550, 3800),
      scoreValue: spec.score,
      blueprint: ENEMY_BLUEPRINTS[kind],
      hitFlash: 0,
      bossPhase: 1,
      trail: []
    });
  }
  cycleSelectedMissile() {
    const curIdx = MISSILE_ORDER.indexOf(this.selectedMissile);
    for (let step = 1; step <= MISSILE_ORDER.length; step++) {
      const candidate = MISSILE_ORDER[(curIdx + step) % MISSILE_ORDER.length];
      if ((this.missileLoadout[candidate] ?? 0) > 0 || step === MISSILE_ORDER.length) {
        this.selectedMissile = candidate;
        break;
      }
    }
    this.seekerLockProgress = 0;
    const spec = MISSILE_SPECS[this.selectedMissile];
    this.sound.playFoldClick();
    this.triggerCallout(
      `SELECTED ${spec.code} (${spec.foxCall} \xB7 ${spec.guidanceLabel})`,
      "#38bdf8",
      1.35
    );
  }
  tryFireSelectedMissile() {
    if ((this.missileLoadout[this.selectedMissile] ?? 0) <= 0) {
      const nextWithAmmo = MISSILE_ORDER.find((id) => (this.missileLoadout[id] ?? 0) > 0);
      if (nextWithAmmo) this.selectedMissile = nextWithAmmo;
    }
    const spec = MISSILE_SPECS[this.selectedMissile];
    const remaining = this.missileLoadout[this.selectedMissile] ?? 0;
    if (remaining <= 0 || this.missileCooldown > 0) {
      if (this.missiles <= 0) this.triggerCallout("WINCHESTER \u2014 NO MISSILES LEFT", "#fbbf24", 1.2);
      return;
    }
    const canFireLocked = this.seekerState === "locked" && this.seekerTargetId !== null;
    const canQuickFire = this.seekerLockProgress >= 0.55 && this.seekerTargetId !== null;
    if (!canFireLocked && !canQuickFire) {
      this.triggerCallout(`NO ${spec.guidance.toUpperCase()} LOCK \u2014 KEEP BOGIE IN SEEKER`, "#fbbf24", 1.25);
      return;
    }
    const basis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    const sideOffset = this.missiles % 2 === 0 ? -4.5 : 4.5;
    const spawnPos = add3(
      this.aircraft.pos,
      add3(scale3(basis.right, sideOffset), add3(scale3(basis.forward, 6), scale3(basis.up, -1.2)))
    );
    const missile = createRealMissile3D({
      id: this.nextId++,
      archetype: this.selectedMissile,
      fromPlayer: true,
      pos: spawnPos,
      launchDir: basis.forward,
      launcherSpeed: this.aircraft.speed,
      targetId: this.seekerTargetId,
      damageBonus: Math.round(this.stats.firepower * 0.45)
    });
    this.activeMissiles.push(missile);
    this.missileLoadout[this.selectedMissile] = Math.max(0, remaining - 1);
    this.missiles = this.missileLoadout.aim9x + this.missileLoadout.aim120c + this.missileLoadout.aim7m;
    this.missileCooldown = 0.65;
    this.screenShake = Math.max(this.screenShake, 5);
    this.sound.playFox2Launch();
    this.triggerCallout(`${spec.foxCall}! ${spec.code} AWAY`, "#fbbf24", 1.5);
  }
  tryPopFlares() {
    if (this.flares <= 0 || this.flareCooldown > 0) {
      if (this.flares <= 0) this.triggerCallout("COUNTERMEASURES EMPTY", "#ff4d5e", 1.1);
      return;
    }
    const basis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    const burstCount = 5;
    for (let i = 0; i < burstCount; i++) {
      const side = (i % 2 === 0 ? 1 : -1) * (22 + Math.random() * 24);
      const down = -20 - Math.random() * 22;
      const back = -38 - Math.random() * 25;
      const ejectionVel = add3(
        scale3(basis.right, side),
        add3(scale3(basis.up, down), scale3(basis.forward, back))
      );
      this.flareDecoys.push({
        pos: add3(this.aircraft.pos, scale3(basis.forward, -6)),
        vel: add3(scale3(this.aircraft.vel, 0.55), ejectionVel),
        life: 3.4,
        maxLife: 3.4,
        heatSignature: 0.96
      });
      this.chaffClouds.push({
        pos: add3(this.aircraft.pos, scale3(basis.forward, -8)),
        vel: add3(scale3(this.aircraft.vel, 0.25), scale3(ejectionVel, 0.8)),
        life: 4.2,
        maxLife: 4.2,
        rcsStrength: 0.92
      });
    }
    this.flares--;
    this.flareCooldown = 0.45;
    this.sound.playFlarePop();
    this.triggerCallout("FLARES + CHAFF DEPLOYED!", "#fde047", 1.1);
  }
  getCameraTransform() {
    const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    if (this.cameraMode === "cockpit") {
      const camPos2 = add3(
        this.aircraft.pos,
        add3(scale3(planeBasis.forward, 2.5), scale3(planeBasis.up, 1.35))
      );
      return { camPos: camPos2, camBasis: planeBasis };
    }
    const chaseRollFactor = this.mouseAim ? 0.14 : 0.42;
    const camBasis = computeBasisFromEuler(this.camYaw, this.camPitch, this.camRoll * chaseRollFactor);
    const trailDist = this.aircraft.wepActive ? 35 : 31;
    const liftHeight = 7.4;
    const camPos = add3(
      this.aircraft.pos,
      add3(scale3(camBasis.forward, -trailDist), scale3(camBasis.up, liftHeight))
    );
    return { camPos, camBasis };
  }
  update(dt) {
    this.elapsed += dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 26);
    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.flareCooldown > 0) this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    if (this.missileCooldown > 0) this.missileCooldown = Math.max(0, this.missileCooldown - dt);
    if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
    if (this.callout) {
      this.callout.timer -= dt;
      if (this.callout.timer <= 0) this.callout = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
    this.updatePlayerFlight(dt);
    this.updateSeeker(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateMissiles(dt);
    this.updateFlares(dt);
    this.updateParticles(dt);
    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      this.laserBeams[i].life -= dt;
      if (this.laserBeams[i].life <= 0) this.laserBeams.splice(i, 1);
    }
    const hostilesLeft = this.enemies.filter((e) => e.kind !== "target-drone").length;
    if (hostilesLeft === 0) {
      if (this.waveClearDelay <= 0) {
        this.waveClearDelay = 2.4;
        this.sound.playWaveClear();
        this.triggerCallout(`WAVE ${this.wave} CLEAR! REARMED +2 MISSILES`, "#42ff87", 2.2);
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.18));
        this.missileLoadout.aim9x += 1;
        this.missileLoadout.aim120c += 1;
        this.missiles = this.missileLoadout.aim9x + this.missileLoadout.aim120c + this.missileLoadout.aim7m;
        this.maxMissiles = Math.max(this.maxMissiles, this.missiles);
        this.flares = Math.min(this.maxFlares, this.flares + 4);
      } else {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.spawnWave(this.wave + 1);
        }
      }
    }
  }
  updatePlayerFlight(dt) {
    const keyRollLeft = isActionPressed(this.keys, this.bindings, "rollLeft") || this.keys.has("ArrowLeft");
    const keyRollRight = isActionPressed(this.keys, this.bindings, "rollRight") || this.keys.has("ArrowRight");
    const keyPitchUp = isActionPressed(this.keys, this.bindings, "pitchUp") || this.keys.has("ArrowDown");
    const keyPitchDown = isActionPressed(this.keys, this.bindings, "pitchDown") || this.keys.has("ArrowUp");
    const keyYawLeft = isActionPressed(this.keys, this.bindings, "yawLeft");
    const keyYawRight = isActionPressed(this.keys, this.bindings, "yawRight");
    const keyThrottleUp = isActionPressed(this.keys, this.bindings, "throttleUp");
    const keyThrottleDown = isActionPressed(this.keys, this.bindings, "throttleDown");
    const wantsWep = keyThrottleUp && this.aircraft.throttle >= 0.96;
    const wantsFire = isActionPressed(this.keys, this.bindings, "fireCannon") || this.mouseLeftDown;
    let rollInput = (keyRollRight ? 1 : 0) - (keyRollLeft ? 1 : 0);
    let pitchInput = (keyPitchUp ? 1 : 0) - (keyPitchDown ? 1 : 0);
    let yawInput = (keyYawRight ? 1 : 0) - (keyYawLeft ? 1 : 0);
    const throttleDelta = (keyThrottleUp ? 1 : 0) - (keyThrottleDown ? 1 : 0);
    const manualStickActive = rollInput !== 0 || pitchInput !== 0;
    if (this.mouseAim && !manualStickActive) {
      const { camBasis } = this.getCameraTransform();
      const focal = this.height * 0.5 / Math.tan(this.currentFovRad * 0.5);
      const nx = (this.mousePos.x - this.width * 0.5) / focal * this.mouseSensitivity;
      const rawNy = -((this.mousePos.y - this.height * 0.5) / focal) * this.mouseSensitivity;
      const ny = this.invertMouseY ? -rawNy : rawNy;
      const desiredDir = normalize3(
        add3(camBasis.forward, add3(scale3(camBasis.right, nx), scale3(camBasis.up, ny)))
      );
      const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
      const instr = computeVirtualInstructorInputs(planeBasis, desiredDir, this.aircraft.roll, this.mouseSensitivity);
      pitchInput = instr.pitchInput;
      rollInput = instr.rollInput;
      if (yawInput === 0) yawInput = instr.yawInput;
    } else if (!manualStickActive && Math.abs(this.aircraft.roll) > 0.01) {
      if (Math.abs(this.aircraft.roll) < 0.12) {
        rollInput = -this.aircraft.roll * 1.4;
      }
    }
    this.aircraft = stepAircraftFlight3D(
      this.aircraft,
      {
        pitchInput,
        rollInput,
        yawInput,
        throttleDelta,
        wepRequested: wantsWep
      },
      this.flightConfig,
      dt
    );
    if (this.aircraft.wepActive) {
      this.sound.playBoostPulse();
    }
    if (this.aircraft.pullUpWarning) {
      this.sound.playCockpitWarning("pullup");
    } else if (this.aircraft.stalling) {
      this.sound.playCockpitWarning("stall");
    } else if (this.aircraft.overGWarning) {
      this.sound.playCockpitWarning("overg");
    }
    const yawErr = wrapAngle(this.aircraft.yaw - this.camYaw);
    this.camYaw = wrapAngle(this.camYaw + yawErr * Math.min(1, dt * 7.5));
    this.camPitch += (this.aircraft.pitch - this.camPitch) * Math.min(1, dt * 7.5);
    const rollErr = wrapAngle(this.aircraft.roll - this.camRoll);
    this.camRoll = wrapAngle(this.camRoll + rollErr * Math.min(1, dt * 6.5));
    const targetFov = this.aircraft.wepActive ? 76 * Math.PI / 180 : BASE_FOV_RAD;
    this.currentFovRad += (targetFov - this.currentFovRad) * Math.min(1, dt * 4.5);
    this.contrailAccum += dt;
    if (this.contrailAccum >= 0.025) {
      this.contrailAccum = 0;
      const basis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
      const wingSpan = this.blueprint.wing === "wide-glider" ? 8.2 : 6.1;
      const leftTip = add3(
        this.aircraft.pos,
        add3(scale3(basis.right, -wingSpan), scale3(basis.forward, -4.5))
      );
      const rightTip = add3(
        this.aircraft.pos,
        add3(scale3(basis.right, wingSpan), scale3(basis.forward, -4.5))
      );
      this.leftContrail.push(leftTip);
      this.rightContrail.push(rightTip);
      if (this.leftContrail.length > 34) this.leftContrail.shift();
      if (this.rightContrail.length > 34) this.rightContrail.shift();
    }
    if (wantsFire && this.fireTimer <= 0) {
      this.firePlayerWeapon();
    }
  }
  firePlayerWeapon() {
    const basis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    const w = this.blueprint.weapon;
    this.fireTimer = this.flightConfig.cannonFireInterval;
    this.sound.playWeapon(w);
    const muzzleVel = this.flightConfig.muzzleVelocityMs;
    const baseVel = this.aircraft.vel;
    if (w === "laser-beam") {
      const beamLen = 2200;
      const start = add3(this.aircraft.pos, scale3(basis.forward, 8));
      const end = add3(start, scale3(basis.forward, beamLen));
      this.laserBeams.push({ start, end, life: 0.14, maxLife: 0.14, color: "#f43f5e" });
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const toE = sub3(e.pos, start);
        const along = dot3(toE, basis.forward);
        if (along > 0 && along < beamLen) {
          const closest = add3(start, scale3(basis.forward, along));
          const perpDist = dist3(e.pos, closest);
          if (perpDist <= e.radius + 14) {
            this.damageEnemy(e, this.flightConfig.cannonDamage * 1.15);
          }
        }
      }
      return;
    }
    if (w === "confetti-flak") {
      const colors = ["#f472b6", "#38bdf8", "#fde047", "#4ade80", "#fb923c"];
      for (let i = 0; i < 5; i++) {
        const sx = (Math.random() - 0.5) * 0.095;
        const sy = (Math.random() - 0.5) * 0.095;
        const dir = normalize3(
          add3(basis.forward, add3(scale3(basis.right, sx), scale3(basis.up, sy)))
        );
        const pos = add3(this.aircraft.pos, scale3(basis.forward, 9));
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: "flak",
          pos,
          prevPos: pos,
          vel: add3(baseVel, scale3(dir, muzzleVel)),
          damage: this.flightConfig.cannonDamage,
          radius: 10,
          life: 1.5,
          maxLife: 1.5,
          color: colors[i % colors.length]
        });
      }
      return;
    }
    if (w === "rubber-homing") {
      const pos = add3(this.aircraft.pos, scale3(basis.forward, 9));
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        kind: "homing-dart",
        pos,
        prevPos: pos,
        vel: add3(baseVel, scale3(basis.forward, muzzleVel)),
        damage: this.flightConfig.cannonDamage,
        radius: 12,
        life: 2.8,
        maxLife: 2.8,
        color: "#fbbf24",
        targetId: this.seekerTargetId ?? void 0
      });
      return;
    }
    for (const side of [-3.4, 3.4]) {
      const spreadX = (Math.random() - 0.5) * 0.012;
      const spreadY = (Math.random() - 0.5) * 0.012;
      const dir = normalize3(
        add3(basis.forward, add3(scale3(basis.right, spreadX), scale3(basis.up, spreadY)))
      );
      const pos = add3(
        this.aircraft.pos,
        add3(scale3(basis.right, side), scale3(basis.forward, 8))
      );
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        kind: "tracer",
        pos,
        prevPos: pos,
        vel: add3(baseVel, scale3(dir, muzzleVel)),
        damage: this.flightConfig.cannonDamage,
        radius: 9,
        life: 2.2,
        maxLife: 2.2,
        color: "#fde047"
      });
    }
  }
  updateSeeker(dt) {
    const basis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    const prevState = this.seekerState;
    const spec = MISSILE_SPECS[this.selectedMissile];
    const selAmmo = this.missileLoadout[this.selectedMissile] ?? 0;
    const candidates = this.enemies.map((e) => ({ id: e.id, pos: e.pos }));
    const res = updateSeekerLock(
      this.aircraft.pos,
      basis.forward,
      candidates,
      this.seekerTargetId,
      this.seekerLockProgress,
      dt,
      Math.max(this.flightConfig.seekerRangeM, spec.maxRangeM),
      spec.seekerConeDeg * Math.PI / 180,
      spec.lockTimeSec
    );
    this.seekerTargetId = res.targetId;
    this.seekerLockProgress = res.lockProgress;
    this.seekerState = selAmmo > 0 ? res.state : "idle";
    if (prevState !== "locked" && this.seekerState === "locked") {
      const mslKey = formatKeyCodeLabel(this.bindings.launchMissile);
      this.triggerCallout(`${spec.guidance.toUpperCase()} LOCK \u2014 ${spec.code} ${spec.foxCall} [${mslKey}]`, "#ff4d5e", 1.1);
    }
    this.sound.updateSeekerTone(
      this.seekerState,
      this.seekerLockProgress,
      selAmmo > 0 && !this.paused && !this.gameOver
    );
  }
  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      e.fireTimer -= dt;
      e.missileTimer -= dt;
      e.aiTimer -= dt;
      if (e.kind === "ace-boss") {
        const ratio = e.hp / Math.max(1, e.maxHp);
        e.bossPhase = ratio < 0.35 ? 3 : ratio < 0.68 ? 2 : 1;
      }
      const toPlayer = sub3(this.aircraft.pos, e.pos);
      const dist = len3(toPlayer);
      let desiredDir;
      if (e.kind === "target-drone") {
        const nextYaw = wrapAngle(e.yaw + dt * 0.28 * e.orbitSign);
        desiredDir = { x: Math.sin(nextYaw), y: clamp2((e.preferredAlt - e.pos.y) * 2e-3, -0.15, 0.15), z: Math.cos(nextYaw) };
      } else {
        if (dist < 280) {
          const away = normalize3(scale3(toPlayer, -1));
          const side = normalize3({ x: -away.z * e.orbitSign, y: 0.25, z: away.x * e.orbitSign });
          desiredDir = normalize3(add3(away, scale3(side, 0.9)));
        } else if (dist > 2600) {
          desiredDir = normalize3(toPlayer);
        } else {
          const lead = computeLeadInterceptPoint3D(e.pos, e.vel, this.aircraft.pos, this.aircraft.vel, 520);
          const toLead = normalize3(sub3(lead, e.pos));
          const weave = Math.sin(this.elapsed * 0.9 + e.id) * 0.22;
          desiredDir = normalize3({
            x: toLead.x + -toLead.z * weave,
            y: toLead.y + clamp2((e.preferredAlt - e.pos.y) * 5e-4, -0.18, 0.18),
            z: toLead.z + toLead.x * weave
          });
        }
      }
      const desiredYaw = Math.atan2(desiredDir.x, desiredDir.z);
      const desiredPitch = Math.asin(clamp2(desiredDir.y, -0.78, 0.78));
      const yawDiff = wrapAngle(desiredYaw - e.yaw);
      const maxTurn = e.turnRate * dt;
      e.yaw = wrapAngle(e.yaw + clamp2(yawDiff, -maxTurn, maxTurn));
      e.pitch += clamp2(desiredPitch - e.pitch, -maxTurn * 0.7, maxTurn * 0.7);
      e.pitch = clamp2(e.pitch, -0.95, 0.95);
      const targetRoll = clamp2(yawDiff * 2.2, -1.15, 1.15);
      e.roll += (targetRoll - e.roll) * Math.min(1, dt * 5);
      const eBasis = computeBasisFromEuler(e.yaw, e.pitch, e.roll);
      e.vel = scale3(eBasis.forward, e.speed);
      e.pos = add3(e.pos, scale3(e.vel, dt));
      if (e.pos.y < 140) {
        e.pos.y = 140;
        e.pitch = Math.max(e.pitch, 0.2);
      }
      if (Math.random() < 0.45) {
        e.trail.push({ ...e.pos });
        if (e.trail.length > 18) e.trail.shift();
      }
      if (e.kind !== "target-drone" && e.fireTimer <= 0 && dist < 1350 && dist > 140) {
        const align = dot3(eBasis.forward, normalize3(toPlayer));
        if (align > 0.88) {
          e.fireTimer = e.kind === "ace-boss" ? 0.55 : e.kind === "interceptor" ? 1.05 : 1.55;
          const aim = normalize3(
            add3(normalize3(toPlayer), {
              x: (Math.random() - 0.5) * 0.06,
              y: (Math.random() - 0.5) * 0.06,
              z: (Math.random() - 0.5) * 0.06
            })
          );
          const muzzle = add3(e.pos, scale3(eBasis.forward, 10));
          this.projectiles.push({
            id: this.nextId++,
            fromPlayer: false,
            kind: "enemy-tracer",
            pos: muzzle,
            prevPos: muzzle,
            vel: scale3(aim, 490),
            damage: e.kind === "ace-boss" ? 14 : 9,
            radius: 7,
            life: 2.6,
            maxLife: 2.6,
            color: "#fb7185"
          });
        }
      }
      if (e.missileTimer <= 0 && dist < 2400 && dist > 380 && this.invulnTimer <= 0) {
        const align = dot3(eBasis.forward, normalize3(toPlayer));
        if (align > 0.72) {
          e.missileTimer = e.kind === "ace-boss" ? 7.5 : 12.5;
          const enemyArchetype = e.kind === "ace-boss" ? "aim120c" : "aim9x";
          const mPos = add3(e.pos, scale3(eBasis.forward, 12));
          const mObj = createRealMissile3D({
            id: this.nextId++,
            archetype: enemyArchetype,
            fromPlayer: false,
            pos: mPos,
            launchDir: normalize3(toPlayer),
            launcherSpeed: e.speed,
            targetId: null
          });
          mObj.damage = e.kind === "ace-boss" ? 28 : 22;
          this.activeMissiles.push(mObj);
          this.sound.playMissileWarningBeep();
          const eSpec = MISSILE_SPECS[enemyArchetype];
          this.triggerCallout(`WARNING: ENEMY ${eSpec.code} (${eSpec.foxCall}) LAUNCHED!`, "#ff4d5e", 1.7);
        }
      }
    }
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      if (p.kind === "homing-dart" && p.fromPlayer) {
        const target = this.enemies.find((e) => e.id === p.targetId) ?? this.enemies.reduce(
          (best, e) => !best || dist3(p.pos, e.pos) < dist3(p.pos, best.pos) ? e : best,
          null
        );
        if (target && dist3(p.pos, target.pos) < 1600) {
          const speed = len3(p.vel);
          const curDir = normalize3(p.vel);
          const wantDir = normalize3(sub3(target.pos, p.pos));
          const blended = normalize3(add3(curDir, scale3(wantDir, dt * 3.2)));
          p.vel = scale3(blended, speed);
        }
      }
      p.prevPos = { ...p.pos };
      p.pos = add3(p.pos, scale3(p.vel, dt));
      if (p.fromPlayer) {
        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (dist3(p.pos, e.pos) <= e.radius + p.radius + 10) {
            this.damageEnemy(e, p.damage);
            hit = true;
            break;
          }
        }
        if (hit) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (dist3(p.pos, this.aircraft.pos) <= this.flightConfig.hitboxRadiusM + p.radius) {
          this.damagePlayer(p.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }
  updateMissiles(dt) {
    let incomingCount = 0;
    const playerBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    for (let i = this.activeMissiles.length - 1; i >= 0; i--) {
      const m = this.activeMissiles[i];
      const targetEnemy = m.fromPlayer ? this.enemies.find((e) => e.id === m.targetId) ?? null : null;
      if (!m.fromPlayer && !m.spoofedTarget) {
        incomingCount++;
      }
      const stepRes = stepRealMissile3D(
        m,
        {
          targetPos: m.fromPlayer ? targetEnemy ? targetEnemy.pos : null : this.aircraft.pos,
          targetVel: m.fromPlayer ? targetEnemy ? targetEnemy.vel : null : this.aircraft.vel,
          launcherForward: m.fromPlayer ? playerBasis.forward : void 0,
          launcherPos: m.fromPlayer ? this.aircraft.pos : void 0,
          flares: m.fromPlayer ? [] : this.flareDecoys,
          chaff: m.fromPlayer ? [] : this.chaffClouds
        },
        dt
      );
      if (stepRes.spoofedBy) {
        this.triggerCallout(
          stepRes.spoofedBy === "chaff" ? "CHAFF SPOOFED! RADAR MISSILE EVADED" : "FLARE SPOOFED! IR MISSILE EVADED",
          "#42ff87",
          1.6
        );
        this.sound.playPickup();
      } else if (stepRes.wentPitbull && m.fromPlayer) {
        this.triggerCallout("AMRAAM PITBULL \u2014 ACTIVE TERMINAL", "#38bdf8", 1.2);
      }
      if (stepRes.expired) {
        this.spawnExplosion3D(m.pos, 14, "#fde047");
        this.activeMissiles.splice(i, 1);
        continue;
      }
      if ((m.phase === "boost" || m.phase === "sustain") && Math.random() < 0.72) {
        this.particles.push({
          pos: { ...m.pos },
          vel: { x: (Math.random() - 0.5) * 9, y: (Math.random() - 0.5) * 9, z: (Math.random() - 0.5) * 9 },
          size: m.phase === "boost" ? 8.5 : 5.5,
          life: 0.85,
          maxLife: 0.85,
          color: m.fromPlayer ? "#e2e8f0" : "#fca5a5",
          kind: "smoke"
        });
      }
      if (m.fromPlayer) {
        let hitEnemy = stepRes.detonated ? targetEnemy : null;
        if (!hitEnemy) {
          const prox = MISSILE_SPECS[m.archetype].proximityFuzeM;
          for (const e of this.enemies) {
            if (dist3(m.pos, e.pos) <= e.radius + prox) {
              hitEnemy = e;
              break;
            }
          }
        }
        if (hitEnemy) {
          this.damageEnemy(hitEnemy, m.damage);
          this.spawnExplosion3D(m.pos, 28, "#fb923c");
          this.activeMissiles.splice(i, 1);
        }
      } else {
        if (m.spoofedTarget) {
          if (dist3(m.pos, m.spoofedTarget) < 30) {
            this.spawnExplosion3D(m.pos, 18, "#fde047");
            this.activeMissiles.splice(i, 1);
          }
        } else if (stepRes.detonated || dist3(m.pos, this.aircraft.pos) <= this.flightConfig.hitboxRadiusM + 14) {
          this.damagePlayer(m.damage);
          this.spawnExplosion3D(m.pos, 22, "#ff4d5e");
          this.activeMissiles.splice(i, 1);
        }
      }
    }
    if (incomingCount > 0) {
      this.sound.playMissileWarningBeep();
    }
  }
  updateFlares(dt) {
    for (let i = this.flareDecoys.length - 1; i >= 0; i--) {
      const f = this.flareDecoys[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.flareDecoys.splice(i, 1);
        continue;
      }
      f.vel.y -= 12 * dt;
      f.vel = scale3(f.vel, Math.max(0.82, 1 - dt * 0.55));
      f.pos = add3(f.pos, scale3(f.vel, dt));
      f.heatSignature = clamp2(f.life / f.maxLife, 0, 1);
      if (Math.random() < 0.7) {
        this.particles.push({
          pos: { ...f.pos },
          vel: { x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 14, z: (Math.random() - 0.5) * 14 },
          size: 8,
          life: 0.45,
          maxLife: 0.45,
          color: "#fef08a",
          kind: "smoke"
        });
      }
    }
    for (let i = this.chaffClouds.length - 1; i >= 0; i--) {
      const c = this.chaffClouds[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.chaffClouds.splice(i, 1);
        continue;
      }
      c.vel.y -= 4 * dt;
      c.vel = scale3(c.vel, Math.max(0.75, 1 - dt * 1.4));
      c.pos = add3(c.pos, scale3(c.vel, dt));
      c.rcsStrength = clamp2(c.life / c.maxLife, 0, 1);
    }
  }
  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.pos = add3(p.pos, scale3(p.vel, dt));
      if (p.kind === "confetti") {
        p.vel.y -= 18 * dt;
      }
    }
  }
  damageEnemy(enemy, amount) {
    enemy.hp -= amount;
    enemy.hitFlash = 1;
    this.sound.playHit(amount >= 28);
    this.spawnExplosion3D(enemy.pos, 8, "#fde047");
    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx >= 0) this.enemies.splice(idx, 1);
      const isBoss = enemy.kind === "ace-boss";
      this.sound.playExplosion(isBoss);
      this.sound.playSplashConfirm();
      this.screenShake = Math.max(this.screenShake, isBoss ? 14 : 7);
      this.spawnExplosion3D(enemy.pos, isBoss ? 48 : 28, enemy.blueprint.primaryColor);
      this.spawnExplosion3D(enemy.pos, isBoss ? 32 : 16, "#fb923c");
      if (enemy.kind === "target-drone") {
        this.hp = Math.min(this.maxHp, this.hp + 26);
        this.missiles = Math.min(this.maxMissiles, this.missiles + 2);
        this.flares = Math.min(this.maxFlares, this.flares + 4);
        this.triggerCallout("RESUPPLY! +HP +2 FOX-2 +4 FLARES", "#38bdf8", 1.8);
      } else {
        this.kills++;
        this.combo = Math.min(12, this.combo + 1);
        this.comboTimer = 5.5;
        const pts = Math.round(enemy.scoreValue * (1 + (this.combo - 1) * 0.2));
        this.score += pts;
        this.triggerCallout(
          isBoss ? `ACE BOSS DOWN! +${pts}` : `SPLASH ONE! ${enemy.name.toUpperCase()} +${pts}`,
          "#42ff87",
          1.75
        );
      }
    }
  }
  damagePlayer(amount) {
    if (this.invulnTimer > 0 || this.gameOver) return;
    this.hp = Math.max(0, this.hp - amount);
    this.screenShake = Math.max(this.screenShake, 11);
    this.sound.playHit(true);
    if (this.hp <= 0) {
      this.gameOver = true;
      this.sound.stopContinuous();
      this.sound.playExplosion(true);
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
  spawnExplosion3D(pos, count, color) {
    for (let i = 0; i < count; i++) {
      const speed = 28 + Math.random() * 145;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      this.particles.push({
        pos: { ...pos },
        vel: {
          x: Math.cos(theta) * Math.cos(phi) * speed,
          y: Math.sin(phi) * speed,
          z: Math.sin(theta) * Math.cos(phi) * speed
        },
        size: 6 + Math.random() * 12,
        life: 0.45 + Math.random() * 0.9,
        maxLife: 1.35,
        color: i % 3 === 0 ? "#fef08a" : color,
        kind: i % 2 === 0 ? "confetti" : "spark"
      });
    }
  }
  render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    if (this.screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
    }
    const { camPos, camBasis } = this.getCameraTransform();
    const fov = this.currentFovRad;
    this.renderSkyAndHorizon(ctx, w, h, camPos, camBasis, fov);
    this.renderTerrainAndRunway(ctx, w, h, camPos, camBasis, fov);
    this.renderOrigamiClouds3D(ctx, w, h, camPos, camBasis, fov);
    this.renderWorldEntities3D(ctx, w, h, camPos, camBasis, fov);
    if (this.cameraMode === "chase") {
      this.renderPolyline3D(ctx, this.leftContrail, camPos, camBasis, w, h, fov, "rgba(224, 242, 254, 0.42)", 2.2);
      this.renderPolyline3D(ctx, this.rightContrail, camPos, camBasis, w, h, fov, "rgba(224, 242, 254, 0.42)", 2.2);
      const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
      renderPaperPlane3D(ctx, this.blueprint, this.aircraft.pos, planeBasis, camPos, camBasis, w, h, {
        scale: 1,
        wepActive: this.aircraft.wepActive,
        throttle: this.aircraft.throttle,
        showFoldLines: this.showFoldLines,
        time: this.elapsed,
        fovRad: fov
      });
    }
    this.renderTacticalHud(ctx, w, h, camPos, camBasis, fov);
    ctx.restore();
  }
  renderSkyAndHorizon(ctx, w, h, camPos, camBasis, fov) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const focal = h * 0.5 / Math.tan(fov * 0.5);
    const pitch = Math.asin(clamp2(camBasis.forward.y, -0.99, 0.99));
    const roll = Math.atan2(-camBasis.right.y, camBasis.up.y);
    const horizonOffset = Math.tan(pitch) * focal;
    const diag = Math.hypot(w, h) * 1.4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-roll);
    ctx.translate(0, horizonOffset);
    const skyGrad = ctx.createLinearGradient(0, -diag, 0, 0);
    skyGrad.addColorStop(0, "#040c1f");
    skyGrad.addColorStop(0.45, "#0b2550");
    skyGrad.addColorStop(0.8, "#16538e");
    skyGrad.addColorStop(0.95, "#3889be");
    skyGrad.addColorStop(1, "#7dd3fc");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-diag, -diag, diag * 2, diag + 2);
    const gndGrad = ctx.createLinearGradient(0, 0, 0, diag);
    gndGrad.addColorStop(0, "#134268");
    gndGrad.addColorStop(0.18, "#0b2644");
    gndGrad.addColorStop(0.6, "#07172d");
    gndGrad.addColorStop(1, "#040d1b");
    ctx.fillStyle = gndGrad;
    ctx.fillRect(-diag, 0, diag * 2, diag);
    const hazeGrad = ctx.createLinearGradient(0, -48, 0, 48);
    hazeGrad.addColorStop(0, "rgba(125, 211, 252, 0)");
    hazeGrad.addColorStop(0.5, "rgba(186, 230, 253, 0.36)");
    hazeGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(-diag, -48, diag * 2, 96);
    ctx.restore();
    const sunWorld = add3(camPos, scale3(SUN_DIR2, 12e3));
    const sunP = projectPoint3D(sunWorld, camPos, camBasis, w, h, fov, 10);
    if (sunP.visible) {
      ctx.save();
      const sg = ctx.createRadialGradient(sunP.x, sunP.y, 4, sunP.x, sunP.y, 130);
      sg.addColorStop(0, "rgba(255, 253, 240, 0.95)");
      sg.addColorStop(0.18, "rgba(254, 240, 138, 0.52)");
      sg.addColorStop(0.55, "rgba(56, 189, 248, 0.14)");
      sg.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunP.x, sunP.y, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  renderTerrainAndRunway(ctx, w, h, camPos, camBasis, fov) {
    const gridStep = 320;
    const gridExtent = 14;
    const snapX = Math.floor(camPos.x / gridStep) * gridStep;
    const snapZ = Math.floor(camPos.z / gridStep) * gridStep;
    ctx.save();
    for (let i = -gridExtent; i <= gridExtent; i++) {
      const worldX = snapX + i * gridStep;
      const isMajor = Math.abs(Math.round(worldX / gridStep)) % 4 === 0;
      const a = worldToCamera(vec3(worldX, 0, snapZ - gridExtent * gridStep), camPos, camBasis);
      const b = worldToCamera(vec3(worldX, 0, snapZ + gridExtent * gridStep), camPos, camBasis);
      const clipped = clipSegmentToNearPlane(a, b, 20);
      if (clipped) {
        const p1 = projectCameraPoint(clipped[0], w, h, fov);
        const p2 = projectCameraPoint(clipped[1], w, h, fov);
        ctx.strokeStyle = isMajor ? "rgba(56, 189, 248, 0.28)" : "rgba(56, 189, 248, 0.12)";
        ctx.lineWidth = isMajor ? 1.25 : 0.85;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      const worldZ = snapZ + i * gridStep;
      const isMajorZ = Math.abs(Math.round(worldZ / gridStep)) % 4 === 0;
      const c = worldToCamera(vec3(snapX - gridExtent * gridStep, 0, worldZ), camPos, camBasis);
      const d = worldToCamera(vec3(snapX + gridExtent * gridStep, 0, worldZ), camPos, camBasis);
      const clippedZ = clipSegmentToNearPlane(c, d, 20);
      if (clippedZ) {
        const p1 = projectCameraPoint(clippedZ[0], w, h, fov);
        const p2 = projectCameraPoint(clippedZ[1], w, h, fov);
        ctx.strokeStyle = isMajorZ ? "rgba(56, 189, 248, 0.28)" : "rgba(56, 189, 248, 0.12)";
        ctx.lineWidth = isMajorZ ? 1.25 : 0.85;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
    const drawGroundQuad = (pts, fill, stroke) => {
      const camPts = pts.map((pt) => worldToCamera(pt, camPos, camBasis));
      if (camPts.some((cp) => cp.z < 18)) return;
      const scr = camPts.map((cp) => projectCameraPoint(cp, w, h, fov));
      ctx.beginPath();
      scr.forEach((s, idx) => idx === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    };
    drawGroundQuad(
      [vec3(-55, 2, -200), vec3(55, 2, -200), vec3(55, 2, 1800), vec3(-55, 2, 1800)],
      "rgba(15, 23, 42, 0.86)",
      "rgba(125, 211, 252, 0.55)"
    );
    for (let z = -100; z < 1700; z += 140) {
      const a = worldToCamera(vec3(0, 3, z), camPos, camBasis);
      const b = worldToCamera(vec3(0, 3, z + 75), camPos, camBasis);
      const cl = clipSegmentToNearPlane(a, b, 15);
      if (cl) {
        const p1 = projectCameraPoint(cl[0], w, h, fov);
        const p2 = projectCameraPoint(cl[1], w, h, fov);
        ctx.strokeStyle = "rgba(248, 250, 252, 0.78)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
    const sortedMtns = this.mountains.map((m) => ({ m, depth: worldToCamera(vec3(m.x, m.height * 0.4, m.z), camPos, camBasis).z })).filter((item) => item.depth > 60 && item.depth < 7200).sort((a, b) => b.depth - a.depth);
    for (const { m } of sortedMtns) {
      const peak = vec3(m.x, m.height, m.z);
      const b0 = vec3(m.x - m.radius, 0, m.z - m.radius * 0.6);
      const b1 = vec3(m.x + m.radius * 0.85, 0, m.z - m.radius * 0.75);
      const b2 = vec3(m.x + m.radius * 0.7, 0, m.z + m.radius * 0.9);
      const b3 = vec3(m.x - m.radius * 0.8, 0, m.z + m.radius * 0.75);
      const faces = [
        [peak, b0, b1, m.colorA],
        [peak, b1, b2, m.colorB],
        [peak, b2, b3, m.colorA],
        [peak, b3, b0, m.colorB]
      ];
      for (const [v0, v1, v2, col] of faces) {
        const c0 = worldToCamera(v0, camPos, camBasis);
        const c1 = worldToCamera(v1, camPos, camBasis);
        const c2 = worldToCamera(v2, camPos, camBasis);
        if (c0.z < 30 || c1.z < 30 || c2.z < 30) continue;
        const p0 = projectCameraPoint(c0, w, h, fov);
        const p1 = projectCameraPoint(c1, w, h, fov);
        const p2 = projectCameraPoint(c2, w, h, fov);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  renderOrigamiClouds3D(ctx, w, h, camPos, camBasis, fov) {
    const visibleClouds = this.clouds.map((c) => ({ c, cam: worldToCamera(c.pos, camPos, camBasis) })).filter((item) => item.cam.z > 80 && item.cam.z < 5500).sort((a, b) => b.cam.z - a.cam.z);
    ctx.save();
    for (const { c, cam } of visibleClouds) {
      const p = projectCameraPoint(cam, w, h, fov);
      const r = c.scale * p.scale;
      if (r < 6 || p.x < -r * 2.5 || p.x > w + r * 2.5 || p.y < -r * 2 || p.y > h + r * 2) continue;
      const fade = clamp2(1 - cam.z / 5500, 0.12, 0.85) * clamp2((cam.z - 80) / 220, 0, 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = fade * 0.72;
      ctx.beginPath();
      ctx.moveTo(-r * 1.45, r * 0.2);
      ctx.lineTo(-r * 0.55, -r * 0.65);
      ctx.lineTo(r * 0.15, -r * 0.2);
      ctx.lineTo(-r * 0.45, r * 0.35);
      ctx.closePath();
      ctx.fillStyle = "#f0f9ff";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.65);
      ctx.lineTo(r * 0.55, -r * 0.78);
      ctx.lineTo(r * 0.9, -r * 0.05);
      ctx.lineTo(r * 0.15, -r * 0.2);
      ctx.closePath();
      ctx.fillStyle = "#e0f2fe";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.78);
      ctx.lineTo(r * 1.5, r * 0.16);
      ctx.lineTo(r * 0.9, -r * 0.05);
      ctx.closePath();
      ctx.fillStyle = "#bae6fd";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 1.45, r * 0.2);
      ctx.lineTo(-r * 0.45, r * 0.35);
      ctx.lineTo(r * 0.9, -r * 0.05);
      ctx.lineTo(r * 1.5, r * 0.16);
      ctx.lineTo(r * 0.78, r * 0.5);
      ctx.lineTo(-r * 0.88, r * 0.48);
      ctx.closePath();
      ctx.fillStyle = "#7dd3fc";
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  renderPolyline3D(ctx, points, camPos, camBasis, w, h, fov, color, maxLineWidth) {
    if (points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    for (let i = 1; i < points.length; i++) {
      const ca = worldToCamera(points[i - 1], camPos, camBasis);
      const cb = worldToCamera(points[i], camPos, camBasis);
      const cl = clipSegmentToNearPlane(ca, cb, 2);
      if (!cl) continue;
      const pa = projectCameraPoint(cl[0], w, h, fov);
      const pb = projectCameraPoint(cl[1], w, h, fov);
      const t = i / points.length;
      ctx.globalAlpha = t * 0.75;
      ctx.lineWidth = Math.max(0.7, maxLineWidth * t);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  renderWorldEntities3D(ctx, w, h, camPos, camBasis, fov) {
    const sortedEnemies = this.enemies.map((e) => ({ e, depth: worldToCamera(e.pos, camPos, camBasis).z })).sort((a, b) => b.depth - a.depth);
    for (const { e } of sortedEnemies) {
      this.renderPolyline3D(ctx, e.trail, camPos, camBasis, w, h, fov, "rgba(226, 232, 240, 0.34)", 1.8);
      const eBasis = computeBasisFromEuler(e.yaw, e.pitch, e.roll);
      renderPaperPlane3D(ctx, e.blueprint, e.pos, eBasis, camPos, camBasis, w, h, {
        scale: e.scale,
        wepActive: e.kind === "ace-boss" || e.kind === "interceptor",
        throttle: 0.85,
        showFoldLines: this.showFoldLines,
        hitFlash: e.hitFlash,
        time: this.elapsed,
        fovRad: fov
      });
    }
    ctx.save();
    ctx.lineCap = "round";
    for (const pr of this.projectiles) {
      const ca = worldToCamera(pr.prevPos, camPos, camBasis);
      const cb = worldToCamera(pr.pos, camPos, camBasis);
      const cl = clipSegmentToNearPlane(ca, cb, 2);
      if (!cl) continue;
      const pa = projectCameraPoint(cl[0], w, h, fov);
      const pb = projectCameraPoint(cl[1], w, h, fov);
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = clamp2(pr.radius * pb.scale * 0.45, 1.5, 5);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
    for (const beam of this.laserBeams) {
      const ca = worldToCamera(beam.start, camPos, camBasis);
      const cb = worldToCamera(beam.end, camPos, camBasis);
      const cl = clipSegmentToNearPlane(ca, cb, 2);
      if (!cl) continue;
      const pa = projectCameraPoint(cl[0], w, h, fov);
      const pb = projectCameraPoint(cl[1], w, h, fov);
      const alpha = beam.life / beam.maxLife;
      ctx.save();
      ctx.strokeStyle = beam.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 7 * alpha;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.4 * alpha;
      ctx.stroke();
      ctx.restore();
    }
    for (const m of this.activeMissiles) {
      renderRealMissile3D(ctx, m, camPos, camBasis, w, h, fov);
    }
    for (const c of this.chaffClouds) {
      const proj = projectPoint3D(c.pos, camPos, camBasis, w, h, fov, 2);
      if (!proj.visible) continue;
      const r = clamp2(8 * proj.scale, 2.5, 9) * (0.4 + 0.6 * c.rcsStrength);
      ctx.save();
      ctx.globalAlpha = c.rcsStrength * 0.85;
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(proj.x - r, proj.y - r * 0.4);
      ctx.lineTo(proj.x + r, proj.y + r * 0.4);
      ctx.moveTo(proj.x - r * 0.5, proj.y + r * 0.7);
      ctx.lineTo(proj.x + r * 0.5, proj.y - r * 0.7);
      ctx.stroke();
      ctx.restore();
    }
    for (const f of this.flareDecoys) {
      const proj = projectPoint3D(f.pos, camPos, camBasis, w, h, fov, 2);
      if (!proj.visible) continue;
      const r = clamp2(12 * proj.scale, 4, 16) * (0.5 + 0.5 * f.heatSignature);
      ctx.save();
      const grad = ctx.createRadialGradient(proj.x, proj.y, 1, proj.x, proj.y, r * 2.4);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.35, "#fef08a");
      grad.addColorStop(0.7, "rgba(251, 146, 60, 0.65)");
      grad.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const pt of this.particles) {
      const proj = projectPoint3D(pt.pos, camPos, camBasis, w, h, fov, 2);
      if (!proj.visible) continue;
      const alpha = clamp2(pt.life / pt.maxLife, 0, 1);
      const r = clamp2(pt.size * proj.scale, 1.5, 22);
      ctx.save();
      ctx.globalAlpha = pt.kind === "smoke" ? alpha * 0.45 : alpha;
      ctx.fillStyle = pt.color;
      if (pt.kind === "confetti") {
        ctx.translate(proj.x, proj.y);
        ctx.rotate(this.elapsed * 8 + pt.size);
        ctx.fillRect(-r, -r * 0.55, r * 2, r * 1.1);
      } else {
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  renderTacticalHud(ctx, w, h, camPos, camBasis, fov) {
    const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    const boreWorld = add3(this.aircraft.pos, scale3(planeBasis.forward, 2500));
    const boreP = projectPoint3D(boreWorld, camPos, camBasis, w, h, fov, 2);
    const boresightScreen = boreP.visible ? { x: boreP.x, y: boreP.y } : { x: w * 0.5, y: h * 0.5 };
    const velDir = normalize3(this.aircraft.vel);
    const fpvWorld = add3(this.aircraft.pos, scale3(velDir, 2500));
    const fpvP = projectPoint3D(fpvWorld, camPos, camBasis, w, h, fov, 2);
    const radarContacts = this.enemies.map(
      (e) => computeRadarContact(this.aircraft.pos, this.aircraft.yaw, e.id, e.pos, this.flightConfig.radarRangeM)
    );
    let primaryTargetId = this.seekerTargetId;
    if (primaryTargetId === null && this.enemies.length > 0) {
      let bestScore = Infinity;
      for (const e of this.enemies) {
        if (e.kind === "target-drone" && this.enemies.length > 1) continue;
        const rel = sub3(e.pos, this.aircraft.pos);
        const d = len3(rel);
        const cosAng = dot3(planeBasis.forward, normalize3(rel));
        const score = d * (1.8 - cosAng);
        if (score < bestScore) {
          bestScore = score;
          primaryTargetId = e.id;
        }
      }
    }
    const targets = this.enemies.map((e) => {
      const proj = projectPoint3D(e.pos, camPos, camBasis, w, h, fov, 4);
      const camPt = worldToCamera(e.pos, camPos, camBasis);
      const offscreenAngle = Math.atan2(-camPt.y, camPt.x);
      const rangeM = dist3(this.aircraft.pos, e.pos);
      const isLocked = e.id === this.seekerTargetId && this.seekerState === "locked";
      const isPrimary = e.id === primaryTargetId;
      let leadScreenX;
      let leadScreenY;
      let leadVisible = false;
      if (isPrimary || isLocked) {
        const leadWorld = computeLeadInterceptPoint3D(
          this.aircraft.pos,
          this.aircraft.vel,
          e.pos,
          e.vel,
          this.flightConfig.muzzleVelocityMs
        );
        const leadP = projectPoint3D(leadWorld, camPos, camBasis, w, h, fov, 4);
        if (leadP.visible) {
          leadScreenX = leadP.x;
          leadScreenY = leadP.y;
          leadVisible = true;
        }
      }
      return {
        id: e.id,
        name: e.name,
        kind: e.kind,
        screenX: proj.x,
        screenY: proj.y,
        visible: proj.visible,
        rangeM,
        hpRatio: e.hp / Math.max(1, e.maxHp),
        isLocked,
        isPrimary,
        leadScreenX,
        leadScreenY,
        leadVisible,
        offscreenAngle
      };
    });
    const incomingMissiles = this.activeMissiles.filter((m) => !m.fromPlayer && !m.spoofedTarget).map((m) => {
      const proj = projectPoint3D(m.pos, camPos, camBasis, w, h, fov, 3);
      const contact = computeRadarContact(this.aircraft.pos, this.aircraft.yaw, m.id, m.pos, this.flightConfig.radarRangeM);
      return {
        screenX: proj.x,
        screenY: proj.y,
        visible: proj.visible,
        rangeM: dist3(this.aircraft.pos, m.pos),
        relRadarX: contact.relX,
        relRadarY: contact.relY
      };
    });
    const lockedEnemy = this.seekerTargetId !== null ? this.enemies.find((e) => e.id === this.seekerTargetId) ?? null : null;
    const lockedTargetRangeM = lockedEnemy ? dist3(this.aircraft.pos, lockedEnemy.pos) : null;
    renderHud3D(ctx, {
      width: w,
      height: h,
      time: this.elapsed,
      cameraMode: this.cameraMode,
      mouseAim: this.mouseAim,
      mouseX: this.mousePos.x,
      mouseY: this.mousePos.y,
      aircraft: this.aircraft,
      config: this.flightConfig,
      weaponType: this.blueprint.weapon,
      hp: this.hp,
      maxHp: this.maxHp,
      missiles: this.missiles,
      maxMissiles: this.maxMissiles,
      selectedMissile: this.selectedMissile,
      missileLoadout: this.missileLoadout,
      lockedTargetRangeM,
      flares: this.flares,
      maxFlares: this.maxFlares,
      bindings: this.bindings,
      seekerState: this.seekerState,
      seekerLockProgress: this.seekerLockProgress,
      lockedTargetId: this.seekerState === "locked" ? this.seekerTargetId : null,
      radarContacts,
      targets,
      incomingMissiles,
      fpvScreen: { x: fpvP.x, y: fpvP.y, visible: fpvP.visible },
      boresightScreen,
      callout: this.callout,
      fovRad: fov
    });
  }
  emitHud() {
    const boss = this.enemies.find((e) => e.kind === "ace-boss") ?? null;
    const hostileCount = this.enemies.filter((e) => e.kind !== "target-drone").length;
    const bannerAlpha = this.waveBannerTimer > 2 ? (2.6 - this.waveBannerTimer) / 0.6 : this.waveBannerTimer < 0.6 ? this.waveBannerTimer / 0.6 : 1;
    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      energy: Math.round(this.aircraft.afterburnerFuel),
      maxEnergy: 100,
      score: this.score,
      wave: this.wave,
      kills: this.kills,
      combo: this.combo,
      comboTimer: this.comboTimer,
      enemiesRemaining: hostileCount,
      evadeReadyRatio: this.flares > 0 ? 1 : 0,
      spreadShotTimer: 0,
      overchargeTimer: this.aircraft.wepActive ? 1 : 0,
      windAngle: this.aircraft.yaw,
      windStrength: Math.round(this.aircraft.pos.y * METERS_TO_FEET),
      inThermal: false,
      boss: boss ? { name: boss.name, hp: Math.ceil(boss.hp), maxHp: boss.maxHp, phase: boss.bossPhase } : null,
      waveBanner: this.waveBanner,
      waveBannerAlpha: Math.max(0, Math.min(1, bannerAlpha)),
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
  const defaults = {
    muted: false,
    mouseAim: true,
    showFoldLines: true,
    mouseSensitivity: 1,
    invertMouseY: false,
    bindings: createDefaultControlBindings()
  };
  if (!store) return defaults;
  try {
    const raw = store.getItem(KEYS.SETTINGS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const sens = typeof parsed.mouseSensitivity === "number" && Number.isFinite(parsed.mouseSensitivity) ? Math.max(0.4, Math.min(2.2, parsed.mouseSensitivity)) : 1;
    return {
      muted: Boolean(parsed.muted),
      mouseAim: parsed.mouseAim !== void 0 ? Boolean(parsed.mouseAim) : true,
      showFoldLines: parsed.showFoldLines !== void 0 ? Boolean(parsed.showFoldLines) : true,
      mouseSensitivity: sens,
      invertMouseY: Boolean(parsed.invertMouseY),
      bindings: sanitizeControlBindings(parsed.bindings)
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

// src/renderer/planeRenderer.ts
function hexToRgb2(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 6 ? clean : "ffffff", 16);
  return {
    r: num >> 16 & 255,
    g: num >> 8 & 255,
    b: num & 255
  };
}
function shadeHex(hex, delta) {
  const { r, g, b } = hexToRgb2(hex);
  const clamp3 = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `rgb(${clamp3(r + delta)}, ${clamp3(g + delta)}, ${clamp3(b + delta)})`;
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
  const controlsOverlay = document.getElementById("controls-overlay");
  const controlsGrid = document.getElementById("controls-bindings-grid");
  const rebindStatus = document.getElementById("controls-rebind-status");
  const ctrlMouseAim = document.getElementById("ctrl-mouse-aim");
  const ctrlInvertY = document.getElementById("ctrl-invert-y");
  const ctrlMouseSens = document.getElementById("ctrl-mouse-sens");
  const ctrlSensVal = document.getElementById("ctrl-sens-val");
  let listeningAction = null;
  const muteBtn = document.getElementById("btn-toggle-mute");
  const mouseAimBtn = document.getElementById("btn-toggle-mouse");
  const arenaMuteBtn = document.getElementById("arena-btn-mute");
  const arenaMouseBtn = document.getElementById("arena-btn-mouse");
  const arenaCamBtn = document.getElementById("arena-btn-cam");
  const renderControlsModal = () => {
    ctrlMouseAim.checked = settings.mouseAim;
    ctrlInvertY.checked = settings.invertMouseY;
    ctrlMouseSens.value = settings.mouseSensitivity.toFixed(1);
    ctrlSensVal.textContent = `${settings.mouseSensitivity.toFixed(1)}x`;
    const categories = ["Flight Surfaces", "Propulsion", "Weapons & Countermeasures", "View & Systems"];
    controlsGrid.innerHTML = categories.map((cat) => {
      const rows = CONTROL_ACTION_LIST.filter((item) => item.category === cat).map((item) => {
        const isListening = listeningAction === item.action;
        const keyText = isListening ? "PRESS KEY..." : formatKeyCodeLabel(settings.bindings[item.action]);
        return `
              <div class="ctrl-bind-row">
                <div class="ctrl-bind-info">
                  <strong>${item.label}</strong>
                  <span>${item.description}</span>
                </div>
                <button type="button" class="ctrl-bind-btn ${isListening ? "listening" : ""}" data-bind-action="${item.action}">
                  ${keyText}
                </button>
              </div>
            `;
      }).join("");
      return `<div class="ctrl-bind-group"><h4>${cat}</h4>${rows}</div>`;
    }).join("");
    controlsGrid.querySelectorAll("[data-bind-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.bindAction;
        listeningAction = act;
        const meta = CONTROL_ACTION_LIST.find((m) => m.action === act);
        rebindStatus.textContent = `Press any key to assign to "${meta?.label ?? act}" (Esc to cancel)...`;
        renderControlsModal();
      });
    });
    const guideList = document.getElementById("controls-guide-list");
    if (guideList) {
      const b = settings.bindings;
      const k = (code) => `<kbd>${formatKeyCodeLabel(code)}</kbd>`;
      guideList.innerHTML = `
        <li><span class="ctrl-keys">Mouse \xB7 ${k(b.toggleAimMode)}</span><span class="ctrl-action">War Thunder Mouse Aim \xB7 Stick Toggle</span></li>
        <li><span class="ctrl-keys">${k(b.pitchDown)}/${k(b.pitchUp)} \xB7 ${k(b.rollLeft)}/${k(b.rollRight)}</span><span class="ctrl-action">Manual Pitch \xB7 Roll Override</span></li>
        <li><span class="ctrl-keys">${k(b.throttleUp)}/${k(b.throttleDown)} \xB7 ${k(b.yawLeft)}/${k(b.yawRight)}</span><span class="ctrl-action">Throttle/WEP \xB7 Rudder Yaw</span></li>
        <li><span class="ctrl-keys">${k(b.fireCannon)}/LMB \xB7 ${k(b.launchMissile)}/RMB \xB7 ${k(b.cycleMissile)}</span><span class="ctrl-action">Cannon \xB7 AIM-9X/120C/7M \xB7 Cycle</span></li>
        <li><span class="ctrl-keys">${k(b.deployCountermeasures)} CM \xB7 ${k(b.toggleCamera)} Cam \xB7 ${k(b.pause)} Pause</span><span class="ctrl-action">Flares+Chaff \xB7 Cockpit \xB7 Pause</span></li>
      `;
    }
  };
  const syncSettingsUi = () => {
    const muteLabel = settings.muted ? "\u{1F507} Audio Off" : "\u{1F50A} Audio On";
    muteBtn.textContent = muteLabel;
    muteBtn.setAttribute("aria-pressed", String(!settings.muted));
    arenaMuteBtn.textContent = settings.muted ? "\u{1F507}" : "\u{1F50A}";
    arenaMuteBtn.setAttribute("aria-pressed", String(!settings.muted));
    const mouseLabel = settings.mouseAim ? "\u{1F5B1} WT Mouse Aim: ON" : "\u2328 Stick Aim";
    mouseAimBtn.textContent = mouseLabel;
    mouseAimBtn.setAttribute("aria-pressed", String(settings.mouseAim));
    const aimKey = formatKeyCodeLabel(settings.bindings.toggleAimMode);
    const camKey = formatKeyCodeLabel(settings.bindings.toggleCamera);
    arenaMouseBtn.textContent = settings.mouseAim ? `\u{1F5B1} WT Mouse [${aimKey}]` : `\u2328 Stick [${aimKey}]`;
    arenaMouseBtn.setAttribute("aria-pressed", String(settings.mouseAim));
    if (arenaCamBtn) {
      arenaCamBtn.textContent = arena.getCameraMode() === "cockpit" ? `\u{1F6E9} Cockpit [${camKey}]` : `\u{1F3A5} Chase [${camKey}]`;
    }
    sound.setMuted(settings.muted);
    arena.setOptions({
      mouseAim: settings.mouseAim,
      showFoldLines: settings.showFoldLines,
      mouseSensitivity: settings.mouseSensitivity,
      invertMouseY: settings.invertMouseY,
      bindings: settings.bindings
    });
    saveSettings(settings);
    renderControlsModal();
  };
  let hangar;
  const arena = new DogfightArena(arenaCanvas, sound, {
    onHudUpdate: (hud) => updateArenaHud(hud),
    onCameraModeChange: (mode) => {
      if (arenaCamBtn) {
        arenaCamBtn.textContent = mode === "cockpit" ? "\u{1F6E9} Cockpit [C]" : "\u{1F3A5} Chase [C]";
      }
    },
    onMouseAimToggle: () => {
      settings.mouseAim = !settings.mouseAim;
      syncSettingsUi();
      sound.playFoldClick();
    },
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
    arena.setOptions({
      mouseAim: settings.mouseAim,
      showFoldLines: settings.showFoldLines,
      mouseSensitivity: settings.mouseSensitivity,
      invertMouseY: settings.invertMouseY,
      bindings: settings.bindings
    });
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
  arenaCamBtn?.addEventListener("click", () => {
    arena.toggleCameraMode();
  });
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
  const openControlsModal = () => {
    listeningAction = null;
    rebindStatus.textContent = "Click any key button below and press a new key to rebind (Esc cancels).";
    renderControlsModal();
    controlsOverlay.classList.remove("hidden");
  };
  const closeControlsModal = () => {
    listeningAction = null;
    controlsOverlay.classList.add("hidden");
  };
  document.getElementById("btn-open-controls")?.addEventListener("click", openControlsModal);
  document.getElementById("btn-guide-controls")?.addEventListener("click", openControlsModal);
  document.getElementById("btn-pause-controls")?.addEventListener("click", openControlsModal);
  document.getElementById("btn-close-controls")?.addEventListener("click", closeControlsModal);
  document.getElementById("btn-close-controls-bottom")?.addEventListener("click", closeControlsModal);
  ctrlMouseAim.addEventListener("change", () => {
    settings.mouseAim = ctrlMouseAim.checked;
    syncSettingsUi();
  });
  ctrlInvertY.addEventListener("change", () => {
    settings.invertMouseY = ctrlInvertY.checked;
    syncSettingsUi();
  });
  ctrlMouseSens.addEventListener("input", () => {
    settings.mouseSensitivity = parseFloat(ctrlMouseSens.value) || 1;
    syncSettingsUi();
  });
  document.getElementById("btn-reset-controls")?.addEventListener("click", () => {
    settings.bindings = createDefaultControlBindings();
    settings.mouseAim = true;
    settings.mouseSensitivity = 1;
    settings.invertMouseY = false;
    listeningAction = null;
    rebindStatus.textContent = "Restored default War Thunder Mouse Aim & keybinds.";
    syncSettingsUi();
    sound.playFoldClick();
  });
  window.addEventListener("keydown", (e) => {
    if (listeningAction) {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        listeningAction = null;
        rebindStatus.textContent = "Rebind cancelled.";
        renderControlsModal();
        return;
      }
      const { bindings, swappedWith } = rebindControlAction(settings.bindings, listeningAction, e.code);
      settings.bindings = bindings;
      const meta = CONTROL_ACTION_LIST.find((m) => m.action === listeningAction);
      const swapMeta = swappedWith ? CONTROL_ACTION_LIST.find((m) => m.action === swappedWith) : null;
      rebindStatus.textContent = swapMeta ? `Bound "${meta?.label}" to [${formatKeyCodeLabel(e.code)}] (swapped with "${swapMeta.label}").` : `Bound "${meta?.label}" to [${formatKeyCodeLabel(e.code)}].`;
      listeningAction = null;
      syncSettingsUi();
      sound.playFoldClick();
      return;
    }
    if (!controlsOverlay.classList.contains("hidden")) {
      if (e.code === "Escape") closeControlsModal();
      return;
    }
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
    if ((matchesBinding(e.code, settings.bindings.pause) || e.code === "Escape") && arena.isRunning()) {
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
