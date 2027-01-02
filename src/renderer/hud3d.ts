import { type ControlBindings, formatKeyCodeLabel } from '../controls.js';
import {
  type AircraftState3D,
  type Flight3DConfig,
  METERS_TO_FEET,
  MS_TO_KNOTS,
  type RadarContact,
  type SeekerLockState,
  clamp,
  speedOfSoundAtAltitude,
  yawToHeadingDeg
} from '../engine/flight3d.js';
import {
  MISSILE_ORDER,
  MISSILE_SPECS,
  type MissileArchetypeId,
  evaluateMissileDlz
} from '../engine/missiles.js';
import type { WeaponId } from '../types.js';

export type CameraMode = 'chase' | 'cockpit';

export interface HudTargetScreenInfo {
  id: number;
  name: string;
  kind: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  rangeM: number;
  hpRatio: number;
  isLocked: boolean;
  isPrimary: boolean;
  leadScreenX?: number;
  leadScreenY?: number;
  leadVisible?: boolean;
  offscreenAngle: number;
}

export interface HudIncomingMissileInfo {
  screenX: number;
  screenY: number;
  visible: boolean;
  rangeM: number;
  relRadarX: number;
  relRadarY: number;
}

export interface HudCallout {
  text: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface RenderHud3DParams {
  width: number;
  height: number;
  time: number;
  cameraMode: CameraMode;
  mouseAim: boolean;
  mouseX: number;
  mouseY: number;
  aircraft: AircraftState3D;
  config: Flight3DConfig;
  weaponType: WeaponId;
  hp: number;
  maxHp: number;
  missiles: number;
  maxMissiles: number;
  selectedMissile: MissileArchetypeId;
  missileLoadout: Record<MissileArchetypeId, number>;
  lockedTargetRangeM: number | null;
  flares: number;
  maxFlares: number;
  bindings: ControlBindings;
  seekerState: SeekerLockState;
  seekerLockProgress: number;
  lockedTargetId: number | null;
  radarContacts: RadarContact[];
  targets: HudTargetScreenInfo[];
  incomingMissiles: HudIncomingMissileInfo[];
  fpvScreen: { x: number; y: number; visible: boolean };
  boresightScreen: { x: number; y: number };
  callout: HudCallout | null;
  fovRad: number;
}

const HUD_GREEN = '#42ff87';
const HUD_GREEN_DIM = 'rgba(66, 255, 135, 0.45)';
const HUD_GREEN_FAINT = 'rgba(66, 255, 135, 0.2)';
const HUD_AMBER = '#fbbf24';
const HUD_RED = '#ff4d5e';
const HUD_SHADOW = 'rgba(2, 16, 12, 0.85)';

function weaponShortLabel(w: WeaponId): string {
  switch (w) {
    case 'staple-twin':
      return 'STAPLE 20MM';
    case 'rubber-homing':
      return 'HOMING DART';
    case 'confetti-flak':
      return 'FLAK POD';
    case 'laser-beam':
      return 'OPTIC LASER';
  }
}

function setHudStyle(ctx: CanvasRenderingContext2D, color = HUD_GREEN, lineWidth = 1.6): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.shadowColor = HUD_SHADOW;
  ctx.shadowBlur = 4;
}

function headingLabel(deg: number): string {
  const d = ((Math.round(deg) % 360) + 360) % 360;
  if (d === 0) return 'N';
  if (d === 90) return 'E';
  if (d === 180) return 'S';
  if (d === 270) return 'W';
  return String(d).padStart(3, '0');
}

export function renderHud3D(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
  const { width, height, aircraft, config, time } = p;
  const cx = width * 0.5;
  const cy = height * 0.5;

  // 1. Subtle High-G blackout tunnel vision vignette
  if (Math.abs(aircraft.gLoad) > 7.4) {
    const gRatio = clamp((Math.abs(aircraft.gLoad) - 7.4) / 3.4, 0, 0.72);
    const vig = ctx.createRadialGradient(cx, cy, height * 0.22, cx, cy, Math.max(width, height) * 0.65);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, aircraft.gLoad < 0 ? `rgba(140, 12, 24, ${gRatio * 0.75})` : `rgba(2, 6, 14, ${gRatio})`);
    ctx.save();
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 2. DCS First-Person Glass Cockpit Canopy Framing (when in cockpit view)
  if (p.cameraMode === 'cockpit') {
    drawCockpitCanopyFrame(ctx, width, height);
  }

  // 3. 3D Target Brackets, Lead-Target Pip & Offscreen Bandit Chevrons
  drawTargetSymbology(ctx, p);

  // 4. Central Mil-Spec Pitch Ladder, Horizon, Roll Arc & Flight Path Vector
  drawPitchLadderAndFpv(ctx, p);

  // 5. Top Heading Compass Tape (000 - 360)
  drawHeadingTape(ctx, p);

  // 6. Left Airspeed / Mach / Throttle / WEP / G / AoA Tape
  drawAirspeedTape(ctx, p);

  // 7. Right Altitude / VSI / RALT Tape
  drawAltitudeTape(ctx, p);

  // 8. IR Seeker Circle & War Thunder Mouse-Aim Virtual Instructor Reticle
  drawSeekerAndAimReticle(ctx, p);

  // 9. Bottom-Right Air-to-Air PPI Radar Scope
  drawPpiRadarScope(ctx, p);

  // 10. Bottom-Left Weapons, Missiles, Flares & Airframe Panel
  drawWeaponsStatusPanel(ctx, p);

  // 11. Tactical Alerts (STALL, PULL UP, OVER-G, MISSILE WARNING) & Callouts (FOX 2, SPLASH ONE)
  drawWarningsAndCallouts(ctx, p, time);
}

function drawCockpitCanopyFrame(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();

  // HUD Combiner Glass Frame (subtle green glass tint + side rails)
  const glassW = Math.min(430, w * 0.38);
  const glassH = Math.min(330, h * 0.46);
  const gx = (w - glassW) * 0.5;
  const gy = h * 0.13;

  const glassGrad = ctx.createLinearGradient(gx, gy, gx, gy + glassH);
  glassGrad.addColorStop(0, 'rgba(34, 211, 138, 0.09)');
  glassGrad.addColorStop(0.5, 'rgba(16, 185, 129, 0.03)');
  glassGrad.addColorStop(1, 'rgba(34, 211, 138, 0.07)');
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

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(66, 255, 135, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Canopy side bow struts
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(-10, h * 0.85);
  ctx.quadraticCurveTo(w * 0.06, h * 0.22, w * 0.2, -10);
  ctx.moveTo(w + 10, h * 0.85);
  ctx.quadraticCurveTo(w * 0.94, h * 0.22, w * 0.8, -10);
  ctx.stroke();

  // Inner metallic canopy highlight
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, h * 0.85);
  ctx.quadraticCurveTo(w * 0.068, h * 0.22, w * 0.208, -10);
  ctx.moveTo(w + 2, h * 0.85);
  ctx.quadraticCurveTo(w * 0.932, h * 0.22, w * 0.792, -10);
  ctx.stroke();

  // Bottom glare shield / cockpit dash cowling
  ctx.fillStyle = 'rgba(9, 15, 28, 0.9)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 22);
  ctx.quadraticCurveTo(w * 0.25, h - 52, w * 0.35, h - 48);
  ctx.lineTo(w * 0.65, h - 48);
  ctx.quadraticCurveTo(w * 0.75, h - 52, w, h - 22);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function drawPitchLadderAndFpv(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
  const { width, height, aircraft, fovRad } = p;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const pxPerRad = (height * 0.5) / Math.tan(fovRad * 0.5);
  const clipR = Math.min(width, height) * 0.31;

  ctx.save();
  // Clip pitch ladder to central HUD glass region so it never collides with speed/alt tapes
  ctx.beginPath();
  ctx.rect(cx - clipR * 1.05, cy - clipR * 0.95, clipR * 2.1, clipR * 1.85);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-aircraft.roll);

  setHudStyle(ctx, HUD_GREEN, 1.5);
  ctx.font = '700 11px ui-monospace, Consolas, monospace';
  ctx.textBaseline = 'middle';

  // Pitch rungs from -30° to +30° every 5° (labeled every 10°)
  for (let deg = -40; deg <= 40; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const dy = (aircraft.pitch - rad) * pxPerRad;
    if (Math.abs(dy) > clipR * 1.15) continue;

    if (deg === 0) {
      // Extended artificial horizon bar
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
    const tickDir = deg > 0 ? 7 : -7; // ticks point toward horizon

    ctx.save();
    ctx.lineWidth = isMajor ? 1.5 : 1.1;
    if (deg < 0) ctx.setLineDash([5, 4]);

    // Left rung
    ctx.beginPath();
    ctx.moveTo(-halfSpan, dy);
    ctx.lineTo(-innerGap, dy);
    ctx.lineTo(-innerGap, dy + tickDir);
    // Right rung
    ctx.moveTo(halfSpan, dy);
    ctx.lineTo(innerGap, dy);
    ctx.lineTo(innerGap, dy + tickDir);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isMajor) {
      const label = (deg > 0 ? '+' : '') + String(deg);
      ctx.textAlign = 'right';
      ctx.fillText(label, -halfSpan - 6, dy);
      ctx.textAlign = 'left';
      ctx.fillText(label, halfSpan + 6, dy);
    }
    ctx.restore();
  }

  ctx.restore();

  // Roll Bank Arc at bottom of pitch ladder
  ctx.save();
  const arcR = Math.min(width, height) * 0.27;
  const arcCy = cy + 8;
  setHudStyle(ctx, HUD_GREEN_DIM, 1.3);
  ctx.beginPath();
  ctx.arc(cx, arcCy, arcR, Math.PI * 0.24, Math.PI * 0.76);
  ctx.stroke();

  const bankMarks = [-60, -45, -30, -15, 0, 15, 30, 45, 60];
  for (const deg of bankMarks) {
    const a = Math.PI * 0.5 + (deg * Math.PI) / 180;
    const len = deg % 30 === 0 ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * arcR, arcCy + Math.sin(a) * arcR);
    ctx.lineTo(cx + Math.cos(a) * (arcR + len), arcCy + Math.sin(a) * (arcR + len));
    ctx.stroke();
  }

  // Sliding bank caret triangle
  const clampedRoll = clamp(aircraft.roll, -Math.PI / 2.4, Math.PI / 2.4);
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

  // Flight Path Vector (-o-)
  if (p.fpvScreen.visible) {
    const fx = clamp(p.fpvScreen.x, cx - clipR, cx + clipR);
    const fy = clamp(p.fpvScreen.y, cy - clipR, cy + clipR);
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

  // Boresight / Gun Cross Watermark (-v-)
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

function drawHeadingTape(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
  const { width, aircraft, radarContacts, lockedTargetId } = p;
  const cx = width * 0.5;
  const tapeW = Math.min(380, width * 0.36);
  const tapeY = 44;
  const pxPerDeg = tapeW / 70; // shows 70 degrees across tape
  const hdg = yawToHeadingDeg(aircraft.yaw);

  ctx.save();
  // Subtle backdrop strip for instant legibility
  ctx.fillStyle = 'rgba(4, 18, 16, 0.42)';
  ctx.fillRect(cx - tapeW * 0.5 - 6, tapeY - 26, tapeW + 12, 34);

  ctx.beginPath();
  ctx.rect(cx - tapeW * 0.5, tapeY - 26, tapeW, 34);
  ctx.clip();

  setHudStyle(ctx, HUD_GREEN, 1.4);
  ctx.font = '700 11px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  // Baseline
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

    if (d % 30 === 0 || (isMajor && d % 10 === 0 && tapeW >= 320)) {
      if (d % 10 === 0) {
        ctx.fillText(headingLabel(d), x, tapeY - 11);
      }
    }
  }

  // Target bearing bug on compass tape
  const lockedContact = radarContacts.find((c) => c.id === lockedTargetId) ?? radarContacts[0];
  if (lockedContact) {
    const relDeg = (lockedContact.relBearingRad * 180) / Math.PI;
    const bx = clamp(cx + relDeg * pxPerDeg, cx - tapeW * 0.48, cx + tapeW * 0.48);
    setHudStyle(ctx, lockedContact.id === lockedTargetId ? HUD_RED : HUD_AMBER, 1.5);
    ctx.beginPath();
    ctx.moveTo(bx, tapeY + 1);
    ctx.lineTo(bx - 5, tapeY + 8);
    ctx.lineTo(bx + 5, tapeY + 8);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Digital boxed Heading readout right beneath tape center
  ctx.save();
  setHudStyle(ctx, HUD_GREEN, 1.6);
  ctx.fillStyle = 'rgba(4, 20, 16, 0.78)';
  ctx.fillRect(cx - 26, tapeY + 5, 52, 20);
  ctx.strokeRect(cx - 26, tapeY + 5, 52, 20);

  // Center lubber caret
  ctx.fillStyle = HUD_GREEN;
  ctx.beginPath();
  ctx.moveTo(cx, tapeY);
  ctx.lineTo(cx - 4, tapeY + 5);
  ctx.lineTo(cx + 4, tapeY + 5);
  ctx.closePath();
  ctx.fill();

  ctx.font = '800 12px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(hdg) % 360).padStart(3, '0'), cx, tapeY + 15.5);
  ctx.restore();
}

function drawAirspeedTape(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
  const { width, height, aircraft, config } = p;
  const iasKt = aircraft.speed * MS_TO_KNOTS;
  const mach = aircraft.speed / speedOfSoundAtAltitude(aircraft.pos.y);

  const tapeX = Math.max(82, width * 0.14);
  const cy = height * 0.5;
  const tapeH = Math.min(270, height * 0.39);
  const topY = cy - tapeH * 0.5;
  const botY = cy + tapeH * 0.5;
  const pxPerKt = tapeH / 160; // shows 160 kt span

  ctx.save();
  // Tape vertical rail & backdrop
  ctx.fillStyle = 'rgba(4, 18, 16, 0.36)';
  ctx.fillRect(tapeX - 58, topY, 62, tapeH);

  ctx.beginPath();
  ctx.rect(tapeX - 58, topY, 62, tapeH);
  ctx.clip();

  setHudStyle(ctx, HUD_GREEN, 1.4);
  ctx.beginPath();
  ctx.moveTo(tapeX, topY);
  ctx.lineTo(tapeX, botY);
  ctx.stroke();

  ctx.font = '700 11px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  const startKt = Math.max(0, Math.floor(iasKt / 20) * 20 - 100);
  for (let kt = startKt; kt <= startKt + 220; kt += 10) {
    const y = cy - (kt - iasKt) * pxPerKt;
    if (y < topY - 12 || y > botY + 12) continue;
    const isMajor = kt % 20 === 0;
    const isStallZone = kt <= config.stallSpeedMs * MS_TO_KNOTS;
    setHudStyle(ctx, isStallZone ? HUD_RED : HUD_GREEN, isMajor ? 1.4 : 1.0);
    ctx.beginPath();
    ctx.moveTo(tapeX, y);
    ctx.lineTo(tapeX - (isMajor ? 10 : 6), y);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(String(kt), tapeX - 13, y);
    }
  }
  ctx.restore();

  // Digital boxed IAS readout
  ctx.save();
  const boxCol = aircraft.stalling ? HUD_RED : HUD_GREEN;
  setHudStyle(ctx, boxCol, 1.6);
  ctx.fillStyle = 'rgba(4, 20, 16, 0.85)';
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
  ctx.font = '800 13px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(iasKt)), tapeX - 10, cy + 0.5);

  // Header & Mach / Throttle / WEP / G-Force / AoA telemetry
  ctx.font = '700 10px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = HUD_GREEN_DIM;
  ctx.fillText('IAS KT', tapeX - 2, topY - 10);

  // Mach & Throttle below tape
  const infoY = botY + 18;
  setHudStyle(ctx, HUD_GREEN, 1.2);
  ctx.font = '700 12px ui-monospace, Consolas, monospace';
  ctx.fillText(`M ${mach.toFixed(2)}`, tapeX - 2, infoY);

  const thrColor = aircraft.wepActive ? '#fb923c' : HUD_GREEN;
  setHudStyle(ctx, thrColor, 1.2);
  const thrText = aircraft.wepActive ? 'WEP 110%' : `THR ${Math.round(aircraft.throttle * 100)}%`;
  ctx.fillText(thrText, tapeX - 2, infoY + 17);

  // Afterburner Fuel mini-bar
  const abW = 58;
  const abX = tapeX - abW - 2;
  const abY = infoY + 26;
  ctx.strokeStyle = HUD_GREEN_DIM;
  ctx.lineWidth = 1;
  ctx.strokeRect(abX, abY, abW, 6);
  ctx.fillStyle = aircraft.wepActive ? '#f97316' : '#38bdf8';
  ctx.fillRect(abX + 1, abY + 1, ((abW - 2) * clamp(aircraft.afterburnerFuel, 0, 100)) / 100, 4);

  // G-Force & AoA above tape
  const gColor = aircraft.overGWarning ? HUD_RED : Math.abs(aircraft.gLoad) > 5.5 ? HUD_AMBER : HUD_GREEN;
  setHudStyle(ctx, gColor, 1.2);
  ctx.font = '700 12px ui-monospace, Consolas, monospace';
  ctx.fillText(`${aircraft.gLoad.toFixed(1)} G`, tapeX - 2, topY - 40);

  setHudStyle(ctx, aircraft.stalling ? HUD_RED : HUD_GREEN, 1.2);
  ctx.fillText(`α ${aircraft.aoaDeg.toFixed(1)}°`, tapeX - 2, topY - 25);

  ctx.restore();
}

function drawAltitudeTape(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
  const { width, height, aircraft } = p;
  const altFt = aircraft.pos.y * METERS_TO_FEET;

  const tapeX = width - Math.max(82, width * 0.14);
  const cy = height * 0.5;
  const tapeH = Math.min(270, height * 0.39);
  const topY = cy - tapeH * 0.5;
  const botY = cy + tapeH * 0.5;
  const pxPerFt = tapeH / 1600; // shows 1600 ft span

  ctx.save();
  ctx.fillStyle = 'rgba(4, 18, 16, 0.36)';
  ctx.fillRect(tapeX - 4, topY, 68, tapeH);

  ctx.beginPath();
  ctx.rect(tapeX - 4, topY, 68, tapeH);
  ctx.clip();

  setHudStyle(ctx, HUD_GREEN, 1.4);
  ctx.beginPath();
  ctx.moveTo(tapeX, topY);
  ctx.lineTo(tapeX, botY);
  ctx.stroke();

  ctx.font = '700 11px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const startFt = Math.max(0, Math.floor(altFt / 200) * 200 - 1000);
  for (let ft = startFt; ft <= startFt + 2200; ft += 100) {
    const y = cy - (ft - altFt) * pxPerFt;
    if (y < topY - 12 || y > botY + 12) continue;
    const isMajor = ft % 200 === 0;
    setHudStyle(ctx, ft <= 500 ? HUD_AMBER : HUD_GREEN, isMajor ? 1.4 : 1.0);
    ctx.beginPath();
    ctx.moveTo(tapeX, y);
    ctx.lineTo(tapeX + (isMajor ? 10 : 6), y);
    ctx.stroke();
    if (isMajor) {
      ctx.fillText(String(ft), tapeX + 13, y);
    }
  }
  ctx.restore();

  // Digital boxed ALT readout
  ctx.save();
  const boxCol = aircraft.pullUpWarning ? HUD_RED : HUD_GREEN;
  setHudStyle(ctx, boxCol, 1.6);
  ctx.fillStyle = 'rgba(4, 20, 16, 0.85)';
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
  ctx.font = '800 13px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(altFt)).padStart(4, '0'), tapeX + 10, cy + 0.5);

  // Header & Vertical Speed Indicator (VSI) + Radar Altimeter
  ctx.font = '700 10px ui-monospace, Consolas, monospace';
  ctx.fillStyle = HUD_GREEN_DIM;
  ctx.fillText('ALT FT', tapeX + 2, topY - 10);

  const vsi = Math.round(aircraft.climbRateFpm / 10) * 10;
  const vsiSign = vsi >= 0 ? '+' : '';
  setHudStyle(ctx, vsi < -3500 && altFt < 1800 ? HUD_AMBER : HUD_GREEN, 1.2);
  ctx.font = '700 12px ui-monospace, Consolas, monospace';
  ctx.fillText(`VSI ${vsiSign}${vsi}`, tapeX + 2, botY + 18);

  if (altFt < 2000) {
    setHudStyle(ctx, altFt < 650 ? HUD_RED : HUD_AMBER, 1.2);
    ctx.fillText(`RALT ${Math.round(altFt)}`, tapeX + 2, botY + 35);
  }
  ctx.restore();
}

function drawTargetSymbology(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
  const { width, height, targets, incomingMissiles, time } = p;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const margin = 44;

  ctx.save();
  for (const t of targets) {
    const onScreen =
      t.visible && t.screenX > 16 && t.screenX < width - 16 && t.screenY > 16 && t.screenY < height - 16;

    if (onScreen) {
      const boxColor = t.isLocked ? HUD_RED : t.isPrimary ? HUD_AMBER : HUD_GREEN;
      const r = t.kind === 'ace-boss' ? 24 : t.isPrimary || t.isLocked ? 18 : 14;
      const corner = 6;
      setHudStyle(ctx, boxColor, t.isLocked ? 2.0 : 1.4);

      // Mil-spec corner brackets
      ctx.beginPath();
      // TL
      ctx.moveTo(t.screenX - r, t.screenY - r + corner);
      ctx.lineTo(t.screenX - r, t.screenY - r);
      ctx.lineTo(t.screenX - r + corner, t.screenY - r);
      // TR
      ctx.moveTo(t.screenX + r - corner, t.screenY - r);
      ctx.lineTo(t.screenX + r, t.screenY - r);
      ctx.lineTo(t.screenX + r, t.screenY - r + corner);
      // BR
      ctx.moveTo(t.screenX + r, t.screenY + r - corner);
      ctx.lineTo(t.screenX + r, t.screenY + r);
      ctx.lineTo(t.screenX + r - corner, t.screenY + r);
      // BL
      ctx.moveTo(t.screenX - r + corner, t.screenY + r);
      ctx.lineTo(t.screenX - r, t.screenY + r);
      ctx.lineTo(t.screenX - r, t.screenY + r - corner);
      ctx.stroke();

      // Locked target bright pulsing diamond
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

      // Target callsign + distance readout (War Thunder style)
      const kmStr = t.rangeM >= 1000 ? `${(t.rangeM / 1000).toFixed(1)} km` : `${Math.round(t.rangeM)} m`;
      ctx.font = '700 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(t.name.toUpperCase(), t.screenX, t.screenY - r - 6);
      ctx.textBaseline = 'top';
      ctx.fillText(kmStr, t.screenX, t.screenY + r + 5);

      // Micro HP bar if damaged or boss
      if (t.hpRatio < 0.99 || t.kind === 'ace-boss') {
        const bw = r * 2;
        const bx = t.screenX - r;
        const by = t.screenY - r - 4;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(bx, by, bw, 3);
        ctx.fillStyle = t.hpRatio > 0.4 ? HUD_AMBER : HUD_RED;
        ctx.fillRect(bx, by, bw * clamp(t.hpRatio, 0, 1), 3);
      }

      // Predicted Gun Lead-Indicator Pip (War Thunder Arcade/RB style!)
      if (
        (t.isPrimary || t.isLocked) &&
        t.leadVisible &&
        t.leadScreenX !== undefined &&
        t.leadScreenY !== undefined &&
        t.rangeM < 2600
      ) {
        const lx = t.leadScreenX;
        const ly = t.leadScreenY;
        ctx.save();
        setHudStyle(ctx, 'rgba(255, 255, 255, 0.85)', 1.25);
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(t.screenX, t.screenY);
        ctx.lineTo(lx, ly);
        ctx.stroke();
        ctx.setLineDash([]);

        // Lead pip ring + dot
        setHudStyle(ctx, t.isLocked ? '#fde047' : '#f8fafc', 1.7);
        ctx.beginPath();
        ctx.arc(lx, ly, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (t.isPrimary || t.isLocked || t.kind === 'ace-boss') {
      // Edge directional arrow toward off-screen bandit
      const ang = t.offscreenAngle;
      const edgeR = Math.min(cx, cy) - margin;
      const ex = clamp(cx + Math.cos(ang) * edgeR * 1.4, margin, width - margin);
      const ey = clamp(cy + Math.sin(ang) * edgeR, margin + 24, height - margin - 24);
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

  // Incoming enemy missiles warning diamonds
  for (const m of incomingMissiles) {
    if (!m.visible) continue;
    const flash = Math.sin(time * 24) > 0;
    setHudStyle(ctx, flash ? HUD_RED : '#ffffff', 1.9);
    ctx.beginPath();
    ctx.moveTo(m.screenX, m.screenY - 11);
    ctx.lineTo(m.screenX + 11, m.screenY);
    ctx.lineTo(m.screenX, m.screenY + 11);
    ctx.lineTo(m.screenX - 11, m.screenY);
    ctx.closePath();
    ctx.stroke();
    ctx.font = '800 10px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`MSL ${Math.round(m.rangeM)}M`, m.screenX, m.screenY - 15);
  }
  ctx.restore();
}

function drawSeekerAndAimReticle(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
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
  // Real-life Missile Seeker Ring (IR / Active Radar / Semi-Active Radar) centered on boresight
  if (selectedAmmo > 0) {
    const outerR = spec.guidance === 'ir' ? 68 : spec.guidance === 'arh' ? 58 : 52;
    const dlz = lockedTargetRangeM !== null ? evaluateMissileDlz(selectedMissile, lockedTargetRangeM) : null;

    if (seekerState === 'locked') {
      const pulse = 1 + Math.sin(time * 18) * 0.045;
      const lockCol = dlz && !dlz.inMaxRange ? HUD_AMBER : HUD_RED;
      setHudStyle(ctx, lockCol, 2.0);
      ctx.beginPath();
      ctx.arc(bx, by, outerR * 0.72 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Dynamic Launch Zone (DLZ) Range Bar on right side of seeker
      if (dlz && lockedTargetRangeM !== null) {
        const barX = bx + outerR * 0.92;
        const barH = 66;
        const barY = by - barH * 0.5;
        ctx.strokeStyle = HUD_GREEN_DIM;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(barX, barY, 7, barH);
        // No-escape zone shaded block
        const rneRatio = clamp(1 - spec.noEscapeRangeM / spec.maxRangeM, 0.2, 0.8);
        ctx.fillStyle = 'rgba(255, 77, 94, 0.35)';
        ctx.fillRect(barX + 1, barY + barH * rneRatio, 5, barH * (1 - rneRatio) - 1);
        // Target range caret
        const caretY = barY + barH * clamp(lockedTargetRangeM / spec.maxRangeM, 0, 1);
        ctx.fillStyle = dlz.inNoEscape ? HUD_RED : HUD_GREEN;
        ctx.fillRect(barX - 4, caretY - 2, 15, 4);
      }

      ctx.font = '800 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      const cue = dlz?.inNoEscape
        ? `SHOOT · ${spec.code} ${spec.foxCall} [${launchKey}]`
        : `${spec.guidance.toUpperCase()} LOCK · ${spec.code} [${launchKey}]`;
      ctx.fillText(cue, bx, by + outerR * 0.72 + 16);
    } else if (seekerState === 'locking') {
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
      ctx.font = '700 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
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

  // War Thunder Mouse-Aim Virtual Instructor White Circle + Nose Crosshair Tether
  if (mouseAim) {
    ctx.save();
    const dist = Math.hypot(mouseX - bx, mouseY - by);
    if (dist > 14) {
      setHudStyle(ctx, 'rgba(255, 255, 255, 0.42)', 1.15);
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(mouseX, mouseY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    setHudStyle(ctx, '#ffffff', 1.75);
    ctx.beginPath();
    ctx.arc(mouseX, mouseY, 19, 0, Math.PI * 2);
    ctx.stroke();
    // 4 War Thunder ticks around aiming ring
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

function drawPpiRadarScope(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
  const { width, height, time, config, radarContacts, lockedTargetId, incomingMissiles } = p;
  const r = Math.min(82, Math.max(62, Math.min(width, height) * 0.11));
  const rx = width - r - 24;
  const ry = height - r - 24;

  ctx.save();
  // Scope glass background
  const bg = ctx.createRadialGradient(rx, ry, 4, rx, ry, r);
  bg.addColorStop(0, 'rgba(6, 36, 26, 0.88)');
  bg.addColorStop(1, 'rgba(3, 18, 15, 0.92)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(rx, ry, r, 0, Math.PI * 2);
  ctx.fill();

  // Clip inside radar dish
  ctx.save();
  ctx.beginPath();
  ctx.arc(rx, ry, r - 1, 0, Math.PI * 2);
  ctx.clip();

  // Rotating phosphor sweep cone
  const sweepAngle = (time * 2.3) % (Math.PI * 2);
  for (let i = 0; i < 8; i++) {
    const a1 = sweepAngle - i * 0.08;
    const a2 = sweepAngle - (i + 1) * 0.08;
    ctx.fillStyle = `rgba(66, 255, 135, ${(0.18 * (8 - i)) / 8})`;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.arc(rx, ry, r, a2, a1);
    ctx.closePath();
    ctx.fill();
  }

  // Range rings (2km & outer radarRangeM)
  ctx.strokeStyle = HUD_GREEN_FAINT;
  ctx.lineWidth = 1;
  const innerRingRatio = clamp(2000 / config.radarRangeM, 0.3, 0.55);
  ctx.beginPath();
  ctx.arc(rx, ry, r * innerRingRatio, 0, Math.PI * 2);
  ctx.arc(rx, ry, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshairs & 60° forward scan cone
  ctx.beginPath();
  ctx.moveTo(rx - r, ry);
  ctx.lineTo(rx + r, ry);
  ctx.moveTo(rx, ry - r);
  ctx.lineTo(rx, ry + r);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(66, 255, 135, 0.25)';
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx - r * Math.sin(0.52), ry - r * Math.cos(0.52));
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx + r * Math.sin(0.52), ry - r * Math.cos(0.52));
  ctx.stroke();

  // Bright rotating sweep needle
  ctx.strokeStyle = HUD_GREEN;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx + Math.cos(sweepAngle) * r, ry + Math.sin(sweepAngle) * r);
  ctx.stroke();

  // Enemy bogie blips with altitude chevron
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

    // Altitude chevron next to blip (^ above, v below, = co-alt)
    ctx.font = '800 9px ui-monospace, Consolas, monospace';
    ctx.fillStyle = isLocked ? '#fecdd3' : HUD_GREEN;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const glyph = c.altRelation === 'high' ? '^' : c.altRelation === 'low' ? 'v' : '=';
    ctx.fillText(glyph, bx + 5, by);
  }

  // Incoming missiles flashing red triangles on PPI
  for (const m of incomingMissiles) {
    const mx = rx + clamp(m.relRadarX, -0.95, 0.95) * (r - 8);
    const my = ry + clamp(m.relRadarY, -0.95, 0.95) * (r - 8);
    ctx.fillStyle = Math.sin(time * 24) > 0 ? HUD_RED : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(mx, my - 4);
    ctx.lineTo(mx + 4, my + 4);
    ctx.lineTo(mx - 4, my + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Ownship center icon
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rx, ry - 5);
  ctx.lineTo(rx, ry + 5);
  ctx.moveTo(rx - 5, ry + 1);
  ctx.lineTo(rx + 5, ry + 1);
  ctx.stroke();

  ctx.restore();

  // Outer bezel + labels
  setHudStyle(ctx, HUD_GREEN_DIM, 2.0);
  ctx.beginPath();
  ctx.arc(rx, ry, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '700 10px ui-monospace, Consolas, monospace';
  ctx.fillStyle = HUD_GREEN;
  ctx.textAlign = 'center';
  ctx.fillText(`A/A RADAR · ${(config.radarRangeM / 1000).toFixed(1)} KM`, rx, ry - r - 8);
  ctx.fillStyle = HUD_GREEN_DIM;
  ctx.fillText('2KM', rx + 12, ry - r * innerRingRatio + 10);

  ctx.restore();
}

function drawWeaponsStatusPanel(ctx: CanvasRenderingContext2D, p: RenderHud3DParams): void {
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
  ctx.fillStyle = 'rgba(4, 18, 16, 0.76)';
  ctx.strokeStyle = HUD_GREEN_DIM;
  ctx.lineWidth = 1.3;
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeRect(x, y, panelW, panelH);

  ctx.font = '700 11px ui-monospace, Consolas, monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  // Hull Integrity bar
  const hpPct = clamp(hp / Math.max(1, maxHp), 0, 1);
  const hpCol = hpPct < 0.3 ? HUD_RED : hpPct < 0.6 ? HUD_AMBER : HUD_GREEN;
  setHudStyle(ctx, hpCol, 1);
  ctx.fillText(`AIRFRAME`, x + 10, y + 9);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(hp)}/${maxHp}`, x + panelW - 10, y + 9);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(x + 10, y + 25, panelW - 20, 7);
  ctx.fillStyle = hpCol;
  ctx.fillRect(x + 10, y + 25, (panelW - 20) * hpPct, 7);

  // Primary Cannon Pod
  ctx.textAlign = 'left';
  setHudStyle(ctx, HUD_GREEN, 1);
  ctx.fillText(`GUN: ${weaponShortLabel(weaponType)}`, x + 10, y + 40);
  ctx.textAlign = 'right';
  ctx.fillText(`[${fireKey}/LMB]`, x + panelW - 10, y + 40);

  // Selected Real-Life Missile Rack + Cycle Hint
  ctx.textAlign = 'left';
  const mCol = selAmmo > 0 ? HUD_AMBER : HUD_RED;
  setHudStyle(ctx, mCol, 1);
  ctx.fillText(`${spec.code} (${spec.foxCall}): ${selAmmo}`, x + 10, y + 59);
  ctx.textAlign = 'right';
  ctx.fillText(`[${mslKey}/RMB]`, x + panelW - 10, y + 59);

  // 3 Missile archetype pills (AIM-9X | AIM-120C | AIM-7M)
  ctx.font = '700 9.5px ui-monospace, Consolas, monospace';
  let pillX = x + 10;
  for (const id of MISSILE_ORDER) {
    const s = MISSILE_SPECS[id];
    const cnt = missileLoadout[id] ?? 0;
    const isSel = id === selectedMissile;
    const wPill = 76;
    ctx.fillStyle = isSel ? 'rgba(251, 191, 36, 0.22)' : 'rgba(15, 23, 42, 0.65)';
    ctx.strokeStyle = isSel ? HUD_AMBER : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = isSel ? 1.4 : 1;
    ctx.fillRect(pillX, y + 76, wPill, 18);
    ctx.strokeRect(pillX, y + 76, wPill, 18);
    ctx.fillStyle = cnt > 0 ? (isSel ? '#fde68a' : '#cbd5e1') : '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.code.replace('AIM-', '')} x${cnt}`, pillX + wPill * 0.5, y + 81);
    pillX += wPill + 7;
  }

  // Countermeasures (Flares + Chaff)
  ctx.font = '700 11px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'left';
  setHudStyle(ctx, flares > 0 ? '#fde047' : HUD_RED, 1);
  ctx.fillText(`FLARE+CHAFF: ${flares}/${maxFlares}`, x + 10, y + 102);
  ctx.textAlign = 'right';
  ctx.fillText(`[${cmKey}]`, x + panelW - 10, y + 102);

  // Mode hints
  ctx.textAlign = 'left';
  setHudStyle(ctx, HUD_GREEN_DIM, 1);
  ctx.font = '700 9.5px ui-monospace, Consolas, monospace';
  ctx.fillText(
    `CYCLE [${cycKey}] · CAM:${cameraMode === 'chase' ? 'CHASE' : 'COCKPIT'} [${camKey}] · ${mouseAim ? 'WT MOUSE' : 'STICK'} [${aimKey}]`,
    x + 10,
    y + 124
  );

  ctx.restore();
}

function drawWarningsAndCallouts(ctx: CanvasRenderingContext2D, p: RenderHud3DParams, time: number): void {
  const { width, height, aircraft, incomingMissiles, callout } = p;
  const cx = width * 0.5;
  const flash = Math.sin(time * 18) > -0.25;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let warnY = height * 0.22;
  const drawWarningBadge = (text: string, color: string) => {
    ctx.font = '900 14px ui-monospace, Consolas, monospace';
    const tw = ctx.measureText(text).width + 24;
    ctx.fillStyle = 'rgba(20, 4, 8, 0.82)';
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
    drawWarningBadge(`⚠ MISSILE WARNING — FLARE/CHAFF [${cmKey}] ⚠`, HUD_RED);
  }
  if (aircraft.pullUpWarning && flash) {
    drawWarningBadge('PULL UP · TERRAIN', HUD_RED);
  }
  if (aircraft.stalling && flash) {
    drawWarningBadge('STALL · NOSE DOWN / THROTTLE UP', HUD_AMBER);
  }
  if (aircraft.overGWarning && flash) {
    drawWarningBadge(`OVER-G · ${aircraft.gLoad.toFixed(1)}G`, HUD_AMBER);
  }

  // Tactical Combat Callout (FOX 2!, SPLASH ONE!, FLARE SPOOFED!, WAVE CLEAR!)
  if (callout && callout.timer > 0) {
    const alpha = clamp(callout.timer / Math.min(0.45, callout.maxTimer), 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = '900 17px ui-monospace, Consolas, monospace';
    setHudStyle(ctx, callout.color, 1.5);
    ctx.fillText(callout.text, cx, height * 0.74);
  }

  ctx.restore();
}
