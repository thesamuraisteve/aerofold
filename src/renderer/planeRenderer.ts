import { PAPER_STOCKS } from '../catalog.js';
import type { PlaneBlueprint } from '../types.js';

export interface RenderPlaneOptions {
  scale?: number;
  bank?: number; // -1..1 (negative = left bank, positive = right bank)
  boosting?: boolean;
  boostIntensity?: number; // 0..1
  showFoldLines?: boolean;
  showShadow?: boolean;
  hitFlash?: number; // 0..1
  isPreview?: boolean;
  time?: number;
  barrelRollProgress?: number; // 0..1
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 6 ? clean : 'ffffff', 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function shadeHex(hex: string, delta: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `rgb(${clamp(r + delta)}, ${clamp(g + delta)}, ${clamp(b + delta)})`;
}

interface WingGeometryPoints {
  // Coordinates in nose-pointing-right (+X) plane space, normalized around length ~64 (-30..+34)
  noseX: number;
  leftWing: Array<[number, number]>;
  rightWing: Array<[number, number]>;
  innerLeft: Array<[number, number]>;
  innerRight: Array<[number, number]>;
  wingMountY: number;
  wingMountX: number;
}

function getWingPoints(bp: PlaneBlueprint): WingGeometryPoints {
  const noseX = bp.nose === 'needle-supersonic' ? 37 : bp.nose === 'reinforced-bumper' ? 29 : 33;

  switch (bp.wing) {
    case 'swept-delta':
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

    case 'forward-raptor':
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

    case 'stealth-diamond':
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

    case 'wide-glider':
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

    case 'tomcat-sweep':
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

    case 'classic-dart':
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

function tracePoly(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, yScaleLeft: number, yScaleRight: number): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const sy = y < 0 ? y * yScaleLeft : y * yScaleRight;
    if (i === 0) ctx.moveTo(x, sy);
    else ctx.lineTo(x, sy);
  });
  ctx.closePath();
}

function drawPaperStockOverlay(
  ctx: CanvasRenderingContext2D,
  bp: PlaneBlueprint,
  pts: Array<[number, number]>,
  yScaleL: number,
  yScaleR: number
): void {
  const stock = PAPER_STOCKS[bp.paperStock];
  if (!stock || stock.pattern === 'matte') return;

  ctx.save();
  tracePoly(ctx, pts, yScaleL, yScaleR);
  ctx.clip();

  if (stock.pattern === 'notebook') {
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.24)';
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
    // Red notebook margin line
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-34, -14 * yScaleL);
    ctx.lineTo(38, -14 * yScaleL);
    ctx.stroke();
  } else if (stock.pattern === 'blueprint') {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.26)';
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
  } else if (stock.pattern === 'carbon') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.2;
    for (let i = -50; i <= 60; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, -40);
      ctx.lineTo(i + 24, 40);
      ctx.stroke();
    }
  } else if (stock.pattern === 'gold') {
    const grad = ctx.createLinearGradient(-28, -28, 34, 28);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
    grad.addColorStop(0.5, 'rgba(254, 240, 138, 0.08)');
    grad.addColorStop(1, 'rgba(146, 64, 14, 0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(-38, -40, 80, 80);
  } else if (stock.pattern === 'holo') {
    const grad = ctx.createLinearGradient(-30, -32, 34, 32);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
    grad.addColorStop(0.35, 'rgba(232, 121, 249, 0.26)');
    grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.24)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(-38, -40, 80, 80);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.16)';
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

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number): void {
  let rot = (Math.PI / 2) * 3;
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

export function renderPaperPlane(
  ctx: CanvasRenderingContext2D,
  bp: PlaneBlueprint,
  options: RenderPlaneOptions = {}
): void {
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

  // Calculate foreshortening from banking & optional barrel roll
  const rollSpin = barrelRollProgress > 0 ? Math.cos(barrelRollProgress * Math.PI * 2) : 1;
  const clampedBank = Math.max(-1, Math.min(1, bank));
  const yScaleLeft = Math.max(0.32, (1 - clampedBank * 0.34) * Math.abs(rollSpin));
  const yScaleRight = Math.max(0.32, (1 + clampedBank * 0.34) * Math.abs(rollSpin));

  // Dynamic light shading across left/right wing panels based on bank angle
  const leftLight = Math.round(18 - clampedBank * 34);
  const rightLight = Math.round(-16 - clampedBank * 34);
  const leftColor = hitFlash > 0.2 ? '#ffffff' : shadeHex(bp.primaryColor, leftLight);
  const rightColor = hitFlash > 0.2 ? '#ffffff' : shadeHex(bp.primaryColor, rightLight);
  const keelLeftColor = hitFlash > 0.2 ? '#ffffff' : shadeHex(bp.primaryColor, leftLight - 24);
  const keelRightColor = hitFlash > 0.2 ? '#ffffff' : shadeHex(bp.primaryColor, rightLight - 28);

  ctx.save();
  ctx.scale(scale, scale);

  // Drop shadow for 2.5D altitude feel
  if (showShadow) {
    ctx.save();
    ctx.translate(isPreview ? 8 : 10, isPreview ? 14 : 14);
    ctx.fillStyle = isPreview ? 'rgba(2, 6, 23, 0.34)' : 'rgba(15, 23, 42, 0.24)';
    tracePoly(ctx, geom.leftWing, yScaleLeft, yScaleRight);
    ctx.fill();
    tracePoly(ctx, geom.rightWing, yScaleLeft, yScaleRight);
    ctx.fill();
    ctx.restore();
  }

  // Propulsion / Booster flames behind the tail
  if (boosting || boostIntensity > 0.08 || isPreview) {
    const flamePower = isPreview ? 0.55 + Math.sin(time * 9) * 0.14 : Math.max(0.25, boostIntensity);
    const flicker = 1 + Math.sin(time * 42) * 0.18;
    const drawNozzleFlame = (x: number, y: number, len: number, width: number, outer: string, core: string) => {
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

    if (bp.propulsion === 'dual-pulse') {
      drawNozzleFlame(-24, -7 * yScaleLeft, 24 * flamePower, 3.6, 'rgba(56, 189, 248, 0.85)', '#e0f2fe');
      drawNozzleFlame(-24, 7 * yScaleRight, 24 * flamePower, 3.6, 'rgba(56, 189, 248, 0.85)', '#e0f2fe');
    } else if (bp.propulsion === 'micro-jet') {
      drawNozzleFlame(-25, 0, 34 * flamePower, 5.4, 'rgba(249, 115, 22, 0.9)', '#fef08a');
      drawNozzleFlame(-25, 0, 22 * flamePower, 3.2, 'rgba(56, 189, 248, 0.95)', '#ffffff');
    } else if (bp.propulsion === 'glide-capacitor') {
      drawNozzleFlame(-24, 0, 22 * flamePower, 4.4, 'rgba(52, 211, 153, 0.8)', '#ecfdf5');
    } else {
      // rubber-slingshot
      drawNozzleFlame(-24, 0, 20 * flamePower, 4.2, 'rgba(251, 191, 36, 0.85)', '#fef9c3');
    }
  }

  // Canard foreplanes (drawn before main wings if tail is canard-delta)
  if (bp.tail === 'canard-delta') {
    const drawCanard = (side: -1 | 1) => {
      const ys = side < 0 ? yScaleLeft : yScaleRight;
      ctx.beginPath();
      ctx.moveTo(22, side * 3 * ys);
      ctx.lineTo(13, side * 14 * ys);
      ctx.lineTo(7, side * 11 * ys);
      ctx.lineTo(12, side * 3 * ys);
      ctx.closePath();
      ctx.fillStyle = bp.accentColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    drawCanard(-1);
    drawCanard(1);
  }

  // Main left & right wing panels
  tracePoly(ctx, geom.leftWing, yScaleLeft, yScaleRight);
  ctx.fillStyle = leftColor;
  ctx.fill();
  drawPaperStockOverlay(ctx, bp, geom.leftWing, yScaleLeft, yScaleRight);

  tracePoly(ctx, geom.rightWing, yScaleLeft, yScaleRight);
  ctx.fillStyle = rightColor;
  ctx.fill();
  drawPaperStockOverlay(ctx, bp, geom.rightWing, yScaleLeft, yScaleRight);

  // Decals clipped onto wings
  if (bp.decal !== 'none' && hitFlash < 0.3) {
    ctx.save();
    if (bp.decal === 'wing-stripes') {
      const drawStripe = (poly: Array<[number, number]>, side: -1 | 1) => {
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
    } else if (bp.decal === 'ace-star') {
      ctx.fillStyle = bp.accentColor;
      drawStar(ctx, -10, -14 * yScaleLeft, 5, 5.2, 2.3);
      ctx.fill();
      drawStar(ctx, -10, 14 * yScaleRight, 5, 5.2, 2.3);
      ctx.fill();
    } else if (bp.decal === 'chevron-bolt') {
      ctx.strokeStyle = bp.accentColor;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'miter';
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
    } else if (bp.decal === 'shark-mouth') {
      // Fierce painted nose-art teeth along forward edges
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.8;
      for (const side of [-1, 1] as const) {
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

        // Angry eye dot
        ctx.fillStyle = bp.accentColor;
        ctx.beginPath();
        ctx.arc(geom.noseX - 12, side * 7.5 * ys, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
      }
    } else if (bp.decal === 'roundel-emblem') {
      for (const side of [-1, 1] as const) {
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

        ctx.fillStyle = '#f8fafc';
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

  // Wing outer edges
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.52)';
  ctx.lineWidth = isPreview ? 1.3 : 1.15;
  tracePoly(ctx, geom.leftWing, yScaleLeft, yScaleRight);
  ctx.stroke();
  tracePoly(ctx, geom.rightWing, yScaleLeft, yScaleRight);
  ctx.stroke();

  // Central folded fuselage spine (2.5D crease keel) with realistic valley shading
  tracePoly(ctx, geom.innerLeft, yScaleLeft, yScaleRight);
  ctx.fillStyle = keelLeftColor;
  ctx.fill();

  tracePoly(ctx, geom.innerRight, yScaleLeft, yScaleRight);
  ctx.fillStyle = keelRightColor;
  ctx.fill();

  // Crisp specular ridge highlight along central spine for 2.5D origami depth
  ctx.save();
  ctx.strokeStyle = hitFlash > 0.2 ? '#ffffff' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = isPreview ? 1.5 : 1.1;
  ctx.beginPath();
  ctx.moveTo(geom.noseX - 1, 0);
  ctx.lineTo(-25, 0);
  ctx.stroke();

  // Subtle valley crease shadow beside spine
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = isPreview ? 1.2 : 0.9;
  ctx.beginPath();
  ctx.moveTo(geom.noseX - 2, 0);
  ctx.lineTo(-22, -6 * yScaleLeft);
  ctx.moveTo(geom.noseX - 2, 0);
  ctx.lineTo(-22, 6 * yScaleRight);
  ctx.stroke();
  ctx.restore();

  // Fold crease lines (blueprint dotted/crisp creases + wing dihedral folds)
  if (showFoldLines) {
    ctx.save();
    ctx.strokeStyle = stock?.creaseColor ?? 'rgba(255,255,255,0.45)';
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

  // Wingtip slipstream ribbons during afterburner boost
  if (boosting && !isPreview) {
    const tipLeft = geom.leftWing[2] ?? geom.leftWing[1];
    const tipRight = geom.rightWing[2] ?? geom.rightWing[1];
    if (tipLeft && tipRight) {
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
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

  // Tail & Stabilizer geometry
  if (bp.tail === 'twin-vtail') {
    for (const side of [-1, 1] as const) {
      const ys = side < 0 ? yScaleLeft : yScaleRight;
      ctx.beginPath();
      ctx.moveTo(-16, side * 4 * ys);
      ctx.lineTo(-28, side * 12 * ys);
      ctx.lineTo(-31, side * 8 * ys);
      ctx.lineTo(-23, side * 2 * ys);
      ctx.closePath();
      ctx.fillStyle = bp.accentColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  } else if (bp.tail === 'high-t') {
    ctx.beginPath();
    ctx.moveTo(-22, -13 * yScaleLeft);
    ctx.lineTo(-29, -12 * yScaleLeft);
    ctx.lineTo(-29, 12 * yScaleRight);
    ctx.lineTo(-22, 13 * yScaleRight);
    ctx.closePath();
    ctx.fillStyle = bp.accentColor;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (bp.tail === 'clip-agile') {
    // Wingtip trim tabs
    ctx.fillStyle = bp.accentColor;
    ctx.fillRect(-25, -20 * yScaleLeft, 4, 5 * yScaleLeft);
    ctx.fillRect(-25, 15 * yScaleRight, 4, 5 * yScaleRight);
  }

  // Nose attachments (Paperclip, Bumper, Twin-Intake, Needle)
  if (bp.nose === 'paperclip-heavy') {
    ctx.save();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(geom.noseX - 2, -2.2);
    ctx.lineTo(geom.noseX - 16, -2.2);
    ctx.arc(geom.noseX - 16, 0, 2.2, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(geom.noseX - 5, 2.2);
    ctx.stroke();
    ctx.restore();
  } else if (bp.nose === 'reinforced-bumper') {
    ctx.beginPath();
    ctx.moveTo(geom.noseX + 2, -4);
    ctx.lineTo(geom.noseX + 4, 0);
    ctx.lineTo(geom.noseX + 2, 4);
    ctx.lineTo(geom.noseX - 6, 5.5);
    ctx.lineTo(geom.noseX - 6, -5.5);
    ctx.closePath();
    ctx.fillStyle = bp.accentColor;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (bp.nose === 'twin-intake') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(8, -7.5 * yScaleLeft, 8, 2.6);
    ctx.fillRect(8, 4.9 * yScaleRight, 8, 2.6);
    ctx.fillStyle = bp.accentColor;
    ctx.fillRect(6, -7.5 * yScaleLeft, 2.5, 2.6);
    ctx.fillRect(6, 4.9 * yScaleRight, 2.5, 2.6);
  } else if (bp.nose === 'needle-supersonic') {
    ctx.strokeStyle = bp.accentColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(geom.noseX, 0);
    ctx.lineTo(geom.noseX + 5.5, 0);
    ctx.stroke();
  }

  // Weapon pod visuals
  const wx = geom.wingMountX;
  const wyL = -geom.wingMountY * yScaleLeft;
  const wyR = geom.wingMountY * yScaleRight;
  if (bp.weapon === 'staple-twin') {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(wx - 4, wyL - 1.5, 11, 3);
    ctx.fillRect(wx - 4, wyR - 1.5, 11, 3);
  } else if (bp.weapon === 'rubber-homing') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(wx + 1, wyL, 6, 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(wx + 1, wyR, 6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (bp.weapon === 'confetti-flak') {
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(wx - 3, wyL - 2.4, 8, 4.8);
    ctx.fillRect(wx - 3, wyR - 2.4, 8, 4.8);
  } else if (bp.weapon === 'laser-beam') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(geom.noseX - 18, -1.6, 12, 3.2);
    ctx.fillStyle = '#fecaca';
    ctx.beginPath();
    ctx.arc(geom.noseX - 6, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Propulsion mechanical nozzle housing
  ctx.fillStyle = '#334155';
  if (bp.propulsion === 'dual-pulse') {
    ctx.fillRect(-26, -8.5 * yScaleLeft, 5, 3.4);
    ctx.fillRect(-26, 5.1 * yScaleRight, 5, 3.4);
  } else {
    ctx.fillRect(-27, -2.6, 5, 5.2);
  }

  ctx.restore();
}
