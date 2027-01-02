import { computeAerodynamics } from '../aerodynamics.js';
import type { SoundEngine } from '../audio.js';
import {
  type ControlBindings,
  createDefaultControlBindings,
  formatKeyCodeLabel,
  isActionPressed,
  matchesBinding
} from '../controls.js';
import {
  type CameraMode,
  type HudCallout,
  type HudIncomingMissileInfo,
  type HudTargetScreenInfo,
  renderHud3D
} from '../renderer/hud3d.js';
import { renderPaperPlane3D } from '../renderer/plane3d.js';
import type {
  ComputedStats,
  EnemyKind,
  HudSnapshot,
  PlaneBlueprint
} from '../types.js';
import {
  type AircraftState3D,
  type Basis3D,
  type FlareDecoy,
  type Flight3DConfig,
  METERS_TO_FEET,
  type RadarContact,
  type SeekerLockState,
  type Vec3,
  add3,
  clamp,
  clipSegmentToNearPlane,
  computeBasisFromEuler,
  computeLeadInterceptPoint3D,
  computeRadarContact,
  computeVirtualInstructorInputs,
  createInitialAircraftState,
  deriveFlight3DConfig,
  dist3,
  dot3,
  len3,
  normalize3,
  projectCameraPoint,
  projectPoint3D,
  scale3,
  stepAircraftFlight3D,
  sub3,
  updateSeekerLock,
  vec3,
  worldToCamera
} from './flight3d.js';
import {
  type ChaffCloud,
  MISSILE_ORDER,
  MISSILE_SPECS,
  type MissileArchetypeId,
  type RealMissile3D,
  createMissileLoadout,
  createRealMissile3D,
  renderRealMissile3D,
  stepRealMissile3D
} from './missiles.js';
import { buildWavePlan, wrapAngle } from './physics.js';

export interface ArenaCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (result: {
    score: number;
    wave: number;
    kills: number;
    grade: ComputedStats['grade'];
    planeName: string;
  }) => void;
  onCameraModeChange?: (mode: CameraMode) => void;
  onMouseAimToggle?: () => void;
}

interface Enemy3D {
  id: number;
  kind: EnemyKind;
  name: string;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  turnRate: number;
  hp: number;
  maxHp: number;
  radius: number;
  scale: number;
  fireTimer: number;
  missileTimer: number;
  aiTimer: number;
  orbitSign: 1 | -1;
  preferredAlt: number;
  scoreValue: number;
  blueprint: PlaneBlueprint;
  hitFlash: number;
  bossPhase: 1 | 2 | 3;
  trail: Vec3[];
}

interface Projectile3D {
  id: number;
  fromPlayer: boolean;
  kind: 'tracer' | 'flak' | 'homing-dart' | 'enemy-tracer';
  pos: Vec3;
  prevPos: Vec3;
  vel: Vec3;
  damage: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  targetId?: number;
}

interface Missile3D {
  id: number;
  fromPlayer: boolean;
  pos: Vec3;
  vel: Vec3;
  speed: number;
  turnRateRad: number;
  targetId: number | null; // enemy id if fromPlayer; null = targets player
  spoofedTarget: Vec3 | null;
  damage: number;
  life: number;
  maxLife: number;
  trail: Vec3[];
}

interface Particle3D {
  pos: Vec3;
  vel: Vec3;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'smoke' | 'spark' | 'confetti' | 'ring';
}

interface Cloud3D {
  pos: Vec3;
  scale: number;
  yaw: number;
}

interface MountainPeak3D {
  x: number;
  z: number;
  radius: number;
  height: number;
  colorA: string;
  colorB: string;
}

interface LaserBeam3D {
  start: Vec3;
  end: Vec3;
  life: number;
  maxLife: number;
  color: string;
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
    name: 'Viper Interceptor',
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
    name: 'Origami Bomber',
    wing: 'wide-glider',
    tail: 'high-t',
    nose: 'reinforced-bumper',
    propulsion: 'glide-capacitor',
    weapon: 'confetti-flak',
    paperStock: 'stealth-carbon',
    decal: 'ace-star',
    primaryColor: '#64748b',
    accentColor: '#f97316'
  },
  'ace-boss': {
    version: 1,
    id: 'enemy-boss',
    name: 'Ace Boss',
    wing: 'stealth-diamond',
    tail: 'twin-vtail',
    nose: 'paperclip-heavy',
    propulsion: 'micro-jet',
    weapon: 'laser-beam',
    paperStock: 'origami-gold',
    decal: 'shark-mouth',
    primaryColor: '#dc2626',
    accentColor: '#facc15'
  }
};

const SUPPLY_DRONE_BLUEPRINT: PlaneBlueprint = {
  version: 1,
  id: 'supply-drone',
  name: 'Supply Drone',
  wing: 'wide-glider',
  tail: 'high-t',
  nose: 'reinforced-bumper',
  propulsion: 'glide-capacitor',
  weapon: 'staple-twin',
  paperStock: 'origami-gold',
  decal: 'ace-star',
  primaryColor: '#38bdf8',
  accentColor: '#fde047'
};

const SUN_DIR = normalize3({ x: 0.42, y: 0.36, z: 0.83 });
const BASE_FOV_RAD = (68 * Math.PI) / 180;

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
  private flightConfig!: Flight3DConfig;
  private aircraft!: AircraftState3D;

  private hp = 120;
  private maxHp = 120;
  private missiles = 6;
  private maxMissiles = 6;
  private selectedMissile: MissileArchetypeId = 'aim9x';
  private missileLoadout: Record<MissileArchetypeId, number> = createMissileLoadout(6);
  private flares = 14;
  private maxFlares = 14;
  private flareCooldown = 0;
  private missileCooldown = 0;
  private fireTimer = 0;
  private invulnTimer = 2.5;

  private cameraMode: CameraMode = 'chase';
  private camYaw = 0;
  private camPitch = 0;
  private camRoll = 0;
  private currentFovRad = BASE_FOV_RAD;

  private seekerTargetId: number | null = null;
  private seekerLockProgress = 0;
  private seekerState: SeekerLockState = 'idle';

  private enemies: Enemy3D[] = [];
  private projectiles: Projectile3D[] = [];
  private activeMissiles: RealMissile3D[] = [];
  private flareDecoys: FlareDecoy[] = [];
  private chaffClouds: ChaffCloud[] = [];
  private particles: Particle3D[] = [];
  private laserBeams: LaserBeam3D[] = [];
  private clouds: Cloud3D[] = [];
  private mountains: MountainPeak3D[] = [];
  private leftContrail: Vec3[] = [];
  private rightContrail: Vec3[] = [];

  private nextId = 1;
  private score = 0;
  private wave = 1;
  private kills = 0;
  private combo = 1;
  private comboTimer = 0;
  private waveBanner = '';
  private waveBannerTimer = 0;
  private waveClearDelay = 0;
  private callout: HudCallout | null = null;

  private screenShake = 0;
  private elapsed = 0;
  private rafId: number | null = null;
  private lastFrameTime = 0;
  private running = false;
  private paused = false;
  private gameOver = false;
  private mouseAim = true;
  private mouseSensitivity = 1.0;
  private invertMouseY = false;
  private bindings: ControlBindings = createDefaultControlBindings();
  private showFoldLines = true;

  private keys = new Set<string>();
  private mousePos = { x: 640, y: 360 };
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private hudEmitAccum = 0;
  private contrailAccum = 0;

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

  public setOptions(opts: {
    mouseAim?: boolean;
    showFoldLines?: boolean;
    mouseSensitivity?: number;
    invertMouseY?: boolean;
    bindings?: ControlBindings;
  }): void {
    if (opts.mouseAim !== undefined) this.mouseAim = opts.mouseAim;
    if (opts.showFoldLines !== undefined) this.showFoldLines = opts.showFoldLines;
    if (opts.mouseSensitivity !== undefined) this.mouseSensitivity = opts.mouseSensitivity;
    if (opts.invertMouseY !== undefined) this.invertMouseY = opts.invertMouseY;
    if (opts.bindings !== undefined) this.bindings = { ...opts.bindings };
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
    this.sound.playFoldClick();
    this.triggerCallout(
      this.cameraMode === 'cockpit' ? 'COCKPIT HUD VIEW' : '3D CHASE CAMERA',
      '#42ff87',
      1.3
    );
    this.callbacks.onCameraModeChange?.(this.cameraMode);
    return this.cameraMode;
  }

  public start(blueprint: PlaneBlueprint): void {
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
    this.selectedMissile = 'aim9x';
    this.missiles = this.missileLoadout.aim9x + this.missileLoadout.aim120c + this.missileLoadout.aim7m;
    this.maxMissiles = this.missiles;
    this.flares = this.flightConfig.flareCapacity;
    this.maxFlares = this.flightConfig.flareCapacity;
    this.flareCooldown = 0;
    this.missileCooldown = 0;
    this.fireTimer = 0;
    this.invulnTimer = 2.8;

    this.cameraMode = 'chase';
    this.seekerTargetId = null;
    this.seekerLockProgress = 0;
    this.seekerState = 'searching';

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

  public stop(): void {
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

  public setPaused(paused: boolean): void {
    if (this.gameOver || !this.running) return;
    this.paused = paused;
    if (paused) this.sound.stopContinuous();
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
    window.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    this.stop();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.sound.stopContinuous();
  };

  private clampMouseToAimCircle(rawX: number, rawY: number): { x: number; y: number } {
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    const maxR = Math.max(80, Math.min(this.width, this.height) * 0.34);
    let dx = rawX - cx;
    let dy = rawY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 1e-4) {
      const s = maxR / dist;
      dx *= s;
      dy *= s;
    }
    const pad = 42;
    return {
      x: clamp(cx + dx, pad, Math.max(pad, this.width - pad)),
      y: clamp(cy + dy, pad, Math.max(pad, this.height - pad))
    };
  }

  private handleResize = (): void => {
    this.resize();
    this.mousePos = this.clampMouseToAimCircle(this.mousePos.x, this.mousePos.y);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.running) return;
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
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
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.running) return;
    const rect = this.canvas.getBoundingClientRect();
    const clamped = this.clampMouseToAimCircle(e.clientX - rect.left, e.clientY - rect.top);
    this.mousePos.x = clamped.x;
    this.mousePos.y = clamped.y;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.gameOver) return;
    if (e.button === 0) this.mouseLeftDown = true;
    if (e.button === 2) {
      this.mouseRightDown = true;
      this.tryFireSelectedMissile();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeftDown = false;
    if (e.button === 2) this.mouseRightDown = false;
  };

  private triggerCallout(text: string, color = '#42ff87', duration = 1.65): void {
    this.callout = { text, color, timer: duration, maxTimer: duration };
  }

  private initEnvironment3D(): void {
    // 32 volumetric 3D origami clouds scattered around airspace
    this.clouds = [];
    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * Math.PI * 2 + (i % 5) * 0.25;
      const dist = 600 + ((i * 397) % 3400);
      this.clouds.push({
        pos: {
          x: Math.sin(ang) * dist,
          y: 650 + ((i * 211) % 3100),
          z: Math.cos(ang) * dist + 900
        },
        scale: 52 + ((i * 37) % 85),
        yaw: (i * 0.7) % (Math.PI * 2)
      });
    }

    // 22 deterministic faceted blueprint mountain ridges ringing the combat theater
    this.mountains = [];
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const ringDist = 2400 + (i % 3) * 1450;
      const height = 220 + ((i * 97) % 340);
      this.mountains.push({
        x: Math.sin(ang) * ringDist,
        z: Math.cos(ang) * ringDist + 1100,
        radius: 340 + ((i * 61) % 280),
        height,
        colorA: i % 2 === 0 ? '#0d345c' : '#103c68',
        colorB: i % 2 === 0 ? '#08203a' : '#0a2746'
      });
    }
  }

  private spawnWave(waveNum: number): void {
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

  private spawnEnemy3D(
    kind: EnemyKind,
    hpScale: number,
    speedScale: number,
    waveTitle: string,
    index: number
  ): void {
    const pBasis = computeBasisFromEuler(this.aircraft.yaw, 0, 0);
    // Spread bogies cleanly ahead in the forward combat hemisphere so players get immediate visual contact!
    const spreadAngles = [-0.28, 0.24, -0.05, 0.42, -0.45, 0.14, -0.18, 0.34];
    const relAng = spreadAngles[index % spreadAngles.length]! + (Math.random() - 0.5) * 0.12;
    const dist = kind === 'ace-boss' ? 1950 : 950 + (index % 4) * 320 + Math.random() * 260;
    const altOffset = ((index % 3) - 1) * 210 + (Math.random() - 0.5) * 140;

    const dirX = Math.sin(this.aircraft.yaw + relAng);
    const dirZ = Math.cos(this.aircraft.yaw + relAng);
    const spawnPos: Vec3 = {
      x: this.aircraft.pos.x + dirX * dist,
      y: clamp(this.aircraft.pos.y + altOffset, 420, 4200),
      z: this.aircraft.pos.z + dirZ * dist
    };

    const heading = wrapAngle(this.aircraft.yaw + Math.PI + (Math.random() - 0.5) * 0.8);

    if (kind === 'target-drone') {
      const dronePos: Vec3 = {
        x: this.aircraft.pos.x + pBasis.forward.x * (1200 + index * 200) + pBasis.right.x * (index % 2 === 0 ? -420 : 420),
        y: clamp(this.aircraft.pos.y + 110, 600, 3200),
        z: this.aircraft.pos.z + pBasis.forward.z * (1200 + index * 200) + pBasis.right.z * (index % 2 === 0 ? -420 : 420)
      };
      const maxHp = Math.round(35 * hpScale);
      this.enemies.push({
        id: this.nextId++,
        kind,
        name: 'SUPPLY DRONE',
        pos: dronePos,
        vel: { x: Math.sin(heading) * 65, y: 0, z: Math.cos(heading) * 65 },
        yaw: heading,
        pitch: 0,
        roll: 0,
        speed: 70,
        turnRate: 0.45,
        hp: maxHp,
        maxHp,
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

    const spec =
      kind === 'scout-dart'
        ? { hp: 46, speed: 128, turn: 0.92, radius: 22, scale: 1.55, score: 180, fire: 2.2, missile: 999 }
        : kind === 'interceptor'
        ? { hp: 68, speed: 158, turn: 1.25, radius: 23, scale: 1.65, score: 300, fire: 1.65, missile: 9.5 }
        : kind === 'paper-bomber'
        ? { hp: 145, speed: 102, turn: 0.58, radius: 34, scale: 2.35, score: 480, fire: 2.0, missile: 13 }
        : { hp: 460, speed: 148, turn: 1.05, radius: 44, scale: 3.0, score: 1800, fire: 1.2, missile: 6.5 };

    const maxHp = Math.round(spec.hp * hpScale);
    const bossName =
      kind === 'ace-boss'
        ? waveTitle.replace(/^WARNING:\s*ACE BOSS\s*—\s*/i, '')
        : ENEMY_BLUEPRINTS[kind].name;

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
      preferredAlt: clamp(spawnPos.y, 550, 3800),
      scoreValue: spec.score,
      blueprint: ENEMY_BLUEPRINTS[kind],
      hitFlash: 0,
      bossPhase: 1,
      trail: []
    });
  }

  private cycleSelectedMissile(): void {
    const curIdx = MISSILE_ORDER.indexOf(this.selectedMissile);
    for (let step = 1; step <= MISSILE_ORDER.length; step++) {
      const candidate = MISSILE_ORDER[(curIdx + step) % MISSILE_ORDER.length]!;
      if ((this.missileLoadout[candidate] ?? 0) > 0 || step === MISSILE_ORDER.length) {
        this.selectedMissile = candidate;
        break;
      }
    }
    this.seekerLockProgress = 0;
    const spec = MISSILE_SPECS[this.selectedMissile];
    this.sound.playFoldClick();
    this.triggerCallout(
      `SELECTED ${spec.code} (${spec.foxCall} · ${spec.guidanceLabel})`,
      '#38bdf8',
      1.35
    );
  }

  private tryFireSelectedMissile(): void {
    // Auto-switch to a missile type that still has ammo if selected rack is empty
    if ((this.missileLoadout[this.selectedMissile] ?? 0) <= 0) {
      const nextWithAmmo = MISSILE_ORDER.find((id) => (this.missileLoadout[id] ?? 0) > 0);
      if (nextWithAmmo) this.selectedMissile = nextWithAmmo;
    }

    const spec = MISSILE_SPECS[this.selectedMissile];
    const remaining = this.missileLoadout[this.selectedMissile] ?? 0;

    if (remaining <= 0 || this.missileCooldown > 0) {
      if (this.missiles <= 0) this.triggerCallout('WINCHESTER — NO MISSILES LEFT', '#fbbf24', 1.2);
      return;
    }

    const canFireLocked = this.seekerState === 'locked' && this.seekerTargetId !== null;
    const canQuickFire = this.seekerLockProgress >= 0.55 && this.seekerTargetId !== null;

    if (!canFireLocked && !canQuickFire) {
      this.triggerCallout(`NO ${spec.guidance.toUpperCase()} LOCK — KEEP BOGIE IN SEEKER`, '#fbbf24', 1.25);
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
    this.triggerCallout(`${spec.foxCall}! ${spec.code} AWAY`, '#fbbf24', 1.5);
  }

  private tryPopFlares(): void {
    if (this.flares <= 0 || this.flareCooldown > 0) {
      if (this.flares <= 0) this.triggerCallout('COUNTERMEASURES EMPTY', '#ff4d5e', 1.1);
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
      // Simultaneous radar chaff dipole burst (decoys SARH / ARH radar missiles!)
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
    this.triggerCallout('FLARES + CHAFF DEPLOYED!', '#fde047', 1.1);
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

  private getCameraTransform(): { camPos: Vec3; camBasis: Basis3D } {
    const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    if (this.cameraMode === 'cockpit') {
      const camPos = add3(
        this.aircraft.pos,
        add3(scale3(planeBasis.forward, 2.5), scale3(planeBasis.up, 1.35))
      );
      return { camPos, camBasis: planeBasis };
    }

    // Horizon-stabilized 3D Chase Camera (keeps horizon natural while jet banks smoothly toward cursor)
    const camBasis = computeBasisFromEuler(this.camYaw, this.camPitch, this.camRoll * 0.14);
    const trailDist = this.aircraft.wepActive ? 35 : 31;
    const liftHeight = 7.4;
    const camPos = add3(
      this.aircraft.pos,
      add3(scale3(camBasis.forward, -trailDist), scale3(camBasis.up, liftHeight))
    );
    return { camPos, camBasis };
  }

  private update(dt: number): void {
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
      this.laserBeams[i]!.life -= dt;
      if (this.laserBeams[i]!.life <= 0) this.laserBeams.splice(i, 1);
    }

    // Check wave completion
    const hostilesLeft = this.enemies.filter((e) => e.kind !== 'target-drone').length;
    if (hostilesLeft === 0) {
      if (this.waveClearDelay <= 0) {
        this.waveClearDelay = 2.4;
        this.sound.playWaveClear();
        this.triggerCallout(`WAVE ${this.wave} CLEAR! REARMED +2 MISSILES`, '#42ff87', 2.2);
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

  private updatePlayerFlight(dt: number): void {
    const keyRollLeft = isActionPressed(this.keys, this.bindings, 'rollLeft') || this.keys.has('ArrowLeft');
    const keyRollRight = isActionPressed(this.keys, this.bindings, 'rollRight') || this.keys.has('ArrowRight');
    const keyPitchUp = isActionPressed(this.keys, this.bindings, 'pitchUp') || this.keys.has('ArrowDown');
    const keyPitchDown = isActionPressed(this.keys, this.bindings, 'pitchDown') || this.keys.has('ArrowUp');
    const keyYawLeft = isActionPressed(this.keys, this.bindings, 'yawLeft');
    const keyYawRight = isActionPressed(this.keys, this.bindings, 'yawRight');
    const keyThrottleUp = isActionPressed(this.keys, this.bindings, 'throttleUp');
    const keyThrottleDown = isActionPressed(this.keys, this.bindings, 'throttleDown');
    const wantsWep = keyThrottleUp && this.aircraft.throttle >= 0.96;
    const wantsFire = isActionPressed(this.keys, this.bindings, 'fireCannon') || this.mouseLeftDown;

    let manualRoll = (keyRollRight ? 1 : 0) - (keyRollLeft ? 1 : 0);
    let manualPitch = (keyPitchUp ? 1 : 0) - (keyPitchDown ? 1 : 0);
    let manualYaw = (keyYawRight ? 1 : 0) - (keyYawLeft ? 1 : 0);
    const throttleDelta = (keyThrottleUp ? 1 : 0) - (keyThrottleDown ? 1 : 0);

    // Unified Mouse Flight Instructor with independent per-axis keyboard override
    // (Pressing roll never cancels mouse pitch/yaw, pressing pitch never cancels mouse roll/yaw,
    //  and throttle/weapons/countermeasures never interrupt flight controls!)
    const { camBasis } = this.getCameraTransform();
    const focal = (this.height * 0.5) / Math.tan(this.currentFovRad * 0.5);
    const nx = ((this.mousePos.x - this.width * 0.5) / focal) * this.mouseSensitivity;
    const rawNy = -((this.mousePos.y - this.height * 0.5) / focal) * this.mouseSensitivity;
    const ny = this.invertMouseY ? -rawNy : rawNy;
    const desiredDir = normalize3(
      add3(camBasis.forward, add3(scale3(camBasis.right, nx), scale3(camBasis.up, ny)))
    );
    const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    const instr = computeVirtualInstructorInputs(planeBasis, desiredDir, this.aircraft.roll, this.mouseSensitivity);

    const pitchInput = manualPitch !== 0 ? manualPitch : instr.pitchInput;
    const rollInput = manualRoll !== 0 ? manualRoll : instr.rollInput;
    const yawInput = manualYaw !== 0 ? manualYaw : instr.yawInput;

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

    // Cockpit audio warnings
    if (this.aircraft.pullUpWarning) {
      this.sound.playCockpitWarning('pullup');
    } else if (this.aircraft.stalling) {
      this.sound.playCockpitWarning('stall');
    }

    // Smooth Chase Camera spring follow + dynamic WEP FOV kick
    const yawErr = wrapAngle(this.aircraft.yaw - this.camYaw);
    this.camYaw = wrapAngle(this.camYaw + yawErr * Math.min(1, dt * 7.5));
    this.camPitch += (this.aircraft.pitch - this.camPitch) * Math.min(1, dt * 7.5);
    const rollErr = wrapAngle(this.aircraft.roll - this.camRoll);
    this.camRoll = wrapAngle(this.camRoll + rollErr * Math.min(1, dt * 6.5));

    const targetFov = this.aircraft.wepActive ? (76 * Math.PI) / 180 : BASE_FOV_RAD;
    this.currentFovRad += (targetFov - this.currentFovRad) * Math.min(1, dt * 4.5);

    // Record silky wingtip contrails in world space
    this.contrailAccum += dt;
    if (this.contrailAccum >= 0.025) {
      this.contrailAccum = 0;
      const basis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
      const wingSpan = this.blueprint.wing === 'wide-glider' ? 8.2 : 6.1;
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

    // Fire Primary Weapon Pod
    if (wantsFire && this.fireTimer <= 0) {
      this.firePlayerWeapon();
    }
  }

  private firePlayerWeapon(): void {
    const basis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
    const w = this.blueprint.weapon;
    this.fireTimer = this.flightConfig.cannonFireInterval;
    this.sound.playWeapon(w);

    const muzzleVel = this.flightConfig.muzzleVelocityMs;
    const baseVel = this.aircraft.vel;

    if (w === 'laser-beam') {
      // Instant piercing optic laser ray forward along boresight
      const beamLen = 2200;
      const start = add3(this.aircraft.pos, scale3(basis.forward, 8));
      const end = add3(start, scale3(basis.forward, beamLen));
      this.laserBeams.push({ start, end, life: 0.14, maxLife: 0.14, color: '#f43f5e' });

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i]!;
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

    if (w === 'confetti-flak') {
      const colors = ['#f472b6', '#38bdf8', '#fde047', '#4ade80', '#fb923c'];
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
          kind: 'flak',
          pos,
          prevPos: pos,
          vel: add3(baseVel, scale3(dir, muzzleVel)),
          damage: this.flightConfig.cannonDamage,
          radius: 10,
          life: 1.5,
          maxLife: 1.5,
          color: colors[i % colors.length]!
        });
      }
      return;
    }

    if (w === 'rubber-homing') {
      const pos = add3(this.aircraft.pos, scale3(basis.forward, 9));
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        kind: 'homing-dart',
        pos,
        prevPos: pos,
        vel: add3(baseVel, scale3(basis.forward, muzzleVel)),
        damage: this.flightConfig.cannonDamage,
        radius: 12,
        life: 2.8,
        maxLife: 2.8,
        color: '#fbbf24',
        targetId: this.seekerTargetId ?? undefined
      });
      return;
    }

    // Default: Staple Twin-Cannon (dual wing-mounted high-velocity brass tracer salvo)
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
        kind: 'tracer',
        pos,
        prevPos: pos,
        vel: add3(baseVel, scale3(dir, muzzleVel)),
        damage: this.flightConfig.cannonDamage,
        radius: 9,
        life: 2.2,
        maxLife: 2.2,
        color: '#fde047'
      });
    }
  }

  private updateSeeker(dt: number): void {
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
      (spec.seekerConeDeg * Math.PI) / 180,
      spec.lockTimeSec
    );

    this.seekerTargetId = res.targetId;
    this.seekerLockProgress = res.lockProgress;
    this.seekerState = selAmmo > 0 ? res.state : 'idle';

    if (prevState !== 'locked' && this.seekerState === 'locked') {
      const mslKey = formatKeyCodeLabel(this.bindings.launchMissile);
      this.triggerCallout(`${spec.guidance.toUpperCase()} LOCK — ${spec.code} ${spec.foxCall} [${mslKey}]`, '#ff4d5e', 1.1);
    }

    // Drive continuous seeker audio growl -> solid lock tone
    this.sound.updateSeekerTone(
      this.seekerState,
      this.seekerLockProgress,
      selAmmo > 0 && !this.paused && !this.gameOver
    );
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]!;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      e.fireTimer -= dt;
      e.missileTimer -= dt;
      e.aiTimer -= dt;

      if (e.kind === 'ace-boss') {
        const ratio = e.hp / Math.max(1, e.maxHp);
        e.bossPhase = ratio < 0.35 ? 3 : ratio < 0.68 ? 2 : 1;
      }

      const toPlayer = sub3(this.aircraft.pos, e.pos);
      const dist = len3(toPlayer);

      let desiredDir: Vec3;
      if (e.kind === 'target-drone') {
        // Gentle scenic figure-8 cruise in front of theater
        const nextYaw = wrapAngle(e.yaw + dt * 0.28 * e.orbitSign);
        desiredDir = { x: Math.sin(nextYaw), y: clamp((e.preferredAlt - e.pos.y) * 0.002, -0.15, 0.15), z: Math.cos(nextYaw) };
      } else {
        // Realistic 3D dogfight AI: close in, weave if too close, break turn if overshooting
        if (dist < 280) {
          // Break away and climb slightly to reset attack run
          const away = normalize3(scale3(toPlayer, -1));
          const side = normalize3({ x: -away.z * e.orbitSign, y: 0.25, z: away.x * e.orbitSign });
          desiredDir = normalize3(add3(away, scale3(side, 0.9)));
        } else if (dist > 2600) {
          // Re-engage smoothly toward player
          desiredDir = normalize3(toPlayer);
        } else {
          // Tactical dogfight pursuit with slight flanking weave
          const lead = computeLeadInterceptPoint3D(e.pos, e.vel, this.aircraft.pos, this.aircraft.vel, 520);
          const toLead = normalize3(sub3(lead, e.pos));
          const weave = Math.sin(this.elapsed * 0.9 + e.id) * 0.22;
          desiredDir = normalize3({
            x: toLead.x + -toLead.z * weave,
            y: toLead.y + clamp((e.preferredAlt - e.pos.y) * 0.0005, -0.18, 0.18),
            z: toLead.z + toLead.x * weave
          });
        }
      }

      const desiredYaw = Math.atan2(desiredDir.x, desiredDir.z);
      const desiredPitch = Math.asin(clamp(desiredDir.y, -0.78, 0.78));
      const yawDiff = wrapAngle(desiredYaw - e.yaw);
      const maxTurn = e.turnRate * dt;
      e.yaw = wrapAngle(e.yaw + clamp(yawDiff, -maxTurn, maxTurn));
      e.pitch += clamp(desiredPitch - e.pitch, -maxTurn * 0.7, maxTurn * 0.7);
      e.pitch = clamp(e.pitch, -0.95, 0.95);

      const targetRoll = clamp(yawDiff * 2.2, -1.15, 1.15);
      e.roll += (targetRoll - e.roll) * Math.min(1, dt * 5);

      const eBasis = computeBasisFromEuler(e.yaw, e.pitch, e.roll);
      e.vel = scale3(eBasis.forward, e.speed);
      e.pos = add3(e.pos, scale3(e.vel, dt));

      // Keep bogies above terrain floor
      if (e.pos.y < 140) {
        e.pos.y = 140;
        e.pitch = Math.max(e.pitch, 0.2);
      }

      // Record light smoke trail for crisp 3D depth perception
      if (Math.random() < 0.45) {
        e.trail.push({ ...e.pos });
        if (e.trail.length > 18) e.trail.shift();
      }

      // Enemy cannon fire when pointing near player within range
      if (e.kind !== 'target-drone' && e.fireTimer <= 0 && dist < 1350 && dist > 140) {
        const align = dot3(eBasis.forward, normalize3(toPlayer));
        if (align > 0.88) {
          e.fireTimer = e.kind === 'ace-boss' ? 0.55 : e.kind === 'interceptor' ? 1.05 : 1.55;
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
            kind: 'enemy-tracer',
            pos: muzzle,
            prevPos: muzzle,
            vel: scale3(aim, 490),
            damage: e.kind === 'ace-boss' ? 14 : 9,
            radius: 7,
            life: 2.6,
            maxLife: 2.6,
            color: '#fb7185'
          });
        }
      }

      // Enemy telegraphed real-physics homing missile launch (Interceptors fire AIM-9X; Bosses fire AIM-120C!)
      if (e.missileTimer <= 0 && dist < 2400 && dist > 380 && this.invulnTimer <= 0) {
        const align = dot3(eBasis.forward, normalize3(toPlayer));
        if (align > 0.72) {
          e.missileTimer = e.kind === 'ace-boss' ? 7.5 : 12.5;
          const enemyArchetype: MissileArchetypeId = e.kind === 'ace-boss' ? 'aim120c' : 'aim9x';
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
          mObj.damage = e.kind === 'ace-boss' ? 28 : 22;
          this.activeMissiles.push(mObj);
          this.sound.playMissileWarningBeep();
          const eSpec = MISSILE_SPECS[enemyArchetype];
          this.triggerCallout(`WARNING: ENEMY ${eSpec.code} (${eSpec.foxCall}) LAUNCHED!`, '#ff4d5e', 1.7);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Gentle homing curve for rubber-homing darts
      if (p.kind === 'homing-dart' && p.fromPlayer) {
        const target =
          this.enemies.find((e) => e.id === p.targetId) ??
          this.enemies.reduce<Enemy3D | null>(
            (best, e) => (!best || dist3(p.pos, e.pos) < dist3(p.pos, best.pos) ? e : best),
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
          const e = this.enemies[j]!;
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

  private updateMissiles(dt: number): void {
    let incomingCount = 0;
    const playerBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);

    for (let i = this.activeMissiles.length - 1; i >= 0; i--) {
      const m = this.activeMissiles[i]!;
      const targetEnemy = m.fromPlayer ? this.enemies.find((e) => e.id === m.targetId) ?? null : null;

      if (!m.fromPlayer && !m.spoofedTarget) {
        incomingCount++;
      }

      const stepRes = stepRealMissile3D(
        m,
        {
          targetPos: m.fromPlayer ? (targetEnemy ? targetEnemy.pos : null) : this.aircraft.pos,
          targetVel: m.fromPlayer ? (targetEnemy ? targetEnemy.vel : null) : this.aircraft.vel,
          launcherForward: m.fromPlayer ? playerBasis.forward : undefined,
          launcherPos: m.fromPlayer ? this.aircraft.pos : undefined,
          flares: m.fromPlayer ? [] : this.flareDecoys,
          chaff: m.fromPlayer ? [] : this.chaffClouds
        },
        dt
      );

      if (stepRes.spoofedBy) {
        this.triggerCallout(
          stepRes.spoofedBy === 'chaff' ? 'CHAFF SPOOFED! RADAR MISSILE EVADED' : 'FLARE SPOOFED! IR MISSILE EVADED',
          '#42ff87',
          1.6
        );
        this.sound.playPickup();
      } else if (stepRes.wentPitbull && m.fromPlayer) {
        this.triggerCallout('AMRAAM PITBULL — ACTIVE TERMINAL', '#38bdf8', 1.2);
      }

      if (stepRes.expired) {
        this.spawnExplosion3D(m.pos, 14, '#fde047');
        this.activeMissiles.splice(i, 1);
        continue;
      }

      // Billowing rocket smoke plume while booster/sustainer motor is burning
      if ((m.phase === 'boost' || m.phase === 'sustain') && Math.random() < 0.72) {
        this.particles.push({
          pos: { ...m.pos },
          vel: { x: (Math.random() - 0.5) * 9, y: (Math.random() - 0.5) * 9, z: (Math.random() - 0.5) * 9 },
          size: m.phase === 'boost' ? 8.5 : 5.5,
          life: 0.85,
          maxLife: 0.85,
          color: m.fromPlayer ? '#e2e8f0' : '#fca5a5',
          kind: 'smoke'
        });
      }

      // Proximity Fuze & Direct Impact Detonation
      if (m.fromPlayer) {
        let hitEnemy: Enemy3D | null = stepRes.detonated ? targetEnemy : null;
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
          this.spawnExplosion3D(m.pos, 28, '#fb923c');
          this.activeMissiles.splice(i, 1);
        }
      } else {
        if (m.spoofedTarget) {
          if (dist3(m.pos, m.spoofedTarget) < 30) {
            this.spawnExplosion3D(m.pos, 18, '#fde047');
            this.activeMissiles.splice(i, 1);
          }
        } else if (stepRes.detonated || dist3(m.pos, this.aircraft.pos) <= this.flightConfig.hitboxRadiusM + 14) {
          this.damagePlayer(m.damage);
          this.spawnExplosion3D(m.pos, 22, '#ff4d5e');
          this.activeMissiles.splice(i, 1);
        }
      }
    }

    if (incomingCount > 0) {
      this.sound.playMissileWarningBeep();
    }
  }

  private updateFlares(dt: number): void {
    for (let i = this.flareDecoys.length - 1; i >= 0; i--) {
      const f = this.flareDecoys[i]!;
      f.life -= dt;
      if (f.life <= 0) {
        this.flareDecoys.splice(i, 1);
        continue;
      }
      f.vel.y -= 12 * dt; // fall under gravity
      f.vel = scale3(f.vel, Math.max(0.82, 1 - dt * 0.55));
      f.pos = add3(f.pos, scale3(f.vel, dt));
      f.heatSignature = clamp(f.life / f.maxLife, 0, 1);

      if (Math.random() < 0.7) {
        this.particles.push({
          pos: { ...f.pos },
          vel: { x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 14, z: (Math.random() - 0.5) * 14 },
          size: 8,
          life: 0.45,
          maxLife: 0.45,
          color: '#fef08a',
          kind: 'smoke'
        });
      }
    }

    for (let i = this.chaffClouds.length - 1; i >= 0; i--) {
      const c = this.chaffClouds[i]!;
      c.life -= dt;
      if (c.life <= 0) {
        this.chaffClouds.splice(i, 1);
        continue;
      }
      c.vel.y -= 4 * dt;
      c.vel = scale3(c.vel, Math.max(0.75, 1 - dt * 1.4));
      c.pos = add3(c.pos, scale3(c.vel, dt));
      c.rcsStrength = clamp(c.life / c.maxLife, 0, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.pos = add3(p.pos, scale3(p.vel, dt));
      if (p.kind === 'confetti') {
        p.vel.y -= 18 * dt;
      }
    }
  }

  private damageEnemy(enemy: Enemy3D, amount: number): void {
    enemy.hp -= amount;
    enemy.hitFlash = 1;
    this.sound.playHit(amount >= 28);
    this.spawnExplosion3D(enemy.pos, 8, '#fde047');

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx >= 0) this.enemies.splice(idx, 1);

      const isBoss = enemy.kind === 'ace-boss';
      this.sound.playExplosion(isBoss);
      this.sound.playSplashConfirm();
      this.screenShake = Math.max(this.screenShake, isBoss ? 14 : 7);

      // Burst into fluttering origami confetti + fiery blast
      this.spawnExplosion3D(enemy.pos, isBoss ? 48 : 28, enemy.blueprint.primaryColor);
      this.spawnExplosion3D(enemy.pos, isBoss ? 32 : 16, '#fb923c');

      if (enemy.kind === 'target-drone') {
        this.hp = Math.min(this.maxHp, this.hp + 26);
        this.missiles = Math.min(this.maxMissiles, this.missiles + 2);
        this.flares = Math.min(this.maxFlares, this.flares + 4);
        this.triggerCallout('RESUPPLY! +HP +2 FOX-2 +4 FLARES', '#38bdf8', 1.8);
      } else {
        this.kills++;
        this.combo = Math.min(12, this.combo + 1);
        this.comboTimer = 5.5;
        const pts = Math.round(enemy.scoreValue * (1 + (this.combo - 1) * 0.2));
        this.score += pts;
        this.triggerCallout(
          isBoss ? `ACE BOSS DOWN! +${pts}` : `SPLASH ONE! ${enemy.name.toUpperCase()} +${pts}`,
          '#42ff87',
          1.75
        );
      }
    }
  }

  private damagePlayer(amount: number): void {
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

  private spawnExplosion3D(pos: Vec3, count: number, color: string): void {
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
        color: i % 3 === 0 ? '#fef08a' : color,
        kind: i % 2 === 0 ? 'confetti' : 'spark'
      });
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Camera shake offset
    if (this.screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
    }

    const { camPos, camBasis } = this.getCameraTransform();
    const fov = this.currentFovRad;

    // 1. Deep Atmospheric 3D Sky & Banking Horizon
    this.renderSkyAndHorizon(ctx, w, h, camPos, camBasis, fov);

    // 2. 3D Projected Blueprint Terrain Grid, Mountain Ridges & Runway Strip
    this.renderTerrainAndRunway(ctx, w, h, camPos, camBasis, fov);

    // 3. Volumetric 3D Faceted Origami Clouds
    this.renderOrigamiClouds3D(ctx, w, h, camPos, camBasis, fov);

    // 4. 3D Contrails, Tracers, Missiles, Flares, Laser Beams & Enemies
    this.renderWorldEntities3D(ctx, w, h, camPos, camBasis, fov);

    // 5. Player's Own Custom 3D Origami Paper Jet (in Chase Camera mode!)
    if (this.cameraMode === 'chase') {
      this.renderPolyline3D(ctx, this.leftContrail, camPos, camBasis, w, h, fov, 'rgba(224, 242, 254, 0.42)', 2.2);
      this.renderPolyline3D(ctx, this.rightContrail, camPos, camBasis, w, h, fov, 'rgba(224, 242, 254, 0.42)', 2.2);

      const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);
      renderPaperPlane3D(ctx, this.blueprint, this.aircraft.pos, planeBasis, camPos, camBasis, w, h, {
        scale: 1.0,
        wepActive: this.aircraft.wepActive,
        throttle: this.aircraft.throttle,
        showFoldLines: this.showFoldLines,
        time: this.elapsed,
        fovRad: fov
      });
    }

    // 6. Authentic DCS World / War Thunder Tactical Fighter HUD + Cockpit + PPI Radar
    this.renderTacticalHud(ctx, w, h, camPos, camBasis, fov);

    ctx.restore();
  }

  private renderSkyAndHorizon(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camPos: Vec3,
    camBasis: Basis3D,
    fov: number
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const focal = (h * 0.5) / Math.tan(fov * 0.5);

    // Camera pitch and roll extracted directly from basis
    const pitch = Math.asin(clamp(camBasis.forward.y, -0.99, 0.99));
    const roll = Math.atan2(-camBasis.right.y, camBasis.up.y);
    const horizonOffset = Math.tan(pitch) * focal;
    const diag = Math.hypot(w, h) * 1.4;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-roll);
    ctx.translate(0, horizonOffset);

    // Stratospheric sky gradient above horizon
    const skyGrad = ctx.createLinearGradient(0, -diag, 0, 0);
    skyGrad.addColorStop(0, '#040c1f');
    skyGrad.addColorStop(0.45, '#0b2550');
    skyGrad.addColorStop(0.8, '#16538e');
    skyGrad.addColorStop(0.95, '#3889be');
    skyGrad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-diag, -diag, diag * 2, diag + 2);

    // Deep atmospheric blueprint ground below horizon
    const gndGrad = ctx.createLinearGradient(0, 0, 0, diag);
    gndGrad.addColorStop(0, '#134268');
    gndGrad.addColorStop(0.18, '#0b2644');
    gndGrad.addColorStop(0.6, '#07172d');
    gndGrad.addColorStop(1, '#040d1b');
    ctx.fillStyle = gndGrad;
    ctx.fillRect(-diag, 0, diag * 2, diag);

    // Luminous atmospheric horizon haze band
    const hazeGrad = ctx.createLinearGradient(0, -48, 0, 48);
    hazeGrad.addColorStop(0, 'rgba(125, 211, 252, 0)');
    hazeGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.36)');
    hazeGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(-diag, -48, diag * 2, 96);

    ctx.restore();

    // Sun disc + subtle lens halo
    const sunWorld = add3(camPos, scale3(SUN_DIR, 12000));
    const sunP = projectPoint3D(sunWorld, camPos, camBasis, w, h, fov, 10);
    if (sunP.visible) {
      ctx.save();
      const sg = ctx.createRadialGradient(sunP.x, sunP.y, 4, sunP.x, sunP.y, 130);
      sg.addColorStop(0, 'rgba(255, 253, 240, 0.95)');
      sg.addColorStop(0.18, 'rgba(254, 240, 138, 0.52)');
      sg.addColorStop(0.55, 'rgba(56, 189, 248, 0.14)');
      sg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunP.x, sunP.y, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderTerrainAndRunway(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camPos: Vec3,
    camBasis: Basis3D,
    fov: number
  ): void {
    const gridStep = 320;
    const gridExtent = 14; // 14 * 320m = ~4.5 km visible blueprint grid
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
        ctx.strokeStyle = isMajor ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.12)';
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
        ctx.strokeStyle = isMajorZ ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.12)';
        ctx.lineWidth = isMajorZ ? 1.25 : 0.85;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    // Illuminated Airbase Runway Strip at origin (x: -55..+55, z: -200..+1800)
    const drawGroundQuad = (pts: Vec3[], fill: string, stroke?: string) => {
      const camPts = pts.map((pt) => worldToCamera(pt, camPos, camBasis));
      if (camPts.some((cp) => cp.z < 18)) return;
      const scr = camPts.map((cp) => projectCameraPoint(cp, w, h, fov));
      ctx.beginPath();
      scr.forEach((s, idx) => (idx === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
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
      'rgba(15, 23, 42, 0.86)',
      'rgba(125, 211, 252, 0.55)'
    );

    // Runway centerline dashes & approach lights
    for (let z = -100; z < 1700; z += 140) {
      const a = worldToCamera(vec3(0, 3, z), camPos, camBasis);
      const b = worldToCamera(vec3(0, 3, z + 75), camPos, camBasis);
      const cl = clipSegmentToNearPlane(a, b, 15);
      if (cl) {
        const p1 = projectCameraPoint(cl[0], w, h, fov);
        const p2 = projectCameraPoint(cl[1], w, h, fov);
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    // Faceted 3D origami mountain ridges (depth sorted back-to-front)
    const sortedMtns = this.mountains
      .map((m) => ({ m, depth: worldToCamera(vec3(m.x, m.height * 0.4, m.z), camPos, camBasis).z }))
      .filter((item) => item.depth > 60 && item.depth < 7200)
      .sort((a, b) => b.depth - a.depth);

    for (const { m } of sortedMtns) {
      const peak = vec3(m.x, m.height, m.z);
      const b0 = vec3(m.x - m.radius, 0, m.z - m.radius * 0.6);
      const b1 = vec3(m.x + m.radius * 0.85, 0, m.z - m.radius * 0.75);
      const b2 = vec3(m.x + m.radius * 0.7, 0, m.z + m.radius * 0.9);
      const b3 = vec3(m.x - m.radius * 0.8, 0, m.z + m.radius * 0.75);

      const faces: Array<[Vec3, Vec3, Vec3, string]> = [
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
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderOrigamiClouds3D(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camPos: Vec3,
    camBasis: Basis3D,
    fov: number
  ): void {
    const visibleClouds = this.clouds
      .map((c) => ({ c, cam: worldToCamera(c.pos, camPos, camBasis) }))
      .filter((item) => item.cam.z > 80 && item.cam.z < 5500)
      .sort((a, b) => b.cam.z - a.cam.z);

    ctx.save();
    for (const { c, cam } of visibleClouds) {
      const p = projectCameraPoint(cam, w, h, fov);
      const r = c.scale * p.scale;
      if (r < 6 || p.x < -r * 2.5 || p.x > w + r * 2.5 || p.y < -r * 2 || p.y > h + r * 2) continue;

      const fade = clamp(1 - cam.z / 5500, 0.12, 0.85) * clamp((cam.z - 80) / 220, 0, 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = fade * 0.72;

      // Crisp 3D faceted origami cumulus geometry (3 interlocking lit/shaded polygons)
      ctx.beginPath();
      ctx.moveTo(-r * 1.45, r * 0.2);
      ctx.lineTo(-r * 0.55, -r * 0.65);
      ctx.lineTo(r * 0.15, -r * 0.2);
      ctx.lineTo(-r * 0.45, r * 0.35);
      ctx.closePath();
      ctx.fillStyle = '#f0f9ff';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.65);
      ctx.lineTo(r * 0.55, -r * 0.78);
      ctx.lineTo(r * 0.9, -r * 0.05);
      ctx.lineTo(r * 0.15, -r * 0.2);
      ctx.closePath();
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.78);
      ctx.lineTo(r * 1.5, r * 0.16);
      ctx.lineTo(r * 0.9, -r * 0.05);
      ctx.closePath();
      ctx.fillStyle = '#bae6fd';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-r * 1.45, r * 0.2);
      ctx.lineTo(-r * 0.45, r * 0.35);
      ctx.lineTo(r * 0.9, -r * 0.05);
      ctx.lineTo(r * 1.5, r * 0.16);
      ctx.lineTo(r * 0.78, r * 0.5);
      ctx.lineTo(-r * 0.88, r * 0.48);
      ctx.closePath();
      ctx.fillStyle = '#7dd3fc';
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  private renderPolyline3D(
    ctx: CanvasRenderingContext2D,
    points: Vec3[],
    camPos: Vec3,
    camBasis: Basis3D,
    w: number,
    h: number,
    fov: number,
    color: string,
    maxLineWidth: number
  ): void {
    if (points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 1; i < points.length; i++) {
      const ca = worldToCamera(points[i - 1]!, camPos, camBasis);
      const cb = worldToCamera(points[i]!, camPos, camBasis);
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

  private renderWorldEntities3D(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camPos: Vec3,
    camBasis: Basis3D,
    fov: number
  ): void {
    // Sort enemies back-to-front by camera depth
    const sortedEnemies = this.enemies
      .map((e) => ({ e, depth: worldToCamera(e.pos, camPos, camBasis).z }))
      .sort((a, b) => b.depth - a.depth);

    for (const { e } of sortedEnemies) {
      this.renderPolyline3D(ctx, e.trail, camPos, camBasis, w, h, fov, 'rgba(226, 232, 240, 0.34)', 1.8);
      const eBasis = computeBasisFromEuler(e.yaw, e.pitch, e.roll);
      renderPaperPlane3D(ctx, e.blueprint, e.pos, eBasis, camPos, camBasis, w, h, {
        scale: e.scale,
        wepActive: e.kind === 'ace-boss' || e.kind === 'interceptor',
        throttle: 0.85,
        showFoldLines: this.showFoldLines,
        hitFlash: e.hitFlash,
        time: this.elapsed,
        fovRad: fov
      });
    }

    // 3D Cannon Tracers & Flak
    ctx.save();
    ctx.lineCap = 'round';
    for (const pr of this.projectiles) {
      const ca = worldToCamera(pr.prevPos, camPos, camBasis);
      const cb = worldToCamera(pr.pos, camPos, camBasis);
      const cl = clipSegmentToNearPlane(ca, cb, 2);
      if (!cl) continue;
      const pa = projectCameraPoint(cl[0], w, h, fov);
      const pb = projectCameraPoint(cl[1], w, h, fov);
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = clamp(pr.radius * pb.scale * 0.45, 1.5, 5);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();

    // Optic Laser Beams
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4 * alpha;
      ctx.stroke();
      ctx.restore();
    }

    // Realistic 3D Modeled Air-to-Air Missiles (AIM-9X, AIM-120C, AIM-7M) with cruciform fins, rocket flame & smoke trail
    for (const m of this.activeMissiles) {
      renderRealMissile3D(ctx, m, camPos, camBasis, w, h, fov);
    }

    // Silver Radar Chaff Dipole Sparkles
    for (const c of this.chaffClouds) {
      const proj = projectPoint3D(c.pos, camPos, camBasis, w, h, fov, 2);
      if (!proj.visible) continue;
      const r = clamp(8 * proj.scale, 2.5, 9) * (0.4 + 0.6 * c.rcsStrength);
      ctx.save();
      ctx.globalAlpha = c.rcsStrength * 0.85;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(proj.x - r, proj.y - r * 0.4);
      ctx.lineTo(proj.x + r, proj.y + r * 0.4);
      ctx.moveTo(proj.x - r * 0.5, proj.y + r * 0.7);
      ctx.lineTo(proj.x + r * 0.5, proj.y - r * 0.7);
      ctx.stroke();
      ctx.restore();
    }

    // Bright Golden Countermeasure Flares!
    for (const f of this.flareDecoys) {
      const proj = projectPoint3D(f.pos, camPos, camBasis, w, h, fov, 2);
      if (!proj.visible) continue;
      const r = clamp(12 * proj.scale, 4, 16) * (0.5 + 0.5 * f.heatSignature);
      ctx.save();
      const grad = ctx.createRadialGradient(proj.x, proj.y, 1, proj.x, proj.y, r * 2.4);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#fef08a');
      grad.addColorStop(0.7, 'rgba(251, 146, 60, 0.65)');
      grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3D Explosions, Smoke & Origami Confetti Scraps
    for (const pt of this.particles) {
      const proj = projectPoint3D(pt.pos, camPos, camBasis, w, h, fov, 2);
      if (!proj.visible) continue;
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      const r = clamp(pt.size * proj.scale, 1.5, 22);
      ctx.save();
      ctx.globalAlpha = pt.kind === 'smoke' ? alpha * 0.45 : alpha;
      ctx.fillStyle = pt.color;
      if (pt.kind === 'confetti') {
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

  private renderTacticalHud(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camPos: Vec3,
    camBasis: Basis3D,
    fov: number
  ): void {
    const planeBasis = computeBasisFromEuler(this.aircraft.yaw, this.aircraft.pitch, this.aircraft.roll);

    // Project Boresight & Flight Path Vector onto screen
    const boreWorld = add3(this.aircraft.pos, scale3(planeBasis.forward, 2500));
    const boreP = projectPoint3D(boreWorld, camPos, camBasis, w, h, fov, 2);
    const boresightScreen = boreP.visible ? { x: boreP.x, y: boreP.y } : { x: w * 0.5, y: h * 0.5 };

    const velDir = normalize3(this.aircraft.vel);
    const fpvWorld = add3(this.aircraft.pos, scale3(velDir, 2500));
    const fpvP = projectPoint3D(fpvWorld, camPos, camBasis, w, h, fov, 2);

    // Radar contacts for PPI scope
    const radarContacts: RadarContact[] = this.enemies.map((e) =>
      computeRadarContact(this.aircraft.pos, this.aircraft.yaw, e.id, e.pos, this.flightConfig.radarRangeM)
    );

    // Choose primary target (locked IR target, or closest forward bogie) for Gun Lead-Indicator Pip
    let primaryTargetId: number | null = this.seekerTargetId;
    if (primaryTargetId === null && this.enemies.length > 0) {
      let bestScore = Infinity;
      for (const e of this.enemies) {
        if (e.kind === 'target-drone' && this.enemies.length > 1) continue;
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

    // Build target HUD brackets + Gun Lead-Indicator Pip
    const targets: HudTargetScreenInfo[] = this.enemies.map((e) => {
      const proj = projectPoint3D(e.pos, camPos, camBasis, w, h, fov, 4);
      const camPt = worldToCamera(e.pos, camPos, camBasis);
      const offscreenAngle = Math.atan2(-camPt.y, camPt.x);
      const rangeM = dist3(this.aircraft.pos, e.pos);
      const isLocked = e.id === this.seekerTargetId && this.seekerState === 'locked';
      const isPrimary = e.id === primaryTargetId;

      let leadScreenX: number | undefined;
      let leadScreenY: number | undefined;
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

    // Incoming enemy missiles for HUD warning diamonds & PPI scope
    const incomingMissiles: HudIncomingMissileInfo[] = this.activeMissiles
      .filter((m) => !m.fromPlayer && !m.spoofedTarget)
      .map((m) => {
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

    const lockedEnemy =
      this.seekerTargetId !== null ? this.enemies.find((e) => e.id === this.seekerTargetId) ?? null : null;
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
      lockedTargetId: this.seekerState === 'locked' ? this.seekerTargetId : null,
      radarContacts,
      targets,
      incomingMissiles,
      fpvScreen: { x: fpvP.x, y: fpvP.y, visible: fpvP.visible },
      boresightScreen,
      callout: this.callout,
      fovRad: fov
    });
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'ace-boss') ?? null;
    const hostileCount = this.enemies.filter((e) => e.kind !== 'target-drone').length;
    const bannerAlpha =
      this.waveBannerTimer > 2.0
        ? (2.6 - this.waveBannerTimer) / 0.6
        : this.waveBannerTimer < 0.6
        ? this.waveBannerTimer / 0.6
        : 1;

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
}
