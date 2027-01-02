export type WingId =
  | 'classic-dart'
  | 'swept-delta'
  | 'forward-raptor'
  | 'stealth-diamond'
  | 'wide-glider'
  | 'tomcat-sweep';

export type TailId =
  | 'twin-vtail'
  | 'canard-delta'
  | 'high-t'
  | 'clip-agile';

export type NoseId =
  | 'paperclip-heavy'
  | 'needle-supersonic'
  | 'reinforced-bumper'
  | 'twin-intake';

export type PropulsionId =
  | 'rubber-slingshot'
  | 'micro-jet'
  | 'dual-pulse'
  | 'glide-capacitor';

export type WeaponId =
  | 'staple-twin'
  | 'rubber-homing'
  | 'confetti-flak'
  | 'laser-beam';

export type PaperStockId =
  | 'notebook-grid'
  | 'blueprint-cyan'
  | 'origami-gold'
  | 'stealth-carbon'
  | 'crimson-ace'
  | 'holo-violet';

export type DecalId =
  | 'none'
  | 'wing-stripes'
  | 'ace-star'
  | 'shark-mouth'
  | 'chevron-bolt'
  | 'roundel-emblem';

export interface StatModifier {
  speed: number;
  agility: number;
  armor: number;
  firepower: number;
  boost: number;
}

export interface PartSpec<TId extends string> {
  id: TId;
  name: string;
  tagline: string;
  description: string;
  stats: StatModifier;
  // Specific physics tuning knobs
  physics: Record<string, number>;
}

export interface PaperStockSpec {
  id: PaperStockId;
  name: string;
  description: string;
  defaultPrimary: string;
  defaultAccent: string;
  creaseColor: string;
  pattern: 'notebook' | 'blueprint' | 'gold' | 'carbon' | 'matte' | 'holo';
}

export interface DecalSpec {
  id: DecalId;
  name: string;
  description: string;
}

export interface PlaneBlueprint {
  version: 1;
  id: string;
  name: string;
  wing: WingId;
  tail: TailId;
  nose: NoseId;
  propulsion: PropulsionId;
  weapon: WeaponId;
  paperStock: PaperStockId;
  decal: DecalId;
  primaryColor: string;
  accentColor: string;
}

export interface ComputedStats {
  // Normalized 0..100 ratings for UI bars & radar chart
  speed: number;
  agility: number;
  armor: number;
  firepower: number;
  boost: number;
  overall: number;
  grade: 'S' | 'A' | 'B' | 'C';
  flightProfile: string;

  // Derived real-time arena physics parameters
  maxSpeed: number;         // px/s
  cruiseSpeed: number;      // px/s
  minSpeed: number;         // px/s (stall floor)
  acceleration: number;     // px/s^2
  turnRate: number;         // rad/s
  stallResistance: number;  // 0.4..1.0 (drag/drift damping)
  maxHp: number;            // hit points
  hitboxRadius: number;     // px
  boostThrust: number;      // multiplier or extra px/s
  boostDrain: number;       // energy/s
  energyRegen: number;      // energy/s
  boostCooldown: number;    // seconds before regen resumes
  fireInterval: number;     // seconds between shots
  damage: number;           // damage per hit
  projectileSpeed: number;  // px/s
  weaponType: WeaponId;
}

export interface Vec2 {
  x: number;
  y: number;
}

export type EnemyKind = 'scout-dart' | 'interceptor' | 'paper-bomber' | 'ace-boss' | 'target-drone';

export type PickupKind = 'repair-tape' | 'overcharge-boost' | 'spread-shot';

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVelocity: number;
  bankAngle: number;        // -1..1 visual roll
  hp: number;
  maxHp: number;
  energy: number;           // 0..100
  maxEnergy: number;
  boostCooldownTimer: number;
  boosting: boolean;
  fireTimer: number;
  evadeTimer: number;       // barrel-roll active duration
  evadeCooldown: number;
  invulnTimer: number;
  spawnShieldTimer: number; // initial launch shield shimmer duration
  spreadShotTimer: number;
  overchargeTimer: number;
  laserActiveTimer: number;
  laserAngle: number;
  trail: Array<{ x: number; y: number; life: number; boosting: boolean }>;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  bankAngle: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  turnRate: number;
  fireTimer: number;
  aiPhaseTimer: number;
  telegraphTimer: number;
  telegraphType: 'none' | 'laser-sweep' | 'missile-salvo' | 'dash';
  telegraphAngle: number;
  scoreValue: number;
  blueprint: PlaneBlueprint;
  hitFlash: number;
  bossPhase: 1 | 2 | 3;
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  kind: 'staple' | 'homing' | 'flak' | 'enemy-dart' | 'boss-orb';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  homingTurnRate: number;
}

export interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  vAngle: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'confetti' | 'spark' | 'smoke' | 'ring' | 'scrap';
}

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  bobPhase: number;
}

export interface ThermalZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  strength: number;
  swirlDir: 1 | -1;
  phase: number;
}

export interface OrigamiCloudFacet {
  points: Array<[number, number]>;
  shade: 'light' | 'mid' | 'shadow';
}

export interface CloudLayer {
  x: number;
  y: number;
  radius: number;
  depth: number; // 0.15..0.55 parallax factor
  alpha: number;
  rotation: number;
  facets: OrigamiCloudFacet[];
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LeaderboardEntry {
  id: string;
  planeName: string;
  score: number;
  wave: number;
  kills: number;
  grade: ComputedStats['grade'];
  date: string;
}

import type { ControlBindings } from './controls.js';

export interface UserSettings {
  muted: boolean;
  mouseAim: boolean;
  showFoldLines: boolean;
  mouseSensitivity: number;
  invertMouseY: boolean;
  bindings: ControlBindings;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  score: number;
  wave: number;
  kills: number;
  combo: number;
  comboTimer: number;
  enemiesRemaining: number;
  evadeReadyRatio: number;
  spreadShotTimer: number;
  overchargeTimer: number;
  windAngle: number;
  windStrength: number;
  inThermal: boolean;
  boss: { name: string; hp: number; maxHp: number; phase: number } | null;
  waveBanner: string;
  waveBannerAlpha: number;
  paused: boolean;
  gameOver: boolean;
}
