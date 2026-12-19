import { CloudPuff, KingdomLandmark, MountainCloud } from '../types/game';
import { MOUNTAIN_CLOUD_COUNT, WORLD_HEIGHT, WORLD_WIDTH } from './constants';

// Deterministic PRNG for a rich, consistent fantasy kingdom layout
function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface KingdomWorld {
  terrainCanvas: HTMLCanvasElement;
  landmarks: KingdomLandmark[];
  mountainPeaks: { x: number; y: number; radius: number }[];
  initialClouds: MountainCloud[];
}

export function generateKingdomWorld(seed = 202604): KingdomWorld {
  const rng = createRng(seed);
  const canvas = document.createElement('canvas');
  // Render terrain at 0.375x resolution (2400x2400) for a huge 6400x6400 kingdom while staying fast & crisp
  const scale = 0.375;
  canvas.width = Math.floor(WORLD_WIDTH * scale);
  canvas.height = Math.floor(WORLD_HEIGHT * scale);

  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(scale, scale);

  // 1. Lush Emerald Kingdom Meadow Base
  const bgGrad = ctx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    450,
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.72
  );
  bgGrad.addColorStop(0, '#58A85B');
  bgGrad.addColorStop(0.6, '#48944F');
  bgGrad.addColorStop(1, '#367540');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Soft grass meadow patches & golden wheat plains
  for (let i = 0; i < 140; i++) {
    const px = rng() * WORLD_WIDTH;
    const py = rng() * WORLD_HEIGHT;
    const rx = 180 + rng() * 340;
    const ry = 130 + rng() * 260;
    const rot = rng() * Math.PI;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = i % 5 === 0 ? 'rgba(218, 190, 96, 0.28)' : i % 2 === 0 ? 'rgba(116, 198, 107, 0.22)' : 'rgba(42, 114, 58, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Golden Wheat Fields across central & outer plains
  const wheatSpots = [
    { x: 1950, y: 2450, w: 420, h: 250, rot: 0.15 },
    { x: 4200, y: 2100, w: 390, h: 230, rot: -0.22 },
    { x: 2550, y: 4450, w: 440, h: 240, rot: 0.08 },
    { x: 4550, y: 4200, w: 380, h: 260, rot: -0.14 },
    { x: 1350, y: 4100, w: 350, h: 220, rot: 0.18 },
    { x: 5100, y: 1750, w: 360, h: 210, rot: -0.1 },
  ];
  for (const wf of wheatSpots) {
    ctx.save();
    ctx.translate(wf.x, wf.y);
    ctx.rotate(wf.rot);
    ctx.fillStyle = '#D6AE4F';
    ctx.beginPath();
    ctx.roundRect(-wf.w / 2, -wf.h / 2, wf.w, wf.h, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(166, 121, 34, 0.45)';
    ctx.lineWidth = 4;
    for (let row = -wf.h / 2 + 18; row < wf.h / 2 - 12; row += 18) {
      ctx.beginPath();
      ctx.moveTo(-wf.w / 2 + 14, row);
      ctx.lineTo(wf.w / 2 - 14, row);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Winding Sapphire River cutting diagonally across 6400x6400 kingdom
  const riverPoints = [
    { x: -120, y: 1400 },
    { x: 1100, y: 1850 },
    { x: 2200, y: 2950 },
    { x: 3250, y: 3200 },
    { x: 4350, y: 3800 },
    { x: 5350, y: 4750 },
    { x: 6550, y: 5050 },
  ];

  // River bank
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#C9B382';
  ctx.lineWidth = 172;
  drawSmoothCurve(ctx, riverPoints);

  // River deep water
  ctx.strokeStyle = '#2B7DA8';
  ctx.lineWidth = 132;
  drawSmoothCurve(ctx, riverPoints);

  // River inner shimmer
  ctx.strokeStyle = '#47A3CF';
  ctx.lineWidth = 80;
  drawSmoothCurve(ctx, riverPoints);

  // Secondary tributary river
  const tribPoints = [
    { x: 4050, y: -120 },
    { x: 3880, y: 1050 },
    { x: 3420, y: 2150 },
    { x: 3250, y: 3200 },
  ];
  ctx.strokeStyle = '#C9B382';
  ctx.lineWidth = 116;
  drawSmoothCurve(ctx, tribPoints);
  ctx.strokeStyle = '#2B7DA8';
  ctx.lineWidth = 86;
  drawSmoothCurve(ctx, tribPoints);
  ctx.strokeStyle = '#47A3CF';
  ctx.lineWidth = 48;
  drawSmoothCurve(ctx, tribPoints);

  // 3. Royal Cobblestone Roads & Crossroads
  ctx.strokeStyle = '#B8A07E';
  ctx.lineWidth = 52;
  ctx.beginPath();
  ctx.moveTo(520, 3200);
  ctx.quadraticCurveTo(1900, 3050, 3200, 3200);
  ctx.quadraticCurveTo(4550, 3360, 5880, 2980);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(3200, 520);
  ctx.quadraticCurveTo(3080, 1900, 3200, 3200);
  ctx.quadraticCurveTo(3340, 4500, 2980, 5880);
  ctx.stroke();

  // Road inner light stone
  ctx.strokeStyle = '#CFBA99';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(520, 3200);
  ctx.quadraticCurveTo(1900, 3050, 3200, 3200);
  ctx.quadraticCurveTo(4550, 3360, 5880, 2980);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(3200, 520);
  ctx.quadraticCurveTo(3080, 1900, 3200, 3200);
  ctx.quadraticCurveTo(3340, 4500, 2980, 5880);
  ctx.stroke();

  // Arched Stone Bridges over the river
  drawStoneBridge(ctx, 3220, 3200, 0.2);
  drawStoneBridge(ctx, 1780, 2450, -0.68);
  drawStoneBridge(ctx, 3620, 1680, 0.22);
  drawStoneBridge(ctx, 4880, 4280, -0.52);

  // 4. Mountain Peaks (Highlands where mountain clouds gather!)
  const mountainPeaks = [
    { x: 920, y: 840, radius: 260 },
    { x: 1420, y: 660, radius: 215 },
    { x: 5150, y: 980, radius: 270 },
    { x: 5540, y: 1360, radius: 210 },
    { x: 880, y: 5180, radius: 265 },
    { x: 1360, y: 5520, radius: 215 },
    { x: 5250, y: 5220, radius: 270 },
    { x: 3150, y: 960, radius: 205 },
    { x: 3180, y: 5380, radius: 215 },
    { x: 2180, y: 1680, radius: 180 },
    { x: 4480, y: 2780, radius: 190 },
    { x: 1880, y: 4180, radius: 185 },
    { x: 5620, y: 3120, radius: 195 },
    { x: 760, y: 2980, radius: 180 },
    { x: 4320, y: 5460, radius: 205 },
    { x: 2460, y: 680, radius: 175 },
  ];

  const landmarks: KingdomLandmark[] = [];

  for (const peak of mountainPeaks) {
    drawMountainPeak(ctx, peak.x, peak.y, peak.radius, rng);
    landmarks.push({ type: 'mountain', x: peak.x, y: peak.y, radius: peak.radius });
  }

  // 5. Royal Castles & Cozy Villages
  const castles = [
    { x: 3200, y: 3180, radius: 140 },
    { x: 1580, y: 3240, radius: 110 },
    { x: 4840, y: 2980, radius: 110 },
    { x: 3180, y: 1680, radius: 100 },
    { x: 3140, y: 4680, radius: 100 },
  ];
  for (const c of castles) {
    drawCastleKeep(ctx, c.x, c.y, c.radius);
    landmarks.push({ type: 'castle', x: c.x, y: c.y, radius: c.radius });
  }

  const villages = [
    { x: 2380, y: 3120 },
    { x: 3920, y: 3260 },
    { x: 3120, y: 2360 },
    { x: 3240, y: 4080 },
    { x: 2150, y: 4920 },
    { x: 4980, y: 3960 },
    { x: 1320, y: 1960 },
    { x: 4720, y: 1820 },
  ];
  for (const v of villages) {
    drawVillageCluster(ctx, v.x, v.y, rng);
    landmarks.push({ type: 'village', x: v.x, y: v.y, radius: 95 });
  }

  // 6. Lush Pine & Oak Forests
  for (let i = 0; i < 360; i++) {
    const tx = 160 + rng() * (WORLD_WIDTH - 320);
    const ty = 160 + rng() * (WORLD_HEIGHT - 320);
    // Avoid placing trees inside castles or mountain centers
    const nearBlocked = landmarks.some(
      (lm) => Math.hypot(lm.x - tx, lm.y - ty) < lm.radius + 40
    );
    if (nearBlocked) continue;
    // Avoid river center
    if (Math.abs(ty - (1400 + (tx / WORLD_WIDTH) * 3650)) < 130) continue;

    const treeR = 20 + rng() * 20;
    const isPine = rng() > 0.45;
    drawTree(ctx, tx, ty, treeR, isPine, rng);
  }

  // 7. Kingdom Border Cliff / Misty Ring
  ctx.strokeStyle = 'rgba(20, 46, 35, 0.75)';
  ctx.lineWidth = 56;
  ctx.strokeRect(28, 28, WORLD_WIDTH - 56, WORLD_HEIGHT - 56);

  ctx.strokeStyle = 'rgba(245, 196, 81, 0.32)';
  ctx.lineWidth = 8;
  ctx.setLineDash([32, 20]);
  ctx.strokeRect(80, 80, WORLD_WIDTH - 160, WORLD_HEIGHT - 160);
  ctx.setLineDash([]);

  ctx.restore();

  // 8. Generate Fluffy Mountain Clouds (concentrated around mountain peaks + scenic spots)
  const initialClouds: MountainCloud[] = [];
  for (let i = 0; i < MOUNTAIN_CLOUD_COUNT; i++) {
    let cx: number;
    let cy: number;
    if (i < mountainPeaks.length) {
      const pk = mountainPeaks[i];
      cx = pk.x + (rng() - 0.5) * 180;
      cy = pk.y + (rng() - 0.5) * 180;
    } else {
      const pk = mountainPeaks[Math.floor(rng() * mountainPeaks.length)];
      const angle = rng() * Math.PI * 2;
      const dist = 140 + rng() * 280;
      cx = Math.max(260, Math.min(WORLD_WIDTH - 260, pk.x + Math.cos(angle) * dist));
      cy = Math.max(260, Math.min(WORLD_HEIGHT - 260, pk.y + Math.sin(angle) * dist));
    }

    const radius = 98 + rng() * 44;
    const puffs: CloudPuff[] = [{ ox: 0, oy: 0, r: radius * 0.68 }];
    const puffCount = 6 + Math.floor(rng() * 3);
    for (let p = 0; p < puffCount; p++) {
      const a = (p / puffCount) * Math.PI * 2 + rng() * 0.4;
      const d = radius * (0.38 + rng() * 0.24);
      puffs.push({
        ox: Math.cos(a) * d,
        oy: Math.sin(a) * d * 0.78,
        r: radius * (0.42 + rng() * 0.22),
      });
    }

    initialClouds.push({
      id: `cloud-${i}`,
      x: cx,
      y: cy,
      baseX: cx,
      baseY: cy,
      radius,
      driftPhase: rng() * Math.PI * 2,
      driftSpeed: 0.25 + rng() * 0.25,
      puffs,
    });
  }

  return {
    terrainCanvas: canvas,
    landmarks,
    mountainPeaks,
    initialClouds,
  };
}

function drawSmoothCurve(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i].x + pts[i + 1].x) / 2;
    const yc = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

function drawStoneBridge(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-74, -28, 148, 62);
  ctx.fillStyle = '#9C9488';
  ctx.strokeStyle = '#6B645B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-72, -30, 144, 60, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#C4BDB2';
  ctx.fillRect(-66, -20, 132, 40);
  ctx.restore();
}

function drawMountainPeak(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rng: () => number
) {
  ctx.save();
  ctx.translate(x, y);

  // Highland shadow base
  ctx.fillStyle = 'rgba(26, 48, 35, 0.35)';
  ctx.beginPath();
  ctx.ellipse(12, 16, radius * 1.02, radius * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer rocky slope
  ctx.fillStyle = '#6B7280';
  ctx.beginPath();
  const points = 12;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = radius * (0.86 + rng() * 0.22);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Mid slate ridge
  ctx.fillStyle = '#9CA3AF';
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2 + 0.18;
    const r = radius * (0.56 + rng() * 0.16);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Snow-capped peak
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const r = radius * (0.28 + rng() * 0.12);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawCastleKeep(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.save();
  ctx.translate(x, y);

  // Courtyard stone circle
  ctx.fillStyle = '#A8A29E';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Outer wall shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.roundRect(-radius * 0.72 + 10, -radius * 0.72 + 12, radius * 1.44, radius * 1.44, 14);
  ctx.fill();

  // Stone curtain wall
  ctx.fillStyle = '#D6D3D1';
  ctx.strokeStyle = '#78716C';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-radius * 0.72, -radius * 0.72, radius * 1.44, radius * 1.44, 14);
  ctx.fill();
  ctx.stroke();

  // Courtyard inner grass/tiles
  ctx.fillStyle = '#84A968';
  ctx.beginPath();
  ctx.roundRect(-radius * 0.48, -radius * 0.48, radius * 0.96, radius * 0.96, 8);
  ctx.fill();

  // Central Keep Tower
  ctx.fillStyle = '#E7E5E4';
  ctx.strokeStyle = '#57534E';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-radius * 0.28, -radius * 0.28, radius * 0.56, radius * 0.56, 8);
  ctx.fill();
  ctx.stroke();

  // Red royal keep roof
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();

  // 4 Corner Turrets
  const corners = [
    [-radius * 0.72, -radius * 0.72],
    [radius * 0.72, -radius * 0.72],
    [-radius * 0.72, radius * 0.72],
    [radius * 0.72, radius * 0.72],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#E7E5E4';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawVillageCluster(ctx: CanvasRenderingContext2D, x: number, y: number, rng: () => number) {
  const houseCount = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < houseCount; i++) {
    const angle = (i / houseCount) * Math.PI * 2 + rng() * 0.5;
    const dist = 28 + rng() * 42;
    const hx = x + Math.cos(angle) * dist;
    const hy = y + Math.sin(angle) * dist;
    const rot = rng() * Math.PI;
    const w = 26 + rng() * 14;
    const h = 20 + rng() * 10;

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(rot);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);

    // Roof
    ctx.fillStyle = i % 2 === 0 ? '#C2410C' : '#B45309';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 3);
    ctx.fill();
    ctx.stroke();

    // Roof ridge line
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 3, 0);
    ctx.lineTo(w / 2 - 3, 0);
    ctx.stroke();

    ctx.restore();
  }
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  isPine: boolean,
  rng: () => number
) {
  ctx.save();
  ctx.translate(x, y);

  // Soft canopy shadow
  ctx.fillStyle = 'rgba(20, 48, 28, 0.25)';
  ctx.beginPath();
  ctx.arc(5, 6, r, 0, Math.PI * 2);
  ctx.fill();

  if (isPine) {
    ctx.fillStyle = '#1E5B37';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2A7848';
    ctx.beginPath();
    ctx.arc(-r * 0.12, -r * 0.12, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const greens = ['#3C8D40', '#4CA44F', '#327A3A'];
    ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(134, 239, 172, 0.28)';
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.25, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
