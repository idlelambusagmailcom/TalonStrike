export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type DragonPatternId = 'classic' | 'spots' | 'stripes' | 'stars' | 'hearts';

export interface DragonPalette {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  belly: string;
  wing: string;
  wingEdge: string;
  horn: string;
  accent: string;
}

export type DragonTierName =
  | 'Hatchling'
  | 'Young Drake'
  | 'Sky Wyvern'
  | 'Royal Dragon'
  | 'Giant Elder';

export type DragonCustomizationMode = 'preset' | 'custom';

export interface Dragon {
  id: string;
  name: string;
  isPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  targetAngle: number;
  speed: number;
  radius: number;
  mass: number;
  score: number;
  palette: DragonPalette;
  pattern: DragonPatternId;
  customSprite?: HTMLCanvasElement | null;
  customEyesOverlay?: boolean;
  wingPhase: number;
  tailPhase: number;
  blinkTimer: number;
  isBlinking: boolean;
  stamina: number; // 0 to 100
  isBoosting: boolean;
  isHiddenInCloud: boolean;
  cloudId: string | null;
  aiState?: 'forage' | 'hunt' | 'flee' | 'hide';
  aiTargetId?: string | null;
  aiWanderAngle?: number;
  aiDecisionTimer?: number;
  spawnProtection: number; // brief grace period on spawn (seconds)
  eatFlash: number; // brief happy glow timer when eating treasure
  isFriend?: boolean;
  isChallengedRival?: boolean;
  cosmetics?: EquippedCosmetics;
  level?: number;
  titleTag?: string;
  activeEmote?: string | null;
  activeEmoteTimer?: number;
  flameTrailTimer?: number;
  roarCooldown?: number;
  evadeTimer?: number;
  evadeCooldown?: number;
  evadeAngle?: number;
  hp?: number;
  maxHp?: number;
  isFlying?: boolean;
  wingFold?: number;
  walkPhase?: number;
  speechBubble?: string | null;
  speechTimer?: number;
  tailStabTimer?: number;
  tailStabCooldown?: number;
  tailStabAngle?: number;
  tailStabZone?: 'FRONT' | 'LEFT' | 'RIGHT' | 'BELOW';
  venomTimer?: number;
  venomTickAccum?: number;
  venomOwnerIsPlayer?: boolean;
  koClaimed?: boolean;
}

export type CosmeticSlot = 'hat' | 'accessory' | 'trail';

export type DragonCosmeticId =
  | 'hat_crown'
  | 'hat_wizard'
  | 'hat_beanie'
  | 'hat_halo'
  | 'hat_sakura'
  | 'hat_beret'
  | 'hat_chef'
  | 'hat_pirate'
  | 'hat_viking'
  | 'hat_tophat'
  | 'hat_jester'
  | 'hat_crystal'
  | 'acc_glasses'
  | 'acc_cape'
  | 'acc_bowtie'
  | 'acc_bandana'
  | 'acc_scarf'
  | 'acc_monocle'
  | 'acc_backpack'
  | 'acc_amulet'
  | 'acc_angelwings'
  | 'trail_flame'
  | 'trail_starlight'
  | 'trail_rainbow'
  | 'trail_bubbles'
  | 'trail_sakura'
  | 'trail_frost'
  | 'trail_emerald'
  | 'trail_lightning'
  | 'trail_void';

export interface EquippedCosmetics {
  hat: DragonCosmeticId | null;
  accessory: DragonCosmeticId | null;
  trail: DragonCosmeticId | null;
}

export type MatchBoostId =
  | 'boost_turbo'
  | 'boost_magnet'
  | 'boost_shield'
  | 'boost_feast'
  | 'boost_crown';

export interface ShopInventoryState {
  ownedCosmetics: DragonCosmeticId[];
  ownedPalettes: string[];
  equippedCosmetics: EquippedCosmetics;
  boostCharges: Record<MatchBoostId, number>;
  swiftWingLevel: number; // 0 to 3 permanent speed bonus
  scaleCharmLevel: number; // 0 to 3 permanent +15% Scales per level
  staminaCoreLevel: number; // 0 to 3 permanent boost stamina efficiency
}

export type TreasureType = 'coin' | 'gem' | 'chest';
export type GemColor = 'ruby' | 'sapphire' | 'emerald' | 'amethyst';

export interface Treasure {
  id: string;
  type: TreasureType;
  gemColor?: GemColor;
  x: number;
  y: number;
  radius: number;
  value: number;
  massGain: number;
  phase: number;
  collected?: boolean;
}

export interface CloudPuff {
  ox: number;
  oy: number;
  r: number;
}

export interface MountainCloud {
  id: string;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  driftPhase: number;
  driftSpeed: number;
  puffs: CloudPuff[];
  fadeState?: 'visible' | 'fading' | 'gone' | 'respawning';
  opacity?: number;
  respawnTimer?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface ScorchMark {
  x: number;
  y: number;
  radius: number;
  angle: number;
  life: number;
  maxLife: number;
  variant: number;
}

export interface EnergyBlast {
  x: number;
  y: number;
  angle: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  kind?: 'roar' | 'flame';
  coneHalf?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  color: string;
  isPlayer: boolean;
  tier: DragonTierName;
  radius: number;
}

export interface GameSummary {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  peakRadius: number;
  peakTier: DragonTierName;
  coinsEaten: number;
  gemsEaten: number;
  chestsEaten: number;
  rivalsEaten: number;
  timeSurvived: number;
  defeatedBy: string;
  rivalFinalScore?: number;
  rivalName?: string;
}

export interface KingdomLandmark {
  type: 'castle' | 'village' | 'mountain' | 'forest' | 'ruins';
  x: number;
  y: number;
  radius: number;
  rotation?: number;
}

export type AppScreen =
  | 'HOME_CENTER'
  | 'FLAME_HOPPER'
  | 'MINIGAME_FLAMEHOPPER'
  | 'BATTLE_MODE'
  | 'MINIGAME_RINGS'
  | 'MINIGAME_COINS'
  | 'MINIGAME_FIREBALL'
  | 'MINIGAME_CLOUDSEEK'
  | 'MINIGAME_GEMRUSH'
  | 'MINIGAME_LAVALEAP'
  | 'MINIGAME_FROSTGLIDE'
  | 'MINIGAME_ELDERBOSS'
  | 'MINIGAME_CROWNTAG';

export type MinigameId =
  | 'battle'
  | 'rings'
  | 'coins'
  | 'fireball'
  | 'cloudseek'
  | 'gemrush'
  | 'lavaleap'
  | 'frostglide'
  | 'elderboss'
  | 'crowntag'
  | 'flamehopper';

export type FriendStatus = 'none' | 'pending_outgoing' | 'pending_incoming' | 'friends';

export interface DragonSocialRecord {
  dragonId: string;
  friendStatus: FriendStatus;
  bestScore: number;
  lastScore: number;
  wins: number; // AI wins against player
  losses: number; // AI losses against player
  liveStatus: string;
}

export interface ActiveChallenge {
  id: string;
  dragonId: string;
  dragonName: string;
  dragonColor: string;
  type: MinigameId | 'custom';
  label: string;
  status: 'pending' | 'accepted' | 'declined' | 'in_progress' | 'completed';
  rivalStatusText: string;
  playerScore: number;
  rivalScore: number;
  winner?: 'player' | 'rival' | 'tie';
  updatedAt: number;
}

export interface RivalTelemetry {
  id: string;
  name: string;
  color: string;
  score: number;
  tier: DragonTierName;
  status: string;
  rank: number;
}

export interface LobbyAiDragon extends Dragon {
  archetype:
    | 'trash_talker'
    | 'chill_collector'
    | 'sleepy_afk'
    | 'friendly_helper'
    | 'speedrunner'
    | 'doodle_artist';
  personality: string;
  mood: string;
  favoriteGame: string;
  bio: string;
  baseBestScore: number;
  speechBubble: string | null;
  speechTimer: number;
  isTyping: boolean;
  lobbyAction: 'none' | 'spin' | 'zoom' | 'follow' | 'chase' | 'afk' | 'dance' | 'showoff';
  lobbyActionTimer: number;
  chaseTargetId: string | null;
  waypointX: number;
  waypointY: number;
  waitTimer: number;
  liveStatus: string;
  lastBountyShoutAt?: number;
  confinedZoneId?: 'hatchery' | 'playroom' | 'tavern';
  creatureForm?: 'dragon' | 'dragonet' | 'egg';
  eggColor?: string;
  playPartnerId?: string | null;
  defeatedTimer?: number;
  hurtRegenDelay?: number;
}

export interface LobbyGuardSoldier {
  id: string;
  name: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  radius: number;
  hp: number;
  maxHp: number;
  armor: number;
  attackCooldown: number;
  hitFlash: number;
  swingPhase: number;
  shieldColor: string;
  patrolWaypointIndex?: number;
  patrolWaitTimer?: number;
  wingPhase?: number;
  venomTimer?: number;
  venomTickAccum?: number;
}

export interface LobbyZone {
  id:
    | 'battle'
    | 'rings'
    | 'coins'
    | 'fireball'
    | 'cloudseek'
    | 'gemrush'
    | 'lavaleap'
    | 'frostglide'
    | 'elderboss'
    | 'crowntag'
    | 'dressing'
    | 'shop'
    | 'fountain'
    | 'cozy_home'
    | 'armory'
    | 'alchemist'
    | 'hatchery'
    | 'training'
    | 'flamehopper'
    | 'flame_hopper'
    | 'playroom'
    | 'tavern'
    | 'portal';
  title: string;
  subtitle: string;
  biome: string;
  x: number;
  y: number;
  radius: number;
  accentColor: string;
}

export type DailyChallengeEvent =
  | 'roar_steal'
  | 'use_evade'
  | 'flame_cast'
  | 'defeat_guard'
  | 'play_minigame'
  | 'win_rival'
  | 'collect_scales'
  | 'fountain_scoop';

export interface DailyChallengeItem {
  id: DailyChallengeEvent;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardScales: number;
  rewardXp: number;
  claimed: boolean;
}

export interface DailyChallengesState {
  dayKey: string;
  challenges: DailyChallengeItem[];
  bonusClaimed: boolean;
}

export interface ChatMessage {
  id: string;
  channel: string; // 'plaza' or dragonId
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
  decision?: 'none' | 'accept' | 'deny';
  challengeType?: 'none' | MinigameId | 'custom';
  friendAction?: 'none' | 'accept_friend' | 'decline_friend' | 'send_friend_request';
}

export interface ArenaFeedItem {
  id: string;
  text: string;
  accentColor: string;
  createdAt: number;
}


