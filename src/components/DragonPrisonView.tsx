import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  ChevronRight,
  Lock,
  MessageSquare,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  Dragon,
  DragonPalette,
  DragonPatternId,
  EnergyBlast,
  EquippedCosmetics,
  FloatingText,
  ScorchMark,
} from '../types/game';
import { soundFX } from '../utils/sound';
import { drawCuteDragon, drawEnergyBlasts, drawScorchMarks } from '../game/renderer';
import {
  FLAME_CONE_HALF,
  getFlameOrigin,
  getFlameRange,
  getRoarOrigin,
  getRoarRange,
  isTargetInCone,
  ROAR_CONE_HALF,
} from '../game/lobbyCanvas';
import {
  checkTailVenomStabTarget,
  computeCursorRelativeMoveAngle,
  getTailStabReach,
  resolveGroundedSeparation,
  TAIL_STAB_COOLDOWN,
  TAIL_STAB_DURATION,
  VENOM_DURATION,
  VENOM_TICK_INTERVAL,
} from '../game/abilities';

export type InmateTrickKind = 'volley' | 'charge' | 'blink' | 'quake' | 'master';

export interface PrisonInmateDef {
  id: string;
  name: string;
  title: string;
  crime: string;
  archetype: string;
  trick: InmateTrickKind;
  trickLabel: string;
  color: string;
  accent: string;
  palette: DragonPalette;
  maxHp: number;
  speed: number;
  radius: number;
  dialogue: string;
  flameCooldown: number;
  roarCooldown: number;
  trickCooldown: number;
  evadeChance: number;
}

export const PRISON_INMATES_DATA: PrisonInmateDef[] = [
  {
    id: 'inmate-fang',
    name: 'Fang the Outlaw',
    title: 'Cellblock 1 Brawler',
    crime: 'Stealing royal gems in Ember Caldera',
    archetype: 'Aggressive Fire Striker',
    trick: 'volley',
    trickLabel: 'Fireball Volley',
    color: '#EF4444',
    accent: '#F97316',
    palette: {
      id: 'fang-pal',
      name: 'Infernal Outlaw',
      primary: '#DC2626',
      secondary: '#EA580C',
      belly: '#FDE047',
      wing: '#B91C1C',
      wingEdge: '#F97316',
      horn: '#451A03',
      accent: '#FBBF24',
    },
    maxHp: 115,
    speed: 235,
    radius: 26,
    dialogue: 'Try dodging my triple fireball spread, rookie!',
    flameCooldown: 1.9,
    roarCooldown: 4.0,
    trickCooldown: 3.4,
    evadeChance: 0.32,
  },
  {
    id: 'inmate-boris',
    name: 'Baron Rust-Scale',
    title: 'Heavy Iron Veteran',
    crime: 'Smuggling blackmarket dragon scale potions',
    archetype: 'Charging Shield Brute',
    trick: 'charge',
    trickLabel: 'Bull Charge Dash',
    color: '#64748B',
    accent: '#94A3B8',
    palette: {
      id: 'boris-pal',
      name: 'Rust Iron',
      primary: '#475569',
      secondary: '#64748B',
      belly: '#CBD5E1',
      wing: '#334155',
      wingEdge: '#94A3B8',
      horn: '#1E293B',
      accent: '#F59E0B',
    },
    maxHp: 145,
    speed: 205,
    radius: 31,
    dialogue: 'My iron horns smash right through pillars and fools alike!',
    flameCooldown: 2.6,
    roarCooldown: 3.4,
    trickCooldown: 3.8,
    evadeChance: 0.2,
  },
  {
    id: 'inmate-vex',
    name: 'Shadow-Talon Vex',
    title: 'Rogue Wyrm Inmate',
    crime: 'Pickpocketing golden monocles in Blossom Bazaar',
    archetype: 'Shadow Blink Trickster',
    trick: 'blink',
    trickLabel: 'Blink Ambush',
    color: '#8B5CF6',
    accent: '#C084FC',
    palette: {
      id: 'vex-pal',
      name: 'Shadow Violet',
      primary: '#7C3AED',
      secondary: '#9333EA',
      belly: '#DDD6FE',
      wing: '#581C87',
      wingEdge: '#C084FC',
      horn: '#2E1065',
      accent: '#E879F9',
    },
    maxHp: 110,
    speed: 265,
    radius: 24,
    dialogue: 'Blink and you miss me—watch your back!',
    flameCooldown: 2.1,
    roarCooldown: 3.7,
    trickCooldown: 3.2,
    evadeChance: 0.48,
  },
  {
    id: 'inmate-crag',
    name: 'Crag "The Boulder"',
    title: 'Solitary Heavyweight',
    crime: 'Crushing guard barracks during an illegal duel',
    archetype: 'Seismic Shockwave Wyrm',
    trick: 'quake',
    trickLabel: 'Quake Shockwave',
    color: '#78350F',
    accent: '#F59E0B',
    palette: {
      id: 'crag-pal',
      name: 'Stone Titan',
      primary: '#78350F',
      secondary: '#92400E',
      belly: '#FEF08A',
      wing: '#451A03',
      wingEdge: '#F59E0B',
      horn: '#292524',
      accent: '#D97706',
    },
    maxHp: 155,
    speed: 195,
    radius: 33,
    dialogue: 'Nowhere to stand when the whole arena cracks beneath you!',
    flameCooldown: 2.9,
    roarCooldown: 2.9,
    trickCooldown: 3.9,
    evadeChance: 0.18,
  },
  {
    id: 'inmate-apex',
    name: 'Apex Lockdown',
    title: 'Yard Kingpin Champion',
    crime: 'Organizing the grand dragon prison rebellion',
    archetype: 'Master Combo Champion',
    trick: 'master',
    trickLabel: 'All Tricks Combo',
    color: '#1E1B4B',
    accent: '#E11D48',
    palette: {
      id: 'apex-pal',
      name: 'Grand Kingpin',
      primary: '#1E1B4B',
      secondary: '#BE123C',
      belly: '#FECDD3',
      wing: '#0F172A',
      wingEdge: '#FB7185',
      horn: '#020617',
      accent: '#F43F5E',
    },
    maxHp: 175,
    speed: 245,
    radius: 34,
    dialogue: 'Every trick in this pit belongs to me. Survive if you can!',
    flameCooldown: 1.9,
    roarCooldown: 2.8,
    trickCooldown: 2.9,
    evadeChance: 0.42,
  },
];

// Full-screen world coordinate spaces
const CELL_W = 1280;
const CELL_H = 740;
const CELL_GATE_X = 640;
const CELL_BAR_Y = 510;

const ARENA_W = 1480;
const ARENA_H = 920;
const ARENA_WALL_PAD = 70;
const ARENA_PILLARS: Array<{ x: number; y: number; r: number }> = [
  { x: 420, y: 295, r: 46 },
  { x: 1060, y: 295, r: 46 },
  { x: 420, y: 625, r: 46 },
  { x: 1060, y: 625, r: 46 },
];

interface ArenaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface ArenaProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  color: string;
  coreColor: string;
  life: number;
  fromPlayer: boolean;
}

interface ArenaQuakeRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  hitPlayer: boolean;
  color: string;
}

interface ArenaAfterimage {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

type BotState =
  | 'strafe'
  | 'rush'
  | 'telegraph_flame'
  | 'telegraph_roar'
  | 'telegraph_volley'
  | 'telegraph_charge'
  | 'bull_charge'
  | 'telegraph_blink'
  | 'telegraph_quake';

interface BotAiRuntime {
  state: BotState;
  stateTimer: number;
  strafeDir: 1 | -1;
  strafeFlipTimer: number;
  flameTimer: number;
  roarTimer: number;
  trickTimer: number;
  evadeCooldown: number;
  chargeAngle: number;
  chargeHitPlayer: boolean;
  blinkTargetX: number;
  blinkTargetY: number;
  hiddenTimer: number;
  tauntTimer: number;
  lastActiveTrick: InmateTrickKind;
}

interface SpectatorSeat {
  x: number;
  y: number;
  color: string;
  phase: number;
  size: number;
}

function buildArenaSpectators(): SpectatorSeat[] {
  const palette = ['#EF4444', '#F59E0B', '#38BDF8', '#A855F7', '#10B981', '#F472B6', '#64748B'];
  const seats: SpectatorSeat[] = [];
  for (let x = 140; x <= ARENA_W - 140; x += 68) {
    seats.push({
      x: x + (Math.random() - 0.5) * 14,
      y: 28,
      color: palette[Math.floor(Math.random() * palette.length)],
      phase: Math.random() * Math.PI * 2,
      size: 11 + Math.random() * 4,
    });
    seats.push({
      x: x + (Math.random() - 0.5) * 14,
      y: ARENA_H - 28,
      color: palette[Math.floor(Math.random() * palette.length)],
      phase: Math.random() * Math.PI * 2,
      size: 11 + Math.random() * 4,
    });
  }
  for (let y = 140; y <= ARENA_H - 140; y += 72) {
    seats.push({
      x: 28,
      y: y + (Math.random() - 0.5) * 12,
      color: palette[Math.floor(Math.random() * palette.length)],
      phase: Math.random() * Math.PI * 2,
      size: 11 + Math.random() * 4,
    });
    seats.push({
      x: ARENA_W - 28,
      y: y + (Math.random() - 0.5) * 12,
      color: palette[Math.floor(Math.random() * palette.length)],
      phase: Math.random() * Math.PI * 2,
      size: 11 + Math.random() * 4,
    });
  }
  return seats;
}

function resolvePillarCollision(
  entity: { x: number; y: number; radius: number },
  bounce = false
): boolean {
  let hit = false;
  for (const pil of ARENA_PILLARS) {
    const dx = entity.x - pil.x;
    const dy = entity.y - pil.y;
    const dist = Math.hypot(dx, dy);
    const minDist = pil.r + entity.radius + (bounce ? 2 : 0);
    if (dist < minDist) {
      hit = true;
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0;
      entity.x = pil.x + nx * minDist;
      entity.y = pil.y + ny * minDist;
    }
  }
  return hit;
}

function clampToArena(entity: { x: number; y: number; radius: number }): boolean {
  let hitWall = false;
  const minX = ARENA_WALL_PAD + entity.radius;
  const maxX = ARENA_W - ARENA_WALL_PAD - entity.radius;
  const minY = ARENA_WALL_PAD + entity.radius;
  const maxY = ARENA_H - ARENA_WALL_PAD - entity.radius;
  if (entity.x < minX) {
    entity.x = minX;
    hitWall = true;
  } else if (entity.x > maxX) {
    entity.x = maxX;
    hitWall = true;
  }
  if (entity.y < minY) {
    entity.y = minY;
    hitWall = true;
  } else if (entity.y > maxY) {
    entity.y = maxY;
    hitWall = true;
  }
  return hitWall;
}

function hasClearLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1) return true;
  for (const pil of ARENA_PILLARS) {
    const t = Math.max(0, Math.min(1, ((pil.x - x1) * vx + (pil.y - y1) * vy) / lenSq));
    const px = x1 + vx * t;
    const py = y1 + vy * t;
    if (Math.hypot(pil.x - px, pil.y - py) < pil.r - 4) {
      return false;
    }
  }
  return true;
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

interface DragonPrisonViewProps {
  playerName: string;
  playerPalette: DragonPalette;
  playerPattern: DragonPatternId;
  customSprite: HTMLCanvasElement | null;
  customEyesOverlay: boolean;
  customAccentColor?: string;
  playerCosmetics: EquippedCosmetics;
  scales: number;
  finePaid: number;
  onRelease: () => void;
  onPayBail: (cost: number) => void;
}

const PLAYER_MAX_HP = 130;
const PLAYER_FLAME_CD = 0.5;
const PLAYER_ROAR_CD = 1.45;
const PLAYER_EVADE_CD = 0.95;

export const DragonPrisonView: React.FC<DragonPrisonViewProps> = ({
  playerName,
  playerPalette,
  playerPattern,
  customSprite,
  customEyesOverlay,
  customAccentColor,
  playerCosmetics,
  scales,
  finePaid,
  onRelease,
  onPayBail,
}) => {
  const [subMode, setSubMode] = useState<'CELL' | 'ARENA'>('CELL');
  const [wins, setWins] = useState<number>(0);
  const [rosterDialogOpen, setRosterDialogOpen] = useState<boolean>(false);
  const [selectedInmate, setSelectedInmate] = useState<PrisonInmateDef>(PRISON_INMATES_DATA[0]);
  const [nearBars, setNearBars] = useState<boolean>(false);
  const [freedomAchieved, setFreedomAchieved] = useState<boolean>(false);
  const [arenaResult, setArenaResult] = useState<'fighting' | 'victory' | 'defeat' | 'none'>('none');
  const [arenaNotice, setArenaNotice] = useState<string>('');
  const [playerHp, setPlayerHp] = useState<number>(PLAYER_MAX_HP);
  const [inmateHp, setInmateHp] = useState<number>(115);
  const [cdDisplay, setCdDisplay] = useState({ flame: 0, roar: 0, tailStab: 0, evade: 0 });
  const [enemyIntent, setEnemyIntent] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const animFrameRef = useRef<number | null>(null);

  const subModeRef = useRef<'CELL' | 'ARENA'>('CELL');
  subModeRef.current = subMode;
  const winsRef = useRef<number>(0);
  winsRef.current = wins;
  const playerHpRef = useRef<number>(PLAYER_MAX_HP);
  const inmateHpRef = useRef<number>(115);
  const arenaResultRef = useRef<'fighting' | 'victory' | 'defeat' | 'none'>('none');
  arenaResultRef.current = arenaResult;
  const rosterDialogOpenRef = useRef<boolean>(false);
  rosterDialogOpenRef.current = rosterDialogOpen;

  // Viewport transform snapshot for accurate mouse click mapping
  const cellTransformRef = useRef({ scale: 1, ox: 0, oy: 0 });
  const arenaTransformRef = useRef({ scale: 1, ox: 0, oy: 0 });
  const pointerScreenRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 640,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 360,
  });

  // Cell actors
  const cellPlayerRef = useRef({
    x: CELL_GATE_X,
    y: 280,
    angle: Math.PI / 2,
    speed: 0,
    radius: 28,
    isFlying: false,
    wingPhase: 0,
    tailPhase: 0,
    walkPhase: 0,
    wingFold: 1,
  });
  const wardenRef = useRef({
    x: CELL_GATE_X,
    y: 598,
    dir: 1,
    angle: -Math.PI / 2,
  });

  // Arena actors & FX
  const arenaPlayerRef = useRef<Dragon | null>(null);
  const arenaInmateRef = useRef<Dragon | null>(null);
  const arenaInmateDefRef = useRef<PrisonInmateDef>(PRISON_INMATES_DATA[0]);
  const botRef = useRef<BotAiRuntime>({
    state: 'strafe',
    stateTimer: 1.0,
    strafeDir: 1,
    strafeFlipTimer: 1.8,
    flameTimer: 1.4,
    roarTimer: 2.8,
    trickTimer: 2.6,
    evadeCooldown: 0,
    chargeAngle: Math.PI,
    chargeHitPlayer: false,
    blinkTargetX: 700,
    blinkTargetY: 460,
    hiddenTimer: 0,
    tauntTimer: 4,
    lastActiveTrick: 'volley',
  });
  const playerCooldownRef = useRef({ flame: 0, roar: 0, tailStab: 0, evade: 0, evadeActive: 0, evadeAngle: 0 });
  const blastsRef = useRef<EnergyBlast[]>([]);
  const scorchRef = useRef<ScorchMark[]>([]);
  const projectilesRef = useRef<ArenaProjectile[]>([]);
  const quakesRef = useRef<ArenaQuakeRing[]>([]);
  const particlesRef = useRef<ArenaParticle[]>([]);
  const afterimagesRef = useRef<ArenaAfterimage[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const spectatorsRef = useRef<SpectatorSeat[]>(buildArenaSpectators());
  const screenShakeRef = useRef<number>(0);
  const crowdHypeRef = useRef<number>(0);

  const effectivePalette =
    customSprite && customAccentColor
      ? { ...playerPalette, primary: customAccentColor }
      : playerPalette;

  const pushText = (x: number, y: number, text: string, color: string, scale = 1.05) => {
    floatingTextsRef.current.push({
      x,
      y,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
      scale,
    });
  };

  const spawnBurst = (
    x: number,
    y: number,
    color: string,
    count: number,
    speedMin = 60,
    speedMax = 210,
    maxLife = 0.55
  ) => {
    for (let i = 0; i < count && particlesRef.current.length < 220; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speedMin + Math.random() * (speedMax - speedMin);
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.5 + Math.random() * 4,
        color,
        alpha: 0.95,
        life: maxLife * (0.65 + Math.random() * 0.5),
        maxLife,
      });
    }
  };

  const addScorch = (x: number, y: number, radius: number, angle: number) => {
    scorchRef.current.push({
      x,
      y,
      radius,
      angle,
      life: 14,
      maxLife: 14,
      variant: Math.floor(Math.random() * 4),
    });
    if (scorchRef.current.length > 70) scorchRef.current.shift();
  };

  const resolveArenaWin = () => {
    if (arenaResultRef.current !== 'fighting') return;
    arenaResultRef.current = 'victory';
    keysPressedRef.current.clear();
    soundFX.playChest();
    crowdHypeRef.current = 1.5;
    screenShakeRef.current = 10;
    setArenaResult('victory');
    const nextWins = winsRef.current + 1;
    winsRef.current = nextWins;
    setWins(nextWins);
    setEnemyIntent('');
    setArenaNotice(`VICTORY! You conquered ${arenaInmateDefRef.current.name}!`);
    if (nextWins >= 5) {
      setFreedomAchieved(true);
      soundFX.playChest();
    }
  };

  const resolveArenaDefeat = () => {
    if (arenaResultRef.current !== 'fighting') return;
    arenaResultRef.current = 'defeat';
    keysPressedRef.current.clear();
    soundFX.playGameOver();
    crowdHypeRef.current = 1.0;
    screenShakeRef.current = 12;
    setArenaResult('defeat');
    const nextWins = Math.max(0, winsRef.current - 1);
    winsRef.current = nextWins;
    setWins(nextWins);
    setEnemyIntent('');
    setArenaNotice(
      `DEFEATED! You lost a win strike (${nextWins}/5 remaining).`
    );
  };

  const damagePlayer = (dmg: number, label: string, color: string, kbAngle?: number, kbDist = 0) => {
    const p = arenaPlayerRef.current;
    if (!p || arenaResultRef.current !== 'fighting') return;
    if (playerCooldownRef.current.evadeActive > 0) {
      pushText(p.x, p.y - p.radius - 14, 'EVADED!', '#A5F3FC', 1.05);
      return;
    }
    const nextHp = Math.max(0, playerHpRef.current - dmg);
    playerHpRef.current = nextHp;
    setPlayerHp(nextHp);
    p.eatFlash = 0.25;
    screenShakeRef.current = Math.min(16, screenShakeRef.current + 6);
    crowdHypeRef.current = Math.min(1.5, crowdHypeRef.current + 0.55);
    if (kbAngle !== undefined && kbDist > 0) {
      p.x += Math.cos(kbAngle) * kbDist;
      p.y += Math.sin(kbAngle) * kbDist;
      resolvePillarCollision(p);
      clampToArena(p);
    }
    spawnBurst(p.x, p.y, color, 10, 70, 200, 0.45);
    pushText(p.x, p.y - p.radius - 14, `-${dmg} ${label}`, color, 1.12);
    if (nextHp <= 0) {
      resolveArenaDefeat();
    }
  };

  const tryBotReactiveEvade = (threatAngle: number, dist: number): boolean => {
    const inmate = arenaInmateRef.current;
    const def = arenaInmateDefRef.current;
    const bot = botRef.current;
    if (!inmate || bot.hiddenTimer > 0 || bot.evadeCooldown > 0 || dist > 380) return false;
    if (Math.random() >= def.evadeChance) return false;

    const side = Math.random() < 0.5 ? 1 : -1;
    const evadeAng = threatAngle + side * (Math.PI * 0.52);
    for (let k = 0; k < 4; k++) {
      afterimagesRef.current.push({
        x: inmate.x + Math.cos(evadeAng) * (k * 20),
        y: inmate.y + Math.sin(evadeAng) * (k * 20),
        angle: inmate.angle,
        radius: inmate.radius,
        color: def.accent,
        life: 0.35,
        maxLife: 0.35,
      });
    }
    inmate.x += Math.cos(evadeAng) * 115;
    inmate.y += Math.sin(evadeAng) * 115;
    resolvePillarCollision(inmate);
    clampToArena(inmate);
    bot.evadeCooldown = 2.6;
    bot.strafeDir = side === 1 ? -1 : 1;
    soundFX.playEvade();
    spawnBurst(inmate.x, inmate.y, def.accent, 8, 50, 140, 0.35);
    pushText(inmate.x, inmate.y - inmate.radius - 16, 'DODGED!', '#E2E8F0', 1.0);
    return true;
  };

  const damageInmate = (dmg: number, label: string, color: string, kbAngle?: number, kbDist = 0) => {
    const inmate = arenaInmateRef.current;
    const bot = botRef.current;
    if (!inmate || arenaResultRef.current !== 'fighting' || bot.hiddenTimer > 0) return;

    const nextHp = Math.max(0, inmateHpRef.current - dmg);
    inmateHpRef.current = nextHp;
    setInmateHp(nextHp);
    inmate.eatFlash = 0.25;
    screenShakeRef.current = Math.min(14, screenShakeRef.current + 5);
    crowdHypeRef.current = Math.min(1.5, crowdHypeRef.current + 0.6);
    if (kbAngle !== undefined && kbDist > 0) {
      inmate.x += Math.cos(kbAngle) * kbDist;
      inmate.y += Math.sin(kbAngle) * kbDist;
      resolvePillarCollision(inmate);
      clampToArena(inmate);
    }
    spawnBurst(inmate.x, inmate.y, color, 11, 70, 220, 0.45);
    pushText(inmate.x, inmate.y - inmate.radius - 14, `-${dmg} ${label}`, color, 1.12);
    if (nextHp <= 0) {
      resolveArenaWin();
    }
  };

  const castPlayerFlame = (aimAngleOverride?: number) => {
    const p = arenaPlayerRef.current;
    const inmate = arenaInmateRef.current;
    if (!p || !inmate || arenaResultRef.current !== 'fighting') return;
    if (playerCooldownRef.current.flame > 0) return;

    playerCooldownRef.current.flame = PLAYER_FLAME_CD;
    if (aimAngleOverride !== undefined) {
      p.angle = aimAngleOverride;
      p.targetAngle = aimAngleOverride;
    }
    const origin = getFlameOrigin(p);
    const range = getFlameRange(p.radius) + 38;
    blastsRef.current.push({
      x: origin.x,
      y: origin.y,
      angle: p.angle,
      radius: 26,
      maxRadius: range,
      color: '#F97316',
      life: 0.48,
      maxLife: 0.48,
      kind: 'flame',
      coneHalf: FLAME_CONE_HALF,
    });
    addScorch(
      origin.x + Math.cos(p.angle) * (range * 0.55),
      origin.y + Math.sin(p.angle) * (range * 0.55),
      26,
      p.angle
    );
    soundFX.playFlame();

    const dist = Math.hypot(inmate.x - origin.x, inmate.y - origin.y);
    if (
      isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        FLAME_CONE_HALF,
        range,
        18,
        inmate.x,
        inmate.y,
        inmate.radius
      ) &&
      hasClearLineOfSight(origin.x, origin.y, inmate.x, inmate.y)
    ) {
      if (!tryBotReactiveEvade(p.angle, dist)) {
        const hadVenom = (inmate.venomTimer ?? 0) > 0;
        const dmg = (26 + Math.floor(Math.random() * 8)) + (hadVenom ? 20 : 0);
        if (hadVenom) {
          inmate.venomTimer = 0;
          setEnemyIntent('Venom Ignited!!');
          soundFX.playChest();
          spawnBurst(inmate.x, inmate.y, '#E879F9', 14, 90, 240, 0.5);
        }
        damageInmate(
          dmg,
          hadVenom ? 'IGNITE!' : 'FLAME!',
          hadVenom ? '#E879F9' : '#FB923C',
          p.angle,
          hadVenom ? 36 : 22
        );
      }
    }
  };

  const castPlayerRoar = () => {
    const p = arenaPlayerRef.current;
    const inmate = arenaInmateRef.current;
    if (!p || !inmate || arenaResultRef.current !== 'fighting') return;
    if (playerCooldownRef.current.roar > 0) return;

    playerCooldownRef.current.roar = PLAYER_ROAR_CD;
    const origin = getRoarOrigin(p);
    const range = getRoarRange(p.radius) + 46;
    blastsRef.current.push({
      x: origin.x,
      y: origin.y,
      angle: p.angle,
      radius: 28,
      maxRadius: range,
      color: '#38BDF8',
      life: 0.58,
      maxLife: 0.58,
      kind: 'roar',
      coneHalf: ROAR_CONE_HALF,
    });
    soundFX.playRoar();
    screenShakeRef.current = Math.min(12, screenShakeRef.current + 4);

    // Deflect incoming enemy fireballs inside roar cone!
    for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
      const proj = projectilesRef.current[i];
      if (
        !proj.fromPlayer &&
        isTargetInCone(
          origin.x,
          origin.y,
          p.angle,
          ROAR_CONE_HALF,
          range,
          20,
          proj.x,
          proj.y,
          proj.r + 12
        )
      ) {
        spawnBurst(proj.x, proj.y, '#38BDF8', 7, 50, 150, 0.35);
        pushText(proj.x, proj.y - 10, 'DEFLECT!', '#7DD3FC', 0.9);
        projectilesRef.current.splice(i, 1);
      }
    }

    const dist = Math.hypot(inmate.x - origin.x, inmate.y - origin.y);
    if (
      isTargetInCone(
        origin.x,
        origin.y,
        p.angle,
        ROAR_CONE_HALF,
        range,
        20,
        inmate.x,
        inmate.y,
        inmate.radius
      ) &&
      hasClearLineOfSight(origin.x, origin.y, inmate.x, inmate.y)
    ) {
      if (!tryBotReactiveEvade(p.angle, dist)) {
        const dmg = 34 + Math.floor(Math.random() * 10);
        // Roar interrupts enemy windups!
        const bot = botRef.current;
        if (
          bot.state === 'telegraph_flame' ||
          bot.state === 'telegraph_roar' ||
          bot.state === 'telegraph_volley' ||
          bot.state === 'telegraph_charge'
        ) {
          bot.state = 'strafe';
          bot.stateTimer = 0.85;
          setEnemyIntent('Staggered!');
          pushText(inmate.x, inmate.y - inmate.radius - 34, 'INTERRUPTED!', '#FDE047', 1.05);
        }
        damageInmate(dmg, 'ROAR!', '#38BDF8', p.angle, 85);
      }
    }
  };

  const castPlayerDodge = () => {
    const p = arenaPlayerRef.current;
    if (!p || arenaResultRef.current !== 'fighting') return;
    if (playerCooldownRef.current.evade > 0) return;

    const keys = keysPressedRef.current;
    let mx = 0;
    let my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;

    const evadeAngle =
      mx !== 0 || my !== 0 ? computeCursorRelativeMoveAngle(p.angle, mx, my) : p.angle + Math.PI;
    playerCooldownRef.current.evade = PLAYER_EVADE_CD;
    playerCooldownRef.current.evadeActive = 0.24;
    playerCooldownRef.current.evadeAngle = evadeAngle;
    soundFX.playEvade();
    spawnBurst(p.x, p.y, '#A5F3FC', 9, 40, 140, 0.35);
    pushText(p.x, p.y - p.radius - 12, 'DODGE!', '#A5F3FC', 0.95);
  };

  const castPlayerTailStab = () => {
    const p = arenaPlayerRef.current;
    const inmate = arenaInmateRef.current;
    if (!p || !inmate || arenaResultRef.current !== 'fighting') return;
    if (playerCooldownRef.current.tailStab > 0) return;

    playerCooldownRef.current.tailStab = TAIL_STAB_COOLDOWN;
    p.tailStabTimer = TAIL_STAB_DURATION;
    p.tailStabCooldown = TAIL_STAB_COOLDOWN;

    const bot = botRef.current;
    let aimTargetAngle = p.angle;
    let stabZone: 'FRONT' | 'LEFT' | 'RIGHT' | 'BELOW' = 'FRONT';
    let hitInmate = false;

    if (bot.hiddenTimer <= 0) {
      const check = checkTailVenomStabTarget(p, inmate);
      if (check.hit) {
        hitInmate = true;
        aimTargetAngle = check.angleToTarget;
        stabZone = check.zone;
        const dmg = 30 + Math.floor(Math.random() * 8);
        inmate.venomTimer = VENOM_DURATION;
        inmate.venomTickAccum = 0;
        inmate.venomOwnerIsPlayer = true;
        // Interrupt charging/telegraphs on heavy venom tail stab!
        if (bot.state === 'telegraph_flame' || bot.state === 'telegraph_roar' || bot.state === 'telegraph_charge') {
          bot.state = 'strafe';
          bot.stateTimer = 0.7;
          setEnemyIntent('Poisoned & Staggered!');
        } else {
          setEnemyIntent('Poisoned!');
        }
        damageInmate(dmg, `VENOM (${check.zone})!`, '#4ADE80', check.angleToTarget, 42);
        spawnBurst(inmate.x, inmate.y, '#C084FC', 10, 65, 190, 0.45);
      }
    }

    p.tailStabAngle = aimTargetAngle;
    p.tailStabZone = stabZone;
    const reach = getTailStabReach(p.radius);
    for (let k = 0; k < 10; k++) {
      const spread = aimTargetAngle + (Math.random() - 0.5) * 0.5;
      const d = p.radius * 0.8 + Math.random() * reach * 0.82;
      spawnBurst(
        p.x + Math.cos(spread) * d,
        p.y + Math.sin(spread) * d,
        k % 2 === 0 ? '#4ADE80' : '#A855F7',
        1,
        25,
        85,
        0.3
      );
    }

    soundFX.playEvade();
    if (!hitInmate) {
      pushText(p.x, p.y - p.radius - 14, 'TAIL STAB!', '#86EFAC', 0.92);
    }
  };

  // Initialize Arena Duel
  const startArenaDuel = (inmate: PrisonInmateDef) => {
    setSelectedInmate(inmate);
    arenaInmateDefRef.current = inmate;
    setRosterDialogOpen(false);
    setArenaResult('fighting');
    arenaResultRef.current = 'fighting';
    setArenaNotice(`Bout began vs ${inmate.name}!`);
    setEnemyIntent(`${inmate.trickLabel} ready`);

    arenaPlayerRef.current = {
      id: 'arena-player',
      name: playerName.trim() || 'Pip',
      isPlayer: true,
      x: 240,
      y: ARENA_H / 2,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 0,
      radius: 26,
      mass: 1,
      score: 0,
      palette: effectivePalette,
      pattern: playerPattern,
      customSprite,
      customEyesOverlay,
      cosmetics: playerCosmetics,
      wingPhase: 0,
      tailPhase: 0,
      walkPhase: 0,
      wingFold: 1,
      isFlying: false,
      isBoosting: false,
      isHiddenInCloud: false,
      cloudId: null,
      spawnProtection: 0,
      eatFlash: 0,
      blinkTimer: 2,
      isBlinking: false,
      stamina: 100,
    };

    arenaInmateRef.current = {
      id: inmate.id,
      name: inmate.name,
      isPlayer: false,
      x: ARENA_W - 240,
      y: ARENA_H / 2,
      vx: 0,
      vy: 0,
      angle: Math.PI,
      targetAngle: Math.PI,
      speed: inmate.speed,
      radius: inmate.radius,
      mass: 1,
      score: 0,
      palette: inmate.palette,
      pattern: 'classic',
      wingPhase: 0,
      tailPhase: 0,
      walkPhase: 0,
      wingFold: 0.9,
      isFlying: false,
      isBoosting: false,
      isHiddenInCloud: false,
      cloudId: null,
      spawnProtection: 0,
      eatFlash: 0,
      blinkTimer: 2,
      isBlinking: false,
      stamina: 100,
    };

    botRef.current = {
      state: 'rush',
      stateTimer: 1.0,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      strafeFlipTimer: 1.4,
      flameTimer: 1.1,
      roarTimer: 2.3,
      trickTimer: 1.9,
      evadeCooldown: 0.8,
      chargeAngle: Math.PI,
      chargeHitPlayer: false,
      blinkTargetX: 700,
      blinkTargetY: 460,
      hiddenTimer: 0,
      tauntTimer: 3.5,
      lastActiveTrick: inmate.trick === 'master' ? 'volley' : inmate.trick,
    };

    blastsRef.current = [];
    scorchRef.current = [];
    projectilesRef.current = [];
    quakesRef.current = [];
    particlesRef.current = [];
    afterimagesRef.current = [];
    floatingTextsRef.current = [];
    screenShakeRef.current = 0;
    crowdHypeRef.current = 0.8;
    keysPressedRef.current.clear();
    playerCooldownRef.current = { flame: 0, roar: 0, tailStab: 0, evade: 0, evadeActive: 0, evadeAngle: 0 };
    playerHpRef.current = PLAYER_MAX_HP;
    inmateHpRef.current = inmate.maxHp;
    setPlayerHp(PLAYER_MAX_HP);
    setInmateHp(inmate.maxHp);
    setCdDisplay({ flame: 0, roar: 0, tailStab: 0, evade: 0 });
    setSubMode('ARENA');
    soundFX.playGuardAlert();
  };

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keysPressedRef.current.add(e.code);

      if (subModeRef.current === 'CELL' && e.code === 'KeyE' && !e.repeat) {
        const cp = cellPlayerRef.current;
        const closeToBars = cp.y > 350 && Math.abs(cp.x - CELL_GATE_X) < 230;
        if (closeToBars || rosterDialogOpenRef.current) {
          keysPressedRef.current.clear();
          setRosterDialogOpen((prev) => !prev);
          soundFX.playChest();
        }
        return;
      }

      if (subModeRef.current === 'ARENA' && arenaResultRef.current === 'fighting') {
        if (e.code === 'KeyF' && !e.repeat) castPlayerFlame();
        if (e.code === 'KeyR' && !e.repeat) castPlayerRoar();
        if (e.code === 'KeyQ' && !e.repeat) castPlayerDodge();
        if (e.code === 'KeyC' && !e.repeat) castPlayerTailStab();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerScreenRef.current = { x: e.clientX, y: e.clientY };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Main full-screen render & simulation loop
  useEffect(() => {
    let lastTime = performance.now();
    let lastHudSync = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (canvas.width !== Math.floor(vw * dpr) || canvas.height !== Math.floor(vh * dpr)) {
          canvas.width = Math.floor(vw * dpr);
          canvas.height = Math.floor(vh * dpr);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const keys = keysPressedRef.current;

          if (subModeRef.current === 'CELL') {
            // ================= FULL-SCREEN DUNGEON CELL =================
            const cp = cellPlayerRef.current;
            if (!rosterDialogOpenRef.current) {
              let moveX = 0;
              let moveY = 0;
              if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
              if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
              if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
              if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;

              const flyInput = keys.has('Space');
              cp.isFlying = flyInput;
              const targetFold = flyInput ? 0 : 1;
              cp.wingFold = cp.wingFold + (targetFold - cp.wingFold) * (1 - Math.exp(-8 * dt));

              // Always point toward the mouse cursor in the cell
              const ct = cellTransformRef.current;
              const cursorCellX = (pointerScreenRef.current.x - ct.ox) / Math.max(0.001, ct.scale);
              const cursorCellY = (pointerScreenRef.current.y - ct.oy) / Math.max(0.001, ct.scale);
              let cellAimAngle = cp.angle;
              if (Math.hypot(cursorCellX - cp.x, cursorCellY - cp.y) > 4) {
                cellAimAngle = Math.atan2(cursorCellY - cp.y, cursorCellX - cp.x);
                const aimDiff = normalizeAngle(cellAimAngle - cp.angle);
                cp.angle += Math.sign(aimDiff) * Math.min(Math.abs(aimDiff), 24 * dt);
              }

              // Cursor-relative WASD: W moves toward cursor, S away, A left, D right
              if (moveX !== 0 || moveY !== 0) {
                const moveAng = computeCursorRelativeMoveAngle(cellAimAngle, moveX, moveY);
                const moveSpeed = flyInput ? 260 : 175;
                cp.x += Math.cos(moveAng) * moveSpeed * dt;
                cp.y += Math.sin(moveAng) * moveSpeed * dt;
                cp.speed = moveSpeed;
                cp.walkPhase += dt * 7;
              } else {
                cp.speed = 0;
              }
              if (cp.isFlying) cp.wingPhase += dt * 11;
              cp.tailPhase += dt * 4.2;
            }

            // Clamp inside spacious center cell behind the iron bars
            cp.x = Math.max(350, Math.min(930, cp.x));
            cp.y = Math.max(165, Math.min(CELL_BAR_Y - 40, cp.y));

            const close = cp.y > 350 && Math.abs(cp.x - CELL_GATE_X) < 230;
            setNearBars((prev) => (prev === close ? prev : close));

            // Warden gently patrols corridor or stops to face player when close
            const w = wardenRef.current;
            if (close) {
              const targetWardenX = Math.max(520, Math.min(760, cp.x));
              w.x += (targetWardenX - w.x) * (1 - Math.exp(-4.5 * dt));
              w.angle = Math.atan2(cp.y - w.y, cp.x - w.x);
            } else {
              w.x += w.dir * 52 * dt;
              if (w.x > 790) {
                w.x = 790;
                w.dir = -1;
              } else if (w.x < 490) {
                w.x = 490;
                w.dir = 1;
              }
              w.angle = w.dir > 0 ? 0.15 : Math.PI - 0.15;
            }

            // Full-bleed stone backdrop
            ctx.fillStyle = '#070A10';
            ctx.fillRect(0, 0, vw, vh);

            const scale = Math.min(vw / CELL_W, vh / CELL_H);
            const ox = (vw - CELL_W * scale) / 2;
            const oy = (vh - CELL_H * scale) / 2;
            cellTransformRef.current = { scale, ox, oy };

            ctx.save();
            ctx.translate(ox, oy);
            ctx.scale(scale, scale);

            // Dungeon floor & flagstones
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(0, 0, CELL_W, CELL_H);
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 1.5;
            for (let x = 0; x <= CELL_W; x += 64) {
              ctx.beginPath();
              ctx.moveTo(x, 120);
              ctx.lineTo(x, CELL_BAR_Y);
              ctx.stroke();
            }
            for (let y = 120; y <= CELL_BAR_Y; y += 64) {
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(CELL_W, y);
              ctx.stroke();
            }

            // Outer corridor floor below bars
            ctx.fillStyle = '#090D16';
            ctx.fillRect(0, CELL_BAR_Y, CELL_W, CELL_H - CELL_BAR_Y);
            ctx.strokeStyle = '#161F2E';
            for (let x = 0; x <= CELL_W; x += 80) {
              ctx.beginPath();
              ctx.moveTo(x, CELL_BAR_Y);
              ctx.lineTo(x, CELL_H);
              ctx.stroke();
            }

            // Back stone wall & dividing walls creating 3 real cells
            ctx.fillStyle = '#1E293B';
            ctx.strokeStyle = '#020617';
            ctx.lineWidth = 5;
            ctx.fillRect(0, 0, CELL_W, 125);
            ctx.strokeRect(0, 0, CELL_W, 125);
            // Left wall
            ctx.fillRect(0, 0, 56, CELL_H);
            // Right wall
            ctx.fillRect(CELL_W - 56, 0, 56, CELL_H);
            // Cell divider walls
            ctx.fillRect(288, 125, 28, CELL_BAR_Y - 125);
            ctx.strokeRect(288, 125, 28, CELL_BAR_Y - 125);
            ctx.fillRect(964, 125, 28, CELL_BAR_Y - 125);
            ctx.strokeRect(964, 125, 28, CELL_BAR_Y - 125);

            // Straw nest bed & water bowl in player's cell
            ctx.fillStyle = '#78350F';
            ctx.beginPath();
            ctx.ellipse(415, 215, 58, 38, 0.18, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#B45309';
            ctx.beginPath();
            ctx.ellipse(415, 215, 44, 28, 0.18, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.arc(870, 210, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0EA5E9';
            ctx.beginPath();
            ctx.arc(870, 210, 14, 0, Math.PI * 2);
            ctx.fill();

            // Shackles & chains on back wall
            ctx.strokeStyle = '#64748B';
            ctx.lineWidth = 3.5;
            for (const cx of [170, 535, 745, 1110]) {
              ctx.beginPath();
              ctx.moveTo(cx, 125);
              ctx.lineTo(cx, 178);
              ctx.stroke();
              ctx.strokeRect(cx - 7, 178, 14, 12);
            }

            // Flickering torches along back wall
            const torches = [170, 460, 640, 820, 1110];
            for (const tx of torches) {
              const glow = ctx.createRadialGradient(tx, 122, 6, tx, 122, 130);
              glow.addColorStop(0, 'rgba(251, 146, 60, 0.3)');
              glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
              ctx.fillStyle = glow;
              ctx.beginPath();
              ctx.arc(tx, 122, 130, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = '#334155';
              ctx.fillRect(tx - 6, 112, 12, 18);
              const flick = Math.sin(now * 0.015 + tx) * 3.5;
              ctx.fillStyle = '#F97316';
              ctx.beginPath();
              ctx.arc(tx, 110 + flick * 0.6, 8, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FDE047';
              ctx.beginPath();
              ctx.arc(tx, 108 + flick * 0.8, 4.5, 0, Math.PI * 2);
              ctx.fill();
            }

            // Neighbor inmates pacing inside left & right cells!
            const fang = PRISON_INMATES_DATA[0];
            const fangX = 172 + Math.sin(now * 0.0012) * 58;
            const fangY = 395 + Math.cos(now * 0.002) * 18;
            const fangDragon: Dragon = {
              id: 'cell-fang',
              name: fang.name,
              isPlayer: false,
              x: fangX,
              y: fangY,
              vx: 0,
              vy: 0,
              angle: Math.cos(now * 0.0012) >= 0 ? 0.2 : Math.PI - 0.2,
              targetAngle: 0,
              speed: 50,
              radius: 25,
              mass: 1,
              score: 0,
              palette: fang.palette,
              pattern: 'classic',
              wingPhase: now * 0.003,
              tailPhase: now * 0.003,
              walkPhase: now * 0.005,
              wingFold: 1,
              isFlying: false,
              isBoosting: false,
              isHiddenInCloud: false,
              cloudId: null,
              spawnProtection: 0,
              eatFlash: 0,
              blinkTimer: 2,
              isBlinking: false,
              stamina: 100,
            };
            drawCuteDragon(ctx, fangDragon, now * 0.001, false, 'danger');
            ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#FCA5A5';
            ctx.fillText(fang.name, fangX, fangY - 40);

            const vex = PRISON_INMATES_DATA[2];
            const vexX = 1108 + Math.sin(now * 0.0015 + 1.8) * 58;
            const vexY = 385 + Math.sin(now * 0.0024) * 24;
            const vexDragon: Dragon = {
              id: 'cell-vex',
              name: vex.name,
              isPlayer: false,
              x: vexX,
              y: vexY,
              vx: 0,
              vy: 0,
              angle: Math.cos(now * 0.0015 + 1.8) >= 0 ? 0.25 : Math.PI - 0.25,
              targetAngle: 0,
              speed: 60,
              radius: 23,
              mass: 1,
              score: 0,
              palette: vex.palette,
              pattern: 'classic',
              wingPhase: now * 0.0035,
              tailPhase: now * 0.0035,
              walkPhase: now * 0.0055,
              wingFold: 1,
              isFlying: false,
              isBoosting: false,
              isHiddenInCloud: false,
              cloudId: null,
              spawnProtection: 0,
              eatFlash: 0,
              blinkTimer: 2,
              isBlinking: false,
              stamina: 100,
            };
            drawCuteDragon(ctx, vexDragon, now * 0.001, false, 'danger');
            ctx.fillStyle = '#D8B4FE';
            ctx.fillText(vex.name, vexX, vexY - 38);

            // Player dragon in center cell
            const playerDragonState: Dragon = {
              id: 'cell-player',
              name: playerName.trim() || 'Pip',
              isPlayer: true,
              x: cp.x,
              y: cp.y,
              vx: 0,
              vy: 0,
              angle: cp.angle,
              targetAngle: cp.angle,
              speed: cp.speed,
              radius: cp.radius,
              mass: 1,
              score: 0,
              palette: effectivePalette,
              pattern: playerPattern,
              customSprite,
              customEyesOverlay,
              cosmetics: playerCosmetics,
              wingPhase: cp.wingPhase,
              tailPhase: cp.tailPhase,
              walkPhase: cp.walkPhase,
              wingFold: cp.wingFold,
              isFlying: cp.isFlying,
              isBoosting: false,
              isHiddenInCloud: false,
              cloudId: null,
              spawnProtection: 0,
              eatFlash: 0,
              blinkTimer: 2,
              isBlinking: false,
              stamina: 100,
            };
            drawCuteDragon(ctx, playerDragonState, now * 0.001, false, 'self');

            // Heavy cast-iron prison bars across entire dungeon row
            ctx.fillStyle = '#1E293B';
            ctx.strokeStyle = '#020617';
            ctx.lineWidth = 3;
            ctx.fillRect(56, CELL_BAR_Y - 14, CELL_W - 112, 12);
            ctx.strokeRect(56, CELL_BAR_Y - 14, CELL_W - 112, 12);
            ctx.fillRect(56, CELL_BAR_Y + 12, CELL_W - 112, 12);
            ctx.strokeRect(56, CELL_BAR_Y + 12, CELL_W - 112, 12);

            for (let bx = 76; bx <= CELL_W - 76; bx += 28) {
              const isGate = bx >= CELL_GATE_X - 58 && bx <= CELL_GATE_X + 58;
              ctx.fillStyle = isGate ? '#64748B' : '#334155';
              ctx.strokeStyle = '#020617';
              ctx.lineWidth = 2;
              ctx.fillRect(bx - 4, CELL_BAR_Y - 18, 8, 46);
              ctx.strokeRect(bx - 4, CELL_BAR_Y - 18, 8, 46);
              ctx.fillStyle = isGate ? '#CBD5E1' : '#94A3B8';
              ctx.fillRect(bx - 2, CELL_BAR_Y - 16, 2.2, 42);
            }

            // Glowing center gate lock
            if (close && !rosterDialogOpenRef.current) {
              ctx.fillStyle = `rgba(245, 158, 11, ${0.28 + Math.sin(now * 0.008) * 0.14})`;
              ctx.beginPath();
              ctx.arc(CELL_GATE_X, CELL_BAR_Y + 4, 34, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = '#F59E0B';
            ctx.strokeStyle = '#78350F';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(CELL_GATE_X - 16, CELL_BAR_Y - 6, 32, 26, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#020617';
            ctx.beginPath();
            ctx.arc(CELL_GATE_X, CELL_BAR_Y + 5, 4, 0, Math.PI * 2);
            ctx.fill();

            // Warden Ironscale patrolling outside the bars
            const wardenDragon: Dragon = {
              id: 'warden-dragon',
              name: 'Warden Ironscale',
              isPlayer: false,
              x: w.x,
              y: w.y,
              vx: 0,
              vy: 0,
              angle: w.angle,
              targetAngle: w.angle,
              speed: 45,
              radius: 32,
              mass: 1,
              score: 0,
              palette: {
                id: 'warden-pal',
                name: 'Royal Slate Guard',
                primary: '#475569',
                secondary: '#64748B',
                belly: '#CBD5E1',
                wing: '#334155',
                wingEdge: '#94A3B8',
                horn: '#1E293B',
                accent: '#F59E0B',
              },
              pattern: 'classic',
              wingPhase: now * 0.003,
              tailPhase: now * 0.0025,
              walkPhase: now * 0.0045,
              wingFold: 1,
              isFlying: false,
              isBoosting: false,
              isHiddenInCloud: false,
              cloudId: null,
              spawnProtection: 0,
              eatFlash: 0,
              blinkTimer: 3,
              isBlinking: false,
              stamina: 100,
            };
            drawCuteDragon(ctx, wardenDragon, now * 0.001, false, 'neutral');

            ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
            ctx.strokeText('Warden Ironscale', w.x, w.y - 46);
            ctx.fillStyle = '#FDE047';
            ctx.fillText('Warden Ironscale', w.x, w.y - 46);

            if (close && !rosterDialogOpenRef.current) {
              const bob = Math.sin(now * 0.008) * 4;
              ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
              ctx.strokeStyle = '#F59E0B';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.roundRect(CELL_GATE_X - 150, CELL_BAR_Y - 110 + bob, 300, 38, 10);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#FDE047';
              ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
              ctx.fillText('Press [E] or Click Warden for Matches', CELL_GATE_X, CELL_BAR_Y - 86 + bob);
            }

            ctx.restore();
          } else {
            // ================= FULL-SCREEN COMBAT ARENA =================
            const p = arenaPlayerRef.current;
            const inmate = arenaInmateRef.current;
            const def = arenaInmateDefRef.current;
            const bot = botRef.current;

            if (p && inmate) {
              screenShakeRef.current = Math.max(0, screenShakeRef.current - dt * 28);
              crowdHypeRef.current = Math.max(0, crowdHypeRef.current - dt * 0.45);

              if (arenaResultRef.current === 'fighting') {
                // Cooldown ticks
                const pcd = playerCooldownRef.current;
                pcd.flame = Math.max(0, pcd.flame - dt);
                pcd.roar = Math.max(0, pcd.roar - dt);
                pcd.tailStab = Math.max(0, pcd.tailStab - dt);
                pcd.evade = Math.max(0, pcd.evade - dt);
                bot.evadeCooldown = Math.max(0, bot.evadeCooldown - dt);
                if (p.eatFlash > 0) p.eatFlash = Math.max(0, p.eatFlash - dt);
                if (inmate.eatFlash > 0) inmate.eatFlash = Math.max(0, inmate.eatFlash - dt);
                if ((p.tailStabTimer ?? 0) > 0) p.tailStabTimer = Math.max(0, (p.tailStabTimer ?? 0) - dt);
                if ((inmate.tailStabTimer ?? 0) > 0) inmate.tailStabTimer = Math.max(0, (inmate.tailStabTimer ?? 0) - dt);

                // Tick venom poison DoT on inmate
                if ((inmate.venomTimer ?? 0) > 0 && arenaResultRef.current === 'fighting') {
                  inmate.venomTimer = Math.max(0, (inmate.venomTimer ?? 0) - dt);
                  inmate.venomTickAccum = (inmate.venomTickAccum ?? 0) + dt;
                  if (inmate.venomTickAccum >= VENOM_TICK_INTERVAL) {
                    inmate.venomTickAccum = 0;
                    damageInmate(9, 'POISON', '#86EFAC');
                  }
                }

                // Player movement / Dash / Flight
                if (pcd.evadeActive > 0) {
                  pcd.evadeActive = Math.max(0, pcd.evadeActive - dt);
                  p.x += Math.cos(pcd.evadeAngle) * 580 * dt;
                  p.y += Math.sin(pcd.evadeAngle) * 580 * dt;
                  p.angle = pcd.evadeAngle;
                  p.isFlying = true;
                  p.wingFold = 0;
                  if (Math.random() < 0.75) {
                    afterimagesRef.current.push({
                      x: p.x,
                      y: p.y,
                      angle: p.angle,
                      radius: p.radius,
                      color: '#67E8F9',
                      life: 0.25,
                      maxLife: 0.25,
                    });
                  }
                } else {
                  let mx = 0;
                  let my = 0;
                  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
                  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
                  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
                  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;

                  const isFlying = keys.has('Space');
                  const isBoosting = isFlying && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
                  p.isFlying = isFlying;
                  p.isBoosting = isBoosting;
                  const targetFold = isFlying ? 0 : 1;
                  p.wingFold =
                    (p.wingFold ?? 1) + (targetFold - (p.wingFold ?? 1)) * (1 - Math.exp(-8 * dt));

                  // Always point toward the mouse cursor in the arena
                  const at = arenaTransformRef.current;
                  const cursorArenaX = (pointerScreenRef.current.x - at.ox) / Math.max(0.001, at.scale);
                  const cursorArenaY = (pointerScreenRef.current.y - at.oy) / Math.max(0.001, at.scale);
                  let arenaAimAngle = p.angle;
                  if (Math.hypot(cursorArenaX - p.x, cursorArenaY - p.y) > 4) {
                    arenaAimAngle = Math.atan2(cursorArenaY - p.y, cursorArenaX - p.x);
                    const aimDiff = normalizeAngle(arenaAimAngle - p.angle);
                    p.angle += Math.sign(aimDiff) * Math.min(Math.abs(aimDiff), 24 * dt);
                    p.targetAngle = arenaAimAngle;
                  }

                  // Cursor-relative WASD: W moves toward cursor, S away, A left, D right
                  if (mx !== 0 || my !== 0) {
                    const moveAng = computeCursorRelativeMoveAngle(arenaAimAngle, mx, my);
                    const spd = isBoosting ? 390 : isFlying ? 285 : 215;
                    p.x += Math.cos(moveAng) * spd * dt;
                    p.y += Math.sin(moveAng) * spd * dt;
                    p.speed = spd;
                    p.walkPhase = (p.walkPhase ?? 0) + dt * 7.5;
                    if (isBoosting && Math.random() < 0.5) {
                      spawnBurst(
                        p.x - Math.cos(moveAng) * 18,
                        p.y - Math.sin(moveAng) * 18,
                        '#FDE047',
                        1,
                        20,
                        60,
                        0.28
                      );
                    }
                  } else {
                    p.speed = 0;
                  }
                }
                if (p.isFlying) p.wingPhase += dt * (p.isBoosting ? 16 : 11);
                p.tailPhase += dt * 4.5;
                resolvePillarCollision(p);
                clampToArena(p);

                // ---------------- ACTIVE TRICKY BOT AI ----------------
                bot.stateTimer -= dt;
                bot.strafeFlipTimer -= dt;
                bot.flameTimer -= dt;
                bot.roarTimer -= dt;
                bot.trickTimer -= dt;
                bot.tauntTimer -= dt;

                if (bot.strafeFlipTimer <= 0) {
                  bot.strafeFlipTimer = 1.1 + Math.random() * 1.4;
                  bot.strafeDir = bot.strafeDir === 1 ? -1 : 1;
                }

                const dx = p.x - inmate.x;
                const dy = p.y - inmate.y;
                const dist = Math.hypot(dx, dy);
                const aimAng = Math.atan2(dy, dx);
                const clearLos = hasClearLineOfSight(inmate.x, inmate.y, p.x, p.y);

                const rotateInmateToward = (target: number, rate: number) => {
                  const diff = normalizeAngle(target - inmate.angle);
                  inmate.angle += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
                };

                // Helper to launch chosen trick
                const pickTrick = (): InmateTrickKind => {
                  if (def.trick !== 'master') return def.trick;
                  const allTricks: InmateTrickKind[] = ['volley', 'charge', 'blink', 'quake'];
                  const pool = allTricks.filter((t) => t !== bot.lastActiveTrick);
                  const chosen = pool[Math.floor(Math.random() * pool.length)];
                  bot.lastActiveTrick = chosen;
                  return chosen;
                };

                if (bot.hiddenTimer > 0) {
                  // Shadow Blink hidden phase!
                  bot.hiddenTimer -= dt;
                  setEnemyIntent('Shadow Blink!');
                  if (bot.hiddenTimer <= 0) {
                    inmate.x = bot.blinkTargetX;
                    inmate.y = bot.blinkTargetY;
                    resolvePillarCollision(inmate);
                    clampToArena(inmate);
                    inmate.angle = Math.atan2(p.y - inmate.y, p.x - inmate.x);
                    spawnBurst(inmate.x, inmate.y, def.accent, 18, 60, 220, 0.48);
                    soundFX.playEvade();
                    pushText(inmate.x, inmate.y - inmate.radius - 16, 'AMBUSH!', def.accent, 1.12);
                    // Immediately wind up a quick flame after teleporting behind you!
                    bot.state = 'telegraph_flame';
                    bot.stateTimer = 0.34;
                    setEnemyIntent('Ambush Flame!');
                  }
                } else if (bot.state === 'bull_charge') {
                  inmate.isFlying = true;
                  inmate.isBoosting = true;
                  inmate.wingFold = 0;
                  inmate.x += Math.cos(bot.chargeAngle) * 580 * dt;
                  inmate.y += Math.sin(bot.chargeAngle) * 580 * dt;
                  inmate.angle = bot.chargeAngle;
                  if (Math.random() < 0.85) {
                    afterimagesRef.current.push({
                      x: inmate.x,
                      y: inmate.y,
                      angle: inmate.angle,
                      radius: inmate.radius,
                      color: '#F59E0B',
                      life: 0.25,
                      maxLife: 0.25,
                    });
                  }
                  if (!bot.chargeHitPlayer && Math.hypot(p.x - inmate.x, p.y - inmate.y) < p.radius + inmate.radius + 10) {
                    bot.chargeHitPlayer = true;
                    damagePlayer(28, 'RAM!', '#F59E0B', bot.chargeAngle, 95);
                  }
                  const hitPil = resolvePillarCollision(inmate, true);
                  const hitWall = clampToArena(inmate);
                  if (hitPil || hitWall || bot.stateTimer <= 0) {
                    spawnBurst(inmate.x, inmate.y, '#F59E0B', 14, 80, 240, 0.45);
                    screenShakeRef.current = Math.min(14, screenShakeRef.current + 6);
                    bot.state = 'strafe';
                    bot.stateTimer = 0.9;
                    bot.trickTimer = def.trickCooldown;
                    setEnemyIntent('');
                  }
                } else if (bot.state === 'telegraph_flame') {
                  rotateInmateToward(aimAng, 9.5);
                  inmate.x += Math.cos(aimAng + (Math.PI / 2) * bot.strafeDir) * (def.speed * 0.42) * dt;
                  inmate.y += Math.sin(aimAng + (Math.PI / 2) * bot.strafeDir) * (def.speed * 0.42) * dt;
                  resolvePillarCollision(inmate);
                  clampToArena(inmate);
                  if (bot.stateTimer <= 0) {
                    const origin = getFlameOrigin(inmate);
                    const range = getFlameRange(inmate.radius) + 32;
                    blastsRef.current.push({
                      x: origin.x,
                      y: origin.y,
                      angle: inmate.angle,
                      radius: 24,
                      maxRadius: range,
                      color: def.accent,
                      life: 0.5,
                      maxLife: 0.5,
                      kind: 'flame',
                      coneHalf: FLAME_CONE_HALF,
                    });
                    addScorch(
                      origin.x + Math.cos(inmate.angle) * (range * 0.55),
                      origin.y + Math.sin(inmate.angle) * (range * 0.55),
                      24,
                      inmate.angle
                    );
                    soundFX.playFlame();
                    if (
                      isTargetInCone(origin.x, origin.y, inmate.angle, FLAME_CONE_HALF, range, 16, p.x, p.y, p.radius) &&
                      hasClearLineOfSight(origin.x, origin.y, p.x, p.y)
                    ) {
                      damagePlayer(22, 'FLAME!', '#EF4444', inmate.angle, 30);
                    }
                    bot.flameTimer = def.flameCooldown;
                    bot.state = 'strafe';
                    bot.stateTimer = 0.8 + Math.random() * 0.5;
                    setEnemyIntent('');
                  }
                } else if (bot.state === 'telegraph_roar') {
                  rotateInmateToward(aimAng, 8.5);
                  if (bot.stateTimer <= 0) {
                    const origin = getRoarOrigin(inmate);
                    const range = getRoarRange(inmate.radius) + 36;
                    blastsRef.current.push({
                      x: origin.x,
                      y: origin.y,
                      angle: inmate.angle,
                      radius: 26,
                      maxRadius: range,
                      color: def.color,
                      life: 0.6,
                      maxLife: 0.6,
                      kind: 'roar',
                      coneHalf: ROAR_CONE_HALF,
                    });
                    soundFX.playRoar();
                    if (
                      isTargetInCone(origin.x, origin.y, inmate.angle, ROAR_CONE_HALF, range, 18, p.x, p.y, p.radius) &&
                      hasClearLineOfSight(origin.x, origin.y, p.x, p.y)
                    ) {
                      damagePlayer(26, 'ROAR!', '#FB7185', inmate.angle, 78);
                    }
                    bot.roarTimer = def.roarCooldown;
                    bot.state = 'rush';
                    bot.stateTimer = 0.8;
                    setEnemyIntent('');
                  }
                } else if (bot.state === 'telegraph_volley') {
                  rotateInmateToward(aimAng, 10);
                  if (bot.stateTimer <= 0) {
                    const spread = [-0.26, 0, 0.26];
                    for (const off of spread) {
                      const ang = inmate.angle + off;
                      projectilesRef.current.push({
                        x: inmate.x + Math.cos(ang) * (inmate.radius + 14),
                        y: inmate.y + Math.sin(ang) * (inmate.radius + 14),
                        vx: Math.cos(ang) * 430,
                        vy: Math.sin(ang) * 430,
                        r: 12,
                        dmg: 18,
                        color: def.accent,
                        coreColor: '#FEF08A',
                        life: 2.3,
                        fromPlayer: false,
                      });
                    }
                    soundFX.playFlame();
                    bot.trickTimer = def.trickCooldown;
                    bot.state = 'strafe';
                    bot.stateTimer = 1.0;
                    setEnemyIntent('');
                  }
                } else if (bot.state === 'telegraph_charge') {
                  rotateInmateToward(aimAng, 5.5);
                  bot.chargeAngle = inmate.angle;
                  if (bot.stateTimer <= 0) {
                    bot.chargeHitPlayer = false;
                    bot.state = 'bull_charge';
                    bot.stateTimer = 0.72;
                    soundFX.playGuardAlert();
                    setEnemyIntent('BULL CHARGE!');
                  }
                } else if (bot.state === 'telegraph_blink') {
                  if (bot.stateTimer <= 0) {
                    // Disappear and pick flanking spot behind player
                    const behindAng = p.angle + Math.PI + (Math.random() - 0.5) * 0.7;
                    bot.blinkTargetX = Math.max(130, Math.min(ARENA_W - 130, p.x + Math.cos(behindAng) * 165));
                    bot.blinkTargetY = Math.max(130, Math.min(ARENA_H - 130, p.y + Math.sin(behindAng) * 165));
                    spawnBurst(inmate.x, inmate.y, def.accent, 18, 60, 220, 0.45);
                    bot.hiddenTimer = 0.42;
                    bot.trickTimer = def.trickCooldown;
                    bot.state = 'strafe';
                    soundFX.playEvade();
                  }
                } else if (bot.state === 'telegraph_quake') {
                  if (bot.stateTimer <= 0) {
                    quakesRef.current.push({
                      x: inmate.x,
                      y: inmate.y,
                      radius: 26,
                      maxRadius: 340,
                      speed: 370,
                      hitPlayer: false,
                      color: def.accent,
                    });
                    screenShakeRef.current = Math.min(14, screenShakeRef.current + 8);
                    soundFX.playRoar();
                    bot.trickTimer = def.trickCooldown;
                    bot.state = 'strafe';
                    bot.stateTimer = 1.0;
                    setEnemyIntent('');
                  }
                } else {
                  // Active movement states: walk while strafing, take flight while rushing!
                  inmate.isFlying = bot.state === 'rush';
                  inmate.isBoosting = bot.state === 'rush';
                  const targetInmateFold = inmate.isFlying ? 0.05 : 0.95;
                  inmate.wingFold =
                    (inmate.wingFold ?? 0.95) +
                    (targetInmateFold - (inmate.wingFold ?? 0.95)) * (1 - Math.exp(-8 * dt));
                  rotateInmateToward(aimAng, 7.8);

                  const perpAng = aimAng + (Math.PI / 2) * bot.strafeDir;
                  let moveSpd = def.speed;
                  let moveAng = perpAng;

                  if (bot.state === 'rush' || dist > 360) {
                    // Flank rush inward while weaving sideways
                    moveAng = aimAng + 0.35 * bot.strafeDir;
                    moveSpd = def.speed * 1.18;
                  } else if (dist < 145) {
                    // Dart diagonally away to keep combat kinetic
                    moveAng = aimAng + Math.PI * 0.72 * bot.strafeDir;
                    moveSpd = def.speed * 1.05;
                  } else {
                    // Dynamic weave-orbit
                    const radialBias = dist > 260 ? 0.25 : -0.15;
                    moveAng = perpAng - radialBias * bot.strafeDir;
                  }

                  inmate.x += Math.cos(moveAng) * moveSpd * dt;
                  inmate.y += Math.sin(moveAng) * moveSpd * dt;
                  resolvePillarCollision(inmate);
                  clampToArena(inmate);

                  if (bot.stateTimer <= 0) {
                    bot.state = Math.random() < 0.42 ? 'rush' : 'strafe';
                    bot.stateTimer = 0.75 + Math.random() * 0.75;
                  }

                  // Decision making: prioritize tricks, then roar/flame!
                  if (bot.trickTimer <= 0 && dist < 560) {
                    const trick = pickTrick();
                    if (trick === 'volley') {
                      bot.state = 'telegraph_volley';
                      bot.stateTimer = 0.45;
                      setEnemyIntent('Charging Fireball Volley!');
                    } else if (trick === 'charge') {
                      bot.state = 'telegraph_charge';
                      bot.stateTimer = 0.52;
                      bot.chargeAngle = aimAng;
                      setEnemyIntent('Bull Charge Windup!');
                    } else if (trick === 'blink') {
                      bot.state = 'telegraph_blink';
                      bot.stateTimer = 0.32;
                      setEnemyIntent('Vanishing into Shadows!');
                    } else if (trick === 'quake') {
                      bot.state = 'telegraph_quake';
                      bot.stateTimer = 0.55;
                      setEnemyIntent('Charging Quake Ring!');
                    }
                  } else if (bot.roarTimer <= 0 && dist < 245 && clearLos) {
                    bot.state = 'telegraph_roar';
                    bot.stateTimer = 0.42;
                    setEnemyIntent('Winding up Roar!');
                  } else if (bot.flameTimer <= 0 && dist < 285 && clearLos) {
                    bot.state = 'telegraph_flame';
                    bot.stateTimer = 0.36;
                    setEnemyIntent('Winding up Flame!');
                  }
                }

                inmate.wingPhase += dt * (inmate.isBoosting ? 15 : 10.5);
                inmate.tailPhase += dt * 4.5;
                inmate.walkPhase = (inmate.walkPhase ?? 0) + dt * 7;

                // Grounded dragons collide solidly (must go around); flying (SPACE) glides cleanly above!
                if (bot.hiddenTimer <= 0 && resolveGroundedSeparation(p, inmate, 0.5, 2)) {
                  resolvePillarCollision(p);
                  clampToArena(p);
                  resolvePillarCollision(inmate);
                  clampToArena(inmate);
                }

                // Update projectiles
                for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
                  const proj = projectilesRef.current[i];
                  proj.x += proj.vx * dt;
                  proj.y += proj.vy * dt;
                  proj.life -= dt;
                  if (Math.random() < 0.6) {
                    spawnBurst(proj.x, proj.y, proj.color, 1, 10, 45, 0.25);
                  }
                  let remove =
                    proj.life <= 0 ||
                    proj.x < ARENA_WALL_PAD ||
                    proj.x > ARENA_W - ARENA_WALL_PAD ||
                    proj.y < ARENA_WALL_PAD ||
                    proj.y > ARENA_H - ARENA_WALL_PAD;

                  if (!remove) {
                    for (const pil of ARENA_PILLARS) {
                      if (Math.hypot(proj.x - pil.x, proj.y - pil.y) < pil.r + proj.r) {
                        spawnBurst(proj.x, proj.y, proj.color, 8, 50, 160, 0.35);
                        remove = true;
                        break;
                      }
                    }
                  }

                  if (!remove && !proj.fromPlayer) {
                    if (Math.hypot(proj.x - p.x, proj.y - p.y) < proj.r + p.radius) {
                      damagePlayer(proj.dmg, 'FIREBALL!', proj.color, Math.atan2(proj.vy, proj.vx), 36);
                      remove = true;
                    }
                  }

                  if (remove) projectilesRef.current.splice(i, 1);
                }

                // Update expanding quake rings
                for (let i = quakesRef.current.length - 1; i >= 0; i--) {
                  const q = quakesRef.current[i];
                  q.radius += q.speed * dt;
                  const distToCenter = Math.hypot(p.x - q.x, p.y - q.y);
                  if (
                    !q.hitPlayer &&
                    Math.abs(distToCenter - q.radius) < p.radius + 14 &&
                    !p.isFlying // Flying players can hop cleanly over the ground quake!
                  ) {
                    q.hitPlayer = true;
                    damagePlayer(25, 'QUAKE!', '#F59E0B', Math.atan2(p.y - q.y, p.x - q.x), 80);
                  }
                  if (q.radius >= q.maxRadius) quakesRef.current.splice(i, 1);
                }
              }

              // Update VFX timers
              for (let i = blastsRef.current.length - 1; i >= 0; i--) {
                blastsRef.current[i].life -= dt;
                if (blastsRef.current[i].life <= 0) blastsRef.current.splice(i, 1);
              }
              for (let i = scorchRef.current.length - 1; i >= 0; i--) {
                scorchRef.current[i].life -= dt;
                if (scorchRef.current[i].life <= 0) scorchRef.current.splice(i, 1);
              }
              for (let i = particlesRef.current.length - 1; i >= 0; i--) {
                const pt = particlesRef.current[i];
                pt.x += pt.vx * dt;
                pt.y += pt.vy * dt;
                pt.vx *= Math.exp(-3.2 * dt);
                pt.vy *= Math.exp(-3.2 * dt);
                pt.life -= dt;
                if (pt.life <= 0) particlesRef.current.splice(i, 1);
              }
              for (let i = afterimagesRef.current.length - 1; i >= 0; i--) {
                afterimagesRef.current[i].life -= dt;
                if (afterimagesRef.current[i].life <= 0) afterimagesRef.current.splice(i, 1);
              }
              for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
                const ft = floatingTextsRef.current[i];
                ft.y -= 30 * dt;
                ft.life -= dt;
                if (ft.life <= 0) floatingTextsRef.current.splice(i, 1);
              }

              // Sync compact cooldown pips at ~12Hz
              if (now - lastHudSync > 80) {
                lastHudSync = now;
                const pcd = playerCooldownRef.current;
                setCdDisplay({ flame: pcd.flame, roar: pcd.roar, tailStab: pcd.tailStab, evade: pcd.evade });
              }

              // ---- Render Full-Screen Arena ----
              ctx.fillStyle = '#0D0906';
              ctx.fillRect(0, 0, vw, vh);

              const scale = Math.min(vw / ARENA_W, vh / ARENA_H);
              const ox = (vw - ARENA_W * scale) / 2;
              const oy = (vh - ARENA_H * scale) / 2;
              arenaTransformRef.current = { scale, ox, oy };

              const shakeX = (Math.random() - 0.5) * screenShakeRef.current;
              const shakeY = (Math.random() - 0.5) * screenShakeRef.current;

              ctx.save();
              ctx.translate(ox + shakeX, oy + shakeY);
              ctx.scale(scale, scale);

              // Outer stone bleachers
              ctx.fillStyle = '#1C1917';
              ctx.fillRect(0, 0, ARENA_W, ARENA_H);

              // Cheering dragon spectators in bleachers
              for (const seat of spectatorsRef.current) {
                const bounce = Math.abs(Math.sin(now * (0.004 + crowdHypeRef.current * 0.008) + seat.phase)) * (3 + crowdHypeRef.current * 6);
                ctx.fillStyle = seat.color;
                ctx.globalAlpha = 0.72;
                ctx.beginPath();
                ctx.arc(seat.x, seat.y - bounce, seat.size, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.globalAlpha = 1;

              // Warm sandstone pit floor
              const pitGrad = ctx.createRadialGradient(
                ARENA_W / 2,
                ARENA_H / 2,
                120,
                ARENA_W / 2,
                ARENA_H / 2,
                ARENA_W * 0.55
              );
              pitGrad.addColorStop(0, '#B45309');
              pitGrad.addColorStop(0.65, '#92400E');
              pitGrad.addColorStop(1, '#451A03');
              ctx.fillStyle = pitGrad;
              ctx.fillRect(
                ARENA_WALL_PAD,
                ARENA_WALL_PAD,
                ARENA_W - ARENA_WALL_PAD * 2,
                ARENA_H - ARENA_WALL_PAD * 2
              );

              // Arena combat rings & dragon sigil
              ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.ellipse(ARENA_W / 2, ARENA_H / 2, 540, 310, 0, 0, Math.PI * 2);
              ctx.stroke();

              ctx.strokeStyle = 'rgba(253, 224, 71, 0.16)';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(ARENA_W / 2, ARENA_H / 2, 135, 0, Math.PI * 2);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(ARENA_WALL_PAD, ARENA_H / 2);
              ctx.lineTo(ARENA_W - ARENA_WALL_PAD, ARENA_H / 2);
              ctx.stroke();

              // Pit stone rim wall
              ctx.strokeStyle = '#292524';
              ctx.lineWidth = 10;
              ctx.strokeRect(
                ARENA_WALL_PAD,
                ARENA_WALL_PAD,
                ARENA_W - ARENA_WALL_PAD * 2,
                ARENA_H - ARENA_WALL_PAD * 2
              );

              // 8 roaring fire braziers along the arena rim
              const braziers = [
                { x: 105, y: 105 },
                { x: ARENA_W / 2, y: 74 },
                { x: ARENA_W - 105, y: 105 },
                { x: 74, y: ARENA_H / 2 },
                { x: ARENA_W - 74, y: ARENA_H / 2 },
                { x: 105, y: ARENA_H - 105 },
                { x: ARENA_W / 2, y: ARENA_H - 74 },
                { x: ARENA_W - 105, y: ARENA_H - 105 },
              ];
              for (const b of braziers) {
                const glow = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 75);
                glow.addColorStop(0, 'rgba(251, 146, 60, 0.35)');
                glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(b.x, b.y, 75, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#44403C';
                ctx.beginPath();
                ctx.arc(b.x, b.y, 17, 0, Math.PI * 2);
                ctx.fill();
                const flick = Math.sin(now * 0.015 + b.x) * 3;
                ctx.fillStyle = '#F97316';
                ctx.beginPath();
                ctx.arc(b.x, b.y + flick * 0.5, 11, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FDE047';
                ctx.beginPath();
                ctx.arc(b.x, b.y + flick * 0.7, 5.5, 0, Math.PI * 2);
                ctx.fill();
              }

              // Scorch marks
              if (scorchRef.current.length > 0) {
                drawScorchMarks(ctx, scorchRef.current);
              }

              // Expanding seismic quake rings
              for (const q of quakesRef.current) {
                const alpha = Math.max(0, 1 - q.radius / q.maxRadius);
                ctx.save();
                ctx.strokeStyle = q.color;
                ctx.globalAlpha = 0.85 * alpha;
                ctx.lineWidth = 10;
                ctx.beginPath();
                ctx.arc(q.x, q.y, q.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.strokeStyle = '#FEF08A';
                ctx.globalAlpha = 0.55 * alpha;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.arc(q.x, q.y, q.radius - 8, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              }

              // Enemy attack telegraphs (readable & exciting!)
              if (bot.state === 'telegraph_charge') {
                ctx.save();
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
                ctx.lineWidth = 28;
                ctx.setLineDash([18, 12]);
                ctx.beginPath();
                ctx.moveTo(inmate.x, inmate.y);
                ctx.lineTo(
                  inmate.x + Math.cos(bot.chargeAngle) * 420,
                  inmate.y + Math.sin(bot.chargeAngle) * 420
                );
                ctx.stroke();
                ctx.restore();
              } else if (bot.state === 'telegraph_quake') {
                ctx.save();
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.arc(inmate.x, inmate.y, inmate.radius + 35 + Math.sin(now * 0.03) * 14, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              } else if (
                bot.state === 'telegraph_flame' ||
                bot.state === 'telegraph_roar' ||
                bot.state === 'telegraph_volley'
              ) {
                ctx.save();
                ctx.fillStyle =
                  bot.state === 'telegraph_roar'
                    ? 'rgba(56, 189, 248, 0.25)'
                    : 'rgba(249, 115, 22, 0.3)';
                ctx.beginPath();
                ctx.arc(
                  inmate.x + Math.cos(inmate.angle) * (inmate.radius + 10),
                  inmate.y + Math.sin(inmate.angle) * (inmate.radius + 10),
                  18 + Math.sin(now * 0.04) * 6,
                  0,
                  Math.PI * 2
                );
                ctx.fill();
                ctx.restore();
              }

              // 4 Stone Arena Pillars (cover for weaving & blocking!)
              for (const pil of ARENA_PILLARS) {
                ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
                ctx.beginPath();
                ctx.ellipse(pil.x + 8, pil.y + 12, pil.r + 4, pil.r * 0.92, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#57534E';
                ctx.strokeStyle = '#1C1917';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.arc(pil.x, pil.y, pil.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#78716C';
                ctx.beginPath();
                ctx.arc(pil.x - 5, pil.y - 6, pil.r * 0.68, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(pil.x, pil.y, pil.r * 0.45, 0, Math.PI * 2);
                ctx.stroke();
              }

              // Dash afterimages
              for (const ai of afterimagesRef.current) {
                ctx.save();
                ctx.globalAlpha = (ai.life / ai.maxLife) * 0.4;
                ctx.fillStyle = ai.color;
                ctx.beginPath();
                ctx.arc(ai.x, ai.y, ai.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }

              // Player & Inmate Dragons (flying dragon renders cleanly above grounded dragon!)
              if (p.isFlying && !inmate.isFlying) {
                if (bot.hiddenTimer <= 0) {
                  drawCuteDragon(ctx, inmate, now * 0.001, false, 'danger');
                }
                drawCuteDragon(ctx, p, now * 0.001, false, 'self');
              } else {
                drawCuteDragon(ctx, p, now * 0.001, false, 'self');
                if (bot.hiddenTimer <= 0) {
                  drawCuteDragon(ctx, inmate, now * 0.001, false, 'danger');
                }
              }

              // Energy blasts
              if (blastsRef.current.length > 0) {
                drawEnergyBlasts(ctx, blastsRef.current);
              }

              // Fireball volley projectiles
              for (const proj of projectilesRef.current) {
                ctx.save();
                ctx.fillStyle = proj.color;
                ctx.shadowColor = proj.color;
                ctx.shadowBlur = 14;
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = proj.coreColor;
                ctx.beginPath();
                ctx.arc(proj.x, proj.y, proj.r * 0.48, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }

              // Particles
              for (const pt of particlesRef.current) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, (pt.life / pt.maxLife) * pt.alpha);
                ctx.fillStyle = pt.color;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }

              // Floating combat texts
              for (const ft of floatingTextsRef.current) {
                const prog = 1 - ft.life / ft.maxLife;
                ctx.save();
                ctx.globalAlpha = Math.max(0, 1 - prog * prog);
                ctx.font = `800 ${Math.round(18 * ft.scale)}px "Plus Jakarta Sans", sans-serif`;
                ctx.textAlign = 'center';
                ctx.lineWidth = 4;
                ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
                ctx.strokeText(ft.text, ft.x, ft.y);
                ctx.fillStyle = ft.color;
                ctx.fillText(ft.text, ft.x, ft.y);
                ctx.restore();
              }

              ctx.restore();
            }
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerName, effectivePalette, customSprite, customEyesOverlay, playerPattern, playerCosmetics]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (subMode === 'CELL') {
      const { scale, ox, oy } = cellTransformRef.current;
      const wx = (sx - ox) / scale;
      const wy = (sy - oy) / scale;
      const w = wardenRef.current;
      const clickedWarden = Math.hypot(wx - w.x, wy - w.y) < 75;
      const clickedGate = wy >= CELL_BAR_Y - 35 && wy <= CELL_BAR_Y + 55 && Math.abs(wx - CELL_GATE_X) < 120;
      if (clickedWarden || clickedGate) {
        keysPressedRef.current.clear();
        setRosterDialogOpen(true);
        soundFX.playChest();
      }
    } else if (subMode === 'ARENA' && arenaResult === 'fighting') {
      const p = arenaPlayerRef.current;
      if (!p) return;
      const { scale, ox, oy } = arenaTransformRef.current;
      const wx = (sx - ox) / scale;
      const wy = (sy - oy) / scale;
      castPlayerFlame(Math.atan2(wy - p.y, wx - p.x));
    }
  };

  const bailCost = 80;

  return (
    <div className="fixed inset-0 z-50 w-screen h-screen overflow-hidden bg-slate-950 select-none">
      {/* FULL-SCREEN LIVE DUNGEON / ARENA CANVAS */}
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="block w-full h-full cursor-crosshair touch-none"
      />

      {/* COMPACT FLOATING HUD */}
      {subMode === 'CELL' ? (
        <>
          {/* Top-left compact prison badge */}
          <div className="fixed top-4 left-4 z-10 flex items-center gap-2.5 bg-slate-950/88 backdrop-blur-md border border-red-500/50 rounded-xl px-3.5 py-2 shadow-xl">
            <Lock className="w-4 h-4 text-red-400 shrink-0" />
            <div>
              <div className="text-xs font-black tracking-wide text-red-300 leading-tight">
                DRAGON PRISON
              </div>
              <div className="text-[10px] text-stone-300 font-mono-num">
                Fine Paid: <span className="text-red-400 font-bold">-{finePaid} Scales</span>
              </div>
            </div>
          </div>

          {/* Top-right compact Freedom counter */}
          <div className="fixed top-4 right-4 z-10 flex items-center gap-3 bg-slate-950/88 backdrop-blur-md border border-stone-700/80 rounded-xl px-3.5 py-2 shadow-xl">
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-bold text-amber-200 font-mono-num">
                {wins} / 5 Wins
              </span>
              <div className="flex items-center gap-1 ml-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <div
                    key={s}
                    className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                      wins >= s ? 'bg-emerald-500 text-slate-950' : 'bg-stone-800 text-stone-500'
                    }`}
                  >
                    {wins >= s ? '✓' : s}
                  </div>
                ))}
              </div>
            </div>
            <div className="h-5 w-px bg-stone-700 hidden sm:block" />
            <div className="text-xs font-mono-num font-bold text-amber-300 hidden sm:block">
              {scales.toLocaleString()} Scales
            </div>
          </div>

          {/* Bottom floating bar */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 bg-slate-950/88 backdrop-blur-md border border-stone-700/80 rounded-xl px-4 py-2 text-xs text-stone-200 shadow-xl whitespace-nowrap">
            <span>
              <strong className="text-amber-300">WASD</strong> Move ·{' '}
              <strong className="text-sky-300">Space</strong> Flap · Walk to bars &amp; press{' '}
              <strong className="text-amber-300">E</strong>
            </span>
            {nearBars && (
              <button
                type="button"
                onClick={() => {
                  keysPressedRef.current.clear();
                  setRosterDialogOpen(true);
                  soundFX.playChest();
                }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer transition-transform hover:scale-105"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Speak with Warden
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {/* ARENA TOP HUD (minimal floating bars, NO booster popups!) */}
          <div className="fixed top-3 left-4 right-4 z-10 flex items-start justify-between gap-4 pointer-events-none">
            {/* Player HP + Cooldown pips */}
            <div className="w-[34vw] max-w-xs bg-slate-950/82 backdrop-blur-sm border border-emerald-500/40 rounded-xl p-2.5 shadow-lg">
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-emerald-300 truncate">{playerName || 'Pip'}</span>
                <span className="font-mono-num text-stone-200">
                  {playerHp} / {PLAYER_MAX_HP}
                </span>
              </div>
              <div className="h-2.5 w-full bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-100"
                  style={{ width: `${Math.max(0, (playerHp / PLAYER_MAX_HP) * 100)}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-num">
                <span className={cdDisplay.flame <= 0 ? 'text-orange-300 font-bold' : 'text-stone-500'}>
                  [F] Flame {cdDisplay.flame > 0 ? cdDisplay.flame.toFixed(1) : 'RDY'}
                </span>
                <span className={cdDisplay.roar <= 0 ? 'text-sky-300 font-bold' : 'text-stone-500'}>
                  [R] Roar {cdDisplay.roar > 0 ? cdDisplay.roar.toFixed(1) : 'RDY'}
                </span>
                <span className={cdDisplay.evade <= 0 ? 'text-cyan-300 font-bold' : 'text-stone-500'}>
                  [Q] Dodge {cdDisplay.evade > 0 ? cdDisplay.evade.toFixed(1) : 'RDY'}
                </span>
                <span className={cdDisplay.tailStab <= 0 ? 'text-emerald-300 font-bold' : 'text-stone-500'}>
                  [C] Stab {cdDisplay.tailStab > 0 ? cdDisplay.tailStab.toFixed(1) : 'RDY'}
                </span>
              </div>
            </div>

            {/* Center Freedom counter */}
            <div className="hidden sm:flex flex-col items-center bg-slate-950/82 backdrop-blur-sm border border-amber-500/40 rounded-xl px-4 py-1.5 shadow-lg">
              <div className="text-[11px] font-black text-amber-300 font-mono-num">
                {wins} / 5 WINS
              </div>
              <div className="text-[10px] text-stone-300 truncate max-w-[180px]">
                {enemyIntent || selectedInmate.trickLabel}
              </div>
            </div>

            {/* Inmate HP */}
            <div className="w-[34vw] max-w-xs bg-slate-950/82 backdrop-blur-sm border border-red-500/40 rounded-xl p-2.5 shadow-lg">
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-red-300 truncate">{selectedInmate.name}</span>
                <span className="font-mono-num text-stone-200">
                  {inmateHp} / {selectedInmate.maxHp}
                </span>
              </div>
              <div className="h-2.5 w-full bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-all duration-100"
                  style={{ width: `${Math.max(0, (inmateHp / selectedInmate.maxHp) * 100)}%` }}
                />
              </div>
              <div className="mt-1.5 text-[10px] text-amber-300/90 font-semibold truncate">
                Trick: {selectedInmate.trickLabel}
              </div>
            </div>
          </div>

          {/* Arena bottom control hint */}
          <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none bg-slate-950/75 backdrop-blur-sm border border-stone-800 rounded-xl px-3.5 py-1.5 text-[11px] text-stone-300 whitespace-nowrap">
            <strong className="text-stone-100">WASD</strong> Move (toward cursor) ·{' '}
            <strong className="text-sky-300">Space</strong> Fly (Over others &amp; Quakes!) ·{' '}
            <strong className="text-amber-300">F / Click</strong> Flame ·{' '}
            <strong className="text-cyan-300">R</strong> Roar (Deflects!) ·{' '}
            <strong className="text-cyan-300">Q</strong> Dodge ·{' '}
            <strong className="text-emerald-300">C</strong> Tail Stab
          </div>
        </>
      )}

      {/* Freedom Banner (5 Wins Achieved) */}
      {freedomAchieved && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-6">
          <div className="max-w-md w-full rounded-2xl bg-gradient-to-b from-emerald-950 to-slate-900 border-2 border-emerald-400 p-6 text-center shadow-2xl">
            <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-300 mb-3">
              <Sparkles className="w-8 h-8 animate-bounce" />
            </div>
            <h3 className="text-2xl font-black text-emerald-300 tracking-wide">
              FREE AT LAST · 5 WINS!
            </h3>
            <p className="text-xs sm:text-sm text-stone-200 mt-2 leading-relaxed">
              You conquered 5 matches in the Dragon Prison Arena! Warden Ironscale unlocked your
              cell and cleared your record.
            </p>
            <button
              type="button"
              onClick={onRelease}
              className="mt-6 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-extrabold text-sm shadow-xl hover:scale-105 transition-transform cursor-pointer"
            >
              Leave Prison &amp; Return to Plaza
            </button>
          </div>
        </div>
      )}

      {/* Bout Result Overlay */}
      {subMode === 'ARENA' && arenaResult !== 'fighting' && !freedomAchieved && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="max-w-sm w-full rounded-2xl bg-stone-900/95 border border-stone-700 p-5 text-center shadow-2xl">
            <div
              className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-3 ${
                arenaResult === 'victory'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'bg-red-500/20 text-red-400 border border-red-500/40'
              }`}
            >
              {arenaResult === 'victory' ? (
                <Award className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <h4
              className={`text-lg font-black ${
                arenaResult === 'victory' ? 'text-emerald-300' : 'text-red-400'
              }`}
            >
              {arenaResult === 'victory' ? 'BOUT WON!' : 'BOUT LOST!'}
            </h4>
            <p className="text-xs text-stone-300 mt-1">{arenaNotice}</p>
            <div className="text-sm font-bold text-amber-300 mt-2 font-mono-num">
              Progress: {wins} / 5 Wins
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => startArenaDuel(selectedInmate)}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                Rematch
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubMode('CELL');
                  setArenaResult('none');
                  arenaResultRef.current = 'none';
                  keysPressedRef.current.clear();
                }}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 font-extrabold text-xs cursor-pointer"
              >
                Return to Cell
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Warden Inmate Challenger Board (opens when talking to Warden at the bars) */}
      {rosterDialogOpen && subMode === 'CELL' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="max-w-xl w-full rounded-2xl bg-stone-900/95 border-2 border-stone-700 p-5 text-stone-100 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <Swords className="w-5 h-5 text-red-400" />
                <div>
                  <h3 className="text-sm sm:text-base font-black text-amber-300">
                    WARDEN&apos;S INMATE CHALLENGERS
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    Pick a prisoner to battle live inside the full-size arena.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRosterDialogOpen(false)}
                className="text-xs text-stone-400 hover:text-stone-200 cursor-pointer px-2 py-1"
              >
                Close
              </button>
            </div>

            <div className="mt-3 p-2.5 rounded-xl bg-stone-950/80 border border-stone-800 text-xs flex items-center justify-between">
              <span className="text-amber-200 font-bold">Win 5 Matches to Earn Freedom</span>
              <span className="font-mono-num text-amber-400 font-extrabold">{wins} / 5 Wins</span>
            </div>
            <p className="text-[10px] text-stone-400 mt-1 px-1 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
              <span>
                Losing an arena match <strong className="text-red-400">loses 1 win strike</strong>.
              </span>
            </p>

            <div className="mt-3 space-y-2 overflow-y-auto pr-1 flex-1">
              {PRISON_INMATES_DATA.map((inmate) => (
                <div
                  key={inmate.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-stone-800 bg-stone-950/65"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-md text-sm shrink-0"
                      style={{ backgroundColor: inmate.color }}
                    >
                      {inmate.name[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-stone-100">{inmate.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-amber-300 font-semibold">
                          {inmate.trickLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5 truncate">
                        {inmate.crime} ·{' '}
                        <span className="text-emerald-300 font-mono-num">{inmate.maxHp} HP</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startArenaDuel(inmate)}
                    className="px-3.5 py-1.5 rounded-lg bg-red-600/35 hover:bg-red-600/60 border border-red-500/60 text-xs font-bold text-red-100 transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    <span>Fight</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
              <span>
                Bail Out Early: <strong className="text-amber-300">{bailCost} Scales</strong>
              </span>
              <button
                type="button"
                disabled={scales < bailCost}
                onClick={() => {
                  onPayBail(bailCost);
                  onRelease();
                }}
                className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Pay Bail (-{bailCost} Scales)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
