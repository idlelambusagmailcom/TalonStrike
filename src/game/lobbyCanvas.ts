import {
  checkTailVenomStabTarget,
  computeCursorRelativeMoveAngle,
  computeRandomOppositeEvadeAngle,
  getTailStabReach,
  resolveGroundedSeparation,
  TAIL_STAB_COOLDOWN,
  TAIL_STAB_DURATION,
  VENOM_DURATION,
  VENOM_TICK_INTERVAL,
} from './abilities';
import {
  CENTER_SQUARE_MAX,
  CENTER_SQUARE_MIN,
  CITADEL_WORLD_MIN,
  CITADEL_WORLD_SPAN,
  EAST_GW_MAX,
  GATEWAY_THICKNESS,
  HUB_X,
  HUB_Y,
  NORTH_GW_MIN,
  OUTER_CITADEL_MAX,
  OUTER_CITADEL_MIN,
  SOUTH_GW_MAX,
  WEST_GW_MIN,
  WING_MAX,
  WING_MIN,
} from './constants';
import {
  COZY_DECOR_CATALOG,
  CozyHomeConfig,
  DEFAULT_COZY_CONFIG,
  NEST_THEMES,
} from './cozyHomeConfig';
import {
  LOBBY_ZONES,
  OUTER_EDGE_BUILDINGS,
  OuterBuildingFootprint,
  PLAYROOM_X,
  PLAYROOM_Y,
  STATIC_HATCHERY_EGGS,
  TAVERN_X,
  TAVERN_Y,
} from './lobbyData';
import { drawCuteDragon, drawEnergyBlasts, drawScorchMarks } from './renderer';
import {
  DailyChallengeEvent,
  Dragon,
  EnergyBlast,
  FloatingText,
  LobbyAiDragon,
  LobbyGuardSoldier,
  LobbyZone,
  ScorchMark,
} from '../types/game';
import { soundFX } from '../utils/sound';

export interface PlazaScalePickup {
  id: string;
  x: number;
  y: number;
  phase: number;
  respawnTimer: number;
  altitude?: number;
  bonus?: number;
}

export interface LobbyParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  label?: string;
}

export interface LobbyScorchOwnerMark extends ScorchMark {
  ownerId?: string;
}

export interface LobbyWorldState {
  terrainCanvas: HTMLCanvasElement;
  player: Dragon;
  aiDragons: LobbyAiDragon[];
  guards: LobbyGuardSoldier[];
  sparkCoins: PlazaScalePickup[];
  ambientParticles: LobbyParticle[];
  scorchMarks: LobbyScorchOwnerMark[];
  energyBlasts: EnergyBlast[];
  floatingTexts: FloatingText[];
  flameMarkAccum?: number;
  playerSpeechBubble: string | null;
  playerSpeechTimer: number;
  playerEmoteAction: {
    kind: 'wave' | 'heart' | 'flame' | 'dance' | 'gg' | 'roar';
    timer: number;
  } | null;
  trackedTarget: { kind: 'dragon' | 'zone'; id: string } | null;
  currentBiome: string;
  cameraX: number;
  cameraY: number;
  time: number;
  hoveredDragonId: string | null;
  selectedDragonId: string | null;
  nearbyZone: LobbyZone | null;
  fountainClaimedToday?: boolean;
  wantedTimer: number;
  bountyLevel: number;
  hadGuardBattle: boolean;
  captureNotice: string | null;
  captureNoticeTimer: number;
  reinforceTimer: number;
  guardHitGraceTimer?: number;
  guardState?: 'idle' | 'dispatching' | 'chasing' | 'prompt' | 'hostile' | 'safe';
  guardResponseTimer?: number;
  guardFineAmount?: number;
  guardPromptActive?: boolean;
  guardPromptReason?: string;
  playerGuardInvuln?: number;
  onChallengeEvent?: (ev: DailyChallengeEvent, amount?: number) => void;
  onGuardDefeatedReward?: (scales: number, xp: number) => void;
  onCapturedFine?: () => void;
  onArrestToPrison?: (escalatedFine: number) => void;
  onPeacefulFine?: (smallFine: number) => void;
  insideBuildingId?: OuterBuildingFootprint['id'] | null;
  trainingDummyHp?: number;
  trainingDummyFlash?: number;
  cozyConfig?: CozyHomeConfig;
  playerIsMaxLevel?: boolean;
  sphereOfLife?: SphereOfLifeState;
  elevationHintTimer?: number;
  groundedBlockedByElevation?: boolean;
}

export interface ElevatedTerrainFeature {
  id: string;
  kind:
    | 'snow_mountain'
    | 'canyon_mesa'
    | 'high_hill'
    | 'desert_butte'
    | 'crystal_spire'
    | 'volcanic_crater';
  x: number;
  y: number;
  rx: number;
  ry: number;
  height: number;
  waterfall?: boolean;
}

export const ELEVATED_TERRAIN_FEATURES: ElevatedTerrainFeature[] = [
  // Skycrown High Mountains (Snow-capped towering 3D peaks — must fly with [Space] to cross!)
  { id: 'mtn-1', kind: 'snow_mountain', x: 12200, y: 6200, rx: 690, ry: 520, height: 265 },
  { id: 'mtn-2', kind: 'snow_mountain', x: 16200, y: 5800, rx: 780, ry: 580, height: 310 },
  { id: 'mtn-3', kind: 'snow_mountain', x: 14100, y: 7400, rx: 640, ry: 480, height: 245 },
  { id: 'mtn-4', kind: 'snow_mountain', x: 18400, y: 6600, rx: 610, ry: 460, height: 235 },
  { id: 'mtn-5', kind: 'snow_mountain', x: 11400, y: 9600, rx: 560, ry: 420, height: 210 },
  { id: 'mtn-6', kind: 'snow_mountain', x: 13600, y: 10200, rx: 510, ry: 390, height: 195 },
  { id: 'mtn-7', kind: 'snow_mountain', x: 17600, y: 10400, rx: 530, ry: 400, height: 205 },
  { id: 'mtn-8', kind: 'snow_mountain', x: 15400, y: 9100, rx: 460, ry: 350, height: 185 },

  // Redrock Grand Canyon Terracotta Sandstone Mesas (Towering flat-top 2.5D rock plateaus)
  { id: 'mesa-1', kind: 'canyon_mesa', x: 9350, y: 11800, rx: 560, ry: 360, height: 140 },
  { id: 'mesa-2', kind: 'canyon_mesa', x: 9400, y: 16200, rx: 620, ry: 390, height: 155 },
  { id: 'mesa-3', kind: 'canyon_mesa', x: 5200, y: 13600, rx: 450, ry: 320, height: 130 },
  { id: 'mesa-4', kind: 'canyon_mesa', x: 7750, y: 14950, rx: 480, ry: 310, height: 135 },
  { id: 'mesa-5', kind: 'canyon_mesa', x: 5300, y: 17000, rx: 520, ry: 340, height: 145 },

  // Emerald Whispering Hills (Steep upper cliff terraces + cascading waterfalls)
  { id: 'hill-1', kind: 'high_hill', x: 18400, y: 12900, rx: 460, ry: 310, height: 110 },
  { id: 'hill-2', kind: 'high_hill', x: 21400, y: 12600, rx: 560, ry: 360, height: 130, waterfall: true },
  { id: 'hill-3', kind: 'high_hill', x: 23800, y: 14600, rx: 520, ry: 350, height: 120 },
  { id: 'hill-4', kind: 'high_hill', x: 19600, y: 16400, rx: 580, ry: 370, height: 125 },
  { id: 'hill-5', kind: 'high_hill', x: 24500, y: 12400, rx: 440, ry: 310, height: 115, waterfall: true },

  // Sunfire Scorched Desert (Towering 3D Sandstone Buttes rising above the dunes)
  { id: 'butte-1', kind: 'desert_butte', x: 13200, y: 20400, rx: 380, ry: 250, height: 135 },
  { id: 'butte-2', kind: 'desert_butte', x: 17600, y: 20800, rx: 410, ry: 270, height: 145 },
  { id: 'butte-3', kind: 'desert_butte', x: 14400, y: 24100, rx: 430, ry: 280, height: 150 },
  { id: 'butte-4', kind: 'desert_butte', x: 18800, y: 21900, rx: 360, ry: 240, height: 130 },

  // Starlight Crystal Ruins (Giant 3D Faceted Amethyst Spires)
  { id: 'crys-1', kind: 'crystal_spire', x: 21200, y: 19600, rx: 240, ry: 180, height: 165 },
  { id: 'crys-2', kind: 'crystal_spire', x: 24400, y: 21600, rx: 260, ry: 195, height: 175 },
  { id: 'crys-3', kind: 'crystal_spire', x: 21400, y: 23800, rx: 270, ry: 200, height: 170 },
  { id: 'crys-4', kind: 'crystal_spire', x: 23900, y: 24200, rx: 250, ry: 185, height: 160 },
  { id: 'crys-5', kind: 'crystal_spire', x: 22600, y: 18700, rx: 220, ry: 165, height: 150 },

  // Ember Caldera (Deep Sunken Molten Magma Calderas below ground level)
  { id: 'lava-1', kind: 'volcanic_crater', x: 5400, y: 5800, rx: 450, ry: 290, height: 85 },
  { id: 'lava-2', kind: 'volcanic_crater', x: 9200, y: 5600, rx: 400, ry: 255, height: 85 },
  { id: 'lava-3', kind: 'volcanic_crater', x: 5600, y: 9800, rx: 410, ry: 235, height: 80 },
  { id: 'lava-4', kind: 'volcanic_crater', x: 8600, y: 9200, rx: 360, ry: 225, height: 80 },
  { id: 'lava-5', kind: 'volcanic_crater', x: 6900, y: 6900, rx: 310, ry: 195, height: 75 },
];

const CANYON_CHASM_CENTERLINE: Array<{ x: number; y: number; r: number; isBridge: boolean }> = (() => {
  const pts: Array<{ x: number; y: number; r: number; isBridge: boolean }> = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * 5200 +
      3 * mt * mt * t * 6400 +
      3 * mt * t * t * 4900 +
      t * t * t * 7100;
    const y =
      mt * mt * mt * 10800 +
      3 * mt * mt * t * 12800 +
      3 * mt * t * t * 15200 +
      t * t * t * 17800;
    pts.push({ x, y, r: 265, isBridge: t >= 0.44 && t <= 0.56 });
  }
  return pts;
})();

const CANYON_BRIDGE_CENTER = { x: 5720, y: 14260, halfW: 390, halfH: 105 };

function isOnCanyonArchBridge(x: number, y: number): boolean {
  return (
    Math.abs(x - CANYON_BRIDGE_CENTER.x) <= CANYON_BRIDGE_CENTER.halfW &&
    Math.abs(y - CANYON_BRIDGE_CENTER.y) <= CANYON_BRIDGE_CENTER.halfH
  );
}

/**
 * Checks whether (x, y) is beyond ground level (high peaks, mesas, steep cliffs, crystal spires, or deep chasms/calderas)
 * and resolves the nearest exit vector back onto flat ground when grounded.
 */
function solveTerrainElevation(
  x: number,
  y: number,
  bodyRadius: number
): { blocked: boolean; exitX: number; exitY: number; depth: number; label: string } {
  let bestExitX = x;
  let bestExitY = y;
  let minPushDist = Infinity;
  let maxInsideDepth = 0;
  let blockedLabel = '';

  for (const f of ELEVATED_TERRAIN_FEATURES) {
    const effRx = f.rx + bodyRadius;
    const effRy = f.ry + bodyRadius;
    const dx = x - f.x;
    const dy = y - f.y;
    const nx = dx / effRx;
    const ny = dy / effRy;
    const dNormSq = nx * nx + ny * ny;
    if (dNormSq < 1) {
      const dNorm = Math.max(0.0001, Math.sqrt(dNormSq));
      const ux = dNormSq < 0.0001 ? 0 : nx / dNorm;
      const uy = dNormSq < 0.0001 ? 1 : ny / dNorm;
      const candX = f.x + ux * (effRx + 2);
      const candY = f.y + uy * (effRy + 2);
      const pushDist = Math.hypot(candX - x, candY - y);
      if (pushDist < minPushDist) {
        minPushDist = pushDist;
        bestExitX = candX;
        bestExitY = candY;
        maxInsideDepth = Math.max(maxInsideDepth, pushDist);
        blockedLabel =
          f.kind === 'snow_mountain'
            ? 'SNOWY MOUNTAIN PEAK'
            : f.kind === 'canyon_mesa'
              ? 'HIGH CANYON MESA'
              : f.kind === 'high_hill'
                ? 'STEEP HILL CLIFF'
                : f.kind === 'desert_butte'
                  ? 'DESERT SANDSTONE BUTTE'
                  : f.kind === 'crystal_spire'
                    ? 'ARCANE CRYSTAL SPIRE'
                    : 'MOLTEN VOLCANIC CALDERA';
      }
    }
  }

  if (!isOnCanyonArchBridge(x, y)) {
    for (const node of CANYON_CHASM_CENTERLINE) {
      if (node.isBridge) continue;
      const effR = node.r + bodyRadius;
      const dx = x - node.x;
      const dy = y - node.y;
      const d = Math.hypot(dx, dy);
      if (d < effR) {
        const inv = d > 0.001 ? 1 / d : 0;
        const ux = d > 0.001 ? dx * inv : 1;
        const uy = d > 0.001 ? dy * inv : 0;
        const candX = node.x + ux * (effR + 2);
        const candY = node.y + uy * (effR + 2);
        const pushDist = effR + 2 - d;
        if (pushDist < minPushDist) {
          minPushDist = pushDist;
          bestExitX = candX;
          bestExitY = candY;
          maxInsideDepth = Math.max(maxInsideDepth, pushDist);
          blockedLabel = 'DEEP CANYON GORGE';
        }
      }
    }
  }

  return {
    blocked: minPushDist < Infinity,
    exitX: bestExitX,
    exitY: bestExitY,
    depth: maxInsideDepth,
    label: blockedLabel,
  };
}

function isPointBeyondGroundLevel(x: number, y: number, pad = 0): boolean {
  return solveTerrainElevation(x, y, pad).blocked;
}

export interface SphereOfLifeState {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  nearPlayer: boolean;
  relocateTimer: number;
}

function pickSphereOfLifePosition(): { x: number; y: number } {
  const angle = Math.random() * Math.PI * 2;
  const dist = 210 + Math.random() * 140;
  return {
    x: HUB_X + Math.cos(angle) * dist,
    y: HUB_Y + Math.sin(angle) * dist,
  };
}

function spawnSphereSparkles(lobby: LobbyWorldState, x: number, y: number, count = 12) {
  const colors = ['#FDE047', '#34D399', '#38BDF8', '#E879F9', '#FFFFFF'];
  for (let i = 0; i < count; i++) {
    if (lobby.ambientParticles.length >= 160) break;
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const spd = 45 + Math.random() * 85;
    lobby.ambientParticles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 2.5 + Math.random() * 2.5,
      color: colors[i % colors.length],
      alpha: 0.92,
      life: 0.6 + Math.random() * 0.35,
      maxLife: 0.95,
    });
  }
}

function drawSphereOfLife(
  ctx: CanvasRenderingContext2D,
  sphere: SphereOfLifeState,
  time: number
) {
  if (!sphere.active) return;
  const bob = Math.sin(time * 2.8) * 6;
  const cx = sphere.x;
  const cy = sphere.y + bob;
  const r = sphere.radius;
  const pulse = 1 + Math.sin(time * 4.2) * 0.08;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft ground shadow
  ctx.save();
  ctx.translate(0, 36 - bob * 0.55);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Radiant prismatic aura halo
  const haloGrad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.6 * pulse);
  haloGrad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
  haloGrad.addColorStop(0.35, 'rgba(52, 211, 153, 0.55)');
  haloGrad.addColorStop(0.68, 'rgba(192, 132, 252, 0.32)');
  haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.6 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Rotating arcane ring
  ctx.save();
  ctx.rotate(time * 1.15);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Orbiting life-force motes
  for (let i = 0; i < 5; i++) {
    const ang = time * 1.9 + (i / 5) * Math.PI * 2;
    const ox = Math.cos(ang) * (r * 1.55);
    const oy = Math.sin(ang) * (r * 0.95);
    ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#6EE7B7';
    ctx.beginPath();
    ctx.arc(ox, oy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous glass orb body
  const orbGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
  orbGrad.addColorStop(0, '#FFFFFF');
  orbGrad.addColorStop(0.32, '#FEF08A');
  orbGrad.addColorStop(0.65, '#34D399');
  orbGrad.addColorStop(1, '#7C3AED');
  ctx.fillStyle = orbGrad;
  ctx.strokeStyle = sphere.nearPlayer ? '#FFFFFF' : '#FDE047';
  ctx.lineWidth = sphere.nearPlayer ? 3.8 : 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner 4-point starflare
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  const sOut = r * (0.55 + Math.sin(time * 5.2) * 0.12);
  const sIn = r * 0.16;
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? sOut : sIn;
    const a = (i * Math.PI) / 4 + time * 0.7;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Glossy specular crescent
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp floating label
  const labelText = sphere.nearPlayer ? 'SPHERE OF LIFE · [Enter / Click]' : 'SPHERE OF LIFE';
  ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(labelText).width;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = sphere.nearPlayer ? '#FDE047' : 'rgba(52, 211, 153, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-tw / 2 - 10, -r - 36, tw + 20, 22, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = sphere.nearPlayer ? '#FEF08A' : '#A7F3D0';
  ctx.fillText(labelText, 0, -r - 21);

  ctx.restore();
}

// Hub, Wing, Gateway & Outer Citadel constants are imported from ./constants.

function clampPointToRect(
  x: number,
  y: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): { x: number; y: number } {
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

/**
 * Enforces the surrounding perimeter fortress wall of the Citadel Cross (+):
 * - Giant Center Biome Square: [1800..7200] x [1800..7200]
 * - Vertical Corridor (North Outer Square -> North Buildings -> Biomes -> South Buildings -> South Outer Square): [3400..5600] x [100..8900]
 * - Horizontal Corridor (West Outer Square -> West Buildings -> Biomes -> East Buildings -> East Outer Square): [100..8900] x [3400..5600]
 * You CANNOT cross between outer squares around the corners without going through a Building Gateway Layer & Biomes!
 */
export function clampToCitadelCross(
  x: number,
  y: number,
  pad = 24
): { x: number; y: number } {
  const cMinX = CENTER_SQUARE_MIN + pad;
  const cMaxX = CENTER_SQUARE_MAX - pad;
  const cMinY = CENTER_SQUARE_MIN + pad;
  const cMaxY = CENTER_SQUARE_MAX - pad;

  const vMinX = WING_MIN + pad;
  const vMaxX = WING_MAX - pad;
  const vMinY = OUTER_CITADEL_MIN + pad;
  const vMaxY = OUTER_CITADEL_MAX - pad;

  const hMinX = OUTER_CITADEL_MIN + pad;
  const hMaxX = OUTER_CITADEL_MAX - pad;
  const hMinY = WING_MIN + pad;
  const hMaxY = WING_MAX - pad;

  if (
    (x >= cMinX && x <= cMaxX && y >= cMinY && y <= cMaxY) ||
    (x >= vMinX && x <= vMaxX && y >= vMinY && y <= vMaxY) ||
    (x >= hMinX && x <= hMaxX && y >= hMinY && y <= hMaxY)
  ) {
    return { x, y };
  }

  const pC = clampPointToRect(x, y, cMinX, cMaxX, cMinY, cMaxY);
  const pV = clampPointToRect(x, y, vMinX, vMaxX, vMinY, vMaxY);
  const pH = clampPointToRect(x, y, hMinX, hMaxX, hMinY, hMaxY);

  const dC = (pC.x - x) ** 2 + (pC.y - y) ** 2;
  const dV = (pV.x - x) ** 2 + (pV.y - y) ** 2;
  const dH = (pH.x - x) ** 2 + (pH.y - y) ** 2;

  if (dV <= dC && dV <= dH) return pV;
  if (dH <= dC && dH <= dV) return pH;
  return pC;
}

function traceCitadelPerimeterPath(ctx: CanvasRenderingContext2D, inset = 0) {
  const cMin = CENTER_SQUARE_MIN + inset;
  const cMax = CENTER_SQUARE_MAX - inset;
  const wMin = WING_MIN + inset;
  const wMax = WING_MAX - inset;
  const oMin = OUTER_CITADEL_MIN + inset;
  const oMax = OUTER_CITADEL_MAX - inset;

  ctx.beginPath();
  ctx.moveTo(cMin, cMin);
  ctx.lineTo(wMin, cMin);
  ctx.lineTo(wMin, oMin);
  ctx.lineTo(wMax, oMin);
  ctx.lineTo(wMax, cMin);
  ctx.lineTo(cMax, cMin);
  ctx.lineTo(cMax, wMin);
  ctx.lineTo(oMax, wMin);
  ctx.lineTo(oMax, wMax);
  ctx.lineTo(cMax, wMax);
  ctx.lineTo(cMax, cMax);
  ctx.lineTo(wMax, cMax);
  ctx.lineTo(wMax, oMax);
  ctx.lineTo(wMin, oMax);
  ctx.lineTo(wMin, cMax);
  ctx.lineTo(cMin, cMax);
  ctx.lineTo(cMin, wMax);
  ctx.lineTo(oMin, wMax);
  ctx.lineTo(oMin, wMin);
  ctx.lineTo(cMin, wMin);
  ctx.closePath();
}

export function getBiomeAtPosition(x: number, y: number): string {
  // Check the 4 Building Gateway Layers sitting directly between the Giant Biome Square & Outer Squares
  if (x >= WING_MIN && x <= WING_MAX) {
    if (y >= NORTH_GW_MIN && y < CENTER_SQUARE_MIN) {
      return 'North Building Gateway';
    }
    if (y < NORTH_GW_MIN) {
      return 'North Outer Square';
    }
    if (y > CENTER_SQUARE_MAX && y <= SOUTH_GW_MAX) {
      return 'South Building Gateway';
    }
    if (y > SOUTH_GW_MAX) {
      return 'South Outer Square';
    }
  }

  if (y >= WING_MIN && y <= WING_MAX) {
    if (x >= WEST_GW_MIN && x < CENTER_SQUARE_MIN) {
      return 'West Building Gateway';
    }
    if (x < WEST_GW_MIN) {
      return 'West Outer Square';
    }
    if (x > CENTER_SQUARE_MAX && x <= EAST_GW_MAX) {
      return 'East Building Gateway';
    }
    if (x > EAST_GW_MAX) {
      return 'East Outer Square';
    }
  }

  const distToHub = Math.hypot(x - HUB_X, y - HUB_Y);
  if (distToHub < 1280) return 'Royal Courtyard';
  if (x < 10800 && y < 10800) return 'Ember Caldera';
  if (x >= 10800 && x < 19200 && y < 11800) return 'Skycrown High Mountains';
  if (x >= 19200 && y < 11400) return 'Frostpeak Glade';
  if (x < 10600 && y >= 10800 && y < 18600) return 'Redrock Grand Canyon';
  if (x < 11600 && y >= 18600) return 'Blossom Bazaar';
  if (x >= 11600 && x < 20200 && y >= 18800) return 'Sunfire Scorched Desert';
  if (x >= 20200 && y >= 18200) return 'Starlight Crystal Ruins';
  if (x >= 16200 && y >= 11400 && y < 18200) return 'Emerald Whispering Hills';
  return 'Sunmeadow Grasslands';
}

export function createPlazaTerrainCanvas(): HTMLCanvasElement {
  const scale = 0.16; // 27440x27440 -> 4390x4390 (~77MB RGBA, sharp & GPU-safe)
  const w = Math.floor(CITADEL_WORLD_SPAN * scale);
  const h = Math.floor(CITADEL_WORLD_SPAN * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(-CITADEL_WORLD_MIN, -CITADEL_WORLD_MIN);

  const centerSize = CENTER_SQUARE_MAX - CENTER_SQUARE_MIN; // 21,600
  const wingSpan = WING_MAX - WING_MIN; // 2,000

  let rngSeed = 4201337;
  const rand = () => {
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };

  // 0. Abyssal Chasm Shadow & Cliff Drop beneath the 20-vertex Citadel Cross
  ctx.save();
  ctx.translate(45, 55);
  traceCitadelPerimeterPath(ctx);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fill();
  ctx.restore();

  // Clip interior textures cleanly inside the Citadel Cross silhouette
  ctx.save();
  traceCitadelPerimeterPath(ctx);
  ctx.clip();

  // 1. Four Outer Squares Sticked Flush Against the Outside of the 4 Building Gateway Layers
  const outerSideSquares = [
    { x: WING_MIN, y: OUTER_CITADEL_MIN, w: wingSpan, h: NORTH_GW_MIN - OUTER_CITADEL_MIN, gradA: '#0F172A', gradB: '#1E293B', accent: '#38BDF8' }, // North
    { x: EAST_GW_MAX, y: WING_MIN, w: OUTER_CITADEL_MAX - EAST_GW_MAX, h: wingSpan, gradA: '#1F1410', gradB: '#2E1A12', accent: '#FB923C' }, // East
    { x: WING_MIN, y: SOUTH_GW_MAX, w: wingSpan, h: OUTER_CITADEL_MAX - SOUTH_GW_MAX, gradA: '#241021', gradB: '#1E1B4B', accent: '#F472B6' }, // South
    { x: OUTER_CITADEL_MIN, y: WING_MIN, w: WEST_GW_MIN - OUTER_CITADEL_MIN, h: wingSpan, gradA: '#181336', gradB: '#0F172A', accent: '#C084FC' }, // West
  ];

  for (const sq of outerSideSquares) {
    const g = ctx.createLinearGradient(sq.x, sq.y, sq.x + sq.w, sq.y + sq.h);
    g.addColorStop(0, sq.gradA);
    g.addColorStop(1, sq.gradB);
    ctx.fillStyle = g;
    ctx.fillRect(sq.x, sq.y, sq.w, sq.h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 3;
    for (let gx = sq.x + 110; gx < sq.x + sq.w; gx += 110) {
      ctx.beginPath();
      ctx.moveTo(gx, sq.y);
      ctx.lineTo(gx, sq.y + sq.h);
      ctx.stroke();
    }
    for (let gy = sq.y + 110; gy < sq.y + sq.h; gy += 110) {
      ctx.beginPath();
      ctx.moveTo(sq.x, gy);
      ctx.lineTo(sq.x + sq.w, gy);
      ctx.stroke();
    }

    const cx = sq.x + sq.w / 2;
    const cy = sq.y + sq.h / 2;
    ctx.strokeStyle = sq.accent;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 310, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(cx, cy, 165, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = sq.accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 2. Four 720px Building Gateway Layers BETWEEN the Giant Biome Square and the 4 Outer Squares
  const gatewayLayers = [
    { x: WING_MIN, y: NORTH_GW_MIN, w: wingSpan, h: GATEWAY_THICKNESS, rim: '#38BDF8', horiz: true },
    { x: CENTER_SQUARE_MAX, y: WING_MIN, w: GATEWAY_THICKNESS, h: wingSpan, rim: '#FB923C', horiz: false },
    { x: WING_MIN, y: CENTER_SQUARE_MAX, w: wingSpan, h: GATEWAY_THICKNESS, rim: '#F472B6', horiz: true },
    { x: WEST_GW_MIN, y: WING_MIN, w: GATEWAY_THICKNESS, h: wingSpan, rim: '#C084FC', horiz: false },
  ];

  for (const gw of gatewayLayers) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(gw.x, gw.y, gw.w, gw.h);

    ctx.fillStyle = '#8B7961';
    ctx.fillRect(gw.x + 14, gw.y + 14, gw.w - 28, gw.h - 28);

    ctx.fillStyle = '#3F6E4A';
    if (gw.horiz) {
      ctx.fillRect(gw.x + 28, gw.y + 24, gw.w - 56, 78);
      ctx.fillRect(gw.x + 28, gw.y + gw.h - 102, gw.w - 56, 78);
    } else {
      ctx.fillRect(gw.x + 24, gw.y + 28, 78, gw.h - 56);
      ctx.fillRect(gw.x + gw.w - 102, gw.y + 28, 78, gw.h - 56);
    }

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 4;
    for (let px = gw.x + 120; px < gw.x + gw.w; px += 120) {
      ctx.beginPath();
      ctx.moveTo(px, gw.y);
      ctx.lineTo(px, gw.y + gw.h);
      ctx.stroke();
    }
    for (let py = gw.y + 120; py < gw.y + gw.h; py += 120) {
      ctx.beginPath();
      ctx.moveTo(gw.x, py);
      ctx.lineTo(gw.x + gw.w, py);
      ctx.stroke();
    }

    ctx.strokeStyle = gw.rim;
    ctx.lineWidth = 8;
    ctx.strokeRect(gw.x + 6, gw.y + 6, gw.w - 12, gw.h - 12);
  }

  // Grand Center Axis Boulevards running from Royal Courtyard -> Gateways -> 4 Outer Squares
  const axisBoulevards: Array<[number, number, number, number]> = [
    [HUB_X, CENTER_SQUARE_MIN, HUB_X, OUTER_CITADEL_MIN + 1000],
    [HUB_X, CENTER_SQUARE_MAX, HUB_X, OUTER_CITADEL_MAX - 1000],
    [CENTER_SQUARE_MIN, HUB_Y, OUTER_CITADEL_MIN + 1000, HUB_Y],
    [CENTER_SQUARE_MAX, HUB_Y, OUTER_CITADEL_MAX - 1000, HUB_Y],
  ];
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#9C8A70';
  ctx.lineWidth = 145;
  for (const [x1, y1, x2, y2] of axisBoulevards) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#E2D4BC';
  ctx.lineWidth = 104;
  for (const [x1, y1, x2, y2] of axisBoulevards) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // 3. GIANT 21,600x21,600 MIDDLE BIOME EXPANSE (4200..25800 x 4200..25800)
  ctx.save();
  ctx.beginPath();
  ctx.rect(CENTER_SQUARE_MIN, CENTER_SQUARE_MIN, centerSize, centerSize);
  ctx.clip();

  // A) Base Sunmeadow Grasslands Turf across the entire middle square
  const baseGrad = ctx.createRadialGradient(HUB_X, HUB_Y, 800, HUB_X, HUB_Y, 15200);
  baseGrad.addColorStop(0, '#62B86E');
  baseGrad.addColorStop(0.45, '#52A35C');
  baseGrad.addColorStop(1, '#3E8248');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(CENTER_SQUARE_MIN, CENTER_SQUARE_MIN, centerSize, centerSize);

  // Soft sunlit meadow patches & clover swales across Sunmeadow Grasslands
  for (let i = 0; i < 95; i++) {
    const gx = 9800 + rand() * 8200;
    const gy = 10800 + rand() * 8400;
    const rx = 280 + rand() * 480;
    const ry = 180 + rand() * 320;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 239, 172, 0.16)' : 'rgba(190, 242, 100, 0.13)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // B) EMERALD WHISPERING HILLS (East-Center: 16200..25800 x 11400..18600)
  const hillsGrad = ctx.createRadialGradient(20400, 14900, 400, 20400, 14900, 5600);
  hillsGrad.addColorStop(0, '#2E7D5B');
  hillsGrad.addColorStop(0.65, '#3A9466');
  hillsGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = hillsGrad;
  ctx.fillRect(15600, 10600, 10400, 8600);

  // Soft Walkable Foothill Slopes under the steep 2.5D Emerald Hill Cliffs (cliffs themselves draw live 3D in renderLobbyWorld)
  const hillMounds = [
    { x: 18400, y: 12900, rx: 920, ry: 620 },
    { x: 21400, y: 12600, rx: 1080, ry: 720 },
    { x: 23800, y: 14600, rx: 980, ry: 690 },
    { x: 19600, y: 16400, rx: 1120, ry: 740 },
    { x: 22600, y: 16800, rx: 880, ry: 580 },
    { x: 17400, y: 14600, rx: 720, ry: 510 },
    { x: 24500, y: 12400, rx: 840, ry: 600 },
  ];
  for (const hm of hillMounds) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.ellipse(hm.x + 30, hm.y + 36, hm.rx, hm.ry, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#276749';
    ctx.beginPath();
    ctx.ellipse(hm.x, hm.y, hm.rx * 0.94, hm.ry * 0.94, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38A169';
    ctx.beginPath();
    ctx.ellipse(hm.x - 16, hm.y - 18, hm.rx * 0.72, hm.ry * 0.72, 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sparkling Hilltop Waterfall Brook flowing through Emerald Hills
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 110;
  ctx.beginPath();
  ctx.moveTo(24600, 12200);
  ctx.bezierCurveTo(22200, 13400, 20400, 15200, 17400, 16600);
  ctx.stroke();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 42;
  ctx.beginPath();
  ctx.moveTo(24600, 12200);
  ctx.bezierCurveTo(22200, 13400, 20400, 15200, 17400, 16600);
  ctx.stroke();
  ctx.restore();

  // C) SKYCROWN HIGH MOUNTAINS (North Alpine Range: 10200..19600 x 4200..11900)
  const mtnGrad = ctx.createRadialGradient(15000, 7400, 600, 15000, 8200, 6200);
  mtnGrad.addColorStop(0, '#475569');
  mtnGrad.addColorStop(0.55, '#64748B');
  mtnGrad.addColorStop(0.84, 'rgba(100, 116, 139, 0.65)');
  mtnGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = mtnGrad;
  ctx.fillRect(10000, CENTER_SQUARE_MIN, 10200, 8200);

  // Alpine Valley Glacial Tarn Lakes
  for (const lake of [
    { x: 12800, y: 8600, rx: 420, ry: 250, rot: -0.25 },
    { x: 17900, y: 9400, rx: 380, ry: 220, rot: 0.3 },
  ]) {
    ctx.save();
    ctx.translate(lake.x, lake.y);
    ctx.rotate(lake.rot);
    ctx.fillStyle = '#0284C7';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.ellipse(0, 0, lake.rx, lake.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(-35, -25, lake.rx * 0.65, lake.ry * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft Scree / Alpine Shadow Footprints beneath the 3D Snow-Capped Mountain Peaks
  for (const f of ELEVATED_TERRAIN_FEATURES) {
    if (f.kind !== 'snow_mountain') continue;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(f.x + 85, f.y + 70, f.rx * 1.24, f.ry * 1.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(51, 65, 85, 0.55)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, f.rx * 1.16, f.ry * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // D) REDROCK GRAND CANYON (West Center: 4200..10800 x 10600..18800)
  const canyonGrad = ctx.createRadialGradient(7300, 14800, 500, 7300, 14800, 4900);
  canyonGrad.addColorStop(0, '#9A3412');
  canyonGrad.addColorStop(0.55, '#C2410C');
  canyonGrad.addColorStop(0.84, 'rgba(217, 119, 6, 0.7)');
  canyonGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = canyonGrad;
  ctx.fillRect(CENTER_SQUARE_MIN, 10200, 7400, 9200);

  // Overhanging Canyon Gorge Rim Backdrop (crisp 3D canyon walls & river animate live in renderLobbyWorld!)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 660;
  ctx.beginPath();
  ctx.moveTo(5200, 10800);
  ctx.bezierCurveTo(6400, 12800, 4900, 15200, 7100, 17800);
  ctx.stroke();
  ctx.strokeStyle = '#291509';
  ctx.lineWidth = 530;
  ctx.beginPath();
  ctx.moveTo(5200, 10800);
  ctx.bezierCurveTo(6400, 12800, 4900, 15200, 7100, 17800);
  ctx.stroke();
  ctx.restore();

  // E) SUNFIRE SCORCHED DESERT (South Center: 11400..20400 x 18400..25800)
  const desertGrad = ctx.createRadialGradient(15800, 22400, 600, 15800, 22200, 5600);
  desertGrad.addColorStop(0, '#F59E0B');
  desertGrad.addColorStop(0.55, '#FBBF24');
  desertGrad.addColorStop(0.84, 'rgba(251, 191, 36, 0.72)');
  desertGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = desertGrad;
  ctx.fillRect(11200, 18200, 9600, 7600);

  // Sweeping Curved Golden Sand Dunes (Bright Sunlit Crest + Shaded Umber Slope)
  for (let i = 0; i < 42; i++) {
    const dx = 11800 + rand() * 8200;
    const dy = 19000 + rand() * 6400;
    const len = 460 + rand() * 520;
    const curve = 140 + rand() * 140;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(-0.35 + (rand() - 0.5) * 0.6);
    ctx.fillStyle = 'rgba(180, 83, 9, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.quadraticCurveTo(0, -curve, len / 2, 0);
    ctx.quadraticCurveTo(0, 75, -len / 2, 0);
    ctx.fill();

    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.quadraticCurveTo(0, -curve, len / 2, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Sunfire Desert Emerald Oasis Pools & Palm Canopies
  for (const oa of [
    { x: 13600, y: 21800, rx: 360, ry: 220 },
    { x: 18400, y: 23400, rx: 320, ry: 190 },
  ]) {
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.ellipse(oa.x, oa.y, oa.rx + 95, oa.ry + 75, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0EA5E9';
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(oa.x, oa.y, oa.rx, oa.ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Oasis Palm Trees around water
    for (let p = 0; p < 7; p++) {
      const pa = (p / 7) * Math.PI * 2;
      const px = oa.x + Math.cos(pa) * (oa.rx + 65);
      const py = oa.y + Math.sin(pa) * (oa.ry + 55);
      ctx.fillStyle = '#15803D';
      for (let f = 0; f < 5; f++) {
        const fa = (f / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(fa) * 32, py + Math.sin(fa) * 32, 34, 12, fa, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Desert Saguaro Cacti & Sandstone Spires
  for (let c = 0; c < 48; c++) {
    const cx = 12000 + rand() * 7800;
    const cy = 19400 + rand() * 5800;
    ctx.fillStyle = '#166534';
    ctx.strokeStyle = '#052E16';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 5, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  // F) NW BIOME: Ember Caldera (4200..10800 x 4200..10800)
  const emberGrad = ctx.createRadialGradient(7400, 7600, 600, 7500, 7700, 4800);
  emberGrad.addColorStop(0, '#3F2E2E');
  emberGrad.addColorStop(0.58, '#573B36');
  emberGrad.addColorStop(0.84, 'rgba(87, 68, 56, 0.55)');
  emberGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = emberGrad;
  ctx.fillRect(CENTER_SQUARE_MIN, CENTER_SQUARE_MIN, 7000, 7000);

  // Basalt rocks scattered across Ember Caldera (sunken 3D Lava Calderas draw crisp live in renderLobbyWorld)
  ctx.fillStyle = '#292524';
  for (let i = 0; i < 36; i++) {
    const rx = 4600 + rand() * 5800;
    const ry = 4600 + rand() * 5800;
    const rr = 42 + rand() * 54;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // G) NE BIOME: Frostpeak Glade (19200..25800 x 4200..11400)
  const frostGrad = ctx.createRadialGradient(22600, 7800, 600, 22400, 7900, 5000);
  frostGrad.addColorStop(0, '#E0F2FE');
  frostGrad.addColorStop(0.55, '#BAE6FD');
  frostGrad.addColorStop(0.84, 'rgba(186, 230, 253, 0.5)');
  frostGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = frostGrad;
  ctx.fillRect(18600, CENTER_SQUARE_MIN, 7400, 7600);

  for (const pond of [
    { x: 23600, y: 6200, rx: 580, ry: 340, rot: -0.22 },
    { x: 20800, y: 9200, rx: 510, ry: 300, rot: 0.18 },
    { x: 24400, y: 10200, rx: 410, ry: 260, rot: -0.1 },
  ]) {
    ctx.save();
    ctx.translate(pond.x, pond.y);
    ctx.rotate(pond.rot);
    ctx.fillStyle = '#7DD3FC';
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.ellipse(0, 0, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-pond.rx * 0.55, -55);
    ctx.lineTo(-80, 55);
    ctx.lineTo(pond.rx * 0.35, -45);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 42; i++) {
    const px = 19400 + rand() * 6000;
    const py = 4600 + rand() * 6200;
    ctx.fillStyle = '#1E3A5F';
    ctx.beginPath();
    ctx.arc(px, py, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.arc(px - 8, py - 8, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  // H) SW BIOME: Blossom Bazaar (4200..11600 x 18600..25800)
  const sakuraGrad = ctx.createRadialGradient(8000, 22200, 600, 8200, 22000, 5200);
  sakuraGrad.addColorStop(0, '#78B06E');
  sakuraGrad.addColorStop(0.6, '#5D9E5F');
  sakuraGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = sakuraGrad;
  ctx.fillRect(CENTER_SQUARE_MIN, 18200, 7800, 7800);

  for (let i = 0; i < 36; i++) {
    const sx = 4600 + rand() * 6600;
    const sy = 19000 + rand() * 6400;
    ctx.fillStyle = 'rgba(249, 168, 212, 0.38)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 220, 130, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 38; i++) {
    const tx = 4600 + rand() * 6600;
    const ty = 19000 + rand() * 6400;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath();
    ctx.arc(tx + 18, ty + 20, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(tx, ty, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FBCFE8';
    ctx.beginPath();
    ctx.arc(tx - 18, ty - 18, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  // I) SE BIOME: Starlight Crystal Ruins (20200..25800 x 18200..25800)
  const ruinsGrad = ctx.createRadialGradient(23000, 22000, 500, 22800, 21800, 5000);
  ruinsGrad.addColorStop(0, '#312E5B');
  ruinsGrad.addColorStop(0.58, '#3B426E');
  ruinsGrad.addColorStop(0.86, 'rgba(59, 66, 110, 0.5)');
  ruinsGrad.addColorStop(1, 'rgba(82, 163, 92, 0)');
  ctx.fillStyle = ruinsGrad;
  ctx.fillRect(19600, 17800, 6400, 8200);

  ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(22400, 21400, 740, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(23800, 19400, 520, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(21400, 24000, 420, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 32; i++) {
    const cx = 20400 + rand() * 5000;
    const cy = 18600 + rand() * 6600;
    ctx.fillStyle = '#A855F7';
    ctx.strokeStyle = '#E9D5FF';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 82);
    ctx.lineTo(cx + 46, cy - 14);
    ctx.lineTo(cx + 28, cy + 62);
    ctx.lineTo(cx - 42, cy + 54);
    ctx.lineTo(cx - 56, cy - 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // J) Sunmeadow Grasslands Oak Groves & Wildflowers (central grassy ring 9600..18600)
  for (let i = 0; i < 65; i++) {
    const fx = 10400 + rand() * 7200;
    const fy = 11800 + rand() * 6800;
    if (Math.hypot(fx - HUB_X, fy - HUB_Y) < 1200) continue;
    if (fx > 16200 && fy < 18200) continue;
    ctx.fillStyle = i % 3 === 0 ? '#15803D' : i % 3 === 1 ? '#16A34A' : '#22C55E';
    ctx.beginPath();
    ctx.arc(fx, fy, 68 + rand() * 34, 0, Math.PI * 2);
    ctx.fill();
    // Wildflower dots nearby
    ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#F472B6';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(fx + (rand() - 0.5) * 260, fy + (rand() - 0.5) * 260, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cobblestone Grand Highways linking Royal Courtyard (15000, 15000) to all Biome Arenas
  const roadSegments: Array<[number, number, number, number]> = [
    [HUB_X, HUB_Y, 13200, 13400], // Hub -> Sunmeadow Grasslands / Hatchery Shortcut
    [HUB_X, HUB_Y, 16800, 13400], // Hub -> Emerald Hills / Training Shortcut
    [HUB_X, HUB_Y, 15000, 11400], // Hub -> Skycrown Mountain Pass (Flame Hopper)
    [15000, 11400, 16800, 7600],  // High Mountain Pass -> Frostglide Slalom
    [HUB_X, HUB_Y, 7800, 7400],   // Hub -> Battle Colosseum (Ember Caldera)
    [7800, 7400, 5800, 9200],     // Battle -> Fireball Blitz
    [HUB_X, HUB_Y, 8400, 12600],  // Hub -> Redrock Grand Canyon (Lava Leap)
    [16800, 7600, 22200, 7400],   // High Mountains -> Sky Ring Dash (Frostpeak Glade)
    [22200, 7400, 24000, 9300],   // Rings -> Cloud Seek
    [HUB_X, HUB_Y, 12200, 17400], // Hub -> Crown Tag (Grasslands)
    [12200, 17400, 8600, 20400],  // Crown Tag -> Dressing Boutique (Blossom Bazaar)
    [8600, 20400, 10200, 22100],  // Dressing -> Dragon Scale Shop
    [HUB_X, HUB_Y, 15800, 22200], // Hub -> Sunfire Desert (Coin Shower)
    [HUB_X, HUB_Y, 22400, 21400], // Hub -> Starlight Crystal Ruins (Gem Rush)
    [22400, 21400, 23800, 19400], // Gem Rush -> Elder Siege Raid
  ];

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#A8967A';
  ctx.lineWidth = 148;
  for (const [x1, y1, x2, y2] of roadSegments) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#D8C7AE';
  ctx.lineWidth = 108;
  for (const [x1, y1, x2, y2] of roadSegments) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Central Royal Courtyard Marble Plaza Ring
  ctx.fillStyle = '#C9B79C';
  ctx.strokeStyle = '#9C8A70';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(HUB_X, HUB_Y, 760, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Courtyard Hedges around Inner Plaza
  ctx.fillStyle = '#166534';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const hx = HUB_X + Math.cos(a) * 820;
    const hy = HUB_Y + Math.sin(a) * 820;
    ctx.beginPath();
    ctx.arc(hx, hy, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end Center Square clip
  ctx.restore(); // end Citadel Cross clip

  // Warm sandstone trim between Center Biome Square & Building Gateways
  ctx.strokeStyle = '#D6C3A5';
  ctx.lineWidth = 22;
  ctx.strokeRect(CENTER_SQUARE_MIN, CENTER_SQUARE_MIN, centerSize, centerSize);

  // 4. Solid Surrounding Fortress Perimeter Wall enclosing the entire Citadel Cross!
  ctx.save();
  ctx.lineJoin = 'miter';
  traceCitadelPerimeterPath(ctx, 0);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 84;
  ctx.stroke();

  traceCitadelPerimeterPath(ctx, 0);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 56;
  ctx.stroke();

  traceCitadelPerimeterPath(ctx, 20);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 12;
  ctx.stroke();

  const wallSegments: Array<[number, number, number, number]> = [
    [CENTER_SQUARE_MIN, CENTER_SQUARE_MIN, WING_MIN, CENTER_SQUARE_MIN],
    [WING_MIN, CENTER_SQUARE_MIN, WING_MIN, OUTER_CITADEL_MIN],
    [WING_MIN, OUTER_CITADEL_MIN, WING_MAX, OUTER_CITADEL_MIN],
    [WING_MAX, OUTER_CITADEL_MIN, WING_MAX, CENTER_SQUARE_MIN],
    [WING_MAX, CENTER_SQUARE_MIN, CENTER_SQUARE_MAX, CENTER_SQUARE_MIN],
    [CENTER_SQUARE_MAX, CENTER_SQUARE_MIN, CENTER_SQUARE_MAX, WING_MIN],
    [CENTER_SQUARE_MAX, WING_MIN, OUTER_CITADEL_MAX, WING_MIN],
    [OUTER_CITADEL_MAX, WING_MIN, OUTER_CITADEL_MAX, WING_MAX],
    [OUTER_CITADEL_MAX, WING_MAX, CENTER_SQUARE_MAX, WING_MAX],
    [CENTER_SQUARE_MAX, WING_MAX, CENTER_SQUARE_MAX, CENTER_SQUARE_MAX],
    [CENTER_SQUARE_MAX, CENTER_SQUARE_MAX, WING_MAX, CENTER_SQUARE_MAX],
    [WING_MAX, CENTER_SQUARE_MAX, WING_MAX, OUTER_CITADEL_MAX],
    [WING_MAX, OUTER_CITADEL_MAX, WING_MIN, OUTER_CITADEL_MAX],
    [WING_MIN, OUTER_CITADEL_MAX, WING_MIN, CENTER_SQUARE_MAX],
    [WING_MIN, CENTER_SQUARE_MAX, CENTER_SQUARE_MIN, CENTER_SQUARE_MAX],
    [CENTER_SQUARE_MIN, CENTER_SQUARE_MAX, CENTER_SQUARE_MIN, WING_MAX],
    [CENTER_SQUARE_MIN, WING_MAX, OUTER_CITADEL_MIN, WING_MAX],
    [OUTER_CITADEL_MIN, WING_MAX, OUTER_CITADEL_MIN, WING_MIN],
    [OUTER_CITADEL_MIN, WING_MIN, CENTER_SQUARE_MIN, WING_MIN],
    [CENTER_SQUARE_MIN, WING_MIN, CENTER_SQUARE_MIN, CENTER_SQUARE_MIN],
  ];
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  for (const [x1, y1, x2, y2] of wallSegments) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(2, Math.floor(len / 340));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx = x1 + (x2 - x1) * t;
      const by = y1 + (y2 - y1) * t;
      ctx.fillRect(bx - 24, by - 24, 48, 48);
      ctx.strokeRect(bx - 24, by - 24, 48, 48);
    }
  }

  const bastionPts: Array<[number, number]> = [
    [CENTER_SQUARE_MIN, CENTER_SQUARE_MIN],
    [CENTER_SQUARE_MAX, CENTER_SQUARE_MIN],
    [CENTER_SQUARE_MIN, CENTER_SQUARE_MAX],
    [CENTER_SQUARE_MAX, CENTER_SQUARE_MAX],
    [WING_MIN, CENTER_SQUARE_MIN],
    [WING_MAX, CENTER_SQUARE_MIN],
    [CENTER_SQUARE_MIN, WING_MIN],
    [CENTER_SQUARE_MAX, WING_MIN],
    [CENTER_SQUARE_MIN, WING_MAX],
    [CENTER_SQUARE_MAX, WING_MAX],
    [WING_MIN, CENTER_SQUARE_MAX],
    [WING_MAX, CENTER_SQUARE_MAX],
  ];
  for (const [tx, ty] of bastionPts) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(tx, ty, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}

export function createPlazaSparkCoins(): PlazaScalePickup[] {
  const pickups: PlazaScalePickup[] = [];
  // Inner Fountain Ring: 16 scales
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const dist = i % 2 === 0 ? 340 : 620;
    pickups.push({
      id: `scale-hub-${i}`,
      x: HUB_X + Math.cos(angle) * dist,
      y: HUB_Y + Math.sin(angle) * dist * 0.85,
      phase: i * 0.65,
      respawnTimer: 0,
    });
  }
  const biomeCenters = [
    { x: 7400, y: 7600, r: 950, n: 14 },     // Ember Caldera
    { x: 14900, y: 7400, r: 1200, n: 16 },   // Skycrown High Mountains
    { x: 22400, y: 7800, r: 950, n: 14 },    // Frostpeak Glade
    { x: 7400, y: 14400, r: 1100, n: 14 },   // Redrock Grand Canyon
    { x: 12400, y: 16200, r: 1050, n: 14 },  // Sunmeadow Grasslands
    { x: 20400, y: 14800, r: 1100, n: 14 },  // Emerald Whispering Hills
    { x: 8800, y: 21400, r: 950, n: 14 },    // Blossom Bazaar
    { x: 15800, y: 22200, r: 1200, n: 16 },  // Sunfire Scorched Desert
    { x: 22800, y: 21400, r: 950, n: 14 },   // Starlight Crystal Ruins
    { x: HUB_X, y: OUTER_CITADEL_MIN + 950, r: 320, n: 6 }, // North Outer Square
    { x: OUTER_CITADEL_MAX - 950, y: HUB_Y, r: 320, n: 6 }, // East Outer Square
    { x: HUB_X, y: OUTER_CITADEL_MAX - 950, r: 320, n: 6 }, // South Outer Square
    { x: OUTER_CITADEL_MIN + 950, y: HUB_Y, r: 320, n: 6 }, // West Outer Square
  ];
  let idx = 0;
  for (const bc of biomeCenters) {
    for (let k = 0; k < bc.n; k++) {
      const a = (k / bc.n) * Math.PI * 2;
      const dist = bc.r * (0.45 + ((k % 3) * 0.28));
      const rawPt = clampToCitadelCross(bc.x + Math.cos(a) * dist, bc.y + Math.sin(a) * dist, 110);
      const solved = solveTerrainElevation(rawPt.x, rawPt.y, 40);
      const pt = solved.blocked ? { x: solved.exitX, y: solved.exitY } : rawPt;
      pickups.push({
        id: `scale-b-${idx++}`,
        x: pt.x,
        y: pt.y,
        phase: idx * 0.5,
        respawnTimer: 0,
      });
    }
  }

  // High-Altitude SKY SCALES perched atop Snowy Peaks, Sandstone Mesas, Hill Cliffs & Crystal Spires!
  for (const feat of ELEVATED_TERRAIN_FEATURES) {
    if (feat.kind === 'volcanic_crater') continue;
    pickups.push({
      id: `scale-sky-${feat.id}`,
      x: feat.x,
      y: feat.y,
      phase: pickups.length * 0.4,
      respawnTimer: 0,
      altitude: feat.height,
      bonus: 10,
    });
  }
  return pickups;
}

const GUARD_TITLES = [
  'Capt. Ironscale',
  'Vanguard Thorne',
  'Sentinel Kael',
  'Warden Brask',
];

export const GUARD_PATROL_WAYPOINTS: Array<{ x: number; y: number; label: string }> = [
  { x: HUB_X, y: HUB_Y - 760, label: 'North Courtyard Gate' },
  { x: HUB_X + 680, y: HUB_Y - 520, label: 'North-East Hills Approach' },
  { x: HUB_X + 860, y: HUB_Y, label: 'East Courtyard Path' },
  { x: HUB_X + 680, y: HUB_Y + 520, label: 'South-East Ruins Path' },
  { x: HUB_X, y: HUB_Y + 760, label: 'South Courtyard Gate' },
  { x: HUB_X - 680, y: HUB_Y + 520, label: 'South-West Bazaar Path' },
  { x: HUB_X - 860, y: HUB_Y, label: 'West Canyon Approach' },
  { x: HUB_X - 680, y: HUB_Y - 520, label: 'North-West Caldera Path' },
];

export function createInitialLobbyGuards(): LobbyGuardSoldier[] {
  const titles = ['Captain Thorne', 'Warden Garrick', 'Officer Hal', 'Sentinel Drake'];
  return titles.map((name, idx) => {
    const wpIdx = (idx * 2) % GUARD_PATROL_WAYPOINTS.length;
    const wp = GUARD_PATROL_WAYPOINTS[wpIdx];
    return {
      id: `guard-init-${idx}`,
      name,
      x: wp.x,
      y: wp.y,
      angle: (idx * Math.PI) / 2,
      speed: 105,
      radius: 26,
      hp: 280,
      maxHp: 280,
      armor: 0.35,
      attackCooldown: 0,
      hitFlash: 0,
      swingPhase: 0,
      shieldColor: '#64748B',
      patrolWaypointIndex: wpIdx,
      patrolWaitTimer: 0,
      wingPhase: (idx * Math.PI) / 2,
    };
  });
}

export function resolveGuardPromptPayFine(lobby: LobbyWorldState) {
  const fine = lobby.guardFineAmount ?? 15;
  lobby.guardPromptActive = false;
  lobby.guardState = 'idle';
  lobby.guardResponseTimer = 0;
  lobby.bountyLevel = 0;
  lobby.wantedTimer = 0;
  lobby.hadGuardBattle = false;
  lobby.guardHitGraceTimer = 3.2;
  lobby.player.hp = Math.min(lobby.player.maxHp ?? 120, (lobby.player.hp ?? 120) + 35);
  lobby.captureNotice = `Paid fine (-${fine} Scales). Royal Guards returned to patrol.`;
  lobby.captureNoticeTimer = 4.0;
  lobby.playerSpeechBubble = `Paid the ${fine} Scales fine...`;
  lobby.playerSpeechTimer = 3.2;
  pushFloatingText(lobby, lobby.player.x, lobby.player.y - lobby.player.radius - 24, `FINE PAID -${fine} Scales`, '#34D399', 1.12);
  soundFX.playCoin();
  lobby.onPeacefulFine?.(fine);
  // Reset guard patrol waypoints cleanly
  const wpList = GUARD_PATROL_WAYPOINTS;
  for (const g of lobby.guards) {
    let nearestWp = 0;
    let minD = Infinity;
    wpList.forEach((wp, idx) => {
      const d = Math.hypot(wp.x - g.x, wp.y - g.y);
      if (d < minD) {
        minD = d;
        nearestWp = idx;
      }
    });
    g.patrolWaypointIndex = nearestWp;
    g.venomTimer = 0;
  }
}

export function resolveGuardPromptDecline(lobby: LobbyWorldState) {
  lobby.guardPromptActive = false;
  lobby.guardState = 'hostile';
  lobby.guardHitGraceTimer = 0;
  lobby.playerGuardInvuln = 0.6;
  lobby.player.hp = lobby.player.maxHp ?? 120;
  lobby.wantedTimer = 120;
  lobby.hadGuardBattle = true;
  lobby.captureNotice = `Fine declined! Defeat all ${lobby.guards.length} Royal Guards to be safe—if you lose, you go to Dragon Prison!`;
  lobby.captureNoticeTimer = 5.5;
  lobby.playerSpeechBubble = `I'm NOT paying! Bring it on!`;
  lobby.playerSpeechTimer = 3.2;
  lobby.guards.forEach((g, idx) => {
    g.attackCooldown = 0.75 + idx * 0.28;
    g.hp = g.maxHp;
    g.venomTimer = 0;
    g.venomTickAccum = 0;
  });
  pushFloatingText(lobby, lobby.player.x, lobby.player.y - lobby.player.radius - 26, 'GUARDS ATTACKING · FIGHT BACK!', '#EF4444', 1.18);
  soundFX.playGuardAlert();
}

function applyGuardDamage(
  lobby: LobbyWorldState,
  g: LobbyGuardSoldier,
  dmg: number,
  label: string,
  color: string,
  applyVenom = false
) {
  const idx = lobby.guards.indexOf(g);
  if (idx === -1) return;
  g.hp = Math.max(0, g.hp - dmg);
  g.hitFlash = 0.3;
  if (applyVenom) {
    g.venomTimer = 3.5;
    g.venomTickAccum = 0;
  }
  const kbAng = Math.atan2(g.y - lobby.player.y, g.x - lobby.player.x);
  const pushed = clampToCitadelCross(
    g.x + Math.cos(kbAng) * 28,
    g.y + Math.sin(kbAng) * 28,
    Math.max(46, g.radius + 14)
  );
  g.x = pushed.x;
  g.y = pushed.y;
  pushFloatingText(lobby, g.x, g.y - g.radius - 16, `-${dmg} ${label}`, color, 1.02);

  if (g.hp <= 0) {
    defeatGuard(lobby, idx);
    if (lobby.guards.length === 0) {
      lobby.guardState = 'safe';
      lobby.guardPromptActive = false;
      lobby.bountyLevel = 0;
      lobby.wantedTimer = 0;
      lobby.hadGuardBattle = false;
      lobby.captureNotice = 'All Royal Guards defeated! No more guards left—you are completely safe!';
      lobby.captureNoticeTimer = 6.0;
      lobby.playerSpeechBubble = 'Victory! No more guards—I am safe!';
      lobby.playerSpeechTimer = 4.2;
      pushFloatingText(
        lobby,
        lobby.player.x,
        lobby.player.y - lobby.player.radius - 32,
        'SAFE! ALL GUARDS DEFEATED!',
        '#34D399',
        1.25
      );
    }
  }
}

function handlePlayerAttackGuard(
  lobby: LobbyWorldState,
  g: LobbyGuardSoldier,
  attackKind: 'roar' | 'flame' | 'ram' | 'tail'
) {
  const state = lobby.guardState ?? 'idle';
  if (state === 'prompt') return;

  // When the player DECLINED the fine, guards are hostile and take real combat damage!
  if (state === 'hostile') {
    if (attackKind === 'flame') {
      const hasVenom = (g.venomTimer ?? 0) > 0;
      if (hasVenom) {
        g.venomTimer = 0;
        soundFX.playChest();
        for (let k = 0; k < 10 && lobby.ambientParticles.length < 150; k++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 110;
          lobby.ambientParticles.push({
            x: g.x,
            y: g.y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: 3 + Math.random() * 3,
            color: k % 2 === 0 ? '#E879F9' : '#FB923C',
            alpha: 0.95,
            life: 0.45,
            maxLife: 0.45,
          });
        }
      }
      applyGuardDamage(
        lobby,
        g,
        hasVenom ? 74 : 48,
        hasVenom ? 'IGNITE!' : 'FIRE',
        hasVenom ? '#E879F9' : '#FB923C'
      );
    } else if (attackKind === 'roar') {
      applyGuardDamage(lobby, g, 36, 'ROAR', '#38BDF8');
    } else if (attackKind === 'tail') {
      applyGuardDamage(lobby, g, 30, 'VENOM', '#4ADE80', true);
    }
    return;
  }

  if ((lobby.guardHitGraceTimer ?? 0) > 0) return;

  g.hitFlash = 0.35;
  lobby.guardHitGraceTimer = 2.0;
  lobby.guardFineAmount = Math.max(lobby.guardFineAmount ?? 0, 25);
  lobby.wantedTimer = 45;
  lobby.bountyLevel = Math.max(1, lobby.bountyLevel);

  if (state === 'idle' || state === 'safe') {
    lobby.guardState = 'dispatching';
    lobby.guardResponseTimer = 5.0;
    lobby.guardPromptReason = 'Assaulting a Royal Guard';
    lobby.captureNotice = 'Incident reported! Royal Guards arriving in 5s…';
    lobby.captureNoticeTimer = 5.2;
    lobby.playerSpeechBubble = 'Uh oh… guards arriving in 5 seconds!';
    lobby.playerSpeechTimer = 3.2;
    pushFloatingText(lobby, g.x, g.y - g.radius - 20, 'GUARDS IN 5s!', '#F59E0B', 1.15);
    soundFX.playGuardAlert();
  } else {
    lobby.guardPromptReason = 'Repeated assault on a Royal Guard';
    lobby.captureNotice = `Fine escalated to ${lobby.guardFineAmount} Scales!`;
    lobby.captureNoticeTimer = 3.2;
    pushFloatingText(lobby, g.x, g.y - g.radius - 20, `FINE ${lobby.guardFineAmount} SCALES!`, '#F59E0B', 1.05);
  }
}

function spawnArmoredGuards(lobby: LobbyWorldState, count: number) {
  const p = lobby.player;
  let added = 0;
  for (let i = 0; i < count && lobby.guards.length < 6; i++) {
    // Spawn guards charging out from the Royal Castle Gates / Throne entrance!
    const gateOffsetX = (Math.random() - 0.5) * 260;
    const gx = HUB_X + gateOffsetX;
    const gy = HUB_Y - 480 - Math.random() * 60;
    const maxHp = 240 + Math.min(120, lobby.bountyLevel * 35);
    const wpIdx = Math.floor(Math.random() * GUARD_PATROL_WAYPOINTS.length);
    lobby.guards.push({
      id: `guard-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: GUARD_TITLES[Math.floor(Math.random() * GUARD_TITLES.length)],
      x: gx,
      y: gy,
      angle: Math.atan2(p.y - gy, p.x - gx),
      speed: 130 + Math.min(40, lobby.bountyLevel * 10),
      radius: 26,
      hp: maxHp,
      maxHp,
      armor: 0.35,
      attackCooldown: 0,
      hitFlash: 0,
      swingPhase: 0,
      shieldColor: lobby.bountyLevel >= 2 ? '#F59E0B' : '#64748B',
      patrolWaypointIndex: wpIdx,
      patrolWaitTimer: 0,
      wingPhase: Math.random() * Math.PI * 2,
    });
    added++;

    for (let k = 0; k < 12; k++) {
      const pa = (k / 12) * Math.PI * 2;
      lobby.ambientParticles.push({
        x: gx,
        y: gy,
        vx: Math.cos(pa) * (140 + Math.random() * 90),
        vy: Math.sin(pa) * (140 + Math.random() * 90),
        r: 3 + Math.random() * 3,
        color: '#FB7185',
        alpha: 0.95,
        life: 0.7,
        maxLife: 0.7,
      });
    }
  }
  if (added > 0) {
    lobby.hadGuardBattle = true;
    soundFX.playGuardAlert();
    lobby.floatingTexts.push({
      x: p.x,
      y: p.y - p.radius - 30,
      text: `WANTED! ${added} ARMORED GUARDS DEPLOYED!`,
      color: '#FB7185',
      life: 1.8,
      maxLife: 1.8,
      scale: 1.12,
    });
  }
}

function escalateWanted(lobby: LobbyWorldState, aiAttacked: boolean) {
  const state = lobby.guardState ?? 'idle';
  // If all guards were already defeated, the player stays safe!
  if (state === 'safe' && lobby.guards.length === 0) return;

  lobby.wantedTimer = Math.max(lobby.wantedTimer, 45);
  lobby.bountyLevel = Math.min(4, Math.max(1, lobby.bountyLevel + (aiAttacked && state === 'idle' ? 1 : 0)));
  if (state === 'idle') {
    lobby.guardState = 'dispatching';
    lobby.guardResponseTimer = 5.0;
    lobby.guardFineAmount = lobby.guardFineAmount && lobby.guardFineAmount > 15 ? lobby.guardFineAmount : 15;
    lobby.guardPromptReason = 'Disturbing the peace in the Courtyard';
    lobby.captureNotice = 'Incident reported! Royal Guards arriving in 5s…';
    lobby.captureNoticeTimer = 5.2;
    soundFX.playGuardAlert();
  }
}

function pushFloatingText(
  lobby: LobbyWorldState,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1
) {
  lobby.floatingTexts.push({
    x,
    y,
    text,
    color,
    life: 1.15,
    maxLife: 1.15,
    scale,
  });
  if (lobby.floatingTexts.length > 45) {
    lobby.floatingTexts.shift();
  }
}

export const ROAR_CONE_HALF = 0.66;
export const ROAR_INNER_RING = 96;
export const FLAME_CONE_HALF = 0.56;
export const FLAME_INNER_RING = 24;

export function getRoarRange(radius: number): number {
  return Math.max(340, radius * 5.2);
}

export function getRoarOrigin(p: { x: number; y: number; angle: number; radius: number }) {
  return {
    x: p.x + Math.cos(p.angle) * (p.radius * 0.85),
    y: p.y + Math.sin(p.angle) * (p.radius * 0.85),
  };
}

export function getFlameRange(radius: number): number {
  return Math.max(210, radius * 3.6);
}

export function getFlameOrigin(p: { x: number; y: number; angle: number; radius: number }) {
  return {
    x: p.x + Math.cos(p.angle) * (p.radius * 0.95),
    y: p.y + Math.sin(p.angle) * (p.radius * 0.95),
  };
}

/** Exact circle-vs-cone (+ optional inner omnidirectional ring) overlap test matching drawEnergyBlasts */
export function isTargetInCone(
  ox: number,
  oy: number,
  coneAngle: number,
  coneHalf: number,
  range: number,
  innerRing: number,
  tx: number,
  ty: number,
  tr: number
): boolean {
  const dx = tx - ox;
  const dy = ty - oy;
  const dist = Math.hypot(dx, dy);
  if (innerRing > 0 && dist <= innerRing + tr) return true;
  if (dist > range + tr) return false;
  let angDiff = Math.atan2(dy, dx) - coneAngle;
  while (angDiff > Math.PI) angDiff -= Math.PI * 2;
  while (angDiff < -Math.PI) angDiff += Math.PI * 2;
  const angMargin = dist > 0.001 ? Math.asin(Math.min(1, tr / dist)) : Math.PI;
  return Math.abs(angDiff) <= coneHalf + angMargin;
}

function defeatAiDragon(lobby: LobbyWorldState, ai: LobbyAiDragon) {
  if (ai.creatureForm === 'egg' || (ai.defeatedTimer ?? 0) > 0) return;
  ai.hp = 0;
  ai.defeatedTimer = 6.0;
  ai.hurtRegenDelay = 0;
  ai.speed = 0;
  ai.isBoosting = false;
  ai.lobbyAction = 'none';
  ai.lobbyActionTimer = 0;
  ai.chaseTargetId = null;
  ai.speechBubble = null;
  ai.speechTimer = 0;
  ai.isTyping = false;
  ai.activeEmote = null;
  ai.activeEmoteTimer = 0;
  ai.flameTrailTimer = 0;
  ai.evadeTimer = 0;
  ai.score = Math.max(15, Math.round(ai.score * 0.75));
  ai.liveStatus = 'Defeated · Respawning...';

  if (lobby.hoveredDragonId === ai.id) {
    lobby.hoveredDragonId = null;
  }

  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2 + Math.random() * 0.2;
    const spd = 75 + Math.random() * 130;
    lobby.ambientParticles.push({
      x: ai.x,
      y: ai.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 3.5 + Math.random() * 3.5,
      color: k % 3 === 0 ? '#FEF08A' : k % 3 === 1 ? '#FB7185' : ai.palette.primary,
      alpha: 0.95,
      life: 0.8 + Math.random() * 0.25,
      maxLife: 0.9,
    });
  }
  pushFloatingText(lobby, ai.x, ai.y - ai.radius - 26, `${ai.name} DEFEATED! (0 HP)`, '#FB7185', 1.18);
  soundFX.playChest();
}

/** Player Roar (R) in Courtyard: exact snout-origin shockwave cone deals HP damage + gamble-steals scales */
export function triggerLobbyRoar(
  lobby: LobbyWorldState,
  onCollectScale: (amount: number) => void
) {
  const p = lobby.player;
  const origin = getRoarOrigin(p);
  const blastRange = getRoarRange(p.radius);

  lobby.energyBlasts.push({
    x: origin.x,
    y: origin.y,
    angle: p.angle,
    radius: 26,
    maxRadius: blastRange,
    color: '#38BDF8',
    life: 0.65,
    maxLife: 0.65,
    kind: 'roar',
    coneHalf: ROAR_CONE_HALF,
  });

  soundFX.playRoar();

  if ((p.roarCooldown ?? 0) > 0) return;
  p.roarCooldown = 2.6;

  let hitAnyDragon = false;
  let stoleFromDragon = false;

  // Hit Courtyard AI Dragons (exact match to drawn roar cone & inner shockwave ring)
  for (const ai of lobby.aiDragons) {
    if (ai.creatureForm === 'egg' || (ai.defeatedTimer ?? 0) > 0) continue;
    if (
      !isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        ROAR_CONE_HALF,
        blastRange,
        ROAR_INNER_RING,
        ai.x,
        ai.y,
        ai.radius
      )
    ) {
      continue;
    }

    hitAnyDragon = true;
    const push = 62;
    const pushedAi = clampToCitadelCross(
      ai.x + Math.cos(p.angle) * push,
      ai.y + Math.sin(p.angle) * push,
      Math.max(46, ai.radius + 16)
    );
    ai.x = pushedAi.x;
    ai.y = pushedAi.y;

    // Always deal Roar HP damage even if the target has zero scales left
    const roarDmg = 24;
    const maxHp = typeof ai.maxHp === 'number' ? ai.maxHp : ai.radius > 45 ? 160 : 110;
    ai.maxHp = maxHp;
    ai.hp = Math.max(0, (typeof ai.hp === 'number' ? ai.hp : maxHp) - roarDmg);
    ai.hurtRegenDelay = 4.0;
    ai.eatFlash = 0.38;

    const gambleScales = 35 + Math.floor(Math.random() * 30); // ~50 scales gamble
    const targetAvailable = Math.round(ai.score * 0.25) + 15;
    const stolen = Math.min(gambleScales, targetAvailable);

    if (stolen > 12) {
      onCollectScale(stolen);
      stoleFromDragon = true;
      ai.score = Math.max(0, ai.score - stolen);
    }

    if (ai.hp <= 0) {
      defeatAiDragon(lobby, ai);
    } else if (stolen > 12) {
      ai.activeEmote = '⚡';
      ai.activeEmoteTimer = 2.4;
      ai.lobbyAction = 'spin';
      ai.lobbyActionTimer = 1.1;
      ai.speechBubble = `GUARDS!! They roared -${roarDmg} HP & stole ${stolen} scales!`;
      ai.speechTimer = 3.6;
      pushFloatingText(
        lobby,
        ai.x,
        ai.y - ai.radius - 16,
        `-${roarDmg} HP (${Math.ceil(ai.hp)}/${maxHp}) · +${stolen} SCALES`,
        '#FDE047',
        1.02
      );
    } else {
      ai.activeEmote = '⚡';
      ai.activeEmoteTimer = 2.0;
      ai.speechBubble = `Ouch! -${roarDmg} HP (zero scales left!)`;
      ai.speechTimer = 3.0;
      pushFloatingText(
        lobby,
        ai.x,
        ai.y - ai.radius - 16,
        `-${roarDmg} HP ROAR (${Math.ceil(ai.hp)}/${maxHp})`,
        '#38BDF8',
        0.98
      );
    }
  }

  if (stoleFromDragon) {
    soundFX.playSteal();
    lobby.onChallengeEvent?.('roar_steal', 1);
  }
  if (hitAnyDragon) {
    escalateWanted(lobby, true);
  }

  // Hit Armored Guard Dragons (exact cone overlap)
  for (let i = lobby.guards.length - 1; i >= 0; i--) {
    const g = lobby.guards[i];
    if (
      !isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        ROAR_CONE_HALF,
        blastRange,
        ROAR_INNER_RING,
        g.x,
        g.y,
        g.radius
      )
    ) {
      continue;
    }
    const pushedGuard = clampToCitadelCross(
      g.x + Math.cos(p.angle) * 45,
      g.y + Math.sin(p.angle) * 45,
      Math.max(46, g.radius + 14)
    );
    g.x = pushedGuard.x;
    g.y = pushedGuard.y;
    handlePlayerAttackGuard(lobby, g, 'roar');
  }

  // Hit live Training / Armory sparring dummy inside building with [R] Roar!
  if (lobby.insideBuildingId === 'training' || lobby.insideBuildingId === 'armory') {
    const b = OUTER_EDGE_BUILDINGS.find((item) => item.id === lobby.insideBuildingId);
    if (
      b &&
      isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        ROAR_CONE_HALF,
        blastRange,
        ROAR_INNER_RING,
        b.x,
        b.y - 10,
        34
      )
    ) {
      const dmg = 45;
      lobby.trainingDummyFlash = 0.28;
      lobby.trainingDummyHp = Math.max(0, (lobby.trainingDummyHp ?? 100) - dmg);
      pushFloatingText(lobby, b.x, b.y - 45, `-${dmg} ROAR HIT!`, '#38BDF8', 1.05);
      if (lobby.trainingDummyHp <= 0) {
        lobby.trainingDummyHp = 100;
        soundFX.playChest();
        pushFloatingText(lobby, b.x, b.y - 75, 'DUMMY SHATTERED! +12 Scales', '#34D399', 1.1);
        lobby.onGuardDefeatedReward?.(12, 22);
      }
    }
  }
}

/** Player Tail Venom Stab (Q) in Courtyard: long venomous stinger whip hitting front, left, right, up/above, or below */
export function triggerLobbyTailStab(lobby: LobbyWorldState) {
  const p = lobby.player;
  if ((p.tailStabCooldown ?? 0) > 0) return;

  p.tailStabCooldown = TAIL_STAB_COOLDOWN;
  p.tailStabTimer = TAIL_STAB_DURATION;
  p.activeEmote = '🧪';
  p.activeEmoteTimer = 0.7;

  // Find closest valid target across bottom/below, front, left, right
  let aimTargetAngle = p.angle;
  let closestHitDist = Infinity;
  let closestHitZone: 'FRONT' | 'LEFT' | 'RIGHT' | 'BELOW' = 'FRONT';
  let hitAnyDragon = false;
  let hitCount = 0;

  for (const ai of lobby.aiDragons) {
    if ((ai.defeatedTimer ?? 0) > 0 || (ai.hp ?? 100) <= 0) continue;
    const check = checkTailVenomStabTarget(p, ai);
    if (!check.hit) continue;

    if (check.dist < closestHitDist) {
      closestHitDist = check.dist;
      aimTargetAngle = check.angleToTarget;
      closestHitZone = check.zone;
    }

    hitAnyDragon = true;
    hitCount++;
    const maxHp = ai.maxHp ?? (ai.radius > 45 ? 160 : 110);
    const dmg = 26;
    ai.hp = Math.max(0, (ai.hp ?? maxHp) - dmg);
    ai.eatFlash = 0.28;
    ai.hurtRegenDelay = 6.0;
    ai.venomTimer = VENOM_DURATION;
    ai.venomTickAccum = 0;
    ai.venomOwnerIsPlayer = true;

    // Knock target slightly outward
    const pushed = clampToCitadelCross(
      ai.x + Math.cos(check.angleToTarget) * 28,
      ai.y + Math.sin(check.angleToTarget) * 28,
      Math.max(46, ai.radius + 14)
    );
    ai.x = pushed.x;
    ai.y = pushed.y;

    for (let k = 0; k < 10 && lobby.ambientParticles.length < 150; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 115;
      lobby.ambientParticles.push({
        x: ai.x,
        y: ai.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 3 + Math.random() * 3,
        color: k % 2 === 0 ? '#4ADE80' : '#C084FC',
        alpha: 0.92,
        life: 0.45,
        maxLife: 0.45,
      });
    }

    if (ai.hp <= 0) {
      ai.defeatedTimer = 8.0;
      ai.venomTimer = 0;
      pushFloatingText(lobby, ai.x, ai.y - ai.radius - 18, 'KNOCKED OUT (VENOM)!', '#4ADE80', 1.15);
      lobby.onGuardDefeatedReward?.(12, 18);
    } else {
      ai.speechBubble = `Venom stab!! -${dmg} HP`;
      ai.speechTimer = 2.6;
      pushFloatingText(
        lobby,
        ai.x,
        ai.y - ai.radius - 18,
        `-${dmg} VENOM (${check.zone})!`,
        '#4ADE80',
        1.05
      );
    }
  }

  if (hitAnyDragon) {
    escalateWanted(lobby, true);
  }

  // Hit Armored Guards within tail stab zone (preserves fine & arrest rules!)
  for (let i = lobby.guards.length - 1; i >= 0; i--) {
    const g = lobby.guards[i];
    const check = checkTailVenomStabTarget(p, g);
    if (!check.hit) continue;
    if (check.dist < closestHitDist) {
      closestHitDist = check.dist;
      aimTargetAngle = check.angleToTarget;
      closestHitZone = check.zone;
    }
    hitCount++;
    const pushedGuard = clampToCitadelCross(
      g.x + Math.cos(check.angleToTarget) * 32,
      g.y + Math.sin(check.angleToTarget) * 32,
      Math.max(46, g.radius + 14)
    );
    g.x = pushedGuard.x;
    g.y = pushedGuard.y;
    handlePlayerAttackGuard(lobby, g, 'tail');
  }

  // Hit Training / Armory sparring dummy
  if (lobby.insideBuildingId === 'training' || lobby.insideBuildingId === 'armory') {
    const b = OUTER_EDGE_BUILDINGS.find((item) => item.id === lobby.insideBuildingId);
    if (b) {
      const check = checkTailVenomStabTarget(p, { x: b.x, y: b.y - 10, radius: 34, isFlying: false });
      if (check.hit) {
        hitCount++;
        aimTargetAngle = check.angleToTarget;
        closestHitZone = check.zone;
        const dmg = 34;
        lobby.trainingDummyFlash = 0.28;
        lobby.trainingDummyHp = Math.max(0, (lobby.trainingDummyHp ?? 100) - dmg);
        pushFloatingText(lobby, b.x, b.y - 45, `-${dmg} VENOM STAB!`, '#4ADE80', 1.05);
        if (lobby.trainingDummyHp <= 0) {
          lobby.trainingDummyHp = 100;
          soundFX.playChest();
          pushFloatingText(lobby, b.x, b.y - 75, 'DUMMY DISSOLVED! +12 Scales', '#34D399', 1.1);
          lobby.onGuardDefeatedReward?.(12, 22);
        }
      }
    }
  }

  p.tailStabAngle = aimTargetAngle;
  p.tailStabZone = closestHitZone;
  const reach = getTailStabReach(p.radius);
  for (let k = 0; k < 10 && lobby.ambientParticles.length < 150; k++) {
    const spread = aimTargetAngle + (Math.random() - 0.5) * 0.55;
    const dist = p.radius * 0.8 + Math.random() * reach * 0.85;
    lobby.ambientParticles.push({
      x: p.x + Math.cos(spread) * dist,
      y: p.y + Math.sin(spread) * dist,
      vx: Math.cos(spread) * 90,
      vy: Math.sin(spread) * 90,
      r: 3.2 + Math.random() * 2.5,
      color: k % 2 === 0 ? '#4ADE80' : '#A855F7',
      alpha: 0.9,
      life: 0.35,
      maxLife: 0.35,
    });
  }

  soundFX.playEvade();
  if (hitCount === 0) {
    pushFloatingText(lobby, p.x, p.y - p.radius - 16, 'TAIL STAB!', '#86EFAC', 0.92);
  }
}

/** Player Flame (F) in Courtyard: exact snout-origin fire cone deals -42 HP + scorch marks strictly inside cone */
export function triggerLobbyFlameBurst(lobby: LobbyWorldState) {
  const p = lobby.player;
  p.flameTrailTimer = 4.2;
  p.activeEmote = '🔥';
  p.activeEmoteTimer = 3.5;

  const origin = getFlameOrigin(p);
  const flameRange = getFlameRange(p.radius);

  // Push matching visual fire breath cone so drawn cone edge === damage hitbox edge
  lobby.energyBlasts.push({
    x: origin.x,
    y: origin.y,
    angle: p.angle,
    radius: 18,
    maxRadius: flameRange,
    color: '#F97316',
    life: 0.62,
    maxLife: 0.62,
    kind: 'flame',
    coneHalf: FLAME_CONE_HALF,
  });

  // Push flame embers whose max travel is strictly clamped inside flameRange (zero overshoot)
  for (let i = 0; i < 30; i++) {
    const startDist = (0.04 + Math.random() * 0.24) * flameRange;
    const maxTravel = Math.max(12, flameRange * 0.96 - startDist);
    const life = 0.34 + Math.random() * 0.24;
    const speed = (maxTravel * (0.45 + Math.random() * 0.55)) / life;
    const spreadAngle = p.angle + (Math.random() - 0.5) * (FLAME_CONE_HALF * 1.9);
    lobby.ambientParticles.push({
      x: origin.x + Math.cos(spreadAngle) * startDist,
      y: origin.y + Math.sin(spreadAngle) * startDist,
      vx: Math.cos(spreadAngle) * speed,
      vy: Math.sin(spreadAngle) * speed,
      r: 3.8 + Math.random() * 5.2,
      color: Math.random() < 0.35 ? '#FEF08A' : Math.random() < 0.72 ? '#F97316' : '#EF4444',
      alpha: 0.95,
      life,
      maxLife: life,
    });
  }

  // Scorch marks placed squarely inside the fire cone
  for (const frac of [0.38, 0.78]) {
    lobby.scorchMarks.push({
      x: origin.x + Math.cos(p.angle) * (flameRange * frac),
      y: origin.y + Math.sin(p.angle) * (flameRange * frac),
      radius: Math.max(18, p.radius * (0.6 + frac * 0.3)),
      angle: p.angle,
      life: 5.5,
      maxLife: 5.5,
      variant: Math.floor(Math.random() * 4),
      ownerId: 'player',
    });
  }
  if (lobby.scorchMarks.length > 160) {
    lobby.scorchMarks.splice(0, lobby.scorchMarks.length - 160);
  }
  soundFX.playFlame();
  lobby.onChallengeEvent?.('flame_cast', 1);

  let hitAi = false;
  for (const ai of lobby.aiDragons) {
    if ((ai.defeatedTimer ?? 0) > 0) continue;
    if (
      !isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        FLAME_CONE_HALF,
        flameRange,
        FLAME_INNER_RING,
        ai.x,
        ai.y,
        ai.radius
      )
    ) {
      continue;
    }
    if (ai.creatureForm === 'egg') {
      ai.eatFlash = 0.45;
      ai.speechBubble = '*so warm & cozy!!* (never hatches!)';
      ai.speechTimer = 2.6;
      pushFloatingText(lobby, ai.x, ai.y - ai.radius - 12, 'COZY WARMTH!', '#FBBF24', 0.9);
      continue;
    }
    const hadVenom = (ai.venomTimer ?? 0) > 0;
    const fireDmg = hadVenom ? 66 : 42;
    const maxHp = typeof ai.maxHp === 'number' ? ai.maxHp : ai.radius > 45 ? 160 : 110;
    ai.maxHp = maxHp;
    ai.hp = Math.max(0, (typeof ai.hp === 'number' ? ai.hp : maxHp) - fireDmg);
    ai.hurtRegenDelay = 4.0;
    ai.eatFlash = 0.38;
    hitAi = true;

    if (hadVenom) {
      ai.venomTimer = 0;
      soundFX.playChest();
      for (let k = 0; k < 10 && lobby.ambientParticles.length < 150; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 115;
        lobby.ambientParticles.push({
          x: ai.x,
          y: ai.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 3 + Math.random() * 3,
          color: k % 2 === 0 ? '#E879F9' : '#FB923C',
          alpha: 0.95,
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    if (ai.hp <= 0) {
      defeatAiDragon(lobby, ai);
    } else {
      ai.speechBubble = hadVenom
        ? `VENOM IGNITED!! (-${fireDmg} HP)`
        : `HOT!! Fire scorched my HP (-${fireDmg} HP)!`;
      ai.speechTimer = 3.2;
      pushFloatingText(
        lobby,
        ai.x,
        ai.y - ai.radius - 14,
        hadVenom
          ? `-${fireDmg} IGNITE! (${Math.ceil(ai.hp)}/${maxHp})`
          : `-${fireDmg} HP FIRE (${Math.ceil(ai.hp)}/${maxHp})`,
        hadVenom ? '#E879F9' : '#FB923C',
        hadVenom ? 1.15 : 1
      );
    }
  }
  if (hitAi) {
    escalateWanted(lobby, true);
  }

  // Hit Armored Guard Dragons with Flame
  for (let i = lobby.guards.length - 1; i >= 0; i--) {
    const g = lobby.guards[i];
    if (
      !isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        FLAME_CONE_HALF,
        flameRange,
        FLAME_INNER_RING,
        g.x,
        g.y,
        g.radius
      )
    ) {
      continue;
    }
    handlePlayerAttackGuard(lobby, g, 'flame');
  }

  // Hit live Training / Armory sparring dummy inside building!
  if (lobby.insideBuildingId === 'training' || lobby.insideBuildingId === 'armory') {
    const b = OUTER_EDGE_BUILDINGS.find((item) => item.id === lobby.insideBuildingId);
    if (
      b &&
      isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        FLAME_CONE_HALF,
        flameRange,
        FLAME_INNER_RING,
        b.x,
        b.y - 10,
        34
      )
    ) {
      const dmg = 42;
      lobby.trainingDummyFlash = 0.28;
      lobby.trainingDummyHp = Math.max(0, (lobby.trainingDummyHp ?? 100) - dmg);
      pushFloatingText(lobby, b.x, b.y - 45, `-${dmg} DUMMY HIT!`, '#FB923C', 1);
      if (lobby.trainingDummyHp <= 0) {
        lobby.trainingDummyHp = 100;
        soundFX.playChest();
        pushFloatingText(lobby, b.x, b.y - 75, 'DUMMY SHATTERED! +12 Scales', '#34D399', 1.1);
        lobby.onGuardDefeatedReward?.(12, 22);
      }
    }
  }
}

function defeatGuard(lobby: LobbyWorldState, index: number) {
  const g = lobby.guards[index];
  lobby.guards.splice(index, 1);

  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    lobby.ambientParticles.push({
      x: g.x,
      y: g.y,
      vx: Math.cos(a) * (100 + Math.random() * 90),
      vy: Math.sin(a) * (100 + Math.random() * 90),
      r: 3 + Math.random() * 2.5,
      color: k % 2 === 0 ? '#FDE047' : '#94A3B8',
      alpha: 0.95,
      life: 0.7,
      maxLife: 0.7,
    });
  }
  pushFloatingText(lobby, g.x, g.y - 28, 'GUARD DEFEATED! +18 Scales', '#34D399', 1.05);
  soundFX.playChest();
  lobby.onGuardDefeatedReward?.(18, 28);
  lobby.onChallengeEvent?.('defeat_guard', 1);

  if (lobby.guards.length === 0 && lobby.hadGuardBattle) {
    lobby.bountyLevel = 0;
    lobby.wantedTimer = 0;
    lobby.hadGuardBattle = false;
    lobby.captureNotice = 'Guards Fought Off · You Are Safe!';
    lobby.captureNoticeTimer = 3.8;
    lobby.playerSpeechBubble = 'Fought off the Armored Guards!!';
    lobby.playerSpeechTimer = 3.4;
    pushFloatingText(lobby, lobby.player.x, lobby.player.y - 44, 'SAFE! BOUNTY CLEARED', '#34D399', 1.15);
  }
}

export function stepLobbyWorld(
  lobby: LobbyWorldState,
  dt: number,
  input: {
    keyDirX: number;
    keyDirY: number;
    fly: boolean;
    boost?: boolean;
    cursorWorldX?: number;
    cursorWorldY?: number;
  },
  onCollectScale: (amount: number) => void
) {
  const clampedDt = Math.min(dt, 0.05);
  lobby.time += clampedDt;

  if (lobby.captureNoticeTimer > 0) {
    lobby.captureNoticeTimer = Math.max(0, lobby.captureNoticeTimer - clampedDt);
    if (lobby.captureNoticeTimer === 0) lobby.captureNotice = null;
  }

  if (lobby.playerSpeechTimer > 0) {
    lobby.playerSpeechTimer = Math.max(0, lobby.playerSpeechTimer - clampedDt);
    if (lobby.playerSpeechTimer === 0) lobby.playerSpeechBubble = null;
  }

  if ((lobby.guardHitGraceTimer ?? 0) > 0) {
    lobby.guardHitGraceTimer = Math.max(0, (lobby.guardHitGraceTimer ?? 0) - clampedDt);
  }
  if ((lobby.playerGuardInvuln ?? 0) > 0) {
    lobby.playerGuardInvuln = Math.max(0, (lobby.playerGuardInvuln ?? 0) - clampedDt);
  }

  // 5-second guard response countdown after an incident before they begin intercepting!
  if (lobby.guardState === 'dispatching') {
    lobby.guardResponseTimer = Math.max(0, (lobby.guardResponseTimer ?? 0) - clampedDt);
    if (lobby.guardResponseTimer <= 0) {
      lobby.guardState = 'chasing';
      lobby.guardHitGraceTimer = 0;
      if (lobby.guards.length === 0) {
        spawnArmoredGuards(lobby, 3);
      }
      lobby.captureNotice = 'Royal Guards have arrived! Outrun them or face the fine!';
      lobby.captureNoticeTimer = 4.2;
      pushFloatingText(lobby, lobby.player.x, lobby.player.y - lobby.player.radius - 28, 'GUARDS ARRIVED!', '#F59E0B', 1.2);
      soundFX.playGuardAlert();
    }
  }

  // Hold world movement gently while the Pay Fine / Decline dialog is open
  if (lobby.guardState === 'prompt' || lobby.guardPromptActive) {
    lobby.player.speed = 0;
    const camLerpPrompt = 1 - Math.exp(-7.5 * clampedDt);
    lobby.cameraX += (lobby.player.x - lobby.cameraX) * camLerpPrompt;
    lobby.cameraY += (lobby.player.y - lobby.cameraY) * camLerpPrompt;
    return;
  }

  // Bounty / Wanted decay over time if player outruns guards without fighting
  if (
    lobby.wantedTimer > 0 &&
    lobby.bountyLevel > 0 &&
    lobby.guardState !== 'hostile' &&
    lobby.guardState !== 'dispatching'
  ) {
    lobby.wantedTimer = Math.max(0, lobby.wantedTimer - clampedDt);
    if (lobby.wantedTimer === 0) {
      lobby.bountyLevel = 0;
      lobby.hadGuardBattle = false;
      lobby.guardState = 'idle';
      lobby.guardResponseTimer = 0;
      lobby.captureNotice = 'You evaded the guards! Wanted status cleared.';
      lobby.captureNoticeTimer = 3.2;
    }
  }

  // Tick player & AI overhead active emote timers + cooldowns
  const p = lobby.player;
  if ((p.activeEmoteTimer ?? 0) > 0) {
    p.activeEmoteTimer = Math.max(0, (p.activeEmoteTimer ?? 0) - clampedDt);
    if (p.activeEmoteTimer === 0) p.activeEmote = null;
  }
  if ((p.roarCooldown ?? 0) > 0) {
    p.roarCooldown = Math.max(0, (p.roarCooldown ?? 0) - clampedDt);
  }
  if ((p.evadeCooldown ?? 0) > 0) {
    p.evadeCooldown = Math.max(0, (p.evadeCooldown ?? 0) - clampedDt);
  }
  if ((p.tailStabTimer ?? 0) > 0) {
    p.tailStabTimer = Math.max(0, (p.tailStabTimer ?? 0) - clampedDt);
  }
  if ((p.tailStabCooldown ?? 0) > 0) {
    p.tailStabCooldown = Math.max(0, (p.tailStabCooldown ?? 0) - clampedDt);
  }
  if (typeof p.maxHp !== 'number') p.maxHp = 120;
  if (typeof p.hp !== 'number') p.hp = 120;
  // Slow passive HP recovery when not wanted
  if (lobby.bountyLevel === 0 && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 5 * clampedDt);
  }

  // Magical Sphere of Life around the Fountain of Sparks (appears only at max level!)
  if (lobby.playerIsMaxLevel) {
    if (!lobby.sphereOfLife || !lobby.sphereOfLife.active) {
      const pos = pickSphereOfLifePosition();
      lobby.sphereOfLife = {
        active: true,
        x: pos.x,
        y: pos.y,
        radius: 26,
        nearPlayer: false,
        relocateTimer: 20 + Math.random() * 6,
      };
      spawnSphereSparkles(lobby, pos.x, pos.y, 14);
    } else {
      const s = lobby.sphereOfLife;
      s.relocateTimer -= clampedDt;
      if (s.relocateTimer <= 0) {
        spawnSphereSparkles(lobby, s.x, s.y, 10);
        const pos = pickSphereOfLifePosition();
        s.x = pos.x;
        s.y = pos.y;
        s.relocateTimer = 18 + Math.random() * 8;
        spawnSphereSparkles(lobby, s.x, s.y, 14);
      }
      s.nearPlayer = Math.hypot(p.x - s.x, p.y - s.y) < 105;
      if (Math.random() < 0.08 && lobby.ambientParticles.length < 140) {
        const a = Math.random() * Math.PI * 2;
        lobby.ambientParticles.push({
          x: s.x + Math.cos(a) * (s.radius * 0.9),
          y: s.y + Math.sin(a) * (s.radius * 0.9),
          vx: Math.cos(a) * 18,
          vy: -20 - Math.random() * 18,
          r: 2.2,
          color: Math.random() < 0.5 ? '#FDE047' : '#6EE7B7',
          alpha: 0.85,
          life: 0.55,
          maxLife: 0.55,
        });
      }
    }
  } else if (lobby.sphereOfLife) {
    lobby.sphereOfLife.active = false;
    lobby.sphereOfLife.nearPlayer = false;
  }

  for (const ai of lobby.aiDragons) {
    if ((ai.activeEmoteTimer ?? 0) > 0) {
      ai.activeEmoteTimer = Math.max(0, (ai.activeEmoteTimer ?? 0) - clampedDt);
      if (ai.activeEmoteTimer === 0) ai.activeEmote = null;
    }
    if ((ai.roarCooldown ?? 0) > 0) {
      ai.roarCooldown = Math.max(0, (ai.roarCooldown ?? 0) - clampedDt);
    }
    if ((ai.evadeCooldown ?? 0) > 0) {
      ai.evadeCooldown = Math.max(0, (ai.evadeCooldown ?? 0) - clampedDt);
    }
    if ((ai.hurtRegenDelay ?? 0) > 0) {
      ai.hurtRegenDelay = Math.max(0, (ai.hurtRegenDelay ?? 0) - clampedDt);
    }
    if (typeof ai.maxHp !== 'number') ai.maxHp = ai.radius > 45 ? 160 : 110;
    if (typeof ai.hp !== 'number') ai.hp = ai.maxHp;
    // Never regenerate dead bots or bots that were recently damaged
    if ((ai.defeatedTimer ?? 0) <= 0 && ai.hp > 0 && ai.hp < ai.maxHp && (ai.hurtRegenDelay ?? 0) <= 0 && (ai.venomTimer ?? 0) <= 0) {
      ai.hp = Math.min(ai.maxHp, ai.hp + 2.5 * clampedDt);
    }
    // Venom poison DoT ticks
    if ((ai.venomTimer ?? 0) > 0 && (ai.defeatedTimer ?? 0) <= 0 && ai.hp > 0) {
      ai.venomTimer = Math.max(0, (ai.venomTimer ?? 0) - clampedDt);
      ai.venomTickAccum = (ai.venomTickAccum ?? 0) + clampedDt;
      if (ai.venomTickAccum >= VENOM_TICK_INTERVAL) {
        ai.venomTickAccum = 0;
        const vDmg = 8;
        ai.hp = Math.max(0, ai.hp - vDmg);
        ai.hurtRegenDelay = 4.0;
        pushFloatingText(lobby, ai.x, ai.y - ai.radius - 12, `-${vDmg} POISON`, '#86EFAC', 0.88);
        if (ai.hp <= 0) {
          ai.defeatedTimer = 8.0;
          ai.venomTimer = 0;
          pushFloatingText(lobby, ai.x, ai.y - ai.radius - 26, 'KNOCKED OUT (VENOM)!', '#4ADE80', 1.12);
          lobby.onGuardDefeatedReward?.(12, 18);
        }
      }
    }
  }

  // 1. Move Player Dragon smoothly: Standing/Walking by default (wings folded), Flying while Space is held
  const wasPlayerFlying = Boolean(p.isFlying);
  const hasMoveInput = input.keyDirX !== 0 || input.keyDirY !== 0;

  // Always point the dragon smoothly toward the cursor when provided
  const hasCursor =
    typeof input.cursorWorldX === 'number' && typeof input.cursorWorldY === 'number';
  let cursorAimAngle = p.angle;
  if (hasCursor) {
    const cdx = (input.cursorWorldX as number) - p.x;
    const cdy = (input.cursorWorldY as number) - p.y;
    if (Math.hypot(cdx, cdy) > 4) {
      cursorAimAngle = Math.atan2(cdy, cdx);
      p.targetAngle = cursorAimAngle;
    }
  }

  // Cursor-relative WASD: W moves toward the cursor, S away, A left, D right
  const moveAngle = hasMoveInput
    ? computeCursorRelativeMoveAngle(cursorAimAngle, input.keyDirX, input.keyDirY)
    : p.angle;
  let desiredSpeed = 0;
  if (hasMoveInput) {
    if (input.fly) {
      desiredSpeed = input.boost ? 680 : 480;
    } else {
      desiredSpeed = 250;
    }
  }

  if (!hasCursor && hasMoveInput) {
    p.targetAngle = moveAngle;
  }

  let diff = p.targetAngle - p.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const maxTurn = (hasCursor ? 24.0 : 7.8) * clampedDt;
  p.angle = Math.abs(diff) <= maxTurn ? p.targetAngle : p.angle + Math.sign(diff) * maxTurn;
  while (p.angle > Math.PI) p.angle -= Math.PI * 2;
  while (p.angle < -Math.PI) p.angle += Math.PI * 2;

  if ((p.flameTrailTimer ?? 0) > 0) {
    p.flameTrailTimer = Math.max(0, (p.flameTrailTimer ?? 0) - clampedDt);
    lobby.flameMarkAccum = (lobby.flameMarkAccum ?? 0) + clampedDt;
    const stampInterval = desiredSpeed > 25 ? 0.065 : 0.19;
    if ((lobby.flameMarkAccum ?? 0) >= stampInterval) {
      lobby.flameMarkAccum = 0;
      const tailOffset = p.radius * 0.68;
      const mx = p.x - Math.cos(p.angle) * tailOffset + (Math.random() - 0.5) * 8;
      const my = p.y - Math.sin(p.angle) * tailOffset + (Math.random() - 0.5) * 8;
      lobby.scorchMarks.push({
        x: mx,
        y: my,
        radius: 11 + Math.random() * 6,
        angle: p.angle + (Math.random() - 0.5) * 0.5,
        life: 4.5,
        maxLife: 4.5,
        variant: Math.floor(Math.random() * 4),
        ownerId: 'player',
      });
      if (lobby.scorchMarks.length > 160) lobby.scorchMarks.shift();

      // Check guards who step directly on fresh player fire trail (respect grace timer & hit flash cooldown)
      if ((lobby.guardHitGraceTimer ?? 0) <= 0) {
        for (let i = lobby.guards.length - 1; i >= 0; i--) {
          const g = lobby.guards[i];
          if (Math.hypot(g.x - mx, g.y - my) < g.radius + 18) {
            if (lobby.guardState === 'hostile') {
              if (g.hitFlash <= 0) {
                applyGuardDamage(lobby, g, 14, 'BURN', '#FB923C');
              }
            } else {
              handlePlayerAttackGuard(lobby, g, 'flame');
            }
            break;
          }
        }
      }
    }
  }

  for (let i = lobby.scorchMarks.length - 1; i >= 0; i--) {
    lobby.scorchMarks[i].life -= clampedDt;
    if (lobby.scorchMarks[i].life <= 0) lobby.scorchMarks.splice(i, 1);
  }
  for (let i = lobby.energyBlasts.length - 1; i >= 0; i--) {
    lobby.energyBlasts[i].life -= clampedDt;
    if (lobby.energyBlasts[i].life <= 0) lobby.energyBlasts.splice(i, 1);
  }
  for (let i = lobby.floatingTexts.length - 1; i >= 0; i--) {
    lobby.floatingTexts[i].y -= 28 * clampedDt;
    lobby.floatingTexts[i].life -= clampedDt;
    if (lobby.floatingTexts[i].life <= 0) lobby.floatingTexts.splice(i, 1);
  }

  if (lobby.playerEmoteAction && lobby.playerEmoteAction.timer > 0) {
    lobby.playerEmoteAction.timer = Math.max(0, lobby.playerEmoteAction.timer - clampedDt);
    const kind = lobby.playerEmoteAction.kind;
    if (kind === 'dance') {
      p.angle += Math.sin(lobby.time * 13) * 5.8 * clampedDt;
      p.wingPhase += 12 * clampedDt;
    } else if (kind === 'roar' || kind === 'flame') {
      p.wingPhase += 10 * clampedDt;
      if (Math.random() < 0.55 && lobby.ambientParticles.length < 130) {
        const emRange = kind === 'flame' ? getFlameRange(p.radius) : getRoarRange(p.radius);
        const emOrigin = kind === 'flame' ? getFlameOrigin(p) : getRoarOrigin(p);
        const emHalf = kind === 'flame' ? FLAME_CONE_HALF : ROAR_CONE_HALF;
        const life = 0.36;
        const spd = (emRange * (0.45 + Math.random() * 0.45)) / life;
        const spread = p.angle + (Math.random() - 0.5) * (emHalf * 1.85);
        lobby.ambientParticles.push({
          x: emOrigin.x,
          y: emOrigin.y,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          r: 3 + Math.random() * 3.5,
          color: kind === 'flame' ? '#F97316' : '#38BDF8',
          alpha: 0.9,
          life,
          maxLife: life,
        });
      }
    }
    if (lobby.playerEmoteAction.timer === 0) lobby.playerEmoteAction = null;
  }

  if ((p.evadeTimer ?? 0) > 0) {
    p.evadeTimer = Math.max(0, (p.evadeTimer ?? 0) - clampedDt);
    const eAng = p.evadeAngle ?? p.angle;
    p.angle = eAng;
    p.targetAngle = eAng;
    p.isFlying = true;
    p.isBoosting = true;
    p.speed = 670;
    if (lobby.ambientParticles.length < 130) {
      lobby.ambientParticles.push({
        x: p.x,
        y: p.y,
        vx: -Math.cos(eAng) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(eAng) * 90 + (Math.random() - 0.5) * 40,
        r: 3 + Math.random() * 2,
        color: '#A5F3FC',
        alpha: 0.85,
        life: 0.35,
        maxLife: 0.35,
      });
    }
  } else {
    p.isFlying = input.fly;
    p.isBoosting = Boolean(input.fly && input.boost && desiredSpeed > 60);
    p.speed += (desiredSpeed - p.speed) * (1 - Math.exp(-10 * clampedDt));
  }

  // Cute takeoff wing-gust puffs when lifting off into flight
  if (!wasPlayerFlying && p.isFlying && lobby.ambientParticles.length < 130) {
    for (let k = 0; k < 5; k++) {
      const puffAng = (k / 5) * Math.PI * 2 + Math.random() * 0.5;
      lobby.ambientParticles.push({
        x: p.x + Math.cos(puffAng) * (p.radius * 0.6),
        y: p.y + Math.sin(puffAng) * (p.radius * 0.6),
        vx: Math.cos(puffAng) * (65 + Math.random() * 35),
        vy: Math.sin(puffAng) * (65 + Math.random() * 35),
        r: 3.2 + Math.random() * 2.2,
        color: '#E0F2FE',
        alpha: 0.78,
        life: 0.42,
        maxLife: 0.42,
      });
    }
  }

  if ((lobby.elevationHintTimer ?? 0) > 0) {
    lobby.elevationHintTimer = Math.max(0, (lobby.elevationHintTimer ?? 0) - clampedDt);
  }

  const stepDir = (p.evadeTimer ?? 0) > 0 ? p.angle : moveAngle;
  const clampedPlayer = clampToCitadelCross(
    p.x + Math.cos(stepDir) * p.speed * clampedDt,
    p.y + Math.sin(stepDir) * p.speed * clampedDt,
    Math.max(46, p.radius + 16)
  );
  p.x = clampedPlayer.x;
  p.y = clampedPlayer.y;

  // 3D Elevation Collision: Snowy mountains, canyon mesas, steep hill cliffs, crystal spires, desert buttes,
  // sunken lava calderas & the deep canyon gorge CANNOT be traversed on ground — only while flying!
  const pBodyR = Math.max(22, p.radius * 0.85);
  if (!input.fly && (p.evadeTimer ?? 0) <= 0) {
    const elev = solveTerrainElevation(p.x, p.y, pBodyR);
    if (elev.blocked) {
      lobby.groundedBlockedByElevation = true;
      if (elev.depth <= 38) {
        // Walking up to cliff/rim from ground level -> crisp rock/rim collision
        p.x = elev.exitX;
        p.y = elev.exitY;
      } else {
        // Released [Space] while already high above mountain/mesa/chasm -> wind updraft smoothly glides dragon to rim!
        const dx = elev.exitX - p.x;
        const dy = elev.exitY - p.y;
        const dist = Math.max(0.001, Math.hypot(dx, dy));
        const glideStep = Math.min(dist, 390 * clampedDt);
        p.x += (dx / dist) * glideStep;
        p.y += (dy / dist) * glideStep;
        p.isFlying = true; // Keep wings spread while sliding off peak/chasm
        p.wingFold = Math.min(p.wingFold ?? 0.35, 0.45);
      }
      if ((lobby.elevationHintTimer ?? 0) <= 0) {
        lobby.elevationHintTimer = 2.6;
        pushFloatingText(
          lobby,
          p.x,
          p.y - p.radius - 30,
          `${elev.label} · HOLD [SPACE] TO FLY OVER!`,
          '#38BDF8',
          1.08
        );
      }
    } else {
      lobby.groundedBlockedByElevation = false;
    }
  } else {
    lobby.groundedBlockedByElevation = false;
  }

  // Grounded dragons collide solidly (must walk around); flying (SPACE) glides cleanly above others!
  if (!p.isFlying) {
    for (const ai of lobby.aiDragons) {
      if ((ai.defeatedTimer ?? 0) > 0 || ai.creatureForm === 'egg') continue;
      if (resolveGroundedSeparation(p, ai, 0.72, 2)) {
        const cp = clampToCitadelCross(p.x, p.y, Math.max(46, p.radius + 16));
        p.x = cp.x;
        p.y = cp.y;
      }
    }
    for (const g of lobby.guards) {
      if (resolveGroundedSeparation(p, { x: g.x, y: g.y, radius: g.radius, isFlying: false }, 1.0, 2)) {
        const cp = clampToCitadelCross(p.x, p.y, Math.max(46, p.radius + 16));
        p.x = cp.x;
        p.y = cp.y;
      }
    }
  }

  const targetFold = p.isFlying ? 0 : 1;
  p.wingFold =
    (p.wingFold ?? 1) + (targetFold - (p.wingFold ?? 1)) * (1 - Math.exp(-8.5 * clampedDt));
  if (p.isFlying) {
    p.wingPhase += clampedDt * (10.5 + (p.speed / 200) * 5.2);
  } else {
    p.walkPhase = (p.walkPhase ?? 0) + clampedDt * (p.speed > 18 ? 4.8 + (p.speed / 120) * 5.5 : 0);
  }
  p.tailPhase += clampedDt * ((p.isFlying ? 5.2 : 3.2) + (p.speed / 200) * 3.0);
  p.blinkTimer -= clampedDt;
  if (p.blinkTimer <= 0) {
    p.isBlinking = !p.isBlinking;
    p.blinkTimer = p.isBlinking ? 0.13 : 2.2 + Math.random() * 3.0;
  }

  lobby.currentBiome = getBiomeAtPosition(p.x, p.y);

  if (lobby.trackedTarget?.kind === 'zone') {
    const tz = LOBBY_ZONES.find((z) => z.id === lobby.trackedTarget?.id);
    if (tz && Math.hypot(p.x - tz.x, p.y - tz.y) < tz.radius + 35) lobby.trackedTarget = null;
  } else if (lobby.trackedTarget?.kind === 'dragon') {
    const td = lobby.aiDragons.find((a) => a.id === lobby.trackedTarget?.id);
    if (td && Math.hypot(p.x - td.x, p.y - td.y) < 115) lobby.trackedTarget = null;
  }

  // Biome atmosphere particles
  if (lobby.ambientParticles.length < 75 && Math.random() < 0.44) {
    const px = lobby.cameraX + (Math.random() - 0.5) * 1400;
    const py = lobby.cameraY + (Math.random() - 0.5) * 900;
    const b = getBiomeAtPosition(px, py);
    lobby.ambientParticles.push({
      x: px,
      y: py,
      vx:
        b === 'Frostpeak Glade' || b === 'Skycrown High Mountains'
          ? 20
          : b === 'Sunfire Scorched Desert' || b === 'Redrock Grand Canyon'
            ? 34
            : b === 'Blossom Bazaar'
              ? 24
              : (Math.random() - 0.5) * 18,
      vy:
        b === 'Frostpeak Glade' || b === 'Blossom Bazaar' || b === 'Skycrown High Mountains'
          ? 18
          : b === 'Sunfire Scorched Desert' || b === 'Redrock Grand Canyon'
            ? (Math.random() - 0.5) * 14
            : -20 - Math.random() * 16,
      r: 2.2 + Math.random() * 2.2,
      color:
        b === 'Ember Caldera'
          ? Math.random() < 0.5
            ? '#FB923C'
            : '#FDE047'
          : b === 'Frostpeak Glade' || b === 'Skycrown High Mountains'
            ? '#E0F2FE'
            : b === 'Sunfire Scorched Desert'
              ? Math.random() < 0.5
                ? '#FDE047'
                : '#F59E0B'
              : b === 'Redrock Grand Canyon'
                ? '#FB923C'
                : b === 'Emerald Whispering Hills'
                  ? '#34D399'
                  : b === 'Sunmeadow Grasslands'
                    ? '#BEF264'
                    : b === 'Blossom Bazaar'
                      ? '#F9A8D4'
                      : b === 'Starlight Crystal Ruins'
                        ? '#C084FC'
                        : '#FEF08A',
      alpha: 0.72,
      life: 2.3,
      maxLife: 2.3,
    });
  }

  for (let i = lobby.ambientParticles.length - 1; i >= 0; i--) {
    const pt = lobby.ambientParticles[i];
    pt.x += pt.vx * clampedDt;
    pt.y += pt.vy * clampedDt;
    pt.life -= clampedDt;
    if (pt.life <= 0) lobby.ambientParticles.splice(i, 1);
  }

  // 2. Collect Courtyard Dragon Scales (Player + AI bots!)
  for (const sc of lobby.sparkCoins) {
    if (sc.respawnTimer > 0) {
      sc.respawnTimer = Math.max(0, sc.respawnTimer - clampedDt);
      continue;
    }
    const alt = sc.altitude ?? 0;
    if (alt > 0 && !p.isFlying) {
      continue; // Must be flying to snatch high-altitude Sky Scales atop peaks & mesas!
    }
    const pVisualY = p.isFlying ? p.y - 22 : p.y;
    const scSummitY = sc.y - alt * 0.88;
    const hitBase = Math.hypot(p.x - sc.x, p.y - sc.y) < p.radius + 20;
    const hitSummit = alt > 0 && Math.hypot(p.x - sc.x, pVisualY - scSummitY) < p.radius + 28;
    if (hitBase || hitSummit) {
      sc.respawnTimer = 10;
      p.eatFlash = 0.25;
      onCollectScale(sc.bonus ?? 5);
      continue;
    }
    for (const ai of lobby.aiDragons) {
      if ((ai.defeatedTimer ?? 0) > 0) continue;
      if (alt > 0 && !ai.isFlying) continue;
      const aiVisualY = ai.isFlying ? ai.y - 22 : ai.y;
      if (
        Math.hypot(ai.x - sc.x, ai.y - sc.y) < ai.radius + 16 ||
        (alt > 0 && Math.hypot(ai.x - sc.x, aiVisualY - scSummitY) < ai.radius + 22)
      ) {
        sc.respawnTimer = 10;
        ai.eatFlash = 0.22;
        break;
      }
    }
  }
  if (p.eatFlash > 0) p.eatFlash = Math.max(0, p.eatFlash - clampedDt);

  // Open-air plaza overlap check for the 7 wall-less, roof-less Outer Square plazas
  let insideBId: OuterBuildingFootprint['id'] | null = null;
  for (const b of OUTER_EDGE_BUILDINGS) {
    if (Math.abs(p.x - b.x) < b.halfW + 10 && Math.abs(p.y - b.y) < b.halfH + 10) {
      insideBId = b.id;
      break;
    }
  }
  lobby.insideBuildingId = insideBId;
  if ((lobby.trainingDummyFlash ?? 0) > 0) {
    lobby.trainingDummyFlash = Math.max(0, (lobby.trainingDummyFlash ?? 0) - clampedDt);
  }

  // 3. Detect nearby Lobby Zone / Building
  let closestZone: LobbyZone | null = insideBId
    ? LOBBY_ZONES.find((z) => z.id === insideBId) || null
    : null;
  let closestZoneDist = Infinity;
  if (!closestZone) {
    for (const z of LOBBY_ZONES) {
      const dist = Math.hypot(p.x - z.x, p.y - z.y);
      if (dist <= z.radius + p.radius * 0.65 && dist < closestZoneDist) {
        closestZone = z;
        closestZoneDist = dist;
      }
    }
  }
  lobby.nearbyZone = closestZone;

  const playerIsWanted = lobby.bountyLevel > 0;

  // 4. Autonomous Courtyard AI Dragons WITH FULL PLAYER PARITY (Evade, Roar, Fire, Emotes, Boost + Bounty Hunting!)
  for (const ai of lobby.aiDragons) {
    // Handle KO countdown & respawn for defeated bots
    if ((ai.defeatedTimer ?? 0) > 0) {
      ai.defeatedTimer = Math.max(0, (ai.defeatedTimer ?? 0) - clampedDt);
      if (ai.defeatedTimer === 0) {
        ai.hp = ai.maxHp ?? (ai.radius > 45 ? 160 : 110);
        ai.hurtRegenDelay = 0;
        if (ai.confinedZoneId === 'playroom') {
          ai.x = PLAYROOM_X + (Math.random() - 0.5) * 260;
          ai.y = PLAYROOM_Y + (Math.random() - 0.5) * 320;
        } else if (ai.confinedZoneId === 'tavern') {
          ai.x = TAVERN_X + (Math.random() - 0.5) * 220;
          ai.y = TAVERN_Y - 105 + (Math.random() - 0.5) * 60;
        } else {
          ai.x = CENTER_SQUARE_MIN + 600 + Math.random() * (CENTER_SQUARE_MAX - CENTER_SQUARE_MIN - 1200);
          ai.y = CENTER_SQUARE_MIN + 600 + Math.random() * (CENTER_SQUARE_MAX - CENTER_SQUARE_MIN - 1200);
        }
        ai.waypointX = ai.x + (Math.random() - 0.5) * 260;
        ai.waypointY = ai.y + (Math.random() - 0.5) * 260;
        ai.liveStatus = 'Respawned · Full HP';
        ai.speechBubble = 'Back at full HP!';
        ai.speechTimer = 3.2;
        pushFloatingText(lobby, ai.x, ai.y - ai.radius - 20, `${ai.name} RESPAWNED!`, '#34D399', 1.05);
      }
      continue;
    }

    if (ai.speechTimer > 0) {
      ai.speechTimer = Math.max(0, ai.speechTimer - clampedDt);
      if (ai.speechTimer === 0) ai.speechBubble = null;
    }
    if (ai.eatFlash > 0) ai.eatFlash = Math.max(0, ai.eatFlash - clampedDt);

    // Stamp AI flame blackmarks when AI uses Flame [F]!
    if ((ai.flameTrailTimer ?? 0) > 0) {
      ai.flameTrailTimer = Math.max(0, (ai.flameTrailTimer ?? 0) - clampedDt);
      if (Math.random() < clampedDt * 11) {
        lobby.scorchMarks.push({
          x: ai.x - Math.cos(ai.angle) * (ai.radius * 0.7),
          y: ai.y - Math.sin(ai.angle) * (ai.radius * 0.7),
          radius: 9 + Math.random() * 5,
          angle: ai.angle,
          life: 4.5,
          maxLife: 4.5,
          variant: Math.floor(Math.random() * 4),
          ownerId: ai.id,
        });
        if (lobby.scorchMarks.length > 160) lobby.scorchMarks.shift();
      }
    }

    // AI Q Evade dash burst
    if ((ai.evadeTimer ?? 0) > 0) {
      ai.evadeTimer = Math.max(0, (ai.evadeTimer ?? 0) - clampedDt);
      const eAng = ai.evadeAngle ?? ai.angle;
      ai.angle = eAng;
      ai.targetAngle = eAng;
      ai.isBoosting = true;
      ai.speed = 610;
    }

    // Wanted player retaliation: AI dragons inside Courtyard can safely attack Wanted player without getting a bounty!
    const distToPlayer = Math.hypot(p.x - ai.x, p.y - ai.y);
    if (
      playerIsWanted &&
      ai.archetype !== 'sleepy_afk' &&
      distToPlayer < 460 &&
      (ai.evadeTimer ?? 0) <= 0
    ) {
      ai.waypointX = p.x;
      ai.waypointY = p.y;
      ai.waitTimer = 0;
      ai.isBoosting = true;
      ai.liveStatus = 'Hunting Wanted Outlaw!';
      if (lobby.time - (ai.lastBountyShoutAt ?? 0) > 10) {
        ai.lastBountyShoutAt = lobby.time;
        ai.speechBubble = 'Wanted outlaw! Free attacks on u — no bounty!';
        ai.speechTimer = 3.2;
      }

      if ((ai.roarCooldown ?? 0) <= 0 && distToPlayer < 260) {
        ai.roarCooldown = 5.5 + Math.random() * 2.5;
        const aimAng = Math.atan2(p.y - ai.y, p.x - ai.x);
        ai.angle = aimAng;
        ai.activeEmote = '⚡';
        ai.activeEmoteTimer = 2.0;
        const aiOrigin = getRoarOrigin(ai);
        const aiBlastRange = 270;
        lobby.energyBlasts.push({
          x: aiOrigin.x,
          y: aiOrigin.y,
          angle: aimAng,
          radius: 22,
          maxRadius: aiBlastRange,
          color: '#FB7185',
          life: 0.55,
          maxLife: 0.55,
          kind: 'roar',
          coneHalf: ROAR_CONE_HALF,
        });
        if (
          (p.evadeTimer ?? 0) <= 0 &&
          isTargetInCone(
            aiOrigin.x,
            aiOrigin.y,
            aimAng,
            ROAR_CONE_HALF,
            aiBlastRange,
            ROAR_INNER_RING,
            p.x,
            p.y,
            p.radius
          )
        ) {
          p.hp = Math.max(0, (p.hp ?? 120) - 16);
          p.eatFlash = 0.25;
          pushFloatingText(lobby, p.x, p.y - 26, `${ai.name} ROAR -16 HP!`, '#FB7185', 0.95);
        }
      } else if ((ai.flameTrailTimer ?? 0) <= 0 && Math.random() < 0.014) {
        ai.flameTrailTimer = 2.8;
        ai.activeEmote = '🔥';
        ai.activeEmoteTimer = 2.8;
      }
    } else if (ai.archetype !== 'sleepy_afk' && (ai.evadeTimer ?? 0) <= 0) {
      // Autonomous Bot Actions in Courtyard: Emote wheel, Fire trail, Q Evade, R Roar play
      if ((ai.evadeCooldown ?? 0) <= 0 && distToPlayer < 130 && Math.random() < 0.02) {
        const eAng = computeRandomOppositeEvadeAngle(ai.x, ai.y, ai.angle, [p]);
        ai.evadeCooldown = 5.0 + Math.random() * 3.0;
        ai.evadeTimer = 0.22;
        ai.evadeAngle = eAng;
        ai.activeEmote = '💨';
        ai.activeEmoteTimer = 1.6;
      } else if ((ai.flameTrailTimer ?? 0) <= 0 && Math.random() < 0.0025) {
        ai.flameTrailTimer = 2.8;
        ai.activeEmote = '🔥';
        ai.activeEmoteTimer = 2.8;
      } else if ((ai.roarCooldown ?? 0) <= 0 && Math.random() < 0.0022) {
        ai.roarCooldown = 7 + Math.random() * 4;
        ai.activeEmote = '⚡';
        ai.activeEmoteTimer = 2.0;
        const aiOrigin = getRoarOrigin(ai);
        lobby.energyBlasts.push({
          x: aiOrigin.x,
          y: aiOrigin.y,
          angle: ai.angle,
          radius: 20,
          maxRadius: 230,
          color: '#38BDF8',
          life: 0.5,
          maxLife: 0.5,
          kind: 'roar',
          coneHalf: ROAR_CONE_HALF,
        });
      } else if (!ai.activeEmote && Math.random() < 0.004) {
        const picks = ['👋', '❤️', '💃', 'GG!'];
        ai.activeEmote = picks[Math.floor(Math.random() * picks.length)];
        ai.activeEmoteTimer = 2.4;
      }
    }

    if (ai.lobbyAction === 'afk' && Math.random() < 0.035 && lobby.ambientParticles.length < 110) {
      lobby.ambientParticles.push({
        x: ai.x + 8,
        y: ai.y - ai.radius - 8,
        vx: 8,
        vy: -24,
        r: 4,
        color: '#BAE6FD',
        alpha: 0.9,
        life: 1.5,
        maxLife: 1.5,
        label: 'z',
      });
    }

    if ((ai.evadeTimer ?? 0) <= 0) {
      if (ai.lobbyActionTimer > 0) {
        ai.lobbyActionTimer = Math.max(0, ai.lobbyActionTimer - clampedDt);
        if (ai.lobbyAction === 'spin') {
          ai.angle += 9.8 * clampedDt;
          ai.wingPhase += 12 * clampedDt;
          ai.tailPhase += 8 * clampedDt;
          continue;
        } else if (ai.lobbyAction === 'dance') {
          ai.angle += Math.sin(lobby.time * 9) * 5.2 * clampedDt;
          ai.x += Math.cos(lobby.time * 5) * 35 * clampedDt;
          ai.y += Math.sin(lobby.time * 6) * 35 * clampedDt;
          ai.wingPhase += 14 * clampedDt;
          ai.tailPhase += 12 * clampedDt;
          ai.liveStatus = 'Emoting · Dancing';
          if (ai.lobbyActionTimer === 0) ai.lobbyAction = 'none';
          continue;
        } else if (ai.lobbyAction === 'showoff') {
          ai.angle += 3.6 * clampedDt;
          ai.x += Math.cos(ai.angle) * 185 * clampedDt;
          ai.y += Math.sin(ai.angle) * 185 * clampedDt;
          ai.isBoosting = true;
          ai.wingPhase += 12 * clampedDt;
          ai.tailPhase += 9 * clampedDt;
          ai.liveStatus = 'Flexing Cosmetics';
          if (ai.lobbyActionTimer === 0) {
            ai.lobbyAction = 'none';
            ai.isBoosting = false;
          }
          continue;
        } else if (ai.lobbyAction === 'afk' && !playerIsWanted) {
          ai.speed += (0 - ai.speed) * (1 - Math.exp(-8 * clampedDt));
          ai.wingPhase += clampedDt * 2.2;
          ai.tailPhase += clampedDt * 1.6;
          if (ai.lobbyActionTimer === 0) {
            ai.lobbyAction = 'none';
            ai.waitTimer = 1.5;
            ai.liveStatus = 'Waking up · In Courtyard';
          }
          continue;
        } else if (ai.lobbyAction === 'follow') {
          ai.waypointX = p.x - Math.cos(p.angle) * 105;
          ai.waypointY = p.y - Math.sin(p.angle) * 105;
          ai.waitTimer = 0;
          ai.liveStatus = 'Flying With You';
        } else if (ai.lobbyAction === 'chase' && ai.chaseTargetId) {
          const prey = lobby.aiDragons.find(
            (other) => other.id === ai.chaseTargetId && (other.defeatedTimer ?? 0) <= 0
          );
          if (prey) {
            ai.waypointX = prey.x;
            ai.waypointY = prey.y;
            ai.waitTimer = 0;
            ai.isBoosting = true;
            ai.liveStatus = `Playing / Chasing ${prey.name}`;
          }
        } else if (ai.lobbyAction === 'zoom') {
          ai.isBoosting = true;
          ai.liveStatus = 'Zooming · Courtyard';
        }
        if (ai.lobbyActionTimer === 0) {
          ai.lobbyAction = 'none';
          ai.chaseTargetId = null;
          ai.isBoosting = false;
        }
      }

      if (ai.waitTimer > 0) {
        ai.waitTimer = Math.max(0, ai.waitTimer - clampedDt);
        ai.speed += (0 - ai.speed) * (1 - Math.exp(-6 * clampedDt));
      } else {
        const dx = ai.waypointX - ai.x;
        const dy = ai.waypointY - ai.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 56) {
          const roll = Math.random();
          if (ai.archetype === 'sleepy_afk' && roll < 0.55) {
            ai.lobbyAction = 'afk';
            ai.lobbyActionTimer = 6 + Math.random() * 7;
            ai.waitTimer = 2;
            ai.liveStatus = 'AFK · Napping';
          } else if (roll < 0.18) {
            ai.lobbyAction = Math.random() < 0.5 ? 'dance' : 'showoff';
            ai.lobbyActionTimer = 2.8 + Math.random() * 1.5;
          } else if (
            (ai.archetype === 'speedrunner' || ai.archetype === 'doodle_artist' || ai.archetype === 'trash_talker') &&
            roll < 0.42
          ) {
            const candidates = lobby.aiDragons.filter(
              (o) =>
                o.id !== ai.id &&
                !o.confinedZoneId &&
                o.creatureForm !== 'egg' &&
                (o.defeatedTimer ?? 0) <= 0
            );
            const target = candidates[Math.floor(Math.random() * candidates.length)];
            if (target) {
              ai.lobbyAction = 'chase';
              ai.chaseTargetId = target.id;
              ai.lobbyActionTimer = 4 + Math.random() * 3.5;
              ai.liveStatus = `Chasing ${target.name}`;
            }
          } else {
            ai.waitTimer =
              ai.archetype === 'speedrunner' ? 0.5 + Math.random() * 0.9 : 1.4 + Math.random() * 2.8;
            if (Math.random() < 0.75) {
              const z = LOBBY_ZONES[Math.floor(Math.random() * LOBBY_ZONES.length)];
              const a = Math.random() * Math.PI * 2;
              const rawWx = z.x + Math.cos(a) * (z.radius + 95);
              const rawWy = z.y + Math.sin(a) * (z.radius + 95);
              const clampedWp = clampToCitadelCross(rawWx, rawWy, 110);
              ai.waypointX = clampedWp.x;
              ai.waypointY = clampedWp.y;
              ai.liveStatus = `At ${z.title}`;
            } else {
              const randomSquare = Math.random();
              const rawWx =
                randomSquare < 0.72
                  ? CENTER_SQUARE_MIN + 260 + Math.random() * (CENTER_SQUARE_MAX - CENTER_SQUARE_MIN - 520)
                  : randomSquare < 0.86
                    ? WING_MIN + 200 + Math.random() * (WING_MAX - WING_MIN - 400)
                    : OUTER_CITADEL_MIN + 220 + Math.random() * (OUTER_CITADEL_MAX - OUTER_CITADEL_MIN - 440);
              const rawWy =
                randomSquare < 0.72
                  ? CENTER_SQUARE_MIN + 260 + Math.random() * (CENTER_SQUARE_MAX - CENTER_SQUARE_MIN - 520)
                  : randomSquare < 0.86
                    ? OUTER_CITADEL_MIN + 220 + Math.random() * (OUTER_CITADEL_MAX - OUTER_CITADEL_MIN - 440)
                    : WING_MIN + 200 + Math.random() * (WING_MAX - WING_MIN - 400);
              const clampedWp = clampToCitadelCross(rawWx, rawWy, 120);
              ai.waypointX = clampedWp.x;
              ai.waypointY = clampedWp.y;
              ai.liveStatus = 'Exploring Citadel';
            }
          }
        } else {
          ai.targetAngle = Math.atan2(dy, dx);
          const baseAiSpd =
            ai.archetype === 'speedrunner' ? 215 : ai.archetype === 'sleepy_afk' ? 102 : 155;
          const aiTargetSpd =
            ai.lobbyAction === 'zoom' || ai.lobbyAction === 'chase' || ai.isBoosting
              ? baseAiSpd * 1.65
              : baseAiSpd;
          ai.speed += (aiTargetSpd - ai.speed) * (1 - Math.exp(-6 * clampedDt));
        }
      }

      let adiff = ai.targetAngle - ai.angle;
      while (adiff > Math.PI) adiff -= Math.PI * 2;
      while (adiff < -Math.PI) adiff += Math.PI * 2;
      const turn = 4.6 * clampedDt;
      ai.angle = Math.abs(adiff) <= turn ? ai.targetAngle : ai.angle + Math.sign(adiff) * turn;
    }

    if (ai.creatureForm === 'egg') {
      ai.speed = 0;
      ai.wingPhase += clampedDt * 2.5;
      ai.tailPhase += clampedDt * 2.0;
      continue;
    }

    if (ai.confinedZoneId === 'playroom' || ai.confinedZoneId === 'hatchery') {
      // Baby Dragonets inside Dragonet's Playroom actively play & interact with each other, visiting bots & players!
      const playmates = lobby.aiDragons.filter(
        (other) =>
          other.id !== ai.id &&
          (other.defeatedTimer ?? 0) <= 0 &&
          (other.confinedZoneId === 'playroom' ||
            (Math.abs(other.x - PLAYROOM_X) < 250 && Math.abs(other.y - PLAYROOM_Y) < 410))
      );
      if (
        (!ai.playPartnerId || Math.random() < 0.012) &&
        playmates.length > 0
      ) {
        const picked = playmates[Math.floor(Math.random() * playmates.length)];
        ai.playPartnerId = picked.id;
      }

      const partner = playmates.find((m) => m.id === ai.playPartnerId);
      const playerInsidePlayroom = Math.abs(p.x - PLAYROOM_X) < 250 && Math.abs(p.y - PLAYROOM_Y) < 410;

      if (playerInsidePlayroom && Math.hypot(p.x - ai.x, p.y - ai.y) < 165 && Math.random() < 0.025) {
        ai.waypointX = p.x + (Math.random() - 0.5) * 95;
        ai.waypointY = p.y + (Math.random() - 0.5) * 95;
        ai.liveStatus = `Playing with ${p.name}!`;
      } else if (partner && Math.random() < 0.55) {
        ai.waypointX = partner.x + (Math.random() - 0.5) * 70;
        ai.waypointY = partner.y + (Math.random() - 0.5) * 70;
        ai.liveStatus = `Playing Tag w/ ${partner.name.replace(' (Baby)', '')}`;

        if (Math.hypot(partner.x - ai.x, partner.y - ai.y) < 62 && !ai.speechBubble && Math.random() < 0.028) {
          const shortPartner = partner.name.replace(' (Baby)', '');
          const babyLines = [
            `tag ${shortPartner}!! ur it!!`,
            `wheee nice flip ${shortPartner}!!`,
            `catch the bouncy ball ${shortPartner}!!`,
            `hehee look at us go!!`,
          ];
          ai.speechBubble = babyLines[Math.floor(Math.random() * babyLines.length)];
          ai.speechTimer = 3.2;
          ai.activeEmote = Math.random() < 0.5 ? '💃' : '❤️';
          ai.activeEmoteTimer = 2.0;
        }
      } else if (Math.hypot(ai.waypointX - ai.x, ai.waypointY - ai.y) < 30 || Math.random() < 0.015) {
        ai.waypointX = PLAYROOM_X - 205 + Math.random() * 410;
        ai.waypointY = PLAYROOM_Y - 355 + Math.random() * 705;
        ai.liveStatus = 'Playroom · Toy Chase';
      }

      const dx = ai.waypointX - ai.x;
      const dy = ai.waypointY - ai.y;
      ai.targetAngle = Math.atan2(dy, dx);
      let adiff = ai.targetAngle - ai.angle;
      while (adiff > Math.PI) adiff -= Math.PI * 2;
      while (adiff < -Math.PI) adiff += Math.PI * 2;
      ai.angle += Math.sign(adiff) * Math.min(Math.abs(adiff), 5.8 * clampedDt);
      ai.speed += (108 - ai.speed) * (1 - Math.exp(-6 * clampedDt));
      ai.x = Math.max(PLAYROOM_X - 215, Math.min(PLAYROOM_X + 215, ai.x + Math.cos(ai.angle) * ai.speed * clampedDt));
      ai.y = Math.max(PLAYROOM_Y - 365, Math.min(PLAYROOM_Y + 365, ai.y + Math.sin(ai.angle) * ai.speed * clampedDt));
    } else if (ai.confinedZoneId === 'tavern') {
      // Barkeep moves gently behind Tavern bar counter in South Gateway
      if (Math.hypot(ai.waypointX - ai.x, ai.waypointY - ai.y) < 24) {
        ai.waypointX = TAVERN_X - 110 + Math.random() * 220;
        ai.waypointY = TAVERN_Y - 140 + Math.random() * 70;
      }
      const dx = ai.waypointX - ai.x;
      const dy = ai.waypointY - ai.y;
      ai.targetAngle = Math.atan2(dy, dx);
      let adiff = ai.targetAngle - ai.angle;
      while (adiff > Math.PI) adiff -= Math.PI * 2;
      while (adiff < -Math.PI) adiff += Math.PI * 2;
      ai.angle += Math.sign(adiff) * Math.min(Math.abs(adiff), 4 * clampedDt);
      ai.speed += (45 - ai.speed) * (1 - Math.exp(-5 * clampedDt));
      ai.x = Math.max(TAVERN_X - 120, Math.min(TAVERN_X + 120, ai.x + Math.cos(ai.angle) * ai.speed * clampedDt));
      ai.y = Math.max(TAVERN_Y - 145, Math.min(TAVERN_Y - 65, ai.y + Math.sin(ai.angle) * ai.speed * clampedDt));
    } else {
      // Visiting Courtyard Bots greet Dragonets if inside Playroom!
      if (
        Math.abs(ai.x - PLAYROOM_X) < 240 &&
        Math.abs(ai.y - PLAYROOM_Y) < 390 &&
        !ai.speechBubble &&
        Math.random() < 0.018
      ) {
        ai.speechBubble = 'aww look at all the baby dragonets playing!!';
        ai.speechTimer = 3.6;
        ai.activeEmote = '❤️';
        ai.activeEmoteTimer = 2.4;
      }
      const clampedAi = clampToCitadelCross(
        ai.x + Math.cos(ai.angle) * ai.speed * clampedDt,
        ai.y + Math.sin(ai.angle) * ai.speed * clampedDt,
        Math.max(46, ai.radius + 16)
      );
      ai.x = clampedAi.x;
      ai.y = clampedAi.y;
    }

    const aiNearElevation =
      !ai.confinedZoneId &&
      isPointBeyondGroundLevel(ai.x, ai.y, ai.radius + 20);

    const aiIsAirborne =
      ai.confinedZoneId === 'tavern'
        ? false
        : ai.confinedZoneId === 'playroom' || ai.confinedZoneId === 'hatchery'
          ? ai.activeEmote === '💃'
          : (ai.evadeTimer ?? 0) > 0 ||
            ai.isBoosting ||
            aiNearElevation ||
            ai.lobbyAction === 'dance' ||
            ai.lobbyAction === 'showoff' ||
            ai.lobbyAction === 'follow' ||
            ai.lobbyAction === 'zoom' ||
            ai.lobbyAction === 'chase' ||
            ai.speed >= 190;
    ai.isFlying = aiIsAirborne;
    const aiTargetFold = aiIsAirborne ? 0 : 1;
    ai.wingFold =
      (ai.wingFold ?? 1) + (aiTargetFold - (ai.wingFold ?? 1)) * (1 - Math.exp(-8.0 * clampedDt));
    if (aiIsAirborne) {
      ai.wingPhase += clampedDt * (8.5 + (ai.speed / 150) * 4.5);
    } else {
      ai.walkPhase = (ai.walkPhase ?? 0) + clampedDt * (ai.speed > 18 ? 4.4 + (ai.speed / 110) * 5.2 : 0);
    }
    ai.tailPhase += clampedDt * ((aiIsAirborne ? 4.8 : 3.0) + (ai.speed / 150) * 2.6);
    ai.blinkTimer -= clampedDt;
    if (ai.blinkTimer <= 0) {
      ai.isBlinking = !ai.isBlinking;
      ai.blinkTimer = ai.isBlinking ? 0.13 : 2.0 + Math.random() * 3.5;
    }
  }

  // 5. Armored Guard Dragons (patrol -> 5s dispatch -> chase -> Pay Fine/Decline prompt -> hostile combat!)
  const curGuardState = lobby.guardState ?? 'idle';
  for (let i = lobby.guards.length - 1; i >= 0; i--) {
    const g = lobby.guards[i];
    if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - clampedDt);
    if (g.attackCooldown > 0) g.attackCooldown = Math.max(0, g.attackCooldown - clampedDt);
    if (g.swingPhase > 0) g.swingPhase = Math.max(0, g.swingPhase - clampedDt * 4.5);

    // Venom poison DoT ticks on hostile guards
    if ((g.venomTimer ?? 0) > 0 && curGuardState === 'hostile') {
      g.venomTimer = Math.max(0, (g.venomTimer ?? 0) - clampedDt);
      g.venomTickAccum = (g.venomTickAccum ?? 0) + clampedDt;
      if (g.venomTickAccum >= VENOM_TICK_INTERVAL) {
        g.venomTickAccum = 0;
        applyGuardDamage(lobby, g, 10, 'POISON', '#86EFAC');
        if (!lobby.guards.includes(g)) continue;
      }
    }

    g.wingPhase = (g.wingPhase ?? 0) + clampedDt * 6.5;

    const wpList = GUARD_PATROL_WAYPOINTS;
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const dist = Math.hypot(dx, dy);
    const targetAng = Math.atan2(dy, dx);

    if (curGuardState === 'hostile') {
      // Hostile guards actively chase and attack the player!
      let gdiff = targetAng - g.angle;
      while (gdiff > Math.PI) gdiff -= Math.PI * 2;
      while (gdiff < -Math.PI) gdiff += Math.PI * 2;
      g.angle += Math.sign(gdiff) * Math.min(Math.abs(gdiff), 9.5 * clampedDt);

      const attackRange = p.radius + g.radius + 26;
      if (dist > attackRange - 4) {
        const moveSpd = 190;
        const clampedGuard = clampToCitadelCross(
          g.x + Math.cos(g.angle) * moveSpd * clampedDt,
          g.y + Math.sin(g.angle) * moveSpd * clampedDt,
          Math.max(46, g.radius + 14)
        );
        g.x = clampedGuard.x;
        g.y = clampedGuard.y;
      }

      if (dist < attackRange + 8 && g.attackCooldown <= 0) {
        g.attackCooldown = 1.45;
        g.swingPhase = 1.0;
        if ((lobby.playerGuardInvuln ?? 0) <= 0) {
          const guardDmg = 14;
          p.hp = Math.max(0, (p.hp ?? 120) - guardDmg);
          p.eatFlash = 0.25;
          lobby.playerGuardInvuln = 0.55;
          const kb = clampToCitadelCross(
            p.x + Math.cos(targetAng) * 32,
            p.y + Math.sin(targetAng) * 32,
            Math.max(46, p.radius + 16)
          );
          if (!p.isFlying) {
            const kbElev = solveTerrainElevation(kb.x, kb.y, Math.max(22, p.radius * 0.85));
            p.x = kbElev.blocked ? kbElev.exitX : kb.x;
            p.y = kbElev.blocked ? kbElev.exitY : kb.y;
          } else {
            p.x = kb.x;
            p.y = kb.y;
          }
          pushFloatingText(lobby, p.x, p.y - p.radius - 20, `-${guardDmg} GUARD STRIKE`, '#EF4444', 1.1);
          soundFX.playChomp();
        }
      }
    } else if (curGuardState === 'chasing') {
      // Intercept wanted player peacefully and open the Pay Fine / Decline popup!
      const catchDist = p.radius + g.radius + 36;
      const canApprehend = (lobby.guardHitGraceTimer ?? 0) <= 0;
      if (dist < catchDist && canApprehend) {
        lobby.guardState = 'prompt';
        lobby.guardPromptActive = true;
        lobby.player.speed = 0;
        soundFX.playGuardAlert();
        break;
      } else {
        let gdiff = targetAng - g.angle;
        while (gdiff > Math.PI) gdiff -= Math.PI * 2;
        while (gdiff < -Math.PI) gdiff += Math.PI * 2;
        const turnSpeed = dist < 180 ? 14.0 : 7.5;
        g.angle += Math.sign(gdiff) * Math.min(Math.abs(gdiff), turnSpeed * clampedDt);

        const moveSpd = dist < 130 ? 150 : 210;
        const clampedGuard = clampToCitadelCross(
          g.x + Math.cos(g.angle) * moveSpd * clampedDt,
          g.y + Math.sin(g.angle) * moveSpd * clampedDt,
          Math.max(46, g.radius + 14)
        );
        g.x = clampedGuard.x;
        g.y = clampedGuard.y;
      }
    } else {
      // Normal Plaza Perimeter Patrol (also during the 5s dispatch window before they arrive!)
      const wpIdx = (g.patrolWaypointIndex ?? 0) % wpList.length;
      const wp = wpList[wpIdx];
      const wdx = wp.x - g.x;
      const wdy = wp.y - g.y;
      const wdist = Math.hypot(wdx, wdy);

      if (wdist < 65) {
        g.patrolWaypointIndex = (wpIdx + 1) % wpList.length;
      } else {
        const wpAng = Math.atan2(wdy, wdx);
        let gdiff = wpAng - g.angle;
        while (gdiff > Math.PI) gdiff -= Math.PI * 2;
        while (gdiff < -Math.PI) gdiff += Math.PI * 2;
        g.angle += Math.sign(gdiff) * Math.min(Math.abs(gdiff), 5.2 * clampedDt);

        const moveSpd = 105;
        const clampedGuard = clampToCitadelCross(
          g.x + Math.cos(g.angle) * moveSpd * clampedDt,
          g.y + Math.sin(g.angle) * moveSpd * clampedDt,
          Math.max(46, g.radius + 14)
        );
        g.x = clampedGuard.x;
        g.y = clampedGuard.y;
      }
    }
  }

  // Handle Player Defeat if HP drops to 0 after declining the fine -> Straight to DRAGON PRISON!
  if ((p.hp ?? 120) <= 0) {
    const prisonFine = Math.max(45, lobby.guardFineAmount ?? 45);
    p.hp = p.maxHp ?? 120;
    p.x = HUB_X;
    p.y = HUB_Y + 185;
    p.speed = 0;
    lobby.guards = createInitialLobbyGuards();
    lobby.guardState = 'idle';
    lobby.guardPromptActive = false;
    lobby.guardResponseTimer = 0;
    lobby.bountyLevel = 0;
    lobby.wantedTimer = 0;
    lobby.hadGuardBattle = false;
    lobby.energyBlasts = [];
    lobby.captureNotice = `Defeated by Royal Guards! Sent to Dragon Prison (-${prisonFine} Scales Fine)`;
    lobby.captureNoticeTimer = 5.0;
    lobby.playerSpeechBubble = 'Defeated... straight to Dragon Prison!';
    lobby.playerSpeechTimer = 3.5;
    soundFX.playGameOver();
    lobby.onArrestToPrison?.(prisonFine);
  }

  // 6. Smooth Camera Follow
  const camLerp = 1 - Math.exp(-7.5 * clampedDt);
  lobby.cameraX += (p.x - lobby.cameraX) * camLerp;
  lobby.cameraY += (p.y - lobby.cameraY) * camLerp;
}

export function renderLobbyWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  lobby: LobbyWorldState
) {
  const { terrainCanvas, cameraX, cameraY, time } = lobby;

  ctx.save();
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#0B1120');
  skyGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2 - cameraX, height / 2 - cameraY);

  // 1. Blit pre-rendered 5-Biome Courtyard + 720px Gateways + 4 Outer Squares Island
  const terrainScale = terrainCanvas.width / CITADEL_WORLD_SPAN;
  const minX = cameraX - width / 2 - 140;
  const maxX = cameraX + width / 2 + 140;
  const minY = cameraY - height / 2 - 140;
  const maxY = cameraY + height / 2 + 140;

  const sx = Math.max(0, Math.floor((minX - CITADEL_WORLD_MIN) * terrainScale));
  const sy = Math.max(0, Math.floor((minY - CITADEL_WORLD_MIN) * terrainScale));
  const sx2 = Math.min(terrainCanvas.width, Math.ceil((maxX - CITADEL_WORLD_MIN) * terrainScale));
  const sy2 = Math.min(terrainCanvas.height, Math.ceil((maxY - CITADEL_WORLD_MIN) * terrainScale));
  const sw = sx2 - sx;
  const sh = sy2 - sy;

  if (sw > 0 && sh > 0) {
    ctx.drawImage(
      terrainCanvas,
      sx,
      sy,
      sw,
      sh,
      CITADEL_WORLD_MIN + sx / terrainScale,
      CITADEL_WORLD_MIN + sy / terrainScale,
      sw / terrainScale,
      sh / terrainScale
    );
  }

  // Biome Signposts across the 21,600x21,600 Middle Biomes & 4 Outer Squares
  drawBiomeLabel(ctx, 7400, 6200, 'EMBER CALDERA · VOLCANIC ARENAS & LAVA TRIALS', '#FDBA74');
  drawBiomeLabel(ctx, 15000, 6600, 'SKYCROWN HIGH MOUNTAINS · ALPINE PEAKS & SLALOM', '#E2E8F0');
  drawBiomeLabel(ctx, 22400, 6200, 'FROSTPEAK GLADE · SKY & GLACIAL TRIALS', '#BAE6FD');
  drawBiomeLabel(ctx, 7600, 14600, 'REDROCK GRAND CANYON · CHASM GORGE & MESAS', '#FDBA74');
  drawBiomeLabel(ctx, 12400, 16600, 'SUNMEADOW GRASSLANDS · WILDFLOWERS & CROWN TAG', '#BEF264');
  drawBiomeLabel(ctx, 20400, 14600, 'EMERALD WHISPERING HILLS · STEPPED RIDGES & FALLS', '#6EE7B7');
  drawBiomeLabel(ctx, 8800, 21400, 'BLOSSOM BAZAAR · SHOP, BOUTIQUE & SAKURA', '#FBCFE8');
  drawBiomeLabel(ctx, 15800, 21200, 'SUNFIRE SCORCHED DESERT · DUNES, OASES & TREASURE', '#FDE047');
  drawBiomeLabel(ctx, 22800, 20400, 'STARLIGHT CRYSTAL RUINS · GEM & ELDER RAIDS', '#DDD6FE');
  drawBiomeLabel(ctx, HUB_X, OUTER_CITADEL_MIN + 760, 'NORTH OUTER SQUARE · TRAINING & 2D ARCADE PLAZA', '#38BDF8');
  drawBiomeLabel(ctx, OUTER_CITADEL_MAX - 950, HUB_Y - 760, 'EAST OUTER SQUARE · NURSERY GARDENS', '#FDBA74');
  drawBiomeLabel(ctx, HUB_X, OUTER_CITADEL_MAX - 760, 'SOUTH OUTER SQUARE · COZY TERRACE & TAVERN YARD', '#FBCFE8');
  drawBiomeLabel(ctx, OUTER_CITADEL_MIN + 950, HUB_Y - 760, 'WEST OUTER SQUARE · GUARD PARADE & SANCTUM YARD', '#DDD6FE');

  if (lobby.scorchMarks.length > 0) {
    drawScorchMarks(ctx, lobby.scorchMarks, minX, maxX, minY, maxY);
  }

  // 1B. Deep Sunken 3D Chasms & Calderas (Drawn below ground entities!)
  renderSunkenCanyonAndVolcanos3D(ctx, minX, maxX, minY, maxY, time);

  // 2A. Render Walk-In Outer Edge Building Interiors (Floor, Walls, Open South Doorway, Furniture, Eggs & Consoles)
  const cozyCfg = lobby.cozyConfig || DEFAULT_COZY_CONFIG;
  const outerIds = new Set<string>(OUTER_EDGE_BUILDINGS.map((b) => b.id));
  for (const b of OUTER_EDGE_BUILDINGS) {
    if (
      b.x + b.halfW + 120 < minX ||
      b.x - b.halfW - 120 > maxX ||
      b.y + b.halfH + 120 < minY ||
      b.y - b.halfH - 120 > maxY
    ) {
      continue;
    }
    drawOuterBuildingInterior(ctx, b, lobby, cozyCfg, time);
  }

  // 2B. Render Classic Biome Arena Zones
  for (const zone of LOBBY_ZONES) {
    if (outerIds.has(zone.id)) continue;
    if (
      zone.x + 240 < minX ||
      zone.x - 240 > maxX ||
      zone.y + 240 < minY ||
      zone.y - 240 > maxY
    ) {
      continue;
    }
    const isNear = lobby.nearbyZone?.id === zone.id;
    drawLobbyBuildingZone(ctx, zone, time, isNear, Boolean(lobby.fountainClaimedToday));
  }

  // 3A. Ground-level Dragon Scales pickups
  for (const sc of lobby.sparkCoins) {
    if (sc.respawnTimer > 0 || (sc.altitude ?? 0) > 0) continue;
    if (sc.x < minX || sc.x > maxX || sc.y < minY || sc.y > maxY) continue;
    const bob = Math.sin(time * 3.5 + sc.phase) * 2.8;
    ctx.save();
    ctx.translate(sc.x, sc.y + bob);
    ctx.fillStyle = '#34D399';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, -1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Armored Guard Soldiers
  for (const g of lobby.guards) {
    if (g.x < minX || g.x > maxX || g.y < minY || g.y > maxY) continue;
    drawArmoredSoldier(
      ctx,
      g,
      time,
      lobby.guardState === 'chasing' || lobby.guardState === 'hostile',
      lobby.guardState === 'hostile'
    );
  }

  // 5. Split Dragons into Grounded vs Flying (for true 2.5D Y-sorted occlusion behind & in front of 3D mountains/mesas!)
  const groundedDragons: Array<{ dragon: Dragon; isSelected: boolean; isHovered: boolean }> = [];
  const flyingDragons: Array<{ dragon: Dragon; isSelected: boolean; isHovered: boolean }> = [];
  for (const ai of lobby.aiDragons) {
    if ((ai.defeatedTimer ?? 0) > 0) continue;
    const entry = {
      dragon: ai,
      isSelected: lobby.selectedDragonId === ai.id,
      isHovered: lobby.hoveredDragonId === ai.id,
    };
    if (ai.isFlying) flyingDragons.push(entry);
    else groundedDragons.push(entry);
  }
  const playerEntry = { dragon: lobby.player, isSelected: false, isHovered: false };
  if (lobby.player.isFlying) flyingDragons.push(playerEntry);
  else groundedDragons.push(playerEntry);

  const visibleElevated = ELEVATED_TERRAIN_FEATURES.filter(
    (f) =>
      f.kind !== 'volcanic_crater' &&
      f.x + f.rx + 260 >= minX &&
      f.x - f.rx - 260 <= maxX &&
      f.y + f.ry + 180 >= minY &&
      f.y - f.ry - f.height - 180 <= maxY
  );

  // Merge Grounded Dragons + 2.5D Elevated Cliffs/Mountains by southern ground base Y
  type DepthNode =
    | { kind: 'dragon'; sortY: number; item: { dragon: Dragon; isSelected: boolean; isHovered: boolean } }
    | { kind: 'terrain'; sortY: number; feat: ElevatedTerrainFeature };
  const depthQueue: DepthNode[] = [];
  for (const item of groundedDragons) {
    if (item.dragon.x < minX || item.dragon.x > maxX || item.dragon.y < minY || item.dragon.y > maxY) continue;
    depthQueue.push({ kind: 'dragon', sortY: item.dragon.y, item });
  }
  for (const feat of visibleElevated) {
    depthQueue.push({ kind: 'terrain', sortY: feat.y + feat.ry * 0.42, feat });
  }
  depthQueue.sort((a, b) => a.sortY - b.sortY);

  const drawDragonShadow = (d: Dragon, air: number) => {
    const shX = d.x + d.radius * (0.2 + air * 0.52);
    const shY = d.y + d.radius * (0.26 + air * 0.88);
    const shScale = 1 - air * 0.16;
    ctx.save();
    ctx.translate(shX, shY);
    ctx.rotate(d.angle);
    ctx.scale(shScale, shScale);
    ctx.fillStyle = `rgba(15, 23, 42, ${0.32 - air * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, d.radius * (0.86 + air * 0.09), d.radius * (0.58 - air * 0.02), 0, 0, Math.PI * 2);
    ctx.fill();
    if (air > 0.1) {
      ctx.globalAlpha = air * 0.85;
      const wSpan = d.radius * (1.22 - Math.sin(d.wingPhase) * 0.16) * (0.45 + air * 0.55);
      ctx.beginPath();
      ctx.ellipse(-d.radius * 0.05, -wSpan * 0.72, d.radius * 0.5, wSpan * 0.52, -0.2, 0, Math.PI * 2);
      ctx.ellipse(-d.radius * 0.05, wSpan * 0.72, d.radius * 0.5, wSpan * 0.52, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawDragonBody = (item: { dragon: Dragon; isSelected: boolean; isHovered: boolean }) => {
    const d = item.dragon;
    const wf = typeof d.wingFold === 'number' ? d.wingFold : d.isFlying === false ? 1 : 0;
    const air = 1 - wf;
    const liftY = air * 22;
    const flyScale = 1 + air * 0.14;
    if (item.isSelected || item.isHovered) {
      ctx.save();
      ctx.strokeStyle = item.isSelected ? '#FDE047' : '#38BDF8';
      ctx.lineWidth = item.isSelected ? 3.5 : 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(d.x, d.y - liftY, d.radius * flyScale * 1.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const aiCast = d as Partial<LobbyAiDragon>;
    if (aiCast.creatureForm === 'egg') {
      drawEggCreature(ctx, aiCast as LobbyAiDragon, time);
    } else {
      ctx.save();
      if (air > 0.01) {
        ctx.translate(d.x, d.y - liftY);
        ctx.scale(flyScale, flyScale);
        ctx.translate(-d.x, -d.y);
      }
      drawCuteDragon(ctx, d, time, false, d.isPlayer ? 'self' : 'neutral');
      ctx.restore();
    }
  };

  // Render Grounded Dragons interleaved with 2.5D 3D Mountains, Mesas, Hills, Buttes & Crystal Spires!
  for (const node of depthQueue) {
    if (node.kind === 'dragon') {
      drawDragonShadow(node.item.dragon, 0);
      drawDragonBody(node.item);
    } else {
      renderElevatedFeature3D(ctx, node.feat, time);
    }
  }

  // Render High-Altitude SKY SCALES atop the 3D peaks & mesas (+10 Scales reward)
  for (const sc of lobby.sparkCoins) {
    if (sc.respawnTimer > 0 || !(sc.altitude && sc.altitude > 0)) continue;
    if (sc.x < minX || sc.x > maxX || sc.y - sc.altitude < minY - 120 || sc.y - sc.altitude > maxY + 120) continue;
    const drawY = sc.y - sc.altitude * 0.88 + Math.sin(time * 3.8 + sc.phase) * 4;
    ctx.save();
    ctx.translate(sc.x, drawY);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(11, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Render Flying Dragons cleanly ABOVE all 3D mountain peaks, canyons & cliffs!
  flyingDragons.sort((a, b) => (a.dragon.isPlayer ? 1 : b.dragon.isPlayer ? -1 : 0));
  for (const item of flyingDragons) {
    const d = item.dragon;
    if (d.x < minX || d.x > maxX || d.y < minY || d.y > maxY) continue;
    const wf = typeof d.wingFold === 'number' ? d.wingFold : 0;
    const air = 1 - wf;
    drawDragonShadow(d, air);
    drawDragonBody(item);
  }

  // 5b. Magical Sphere of Life around the Fountain (when player is at max level)
  if (lobby.sphereOfLife?.active) {
    const s = lobby.sphereOfLife;
    if (s.x + 120 >= minX && s.x - 120 <= maxX && s.y + 120 >= minY && s.y - 120 <= maxY) {
      drawSphereOfLife(ctx, s, time);
    }
  }

  // 6. Energy Blasts, Particles & Floating Combat Text
  if (lobby.energyBlasts.length > 0) {
    drawEnergyBlasts(ctx, lobby.energyBlasts);
  }

  for (const pt of lobby.ambientParticles) {
    if (pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) continue;
    const lifeRatio = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.alpha * lifeRatio;
    if (pt.label) {
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = pt.color;
      ctx.textAlign = 'center';
      ctx.fillText(pt.label, pt.x, pt.y);
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const ft of lobby.floatingTexts) {
    if (ft.x < minX || ft.x > maxX || ft.y < minY || ft.y > maxY) continue;
    const progress = 1 - ft.life / ft.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * progress);
    ctx.font = `700 ${Math.round(14 * ft.scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // 7. MMO Wayfinder Compass Arrow
  if (lobby.trackedTarget) {
    let tx = 0;
    let ty = 0;
    let tColor = '#FBBF24';
    let found = false;
    if (lobby.trackedTarget.kind === 'dragon') {
      const td = lobby.aiDragons.find(
        (a) => a.id === lobby.trackedTarget?.id && (a.defeatedTimer ?? 0) <= 0
      );
      if (td) {
        tx = td.x;
        ty = td.y;
        tColor = '#38BDF8';
        found = true;
      }
    } else {
      const tz = LOBBY_ZONES.find((z) => z.id === lobby.trackedTarget?.id);
      if (tz) {
        tx = tz.x;
        ty = tz.y;
        tColor = tz.accentColor;
        found = true;
      }
    }
    if (found) {
      const dx = tx - lobby.player.x;
      const dy = ty - lobby.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 75) {
        const ang = Math.atan2(dy, dx);
        const orbitR = lobby.player.radius * 2.15 + 10;
        const ax = lobby.player.x + Math.cos(ang) * orbitR;
        const ay = lobby.player.y + Math.sin(ang) * orbitR;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = tColor;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-7, -6.5);
        ctx.lineTo(-3.5, 0);
        ctx.lineTo(-7, 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        const mDist = `${Math.round(dist / 10)}m`;
        ctx.strokeText(mDist, ax, ay + 15);
        ctx.fillStyle = tColor;
        ctx.fillText(mDist, ax, ay + 15);
        ctx.restore();
      }
    }
  }

  // 8. Speech & Typing Bubbles (lifted when flying)
  for (const ai of lobby.aiDragons) {
    if ((ai.defeatedTimer ?? 0) > 0) continue;
    if (ai.x < minX || ai.x > maxX || ai.y < minY || ai.y > maxY) continue;
    const aiLift = ai.isFlying ? (1 - (ai.wingFold ?? 0)) * 22 : 0;
    if (ai.isTyping) {
      drawTypingBubble(ctx, ai.x, ai.y - aiLift - ai.radius * 1.45 - 30, time);
    } else if (ai.speechBubble) {
      drawSpeechBubble(ctx, ai.x, ai.y - aiLift - ai.radius * 1.45 - 30, ai.speechBubble, false);
    }
  }
  if (lobby.playerSpeechBubble) {
    const pLift = lobby.player.isFlying ? (1 - (lobby.player.wingFold ?? 0)) * 22 : 0;
    drawSpeechBubble(
      ctx,
      lobby.player.x,
      lobby.player.y - pLift - lobby.player.radius * 1.45 - 30,
      lobby.playerSpeechBubble,
      true
    );
  }

  ctx.restore();
}

function renderSunkenCanyonAndVolcanos3D(
  ctx: CanvasRenderingContext2D,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  time: number
) {
  // A) Deep Redrock Grand Canyon Chasm (visible sunken cliff strata walls + animated turquoise river + 3D stone bridge)
  if (maxX >= 4200 && minX <= 8200 && maxY >= 10200 && minY <= 18400) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Sunken North Rim Inner Cliff Wall with layered strata (shifted downward into chasm to show depth)
    const chasmLayers = [
      { dy: 0, width: 570, color: '#9A3412' },
      { dy: 28, width: 495, color: '#7C2D12' },
      { dy: 58, width: 420, color: '#451A03' },
      { dy: 90, width: 325, color: '#1C1917' },
    ];
    for (const cl of chasmLayers) {
      ctx.save();
      ctx.translate(0, cl.dy);
      ctx.strokeStyle = cl.color;
      ctx.lineWidth = cl.width;
      ctx.beginPath();
      ctx.moveTo(5200, 10800);
      ctx.bezierCurveTo(6400, 12800, 4900, 15200, 7100, 17800);
      ctx.stroke();
      ctx.restore();
    }

    // Animated Turquoise Gorge River deep at the bottom of the canyon (shifted +108px down in 2.5D depth)
    ctx.save();
    ctx.translate(0, 108);
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 175;
    ctx.beginPath();
    ctx.moveTo(5200, 10800);
    ctx.bezierCurveTo(6400, 12800, 4900, 15200, 7100, 17800);
    ctx.stroke();

    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 56;
    ctx.setLineDash([120, 85]);
    ctx.lineDashOffset = -time * 55;
    ctx.beginPath();
    ctx.moveTo(5200, 10800);
    ctx.bezierCurveTo(6400, 12800, 4900, 15200, 7100, 17800);
    ctx.stroke();
    ctx.restore();

    // Rim highlight lip
    ctx.strokeStyle = '#F59E0B';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(5200, 10800);
    ctx.bezierCurveTo(6400, 12800, 4900, 15200, 7100, 17800);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 3D Stone Canyon Arch Bridge crossing the Chasm at CANYON_BRIDGE_CENTER (walkable!)
    const bx = CANYON_BRIDGE_CENTER.x;
    const by = CANYON_BRIDGE_CENTER.y;
    const bw = CANYON_BRIDGE_CENTER.halfW * 2;
    const bh = CANYON_BRIDGE_CENTER.halfH * 2;
    // Bridge shadow far down on gorge river
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2 + 24, by - bh / 2 + 115, bw, bh, 18);
    ctx.fill();
    // 3D Arch stone thickness underneath bridge
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2, by - bh / 2 + 26, bw, bh, 16);
    ctx.fill();
    // Bridge walkway deck
    ctx.fillStyle = '#D6C3A5';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2, by - bh / 2, bw, bh, 16);
    ctx.fill();
    ctx.stroke();
    // North & South Stone Parapet Railings
    ctx.fillStyle = '#A8967A';
    ctx.fillRect(bx - bw / 2 + 14, by - bh / 2 - 10, bw - 28, 22);
    ctx.fillRect(bx - bw / 2 + 14, by + bh / 2 - 12, bw - 28, 22);
    ctx.restore();
  }

  // B) Sunken Volcanic Lava Calderas in Ember Caldera (2.5D crater rim dropping to glowing molten lava)
  for (const f of ELEVATED_TERRAIN_FEATURES) {
    if (f.kind !== 'volcanic_crater') continue;
    if (f.x + f.rx + 90 < minX || f.x - f.rx - 90 > maxX || f.y + f.ry + 90 < minY || f.y - f.ry - 90 > maxY) {
      continue;
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    // Volcanic outer basalt rim ridge
    ctx.fillStyle = '#44403C';
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, f.rx + 26, f.ry + 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Deep recessed crater wall
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.ellipse(0, 6, f.rx, f.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glowing sunken magma lake shifted downward into the crater pit
    const pulse = 1 + Math.sin(time * 2.5 + f.x) * 0.03;
    const lg = ctx.createRadialGradient(0, 26, 20, 0, 26, f.rx * 0.88);
    lg.addColorStop(0, '#FEF08A');
    lg.addColorStop(0.45, '#F97316');
    lg.addColorStop(1, '#B91C1C');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, 26, f.rx * 0.88 * pulse, f.ry * 0.82 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function renderElevatedFeature3D(
  ctx: CanvasRenderingContext2D,
  f: ElevatedTerrainFeature,
  time: number
) {
  ctx.save();
  ctx.translate(f.x, f.y);

  if (f.kind === 'snow_mountain') {
    const rx = f.rx;
    const ry = f.ry;
    const h = f.height;
    const apexY = -h * 1.15;

    // 1. Long SE Mountain Cast Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, apexY * 0.72);
    ctx.lineTo(rx * 1.48, ry * 0.72);
    ctx.lineTo(rx * 0.35, ry * 1.18);
    ctx.lineTo(-rx * 0.92, ry * 0.42);
    ctx.closePath();
    ctx.fill();

    // 2. Foothill Rim Border (clearly signals solid cliff wall when grounded)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 8, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Multi-Faceted 3D Mountain Granite Slopes rising to Apex (0, apexY)
    // West sunlit face
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(-rx, 10);
    ctx.lineTo(-rx * 0.48, ry * 0.85);
    ctx.closePath();
    ctx.fill();

    // Front-West slate face
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(-rx * 0.48, ry * 0.85);
    ctx.lineTo(rx * 0.08, ry * 0.98);
    ctx.closePath();
    ctx.fill();

    // Front-East shaded cliff face
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(rx * 0.08, ry * 0.98);
    ctx.lineTo(rx * 0.65, ry * 0.72);
    ctx.closePath();
    ctx.fill();

    // Deep East shadow face
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(rx * 0.65, ry * 0.72);
    ctx.lineTo(rx, 8);
    ctx.closePath();
    ctx.fill();

    // Sharp Vertical Granite Ridge Edge Lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(-rx * 0.48, ry * 0.85);
    ctx.moveTo(0, apexY);
    ctx.lineTo(rx * 0.08, ry * 0.98);
    ctx.stroke();

    // 4. Layered 3D Snow Cap Draping Down the Ridges
    // Sunlit Pure White Left Snow Slope
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(-rx * 0.56, apexY * 0.25);
    ctx.lineTo(-rx * 0.34, apexY * 0.02);
    ctx.lineTo(-rx * 0.22, apexY * 0.22);
    ctx.lineTo(-rx * 0.05, apexY * -0.14);
    ctx.lineTo(rx * 0.04, apexY * 0.18);
    ctx.closePath();
    ctx.fill();

    // Shaded Glacial Blue-Silver Right Snow Slope
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(rx * 0.04, apexY * 0.18);
    ctx.lineTo(rx * 0.22, apexY * -0.05);
    ctx.lineTo(rx * 0.36, apexY * 0.22);
    ctx.lineTo(rx * 0.55, apexY * 0.28);
    ctx.closePath();
    ctx.fill();
  } else if (f.kind === 'canyon_mesa') {
    const rx = f.rx;
    const ry = f.ry;
    const h = f.height;
    // 1. Cast Shadow
    ctx.fillStyle = 'rgba(28, 25, 23, 0.36)';
    ctx.beginPath();
    ctx.roundRect(-rx + 36, -ry + 44, rx * 2, ry * 2, 110);
    ctx.fill();

    // 2. Vertical Striated 2.5D Cliff Wall (rising from base to top plateau shifted -h in Y)
    const wallBands = [
      { offset: 0, color: '#7C2D12' },
      { offset: h * 0.32, color: '#9A3412' },
      { offset: h * 0.65, color: '#C2410C' },
      { offset: h * 0.9, color: '#EA580C' },
    ];
    for (const wb of wallBands) {
      ctx.fillStyle = wb.color;
      ctx.beginPath();
      ctx.roundRect(-rx, -ry - wb.offset, rx * 2, ry * 2, 110);
      ctx.fill();
    }

    // 3. Top Flat Sandstone Mesa Plateau shifted UP by -h
    const topGrad = ctx.createLinearGradient(0, -ry - h, 0, ry - h);
    topGrad.addColorStop(0, '#FBBF24');
    topGrad.addColorStop(0.55, '#F59E0B');
    topGrad.addColorStop(1, '#D97706');
    ctx.fillStyle = topGrad;
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-rx * 0.94, -ry * 0.94 - h, rx * 1.88, ry * 1.88, 100);
    ctx.fill();
    ctx.stroke();

    // Mesa Plateau Surface Details
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(-rx * 0.35, -h - 20, 26, 0, Math.PI * 2);
    ctx.arc(rx * 0.42, -h + 34, 19, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.kind === 'high_hill') {
    const rx = f.rx;
    const ry = f.ry;
    const h = f.height;
    // Drop Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(24, 28, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    // Earthy Stone Vertical Cliff Face rising from hill base to -h
    const hillCliffColors = ['#44403C', '#57534E', '#78716C'];
    for (let s = 0; s < 3; s++) {
      ctx.fillStyle = hillCliffColors[s];
      ctx.beginPath();
      ctx.ellipse(0, -(s * h) / 3, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lush Sunlit Emerald Crest Plateau shifted UP by -h
    ctx.fillStyle = '#2F855A';
    ctx.beginPath();
    ctx.ellipse(0, -h, rx * 0.97, ry * 0.97, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#48BB78';
    ctx.strokeStyle = '#9AE6B4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -h - 6, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Animated Cascading Waterfall pouring off the 2.5D cliff edge
    if (f.waterfall) {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(-42, -h + ry * 0.35, 84, h + ry * 0.65, 16);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -time * 95;
      for (const lx of [-20, 0, 20]) {
        ctx.beginPath();
        ctx.moveTo(lx, -h + ry * 0.42);
        ctx.lineTo(lx, ry * 0.98);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      // Splash foam rings at cliff bottom
      ctx.fillStyle = 'rgba(224, 242, 254, 0.8)';
      ctx.beginPath();
      ctx.ellipse(0, ry * 0.98, 65 + Math.sin(time * 7) * 8, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.kind === 'desert_butte') {
    const rx = f.rx;
    const ry = f.ry;
    const h = f.height;
    ctx.fillStyle = 'rgba(120, 53, 15, 0.32)';
    ctx.beginPath();
    ctx.ellipse(38, 36, rx * 1.12, ry * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stepped 3D Sandstone Butte Pillars
    for (let b = 0; b < 4; b++) {
      const fScale = 1 - b * 0.11;
      const yOff = -(b * h) / 3.2;
      ctx.fillStyle = b === 0 ? '#92400E' : b === 1 ? '#B45309' : b === 2 ? '#D97706' : '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(-rx * fScale, -ry * fScale + yOff, rx * 2 * fScale, ry * 2 * fScale, 55);
      ctx.fill();
    }
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-rx * 0.67, -ry * 0.67 - h * 0.94, rx * 1.34, ry * 1.34, 48);
    ctx.stroke();
  } else if (f.kind === 'crystal_spire') {
    const rx = f.rx;
    const ry = f.ry;
    const h = f.height;
    const apexY = -h * 1.18;
    // Arcane Ground Crater Shadow & Halo
    ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 12, rx * 1.15, ry * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left sunlit crystal prism wall
    ctx.fillStyle = '#C084FC';
    ctx.strokeStyle = '#F5D0FE';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(-rx * 0.85, 0);
    ctx.lineTo(-rx * 0.15, ry * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front amethyst crystal prism wall
    ctx.fillStyle = '#9333EA';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(-rx * 0.15, ry * 0.88);
    ctx.lineTo(rx * 0.42, ry * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Deep shaded right crystal wall
    ctx.fillStyle = '#581C87';
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(rx * 0.42, ry * 0.72);
    ctx.lineTo(rx * 0.88, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing prism peak tip
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, apexY + 8, 9 + Math.sin(time * 4 + f.x) * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawArmoredSoldier(
  ctx: CanvasRenderingContext2D,
  g: LobbyGuardSoldier,
  time: number,
  alertMode = false,
  hostileMode = false
) {
  ctx.save();
  ctx.translate(g.x, g.y);

  // Soft drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
  ctx.beginPath();
  ctx.ellipse(2, 14, g.radius * 1.05, g.radius * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(g.angle);

  const isHit = g.hitFlash > 0;
  const slateDark = isHit ? '#FCA5A5' : '#334155';
  const slateMid = isHit ? '#FECACA' : '#475569';
  const armorSteel = isHit ? '#FEE2E2' : '#94A3B8';
  const armorDark = isHit ? '#F87171' : '#64748B';
  const armorHighlight = isHit ? '#FFFFFF' : '#E2E8F0';

  // 1. Long Segmented Armored Tail behind dragon (2x length)
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.4;
  ctx.fillStyle = slateDark;
  const tailSway = Math.sin(time * 3 + (g.patrolWaypointIndex ?? 0)) * 9;
  ctx.beginPath();
  ctx.moveTo(-g.radius * 0.65, -g.radius * 0.2);
  ctx.quadraticCurveTo(-g.radius * 1.9, tailSway, -g.radius * 3.1, tailSway * 1.45);
  ctx.lineTo(-g.radius * 2.8, tailSway * 1.15 + 5);
  ctx.quadraticCurveTo(-g.radius * 1.65, tailSway * 0.6 + 6, -g.radius * 0.65, g.radius * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail steel flanged guard mace tip
  ctx.fillStyle = armorSteel;
  ctx.beginPath();
  ctx.arc(-g.radius * 3.1, tailSway * 1.45, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 2. Armored Steel Dragon Wings (flapping with g.wingPhase)
  const flap = Math.sin(g.wingPhase ?? 0);
  const wingSpan = g.radius * (1.1 + flap * 0.32);
  const wingPitch = flap * 0.22;

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(-g.radius * 0.15, side * (g.radius * 0.35));
    ctx.rotate(side * (0.45 + wingPitch));

    // Wing steel membrane
    ctx.fillStyle = armorDark;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wingSpan * 0.45, side * (wingSpan * 0.35), wingSpan, side * (wingSpan * 0.85));
    ctx.quadraticCurveTo(wingSpan * 0.65, side * (wingSpan * 0.55), wingSpan * 0.35, side * (wingSpan * 0.45));
    ctx.quadraticCurveTo(wingSpan * 0.2, side * (wingSpan * 0.25), 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wing steel bone spar & armored plate trim
    ctx.strokeStyle = armorHighlight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(wingSpan, side * (wingSpan * 0.85));
    ctx.stroke();

    // Steel wing shoulder pauldron
    ctx.fillStyle = armorSteel;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, side * 3, g.radius * 0.42, g.radius * 0.3, side * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // 3. Dragon Body (slate base)
  ctx.fillStyle = slateMid;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(-g.radius * 0.05, 0, g.radius * 0.82, g.radius * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4. Gray Steel Cuirass (Heavy Chest & Back Plate Armor)
  ctx.fillStyle = armorSteel;
  ctx.beginPath();
  ctx.ellipse(-g.radius * 0.08, 0, g.radius * 0.68, g.radius * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Steel Cuirass Highlight & Center Royal Crest
  ctx.fillStyle = armorHighlight;
  ctx.beginPath();
  ctx.ellipse(-g.radius * 0.1, -g.radius * 0.14, g.radius * 0.48, g.radius * 0.18, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Golden Citadel Emblem Rivet
  ctx.fillStyle = '#F59E0B';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-g.radius * 0.08, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 5. Armored Dragon Head & Horned Helmet
  ctx.fillStyle = slateDark;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(g.radius * 0.62, 0, g.radius * 0.48, g.radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Steel Horned Helmet covering top of head
  ctx.fillStyle = armorDark;
  ctx.beginPath();
  ctx.ellipse(g.radius * 0.52, 0, g.radius * 0.38, g.radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Two steel armored horns swept back
  for (const side of [-1, 1]) {
    ctx.fillStyle = armorSteel;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(g.radius * 0.45, side * (g.radius * 0.22));
    ctx.quadraticCurveTo(
      g.radius * 0.15,
      side * (g.radius * 0.6),
      -g.radius * 0.35,
      side * (g.radius * 0.52)
    );
    ctx.quadraticCurveTo(
      g.radius * 0.2,
      side * (g.radius * 0.35),
      g.radius * 0.52,
      side * (g.radius * 0.12)
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Steel Visor with Gleaming Eye Slits (Alert Cyan/Gold)
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(g.radius * 0.68, -6, 5, 12);
  ctx.fillStyle = g.shieldColor === '#F59E0B' ? '#FBBF24' : '#38BDF8';
  ctx.beginPath();
  ctx.roundRect(g.radius * 0.7, -4.5, 4, 9, 1.5);
  ctx.fill();

  // Citadel Guard Steel Shield on side
  ctx.save();
  ctx.translate(g.radius * 0.15, -g.radius * 0.62);
  ctx.rotate(-0.1);
  ctx.fillStyle = armorSteel;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-4, -8, 11, 16, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = g.shieldColor || '#64748B';
  ctx.beginPath();
  ctx.arc(1.5, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Overhead Guard Dragon Nameplate & Armor Health Bar (unrotated)
  const hpRatio = Math.max(0, Math.min(1, g.hp / g.maxHp));
  const barW = 68;
  const barY = -g.radius - 18;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  ctx.roundRect(-barW / 2, barY, barW, 6.5, 3);
  ctx.fill();
  ctx.fillStyle = hostileMode ? '#EF4444' : '#38BDF8';
  if (hpRatio > 0) {
    ctx.beginPath();
    ctx.roundRect(-barW / 2 + 1, barY + 1, Math.max(3, (barW - 2) * hpRatio), 4.5, 2);
    ctx.fill();
  }

  ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
  const label = hostileMode
    ? `! Guard ${g.name} (Hostile)`
    : alertMode
      ? `! Guard ${g.name} (Intercepting)`
      : `Guard ${g.name}`;
  ctx.strokeText(label, 0, barY - 6);
  ctx.fillStyle = hostileMode ? '#FCA5A5' : alertMode ? '#FDE047' : '#E2E8F0';
  ctx.fillText(label, 0, barY - 6);

  // Soft Royal Guard Patrol / Intercept / Hostile Aura Pulse
  ctx.strokeStyle = hostileMode
    ? `rgba(239, 68, 68, ${0.58 + Math.sin(time * 12) * 0.25})`
    : alertMode
      ? `rgba(245, 158, 11, ${0.42 + Math.sin(time * 8) * 0.22})`
      : `rgba(148, 163, 184, ${0.25 + Math.sin(time * 4) * 0.12})`;
  ctx.lineWidth = hostileMode || alertMode ? 3 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, g.radius + (hostileMode || alertMode ? 16 : 12), 0, Math.PI * 2);
  ctx.stroke();

  if ((g.venomTimer ?? 0) > 0) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, g.radius + 8, time * 2.5, time * 2.5 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

export function renderPlazaMinimap(
  ctx: CanvasRenderingContext2D,
  size: number,
  lobby: LobbyWorldState
) {
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(0, 0, size, size);

  const sx = size / CITADEL_WORLD_SPAN;
  const sy = size / CITADEL_WORLD_SPAN;
  const mx = (wx: number) => (wx - CITADEL_WORLD_MIN) * sx;
  const my = (wy: number) => (wy - CITADEL_WORLD_MIN) * sy;

  const cMinX = mx(CENTER_SQUARE_MIN);
  const cMaxX = mx(CENTER_SQUARE_MAX);
  const cMinY = my(CENTER_SQUARE_MIN);
  const cMaxY = my(CENTER_SQUARE_MAX);
  const wMinX = mx(WING_MIN);
  const wMaxX = mx(WING_MAX);
  const wMinY = my(WING_MIN);
  const wMaxY = my(WING_MAX);
  const oMinX = mx(OUTER_CITADEL_MIN);
  const oMaxX = mx(OUTER_CITADEL_MAX);
  const oMinY = my(OUTER_CITADEL_MIN);
  const oMaxY = my(OUTER_CITADEL_MAX);
  const nGwMinY = my(NORTH_GW_MIN);
  const sGwMaxY = my(SOUTH_GW_MAX);
  const wGwMinX = mx(WEST_GW_MIN);
  const eGwMaxX = mx(EAST_GW_MAX);
  const midX = mx(HUB_X);
  const midY = my(HUB_Y);

  // 4 True Outer Squares Beyond the 10-Dragon Building Gateways
  const sideRects: Array<[number, number, number, number, string]> = [
    [wMinX, oMinY, wMaxX - wMinX, nGwMinY - oMinY, 'rgba(56, 189, 248, 0.24)'],   // North Outer Square
    [eGwMaxX, wMinY, oMaxX - eGwMaxX, wMaxY - wMinY, 'rgba(251, 146, 60, 0.24)'], // East Outer Square
    [wMinX, sGwMaxY, wMaxX - wMinX, oMaxY - sGwMaxY, 'rgba(244, 114, 182, 0.24)'], // South Outer Square
    [oMinX, wMinY, wGwMinX - oMinX, wMaxY - wMinY, 'rgba(192, 132, 252, 0.24)'], // West Outer Square
  ];
  for (const [rx, ry, rw, rh, fill] of sideRects) {
    ctx.fillStyle = fill;
    ctx.fillRect(rx, ry, rw, rh);
  }

  // 4 720px Building Gateway Strips between Giant Biome Square & 4 Outer Squares
  ctx.fillStyle = 'rgba(226, 212, 188, 0.42)';
  ctx.fillRect(wMinX, nGwMinY, wMaxX - wMinX, cMinY - nGwMinY);
  ctx.fillRect(cMaxX, wMinY, eGwMaxX - cMaxX, wMaxY - wMinY);
  ctx.fillRect(wMinX, cMaxY, wMaxX - wMinX, sGwMaxY - cMaxY);
  ctx.fillRect(wGwMinX, wMinY, cMinX - wGwMinX, wMaxY - wMinY);

  // Giant Center Biome Square (All 9 outer biomes + central Grasslands & Royal Courtyard)
  ctx.fillStyle = 'rgba(82, 163, 92, 0.28)'; // Sunmeadow Grasslands base
  ctx.fillRect(cMinX, cMinY, cMaxX - cMinX, cMaxY - cMinY);

  // NW: Ember Caldera
  ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
  ctx.fillRect(cMinX, cMinY, mx(10800) - cMinX, my(10800) - cMinY);
  // N: Skycrown High Mountains
  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.fillRect(mx(10800), cMinY, mx(19200) - mx(10800), my(11800) - cMinY);
  // NE: Frostpeak Glade
  ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
  ctx.fillRect(mx(19200), cMinY, cMaxX - mx(19200), my(11400) - cMinY);
  // W: Redrock Grand Canyon
  ctx.fillStyle = 'rgba(194, 65, 12, 0.28)';
  ctx.fillRect(cMinX, my(10800), mx(10600) - cMinX, my(18600) - my(10800));
  // E: Emerald Whispering Hills
  ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
  ctx.fillRect(mx(16200), my(11400), cMaxX - mx(16200), my(18200) - my(11400));
  // SW: Blossom Bazaar
  ctx.fillStyle = 'rgba(244, 114, 182, 0.24)';
  ctx.fillRect(cMinX, my(18600), mx(11600) - cMinX, cMaxY - my(18600));
  // S: Sunfire Scorched Desert
  ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.fillRect(mx(11600), my(18800), mx(20200) - mx(11600), cMaxY - my(18800));
  // SE: Starlight Crystal Ruins
  ctx.fillStyle = 'rgba(168, 85, 247, 0.26)';
  ctx.fillRect(mx(20200), my(18200), cMaxX - mx(20200), cMaxY - my(18200));

  // Royal Courtyard Circle on Minimap
  ctx.fillStyle = 'rgba(226, 212, 188, 0.32)';
  ctx.beginPath();
  ctx.arc(midX, midY, mx(HUB_X + 1280) - midX, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(214, 195, 165, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cMinX, cMinY, cMaxX - cMinX, cMaxY - cMinY);

  // Surrounding Fortress Wall Outline enclosing the + Citadel Cross
  ctx.save();
  ctx.scale(sx, sy);
  ctx.translate(-CITADEL_WORLD_MIN, -CITADEL_WORLD_MIN);
  traceCitadelPerimeterPath(ctx, 0);
  ctx.restore();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(midX, cMinY);
  ctx.lineTo(midX, cMaxY);
  ctx.moveTo(cMinX, midY);
  ctx.lineTo(cMaxX, midY);
  ctx.stroke();

  for (const z of LOBBY_ZONES) {
    const isTracked = lobby.trackedTarget?.kind === 'zone' && lobby.trackedTarget.id === z.id;
    ctx.fillStyle = z.accentColor;
    ctx.beginPath();
    ctx.arc(mx(z.x), my(z.y), z.id === 'dressing' || z.id === 'shop' ? 3.5 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (isTracked) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(mx(z.x), my(z.y), 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  for (const ai of lobby.aiDragons) {
    if ((ai.defeatedTimer ?? 0) > 0) continue;
    const isTracked = lobby.trackedTarget?.kind === 'dragon' && lobby.trackedTarget.id === ai.id;
    ctx.fillStyle =
      ai.id === lobby.selectedDragonId || isTracked
        ? '#38BDF8'
        : ai.isFriend
          ? '#6EE7B7'
          : '#CBD5E1';
    ctx.beginPath();
    ctx.arc(mx(ai.x), my(ai.y), isTracked ? 3.2 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Armored Guards on Minimap (crimson/amber)
  for (const g of lobby.guards) {
    ctx.fillStyle = '#FB7185';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mx(g.x), my(g.y), 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Player dot
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(mx(lobby.player.x), my(lobby.player.y), 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawBiomeLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  color: string
) {
  ctx.save();
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
  ctx.beginPath();
  ctx.roundRect(x - 200, y - 16, 400, 28, 8);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(label, x, y + 3);
  ctx.restore();
}

function drawLobbyBuildingZone(
  ctx: CanvasRenderingContext2D,
  zone: LobbyZone,
  time: number,
  isNear: boolean,
  fountainClaimedToday: boolean
) {
  ctx.save();
  ctx.translate(zone.x, zone.y);

  const pulse = 1 + Math.sin(time * 2.8) * 0.03;
  const zoneDimmed = zone.id === 'fountain' && fountainClaimedToday;
  ctx.fillStyle = isNear ? 'rgba(255, 255, 255, 0.24)' : 'rgba(15, 23, 42, 0.22)';
  ctx.strokeStyle = zoneDimmed ? '#64748B' : zone.accentColor;
  ctx.lineWidth = isNear ? 5 : 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, zone.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (zone.id === 'battle') {
    ctx.fillStyle = '#44403C';
    ctx.strokeStyle = '#A8A29E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
    grad.addColorStop(0, '#FEF08A');
    grad.addColorStop(0.55, '#F59E0B');
    grad.addColorStop(1, '#9A3412');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'fireball') {
    ctx.fillStyle = '#431407';
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-56, -42, 112, 84, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'lavaleap') {
    ctx.fillStyle = '#450A0A';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'rings') {
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = i === 0 ? '#E0F2FE' : '#38BDF8';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(i * 24, i * -8, 30, 48, 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (zone.id === 'cloudseek') {
    ctx.fillStyle = '#1E3A8A';
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-52, -38, 104, 76, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    for (const [cx, cy, cr] of [[-24, -4, 22], [0, -10, 26], [24, -4, 22], [-10, 12, 18], [14, 12, 18]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (zone.id === 'frostglide') {
    ctx.fillStyle = '#0E7490';
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-54, -38, 108, 76, 16);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ECFEFF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-26, -18);
    ctx.lineTo(0, 18);
    ctx.lineTo(26, -18);
    ctx.stroke();
  } else if (zone.id === 'dressing') {
    ctx.fillStyle = '#831843';
    ctx.strokeStyle = '#F9A8D4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-64, -48, 128, 96, 16);
    ctx.fill();
    ctx.stroke();
    for (let s = -2; s <= 2; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#F472B6' : '#FDF2F8';
      ctx.fillRect(s * 22 - 11, -48, 22, 24);
    }
    ctx.fillStyle = '#BAE6FD';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 24, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (zone.id === 'shop') {
    ctx.fillStyle = '#064E3B';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-64, -48, 128, 96, 16);
    ctx.fill();
    ctx.stroke();
    for (let s = -2; s <= 2; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#10B981' : '#FEF3C7';
      ctx.fillRect(s * 22 - 11, -48, 22, 24);
    }
    ctx.fillStyle = '#34D399';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(18, 12);
    ctx.lineTo(0, 34);
    ctx.lineTo(-18, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (zone.id === 'coins') {
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-48, -36, 96, 72, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-18, -6, 11, 0, Math.PI * 2);
    ctx.arc(16, 10, 13, 0, Math.PI * 2);
    ctx.arc(4, -14, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'crowntag') {
    ctx.fillStyle = '#713F12';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-24, 16);
    ctx.lineTo(-24, -12);
    ctx.lineTo(-10, 4);
    ctx.lineTo(0, -18);
    ctx.lineTo(10, 4);
    ctx.lineTo(24, -12);
    ctx.lineTo(24, 16);
    ctx.closePath();
    ctx.fill();
  } else if (zone.id === 'gemrush') {
    ctx.fillStyle = '#2E1065';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rad = 58;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E879F9';
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(22, 0);
    ctx.lineTo(0, 32);
    ctx.lineTo(-22, 0);
    ctx.closePath();
    ctx.fill();
  } else if (zone.id === 'elderboss') {
    ctx.fillStyle = '#4C1D95';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'portal') {
    const swirl = time * 1.6;
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = 5;
    ctx.fillStyle = 'rgba(19, 78, 74, 0.92)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.75)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, 14 + k * 13, swirl + k * 1.4, swirl + k * 1.4 + 4.1);
      ctx.stroke();
    }
    ctx.fillStyle = '#CCFBF1';
    ctx.beginPath();
    ctx.arc(0, 0, 6 + Math.sin(time * 4) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'hatchery') {
    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-62, -46, 124, 92, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.ellipse(0, 4, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(-6, -2, 3.2, 0, Math.PI * 2);
    ctx.arc(7, 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HATCHERY', 0, -30);
  } else if (zone.id === 'training') {
    ctx.fillStyle = '#1C1917';
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-62, -46, 124, 92, 14);
    ctx.fill();
    ctx.stroke();
    // Console screen
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-34, -22, 68, 40, 6);
    ctx.fill();
    ctx.fillStyle = Math.sin(time * 5) > 0 ? '#4ADE80' : '#22D3EE';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TRAIN ▶', 0, 2);
    ctx.fillStyle = '#FDBA74';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TRAINING HALL', 0, -32);
  } else if (zone.id === 'flamehopper') {
    ctx.fillStyle = '#450A0A';
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-62, -46, 124, 92, 14);
    ctx.fill();
    ctx.stroke();
    // Mini 2D arcade screen: columns + flyer
    ctx.fillStyle = '#7C2D12';
    ctx.fillRect(-40, -18, 12, 44);
    ctx.fillRect(-8, 6, 12, 20);
    ctx.fillRect(26, -26, 12, 52);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-2, -14, 5 + Math.sin(time * 6) * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FCA5A5';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FLAME HOPPER', 0, -34);
  } else if (zone.id === 'fountain') {
    ctx.fillStyle = fountainClaimedToday ? '#CBD5E1' : '#E2E8F0';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fountainClaimedToday ? '#1E3A5F' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();

    if (!fountainClaimedToday) {
      const ripple = (time * 24) % 48;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + ripple, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = fountainClaimedToday ? '#64748B' : '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, fountainClaimedToday ? 12 : 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'cozy_home') {
    ctx.fillStyle = '#831843';
    ctx.strokeStyle = '#F9A8D4';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-64, -46, 128, 92, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#BE185D';
    ctx.beginPath();
    ctx.moveTo(-72, -14);
    ctx.lineTo(0, -64);
    ctx.lineTo(72, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.roundRect(-16, 12, 32, 34, 8);
    ctx.fill();
  } else if (zone.id === 'playroom') {
    ctx.fillStyle = '#0C4A6E';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-30, -8, 22, 22);
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(18, 4, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'flame_hopper') {
    ctx.fillStyle = '#450A0A';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-64, -44, 128, 88, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-36, 24);
    ctx.lineTo(-18, -16);
    ctx.lineTo(0, 24);
    ctx.lineTo(18, -22);
    ctx.lineTo(36, 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-44, 24, 88, 6);
  } else if (zone.id === 'armory') {
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-58, -46, 116, 92, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(24, -12);
    ctx.lineTo(18, 22);
    ctx.lineTo(0, 34);
    ctx.lineTo(-18, 22);
    ctx.lineTo(-24, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 2, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'alchemist') {
    ctx.fillStyle = '#2E1065';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 4, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.arc(0, 2, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E9D5FF';
    ctx.beginPath();
    ctx.arc(-6, -4, 5, 0, Math.PI * 2);
    ctx.arc(8, 6, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone.id === 'tavern') {
    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-62, -46, 124, 92, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.roundRect(-50, -34, 100, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(0, 18, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  const labelText =
    zone.id === 'fountain' && fountainClaimedToday
      ? `${zone.title} (Claimed Today)`
      : zone.title;
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeText(labelText, 0, zone.radius + 10);
  ctx.fillStyle = isNear ? '#FDE047' : zone.id === 'fountain' && fountainClaimedToday ? '#94A3B8' : '#F8FAFC';
  ctx.fillText(labelText, 0, zone.radius + 10);

  ctx.restore();
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  isPlayer: boolean
) {
  ctx.save();
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  const maxW = 195;
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxW && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineH = 16;
  const padX = 11;
  const padY = 7;
  const boxW = Math.min(
    maxW + padX * 2,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2
  );
  const boxH = lines.length * lineH + padY * 2;
  const left = x - boxW / 2;
  const top = y - boxH;

  ctx.fillStyle = isPlayer ? '#FEF3C7' : '#FFFFFF';
  ctx.strokeStyle = isPlayer ? '#D97706' : '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(left, top, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 6, top + boxH - 1);
  ctx.lineTo(x, top + boxH + 7);
  ctx.lineTo(x + 6, top + boxH - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, top + padY + lineH * (i + 0.5));
  }

  ctx.restore();
}

function drawTypingBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
) {
  ctx.save();
  const boxW = 48;
  const boxH = 26;
  const left = x - boxW / 2;
  const top = y - boxH;

  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(left, top, boxW, boxH, 11);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 5, top + boxH - 1);
  ctx.lineTo(x, top + boxH + 6);
  ctx.lineTo(x + 5, top + boxH - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    const bounce = Math.sin(time * 8 - i * 0.9) * 2.5;
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(x - 10 + i * 10, top + boxH / 2 + bounce, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEggCreature(
  ctx: CanvasRenderingContext2D,
  egg: LobbyAiDragon,
  time: number
) {
  ctx.save();
  ctx.translate(egg.x, egg.y);
  const wobble = Math.sin(time * 4.5 + egg.x) * (egg.eatFlash > 0 ? 0.25 : 0.08);

  // Cozy straw nest ring under the egg
  ctx.fillStyle = '#92400E';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 10, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.rotate(wobble);
  ctx.fillStyle = egg.eggColor || '#FB7185';
  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shimmer spots on egg shell
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(-4, -5, 3.5, 0, Math.PI * 2);
  ctx.arc(5, 3, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Egg nameplate
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeText(egg.name, 0, 25);
  ctx.fillStyle = '#FDE68A';
  ctx.fillText(egg.name, 0, 25);
  ctx.restore();
}

function drawOuterBuildingInterior(
  ctx: CanvasRenderingContext2D,
  b: OuterBuildingFootprint,
  lobby: LobbyWorldState,
  cozyCfg: CozyHomeConfig,
  time: number
) {
  ctx.save();
  ctx.translate(b.x, b.y);
  const hw = b.halfW;
  const hh = b.halfH;

  // Soft plaza shadow under open-air floor
  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  ctx.beginPath();
  ctx.roundRect(-hw + 10, -hh + 12, hw * 2, hh * 2, 20);
  ctx.fill();

  // Open-Air Plaza Floor Base (NO walls, NO roof — fly freely from every direction!)
  ctx.fillStyle = b.floorColor;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 18);
  ctx.fill();

  // Wooden plank or stone tile floor lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 2;
  for (let ly = -hh + 34; ly < hh - 16; ly += 32) {
    ctx.beginPath();
    ctx.moveTo(-hw + 14, ly);
    ctx.lineTo(hw - 14, ly);
    ctx.stroke();
  }

  // Open glowing dashed border so players can fly in/out from all 4 sides
  ctx.save();
  ctx.strokeStyle = b.roofTrim;
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 18);
  ctx.stroke();
  ctx.restore();

  // 4 Decorative Golden Corner Lantern Pillars (no blocking walls!)
  for (const [cx, cy] of [
    [-hw, -hh],
    [hw, -hh],
    [-hw, hh],
    [hw, hh],
  ]) {
    ctx.fillStyle = '#FDE047';
    ctx.strokeStyle = b.roofTrim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Floating Open-Air Plaza Title Plate above North edge
  const titleText = b.title.toUpperCase();
  ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
  const tw = Math.max(190, ctx.measureText(titleText).width + 32);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.strokeStyle = b.roofTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-tw / 2, -hh - 30, tw, 24, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleText, 0, -hh - 18);

  // Specific Detailed Walk-In Props per Building
  if (b.id === 'cozy_home') {
    const theme = NEST_THEMES[cozyCfg.nestTheme];
    // Plush Dragon Nest Cushion in center
    ctx.fillStyle = theme.rimColor;
    ctx.beginPath();
    ctx.ellipse(0, 12, 74, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.cushionColor;
    ctx.beginPath();
    ctx.ellipse(0, 12, 58, 39, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone Hearth Fireplace at North Wall
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-56, -hh + 12, 112, 34, 8);
    ctx.fill();
    if (cozyCfg.fireplaceLit) {
      const fPulse = 1 + Math.sin(time * 9) * 0.14;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, -hh + 28, 17 * fPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, -hh + 28, 9 * fPulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw player's 4 chosen custom furniture pieces in the 4 room corners!
    const cornerCoords: Array<[number, number]> = [
      [-hw + 60, -hh + 58],
      [hw - 60, -hh + 58],
      [-hw + 60, hh - 60],
      [hw - 60, hh - 60],
    ];
    cozyCfg.slots.forEach((slotId, idx) => {
      const [fx, fy] = cornerCoords[idx];
      const decor = COZY_DECOR_CATALOG[slotId];
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = decor.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(fx - 26, fy - 24, 52, 48, 12);
      ctx.fill();
      ctx.stroke();
      ctx.font = '22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(decor.emoji, fx, fy - 2);
    });

    // Companion pet wandering gently inside Cozy Home
    if (cozyCfg.companionPet !== 'none') {
      const px = Math.cos(time * 0.9) * 95;
      const py = 12 + Math.sin(time * 1.4) * 55;
      const petEmoji =
        cozyCfg.companionPet === 'ember_pup'
          ? '🦎'
          : cozyCfg.companionPet === 'cloud_sprite'
            ? '☁️'
            : cozyCfg.companionPet === 'gold_crab'
              ? '🦀'
              : '🦉';
      ctx.font = '20px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(petEmoji, px, py);
    }

    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#FBCFE8';
    ctx.textAlign = 'center';
    ctx.fillText(cozyCfg.homeTitle, 0, hh - 28);
  } else if (b.id === 'hatchery') {
    // Warm Incubator Sanctuary Rug
    ctx.fillStyle = 'rgba(251, 146, 60, 0.18)';
    ctx.beginPath();
    ctx.roundRect(-hw + 18, -hh + 26, hw * 2 - 36, hh * 2 - 52, 20);
    ctx.fill();

    // Central Warm Carpet beneath the 10 Interactable Eggs
    ctx.fillStyle = 'rgba(180, 83, 9, 0.34)';
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-130, -hh + 44, 260, hh * 2 - 96, 18);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#FDBA74';
    ctx.textAlign = 'center';
    ctx.fillText('10 INTERACTABLE · 10 ORNAMENTAL (NEVER HATCH)', 0, hh - 22);

    // Draw all 10 Non-Interactable Decorative Nest Eggs along Left & Right Stone Incubators
    for (const sEgg of STATIC_HATCHERY_EGGS) {
      const rx = sEgg.x - b.x;
      const ry = sEgg.y - b.y;
      ctx.save();
      ctx.translate(rx, ry);
      // Stone incubator pedestal
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 10, 20, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Static unclickable decorative egg
      ctx.fillStyle = sEgg.color;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sEgg.spotColor;
      ctx.beginPath();
      ctx.arc(-3, -4, 2.8, 0, Math.PI * 2);
      ctx.arc(4, 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (b.id === 'playroom') {
    // Colorful Playroom Toy Mat & Cushions
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.beginPath();
    ctx.roundRect(-hw + 20, -hh + 26, hw * 2 - 40, hh * 2 - 52, 22);
    ctx.fill();

    // Central Circular Soft Play Rug
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 145, 220, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bouncing Playroom Toy Ball rolling around center
    const bx = Math.cos(time * 1.4) * 75;
    const by = Math.sin(time * 1.9) * 115;
    ctx.fillStyle = '#F43F5E';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Colorful Wooden Blocks & Snack Cushion Corners
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(-hw + 34, -hh + 48, 24, 24);
    ctx.fillStyle = '#34D399';
    ctx.fillRect(-hw + 64, -hh + 54, 20, 20);
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(hw - 60, hh - 80, 24, 24);
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(hw - 48, -hh + 62, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#7DD3FC';
    ctx.textAlign = 'center';
    ctx.fillText('BABY DRAGONETS PLAY TOGETHER · PRESS [ENTER]', 0, hh - 20);
  } else if (b.id === 'training' || b.id === 'armory') {
    // Combat Target Arena Circle & Live Hittable Knight Dummy!
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.stroke();

    if (b.id === 'training') {
      // North Wall Simulation Console Desk
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-95, -hh + 18, 190, 42, 10);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#E0F2FE';
      ctx.textAlign = 'center';
      ctx.fillText('SIMULATION CONSOLE [ENTER]', 0, -hh + 42);
    } else {
      // Weapon Halberd Racks on North & South Edges (fits narrow West Gateway armory cleanly)
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(-75, -hh + 22, 150, 18);
      ctx.fillRect(-75, hh - 40, 150, 18);
    }

    // Live Sparring Dummy in Center (hittable with [F] Flame or [R] Roar!)
    const flash = (lobby.trainingDummyFlash ?? 0) > 0;
    const dHp = lobby.trainingDummyHp ?? 100;
    ctx.fillStyle = flash ? '#FCA5A5' : '#64748B';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -10, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, -10, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-30, -48, 60, 7);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-29, -47, Math.max(2, (58 * dHp) / 100), 5);
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#BAE6FD';
    ctx.textAlign = 'center';
    ctx.fillText(`Hit with [F]/[R] (${dHp}/100)`, 0, 28);
  } else if (b.id === 'alchemist') {
    // Arcane Bubbling Cauldron
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -10, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.arc(0, -10, 32 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.fill();
    // Potion Shelves on north edge
    ctx.fillStyle = '#4C1D95';
    ctx.fillRect(-100, -hh + 18, 200, 24);
  } else if (b.id === 'flame_hopper') {
    // 2D Side-Scroll Arcade Runway Inside Open-Air Plaza
    ctx.fillStyle = '#09090B';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-hw + 26, -70, hw * 2 - 52, 130, 12);
    ctx.fill();
    ctx.stroke();
    // Mini 2D spikes illustration along floor
    ctx.fillStyle = '#F97316';
    for (let sx = -hw + 55; sx < hw - 55; sx += 44) {
      ctx.beginPath();
      ctx.moveTo(sx - 12, 46);
      ctx.lineTo(sx, 14);
      ctx.lineTo(sx + 12, 46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#FECACA';
    ctx.textAlign = 'center';
    ctx.fillText('2D GAUNTLET TRACK · [D] MOVE · [SPACE] FLAP', 0, -24);
  } else if (b.id === 'tavern') {
    // North Oak Bar Counter
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-125, -hh + 58, 250, 26, 8);
    ctx.fill();
    ctx.stroke();
    // Round Wooden Tavern Tables
    for (const [tx, ty] of [
      [-105, 40],
      [105, 40],
    ]) {
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(tx, ty, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}


