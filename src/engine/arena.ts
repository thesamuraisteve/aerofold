import { computeAerodynamics } from '../aerodynamics.js';
import type { SoundEngine } from '../audio.js';
import { renderPaperPlane } from '../renderer/planeRenderer.js';
import type {
  CloudLayer,
  ComputedStats,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  HudSnapshot,
  ParticleEntity,
  PickupEntity,
  PickupKind,
  PlaneBlueprint,
  PlayerEntity,
  ProjectileEntity,
  ThermalZone
} from '../types.js';
import {
  buildWavePlan,
  circlesOverlap,
  computeLeadAimAngle,
  computeThermalEffect,
  pickSafeSpawnPosition,
  segmentIntersectsCircle,
  steerAngleTowards,
  wrapAngle
} from './physics.js';

export interface ArenaCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (result: { score: number; wave: number; kills: number; grade: ComputedStats['grade']; planeName: string }) => void;
}

const ENEMY_BLUEPRINTS: Record<Exclude<EnemyKind, 'target-drone'>, PlaneBlueprint> = {
  'scout-dart': {
    version: 1,
    id: 'enemy-scout',
    name: 'Scout Dart',
    wing: 'classic-dart',
    tail: 'clip-agile',
    nose: 'needle-supersonic',
    propulsion: 'rubber-slingshot',
    weapon: 'staple-twin',
    paperStock: 'notebook-grid',
    decal: 'wing-stripes',
    primaryColor: '#fde68a',
    accentColor: '#d97706'
  },
  interceptor: {
    version: 1,
    id: 'enemy-interceptor',
    name: 'Agile Interceptor',
    wing: 'forward-raptor',
    tail: 'canard-delta',
    nose: 'twin-intake',
    propulsion: 'dual-pulse',
    weapon: 'staple-twin',
    paperStock: 'crimson-ace',
    decal: 'chevron-bolt',
    primaryColor: '#f43f5e',
    accentColor: '#1e1b4b'
  },
  'paper-bomber': {
    version: 1,
    id: 'enemy-bomber',
    name: 'Heavy Paper Bomber',
    wing: 'wide-glider',
    tail: 'high-t',
    nose: 'reinforced-bumper',
    propulsion: 'glide-capacitor',
    weapon: 'confetti-flak',
    paperStock: 'stealth-carbon',
    decal: 'ace-star',
    primaryColor: '#475569',
    accentColor: '#f97316'
  },
  'ace-boss': {
    version: 1,
    id: 'enemy-boss',
    name: 'Ace Boss Jet',
    wing: 'stealth-diamond',
    tail: 'twin-vtail',
    nose: 'paperclip-heavy',
    propulsion: 'micro-jet',
    weapon: 'laser-beam',
    paperStock: 'origami-gold',
    decal: 'shark-mouth',
    primaryColor: '#991b1b',
    accentColor: '#facc15'
  }
};

export class DogfightArena {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound: SoundEngine;
  private callbacks: ArenaCallbacks;

  private width = 1280;
  private height = 720;
  private dpr = 1;

  private blueprint!: PlaneBlueprint;
  private stats!: ComputedStats;
  private player!: PlayerEntity;

  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleEntity[] = [];
  private pickups: PickupEntity[] = [];
  private thermals: ThermalZone[] = [];
  private clouds: CloudLayer[] = [];
  private floatingTexts: FloatingText[] = [];
  private bossLasers: Array<{ x1: number; y1: number; x2: number; y2: number; life: number; maxLife: number }> = [];

  private nextId = 1;
  private score = 0;
  private wave = 1;
  private kills = 0;
  private combo = 1;
  private comboTimer = 0;
  private waveBanner = '';
  private waveBannerTimer = 0;
  private waveClearDelay = 0;

  private windAngle = 0.4;
  private windTargetAngle = 0.4;
  private windStrength = 28;
  private windTimer = 8;
  private inThermal = false;
  private skyOffsetX = 0;
  private skyOffsetY = 0;

  private screenShake = 0;
  private elapsed = 0;
  private rafId: number | null = null;
  private lastFrameTime = 0;
  private running = false;
  private paused = false;
  private gameOver = false;
  private mouseAim = false;
  private showFoldLines = true;

  private keys = new Set<string>();
  private mousePos = { x: 640, y: 360 };
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private hudEmitAccum = 0;

  constructor(canvas: HTMLCanvasElement, sound: SoundEngine, callbacks: ArenaCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.sound = sound;
    this.callbacks = callbacks;

    this.bindInputs();
    this.resize();
  }

  public setOptions(opts: { mouseAim?: boolean; showFoldLines?: boolean }): void {
    if (opts.mouseAim !== undefined) this.mouseAim = opts.mouseAim;
    if (opts.showFoldLines !== undefined) this.showFoldLines = opts.showFoldLines;
  }

  public start(blueprint: PlaneBlueprint): void {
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

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
  }

  public setPaused(paused: boolean): void {
    if (this.gameOver || !this.running) return;
    this.paused = paused;
    this.lastFrameTime = performance.now();
    this.emitHud();
  }

  public togglePause(): boolean {
    this.setPaused(!this.paused);
    return this.paused;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
  }

  private bindInputs(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  public destroy(): void {
    this.stop();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
  }

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
  };

  private handleResize = (): void => {
    this.resize();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.running) return;
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (code === 'KeyE' && !this.paused && !this.gameOver) {
      this.tryBarrelRoll();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mousePos.x = e.clientX - rect.left;
    this.mousePos.y = e.clientY - rect.top;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.gameOver) return;
    if (e.button === 0) this.mouseLeftDown = true;
    if (e.button === 2) this.mouseRightDown = true;
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeftDown = false;
    if (e.button === 2) this.mouseRightDown = false;
  };

  private createOrigamiCloudFacets(radius: number, variant: number): CloudLayer['facets'] {
    const r = radius;
    if (variant % 3 === 0) {
      // Swept origami cumulus ridge (5 interlocking polygonal facets)
      return [
        {
          points: [
            [-r * 1.15, r * 0.12],
            [-r * 0.45, -r * 0.46],
            [r * 0.05, -r * 0.14],
            [-r * 0.36, r * 0.28]
          ],
          shade: 'light'
        },
        {
          points: [
            [-r * 0.45, -r * 0.46],
            [r * 0.36, -r * 0.56],
            [r * 0.58, -r * 0.04],
            [r * 0.05, -r * 0.14]
          ],
          shade: 'light'
        },
        {
          points: [
            [r * 0.36, -r * 0.56],
            [r * 1.18, r * 0.06],
            [r * 0.58, -r * 0.04]
          ],
          shade: 'mid'
        },
        {
          points: [
            [-r * 0.36, r * 0.28],
            [r * 0.05, -r * 0.14],
            [r * 0.58, -r * 0.04],
            [r * 0.42, r * 0.36]
          ],
          shade: 'mid'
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
          shade: 'shadow'
        }
      ];
    }

    if (variant % 3 === 1) {
      // Twin-peak folded paper cloud
      return [
        {
          points: [
            [-r * 1.05, r * 0.2],
            [-r * 0.52, -r * 0.36],
            [-r * 0.08, r * 0.05]
          ],
          shade: 'light'
        },
        {
          points: [
            [-r * 0.52, -r * 0.36],
            [r * 0.18, -r * 0.5],
            [r * 0.32, r * 0.08],
            [-r * 0.08, r * 0.05]
          ],
          shade: 'light'
        },
        {
          points: [
            [r * 0.18, -r * 0.5],
            [r * 1.05, r * 0.14],
            [r * 0.32, r * 0.08]
          ],
          shade: 'mid'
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
          shade: 'shadow'
        }
      ];
    }

    // Sleek diamond cirrus origami kite cloud
    return [
      {
        points: [
          [-r * 1.1, 0],
          [-r * 0.15, -r * 0.38],
          [r * 0.12, -r * 0.02]
        ],
        shade: 'light'
      },
      {
        points: [
          [-r * 0.15, -r * 0.38],
          [r * 1.1, -r * 0.04],
          [r * 0.12, -r * 0.02]
        ],
        shade: 'mid'
      },
      {
        points: [
          [-r * 1.1, 0],
          [r * 0.12, -r * 0.02],
          [-r * 0.08, r * 0.3]
        ],
        shade: 'mid'
      },
      {
        points: [
          [r * 0.12, -r * 0.02],
          [r * 1.1, -r * 0.04],
          [-r * 0.08, r * 0.3]
        ],
        shade: 'shadow'
      }
    ];
  }

  private initEnvironment(): void {
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      const depth = 0.18 + (i % 4) * 0.1 + Math.random() * 0.08;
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

  private spawnWave(waveNum: number): void {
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

  private spawnEnemy(kind: EnemyKind, hpScale: number, speedScale: number, waveTitle: string): void {
    const isOpeningWave = this.wave === 1;
    const pos = pickSafeSpawnPosition(this.width, this.height, this.player, 320, Math.random, isOpeningWave);
    const angle = Math.atan2(this.player.y - pos.y, this.player.x - pos.x);

    if (kind === 'target-drone') {
      // Keep supply crates well away from player on spawn (>= 320px) and in upper zone on Wave 1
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
        name: 'Origami Supply Crate',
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
        turnRate: 1.0,
        fireTimer: 999,
        aiPhaseTimer: 0,
        telegraphTimer: 0,
        telegraphType: 'none',
        telegraphAngle: 0,
        scoreValue: 180,
        blueprint: ENEMY_BLUEPRINTS['scout-dart'],
        hitFlash: 0,
        bossPhase: 1
      });
      return;
    }

    const base =
      kind === 'scout-dart'
        ? { hp: 38, speed: 225, turn: 2.8, radius: 16, score: 150, fire: 1.5 }
        : kind === 'interceptor'
        ? { hp: 58, speed: 268, turn: 3.7, radius: 17, score: 260, fire: 1.05 }
        : kind === 'paper-bomber'
        ? { hp: 135, speed: 150, turn: 1.65, radius: 24, score: 420, fire: 1.8 }
        : { hp: 460, speed: 205, turn: 2.4, radius: 34, score: 1600, fire: 1.1 };

    const maxHp = Math.round(base.hp * hpScale);
    const bossName = kind === 'ace-boss' ? waveTitle.replace(/^WARNING:\s*ACE BOSS\s*—\s*/i, '') : ENEMY_BLUEPRINTS[kind].name;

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
      telegraphType: 'none',
      telegraphAngle: angle,
      scoreValue: base.score,
      blueprint: ENEMY_BLUEPRINTS[kind],
      hitFlash: 0,
      bossPhase: 1
    });
  }

  private tryBarrelRoll(): void {
    const p = this.player;
    if (p.evadeCooldown > 0 || p.energy < 22) return;
    p.evadeTimer = 0.42;
    p.invulnTimer = Math.max(p.invulnTimer, 0.48);
    p.evadeCooldown = 2.4;
    p.energy = Math.max(0, p.energy - 22);
    // Crisp burst impulse forward
    p.vx += Math.cos(p.angle) * 190;
    p.vy += Math.sin(p.angle) * 190;
    this.sound.playEvadeWhoosh();
    this.spawnRing(p.x, p.y, '#38bdf8', 36);
    this.addFloatingText(p.x, p.y - 22, 'BARREL ROLL!', '#38bdf8', 0.95);
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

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

  private update(dt: number): void {
    this.elapsed += dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
    if (this.waveBannerTimer > 0) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Dynamic wind gusts
    this.windTimer -= dt;
    if (this.windTimer <= 0) {
      this.windTimer = 9 + Math.random() * 6;
      this.windTargetAngle = wrapAngle(this.windAngle + (Math.random() - 0.5) * 1.9);
      this.windStrength = 18 + Math.random() * 34;
    }
    this.windAngle = steerAngleTowards(this.windAngle, this.windTargetAngle, dt * 0.45);

    // Slowly drift thermals & spin phases
    for (const t of this.thermals) {
      t.phase += dt * 2.2 * t.swirlDir;
      t.x += Math.cos(this.windAngle) * 10 * dt;
      t.y += Math.sin(this.windAngle) * 10 * dt;
      if (t.x < -t.radius) t.x = this.width + t.radius;
      if (t.x > this.width + t.radius) t.x = -t.radius;
      if (t.y < -t.radius) t.y = this.height + t.radius;
      if (t.y > this.height + t.radius) t.y = -t.radius;
    }

    // Drift parallax blueprint sky & origami clouds with wind + subtle flight parallax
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
      this.bossLasers[i]!.life -= dt;
      if (this.bossLasers[i]!.life <= 0) this.bossLasers.splice(i, 1);
    }

    // Check wave completion (ignore supply drones if all hostile aircraft are down)
    const hostileRemaining = this.enemies.filter((e) => e.kind !== 'target-drone').length;
    if (hostileRemaining === 0) {
      if (this.waveClearDelay <= 0) {
        this.waveClearDelay = 2.0;
        this.sound.playWaveClear();
        this.addFloatingText(this.width * 0.5, this.height * 0.36, `WAVE ${this.wave} CLEARED!`, '#4ade80', 1.3);
        // Small wave clear hull patch
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.14));
      } else {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.spawnWave(this.wave + 1);
        }
      }
    }
  }

  private updatePlayer(dt: number, windX: number, windY: number): void {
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

    const turnLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const turnRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const thrustUp = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const brakeDown = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const wantsBoost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || (this.mouseAim && this.mouseRightDown);
    const wantsFire = this.keys.has('Space') || (this.mouseAim && this.mouseLeftDown);

    // Steering: Keyboard or Mouse-Aim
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

    const effectiveTurnRate = s.turnRate * (p.boosting ? 0.86 : 1.0);
    p.angularVelocity = turnInput * effectiveTurnRate;
    p.angle = wrapAngle(p.angle + p.angularVelocity * dt);

    // Smooth visual banking roll response
    const targetBank = Math.max(-1, Math.min(1, turnInput * 0.95));
    p.bankAngle += (targetBank - p.bankAngle) * Math.min(1, dt * 11);

    // Thermal updraft physics
    const thermal = computeThermalEffect(p.x, p.y, this.thermals);
    this.inThermal = thermal.inside;

    // Boosting & energy economy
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
        const regenBonus = thermal.energyBonusPerSec * (this.blueprint.propulsion === 'glide-capacitor' ? 1.55 : 1.0);
        p.energy = Math.min(p.maxEnergy, p.energy + (s.energyRegen + regenBonus) * dt);
      }
    }

    // Target speed & responsive arcade aerodynamic thrust
    let targetSpeed = s.cruiseSpeed;
    if (thrustUp || this.mouseAim) targetSpeed = s.maxSpeed;
    if (brakeDown) targetSpeed = s.minSpeed;
    if (p.boosting) targetSpeed = s.maxSpeed + s.boostThrust * (p.overchargeTimer > 0 ? 1.25 : 1.0);

    const desiredVx = Math.cos(p.angle) * targetSpeed;
    const desiredVy = Math.sin(p.angle) * targetSpeed;

    // Blend current velocity toward facing vector based on stallResistance (higher = crisper grip, lower = driftier swoop)
    const grip = 2.8 + s.stallResistance * 4.8;
    p.vx += (desiredVx - p.vx) * Math.min(1, grip * dt);
    p.vy += (desiredVy - p.vy) * Math.min(1, grip * dt);

    // Apply subtle wind & thermal forces
    const windFactor = 0.28 + (1 - s.stallResistance) * 0.25;
    p.vx += (windX * windFactor + thermal.fx) * dt;
    p.vy += (windY * windFactor + thermal.fy) * dt;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Low-hull distress smoke trail when HP < 35%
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
        color: 'rgba(148, 163, 184, 0.7)',
        shape: 'smoke'
      });
    }

    // Soft aerodynamic airspace boundary cushion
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

    // Ribbon trail
    p.trail.push({
      x: p.x - Math.cos(p.angle) * 20,
      y: p.y - Math.sin(p.angle) * 20,
      life: p.boosting ? 0.52 : 0.34,
      boosting: p.boosting
    });
    for (let i = p.trail.length - 1; i >= 0; i--) {
      p.trail[i]!.life -= dt;
      if (p.trail[i]!.life <= 0) p.trail.splice(i, 1);
    }

    // Weapon fire
    if (wantsFire && p.fireTimer <= 0) {
      this.firePlayerWeapon();
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const s = this.stats;
    p.fireTimer = s.fireInterval * (p.overchargeTimer > 0 ? 0.78 : 1.0);
    this.sound.playWeapon(s.weaponType);

    const spreadActive = p.spreadShotTimer > 0;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    const noseX = p.x + cos * 26;
    const noseY = p.y + sin * 26;

    if (s.weaponType === 'staple-twin') {
      const offsets = spreadActive ? [-13, 0, 13] : [-10, 10];
      const angles = spreadActive ? [-0.08, 0, 0.08] : [0, 0];
      offsets.forEach((off, idx) => {
        const ang = p.angle + (angles[idx] ?? 0);
        const sx = p.x + cos * 14 - sin * off;
        const sy = p.y + sin * 14 + cos * off;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: 'staple',
          x: sx,
          y: sy,
          vx: Math.cos(ang) * s.projectileSpeed + p.vx * 0.18,
          vy: Math.sin(ang) * s.projectileSpeed + p.vy * 0.18,
          angle: ang,
          damage: s.damage,
          radius: 5,
          life: 1.1,
          maxLife: 1.1,
          color: '#fef08a',
          homingTurnRate: 0
        });
      });
    } else if (s.weaponType === 'rubber-homing') {
      const count = spreadActive ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const fan = (i - (count - 1) / 2) * 0.28;
        const ang = p.angle + fan;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: 'homing',
          x: noseX,
          y: noseY,
          vx: Math.cos(ang) * s.projectileSpeed,
          vy: Math.sin(ang) * s.projectileSpeed,
          angle: ang,
          damage: s.damage,
          radius: 6,
          life: 2.1,
          maxLife: 2.1,
          color: '#fb923c',
          homingTurnRate: 4.4
        });
      }
    } else if (s.weaponType === 'confetti-flak') {
      const pellets = spreadActive ? 8 : 5;
      const colors = ['#f472b6', '#38bdf8', '#facc15', '#4ade80', '#c084fc'];
      for (let i = 0; i < pellets; i++) {
        const fan = ((i / (pellets - 1)) - 0.5) * (spreadActive ? 0.65 : 0.44) + (Math.random() - 0.5) * 0.04;
        const ang = p.angle + fan;
        const spd = s.projectileSpeed * (0.9 + Math.random() * 0.2);
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          kind: 'flak',
          x: noseX,
          y: noseY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          angle: ang,
          damage: s.damage,
          radius: 5.5,
          life: 0.62,
          maxLife: 0.62,
          color: colors[i % colors.length]!,
          homingTurnRate: 0
        });
      }
    } else if (s.weaponType === 'laser-beam') {
      p.laserActiveTimer = 0.13;
      p.laserAngle = p.angle;
      const beamAngles = spreadActive ? [p.angle - 0.12, p.angle, p.angle + 0.12] : [p.angle];
      const beamLen = 680;
      for (const bAng of beamAngles) {
        const ex = noseX + Math.cos(bAng) * beamLen;
        const ey = noseY + Math.sin(bAng) * beamLen;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i]!;
          if (segmentIntersectsCircle(noseX, noseY, ex, ey, e.x, e.y, e.radius + 7)) {
            this.damageEnemy(e, s.damage, e.x, e.y);
          }
        }
      }
    }
  }

  private updateEnemies(dt: number, windX: number, windY: number): void {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]!;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      if (e.kind === 'target-drone') {
        e.angle += dt * 1.4;
        e.x += (e.vx + windX * 0.2) * dt;
        e.y += (e.vy + windY * 0.2) * dt;
        if (e.x < 40 || e.x > this.width - 40) e.vx *= -1;
        if (e.y < 40 || e.y > this.height - 40) e.vy *= -1;
        continue;
      }

      const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);
      let desiredAngle = Math.atan2(p.y - e.y, p.x - e.x);

      if (e.kind === 'ace-boss') {
        this.updateBossBehavior(e, dt, distToPlayer, desiredAngle);
      } else {
        // Distinct AI patterns by enemy class
        if (e.kind === 'scout-dart') {
          // Swoop toward player, peel away when too close
          if (distToPlayer < 130) {
            desiredAngle = wrapAngle(desiredAngle + Math.PI * 0.72);
          }
        } else if (e.kind === 'interceptor') {
          // Agile lead-pursuit flanking
          desiredAngle = computeLeadAimAngle(e.x, e.y, p.x, p.y, p.vx, p.vy, 470);
          if (distToPlayer < 165) {
            desiredAngle = wrapAngle(desiredAngle + Math.sin(this.elapsed * 2 + e.id) * 0.9);
          }
        } else if (e.kind === 'paper-bomber') {
          // Broad circling gunship orbit
          const orbitOffset = distToPlayer < 240 ? Math.PI * 0.48 : Math.PI * 0.2;
          desiredAngle = wrapAngle(desiredAngle + orbitOffset);
        }

        const prevAngle = e.angle;
        e.angle = steerAngleTowards(e.angle, desiredAngle, e.turnRate * dt);
        const turnDelta = wrapAngle(e.angle - prevAngle) / Math.max(0.001, dt);
        e.bankAngle += (Math.max(-1, Math.min(1, turnDelta * 0.4)) - e.bankAngle) * Math.min(1, dt * 8);

        e.vx = Math.cos(e.angle) * e.speed;
        e.vy = Math.sin(e.angle) * e.speed;
        e.x += (e.vx + windX * 0.14) * dt;
        e.y += (e.vy + windY * 0.14) * dt;

        // Enemy weapon fire
        e.fireTimer -= dt;
        const aimError = Math.abs(wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - e.angle));
        if (e.fireTimer <= 0 && distToPlayer < 560) {
          if (e.kind === 'paper-bomber') {
            e.fireTimer = 1.9;
            for (let s = -1; s <= 1; s++) {
              const ang = Math.atan2(p.y - e.y, p.x - e.x) + s * 0.25;
              this.spawnEnemyProjectile(e.x, e.y, ang, 310, 14, '#fb923c', 'boss-orb');
            }
          } else if (aimError < 0.45) {
            e.fireTimer = e.kind === 'interceptor' ? 1.15 : 1.75;
            const aimAng = computeLeadAimAngle(e.x, e.y, p.x, p.y, p.vx, p.vy, 430);
            this.spawnEnemyProjectile(e.x, e.y, aimAng, 420, 10, '#f43f5e', 'enemy-dart');
          }
        }
      }

      // Steer enemies cleanly back into the arena if they drift outside margins
      if (e.x < 16 || e.x > this.width - 16 || e.y < 16 || e.y > this.height - 16) {
        const toCenter = Math.atan2(this.height * 0.5 - e.y, this.width * 0.5 - e.x);
        e.angle = steerAngleTowards(e.angle, toCenter, e.turnRate * 1.4 * dt);
      }
      if (e.x < -75) e.x = -72;
      if (e.x > this.width + 75) e.x = this.width + 72;
      if (e.y < -75) e.y = -72;
      if (e.y > this.height + 75) e.y = this.height + 72;

      // Plane-to-plane collision with player
      if (circlesOverlap(p.x, p.y, this.stats.hitboxRadius, e.x, e.y, e.radius * 0.82)) {
        if (p.invulnTimer <= 0) {
          this.damagePlayer(e.kind === 'ace-boss' ? 24 : 16);
        }
        // Knockback bounce
        const pushAng = Math.atan2(p.y - e.y, p.x - e.x);
        p.vx += Math.cos(pushAng) * 180;
        p.vy += Math.sin(pushAng) * 180;
      }
    }
  }

  private updateBossBehavior(e: EnemyEntity, dt: number, distToPlayer: number, angleToPlayer: number): void {
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio < 0.35 ? 3 : hpRatio < 0.7 ? 2 : 1;
    if (nextPhase > e.bossPhase) {
      e.bossPhase = nextPhase;
      this.sound.playBossWarning();
      this.screenShake = Math.max(this.screenShake, 12);
      this.spawnRing(e.x, e.y, nextPhase === 3 ? '#ef4444' : '#facc15', 86);
      this.addFloatingText(
        e.x,
        e.y - 36,
        nextPhase === 3 ? 'PHASE 3: APEX FRENZY!' : 'PHASE 2: OVERDRIVE!',
        nextPhase === 3 ? '#f87171' : '#fde047',
        1.25
      );
    }

    const prevAngle = e.angle;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      // Slow down slightly while telegraphing an attack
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
          e.telegraphType = 'laser-sweep';
          e.telegraphTimer = 0.85;
          e.telegraphAngle = angleToPlayer;
        } else if (roll < 0.78) {
          e.telegraphType = 'missile-salvo';
          e.telegraphTimer = 0.65;
          e.telegraphAngle = angleToPlayer;
        } else {
          e.telegraphType = 'dash';
          e.telegraphTimer = 0.6;
          e.telegraphAngle = angleToPlayer;
        }
      }
    }

    const turnDelta = wrapAngle(e.angle - prevAngle) / Math.max(0.001, dt);
    e.bankAngle += (Math.max(-1, Math.min(1, turnDelta * 0.4)) - e.bankAngle) * Math.min(1, dt * 8);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }

  private executeBossTelegraph(e: EnemyEntity): void {
    const p = this.player;
    if (e.telegraphType === 'laser-sweep') {
      const beamLen = 840;
      const ex = e.x + Math.cos(e.telegraphAngle) * beamLen;
      const ey = e.y + Math.sin(e.telegraphAngle) * beamLen;
      this.sound.playWeapon('laser-beam');
      this.screenShake = Math.max(this.screenShake, 9);
      this.bossLasers.push({ x1: e.x, y1: e.y, x2: ex, y2: ey, life: 0.28, maxLife: 0.28 });
      if (p.invulnTimer <= 0 && segmentIntersectsCircle(e.x, e.y, ex, ey, p.x, p.y, this.stats.hitboxRadius + 8)) {
        this.damagePlayer(22);
      }
      // Visual sparks along beam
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
          color: '#facc15',
          shape: 'spark'
        });
      }
    } else if (e.telegraphType === 'missile-salvo') {
      const count = 5 + e.bossPhase * 2;
      for (let k = 0; k < count; k++) {
        const ang = e.telegraphAngle + ((k / (count - 1)) - 0.5) * 1.15;
        this.spawnEnemyProjectile(e.x, e.y, ang, 370, 14, '#facc15', 'boss-orb');
      }
      this.sound.playWeapon('confetti-flak');
    } else if (e.telegraphType === 'dash') {
      e.angle = e.telegraphAngle;
      e.vx = Math.cos(e.angle) * e.speed * 2.5;
      e.vy = Math.sin(e.angle) * e.speed * 2.5;
      this.spawnRing(e.x, e.y, '#ef4444', 52);
      this.sound.playEvadeWhoosh();
    }
    e.telegraphType = 'none';
  }

  private spawnEnemyProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    color: string,
    kind: 'enemy-dart' | 'boss-orb'
  ): void {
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
      radius: kind === 'boss-orb' ? 6.5 : 4.5,
      life: 2.3,
      maxLife: 2.3,
      color,
      homingTurnRate: 0
    });
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i]!;
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Homing missile tracking + subtle wisp trail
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
            color: 'rgba(253, 186, 116, 0.7)',
            shape: 'smoke'
          });
        }
        if (this.enemies.length > 0) {
          let closest: EnemyEntity | null = null;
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
          const e = this.enemies[j]!;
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

  private damageEnemy(e: EnemyEntity, dmg: number, hitX: number, hitY: number): void {
    e.hp -= dmg;
    e.hitFlash = 1;
    this.sound.playHit(false);

    // Paper scrap hit sparks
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
        shape: 'scrap'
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

      const isBoss = e.kind === 'ace-boss';
      this.sound.playExplosion(isBoss);
      this.screenShake = Math.max(this.screenShake, isBoss ? 18 : 7);
      this.spawnConfettiExplosion(e.x, e.y, e.blueprint.primaryColor, e.blueprint.accentColor, isBoss ? 48 : 22);
      this.spawnRing(e.x, e.y, isBoss ? '#facc15' : '#f8fafc', isBoss ? 90 : 44);
      this.addFloatingText(e.x, e.y - 12, `+${gained}${this.combo > 1 ? ` x${this.combo}` : ''}`, isBoss ? '#facc15' : '#fef08a', isBoss ? 1.35 : 1.0);

      // Drop pickups (guaranteed from supply drones & bosses, chance from fighters)
      const dropChance = e.kind === 'target-drone' || isBoss ? 1.0 : e.kind === 'paper-bomber' ? 0.55 : 0.18;
      if (Math.random() < dropChance) {
        this.spawnPickup(e.x, e.y);
      }
    }
  }

  private damagePlayer(dmg: number): void {
    const p = this.player;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.55;
    this.screenShake = Math.max(this.screenShake, 11);
    this.sound.playHit(true);
    this.addFloatingText(p.x, p.y - 24, `-${dmg}`, '#f87171', 1.05);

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

  private spawnPickup(x: number, y: number): void {
    const r = Math.random();
    const kind: PickupKind = r < 0.42 ? 'repair-tape' : r < 0.72 ? 'overcharge-boost' : 'spread-shot';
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

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i]!;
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

      // Gentle magnetic pull when close
      const dist = Math.hypot(p.x - pk.x, p.y - pk.y);
      if (dist < 115 && dist > 1) {
        pk.x += ((p.x - pk.x) / dist) * 190 * dt;
        pk.y += ((p.y - pk.y) / dist) * 190 * dt;
      }

      if (circlesOverlap(p.x, p.y, this.stats.hitboxRadius + 8, pk.x, pk.y, pk.radius)) {
        this.sound.playPickup();
        if (pk.kind === 'repair-tape') {
          const heal = Math.round(p.maxHp * 0.35);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.addFloatingText(pk.x, pk.y - 16, `REPAIR TAPE +${heal} HP`, '#4ade80', 1.05);
        } else if (pk.kind === 'overcharge-boost') {
          p.energy = p.maxEnergy;
          p.overchargeTimer = 7.0;
          this.addFloatingText(pk.x, pk.y - 16, 'OVERCHARGE BOOST!', '#38bdf8', 1.05);
        } else {
          p.spreadShotTimer = 9.0;
          this.addFloatingText(pk.x, pk.y - 16, 'SPREAD-SHOT ONLINE!', '#f472b6', 1.05);
        }
        this.spawnRing(pk.x, pk.y, '#4ade80', 34);
        this.pickups.splice(i, 1);
      }
    }
  }

  private spawnConfettiExplosion(x: number, y: number, primary: string, accent: string, count: number): void {
    const palette = [primary, accent, '#fef08a', '#38bdf8', '#f472b6', '#ffffff'];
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
        color: palette[i % palette.length]!,
        shape: 'confetti'
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, size: number): void {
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
      shape: 'ring'
    });
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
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

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i]!;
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

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i]!;
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Atmospheric sky depth gradient (deep blueprint zenith to luminous horizon haze)
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#061529');
    sky.addColorStop(0.38, '#0c294b');
    sky.addColorStop(0.76, '#144270');
    sky.addColorStop(1, '#1d5a8a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle upper atmospheric glow for spatial depth
    const horizonGlow = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.92,
      40,
      this.width * 0.5,
      this.height * 0.85,
      Math.max(this.width, this.height) * 0.72
    );
    horizonGlow.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    horizonGlow.addColorStop(0.55, 'rgba(14, 165, 233, 0.05)');
    horizonGlow.addColorStop(1, 'rgba(6, 21, 41, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, this.width, this.height);

    // Parallax blueprint sky grid (minor + major drafting lines + intersection ticks)
    const minorStep = 64;
    const majorStep = 128;
    const minorOffX = ((this.skyOffsetX % minorStep) + minorStep) % minorStep;
    const minorOffY = ((this.skyOffsetY % minorStep) + minorStep) % minorStep;
    const majorOffX = (((this.skyOffsetX * 1.45) % majorStep) + majorStep) % majorStep;
    const majorOffY = (((this.skyOffsetY * 1.45) % majorStep) + majorStep) % majorStep;

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.045)';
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

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.095)';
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

    // Subtle blueprint crosshair ticks at major grid intersections
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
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

    // Camera shake offset
    if (this.screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
    }

    // Faceted geometric origami paper clouds (multi-depth parallax)
    for (const c of this.clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rotation);

      // Soft offset paper shadow for 2.5D folded altitude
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

      // Faceted origami cloud faces with directional shading & fold creases
      for (const facet of c.facets) {
        ctx.beginPath();
        facet.points.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        if (facet.shade === 'light') {
          ctx.fillStyle = `rgba(224, 242, 254, ${(c.alpha * 0.92).toFixed(3)})`;
        } else if (facet.shade === 'mid') {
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

    // Thermal updraft swirling zones (faceted origami/blueprint vortex)
    for (const t of this.thermals) {
      ctx.save();
      ctx.translate(t.x, t.y);
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, t.radius);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
      grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.08)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
      ctx.fill();

      // Faceted octagonal blueprint boundary
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (let v = 0; v < 8; v++) {
        const va = t.phase * 0.35 + (v * Math.PI * 2) / 8;
        const vx = Math.cos(va) * t.radius * 0.94;
        const vy = Math.sin(va) * t.radius * 0.94;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
      ctx.lineWidth = 1.6;
      for (let arc = 0; arc < 3; arc++) {
        const a0 = t.phase + (arc * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, t.radius * (0.4 + arc * 0.2), a0, a0 + 1.15);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(186, 230, 253, 0.62)';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('▲ UPDRAFT', 0, 4);
      ctx.restore();
    }

    // Tapered wind-streak airflow ribbons
    ctx.save();
    const wCos = Math.cos(this.windAngle);
    const wSin = Math.sin(this.windAngle);
    const perpX = -wSin;
    const perpY = wCos;
    for (let i = 0; i < 14; i++) {
      const layerSpeed = 1.6 + (i % 3) * 0.85;
      const len = 46 + (i % 4) * 20;
      const sx =
        (((i * 211 + this.elapsed * this.windStrength * layerSpeed * wCos) % (this.width + 160)) + (this.width + 160)) %
          (this.width + 160) -
        80;
      const sy =
        (((i * 139 + this.elapsed * this.windStrength * layerSpeed * wSin) % (this.height + 160)) + (this.height + 160)) %
          (this.height + 160) -
        80;
      const ex = sx + wCos * len;
      const ey = sy + wSin * len;
      const waveAmp = Math.sin(this.elapsed * 2.4 + i * 1.3) * 5;
      const cx = (sx + ex) * 0.5 + perpX * waveAmp;
      const cy = (sy + ey) * 0.5 + perpY * waveAmp;

      const rGrad = ctx.createLinearGradient(sx, sy, ex, ey);
      const alpha = 0.08 + (i % 3) * 0.05;
      rGrad.addColorStop(0, 'rgba(224, 242, 254, 0)');
      rGrad.addColorStop(0.45, `rgba(186, 230, 253, ${alpha.toFixed(3)})`);
      rGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.strokeStyle = rGrad;
      ctx.lineWidth = i % 3 === 2 ? 1.8 : 1.15;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
    }
    ctx.restore();

    // Pickups
    for (const pk of this.pickups) {
      const bob = Math.sin(pk.bobPhase) * 4;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      const color = pk.kind === 'repair-tape' ? '#4ade80' : pk.kind === 'overcharge-boost' ? '#38bdf8' : '#f472b6';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, pk.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = 'bold 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pk.kind === 'repair-tape' ? '+' : pk.kind === 'overcharge-boost' ? '⚡' : '✦', 0, 0.5);
      ctx.restore();
    }

    // Player ribbon trail
    if (this.player.trail.length > 1) {
      for (let i = 1; i < this.player.trail.length; i++) {
        const a = this.player.trail[i - 1]!;
        const b = this.player.trail[i]!;
        const alpha = Math.max(0, Math.min(1, b.life / 0.5));
        ctx.strokeStyle = b.boosting
          ? `rgba(56, 189, 248, ${(alpha * 0.72).toFixed(3)})`
          : `rgba(241, 245, 249, ${(alpha * 0.35).toFixed(3)})`;
        ctx.lineWidth = b.boosting ? 5 * alpha : 2.6 * alpha;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Player laser beam visual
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

    // Enemies
    for (const e of this.enemies) {
      // Boss telegraph overlays
      if (e.telegraphTimer > 0) {
        ctx.save();
        if (e.telegraphType === 'laser-sweep') {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 780, e.y + Math.sin(e.telegraphAngle) * 780);
          ctx.stroke();
        } else {
          ctx.strokeStyle = e.telegraphType === 'dash' ? 'rgba(239, 68, 68, 0.8)' : 'rgba(250, 204, 21, 0.8)';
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

      if (e.kind === 'target-drone') {
        // Origami diamond crate
        ctx.fillStyle = e.hitFlash > 0.2 ? '#ffffff' : '#fef3c7';
        ctx.strokeStyle = '#d97706';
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
        const enemyScale = e.kind === 'ace-boss' ? 1.55 : e.kind === 'paper-bomber' ? 1.15 : 0.78;
        renderPaperPlane(ctx, e.blueprint, {
          scale: enemyScale,
          bank: e.bankAngle,
          boosting: e.kind === 'ace-boss',
          showFoldLines: this.showFoldLines,
          showShadow: true,
          hitFlash: e.hitFlash,
          time: this.elapsed
        });
      }
      ctx.restore();

      // Enemy mini HP bar when damaged
      if (e.hp < e.maxHp && e.kind !== 'ace-boss') {
        const bw = 34;
        const bx = e.x - bw / 2;
        const by = e.y - e.radius - 12;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }

    // Boss active laser beam flashes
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

    // Player plane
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

          // Translucent hexagonal origami invulnerability shield shimmer
          const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, shieldR + 8);
          aura.addColorStop(0, `rgba(56, 189, 248, ${(0.04 * shieldFade).toFixed(3)})`);
          aura.addColorStop(0.7, `rgba(56, 189, 248, ${(0.22 * shieldFade * pulse).toFixed(3)})`);
          aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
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
            const a = (v * Math.PI * 2) / 6;
            const vx = Math.cos(a) * shieldR;
            const vy = Math.sin(a) * shieldR;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.stroke();

          // Counter-rotating dashed inner shimmer ring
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
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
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

    // Projectiles
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle);
      ctx.fillStyle = pr.color;
      if (pr.kind === 'staple') {
        ctx.fillRect(-7, -1.8, 14, 3.6);
      } else if (pr.kind === 'homing') {
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-6, -4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 4);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'flak') {
        ctx.fillRect(-4, -3, 8, 6);
      } else if (pr.kind === 'enemy-dart') {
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

    // Particles (confetti, rings, scraps)
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.shape === 'ring') {
        const radius = pt.size * (1.25 - alpha * 0.85);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, radius), 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.shape === 'smoke') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.3 - alpha * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle);
        ctx.fillStyle = pt.color;
        if (pt.shape === 'confetti') {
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

    // Floating combat texts
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ft.color;
      ctx.font = `800 ${Math.round(14 * ft.scale)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 4;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Mouse aim reticle
    if (this.mouseAim && !this.paused && !this.gameOver) {
      ctx.save();
      ctx.translate(this.mousePos.x, this.mousePos.y);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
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

  private emitHud(): void {
    const bossEntity = this.enemies.find((e) => e.kind === 'ace-boss') ?? null;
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
      enemiesRemaining: this.enemies.filter((e) => e.kind !== 'target-drone').length,
      evadeReadyRatio: Math.max(0, Math.min(1, 1 - this.player.evadeCooldown / 2.4)),
      spreadShotTimer: this.player.spreadShotTimer,
      overchargeTimer: this.player.overchargeTimer,
      windAngle: this.windAngle,
      windStrength: this.windStrength,
      inThermal: this.inThermal,
      boss: bossEntity
        ? {
            name: bossEntity.name,
            hp: Math.max(0, Math.ceil(bossEntity.hp)),
            maxHp: bossEntity.maxHp,
            phase: bossEntity.bossPhase
          }
        : null,
      waveBanner: this.waveBannerTimer > 0 ? this.waveBanner : '',
      waveBannerAlpha: this.waveBannerTimer > 0 ? Math.min(1, this.waveBannerTimer / 0.6) : 0,
      paused: this.paused,
      gameOver: this.gameOver
    });
  }
}
