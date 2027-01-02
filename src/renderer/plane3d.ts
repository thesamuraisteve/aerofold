import { PAPER_STOCKS } from '../catalog.js';
import {
  type Basis3D,
  type Vec3,
  cross3,
  dot3,
  normalize3,
  projectCameraPoint,
  sub3,
  worldToCamera
} from '../engine/flight3d.js';
import type { PlaneBlueprint } from '../types.js';

interface Tri3D {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  color: string;
  stroke?: string;
  emissive?: boolean;
  alpha?: number;
}

export interface RenderPlane3DOptions {
  scale?: number;
  wepActive?: boolean;
  throttle?: number;
  showFoldLines?: boolean;
  hitFlash?: number;
  time?: number;
  fovRad?: number;
}

export interface RenderedPlane3DResult {
  visible: boolean;
  screenX: number;
  screenY: number;
  depth: number;
  leftTipScreen?: { x: number; y: number };
  rightTipScreen?: { x: number; y: number };
}

const SUN_DIR = normalize3({ x: 0.45, y: 0.78, z: -0.42 });

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 6 ? clean : 'ffffff', 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function shadeColor(hex: string, factor: number): string {
  const { r, g, b } = hexToRgb(hex);
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n * factor)));
  return `rgb(${c(r)}, ${c(g)}, ${c(b)})`;
}

function localToWorld(local: Vec3, origin: Vec3, basis: Basis3D, scale: number): Vec3 {
  const lx = local.x * scale;
  const ly = local.y * scale;
  const lz = local.z * scale;
  return {
    x: origin.x + basis.right.x * lx + basis.up.x * ly + basis.forward.x * lz,
    y: origin.y + basis.right.y * lx + basis.up.y * ly + basis.forward.y * lz,
    z: origin.z + basis.right.z * lx + basis.up.z * ly + basis.forward.z * lz
  };
}

/**
 * Generates a faceted 3D origami paper jet mesh in local coordinates:
 * +X = right wing, +Y = up, +Z = nose forward.
 * Standard wingspan ~12m, length ~15m (unit scale 1 = 1m).
 */
function buildPaperJetMesh(
  bp: PlaneBlueprint,
  throttle: number,
  wepActive: boolean,
  time: number
): { tris: Tri3D[]; leftTip: Vec3; rightTip: Vec3 } {
  const tris: Tri3D[] = [];
  const stock = PAPER_STOCKS[bp.paperStock];
  const base = bp.primaryColor;
  const accent = bp.accentColor;
  const crease = stock?.creaseColor ?? '#cbd5e1';

  const noseZ = bp.nose === 'needle-supersonic' ? 9.4 : bp.nose === 'reinforced-bumper' ? 7.4 : 8.4;
  const tailZ = -6.8;

  // Wingtip & mid-wing control vertices vary by Wing Geometry
  let tipX = 6.2;
  let tipZ = -5.2;
  let tipY = 0.55;
  let midX = 2.6;
  let midZ = -0.2;
  let rearX = 4.6;
  let rearZ = -6.2;

  switch (bp.wing) {
    case 'swept-delta':
      tipX = 6.0;
      tipZ = -6.4;
      tipY = 0.35;
      midX = 2.4;
      midZ = -1.8;
      rearX = 5.4;
      rearZ = -6.8;
      break;
    case 'forward-raptor':
      tipX = 6.5;
      tipZ = 1.4;
      tipY = 0.85;
      midX = 2.2;
      midZ = 2.0;
      rearX = 4.8;
      rearZ = -2.2;
      break;
    case 'stealth-diamond':
      tipX = 6.4;
      tipZ = -2.6;
      tipY = 0.25;
      midX = 3.2;
      midZ = 1.6;
      rearX = 2.8;
      rearZ = -6.5;
      break;
    case 'wide-glider':
      tipX = 8.4;
      tipZ = -1.2;
      tipY = 1.05;
      midX = 3.0;
      midZ = 2.4;
      rearX = 7.2;
      rearZ = -3.8;
      break;
    case 'tomcat-sweep':
      tipX = 7.2;
      tipZ = -4.2;
      tipY = 0.45;
      midX = 3.0;
      midZ = 1.4;
      rearX = 5.6;
      rearZ = -5.6;
      break;
    case 'classic-dart':
    default:
      tipX = 5.8;
      tipZ = -5.0;
      tipY = 0.65;
      midX = 2.3;
      midZ = 0.5;
      rearX = 4.4;
      rearZ = -6.1;
      break;
  }

  const nose: Vec3 = { x: 0, y: 0.15, z: noseZ };
  const spineMid: Vec3 = { x: 0, y: 0.55, z: 0.8 };
  const spineTail: Vec3 = { x: 0, y: 0.35, z: tailZ };
  const keelFront: Vec3 = { x: 0, y: -0.95, z: 2.2 };
  const keelBack: Vec3 = { x: 0, y: -1.35, z: tailZ + 0.4 };

  const leftRootFront: Vec3 = { x: -1.25, y: 0.12, z: 1.5 };
  const rightRootFront: Vec3 = { x: 1.25, y: 0.12, z: 1.5 };
  const leftRootRear: Vec3 = { x: -1.55, y: 0.06, z: tailZ + 0.5 };
  const rightRootRear: Vec3 = { x: 1.55, y: 0.06, z: tailZ + 0.5 };

  const leftMid: Vec3 = { x: -midX, y: 0.25, z: midZ };
  const rightMid: Vec3 = { x: midX, y: 0.25, z: midZ };
  const leftTip: Vec3 = { x: -tipX, y: tipY, z: tipZ };
  const rightTip: Vec3 = { x: tipX, y: tipY, z: tipZ };
  const leftRear: Vec3 = { x: -rearX, y: tipY * 0.72, z: rearZ };
  const rightRear: Vec3 = { x: rearX, y: tipY * 0.72, z: rearZ };

  // Central folded paper fuselage ridge + lower origami keel (gives crisp 3D depth from behind!)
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

  // Main left & right origami wing panels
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

  // Squadron decal stripe / chevron facet accents on upper wings
  if (bp.decal !== 'none') {
    const stripeInnerL: Vec3 = { x: -2.0, y: 0.34, z: -0.6 };
    const stripeOuterL: Vec3 = { x: -tipX * 0.68, y: tipY * 0.66 + 0.14, z: tipZ * 0.65 };
    const stripeRearL: Vec3 = { x: -rearX * 0.62, y: tipY * 0.56 + 0.14, z: rearZ * 0.72 };

    const stripeInnerR: Vec3 = { x: 2.0, y: 0.34, z: -0.6 };
    const stripeOuterR: Vec3 = { x: tipX * 0.68, y: tipY * 0.66 + 0.14, z: tipZ * 0.65 };
    const stripeRearR: Vec3 = { x: rearX * 0.62, y: tipY * 0.56 + 0.14, z: rearZ * 0.72 };

    tris.push(
      { a: stripeInnerL, b: stripeOuterL, c: stripeRearL, color: accent },
      { a: stripeInnerR, b: stripeRearR, c: stripeOuterR, color: accent }
    );

    if (bp.decal === 'chevron-bolt' || bp.decal === 'shark-mouth') {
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

  // Tail & Stabilizer 3D fins
  if (bp.tail === 'twin-vtail') {
    for (const side of [-1, 1] as const) {
      const f0: Vec3 = { x: side * 1.15, y: 0.25, z: -3.2 };
      const f1: Vec3 = { x: side * 1.35, y: 0.22, z: -6.7 };
      const f2: Vec3 = { x: side * 2.55, y: 2.35, z: -7.1 };
      const f3: Vec3 = { x: side * 2.05, y: 2.15, z: -4.8 };
      tris.push(
        { a: f0, b: f1, c: f2, color: accent, stroke: crease },
        { a: f0, b: f2, c: f3, color: accent, stroke: crease }
      );
    }
  } else if (bp.tail === 'canard-delta') {
    // Forward canard foreplanes + vertical center fin
    for (const side of [-1, 1] as const) {
      tris.push({
        a: { x: side * 0.7, y: 0.22, z: 4.8 },
        b: { x: side * 3.1, y: 0.45, z: 2.5 },
        c: { x: side * 1.0, y: 0.2, z: 2.2 },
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
  } else if (bp.tail === 'high-t') {
    // Tall center vertical stabilizer + top T-bar horizontal tailplane
    tris.push(
      {
        a: { x: 0, y: 0.4, z: -3.6 },
        b: { x: 0, y: 0.35, z: -6.9 },
        c: { x: 0, y: 2.6, z: -6.7 },
        color: accent,
        stroke: crease
      },
      {
        a: { x: -3.0, y: 2.55, z: -6.8 },
        b: { x: 3.0, y: 2.55, z: -6.8 },
        c: { x: 0, y: 2.6, z: -5.4 },
        color: accent,
        stroke: crease
      }
    );
  } else {
    // clip-agile: angled twin low-drag wingtip winglets + central stub fin
    for (const side of [-1, 1] as const) {
      tris.push({
        a: { x: side * tipX * 0.92, y: tipY, z: tipZ + 1.0 },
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

  // Nose attachments
  if (bp.nose === 'reinforced-bumper') {
    tris.push(
      { a: { x: 0, y: 0.3, z: noseZ + 0.9 }, b: { x: -1.1, y: 0.1, z: noseZ - 1.4 }, c: { x: 1.1, y: 0.1, z: noseZ - 1.4 }, color: accent }
    );
  } else if (bp.nose === 'twin-intake') {
    for (const side of [-1, 1] as const) {
      tris.push({
        a: { x: side * 1.1, y: -0.25, z: 3.2 },
        b: { x: side * 1.9, y: -0.15, z: 1.6 },
        c: { x: side * 1.3, y: 0.2, z: 1.6 },
        color: '#0f172a'
      });
    }
  } else if (bp.nose === 'paperclip-heavy') {
    tris.push({
      a: { x: -0.35, y: 0.35, z: noseZ - 0.4 },
      b: { x: 0.35, y: 0.35, z: noseZ - 0.4 },
      c: { x: 0, y: 0.5, z: noseZ - 3.0 },
      color: '#cbd5e1'
    });
  }

  // Sleek cockpit canopy bubble facet (gives unmistakable fighter-jet silhouette!)
  const cFront: Vec3 = { x: 0, y: 0.62, z: 4.1 };
  const cTop: Vec3 = { x: 0, y: 1.28, z: 1.6 };
  const cRear: Vec3 = { x: 0, y: 0.62, z: -1.2 };
  const cLeft: Vec3 = { x: -0.78, y: 0.45, z: 1.5 };
  const cRight: Vec3 = { x: 0.78, y: 0.45, z: 1.5 };
  tris.push(
    { a: cFront, b: cLeft, c: cTop, color: '#38bdf8', alpha: 0.85 },
    { a: cFront, b: cTop, c: cRight, color: '#0ea5e9', alpha: 0.85 },
    { a: cTop, b: cLeft, c: cRear, color: '#0369a1', alpha: 0.85 },
    { a: cTop, b: cRear, c: cRight, color: '#0284c7', alpha: 0.85 }
  );

  // Glowing 3D Afterburner exhaust cones (twin nozzles for dual-pulse/tomcat, single core otherwise)
  const flameIntensity = wepActive ? 1.35 : Math.max(0.28, throttle * 0.82);
  const flicker = 1 + Math.sin(time * 48) * 0.14;
  const coneLen = (wepActive ? 6.2 : 2.9) * flameIntensity * flicker;
  const outerCol = wepActive ? '#f97316' : bp.propulsion === 'glide-capacitor' ? '#34d399' : '#38bdf8';
  const coreCol = wepActive ? '#fef08a' : '#e0f2fe';

  const addAfterburnerCone = (nx: number, ny: number, nz: number, radius: number) => {
    const tip: Vec3 = { x: nx, y: ny, z: nz - coneLen };
    const coreTip: Vec3 = { x: nx, y: ny, z: nz - coneLen * 0.56 };
    const pTop: Vec3 = { x: nx, y: ny + radius, z: nz };
    const pBot: Vec3 = { x: nx, y: ny - radius, z: nz };
    const pL: Vec3 = { x: nx - radius, y: ny, z: nz };
    const pR: Vec3 = { x: nx + radius, y: ny, z: nz };

    // Nozzle ring dark metal
    tris.push(
      { a: pTop, b: pR, c: pBot, color: '#1e293b' },
      { a: pTop, b: pBot, c: pL, color: '#0f172a' }
    );

    // Outer glow pyramid
    tris.push(
      { a: pTop, b: pR, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 },
      { a: pR, b: pBot, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 },
      { a: pBot, b: pL, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 },
      { a: pL, b: pTop, c: tip, color: outerCol, emissive: true, alpha: wepActive ? 0.88 : 0.72 }
    );

    // Hot white-yellow shock diamond core
    const cr = radius * 0.52;
    const cTopP: Vec3 = { x: nx, y: ny + cr, z: nz - 0.1 };
    const cBotP: Vec3 = { x: nx, y: ny - cr, z: nz - 0.1 };
    const cLP: Vec3 = { x: nx - cr, y: ny, z: nz - 0.1 };
    const cRP: Vec3 = { x: nx + cr, y: ny, z: nz - 0.1 };
    tris.push(
      { a: cTopP, b: cRP, c: coreTip, color: coreCol, emissive: true, alpha: 0.95 },
      { a: cBotP, b: cLP, c: coreTip, color: coreCol, emissive: true, alpha: 0.95 }
    );
  };

  if (bp.propulsion === 'dual-pulse' || bp.wing === 'tomcat-sweep') {
    addAfterburnerCone(-1.15, -0.15, tailZ, 0.58);
    addAfterburnerCone(1.15, -0.15, tailZ, 0.58);
  } else {
    addAfterburnerCone(0, -0.12, tailZ, 0.76);
  }

  return { tris, leftTip, rightTip };
}

/**
 * Renders any custom-built AeroFold blueprint as a true 3D depth-sorted origami jet in world space.
 */
export function renderPaperPlane3D(
  ctx: CanvasRenderingContext2D,
  bp: PlaneBlueprint,
  worldPos: Vec3,
  planeBasis: Basis3D,
  camPos: Vec3,
  camBasis: Basis3D,
  width: number,
  height: number,
  options: RenderPlane3DOptions = {}
): RenderedPlane3DResult {
  const {
    scale = 1,
    wepActive = false,
    throttle = 0.75,
    showFoldLines = true,
    hitFlash = 0,
    time = 0,
    fovRad = (68 * Math.PI) / 180
  } = options;

  const centerCam = worldToCamera(worldPos, camPos, camBasis);
  if (centerCam.z <= 2.5) {
    return { visible: false, screenX: 0, screenY: 0, depth: centerCam.z };
  }

  const centerProj = projectCameraPoint(centerCam, width, height, fovRad);
  const { tris, leftTip, rightTip } = buildPaperJetMesh(bp, throttle, wepActive, time);

  interface DrawTri {
    ax: number;
    ay: number;
    bx: number;
    by: number;
    cx: number;
    cy: number;
    avgZ: number;
    fill: string;
    stroke?: string;
    alpha: number;
  }

  const drawList: DrawTri[] = [];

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
      fill = '#ffffff';
    } else if (!tri.emissive && tri.color.startsWith('#')) {
      // Lambertian two-sided directional sun lighting for crisp origami folds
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
      stroke: showFoldLines && !tri.emissive ? tri.stroke : undefined,
      alpha: tri.alpha ?? 1
    });
  }

  // Painter's algorithm: farthest triangles first
  drawList.sort((a, b) => b.avgZ - a.avgZ);

  ctx.save();
  ctx.lineJoin = 'round';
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
      ctx.lineWidth = centerCam.z < 90 ? 1.0 : 0.65;
      ctx.globalAlpha = d.alpha * 0.52;
      ctx.stroke();
    }
  }
  ctx.restore();

  // Compute wingtip screen coordinates for wingtip vapor trails
  const wLeft = localToWorld(leftTip, worldPos, planeBasis, scale);
  const wRight = localToWorld(rightTip, worldPos, planeBasis, scale);
  const cLeft = worldToCamera(wLeft, camPos, camBasis);
  const cRight = worldToCamera(wRight, camPos, camBasis);

  return {
    visible: true,
    screenX: centerProj.x,
    screenY: centerProj.y,
    depth: centerCam.z,
    leftTipScreen: cLeft.z > 1.2 ? projectCameraPoint(cLeft, width, height, fovRad) : undefined,
    rightTipScreen: cRight.z > 1.2 ? projectCameraPoint(cRight, width, height, fovRad) : undefined
  };
}
