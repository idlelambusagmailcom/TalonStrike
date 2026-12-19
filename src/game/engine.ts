import {
  ArenaFeedItem,
  DailyChallengeEvent,
  Dragon,
  DragonPalette,
  DragonPatternId,
  DragonTierName,
  EnergyBlast,
  EquippedCosmetics,
  FloatingText,
  GameSummary,
  GemColor,
  LeaderboardEntry,
  MountainCloud,
  Particle,
  RivalTelemetry,
  ScorchMark,
  Treasure,
  TreasureType,
} from '../types/game';
import { soundFX } from '../utils/sound';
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
  FLAME_CONE_HALF,
  getFlameOrigin,
  getFlameRange,
  isTargetInCone,
  ROAR_CONE_HALF,
} from './lobbyCanvas';
import {
  AI_DRAGON_COUNT,
  AI_DRAGON_NAMES,
  DRAGON_PALETTES,
  DRAGON_PATTERNS,
  ELDER_RADIUS_THRESHOLD,
  getDragonTier,
  massToRadius,
  TREASURE_TARGET_COUNTS,
  WORLD_HEIGHT,
  WORLD_PADDING,
  WORLD_WIDTH,
} from './constants';

let nextEntityId = 1;
function uid(prefix: string): string {
  return `${prefix}-${nextEntityId++}`;
}

export interface SimulationState {
  player: Dragon;
  aiDragons: Dragon[];
  treasures: Treasure[];
  clouds: MountainCloud[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  cameraX: number;
  cameraY: number;
  zoom: number;
  time: number;
  elapsedPlayTime: number;
  coinsEaten: number;
  gemsEaten: number;
  chestsEaten: number;
  rivalsEaten: number;
  peakRadius: number;
  peakTier: DragonTierName;
  gameOver: boolean;
  defeatedBy: string;
  featuredRivalId: string | null;
  featuredRivalName: string | null;
  featuredRivalColor: string | null;
  featuredRivalRespawnCount: number;
  turboActive: boolean;
  magnetActive: boolean;
  shieldActive: boolean;
  crownActive: boolean;
  swiftWingLevel: number;
  staminaCoreLevel: number;
  arenaFeed: ArenaFeedItem[];
  scorchMarks: ScorchMark[];
  energyBlasts: EnergyBlast[];
  flameStampAccum: number;
  comboCount: number;
  comboTimer: number;
  comboMultiplier: number;
  onChallengeEvent?: (event: DailyChallengeEvent, amount?: number) => void;
}

function randomTreasure(type: TreasureType): Treasure {
  const x = WORLD_PADDING + 80 + Math.random() * (WORLD_WIDTH - (WORLD_PADDING + 80) * 2);
  const y = WORLD_PADDING + 80 + Math.random() * (WORLD_HEIGHT - (WORLD_PADDING + 80) * 2);

  if (type === 'coin') {
    return {
      id: uid('coin'),
      type: 'coin',
      x,
      y,
      radius: 11,
      value: 10,
      massGain: 10,
      phase: Math.random() * Math.PI * 2,
    };
  }
  if (type === 'gem') {
    const gemColors: GemColor[] = ['ruby', 'sapphire', 'emerald', 'amethyst'];
    return {
      id: uid('gem'),
      type: 'gem',
      gemColor: gemColors[Math.floor(Math.random() * gemColors.length)],
      x,
      y,
      radius: 15,
      value: 35,
      massGain: 30,
      phase: Math.random() * Math.PI * 2,
    };
  }
  return {
    id: uid('chest'),
    type: 'chest',
    x,
    y,
    radius: 20,
    value: 120,
    massGain: 90,
    phase: Math.random() * Math.PI * 2,
  };
}

function createAiDragon(
  avoidX: number,
  avoidY: number,
  tierPreset?: 'hatchling' | 'drake' | 'wyvern' | 'elder'
): Dragon {
  let x = WORLD_PADDING + 150 + Math.random() * (WORLD_WIDTH - (WORLD_PADDING + 150) * 2);
  let y = WORLD_PADDING + 150 + Math.random() * (WORLD_HEIGHT - (WORLD_PADDING + 150) * 2);
  for (let attempt = 0; attempt < 8; attempt++) {
    if (Math.hypot(x - avoidX, y - avoidY) > 560) break;
    x = WORLD_PADDING + 150 + Math.random() * (WORLD_WIDTH - (WORLD_PADDING + 150) * 2);
    y = WORLD_PADDING + 150 + Math.random() * (WORLD_HEIGHT - (WORLD_PADDING + 150) * 2);
  }

  let mass = 0;
  let score = 0;
  if (tierPreset === 'elder') {
    mass = 1650 + Math.random() * 1900;
    score = Math.round(mass * 1.15);
  } else if (tierPreset === 'wyvern') {
    mass = 450 + Math.random() * 650;
    score = Math.round(mass * 1.05);
  } else if (tierPreset === 'drake') {
    mass = 110 + Math.random() * 240;
    score = Math.round(mass * 1.05);
  } else {
    mass = Math.random() * 75;
    score = Math.round(mass);
  }

  const palette = DRAGON_PALETTES[Math.floor(Math.random() * DRAGON_PALETTES.length)];
  const pattern = DRAGON_PATTERNS[Math.floor(Math.random() * DRAGON_PATTERNS.length)].id;
  const name = AI_DRAGON_NAMES[Math.floor(Math.random() * AI_DRAGON_NAMES.length)];
  const angle = Math.random() * Math.PI * 2;

  const aiLevel =
    tierPreset === 'elder'
      ? 42 + Math.floor(Math.random() * 48)
      : tierPreset === 'wyvern'
        ? 18 + Math.floor(Math.random() * 15)
        : tierPreset === 'drake'
          ? 7 + Math.floor(Math.random() * 10)
          : 1 + Math.floor(Math.random() * 5);

  return {
    id: uid('ai'),
    name,
    isPlayer: false,
    x,
    y,
    vx: Math.cos(angle) * 140,
    vy: Math.sin(angle) * 140,
    angle,
    targetAngle: angle,
    speed: 185,
    radius: massToRadius(mass),
    mass,
    score,
    palette,
    pattern,
    wingPhase: Math.random() * Math.PI * 2,
    tailPhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.5 + Math.random() * 3.5,
    isBlinking: false,
    stamina: 100,
    isBoosting: false,
    isHiddenInCloud: false,
    cloudId: null,
    aiState: 'forage',
    aiTargetId: null,
    aiWanderAngle: angle,
    aiDecisionTimer: Math.random() * 0.6,
    spawnProtection: 1.2,
    eatFlash: 0,
    level: aiLevel,
    hp: Math.round(90 + Math.sqrt(mass) * 2.2),
    maxHp: Math.round(90 + Math.sqrt(mass) * 2.2),
    roarCooldown: 2 + Math.random() * 5,
    evadeCooldown: 1 + Math.random() * 3,
    tailStabCooldown: 2 + Math.random() * 3.5,
    tailStabTimer: 0,
    flameTrailTimer: 0,
    isFlying: true,
    wingFold: 0,
    walkPhase: 0,
    activeEmote: null,
    activeEmoteTimer: 0,
  };
}

export interface BattleBoostConfig {
  turbo: boolean;
  magnet: boolean;
  shield: boolean;
  feast: boolean;
  crown: boolean;
  swiftWingLevel: number;
  staminaCoreLevel: number;
  levelBonusMass?: number;
  playerLevel?: number;
}

export function createInitialSimulation(
  playerName: string,
  playerPalette: DragonPalette,
  playerPattern: DragonPatternId,
  initialClouds: MountainCloud[],
  customSprite: HTMLCanvasElement | null = null,
  customEyesOverlay: boolean = true,
  customAccentColor?: string,
  featuredRival?: { name: string; palette: DragonPalette; pattern: DragonPatternId; radius: number } | null,
  playerCosmetics?: EquippedCosmetics,
  boosts?: BattleBoostConfig,
  onChallengeEvent?: (event: DailyChallengeEvent, amount?: number) => void
): SimulationState {
  const startX = WORLD_WIDTH * 0.5;
  const startY = WORLD_HEIGHT * 0.5;
  const cleanName = playerName.trim() || 'Pip';

  const effectivePalette =
    customSprite && customAccentColor
      ? { ...playerPalette, primary: customAccentColor }
      : playerPalette;

  const startingMass = (boosts?.feast ? 110 : 0) + Math.max(0, boosts?.levelBonusMass ?? 0);
  const startingScore = boosts?.feast ? 120 : 0;

  const player: Dragon = {
    id: 'player',
    name: cleanName,
    isPlayer: true,
    x: startX,
    y: startY,
    vx: 160,
    vy: 0,
    angle: 0,
    targetAngle: 0,
    speed: 225,
    radius: massToRadius(startingMass),
    mass: startingMass,
    score: startingScore,
    palette: effectivePalette,
    pattern: playerPattern,
    customSprite,
    customEyesOverlay,
    cosmetics: playerCosmetics,
    wingPhase: 0,
    tailPhase: 0,
    blinkTimer: 2.2,
    isBlinking: false,
    stamina: 100,
    isBoosting: false,
    isHiddenInCloud: false,
    cloudId: null,
    spawnProtection: 2.2,
    eatFlash: 0,
    level: boosts?.playerLevel ?? 1,
    titleTag: getDragonTier(massToRadius(startingMass)),
    hp: Math.round(100 + Math.sqrt(startingMass) * 2.2),
    maxHp: Math.round(100 + Math.sqrt(startingMass) * 2.2),
    roarCooldown: 0,
    evadeCooldown: 0,
    evadeTimer: 0,
    flameTrailTimer: 0,
    isFlying: false,
    wingFold: 1,
    walkPhase: 0,
  };

  const treasures: Treasure[] = [];
  for (let i = 0; i < TREASURE_TARGET_COUNTS.coin; i++) treasures.push(randomTreasure('coin'));
  for (let i = 0; i < TREASURE_TARGET_COUNTS.gem; i++) treasures.push(randomTreasure('gem'));
  for (let i = 0; i < TREASURE_TARGET_COUNTS.chest; i++) treasures.push(randomTreasure('chest'));

  const aiDragons: Dragon[] = [];
  for (let i = 0; i < AI_DRAGON_COUNT; i++) {
    let preset: 'hatchling' | 'drake' | 'wyvern' | 'elder' = 'hatchling';
    if (i < 4) preset = 'elder';
    else if (i < 9) preset = 'wyvern';
    else if (i < 15) preset = 'drake';
    const ai = createAiDragon(startX, startY, preset);
    if (i === 0 && featuredRival) {
      ai.id = 'featured-rival';
      ai.name = featuredRival.name;
      ai.palette = featuredRival.palette;
      ai.pattern = featuredRival.pattern;
      ai.mass = 260;
      ai.score = 280;
      ai.radius = massToRadius(ai.mass);
      ai.maxHp = Math.round(95 + Math.sqrt(ai.mass) * 2.2);
      ai.hp = ai.maxHp;
      ai.isChallengedRival = true;
    }
    aiDragons.push(ai);
  }

  return {
    player,
    aiDragons,
    treasures,
    clouds: initialClouds.map((c) => ({ ...c })),
    particles: [],
    floatingTexts: [],
    cameraX: startX,
    cameraY: startY,
    zoom: 1,
    time: 0,
    elapsedPlayTime: 0,
    coinsEaten: 0,
    gemsEaten: 0,
    chestsEaten: 0,
    rivalsEaten: 0,
    peakRadius: player.radius,
    peakTier: getDragonTier(player.radius),
    gameOver: false,
    defeatedBy: '',
    featuredRivalId: featuredRival ? 'featured-rival' : null,
    featuredRivalName: featuredRival ? featuredRival.name : null,
    featuredRivalColor: featuredRival ? featuredRival.palette.primary : null,
    featuredRivalRespawnCount: 0,
    turboActive: Boolean(boosts?.turbo),
    magnetActive: Boolean(boosts?.magnet),
    shieldActive: Boolean(boosts?.shield),
    crownActive: Boolean(boosts?.crown),
    swiftWingLevel: boosts?.swiftWingLevel ?? 0,
    staminaCoreLevel: boosts?.staminaCoreLevel ?? 0,
    arenaFeed: [
      {
        id: 'feed-start',
        text: `${cleanName} entered the Kingdom Arena (${AI_DRAGON_COUNT + 1} dragons)`,
        accentColor: '#FBBF24',
        createdAt: 0,
      },
    ],
    scorchMarks: [],
    energyBlasts: [],
    flameStampAccum: 0,
    comboCount: 0,
    comboTimer: 0,
    comboMultiplier: 1,
    onChallengeEvent,
  };
}

function bumpPlayerCombo(sim: SimulationState) {
  sim.comboCount = (sim.comboCount || 0) + 1;
  sim.comboTimer = 4.2;
  sim.comboMultiplier = Math.min(2.5, 1 + Math.floor(sim.comboCount / 2) * 0.15);
}

function creditPlayerAiKnockout(
  sim: SimulationState,
  ai: Dragon,
  reasonLabel: string,
  accentColor: string
) {
  if (ai.koClaimed) return;
  ai.koClaimed = true;
  sim.rivalsEaten++;
  bumpPlayerCombo(sim);

  const rewardScore = Math.max(55, Math.round((ai.score * 0.3 + 45) * sim.comboMultiplier));
  const rewardMass = Math.max(30, Math.round(ai.mass * 0.25 + 18));
  sim.player.score += rewardScore;
  sim.player.mass += rewardMass;
  sim.player.radius = massToRadius(sim.player.mass);
  sim.player.eatFlash = 0.42;

  spawnBurst(sim, ai.x, ai.y, ai.palette.primary, 14);
  spawnBurst(sim, ai.x, ai.y, accentColor, 10);
  soundFX.playChomp();

  for (let k = 0; k < 3; k++) {
    const drop = randomTreasure(k === 0 ? 'gem' : 'coin');
    drop.x = ai.x + (Math.random() - 0.5) * 65;
    drop.y = ai.y + (Math.random() - 0.5) * 65;
    sim.treasures.push(drop);
  }

  sim.floatingTexts.push({
    x: ai.x,
    y: ai.y - ai.radius - 16,
    text: `KO! +${rewardScore}`,
    color: '#FDE047',
    life: 1.25,
    maxLife: 1.25,
    scale: 1.22,
  });

  sim.arenaFeed = [
    ...sim.arenaFeed.slice(-2),
    {
      id: uid('feed'),
      text: `${sim.player.name} vanquished ${ai.name} (${reasonLabel}) +${rewardScore}!`,
      accentColor,
      createdAt: sim.time,
    },
  ];
}

export interface PlayerInput {
  keyDirX: number;
  keyDirY: number;
  boostPressed: boolean;
  flyPressed?: boolean;
  cursorWorldX?: number;
  cursorWorldY?: number;
}

export function triggerBattleEmote(
  sim: SimulationState,
  kind: 'wave' | 'heart' | 'flame' | 'dance' | 'gg' | 'roar',
  emoji: string,
  color: string
) {
  const p = sim.player;
  p.activeEmote = emoji;
  p.activeEmoteTimer = kind === 'flame' ? 4.0 : 2.8;
  p.eatFlash = 0.35;
  spawnBurst(sim, p.x, p.y, color, 12);

  if (kind === 'flame') {
    p.flameTrailTimer = 4.0;
    const origin = getFlameOrigin(p);
    const flameRange = getFlameRange(p.radius);

    sim.energyBlasts.push({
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

    for (let i = 0; i < 24; i++) {
      const startDist = (0.05 + Math.random() * 0.22) * flameRange;
      const maxTravel = Math.max(12, flameRange * 0.96 - startDist);
      const life = 0.34 + Math.random() * 0.22;
      const spd = (maxTravel * (0.48 + Math.random() * 0.52)) / life;
      const spread = p.angle + (Math.random() - 0.5) * (FLAME_CONE_HALF * 1.9);
      sim.particles.push({
        x: origin.x + Math.cos(spread) * startDist,
        y: origin.y + Math.sin(spread) * startDist,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        radius: 3.6 + Math.random() * 4.8,
        color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#F97316' : '#EF4444',
        alpha: 0.95,
        life,
        maxLife: life,
      });
    }

    sim.scorchMarks.push({
      x: origin.x + Math.cos(p.angle) * (flameRange * 0.45),
      y: origin.y + Math.sin(p.angle) * (flameRange * 0.45),
      radius: Math.max(14, p.radius * 0.62),
      angle: p.angle,
      life: 4.5,
      maxLife: 4.5,
      variant: 0,
    });

    // Disperse the mountain cloud only if the dragon is underneath it (not an Elder flying above clouds)
    if (p.radius < ELDER_RADIUS_THRESHOLD) {
      for (const c of sim.clouds) {
        if (c.fadeState === 'fading' || c.fadeState === 'gone') continue;
        if (Math.hypot(p.x - c.x, p.y - c.y) < c.radius * 0.92) {
          c.fadeState = 'fading';
          c.opacity = typeof c.opacity === 'number' ? c.opacity : 1;
          c.respawnTimer = 4.5;
          spawnBurst(sim, c.x, c.y, '#F8FAFC', 14);
          spawnBurst(sim, c.x, c.y, '#FB923C', 6);
          sim.floatingTexts.push({
            x: c.x,
            y: c.y - c.radius * 0.4,
            text: 'POOF!',
            color: '#FEF08A',
            life: 0.95,
            maxLife: 0.95,
            scale: 1.15,
          });
          for (const d of [sim.player, ...sim.aiDragons]) {
            if (d.cloudId === c.id) {
              d.isHiddenInCloud = false;
              d.cloudId = null;
            }
          }
        }
      }
    }

    // Scorch nearby AI dragons inside the Flame cone (+ Venom Ignite detonation bonus!)
    for (const ai of sim.aiDragons) {
      if (ai.spawnProtection > 0 || ai.isHiddenInCloud || (ai.hp ?? 1) <= 0) continue;
      if (
        !isTargetInCone(
          origin.x,
          origin.y,
          p.angle,
          FLAME_CONE_HALF,
          flameRange,
          24,
          ai.x,
          ai.y,
          ai.radius
        )
      ) {
        continue;
      }

      const hadVenom = (ai.venomTimer ?? 0) > 0;
      const dmg = hadVenom ? 60 : 38;
      ai.hp = Math.max(0, (ai.hp ?? 100) - dmg);
      ai.eatFlash = 0.35;
      ai.venomOwnerIsPlayer = true;
      if (hadVenom) {
        ai.venomTimer = 0;
        spawnBurst(sim, ai.x, ai.y, '#C084FC', 12);
        spawnBurst(sim, ai.x, ai.y, '#FB923C', 10);
        soundFX.playChest();
      } else {
        spawnBurst(sim, ai.x, ai.y, '#FB923C', 9);
      }

      sim.floatingTexts.push({
        x: ai.x,
        y: ai.y - ai.radius - 14,
        text: hadVenom ? `-${dmg} IGNITE!` : `-${dmg} FIRE`,
        color: hadVenom ? '#E879F9' : '#FB923C',
        life: 1.05,
        maxLife: 1.05,
        scale: hadVenom ? 1.2 : 1.02,
      });

      if ((ai.hp ?? 1) <= 0) {
        creditPlayerAiKnockout(sim, ai, hadVenom ? 'Flame Ignite' : 'Flame', '#FB923C');
      }
    }

    sim.onChallengeEvent?.('flame_cast', 1);
    soundFX.playFlame();
    return;
  }

  if (kind === 'roar') {
    const bx = p.x + Math.cos(p.angle) * (p.radius * 0.85);
    const by = p.y + Math.sin(p.angle) * (p.radius * 0.85);
    const blastRange = 340 + p.radius * 1.1;

    sim.energyBlasts.push({
      x: bx,
      y: by,
      angle: p.angle,
      radius: 26,
      maxRadius: blastRange,
      color: '#38BDF8',
      life: 0.65,
      maxLife: 0.65,
      kind: 'roar',
      coneHalf: ROAR_CONE_HALF,
    });

    for (let i = 0; i < 16; i++) {
      const spread = p.angle + (Math.random() - 0.5) * 1.1;
      const spd = 210 + Math.random() * 190;
      sim.particles.push({
        x: bx,
        y: by,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        radius: 3 + Math.random() * 3,
        color: i % 2 === 0 ? '#FEF08A' : '#38BDF8',
        alpha: 0.95,
        life: 0.55,
        maxLife: 0.55,
      });
    }

    if ((p.roarCooldown ?? 0) > 0) {
      soundFX.playRoar();
      sim.floatingTexts.push({
        x: p.x,
        y: p.y - p.radius - 16,
        text: `Roar Charging (${Math.ceil(p.roarCooldown ?? 0)}s)`,
        color: '#BAE6FD',
        life: 0.9,
        maxLife: 0.9,
        scale: 0.95,
      });
      return;
    }

    p.roarCooldown = 4.0;
    soundFX.playRoar();

    let totalStolen = 0;
    let hitsCount = 0;
    let firstVictimName = '';

    for (const ai of sim.aiDragons) {
      const dx = ai.x - p.x;
      const dy = ai.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > blastRange + ai.radius * 0.5) continue;
      const angDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - p.angle));
      if (angDiff > 0.82 && dist > 86) continue;

      hitsCount++;
      if (!firstVictimName) firstVictimName = ai.name;

      // Energy blast damage & knockback
      const dmg = 34;
      ai.hp = Math.max(0, (ai.hp ?? 100) - dmg);
      ai.eatFlash = 0.4;
      ai.x += Math.cos(p.angle) * 70;
      ai.y += Math.sin(p.angle) * 70;
      clampToKingdom(ai);

      // Steal treasure from the hit rival!
      const stealScore = Math.max(
        18,
        Math.min(Math.max(18, ai.score), Math.round(ai.score * 0.24 + 16))
      );
      ai.score = Math.max(0, ai.score - stealScore);
      const stealMass = Math.min(ai.mass, Math.round(stealScore * 0.24));
      ai.mass = Math.max(0, ai.mass - stealMass);
      ai.radius = massToRadius(ai.mass);

      p.score += stealScore;
      p.mass += stealMass;
      p.radius = massToRadius(p.mass);
      totalStolen += stealScore;

      spawnBurst(sim, ai.x, ai.y, '#FDE047', 12);
      sim.floatingTexts.push({
        x: ai.x,
        y: ai.y - ai.radius - 10,
        text: `-${dmg} HP · +${stealScore} STOLEN!`,
        color: '#FDE047',
        life: 1.25,
        maxLife: 1.25,
        scale: 1.12,
      });

      // If AI reaches 0 HP from the energy roar, credit knockout and scatter bonus loot
      if ((ai.hp ?? 1) <= 0) {
        creditPlayerAiKnockout(sim, ai, 'Roar', '#38BDF8');
      }
    }

    if (hitsCount > 0) {
      soundFX.playSteal();
      sim.onChallengeEvent?.('roar_steal', hitsCount);
      sim.arenaFeed = [
        ...sim.arenaFeed.slice(-2),
        {
          id: uid('feed'),
          text:
            hitsCount === 1
              ? `${p.name} blasted ${firstVictimName} & stole +${totalStolen} treasure!`
              : `${p.name} roared through ${hitsCount} rivals & stole +${totalStolen}!`,
          accentColor: '#38BDF8',
          createdAt: sim.time,
        },
      ];
    }
    return;
  }

  soundFX.playEmote();
}

export function triggerBattleEvade(sim: SimulationState) {
  if (sim.gameOver) return;
  const p = sim.player;
  if ((p.evadeCooldown ?? 0) > 0) return;

  const evadeAngle = computeRandomOppositeEvadeAngle(p.x, p.y, p.angle, sim.aiDragons);
  p.evadeCooldown = 2.6;
  p.evadeTimer = 0.24;
  p.evadeAngle = evadeAngle;
  p.angle = evadeAngle;
  p.targetAngle = evadeAngle;
  p.eatFlash = 0.25;

  soundFX.playEvade();
  sim.onChallengeEvent?.('use_evade', 1);
  spawnBurst(sim, p.x, p.y, '#A5F3FC', 12);
  sim.floatingTexts.push({
    x: p.x,
    y: p.y - p.radius - 14,
    text: 'EVADE!',
    color: '#A5F3FC',
    life: 0.75,
    maxLife: 0.75,
    scale: 1.0,
  });
}

export function triggerBattleTailStab(sim: SimulationState) {
  if (sim.gameOver) return;
  const p = sim.player;
  if ((p.tailStabCooldown ?? 0) > 0) return;

  p.tailStabCooldown = TAIL_STAB_COOLDOWN;
  p.tailStabTimer = TAIL_STAB_DURATION;
  p.activeEmote = '🧪';
  p.activeEmoteTimer = 0.65;

  let aimTargetAngle = p.angle;
  let closestDist = Infinity;
  let closestZone: 'FRONT' | 'LEFT' | 'RIGHT' | 'BELOW' = 'FRONT';
  let hitCount = 0;

  for (const ai of sim.aiDragons) {
    const check = checkTailVenomStabTarget(p, ai);
    if (!check.hit) continue;
    if (check.dist < closestDist) {
      closestDist = check.dist;
      aimTargetAngle = check.angleToTarget;
      closestZone = check.zone;
    }
    hitCount++;
    const dmg = 28;
    const maxHp = ai.maxHp ?? Math.round(100 + Math.sqrt(ai.mass) * 2.2);
    ai.maxHp = maxHp;
    ai.hp = Math.max(0, (ai.hp ?? maxHp) - dmg);
    ai.eatFlash = 0.25;
    ai.venomTimer = VENOM_DURATION;
    ai.venomTickAccum = 0;
    ai.venomOwnerIsPlayer = true;
    ai.x += Math.cos(check.angleToTarget) * 26;
    ai.y += Math.sin(check.angleToTarget) * 26;
    clampToKingdom(ai);
    spawnBurst(sim, ai.x, ai.y, '#4ADE80', 10);
    spawnBurst(sim, ai.x, ai.y, '#C084FC', 6);
    sim.floatingTexts.push({
      x: ai.x,
      y: ai.y - ai.radius - 16,
      text: `-${dmg} VENOM (${check.zone})!`,
      color: '#4ADE80',
      life: 0.95,
      maxLife: 0.95,
      scale: 1.05,
    });
    if ((ai.hp ?? 1) <= 0) {
      creditPlayerAiKnockout(sim, ai, 'Venom Stab', '#4ADE80');
    }
  }

  p.tailStabAngle = aimTargetAngle;
  p.tailStabZone = closestZone;
  const reach = getTailStabReach(p.radius);
  for (let k = 0; k < 8; k++) {
    const spread = aimTargetAngle + (Math.random() - 0.5) * 0.5;
    const d = p.radius * 0.8 + Math.random() * reach * 0.8;
    sim.particles.push({
      x: p.x + Math.cos(spread) * d,
      y: p.y + Math.sin(spread) * d,
      vx: Math.cos(spread) * 85,
      vy: Math.sin(spread) * 85,
      radius: 3 + Math.random() * 2.5,
      color: k % 2 === 0 ? '#4ADE80' : '#C084FC',
      alpha: 0.9,
      life: 0.35,
      maxLife: 0.35,
    });
  }

  soundFX.playEvade();
  if (hitCount === 0) {
    sim.floatingTexts.push({
      x: p.x,
      y: p.y - p.radius - 14,
      text: 'TAIL STAB!',
      color: '#86EFAC',
      life: 0.65,
      maxLife: 0.65,
      scale: 0.95,
    });
  }
}

export function stepSimulation(
  sim: SimulationState,
  dt: number,
  input: PlayerInput
) {
  if (sim.gameOver) return;

  const clampedDt = Math.min(dt, 0.05);
  sim.time += clampedDt;
  sim.elapsedPlayTime += clampedDt;

  if ((sim.player.activeEmoteTimer ?? 0) > 0) {
    sim.player.activeEmoteTimer = Math.max(0, (sim.player.activeEmoteTimer ?? 0) - clampedDt);
    if (sim.player.activeEmoteTimer === 0) sim.player.activeEmote = null;
  }

  if ((sim.player.roarCooldown ?? 0) > 0) {
    sim.player.roarCooldown = Math.max(0, (sim.player.roarCooldown ?? 0) - clampedDt);
  }
  if ((sim.player.evadeCooldown ?? 0) > 0) {
    sim.player.evadeCooldown = Math.max(0, (sim.player.evadeCooldown ?? 0) - clampedDt);
  }
  if (sim.comboTimer > 0) {
    sim.comboTimer = Math.max(0, sim.comboTimer - clampedDt);
    if (sim.comboTimer === 0) {
      sim.comboCount = 0;
      sim.comboMultiplier = 1;
    }
  }

  if ((sim.player.tailStabTimer ?? 0) > 0) {
    sim.player.tailStabTimer = Math.max(0, (sim.player.tailStabTimer ?? 0) - clampedDt);
  }
  if ((sim.player.tailStabCooldown ?? 0) > 0) {
    sim.player.tailStabCooldown = Math.max(0, (sim.player.tailStabCooldown ?? 0) - clampedDt);
  }

  // Gentle HP scaling & passive recovery
  const targetPlayerMaxHp = Math.round(100 + Math.sqrt(sim.player.mass) * 2.2);
  if ((sim.player.maxHp ?? 100) < targetPlayerMaxHp) {
    const bonus = targetPlayerMaxHp - (sim.player.maxHp ?? 100);
    sim.player.maxHp = targetPlayerMaxHp;
    sim.player.hp = Math.min(targetPlayerMaxHp, (sim.player.hp ?? 100) + bonus);
  } else if (typeof sim.player.hp === 'number' && typeof sim.player.maxHp === 'number') {
    sim.player.hp = Math.min(sim.player.maxHp, sim.player.hp + 1.5 * clampedDt);
  }

  // Flame effect blackmarks trail (fades smoothly over 4.5s)
  if ((sim.player.flameTrailTimer ?? 0) > 0) {
    sim.player.flameTrailTimer = Math.max(0, (sim.player.flameTrailTimer ?? 0) - clampedDt);
    sim.flameStampAccum += clampedDt;
    const interval = sim.player.speed > 30 ? 0.065 : 0.18;
    if (sim.flameStampAccum >= interval) {
      sim.flameStampAccum = 0;
      const tailDist = sim.player.radius * 0.72;
      sim.scorchMarks.push({
        x: sim.player.x - Math.cos(sim.player.angle) * tailDist + (Math.random() - 0.5) * 9,
        y: sim.player.y - Math.sin(sim.player.angle) * tailDist + (Math.random() - 0.5) * 9,
        radius: Math.max(10, sim.player.radius * 0.45) + Math.random() * 5,
        angle: sim.player.angle + (Math.random() - 0.5) * 0.5,
        life: 4.5,
        maxLife: 4.5,
        variant: Math.floor(Math.random() * 4),
      });
      if (sim.scorchMarks.length > 140) sim.scorchMarks.shift();
    }
    if (Math.random() < 0.45) {
      sim.particles.push({
        x: sim.player.x - Math.cos(sim.player.angle) * sim.player.radius * 0.6,
        y: sim.player.y - Math.sin(sim.player.angle) * sim.player.radius * 0.6,
        vx: -Math.cos(sim.player.angle) * 45 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(sim.player.angle) * 45 + (Math.random() - 0.5) * 40,
        radius: 3 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? '#F97316' : '#FDE047',
        alpha: 0.9,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  for (let i = sim.scorchMarks.length - 1; i >= 0; i--) {
    sim.scorchMarks[i].life -= clampedDt;
    if (sim.scorchMarks[i].life <= 0) sim.scorchMarks.splice(i, 1);
  }
  for (let i = sim.energyBlasts.length - 1; i >= 0; i--) {
    sim.energyBlasts[i].life -= clampedDt;
    if (sim.energyBlasts[i].life <= 0) sim.energyBlasts.splice(i, 1);
  }

  // 1. Gently drift fluffy mountain clouds & update fire-fade / respawn timers
  for (const c of sim.clouds) {
    c.driftPhase += clampedDt * c.driftSpeed;
    c.x = c.baseX + Math.sin(c.driftPhase) * 24;
    c.y = c.baseY + Math.cos(c.driftPhase * 0.8) * 16;

    if (c.fadeState === 'fading') {
      c.opacity = Math.max(0, (c.opacity ?? 1) - clampedDt * 2.8);
      if (c.opacity <= 0) {
        c.fadeState = 'gone';
      }
    } else if (c.fadeState === 'gone') {
      c.respawnTimer = Math.max(0, (c.respawnTimer ?? 0) - clampedDt);
      if (c.respawnTimer <= 0) {
        c.fadeState = 'respawning';
      }
    } else if (c.fadeState === 'respawning') {
      c.opacity = Math.min(1, (c.opacity ?? 0) + clampedDt * 1.4);
      if (c.opacity >= 1) {
        c.fadeState = 'visible';
      }
    }
  }

  // 2. Update Player Dragon (Smooth WASD / Arrow Steering + Boosts/Upgrades)
  updatePlayerDragon(
    sim.player,
    clampedDt,
    input,
    sim.turboActive,
    sim.swiftWingLevel,
    sim.staminaCoreLevel
  );

  // 3. Update AI Rival Dragons (Full player parity: Boost, Evade, Roar, Fire, Emotes)
  const allDragons = [sim.player, ...sim.aiDragons];
  for (const ai of sim.aiDragons) {
    updateAiDragon(sim, ai, clampedDt, allDragons, sim.treasures, sim.clouds);
  }

  // 4. Update Cloud Hiding Status for all dragons
  for (const d of allDragons) {
    const wasHidden = d.isHiddenInCloud;
    if (d.radius >= ELDER_RADIUS_THRESHOLD) {
      d.isHiddenInCloud = false;
      d.cloudId = null;
    } else {
      let matchedCloud: MountainCloud | null = null;
      for (const c of sim.clouds) {
        if (c.fadeState === 'gone' || (c.opacity ?? 1) < 0.25) continue;
        if (Math.hypot(d.x - c.x, d.y - c.y) < c.radius * 0.86) {
          matchedCloud = c;
          break;
        }
      }
      d.isHiddenInCloud = matchedCloud !== null;
      d.cloudId = matchedCloud ? matchedCloud.id : null;
      if (d.isPlayer && !wasHidden && d.isHiddenInCloud) {
        soundFX.playCloudEnter();
      }
    }
  }

  // 5. Treasure Collection (+ optional Treasure Magnet pull for player)
  let coinCount = 0;
  let gemCount = 0;
  let chestCount = 0;

  if (sim.magnetActive) {
    const magnetRange = sim.player.radius + 170;
    for (const t of sim.treasures) {
      const dx = sim.player.x - t.x;
      const dy = sim.player.y - t.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < magnetRange) {
        const pull = 290 * clampedDt;
        t.x += (dx / dist) * pull;
        t.y += (dy / dist) * pull;
      }
    }
  }

  for (let ti = sim.treasures.length - 1; ti >= 0; ti--) {
    const t = sim.treasures[ti];
    let eatenBy: Dragon | null = null;

    for (const d of allDragons) {
      const eatDist = d.radius * 0.92 + t.radius;
      const dx = d.x - t.x;
      const dy = d.y - t.y;
      if (dx * dx + dy * dy <= eatDist * eatDist) {
        eatenBy = d;
        break;
      }
    }

    if (eatenBy) {
      applyTreasureGain(sim, eatenBy, t);
      sim.treasures.splice(ti, 1);
    } else {
      if (t.type === 'coin') coinCount++;
      else if (t.type === 'gem') gemCount++;
      else chestCount++;
    }
  }

  // Replenish treasures smoothly
  while (coinCount < TREASURE_TARGET_COUNTS.coin) {
    sim.treasures.push(randomTreasure('coin'));
    coinCount++;
  }
  while (gemCount < TREASURE_TARGET_COUNTS.gem) {
    sim.treasures.push(randomTreasure('gem'));
    gemCount++;
  }
  while (chestCount < TREASURE_TARGET_COUNTS.chest) {
    sim.treasures.push(randomTreasure('chest'));
    chestCount++;
  }

  // 6. Dragon vs Dragon Hunting & Predation
  const eatenAiIds = new Set<string>();
  for (let i = 0; i < allDragons.length; i++) {
    const hunter = allDragons[i];
    if (eatenAiIds.has(hunter.id)) continue;

    for (let j = 0; j < allDragons.length; j++) {
      if (i === j) continue;
      const prey = allDragons[j];
      if (eatenAiIds.has(prey.id)) continue;
      if (prey.spawnProtection > 0) continue;
      // Fluffy mountain clouds protect smaller dragons from larger hunters & Giant Elders!
      if (prey.isHiddenInCloud) continue;

      if (hunter.score <= prey.score) continue;

      const chompDist = hunter.radius * 0.78 + prey.radius * 0.45;
      const dx = hunter.x - prey.x;
      const dy = hunter.y - prey.y;
      if (dx * dx + dy * dy <= chompDist * chompDist) {
        // Walking dragons cannot eat smaller dragons — must fly (hold Space)!
        if (hunter.isFlying === false) {
          if (
            hunter.isPlayer &&
            !sim.floatingTexts.some((ft) => ft.text === 'Hold SPACE to fly & eat!')
          ) {
            sim.floatingTexts.push({
              x: prey.x,
              y: prey.y - prey.radius - 14,
              text: 'Hold SPACE to fly & eat!',
              color: '#BAE6FD',
              life: 0.9,
              maxLife: 0.9,
              scale: 0.92,
            });
          }
          continue;
        }
        const rewardScore = Math.max(60, Math.round(prey.score * 0.35 + 45));
        const rewardMass = Math.max(35, prey.mass * 0.28 + 20);
        hunter.score += rewardScore;
        hunter.mass += rewardMass;
        hunter.radius = massToRadius(hunter.mass);
        hunter.eatFlash = 0.45;

        spawnBurst(sim, prey.x, prey.y, prey.palette.primary, 16);
        spawnBurst(sim, prey.x, prey.y, '#FDE047', 8);

        if (hunter.isPlayer) {
          sim.rivalsEaten++;
          soundFX.playChomp();
          sim.floatingTexts.push({
            x: prey.x,
            y: prey.y - prey.radius,
            text: `CHOMP! +${rewardScore}`,
            color: '#FDE047',
            life: 1.1,
            maxLife: 1.1,
            scale: 1.25,
          });
        }

        sim.arenaFeed = [
          ...sim.arenaFeed.slice(-2),
          {
            id: uid('feed'),
            text: `${hunter.name} devoured ${prey.name} (+${rewardScore})`,
            accentColor: hunter.isPlayer ? '#34D399' : '#FBBF24',
            createdAt: sim.time,
          },
        ];

        if (prey.isPlayer) {
          if (sim.shieldActive) {
            sim.shieldActive = false;
            prey.spawnProtection = 2.6;
            const escapeAngle = Math.atan2(prey.y - hunter.y, prey.x - hunter.x);
            prey.x += Math.cos(escapeAngle) * 110;
            prey.y += Math.sin(escapeAngle) * 110;
            clampToKingdom(prey);
            soundFX.playCloudEnter();
            spawnBurst(sim, prey.x, prey.y, '#38BDF8', 18);
            sim.floatingTexts.push({
              x: prey.x,
              y: prey.y - prey.radius - 10,
              text: 'ELDER GUARD SHIELD!',
              color: '#38BDF8',
              life: 1.4,
              maxLife: 1.4,
              scale: 1.25,
            });
          } else {
            soundFX.playGameOver();
            sim.gameOver = true;
            sim.defeatedBy = hunter.name;
            break;
          }
        } else {
          eatenAiIds.add(prey.id);
        }
      }
    }
    if (sim.gameOver) break;
  }

  // Grounded dragons collide solidly (must go around them); flying (SPACE) glides cleanly above!
  for (let i = 0; i < allDragons.length; i++) {
    for (let j = i + 1; j < allDragons.length; j++) {
      const a = allDragons[i];
      const b = allDragons[j];
      if (eatenAiIds.has(a.id) || eatenAiIds.has(b.id)) continue;
      if (resolveGroundedSeparation(a, b, 0.5, 2)) {
        clampToKingdom(a);
        clampToKingdom(b);
      }
    }
  }

  // Tick venom poison DoT & clear any AI dragons knocked down to 0 HP
  for (const ai of sim.aiDragons) {
    if ((ai.tailStabTimer ?? 0) > 0) {
      ai.tailStabTimer = Math.max(0, (ai.tailStabTimer ?? 0) - clampedDt);
    }
    if ((ai.venomTimer ?? 0) > 0 && (ai.hp ?? 1) > 0) {
      ai.venomTimer = Math.max(0, (ai.venomTimer ?? 0) - clampedDt);
      ai.venomTickAccum = (ai.venomTickAccum ?? 0) + clampedDt;
      if (ai.venomTickAccum >= VENOM_TICK_INTERVAL) {
        ai.venomTickAccum = 0;
        const vDmg = 9;
        ai.hp = Math.max(0, (ai.hp ?? 100) - vDmg);
        sim.floatingTexts.push({
          x: ai.x,
          y: ai.y - ai.radius - 12,
          text: `-${vDmg} POISON`,
          color: '#86EFAC',
          life: 0.85,
          maxLife: 0.85,
          scale: 0.9,
        });
      }
    }
    if ((ai.hp ?? 1) <= 0) {
      if (!ai.koClaimed && ai.venomOwnerIsPlayer) {
        creditPlayerAiKnockout(sim, ai, 'Venom', '#4ADE80');
      }
      eatenAiIds.add(ai.id);
    }
  }

  if ((sim.player.hp ?? 100) <= 0 && !sim.gameOver) {
    if (sim.shieldActive) {
      sim.shieldActive = false;
      sim.player.hp = Math.round((sim.player.maxHp ?? 100) * 0.6);
      sim.player.spawnProtection = 2.4;
      soundFX.playCloudEnter();
      spawnBurst(sim, sim.player.x, sim.player.y, '#38BDF8', 16);
      sim.floatingTexts.push({
        x: sim.player.x,
        y: sim.player.y - sim.player.radius - 14,
        text: 'ELDER GUARD SHIELD!',
        color: '#38BDF8',
        life: 1.3,
        maxLife: 1.3,
        scale: 1.2,
      });
    } else {
      soundFX.playGameOver();
      sim.gameOver = true;
      sim.defeatedBy = 'Rival Dragon Combat';
    }
  }

  // Respawn eaten AI dragons (preserving challenged rival identity!)
  if (eatenAiIds.size > 0) {
    const rivalWasEaten = sim.featuredRivalId !== null && eatenAiIds.has(sim.featuredRivalId);
    const prevRival = rivalWasEaten
      ? sim.aiDragons.find((d) => d.id === sim.featuredRivalId) || null
      : null;

    sim.aiDragons = sim.aiDragons.filter((d) => !eatenAiIds.has(d.id));
    for (let k = 0; k < eatenAiIds.size; k++) {
      const roll = Math.random();
      const preset = roll > 0.88 ? 'wyvern' : roll > 0.55 ? 'drake' : 'hatchling';
      const spawned = createAiDragon(sim.player.x, sim.player.y, preset);
      if (rivalWasEaten && k === 0 && prevRival) {
        spawned.id = 'featured-rival';
        spawned.name = prevRival.name;
        spawned.palette = prevRival.palette;
        spawned.pattern = prevRival.pattern;
        spawned.isChallengedRival = true;
        spawned.score = Math.round(prevRival.score * 0.6);
        sim.featuredRivalRespawnCount += 1;
      }
      sim.aiDragons.push(spawned);
    }
  }

  // Keep player peak stats and tier title up to date
  const curTier = getDragonTier(sim.player.radius);
  sim.player.titleTag = curTier;
  if (sim.player.radius > sim.peakRadius) {
    sim.peakRadius = sim.player.radius;
    if (curTier !== sim.peakTier) {
      sim.arenaFeed = [
        ...sim.arenaFeed.slice(-2),
        {
          id: uid('feed'),
          text: `${sim.player.name} evolved to ${curTier}!`,
          accentColor: '#38BDF8',
          createdAt: sim.time,
        },
      ];
    }
    sim.peakTier = curTier;
  }
  sim.arenaFeed = sim.arenaFeed.filter((item) => sim.time - item.createdAt < 6.5);

  // 7. Update Particles & Floating Texts
  for (let i = sim.particles.length - 1; i >= 0; i--) {
    const p = sim.particles[i];
    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= clampedDt;
    if (p.life <= 0) sim.particles.splice(i, 1);
  }

  for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
    const ft = sim.floatingTexts[i];
    ft.y -= 38 * clampedDt;
    ft.life -= clampedDt;
    if (ft.life <= 0) sim.floatingTexts.splice(i, 1);
  }

  // 8. Smooth Camera Follow + Dynamic Zoom
  const camLerp = 1 - Math.exp(-8 * clampedDt);
  sim.cameraX += (sim.player.x - sim.cameraX) * camLerp;
  sim.cameraY += (sim.player.y - sim.cameraY) * camLerp;

  const targetZoom = Math.max(0.56, Math.min(1.04, 1.14 - (sim.player.radius - 20) * 0.0062));
  sim.zoom += (targetZoom - sim.zoom) * (1 - Math.exp(-3.5 * clampedDt));
}

function updatePlayerDragon(
  p: Dragon,
  dt: number,
  input: PlayerInput,
  turboActive = false,
  swiftWingLevel = 0,
  staminaCoreLevel = 0
) {
  if (p.spawnProtection > 0) p.spawnProtection = Math.max(0, p.spawnProtection - dt);
  if (p.eatFlash > 0) p.eatFlash = Math.max(0, p.eatFlash - dt);

  if ((p.evadeTimer ?? 0) > 0) {
    p.evadeTimer = Math.max(0, (p.evadeTimer ?? 0) - dt);
    const eAng = p.evadeAngle ?? p.angle;
    p.angle = eAng;
    p.targetAngle = eAng;
    p.speed = 660;
    p.isFlying = true;
    p.isBoosting = true;
    p.x += Math.cos(eAng) * p.speed * dt;
    p.y += Math.sin(eAng) * p.speed * dt;
    clampToKingdom(p);
    animateDragonParts(p, dt);
    return;
  }

  const isMoving = input.keyDirX !== 0 || input.keyDirY !== 0;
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

  // Cursor-relative WASD: W moves toward cursor, S away, A left, D right
  const moveAngle = isMoving
    ? computeCursorRelativeMoveAngle(cursorAimAngle, input.keyDirX, input.keyDirY)
    : p.angle;
  if (!hasCursor && isMoving) {
    p.targetAngle = moveAngle;
  }

  // Silky smooth angular turn rate
  const diff = normalizeAngle(p.targetAngle - p.angle);
  const turnSpeed = hasCursor ? 24.0 : Math.max(4.4, 8.2 - (p.radius - 20) * 0.032);
  const maxStep = turnSpeed * dt;
  if (Math.abs(diff) <= maxStep) {
    p.angle = p.targetAngle;
  } else {
    p.angle += Math.sign(diff) * maxStep;
  }
  p.angle = normalizeAngle(p.angle);

  // Boost & Stamina (Shift boost only available while flying!)
  p.isFlying = Boolean(input.flyPressed);
  const drainMult = Math.max(0.42, 1 - 0.18 * staminaCoreLevel);
  const regenMult = 1 + 0.18 * staminaCoreLevel;
  if (p.isFlying && input.boostPressed && isMoving && p.stamina > 6) {
    p.isBoosting = true;
    p.stamina = Math.max(0, p.stamina - (turboActive ? 24 : 36) * drainMult * dt);
  } else {
    p.isBoosting = false;
    p.stamina = Math.min(100, p.stamina + (turboActive ? 34 : 20) * regenMult * dt);
  }

  // Responsive speed based on size + Shop upgrades
  const wingBonus = 1 + swiftWingLevel * 0.08;
  const baseSpeed = Math.max(170, 265 - (p.radius - 20) * 0.85) * wingBonus;
  const boostMult = p.isBoosting ? (turboActive ? 1.72 : 1.48) : 1.0;
  const desiredSpeed = isMoving ? baseSpeed * boostMult : 0;

  p.speed += (desiredSpeed - p.speed) * (1 - Math.exp(-10 * dt));
  p.vx = Math.cos(moveAngle) * p.speed;
  p.vy = Math.sin(moveAngle) * p.speed;

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  clampToKingdom(p);
  animateDragonParts(p, dt);
}

function updateAiDragon(
  sim: SimulationState,
  ai: Dragon,
  dt: number,
  allDragons: Dragon[],
  treasures: Treasure[],
  clouds: MountainCloud[]
) {
  if (ai.spawnProtection > 0) ai.spawnProtection = Math.max(0, ai.spawnProtection - dt);
  if (ai.eatFlash > 0) ai.eatFlash = Math.max(0, ai.eatFlash - dt);
  if ((ai.activeEmoteTimer ?? 0) > 0) {
    ai.activeEmoteTimer = Math.max(0, (ai.activeEmoteTimer ?? 0) - dt);
    if (ai.activeEmoteTimer === 0) ai.activeEmote = null;
  }
  if ((ai.roarCooldown ?? 0) > 0) {
    ai.roarCooldown = Math.max(0, (ai.roarCooldown ?? 0) - dt);
  }
  if ((ai.evadeCooldown ?? 0) > 0) {
    ai.evadeCooldown = Math.max(0, (ai.evadeCooldown ?? 0) - dt);
  }
  if ((ai.tailStabCooldown ?? 0) > 0) {
    ai.tailStabCooldown = Math.max(0, (ai.tailStabCooldown ?? 0) - dt);
  }
  if (typeof ai.hp === 'number' && typeof ai.maxHp === 'number') {
    ai.hp = Math.min(ai.maxHp, ai.hp + 1.2 * dt);
  }

  // Bot active Fire trail scorch marks
  if ((ai.flameTrailTimer ?? 0) > 0) {
    ai.flameTrailTimer = Math.max(0, (ai.flameTrailTimer ?? 0) - dt);
    if (Math.random() < dt * 8.5) {
      const tailDist = ai.radius * 0.7;
      sim.scorchMarks.push({
        x: ai.x - Math.cos(ai.angle) * tailDist + (Math.random() - 0.5) * 9,
        y: ai.y - Math.sin(ai.angle) * tailDist + (Math.random() - 0.5) * 9,
        radius: Math.max(10, ai.radius * 0.42) + Math.random() * 4,
        angle: ai.angle + (Math.random() - 0.5) * 0.5,
        life: 4.5,
        maxLife: 4.5,
        variant: Math.floor(Math.random() * 4),
      });
      if (sim.scorchMarks.length > 180) sim.scorchMarks.shift();
    }
  }

  // Bot active Q Evade dash movement
  if ((ai.evadeTimer ?? 0) > 0) {
    ai.evadeTimer = Math.max(0, (ai.evadeTimer ?? 0) - dt);
    const eAng = ai.evadeAngle ?? ai.angle;
    ai.angle = eAng;
    ai.targetAngle = eAng;
    ai.isBoosting = true;
    ai.speed = 620;
    ai.x += Math.cos(eAng) * ai.speed * dt;
    ai.y += Math.sin(eAng) * ai.speed * dt;
    clampToKingdom(ai);
    animateDragonParts(ai, dt);
    return;
  }

  ai.aiDecisionTimer = (ai.aiDecisionTimer ?? 0) - dt;

  if ((ai.aiDecisionTimer ?? 0) <= 0) {
    ai.aiDecisionTimer = 0.22 + Math.random() * 0.2;

    // 1. Check nearby predators, prey & roar targets
    let nearestThreat: Dragon | null = null;
    let nearestThreatDist = 410;
    let nearestPrey: Dragon | null = null;
    let nearestPreyDist = 360;
    let nearestRoarTarget: Dragon | null = null;
    let nearestRoarDist = 290;

    for (const other of allDragons) {
      if (other.id === ai.id) continue;
      const dist = Math.hypot(other.x - ai.x, other.y - ai.y);

      if (!other.isHiddenInCloud && other.spawnProtection <= 0 && dist < nearestRoarDist) {
        nearestRoarTarget = other;
        nearestRoarDist = dist;
      }

      if (other.score > ai.score && dist < nearestThreatDist) {
        nearestThreat = other;
        nearestThreatDist = dist;
      } else if (
        ai.score > other.score &&
        !other.isHiddenInCloud &&
        other.spawnProtection <= 0 &&
        dist < nearestPreyDist
      ) {
        nearestPrey = other;
        nearestPreyDist = dist;
      }
    }

    // Bot Q Evade against danger
    if (nearestThreat && nearestThreatDist < 225 && (ai.evadeCooldown ?? 0) <= 0 && Math.random() < 0.6) {
      const eAng = computeRandomOppositeEvadeAngle(ai.x, ai.y, ai.angle, [nearestThreat]);
      ai.evadeCooldown = 4.2 + Math.random() * 2.5;
      ai.evadeTimer = 0.24;
      ai.evadeAngle = eAng;
      ai.angle = eAng;
      ai.targetAngle = eAng;
      ai.eatFlash = 0.25;
      spawnBurst(sim, ai.x, ai.y, '#A5F3FC', 8);
      if (Math.hypot(ai.x - sim.player.x, ai.y - sim.player.y) < 750) {
        soundFX.playEvade();
      }
    }

    // Bot R Roar steal blast
    if (
      nearestRoarTarget &&
      !ai.isHiddenInCloud &&
      (ai.roarCooldown ?? 0) <= 0 &&
      Math.random() < 0.36
    ) {
      const roarAng = Math.atan2(nearestRoarTarget.y - ai.y, nearestRoarTarget.x - ai.x);
      ai.angle = roarAng;
      ai.targetAngle = roarAng;
      ai.roarCooldown = 7.5 + Math.random() * 4.5;
      ai.activeEmote = '⚡';
      ai.activeEmoteTimer = 2.0;

      const blastRange = 290 + ai.radius * 0.9;
      const bx = ai.x + Math.cos(roarAng) * (ai.radius * 0.8);
      const by = ai.y + Math.sin(roarAng) * (ai.radius * 0.8);
      sim.energyBlasts.push({
        x: bx,
        y: by,
        angle: roarAng,
        radius: 22,
        maxRadius: blastRange,
        color: '#38BDF8',
        life: 0.6,
        maxLife: 0.6,
      });

      if (Math.hypot(ai.x - sim.player.x, ai.y - sim.player.y) < 820) {
        soundFX.playRoar();
      }

      for (const victim of allDragons) {
        if (victim.id === ai.id || victim.spawnProtection > 0 || victim.isHiddenInCloud) continue;
        const dx = victim.x - ai.x;
        const dy = victim.y - ai.y;
        const dist = Math.hypot(dx, dy);
        if (dist > blastRange + victim.radius * 0.5) continue;
        const angDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - roarAng));
        if (angDiff > 0.82 && dist > 80) continue;

        const dmg = victim.isPlayer ? 20 : 28;
        victim.hp = Math.max(1, (victim.hp ?? 100) - dmg);
        victim.eatFlash = 0.35;
        victim.x += Math.cos(roarAng) * 58;
        victim.y += Math.sin(roarAng) * 58;
        clampToKingdom(victim);

        const stolen = Math.min(victim.score, Math.max(12, Math.round(victim.score * 0.14 + 10)));
        victim.score = Math.max(0, victim.score - stolen);
        ai.score += stolen;
        spawnBurst(sim, victim.x, victim.y, '#38BDF8', 8);

        if (victim.isPlayer) {
          soundFX.playSteal();
          sim.floatingTexts.push({
            x: victim.x,
            y: victim.y - victim.radius - 12,
            text: `${ai.name} ROAR! -${dmg} HP · -${stolen}`,
            color: '#FB7185',
            life: 1.15,
            maxLife: 1.15,
            scale: 1.05,
          });
        }
      }
    }

    // Bot [Q] Tail Venom Stab against close threats or rivals
    if (
      nearestRoarTarget &&
      nearestRoarDist <= getTailStabReach(ai.radius) + nearestRoarTarget.radius + 8 &&
      !ai.isHiddenInCloud &&
      (ai.tailStabCooldown ?? 0) <= 0 &&
      Math.random() < 0.48
    ) {
      const check = checkTailVenomStabTarget(ai, nearestRoarTarget);
      if (check.hit) {
        ai.tailStabCooldown = 3.8 + Math.random() * 2.2;
        ai.tailStabTimer = TAIL_STAB_DURATION;
        ai.tailStabAngle = check.angleToTarget;
        ai.tailStabZone = check.zone;
        const dmg = nearestRoarTarget.isPlayer ? 16 : 24;
        nearestRoarTarget.hp = Math.max(0, (nearestRoarTarget.hp ?? 100) - dmg);
        nearestRoarTarget.eatFlash = 0.25;
        nearestRoarTarget.venomTimer = Math.min(3.0, VENOM_DURATION);
        nearestRoarTarget.venomTickAccum = 0;
        nearestRoarTarget.venomOwnerIsPlayer = false;
        spawnBurst(sim, nearestRoarTarget.x, nearestRoarTarget.y, '#4ADE80', 8);
        if (nearestRoarTarget.isPlayer) {
          soundFX.playEvade();
          sim.floatingTexts.push({
            x: nearestRoarTarget.x,
            y: nearestRoarTarget.y - nearestRoarTarget.radius - 12,
            text: `${ai.name} STAB! -${dmg}`,
            color: '#4ADE80',
            life: 1.0,
            maxLife: 1.0,
            scale: 1.02,
          });
        }
      }
    }

    // Bot occasional F Fire trail or friendly Emote
    if ((ai.flameTrailTimer ?? 0) <= 0 && Math.random() < 0.045) {
      ai.flameTrailTimer = 3.2;
      ai.activeEmote = '🔥';
      ai.activeEmoteTimer = 3.0;
    } else if (!ai.activeEmote && Math.random() < 0.03) {
      const socialIcons = ['👋', '❤️', 'GG!', '💃'];
      ai.activeEmote = socialIcons[Math.floor(Math.random() * socialIcons.length)];
      ai.activeEmoteTimer = 2.4;
    }

    if (nearestThreat) {
      // Smaller dragons smartly flee toward nearest Mountain Cloud to hide safely!
      if (ai.radius < ELDER_RADIUS_THRESHOLD) {
        let bestCloud: MountainCloud | null = null;
        let bestCloudDist = 520;
        for (const c of clouds) {
          if (c.fadeState === 'fading' || c.fadeState === 'gone') continue;
          const cd = Math.hypot(c.x - ai.x, c.y - ai.y);
          if (cd < bestCloudDist) {
            bestCloudDist = cd;
            bestCloud = c;
          }
        }
        if (bestCloud) {
          ai.aiState = 'hide';
          ai.targetAngle = Math.atan2(bestCloud.y - ai.y, bestCloud.x - ai.x);
          ai.isBoosting = ai.stamina > 35 && nearestThreatDist < 240;
        } else {
          ai.aiState = 'flee';
          ai.targetAngle = Math.atan2(ai.y - nearestThreat.y, ai.x - nearestThreat.x);
          ai.isBoosting = ai.stamina > 30;
        }
      } else {
        ai.aiState = 'flee';
        ai.targetAngle = Math.atan2(ai.y - nearestThreat.y, ai.x - nearestThreat.x);
        ai.isBoosting = ai.stamina > 35;
      }
    } else if (nearestPrey) {
      ai.aiState = 'hunt';
      ai.targetAngle = Math.atan2(nearestPrey.y - ai.y, nearestPrey.x - ai.x);
      ai.isBoosting = ai.stamina > 50 && nearestPreyDist < 220;
    } else {
      ai.aiState = 'forage';
      ai.isBoosting = false;

      // Look for best nearby treasure
      let bestTreasure: Treasure | null = null;
      let bestScoreRatio = -1;
      for (let i = 0; i < treasures.length; i += 2) {
        const t = treasures[i];
        const dist = Math.hypot(t.x - ai.x, t.y - ai.y);
        if (dist > 520) continue;
        const scoreRatio = t.value / (dist + 40);
        if (scoreRatio > bestScoreRatio) {
          bestScoreRatio = scoreRatio;
          bestTreasure = t;
        }
      }

      if (bestTreasure) {
        ai.targetAngle = Math.atan2(bestTreasure.y - ai.y, bestTreasure.x - ai.x);
      } else {
        ai.aiWanderAngle = (ai.aiWanderAngle ?? ai.angle) + (Math.random() - 0.5) * 1.1;
        ai.targetAngle = ai.aiWanderAngle;
      }
    }

    // Steer gently away from world borders
    const margin = 220;
    if (ai.x < margin) ai.targetAngle = 0;
    else if (ai.x > WORLD_WIDTH - margin) ai.targetAngle = Math.PI;
    else if (ai.y < margin) ai.targetAngle = Math.PI / 2;
    else if (ai.y > WORLD_HEIGHT - margin) ai.targetAngle = -Math.PI / 2;
  }

  const diff = normalizeAngle(ai.targetAngle - ai.angle);
  const turnSpeed = Math.max(2.6, 5.4 - (ai.radius - 20) * 0.025);
  const maxStep = turnSpeed * dt;
  ai.angle = Math.abs(diff) <= maxStep ? ai.targetAngle : normalizeAngle(ai.angle + Math.sign(diff) * maxStep);

  if (ai.isBoosting && ai.stamina > 5) {
    ai.stamina = Math.max(0, ai.stamina - 34 * dt);
  } else {
    ai.isBoosting = false;
    ai.stamina = Math.min(100, ai.stamina + 18 * dt);
  }

  const baseSpeed = Math.max(138, 224 - (ai.radius - 20) * 0.8);
  const desiredSpeed = baseSpeed * (ai.isBoosting ? 1.35 : 1.0);
  ai.speed += (desiredSpeed - ai.speed) * (1 - Math.exp(-8 * dt));
  ai.isFlying =
    ai.isBoosting ||
    ai.aiState === 'hunt' ||
    ai.aiState === 'flee' ||
    ai.aiState === 'hide' ||
    ai.speed >= 175;
  ai.vx = Math.cos(ai.angle) * ai.speed;
  ai.vy = Math.sin(ai.angle) * ai.speed;

  ai.x += ai.vx * dt;
  ai.y += ai.vy * dt;

  clampToKingdom(ai);
  animateDragonParts(ai, dt);
}

function clampToKingdom(d: Dragon) {
  const minBound = WORLD_PADDING + d.radius * 0.5;
  const maxX = WORLD_WIDTH - minBound;
  const maxY = WORLD_HEIGHT - minBound;
  if (d.x < minBound) d.x = minBound;
  if (d.x > maxX) d.x = maxX;
  if (d.y < minBound) d.y = minBound;
  if (d.y > maxY) d.y = maxY;
}

function animateDragonParts(d: Dragon, dt: number) {
  const speedRatio = d.speed / 200;
  const flying = d.isFlying !== false;
  const targetFold = flying ? 0 : 1;
  d.wingFold =
    (d.wingFold ?? targetFold) + (targetFold - (d.wingFold ?? targetFold)) * (1 - Math.exp(-8.5 * dt));

  if (flying) {
    d.wingPhase += dt * (7.2 + speedRatio * 4.8);
  } else {
    d.walkPhase = (d.walkPhase ?? 0) + dt * (d.speed > 18 ? 4.8 + speedRatio * 5.2 : 0);
  }
  d.tailPhase += dt * ((flying ? 5.2 : 3.2) + speedRatio * 3.2);

  d.blinkTimer -= dt;
  if (d.blinkTimer <= 0) {
    if (d.isBlinking) {
      d.isBlinking = false;
      d.blinkTimer = 2.0 + Math.random() * 3.5;
    } else {
      d.isBlinking = true;
      d.blinkTimer = 0.13;
    }
  }
}

function applyTreasureGain(sim: SimulationState, d: Dragon, t: Treasure) {
  if (d.isPlayer) {
    bumpPlayerCombo(sim);
  }
  const crownMult = d.isPlayer && sim.crownActive ? 1.4 : 1.0;
  const comboMult = d.isPlayer ? sim.comboMultiplier : 1.0;
  const awardedValue = Math.round(t.value * crownMult * comboMult);
  d.score += awardedValue;
  d.mass += t.massGain;
  d.radius = massToRadius(d.mass);
  d.eatFlash = 0.25;

  const burstColor =
    t.type === 'coin'
      ? '#FDE047'
      : t.type === 'chest'
        ? '#F59E0B'
        : t.gemColor === 'ruby'
          ? '#FB7185'
          : t.gemColor === 'sapphire'
            ? '#38BDF8'
            : t.gemColor === 'emerald'
              ? '#34D399'
              : '#C084FC';

  spawnBurst(sim, t.x, t.y, burstColor, t.type === 'chest' ? 16 : 7);

  if (d.isPlayer) {
    if (t.type === 'coin') {
      sim.coinsEaten++;
      soundFX.playCoin();
    } else if (t.type === 'gem') {
      sim.gemsEaten++;
      soundFX.playGem();
    } else {
      sim.chestsEaten++;
      soundFX.playChest();
    }

    sim.floatingTexts.push({
      x: t.x,
      y: t.y - 12,
      text:
        sim.comboMultiplier > 1.05
          ? `+${awardedValue} (x${sim.comboMultiplier.toFixed(1)})`
          : `+${awardedValue}`,
      color: burstColor,
      life: 0.85,
      maxLife: 0.85,
      scale: t.type === 'chest' ? 1.28 : t.type === 'gem' ? 1.08 : 0.92,
    });
  }
}

function spawnBurst(sim: SimulationState, x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const spd = 45 + Math.random() * 115;
    sim.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: 2.5 + Math.random() * 3.5,
      color,
      alpha: 0.95,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
    });
  }
}

export function computeLeaderboard(sim: SimulationState): {
  top10: LeaderboardEntry[];
  playerRank: number;
  totalDragons: number;
  rivalTelemetry: RivalTelemetry | null;
} {
  const all = [sim.player, ...sim.aiDragons].sort((a, b) => b.score - a.score);
  const playerRank = all.findIndex((d) => d.isPlayer) + 1;

  const top10: LeaderboardEntry[] = all.slice(0, 10).map((d) => ({
    id: d.id,
    name: d.name,
    score: d.score,
    color: d.palette.primary,
    isPlayer: d.isPlayer,
    tier: getDragonTier(d.radius),
    radius: d.radius,
  }));

  let rivalTelemetry: RivalTelemetry | null = null;
  if (sim.featuredRivalId) {
    const rivalIndex = all.findIndex((d) => d.id === sim.featuredRivalId);
    const rival = rivalIndex >= 0 ? all[rivalIndex] : null;
    if (rival) {
      const statusLabel = rival.isHiddenInCloud
        ? 'Hiding in Cloud'
        : rival.aiState === 'hunt'
          ? 'Hunting Dragons'
          : rival.aiState === 'flee' || rival.aiState === 'hide'
            ? 'Fleeing Danger'
            : sim.featuredRivalRespawnCount > 0 && rival.spawnProtection > 0
              ? 'Respawned!'
              : 'Foraging Loot';

      rivalTelemetry = {
        id: rival.id,
        name: rival.name,
        color: rival.palette.primary,
        score: rival.score,
        tier: getDragonTier(rival.radius),
        status: statusLabel,
        rank: rivalIndex + 1,
      };
    }
  }

  return {
    top10,
    playerRank,
    totalDragons: all.length,
    rivalTelemetry,
  };
}

export function buildGameSummary(
  sim: SimulationState,
  prevBestScore = 0
): GameSummary {
  const isNewBest = sim.player.score > prevBestScore;
  const bestScore = Math.max(prevBestScore, sim.player.score);

  const rival = sim.featuredRivalId
    ? sim.aiDragons.find((d) => d.id === sim.featuredRivalId) || null
    : null;

  return {
    score: sim.player.score,
    bestScore,
    isNewBest,
    peakRadius: sim.peakRadius,
    peakTier: sim.peakTier,
    coinsEaten: sim.coinsEaten,
    gemsEaten: sim.gemsEaten,
    chestsEaten: sim.chestsEaten,
    rivalsEaten: sim.rivalsEaten,
    timeSurvived: sim.elapsedPlayTime,
    defeatedBy: sim.defeatedBy,
    rivalFinalScore: rival?.score,
    rivalName: rival?.name ?? sim.featuredRivalName ?? undefined,
  };
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
