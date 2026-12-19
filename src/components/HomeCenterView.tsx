import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Cloud,
  Crown,
  Flame,
  Gamepad2,
  Gem,
  KeyRound,
  ListChecks,
  MessageCircle,
  Navigation,
  Send,
  Shield,
  Shirt,
  ShoppingBag,
  Skull,
  Smile,
  Snowflake,
  Sparkles,
  Star,
  Swords,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { DragonPrisonView } from './DragonPrisonView';
import {
  EmojiWheel,
  EmoteKind,
  getEmoteFromCursorOffset,
} from './EmojiWheel';
import {
  CITADEL_WORLD_MIN,
  CITADEL_WORLD_SPAN,
  CosmeticItemDef,
  DragonLevelProgress,
  getDragonTier,
  PLAZA_HEIGHT,
  PLAZA_WIDTH,
} from '../game/constants';
import type { CozyHomeConfig } from '../game/cozyHomeConfig';
import { humanizeLobbyText } from '../game/dragonBrain';
import {
  createInitialLobbyGuards,
  createPlazaSparkCoins,
  createPlazaTerrainCanvas,
  LobbyWorldState,
  renderLobbyWorld,
  renderPlazaMinimap,
  resolveGuardPromptDecline,
  resolveGuardPromptPayFine,
  stepLobbyWorld,
  triggerLobbyFlameBurst,
  triggerLobbyRoar,
  triggerLobbyTailStab,
} from '../game/lobbyCanvas';
import { createLobbyAiDragons, LOBBY_ZONES } from '../game/lobbyData';
import { computeRandomOppositeEvadeAngle } from '../game/abilities';
import { drawCuteDragon } from '../game/renderer';
import {
  ActiveChallenge,
  ChatMessage,
  DailyChallengeEvent,
  DragonPalette,
  DragonPatternId,
  DragonSocialRecord,
  EquippedCosmetics,
  LobbyAiDragon,
  LobbyZone,
  MinigameId,
} from '../types/game';
import { soundFX } from '../utils/sound';

interface HomeCenterViewProps {
  playerName: string;
  playerPalette: DragonPalette;
  playerPattern: DragonPatternId;
  customSprite: HTMLCanvasElement | null;
  customEyesOverlay: boolean;
  customAccentColor?: string;
  playerCosmetics: EquippedCosmetics;
  scales: number;
  levelProgress: DragonLevelProgress;
  bestBattleScore: number;
  isMuted: boolean;
  socialRecords: Record<string, DragonSocialRecord>;
  activeChallenge: ActiveChallenge | null;
  onSetActiveChallenge: (challenge: ActiveChallenge | null) => void;
  onUpdateSocialRecord: (
    dragonId: string,
    updater: (prev: DragonSocialRecord) => DragonSocialRecord
  ) => void;
  onToggleMute: () => void;
  onAddScales: (amount: number) => void;
  onAddXp: (amount: number) => void;
  onOpenDressingRoom: () => void;
  onOpenShop: () => void;
  onOpenCozyHome: () => void;
  onOpenHatchery?: () => void;
  onOpenPlayroom?: () => void;
  onOpenTrainingHall?: () => void;
  onOpenArmory?: () => void;
  onOpenAlchemist?: () => void;
  onOpenTavern?: () => void;
  onOpenDailyChallenges?: () => void;
  dailyChallengesClaimable?: number;
  onChallengeEvent?: (event: DailyChallengeEvent, amount?: number) => void;
  onLaunchFlameHopper?: () => void;
  onReincarnate?: () => { cosmetic: CosmeticItemDef; allOwnedBonus: boolean } | void;
  accountUsername?: string | null;
  cozyHomeConfig?: CozyHomeConfig;
  fountainLastClaimDate?: string | null;
  onClaimFountain?: (dayKey: string) => void;
  onOpenAccount?: () => void;
  suppressHotkeys?: boolean;
  onLaunchMinigame: (game: MinigameId, rival: LobbyAiDragon | null) => void;
}
interface DragonChatApiResponse {
  shouldRespond: boolean;
  reply: string;
  decision: 'none' | 'accept' | 'deny';
  challengeType: 'none' | MinigameId | 'custom';
  friendDecision?: 'none' | 'accept' | 'decline';
  updatedMood: string;
  lobbyAction: 'none' | 'spin' | 'zoom' | 'follow' | 'dance' | 'showoff';
  targetZone?: LobbyZone['id'] | 'none';
}

interface PopupNotice {
  id: string;
  dragonId: string;
  dragonName: string;
  dragonColor: string;
  text: string;
  isDm: boolean;
  challengeGame?: MinigameId | null;
}

const MINIGAME_META: Array<{
  id: MinigameId;
  label: string;
  shortLabel: string;
  biome: string;
  colorClass: string;
}> = [
  { id: 'battle', label: 'Battle Mode', shortLabel: 'Battle', biome: 'Ember Caldera', colorClass: 'text-amber-300' },
  { id: 'fireball', label: 'Fireball Blitz', shortLabel: 'Fireball', biome: 'Ember Caldera', colorClass: 'text-orange-300' },
  { id: 'lavaleap', label: 'Lava Leap Survival', shortLabel: 'Lava Leap', biome: 'Ember Caldera', colorClass: 'text-red-400' },
  { id: 'rings', label: 'Sky Ring Dash', shortLabel: 'Rings', biome: 'Frostpeak Glade', colorClass: 'text-sky-300' },
  { id: 'cloudseek', label: 'Cloud Hide & Seek', shortLabel: 'Cloud Seek', biome: 'Frostpeak Glade', colorClass: 'text-blue-200' },
  { id: 'frostglide', label: 'Frostglide Slalom', shortLabel: 'Frostglide', biome: 'Frostpeak Glade', colorClass: 'text-cyan-300' },
  { id: 'coins', label: 'Coin Shower', shortLabel: 'Coins', biome: 'Blossom Bazaar', colorClass: 'text-emerald-300' },
  { id: 'crowntag', label: 'Crown Tag Frenzy', shortLabel: 'Crown Tag', biome: 'Blossom Bazaar', colorClass: 'text-amber-400' },
  { id: 'gemrush', label: 'Gem Rush Relay', shortLabel: 'Gem Rush', biome: 'Crystal Ruins', colorClass: 'text-violet-300' },
  { id: 'elderboss', label: 'Elder Siege Raid', shortLabel: 'Elder Siege', biome: 'Crystal Ruins', colorClass: 'text-fuchsia-300' },
  { id: 'flamehopper', label: 'The Flame Hopper', shortLabel: 'Hopper', biome: 'North Gateway', colorClass: 'text-orange-400' },
];

function computeTypingDelayMs(text: string, archetype?: LobbyAiDragon['archetype']): number {
  const rateByArchetype: Record<string, number> = {
    speedrunner: 20,
    trash_talker: 28,
    doodle_artist: 35,
    friendly_helper: 36,
    chill_collector: 44,
    sleepy_afk: 68,
  };
  const msPerChar = rateByArchetype[archetype || ''] ?? 38;
  return Math.min(3900, Math.max(650, Math.round(text.length * msPerChar)));
}

function getGameLabel(id: MinigameId | 'custom'): string {
  if (id === 'custom') return 'Custom Dare';
  return MINIGAME_META.find((g) => g.id === id)?.label || 'Minigame';
}

function getLocalDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const HomeCenterView: React.FC<HomeCenterViewProps> = ({
  playerName,
  playerPalette,
  playerPattern,
  customSprite,
  customEyesOverlay,
  customAccentColor,
  playerCosmetics,
  scales,
  levelProgress,
  bestBattleScore,
  isMuted,
  socialRecords,
  activeChallenge,
  onSetActiveChallenge,
  onUpdateSocialRecord,
  onToggleMute,
  onAddScales,
  onAddXp,
  onOpenDressingRoom,
  onOpenShop,
  onOpenCozyHome,
  onOpenHatchery = () => {},
  onOpenPlayroom = () => {},
  onOpenTrainingHall = () => {},
  onOpenArmory = () => {},
  onOpenAlchemist = () => {},
  onOpenTavern = () => {},
  onOpenDailyChallenges = () => {},
  dailyChallengesClaimable = 0,
  onChallengeEvent,
  onLaunchFlameHopper,
  onReincarnate,
  accountUsername = null,
  cozyHomeConfig,
  fountainLastClaimDate = null,
  onClaimFountain,
  onOpenAccount,
  suppressHotkeys = false,
  onLaunchMinigame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lobbyRef = useRef<LobbyWorldState | null>(null);

  const pointerScreenRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 400,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 300,
  });
  const keysPressedRef = useRef<Set<string>>(new Set());
  const [emojiWheelOpen, setEmojiWheelOpen] = useState<boolean>(false);
  const [hoveredEmote, setHoveredEmote] = useState<EmoteKind | null>(null);
  const wheelOpenRef = useRef<boolean>(false);
  wheelOpenRef.current = emojiWheelOpen;
  const hoveredEmoteRef = useRef<EmoteKind | null>(null);
  hoveredEmoteRef.current = hoveredEmote;

  const recentRepliesRef = useRef<Record<string, string[]>>({});
  const recentActionsRef = useRef<Record<string, string[]>>({});

  const [aiRoster, setAiRoster] = useState<LobbyAiDragon[]>(() => createLobbyAiDragons());
  const [rosterTab, setRosterTab] = useState<'players' | 'friends'>('players');
  const [selectedDragonId, setSelectedDragonId] = useState<string | null>(null);
  const [trackedInfo, setTrackedInfo] = useState<{ kind: 'dragon' | 'zone'; id: string; label: string } | null>(null);
  const [biomeBanner, setBiomeBanner] = useState<{ name: string; sub: string } | null>(null);
  const [typingPlazaName, setTypingPlazaName] = useState<string | null>(null);
  const [nearbyZone, setNearbyZone] = useState<LobbyZone | null>(null);
  const [plazaChatOpen, setPlazaChatOpen] = useState<boolean>(false);
  const [gamesMenuOpen, setGamesMenuOpen] = useState<boolean>(false);
  const [popupNotices, setPopupNotices] = useState<PopupNotice[]>([]);
  const lastUiSyncRef = useRef<number>(0);
  const lastStatusSyncRef = useRef<number>(0);
  const passiveXpAccumRef = useRef<number>(0);
  const onAddScalesRef = useRef(onAddScales);
  onAddScalesRef.current = onAddScales;
  const onAddXpRef = useRef(onAddXp);
  onAddXpRef.current = onAddXp;
  const onChallengeEventRef = useRef(onChallengeEvent);
  onChallengeEventRef.current = onChallengeEvent;
  const [inPrison, setInPrison] = useState<boolean>(false);
  const [prisonFinePaid, setPrisonFinePaid] = useState<number>(60);
  const [wantedInfo, setWantedInfo] = useState<{ level: number; timer: number }>({
    level: 0,
    timer: 0,
  });
  const [guardNotice, setGuardNotice] = useState<string | null>(null);
  const [guardPrompt, setGuardPrompt] = useState<{
    active: boolean;
    fine: number;
    reason: string;
  }>({ active: false, fine: 15, reason: '' });
  const [guardStatusInfo, setGuardStatusInfo] = useState<{
    state: 'idle' | 'dispatching' | 'chasing' | 'prompt' | 'hostile' | 'safe';
    responseTimer: number;
    guardsLeft: number;
    playerHp: number;
    playerMaxHp: number;
  }>({ state: 'idle', responseTimer: 0, guardsLeft: 0, playerHp: 120, playerMaxHp: 120 });
  const inPrisonRef = useRef<boolean>(false);
  inPrisonRef.current = inPrison;
  const suppressHotkeysRef = useRef<boolean>(suppressHotkeys);
  suppressHotkeysRef.current = suppressHotkeys;
  const [todayDayKey, setTodayDayKey] = useState<string>(() => getLocalDayKey());
  const fountainClaimedToday = fountainLastClaimDate === todayDayKey;
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-plaza',
      channel: 'plaza',
      senderId: 'ai-skyguide',
      senderName: 'SkyGuide_Kai',
      senderColor: '#34D399',
      text: 'welcome to the 5-biome Courtyard!! visit Blossom Bazaar for Dressing Room & Scale Shop',
      timestamp: Date.now(),
    },
  ]);

  const [plazaInput, setPlazaInput] = useState('');
  const [customChallengeText, setCustomChallengeText] = useState('');
  const [showCustomChallengeBox, setShowCustomChallengeBox] = useState(false);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);

  const plazaScrollRef = useRef<HTMLDivElement | null>(null);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const socialRecordsRef = useRef(socialRecords);
  socialRecordsRef.current = socialRecords;
  const selectedDragonIdRef = useRef(selectedDragonId);
  selectedDragonIdRef.current = selectedDragonId;
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const lastProximityGreetRef = useRef<Record<string, number>>({});
  const lastSeenLevelRef = useRef<number>(levelProgress.level);
  const lastBiomeRef = useRef<string>('Royal Courtyard');
  const biomeBannerTimerRef = useRef<number | null>(null);

  const pushPopupNotice = useCallback((notice: Omit<PopupNotice, 'id'>) => {
    const id = `pop-${Date.now()}-${Math.random()}`;
    setPopupNotices((prev) => [...prev.slice(-2), { ...notice, id }]);
    window.setTimeout(() => {
      setPopupNotices((prev) => prev.filter((p) => p.id !== id));
    }, 7000);
  }, []);

  const recordBotMemory = useCallback((dragonId: string, reply: string, action: string) => {
    if (reply) {
      const prevR = recentRepliesRef.current[dragonId] || [];
      recentRepliesRef.current[dragonId] = [...prevR.slice(-5), reply];
    }
    if (action && action !== 'none') {
      const prevA = recentActionsRef.current[dragonId] || [];
      recentActionsRef.current[dragonId] = [...prevA.slice(-4), action];
    }
  }, []);

  // Initialize Courtyard World State once on mount
  useEffect(() => {
    const cleanName = playerName.trim() || 'Pip';
    const effectivePalette =
      customSprite && customAccentColor
        ? { ...playerPalette, primary: customAccentColor }
        : playerPalette;

    const initialAis = createLobbyAiDragons();
    setAiRoster(initialAis);

    lobbyRef.current = {
      terrainCanvas: createPlazaTerrainCanvas(),
      player: {
        id: 'player',
        name: cleanName,
        isPlayer: true,
        x: PLAZA_WIDTH * 0.5,
        y: PLAZA_HEIGHT * 0.5 + 170,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        targetAngle: -Math.PI / 2,
        speed: 0,
        radius: levelProgress.courtyardRadius,
        mass: 0,
        score: bestBattleScore,
        palette: effectivePalette,
        pattern: playerPattern,
        customSprite,
        customEyesOverlay,
        cosmetics: playerCosmetics,
        wingPhase: 0,
        tailPhase: 0,
        blinkTimer: 2,
        isBlinking: false,
        stamina: 100,
        isBoosting: false,
        isHiddenInCloud: false,
        cloudId: null,
        spawnProtection: 0,
        eatFlash: 0,
        level: levelProgress.level,
        titleTag: getDragonTier(levelProgress.courtyardRadius),
        activeEmote: null,
        activeEmoteTimer: 0,
      },
      aiDragons: initialAis,
      sparkCoins: createPlazaSparkCoins(),
      ambientParticles: [],
      scorchMarks: [],
      energyBlasts: [],
      playerSpeechBubble: null,
      playerSpeechTimer: 0,
      playerEmoteAction: null,
      trackedTarget: null,
      currentBiome: 'Royal Courtyard',
      cameraX: PLAZA_WIDTH * 0.5,
      cameraY: PLAZA_HEIGHT * 0.5 + 140,
      time: 0,
      hoveredDragonId: null,
      selectedDragonId: null,
      nearbyZone: null,
      cozyConfig: cozyHomeConfig,
      fountainClaimedToday,
      guards: createInitialLobbyGuards(),
      floatingTexts: [],
      wantedTimer: 0,
      bountyLevel: 0,
      hadGuardBattle: false,
      captureNotice: null,
      captureNoticeTimer: 0,
      reinforceTimer: 0,
      guardHitGraceTimer: 0,
      guardState: 'idle',
      guardResponseTimer: 0,
      guardFineAmount: 15,
      guardPromptActive: false,
      guardPromptReason: '',
      playerGuardInvuln: 0,
      playerIsMaxLevel: levelProgress.isMaxLevel,
      onChallengeEvent: (ev, amt) => {
        onChallengeEventRef.current?.(ev, amt);
      },
      onGuardDefeatedReward: (scalesReward, xpReward) => {
        onAddScalesRef.current(scalesReward);
        onAddXpRef.current(xpReward);
      },
      onCapturedFine: () => {
        onAddScales(-15);
      },
      onPeacefulFine: (smallFine) => {
        onAddScales(-smallFine);
      },
      onArrestToPrison: (escalatedFine) => {
        onAddScales(-escalatedFine);
        keysPressedRef.current.clear();
        wheelOpenRef.current = false;
        setEmojiWheelOpen(false);
        setHoveredEmote(null);
        setSelectedDragonId(null);
        setPlazaChatOpen(false);
        setGamesMenuOpen(false);
        setPrisonFinePaid(escalatedFine);
        setInPrison(true);
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep todayDayKey refreshed across midnight & sync fountainClaimedToday to canvas
  useEffect(() => {
    const syncDay = () => {
      const current = getLocalDayKey();
      setTodayDayKey((prev) => (prev === current ? prev : current));
    };
    const timer = window.setInterval(syncDay, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (lobbyRef.current) {
      lobbyRef.current.fountainClaimedToday = fountainClaimedToday;
    }
  }, [fountainClaimedToday]);

  useEffect(() => {
    if (lobbyRef.current && cozyHomeConfig) {
      lobbyRef.current.cozyConfig = cozyHomeConfig;
    }
  }, [cozyHomeConfig]);

  // Update player look/cosmetics/name seamlessly without resetting Courtyard positions!
  useEffect(() => {
    const lobby = lobbyRef.current;
    if (!lobby) return;
    const effectivePalette =
      customSprite && customAccentColor
        ? { ...playerPalette, primary: customAccentColor }
        : playerPalette;
    lobby.player.name = playerName.trim() || 'Pip';
    lobby.player.palette = effectivePalette;
    lobby.player.pattern = playerPattern;
    lobby.player.customSprite = customSprite;
    lobby.player.customEyesOverlay = customEyesOverlay;
    lobby.player.cosmetics = playerCosmetics;
    lobby.player.score = bestBattleScore;
    lobby.player.radius = levelProgress.courtyardRadius;
    lobby.player.level = levelProgress.level;
    lobby.player.titleTag = getDragonTier(levelProgress.courtyardRadius);
    lobby.playerIsMaxLevel = levelProgress.isMaxLevel;
  }, [
    playerName,
    playerPalette,
    playerPattern,
    customSprite,
    customEyesOverlay,
    customAccentColor,
    playerCosmetics,
    bestBattleScore,
    levelProgress.courtyardRadius,
    levelProgress.level,
    levelProgress.isMaxLevel,
  ]);

  // Trigger visible dragon growth celebration in Courtyard when player levels up!
  useEffect(() => {
    if (levelProgress.level > lastSeenLevelRef.current) {
      lastSeenLevelRef.current = levelProgress.level;
      if (lobbyRef.current) {
        lobbyRef.current.player.radius = levelProgress.courtyardRadius;
        lobbyRef.current.player.eatFlash = 1.0;
        lobbyRef.current.playerSpeechBubble = `LEVEL UP! Lv.${levelProgress.level} (+Size!)`;
        lobbyRef.current.playerSpeechTimer = 4.2;
      }
      pushPopupNotice({
        dragonId: 'level-up-notice',
        dragonName: `${playerNameRef.current || 'Pip'} · Level Up!`,
        dragonColor: '#FBBF24',
        text: `Reached Dragon Level ${levelProgress.level}! Your dragon grew slightly larger across the Courtyard and arenas.`,
        isDm: false,
      });
    } else if (levelProgress.level < lastSeenLevelRef.current) {
      lastSeenLevelRef.current = levelProgress.level;
    }
  }, [levelProgress.level, levelProgress.courtyardRadius, pushPopupNotice]);

  // Keep canvas AI dragons tagged with friend star ★ and challenged rival ⚔
  useEffect(() => {
    const lobby = lobbyRef.current;
    if (!lobby) return;
    for (const ai of lobby.aiDragons) {
      const rec = socialRecords[ai.id];
      ai.isFriend = rec?.friendStatus === 'friends';
      ai.isChallengedRival =
        activeChallenge !== null &&
        activeChallenge.dragonId === ai.id &&
        activeChallenge.status !== 'declined';
    }
  }, [socialRecords, activeChallenge]);

  useEffect(() => {
    if (lobbyRef.current) {
      lobbyRef.current.selectedDragonId = selectedDragonId;
    }
  }, [selectedDragonId]);

  const handleActivateZone = useCallback(
    (zone: LobbyZone) => {
      if (zone.id === 'dressing') {
        onOpenDressingRoom();
      } else if (zone.id === 'shop') {
        onOpenShop();
      } else if (zone.id === 'fountain') {
        const currentDay = getLocalDayKey();
        if (currentDay !== todayDayKey) {
          setTodayDayKey(currentDay);
        }
        if (fountainLastClaimDate === currentDay) {
          if (lobbyRef.current) {
            lobbyRef.current.playerSpeechBubble = 'Fountain already claimed today!';
            lobbyRef.current.playerSpeechTimer = 3.0;
          }
          pushPopupNotice({
            dragonId: 'fountain-notice',
            dragonName: 'Fountain of Sparks',
            dragonColor: '#A78BFA',
            text: 'Already used today! Come back tomorrow for +10 daily Scales.',
            isDm: false,
          });
          return;
        }
        onClaimFountain?.(currentDay);
        if (lobbyRef.current) {
          lobbyRef.current.fountainClaimedToday = true;
          lobbyRef.current.playerSpeechBubble = 'Scooped +10 Daily Scales!';
          lobbyRef.current.playerSpeechTimer = 3.2;
        }
        soundFX.playGem();
        onAddScales(10);
        onAddXp(35);
        onChallengeEventRef.current?.('fountain_scoop', 1);
      } else if (zone.id === 'cozy_home') {
        onOpenCozyHome();
      } else if (zone.id === 'hatchery') {
        onOpenHatchery();
      } else if (zone.id === 'playroom') {
        onOpenPlayroom();
      } else if (zone.id === 'training') {
        onOpenTrainingHall();
      } else if (zone.id === 'armory') {
        onOpenArmory();
      } else if (zone.id === 'alchemist') {
        onOpenAlchemist();
      } else if (zone.id === 'tavern') {
        onOpenTavern();
      } else if (zone.id === 'flamehopper' || zone.id === 'flame_hopper') {
        if (onLaunchFlameHopper) {
          onLaunchFlameHopper();
        } else {
          onLaunchMinigame('flamehopper', null);
        }
      } else if (zone.id === 'portal') {
        const lobby = lobbyRef.current;
        if (lobby) {
          lobby.player.x = zone.x;
          lobby.player.y = zone.y + 130;
          lobby.player.speed = 0;
          lobby.player.speechBubble = 'Whoosh! The portal sparkles... you are home!';
          lobby.player.speechTimer = 3.4;
          lobby.captureNotice = 'Enter Portal · Welcome home to the Royal Courtyard!';
          lobby.captureNoticeTimer = 3.6;
          for (let i = 0; i < 24; i++) {
            const a = Math.random() * Math.PI * 2;
            lobby.ambientParticles.push({
              x: lobby.player.x,
              y: lobby.player.y,
              vx: Math.cos(a) * (90 + Math.random() * 130),
              vy: Math.sin(a) * (90 + Math.random() * 130),
              r: 3 + Math.random() * 3,
              color: i % 2 === 0 ? '#5EEAD4' : '#CCFBF1',
              alpha: 0.95,
              life: 0.9,
              maxLife: 0.9,
            });
          }
        }
        soundFX.playGem();
      } else {
        onLaunchMinigame(zone.id as MinigameId, null);
      }
    },
    [
      onLaunchMinigame,
      onOpenDressingRoom,
      onOpenShop,
      onOpenCozyHome,
      onAddScales,
      onAddXp,
      fountainLastClaimDate,
      onClaimFountain,
      todayDayKey,
      pushPopupNotice,
      onOpenHatchery,
      onOpenPlayroom,
      onOpenTrainingHall,
      onOpenArmory,
      onOpenAlchemist,
      onOpenTavern,
      onLaunchFlameHopper,
    ]
  );

  const handleActivateSphere = useCallback(() => {
    const lobby = lobbyRef.current;
    if (!lobby || !lobby.sphereOfLife?.active || !levelProgress.isMaxLevel) return;
    if (!lobby.sphereOfLife.nearPlayer) {
      lobby.playerSpeechBubble = 'Fly closer to the Sphere of Life to reincarnate!';
      lobby.playerSpeechTimer = 2.6;
      return;
    }

    const sx = lobby.sphereOfLife.x;
    const sy = lobby.sphereOfLife.y;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const spd = 90 + Math.random() * 140;
      lobby.ambientParticles.push({
        x: sx,
        y: sy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 3.5 + Math.random() * 3,
        color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#34D399' : '#E879F9',
        alpha: 0.96,
        life: 0.9,
        maxLife: 0.9,
      });
    }
    lobby.sphereOfLife = undefined;
    lobby.playerIsMaxLevel = false;

    const reward = onReincarnate?.();
    soundFX.playChest();
    lobby.player.eatFlash = 0.85;
    lobby.playerSpeechBubble = reward
      ? `REINCARNATED! Unlocked ${reward.cosmetic.name}!`
      : 'REINCARNATED via Sphere of Life!';
    lobby.playerSpeechTimer = 4.5;
    pushPopupNotice({
      dragonId: 'sphere-reincarnate',
      dragonName: 'Sphere of Life · Reborn!',
      dragonColor: '#FDE047',
      text: reward
        ? reward.allOwnedBonus
          ? `Reincarnated to Lv.1 with +350 Bonus Scales & ${reward.cosmetic.name}!`
          : `Reincarnated to Lv.1 and unlocked ${reward.cosmetic.name}!`
        : 'Reincarnated to Level 1 with a new rare cosmetic!',
      isDm: false,
    });
  }, [levelProgress.isMaxLevel, onReincarnate, pushPopupNotice]);

  const triggerPlayerEmote = useCallback(
    (kind: 'wave' | 'heart' | 'flame' | 'dance' | 'gg' | 'roar') => {
      const lobby = lobbyRef.current;
      if (!lobby) return;
      const emoteMap: Record<typeof kind, { icon: string; bubble: string; color: string }> = {
        wave: { icon: '👋', bubble: 'Hey everyone!!', color: '#38BDF8' },
        heart: { icon: '❤️', bubble: '<3 love this courtyard', color: '#F472B6' },
        flame: { icon: '🔥', bubble: 'Watch the fire!!', color: '#F97316' },
        dance: { icon: '💃', bubble: '*vibing & dancing*', color: '#A78BFA' },
        gg: { icon: 'GG!', bubble: 'GG!! great runs today', color: '#34D399' },
        roar: { icon: '⚡', bubble: 'ROAAAR!! let’s fly!', color: '#FDE047' },
      };
      const meta = emoteMap[kind];
      lobby.player.activeEmote = meta.icon;
      lobby.player.activeEmoteTimer = kind === 'flame' ? 3.8 : 2.8;
      lobby.playerEmoteAction = {
        kind,
        timer: kind === 'flame' ? 3.8 : kind === 'dance' ? 2.2 : 1.5,
      };
      lobby.player.eatFlash = 0.35;
      lobby.playerSpeechBubble = meta.bubble;
      lobby.playerSpeechTimer = 2.6;

      if (kind === 'flame') {
        triggerLobbyFlameBurst(lobby);
        lobby.playerSpeechBubble = meta.bubble;
        lobby.playerSpeechTimer = 2.6;
      } else if (kind === 'roar') {
        triggerLobbyRoar(lobby, (amt) => {
          onAddScalesRef.current(amt);
        });
        lobby.playerSpeechBubble = meta.bubble;
        lobby.playerSpeechTimer = 2.6;
      } else {
        soundFX.playEmote();
      }

      // Burst particles around player
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        lobby.ambientParticles.push({
          x: lobby.player.x + Math.cos(ang) * 14,
          y: lobby.player.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * (75 + Math.random() * 55),
          vy: Math.sin(ang) * (75 + Math.random() * 55),
          r: 3 + Math.random() * 2,
          color: meta.color,
          alpha: 0.95,
          life: 0.8,
          maxLife: 0.8,
        });
      }

      // Nearby AI dragons react to your emote / Roar energy blast (zero credits!)
      for (const ai of lobby.aiDragons) {
        const dx = ai.x - lobby.player.x;
        const dy = ai.y - lobby.player.y;
        const d = Math.hypot(dx, dy);
        if (kind === 'roar' && d < 325) {
          let angDiff = Math.atan2(dy, dx) - lobby.player.angle;
          while (angDiff > Math.PI) angDiff -= Math.PI * 2;
          while (angDiff < -Math.PI) angDiff += Math.PI * 2;
          if (Math.abs(angDiff) <= 0.82 || d < 85) {
            const push = 42;
            ai.x += Math.cos(lobby.player.angle) * push;
            ai.y += Math.sin(lobby.player.angle) * push;
            ai.activeEmote = '⚡';
            ai.activeEmoteTimer = 2.4;
            ai.lobbyAction = 'spin';
            ai.lobbyActionTimer = 1.2;
            ai.speechBubble = Math.random() < 0.5 ? 'WHOA!! energy roar!!' : 'my scales almost blew off!!';
            ai.speechTimer = 3.2;
            continue;
          }
        }
        if (d < 340 && ai.archetype !== 'sleepy_afk') {
          ai.activeEmote =
            kind === 'heart' ? '❤️' : kind === 'flame' ? '🔥' : kind === 'gg' ? 'GG!' : '👋';
          ai.activeEmoteTimer = 2.5;
          if (Math.random() < 0.45 && !ai.speechBubble) {
            const reactLines =
              kind === 'dance'
                ? ['ayy dance party!!', 'wait u got moves lol']
                : kind === 'flame' || kind === 'roar'
                  ? ['sheesh nice fire!!', 'oooh fearless roar!']
                  : ['gg!!', `hey ${playerNameRef.current || 'Pip'}!!`, 'vibes!!'];
            ai.speechBubble = reactLines[Math.floor(Math.random() * reactLines.length)];
            ai.speechTimer = 3.2;
          }
          if (kind === 'dance') {
            ai.lobbyAction = 'dance';
            ai.lobbyActionTimer = 2.0;
          }
        }
      }
    },
    []
  );

  const triggerPlayerEvade = useCallback(() => {
    const lobby = lobbyRef.current;
    if (!lobby) return;
    const p = lobby.player;
    if ((p.evadeCooldown ?? 0) > 0) return;

    const evadeAngle = computeRandomOppositeEvadeAngle(
      p.x,
      p.y,
      p.angle,
      lobby.aiDragons
    );
    p.evadeCooldown = 2.2;
    p.evadeTimer = 0.24;
    p.evadeAngle = evadeAngle;
    p.angle = evadeAngle;
    p.targetAngle = evadeAngle;
    p.eatFlash = 0.22;
    soundFX.playEvade();
    onChallengeEventRef.current?.('use_evade', 1);

    for (let i = 0; i < 10; i++) {
      const ang = evadeAngle + Math.PI + (Math.random() - 0.5) * 1.1;
      lobby.ambientParticles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * (110 + Math.random() * 90),
        vy: Math.sin(ang) * (110 + Math.random() * 90),
        r: 3 + Math.random() * 2,
        color: '#A5F3FC',
        alpha: 0.9,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }, []);

  // Keyboard movement (WASD / Arrow keys) + Space boost + [Enter] zone + R/F/Q + Hold [E] Emoji Wheel
  useEffect(() => {
    const updateHoveredFromPointer = (clientX: number, clientY: number) => {
      const dx = clientX - window.innerWidth / 2;
      const dy = clientY - window.innerHeight / 2;
      const pick = getEmoteFromCursorOffset(dx, dy);
      hoveredEmoteRef.current = pick;
      setHoveredEmote(pick);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerScreenRef.current = { x: e.clientX, y: e.clientY };
      if (wheelOpenRef.current) {
        updateHoveredFromPointer(e.clientX, e.clientY);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (inPrisonRef.current || suppressHotkeysRef.current) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keysPressedRef.current.add(e.code);

      if (e.code === 'KeyE') {
        if (!e.repeat && !wheelOpenRef.current) {
          wheelOpenRef.current = true;
          setEmojiWheelOpen(true);
          updateHoveredFromPointer(pointerScreenRef.current.x, pointerScreenRef.current.y);
        }
        return;
      }

      if (e.code === 'KeyR' && !e.repeat) {
        const lobby = lobbyRef.current;
        if (lobby) {
          triggerLobbyRoar(lobby, (amt) => {
            onAddScales(amt);
          });
        }
        return;
      }
      if (e.code === 'KeyF' && !e.repeat) {
        const lobby = lobbyRef.current;
        if (lobby) {
          triggerLobbyFlameBurst(lobby);
        }
        return;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        const lobby = lobbyRef.current;
        if (lobby) {
          triggerLobbyTailStab(lobby);
        }
        return;
      }
      if (e.code === 'KeyQ' && !e.repeat) {
        triggerPlayerEvade();
        return;
      }

      if (e.code === 'Enter') {
        if (lobbyRef.current?.sphereOfLife?.active && lobbyRef.current.sphereOfLife.nearPlayer) {
          handleActivateSphere();
          return;
        }
        const z = lobbyRef.current?.nearbyZone;
        if (z) handleActivateZone(z);
      } else if (e.code === 'Digit1') {
        triggerPlayerEmote('wave');
      } else if (e.code === 'Digit2') {
        triggerPlayerEmote('heart');
      } else if (e.code === 'Digit3') {
        triggerPlayerEmote('flame');
      } else if (e.code === 'Digit4') {
        triggerPlayerEmote('dance');
      } else if (e.code === 'Digit5') {
        triggerPlayerEmote('gg');
      } else if (e.code === 'Digit6') {
        triggerPlayerEmote('roar');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
      if (e.code === 'KeyE' && wheelOpenRef.current) {
        const chosen = hoveredEmoteRef.current;
        wheelOpenRef.current = false;
        setEmojiWheelOpen(false);
        setHoveredEmote(null);
        hoveredEmoteRef.current = null;
        if (chosen) {
          triggerPlayerEmote(chosen);
        }
      }
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
      if (wheelOpenRef.current) {
        wheelOpenRef.current = false;
        setEmojiWheelOpen(false);
        setHoveredEmote(null);
        hoveredEmoteRef.current = null;
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleActivateSphere, handleActivateZone, triggerPlayerEmote, triggerPlayerEvade]);

  // Zero-credit Proximity Interactions: nearby AI dragons notice your dragon and react!
  useEffect(() => {
    const timer = window.setInterval(() => {
      const lobby = lobbyRef.current;
      if (!lobby) return;
      const now = Date.now();
      const px = lobby.player.x;
      const py = lobby.player.y;

      for (const ai of lobby.aiDragons) {
        if (ai.isTyping || ai.speechBubble) continue;
        const dist = Math.hypot(ai.x - px, ai.y - py);
        if (dist > 118) continue;
        const lastAt = lastProximityGreetRef.current[ai.id] || 0;
        if (now - lastAt < 32000) continue;

        lastProximityGreetRef.current[ai.id] = now;
        const isFriend = socialRecordsRef.current[ai.id]?.friendStatus === 'friends';
        const pName = playerNameRef.current || 'Pip';
        const greetings = isFriend
          ? [
              `yooo ${pName}!! fancy bumping into u here`,
              `bestie ${pName}!! wanna race or emote together?`,
              `ayyy ${pName}! love flying around Courtyard with u`,
            ]
          : ai.archetype === 'sleepy_afk'
            ? [
                `oh hey ${pName}... almost bumped right into me zzz`,
                `huh? oh sup ${pName} just floating around`,
              ]
            : ai.archetype === 'trash_talker'
              ? [
                  `yo ${pName} stepping into my airspace?! 1v1 me anytime`,
                  `watch the wings ${pName} lol unless ur challenging me`,
                ]
              : [
                  `hey ${pName}! click me anytime to DM or challenge`,
                  `ooh nice wings ${pName}! enjoying the 5 biomes?`,
                  `sup ${pName}! heading somewhere fun?`,
                ];
        const line = humanizeLobbyText(
          greetings[Math.floor(Math.random() * greetings.length)],
          ai.archetype,
          ai.id
        );
        ai.speechBubble = line;
        ai.speechTimer = 4.8;
        ai.lobbyAction = isFriend ? 'dance' : Math.random() < 0.5 ? 'spin' : 'showoff';
        ai.lobbyActionTimer = 2.6;
        pushPopupNotice({
          dragonId: ai.id,
          dragonName: ai.name,
          dragonColor: ai.palette.primary,
          text: line,
          isDm: false,
        });
        break;
      }
    }, 2400);

    return () => window.clearInterval(timer);
  }, [pushPopupNotice]);

  // Shared Courtyard simulation tick (runs identically for 3D WebGL & 2D Canvas!)
  const runCourtyardStep = useCallback(
    (dt: number, now: number, mouseWorldX: number, mouseWorldY: number) => {
      const lobby = lobbyRef.current;
      if (!lobby || inPrisonRef.current) return;
      if (suppressHotkeysRef.current) {
        keysPressedRef.current.clear();
      }

      const keys = keysPressedRef.current;
      let kx = 0;
      let ky = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;

      let hovered: string | null = null;
      for (const ai of lobby.aiDragons) {
        if (Math.hypot(mouseWorldX - ai.x, mouseWorldY - ai.y) <= ai.radius * 1.45) {
          hovered = ai.id;
          break;
        }
      }
      lobby.hoveredDragonId = hovered;

      stepLobbyWorld(
        lobby,
        dt,
        {
          keyDirX: kx,
          keyDirY: ky,
          fly: keys.has('Space'),
          boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
          cursorWorldX: mouseWorldX,
          cursorWorldY: mouseWorldY,
        },
        (earned) => {
          soundFX.playCoin();
          onAddScalesRef.current(earned);
          onAddXpRef.current(5);
          onChallengeEventRef.current?.('collect_scales', earned);
        }
      );

      const isMoving = lobby.player.speed > 25;
      passiveXpAccumRef.current += dt * (isMoving ? 1 : 0.45);
      if (passiveXpAccumRef.current >= 3.0) {
        passiveXpAccumRef.current -= 3.0;
        onAddXpRef.current(1);
      }

      if (now - lastUiSyncRef.current > 120) {
        lastUiSyncRef.current = now;
        setNearbyZone((prev) =>
          prev?.id === lobby.nearbyZone?.id ? prev : lobby.nearbyZone
        );

        if (lobby.currentBiome !== lastBiomeRef.current) {
          lastBiomeRef.current = lobby.currentBiome;
          const biomeSubs: Record<string, string> = {
            'Royal Courtyard': 'Central Hub & Fountain of Sparks',
            'Sunmeadow Grasslands': 'Lush Wildflower Meadows & Crown Tag Plains',
            'Emerald Whispering Hills': 'Stepped Green Hills, Waterfalls & Training Hall',
            'Skycrown High Mountains': 'Snow-Capped Alpine Peaks & Frostglide Slalom',
            'Redrock Grand Canyon': 'Towering Terracotta Mesas, Gorge & Lava Leap',
            'Sunfire Scorched Desert': 'Golden Dunes, Palm Oases & Coin Shower',
            'Ember Caldera': 'Volcanic Battle & Fireball Arenas',
            'Frostpeak Glade': 'Sky Ring & Cloud Sanctuary Trials',
            'Blossom Bazaar': 'Dressing Boutique & Dragon Scale Shop',
            'Starlight Crystal Ruins': 'Arcane Gem Rush Shrine & Elder Raid',
            'North Building Gateway': 'Dragon Training Academy & Flame Hopper (2D)',
            'East Building Gateway': 'Royal Egg Hatchery & Dragonet Playroom',
            'South Building Gateway': 'Cozy Hoard Lair & Wyrmhearth Tavern',
            'West Building Gateway': 'Royal Guard Armory & Arcane Sanctum',
            'North Outer Square': 'Northern Arcade Plaza & Lookouts',
            'East Outer Square': 'Eastern Nursery Gardens',
            'South Outer Square': 'Southern Cozy Terrace & Courtyard',
            'West Outer Square': 'Western Guard Parade & Sanctum Yard',
          };
          setBiomeBanner({
            name: lobby.currentBiome,
            sub: biomeSubs[lobby.currentBiome] || 'Grand Citadel Wilds',
          });
          if (biomeBannerTimerRef.current) {
            window.clearTimeout(biomeBannerTimerRef.current);
          }
          biomeBannerTimerRef.current = window.setTimeout(() => {
            setBiomeBanner(null);
          }, 2600);
        }

        if (!lobby.trackedTarget) {
          setTrackedInfo((prev) => (prev ? null : prev));
        }

        const nextLevel = lobby.bountyLevel;
        const nextTimer = Math.ceil(lobby.wantedTimer);
        setWantedInfo((prev) =>
          prev.level === nextLevel && prev.timer === nextTimer
            ? prev
            : { level: nextLevel, timer: nextTimer }
        );
        setGuardNotice((prev) =>
          prev === lobby.captureNotice ? prev : lobby.captureNotice
        );
        const nextPromptActive = Boolean(lobby.guardPromptActive);
        const nextFine = lobby.guardFineAmount ?? 15;
        const nextReason = lobby.guardPromptReason || 'Disturbing the peace in the Courtyard';
        if (nextPromptActive) {
          keysPressedRef.current.clear();
        }
        setGuardPrompt((prev) =>
          prev.active === nextPromptActive && prev.fine === nextFine && prev.reason === nextReason
            ? prev
            : { active: nextPromptActive, fine: nextFine, reason: nextReason }
        );
        const gState = lobby.guardState ?? 'idle';
        const gResp = Math.ceil(lobby.guardResponseTimer ?? 0);
        const gLeft = lobby.guards.length;
        const pHp = Math.ceil(lobby.player.hp ?? 120);
        const pMaxHp = Math.ceil(lobby.player.maxHp ?? 120);
        setGuardStatusInfo((prev) =>
          prev.state === gState &&
          prev.responseTimer === gResp &&
          prev.guardsLeft === gLeft &&
          prev.playerHp === pHp &&
          prev.playerMaxHp === pMaxHp
            ? prev
            : { state: gState, responseTimer: gResp, guardsLeft: gLeft, playerHp: pHp, playerMaxHp: pMaxHp }
        );
      }

      if (now - lastStatusSyncRef.current > 700) {
        lastStatusSyncRef.current = now;
        setAiRoster((prev) =>
          prev.map((d) => {
            const live = lobby.aiDragons.find((a) => a.id === d.id);
            return live && live.liveStatus !== d.liveStatus
              ? { ...d, liveStatus: live.liveStatus }
              : d;
          })
        );
      }

      const dpr = window.devicePixelRatio || 1;
      const mini = minimapCanvasRef.current;
      if (mini) {
        const mctx = mini.getContext('2d');
        const mSize = 112;
        if (mctx) {
          if (mini.width !== mSize * dpr || mini.height !== mSize * dpr) {
            mini.width = mSize * dpr;
            mini.height = mSize * dpr;
          }
          mctx.save();
          mctx.scale(dpr, dpr);
          renderPlazaMinimap(mctx, mSize, lobby);
          mctx.restore();
        }
      }

      const avatar = avatarCanvasRef.current;
      if (avatar) {
        const actx = avatar.getContext('2d');
        const aSize = 52;
        if (actx) {
          if (avatar.width !== aSize * dpr || avatar.height !== aSize * dpr) {
            avatar.width = aSize * dpr;
            avatar.height = aSize * dpr;
          }
          actx.save();
          actx.scale(dpr, dpr);
          actx.clearRect(0, 0, aSize, aSize);
          const avBg = actx.createRadialGradient(
            aSize / 2,
            aSize / 2,
            4,
            aSize / 2,
            aSize / 2,
            aSize * 0.72
          );
          avBg.addColorStop(0, '#1E293B');
          avBg.addColorStop(1, '#0F172A');
          actx.fillStyle = avBg;
          actx.fillRect(0, 0, aSize, aSize);
          drawCuteDragon(
            actx,
            {
              ...lobby.player,
              x: aSize / 2 + 1,
              y: aSize / 2 + 2,
              angle: -0.32,
              targetAngle: -0.32,
              radius: 13.5,
              isBoosting: false,
              eatFlash: 0,
            },
            lobby.time,
            true,
            'self'
          );
          actx.restore();
        }
      }
    },
    []
  );

  // Main Courtyard 60fps Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (canvas.width !== Math.floor(vw * dpr) || canvas.height !== Math.floor(vh * dpr)) {
        canvas.width = Math.floor(vw * dpr);
        canvas.height = Math.floor(vh * dpr);
      }

      const lobby = lobbyRef.current;
      if (lobby && !inPrisonRef.current) {
        const mouseWorldX = lobby.cameraX + (pointerScreenRef.current.x - vw / 2);
        const mouseWorldY = lobby.cameraY + (pointerScreenRef.current.y - vh / 2);
        runCourtyardStep(dt, now, mouseWorldX, mouseWorldY);
        ctx.save();
        ctx.scale(dpr, dpr);
        renderLobbyWorld(ctx, vw, vh, lobby);
        ctx.restore();
      }

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [runCourtyardStep]);

  // Autonomous Popup Messages + Length-Based Typing + Bot-to-Bot Challenge Acceptance!
  useEffect(() => {
    let cancelled = false;

    const applyBotMoveAction = (
      bot: LobbyAiDragon,
      lobbyAction?: LobbyAiDragon['lobbyAction'],
      targetZone?: LobbyZone['id'] | 'none'
    ) => {
      if (lobbyAction && lobbyAction !== 'none') {
        bot.lobbyAction = lobbyAction;
        bot.lobbyActionTimer = 3.6;
      }
      if (targetZone && targetZone !== 'none') {
        const z = LOBBY_ZONES.find((item) => item.id === targetZone);
        if (z) {
          const a = Math.random() * Math.PI * 2;
          bot.waypointX = z.x + Math.cos(a) * (z.radius + 55);
          bot.waypointY = z.y + Math.sin(a) * (z.radius + 55);
          bot.waitTimer = 0;
          bot.liveStatus = `Heading to ${z.title}`;
        }
      }
      recordBotMemory(bot.id, '', lobbyAction || targetZone || 'none');
    };

    const timer = window.setInterval(async () => {
      const lobby = lobbyRef.current;
      if (!lobby) return;
      try {
        const recentPlaza = messagesRef.current
          .filter((m) => m.channel === 'plaza')
          .slice(-6)
          .map((m) => ({ sender: m.senderName, text: m.text }));

        const currentSocial = socialRecordsRef.current;
        const res = await fetch('/api/dragon-chatter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerName: playerNameRef.current || 'Pip',
            dragons: lobby.aiDragons.map((d) => {
              const rec = currentSocial[d.id];
              return {
                id: d.id,
                name: d.name,
                archetype: d.archetype,
                personality: d.personality,
                mood: d.mood,
                favoriteGame: d.favoriteGame,
                tier: getDragonTier(d.radius),
                friendStatus: rec?.friendStatus || 'none',
                bestScore: rec?.bestScore ?? d.baseBestScore,
                winsAgainstPlayer: rec?.wins ?? 0,
                lossesAgainstPlayer: rec?.losses ?? 0,
                recentReplies: recentRepliesRef.current[d.id] || [],
                recentActions: recentActionsRef.current[d.id] || [],
                cosmeticsSummary: [d.cosmetics?.hat, d.cosmetics?.accessory, d.cosmetics?.trail]
                  .filter(Boolean)
                  .join(', '),
              };
            }),
            recentPlaza,
          }),
        });
        if (!res.ok || cancelled) return;

        const data = (await res.json()) as {
          dragonId: string;
          dragonName: string;
          text: string;
          targetChannel?: 'plaza' | 'dm';
          updatedMood?: string;
          action?: 'none' | 'send_friend_request';
          challengeGame?: MinigameId | 'none';
          lobbyAction?: LobbyAiDragon['lobbyAction'];
          targetZone?: LobbyZone['id'] | 'none';
        };

        const speaker = lobby.aiDragons.find((d) => d.id === data.dragonId);
        if (!speaker || !data.text) return;

        // Length-dependent typing speed!
        speaker.isTyping = true;
        if (data.targetChannel !== 'dm') {
          setTypingPlazaName(speaker.name);
        }

        const typingMs = computeTypingDelayMs(data.text, speaker.archetype);
        await new Promise((resolve) => setTimeout(resolve, typingMs));
        if (cancelled) return;

        speaker.isTyping = false;
        setTypingPlazaName(null);
        recordBotMemory(speaker.id, data.text, data.lobbyAction || 'none');

        if (data.updatedMood) {
          speaker.mood = data.updatedMood;
          setAiRoster((prev) =>
            prev.map((d) => (d.id === speaker.id ? { ...d, mood: data.updatedMood || d.mood } : d))
          );
        }
        applyBotMoveAction(speaker, data.lobbyAction, data.targetZone);

        const isDm = data.targetChannel === 'dm' || data.action === 'send_friend_request';
        const isIncomingFriend =
          data.action === 'send_friend_request' &&
          (socialRecordsRef.current[speaker.id]?.friendStatus || 'none') === 'none';

        if (isIncomingFriend) {
          onUpdateSocialRecord(speaker.id, (prev) => ({
            ...prev,
            friendStatus: 'pending_incoming',
          }));
        }

        const openChallenge =
          data.challengeGame && data.challengeGame !== 'none'
            ? (data.challengeGame as MinigameId)
            : null;

        speaker.speechBubble = isIncomingFriend
          ? 'Sent u a friend request!'
          : data.text;
        speaker.speechTimer = 7.2;

        // Show floating popup toast so off-screen Courtyard messages pop up clearly!
        pushPopupNotice({
          dragonId: speaker.id,
          dragonName: speaker.name,
          dragonColor: speaker.palette.primary,
          text: data.text,
          isDm,
          challengeGame: openChallenge,
        });

        setMessages((prev) => [
          ...prev.slice(-80),
          {
            id: `chatter-${Date.now()}-${Math.random()}`,
            channel: 'plaza',
            senderId: speaker.id,
            senderName: speaker.name,
            senderColor: speaker.palette.primary,
            text: data.text,
            timestamp: Date.now(),
            challengeType: openChallenge || 'none',
            friendAction: isIncomingFriend ? 'send_friend_request' : 'none',
          },
        ]);

        // If a bot asked for a game challenge, another bot can freely choose to accept!
        if (openChallenge && !cancelled) {
          const others = lobby.aiDragons.filter((d) => d.id !== speaker.id);
          const candidate = others[Math.floor(Math.random() * others.length)];
          if (candidate) {
            await new Promise((resolve) => setTimeout(resolve, 1400));
            if (cancelled) return;

            const replyRes = await fetch('/api/bot-challenge-reply', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                responder: {
                  id: candidate.id,
                  name: candidate.name,
                  archetype: candidate.archetype,
                  personality: candidate.personality,
                  mood: candidate.mood,
                  favoriteGame: candidate.favoriteGame,
                  tier: getDragonTier(candidate.radius),
                  recentReplies: recentRepliesRef.current[candidate.id] || [],
                },
                challengerName: speaker.name,
                game: getGameLabel(openChallenge),
                challengeText: data.text,
              }),
            });

            if (!replyRes.ok || cancelled) return;
            const botReply = (await replyRes.json()) as {
              responderId: string;
              responderName: string;
              accepted: boolean;
              reply: string;
              updatedMood?: string;
            };

            const responderBot = lobby.aiDragons.find((d) => d.id === botReply.responderId);
            if (!responderBot || !botReply.reply) return;

            responderBot.isTyping = true;
            setTypingPlazaName(responderBot.name);
            await new Promise((resolve) =>
              setTimeout(resolve, computeTypingDelayMs(botReply.reply, responderBot.archetype))
            );
            if (cancelled) return;

            responderBot.isTyping = false;
            setTypingPlazaName(null);
            recordBotMemory(responderBot.id, botReply.reply, botReply.accepted ? 'accept_bot_match' : 'none');

            responderBot.speechBubble = botReply.reply;
            responderBot.speechTimer = 6.8;
            if (botReply.updatedMood) responderBot.mood = botReply.updatedMood;

            setMessages((prev) => [
              ...prev.slice(-80),
              {
                id: `bot-chal-${Date.now()}-${Math.random()}`,
                channel: 'plaza',
                senderId: responderBot.id,
                senderName: responderBot.name,
                senderColor: responderBot.palette.primary,
                text: botReply.reply,
                timestamp: Date.now(),
              },
            ]);

            pushPopupNotice({
              dragonId: responderBot.id,
              dragonName: responderBot.name,
              dragonColor: responderBot.palette.primary,
              text: botReply.accepted
                ? `Accepted ${speaker.name}'s ${getGameLabel(openChallenge)} challenge: "${botReply.reply}"`
                : botReply.reply,
              isDm: false,
            });

            if (botReply.accepted) {
              const arenaZone = LOBBY_ZONES.find((z) => z.id === openChallenge);
              if (arenaZone) {
                speaker.waypointX = arenaZone.x - 45;
                speaker.waypointY = arenaZone.y;
                responderBot.waypointX = arenaZone.x + 45;
                responderBot.waypointY = arenaZone.y;
                speaker.waitTimer = 0;
                responderBot.waitTimer = 0;
                speaker.liveStatus = `1v1 vs ${responderBot.name}`;
                responderBot.liveStatus = `1v1 vs ${speaker.name}`;
              }

              // Resolve the Bot vs Bot match scores a few seconds later!
              window.setTimeout(() => {
                if (cancelled) return;
                const sScore = 220 + Math.floor(Math.random() * 680);
                const rScore = 220 + Math.floor(Math.random() * 680);
                const winName = sScore >= rScore ? speaker.name : responderBot.name;
                speaker.liveStatus = 'Back in Courtyard';
                responderBot.liveStatus = 'Back in Courtyard';
                onUpdateSocialRecord(speaker.id, (prev) => ({
                  ...prev,
                  bestScore: Math.max(prev.bestScore, sScore),
                }));
                onUpdateSocialRecord(responderBot.id, (prev) => ({
                  ...prev,
                  bestScore: Math.max(prev.bestScore, rScore),
                }));
                pushPopupNotice({
                  dragonId: sScore >= rScore ? speaker.id : responderBot.id,
                  dragonName: `${speaker.name} vs ${responderBot.name}`,
                  dragonColor: '#FBBF24',
                  text: `${getGameLabel(openChallenge)} result: ${winName} won (${sScore} - ${rScore})!`,
                  isDm: false,
                });
                setMessages((prev) => [
                  ...prev.slice(-80),
                  {
                    id: `world-res-${Date.now()}-${Math.random()}`,
                    channel: 'plaza',
                    senderId: 'world',
                    senderName: 'Courtyard Match',
                    senderColor: '#FBBF24',
                    text: `${winName} defeated ${sScore >= rScore ? responderBot.name : speaker.name} in ${getGameLabel(openChallenge)} (${sScore}–${rScore})`,
                    timestamp: Date.now(),
                  },
                ]);
              }, 5500);
            }
          }
        }
      } catch {
        // Silent for ambient popup chatter
      }
    }, 10500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [onUpdateSocialRecord, pushPopupNotice, recordBotMemory]);

  useEffect(() => {
    if (plazaScrollRef.current) {
      plazaScrollRef.current.scrollTop = plazaScrollRef.current.scrollHeight;
    }
  }, [messages, plazaChatOpen]);

  const callDragonAi = async (
    targetDragon: LobbyAiDragon,
    text: string,
    channel: 'dm' | 'plaza',
    options?: {
      challengeRequest?: { type: MinigameId | 'custom'; label: string } | null;
      friendRequest?: boolean;
      pendingChallengeId?: string;
    }
  ) => {
    setSendingTo(targetDragon.id);
    setChatError(null);
    const lobby = lobbyRef.current;
    const rec = socialRecords[targetDragon.id];

    try {
      const channelId = channel === 'plaza' ? 'plaza' : targetDragon.id;
      const history = messages
        .filter((m) => m.channel === channelId)
        .slice(-8)
        .map((m) => ({ sender: m.senderName, text: m.text }));

      const res = await fetch('/api/dragon-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dragon: {
            id: targetDragon.id,
            name: targetDragon.name,
            archetype: targetDragon.archetype,
            personality: targetDragon.personality,
            mood: targetDragon.mood,
            favoriteGame: targetDragon.favoriteGame,
            tier: getDragonTier(targetDragon.radius),
            friendStatus: rec?.friendStatus || 'none',
            bestScore: rec?.bestScore ?? targetDragon.baseBestScore,
            winsAgainstPlayer: rec?.wins ?? 0,
            lossesAgainstPlayer: rec?.losses ?? 0,
            recentReplies: recentRepliesRef.current[targetDragon.id] || [],
            recentActions: recentActionsRef.current[targetDragon.id] || [],
            cosmeticsSummary: [
              targetDragon.cosmetics?.hat,
              targetDragon.cosmetics?.accessory,
              targetDragon.cosmetics?.trail,
            ]
              .filter(Boolean)
              .join(', '),
          },
          playerName: playerName || 'Pip',
          playerScales: scales,
          playerCosmetics: [
            playerCosmetics.hat,
            playerCosmetics.accessory,
            playerCosmetics.trail,
          ]
            .filter(Boolean)
            .join(', '),
          message: text,
          challengeRequest: options?.challengeRequest || null,
          friendRequest: options?.friendRequest || false,
          channel,
          history,
          nearbyContext: lobbyRef.current?.nearbyZone
            ? `Near ${lobbyRef.current.nearbyZone.title} (${lobbyRef.current.nearbyZone.biome})`
            : 'Exploring Dragon Courtyard',
        }),
      });

      const rawText = await res.text();
      let payload: any = {};
      try {
        payload = rawText ? JSON.parse(rawText) : {};
      } catch {
        payload = {};
      }
      if (!res.ok) {
        throw new Error(payload.error || `Server error (${res.status})`);
      }

      const data = payload as DragonChatApiResponse;
      const aiInWorld = lobby?.aiDragons.find((d) => d.id === targetDragon.id) || null;

      // Apply physical reaction immediately or after typing
      if (aiInWorld) {
        aiInWorld.mood = data.updatedMood || aiInWorld.mood;
        if (data.lobbyAction && data.lobbyAction !== 'none') {
          aiInWorld.lobbyAction = data.lobbyAction;
          aiInWorld.lobbyActionTimer = 3.6;
        }
        if (data.targetZone && data.targetZone !== 'none') {
          const z = LOBBY_ZONES.find((item) => item.id === data.targetZone);
          if (z) {
            aiInWorld.waypointX = z.x + 50;
            aiInWorld.waypointY = z.y + 30;
            aiInWorld.waitTimer = 0;
          }
        }
      }

      setAiRoster((prev) =>
        prev.map((d) =>
          d.id === targetDragon.id ? { ...d, mood: data.updatedMood || d.mood } : d
        )
      );

      // If bot freely chose NOT to respond right now, honor free will!
      if (!data.shouldRespond || !data.reply) {
        if (options?.pendingChallengeId) {
          onSetActiveChallenge({
            id: options.pendingChallengeId,
            dragonId: targetDragon.id,
            dragonName: targetDragon.name,
            dragonColor: targetDragon.palette.primary,
            type: options.challengeRequest?.type || 'custom',
            label: options.challengeRequest?.label || 'Challenge',
            status: 'declined',
            rivalStatusText: `Ignored / Busy (${data.updatedMood || targetDragon.mood})`,
            playerScore: 0,
            rivalScore: rec?.lastScore ?? targetDragon.baseBestScore,
            updatedAt: Date.now(),
          });
        }
        return;
      }

      // Length-dependent typing speed!
      if (aiInWorld) aiInWorld.isTyping = true;
      await new Promise((resolve) =>
        setTimeout(resolve, computeTypingDelayMs(data.reply, targetDragon.archetype))
      );

      if (aiInWorld) {
        aiInWorld.isTyping = false;
        aiInWorld.speechBubble = data.reply;
        aiInWorld.speechTimer = 7.2;
      }
      recordBotMemory(targetDragon.id, data.reply, data.lobbyAction);

      let friendAction: ChatMessage['friendAction'] = 'none';
      if (data.friendDecision === 'accept') {
        friendAction = 'accept_friend';
        soundFX.playGem();
        onUpdateSocialRecord(targetDragon.id, (prev) => ({
          ...prev,
          friendStatus: 'friends',
        }));
      } else if (data.friendDecision === 'decline') {
        friendAction = 'decline_friend';
        onUpdateSocialRecord(targetDragon.id, (prev) => ({
          ...prev,
          friendStatus: 'none',
        }));
      }

      const challengeType =
        options?.challengeRequest?.type ??
        (data.challengeType !== 'none' ? data.challengeType : null);

      if (challengeType && (data.decision === 'accept' || data.decision === 'deny')) {
        const accepted = data.decision === 'accept';
        const gameLabel =
          options?.challengeRequest?.label || getGameLabel(challengeType);

        onSetActiveChallenge({
          id: options?.pendingChallengeId || `chal-${Date.now()}`,
          dragonId: targetDragon.id,
          dragonName: targetDragon.name,
          dragonColor: targetDragon.palette.primary,
          type: challengeType,
          label: gameLabel,
          status: accepted ? 'accepted' : 'declined',
          rivalStatusText: accepted
            ? challengeType === 'custom'
              ? 'Accepted Dare · Doing it in Courtyard!'
              : `Accepted · Ready for ${gameLabel}`
            : `Declined (${data.updatedMood || targetDragon.mood})`,
          playerScore: 0,
          rivalScore: rec?.lastScore ?? targetDragon.baseBestScore,
          updatedAt: Date.now(),
        });
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}-${Math.random()}`,
        channel: channelId,
        senderId: targetDragon.id,
        senderName: targetDragon.name,
        senderColor: targetDragon.palette.primary,
        text: data.reply,
        timestamp: Date.now(),
        decision: data.decision,
        challengeType: data.challengeType,
        friendAction,
      };

      setMessages((prev) => [...prev.slice(-80), aiMsg]);

      pushPopupNotice({
        dragonId: targetDragon.id,
        dragonName: targetDragon.name,
        dragonColor: targetDragon.palette.primary,
        text: data.reply,
        isDm: channel === 'dm',
        challengeGame:
          data.decision === 'accept' &&
          challengeType &&
          challengeType !== 'custom'
            ? (challengeType as MinigameId)
            : null,
      });
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Unable to reach AI dragon.';
      setChatError(errText);
      if (options?.pendingChallengeId) {
        onSetActiveChallenge(null);
      }
    } finally {
      if (lobby) {
        const aiInWorld = lobby.aiDragons.find((d) => d.id === targetDragon.id);
        if (aiInWorld) aiInWorld.isTyping = false;
      }
      setSendingTo(null);
    }
  };

  // Player shouts in Courtyard chat: only displays popup speech bubble (NO forced AI responder!)
  const handleSendPlazaMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = plazaInput.trim();
    if (!trimmed) return;
    setPlazaInput('');

    const playerMsg: ChatMessage = {
      id: `pl-${Date.now()}`,
      channel: 'plaza',
      senderId: 'player',
      senderName: playerName || 'Pip',
      senderColor: playerPalette.primary,
      text: trimmed,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev.slice(-80), playerMsg]);

    if (lobbyRef.current) {
      lobbyRef.current.playerSpeechBubble = trimmed;
      lobbyRef.current.playerSpeechTimer = 4.8;
    }
  };

  const selectedDragon = aiRoster.find((d) => d.id === selectedDragonId) || null;

  const handleSendChallenge = async (
    targetDragon: LobbyAiDragon,
    type: MinigameId | 'custom',
    customLabel?: string
  ) => {
    const label = type === 'custom' ? customLabel || 'A custom Courtyard dare!' : getGameLabel(type);
    const promptText =
      type === 'custom'
        ? `Challenge/Dare: "${label}"`
        : `I challenge you to ${label}! Do you accept?`;

    const chalId = `chal-${Date.now()}`;
    const rec = socialRecords[targetDragon.id];
    onSetActiveChallenge({
      id: chalId,
      dragonId: targetDragon.id,
      dragonName: targetDragon.name,
      dragonColor: targetDragon.palette.primary,
      type,
      label,
      status: 'pending',
      rivalStatusText: 'Reading your challenge...',
      playerScore: 0,
      rivalScore: rec?.lastScore ?? targetDragon.baseBestScore,
      updatedAt: Date.now(),
    });

    const playerMsg: ChatMessage = {
      id: `chal-pl-${Date.now()}`,
      channel: targetDragon.id,
      senderId: 'player',
      senderName: playerName || 'Pip',
      senderColor: playerPalette.primary,
      text: promptText,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev.slice(-80), playerMsg]);

    setShowCustomChallengeBox(false);
    setCustomChallengeText('');
    onAddXp(6);
    await callDragonAi(targetDragon, promptText, 'dm', {
      challengeRequest: { type, label },
      pendingChallengeId: chalId,
    });
  };

  const handleSendFriendRequest = async (dragon: LobbyAiDragon) => {
    const rec = socialRecords[dragon.id];
    const status = rec?.friendStatus || 'none';

    if (status === 'friends') {
      onUpdateSocialRecord(dragon.id, (prev) => ({ ...prev, friendStatus: 'none' }));
      return;
    }
    if (status === 'pending_incoming') {
      soundFX.playGem();
      onUpdateSocialRecord(dragon.id, (prev) => ({ ...prev, friendStatus: 'friends' }));
      setMessages((prev) => [
        ...prev.slice(-80),
        {
          id: `fr-acc-${Date.now()}`,
          channel: dragon.id,
          senderId: 'player',
          senderName: playerName || 'Pip',
          senderColor: playerPalette.primary,
          text: 'Accepted your friend request!',
          timestamp: Date.now(),
          friendAction: 'accept_friend',
        },
      ]);
      return;
    }
    if (status === 'pending_outgoing') return;

    onUpdateSocialRecord(dragon.id, (prev) => ({
      ...prev,
      friendStatus: 'pending_outgoing',
    }));

    const promptText = 'Sent you a friend request! Wanna be friends in Dragon Courtyard?';
    setMessages((prev) => [
      ...prev.slice(-80),
      {
        id: `fr-req-${Date.now()}`,
        channel: dragon.id,
        senderId: 'player',
        senderName: playerName || 'Pip',
        senderColor: playerPalette.primary,
        text: promptText,
        timestamp: Date.now(),
      },
    ]);

    setSelectedDragonId(dragon.id);
    await callDragonAi(dragon, promptText, 'dm', { friendRequest: true });
  };

  const handleAcceptIncomingFriend = (dragonId: string) => {
    soundFX.playGem();
    onUpdateSocialRecord(dragonId, (prev) => ({ ...prev, friendStatus: 'friends' }));
  };

  const handleDeclineIncomingFriend = (dragonId: string) => {
    onUpdateSocialRecord(dragonId, (prev) => ({ ...prev, friendStatus: 'none' }));
  };

  const handleWorldClick = useCallback(
    (wx: number, wy: number) => {
      const lobby = lobbyRef.current;
      if (!lobby) return;
      if (
        lobby.sphereOfLife?.active &&
        Math.hypot(wx - lobby.sphereOfLife.x, wy - lobby.sphereOfLife.y) <=
          lobby.sphereOfLife.radius * 2.1
      ) {
        handleActivateSphere();
        return;
      }
      for (const ai of lobby.aiDragons) {
        if (Math.hypot(wx - ai.x, wy - ai.y) <= ai.radius * 1.45) {
          setSelectedDragonId(ai.id);
          setChatError(null);
          return;
        }
      }
      for (const z of LOBBY_ZONES) {
        if (Math.hypot(wx - z.x, wy - z.y) <= z.radius) {
          handleActivateZone(z);
          return;
        }
      }
    },
    [handleActivateSphere, handleActivateZone]
  );

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const lobby = lobbyRef.current;
    if (!lobby) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const wx = lobby.cameraX + (e.clientX - vw / 2);
    const wy = lobby.cameraY + (e.clientY - vh / 2);
    handleWorldClick(wx, wy);
  };

  const handleToggleTrackDragon = useCallback((ai: LobbyAiDragon) => {
    const lobby = lobbyRef.current;
    if (!lobby) return;
    const isSame =
      lobby.trackedTarget?.kind === 'dragon' && lobby.trackedTarget.id === ai.id;
    if (isSame) {
      lobby.trackedTarget = null;
      setTrackedInfo(null);
    } else {
      lobby.trackedTarget = { kind: 'dragon', id: ai.id };
      setTrackedInfo({ kind: 'dragon', id: ai.id, label: ai.name });
    }
  }, []);

  const handleMinimapClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const lobby = lobbyRef.current;
    if (!lobby) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = CITADEL_WORLD_MIN + ((e.clientX - rect.left) / rect.width) * CITADEL_WORLD_SPAN;
    const wy = CITADEL_WORLD_MIN + ((e.clientY - rect.top) / rect.height) * CITADEL_WORLD_SPAN;

    let bestZone: LobbyZone | null = null;
    let bestZDist = 1400;
    for (const z of LOBBY_ZONES) {
      const d = Math.hypot(z.x - wx, z.y - wy);
      if (d < bestZDist) {
        bestZDist = d;
        bestZone = z;
      }
    }

    let bestAi: LobbyAiDragon | null = null;
    let bestAiDist = 900;
    for (const ai of lobby.aiDragons) {
      const d = Math.hypot(ai.x - wx, ai.y - wy);
      if (d < bestAiDist) {
        bestAiDist = d;
        bestAi = ai;
      }
    }

    if (bestAi && bestAiDist < bestZDist * 0.75) {
      lobby.trackedTarget = { kind: 'dragon', id: bestAi.id };
      setTrackedInfo({ kind: 'dragon', id: bestAi.id, label: bestAi.name });
    } else if (bestZone) {
      lobby.trackedTarget = { kind: 'zone', id: bestZone.id };
      setTrackedInfo({ kind: 'zone', id: bestZone.id, label: bestZone.title });
    } else {
      lobby.trackedTarget = null;
      setTrackedInfo(null);
    }
  }, []);

  const plazaMessages = messages.filter((m) => m.channel === 'plaza');

  const friendsList = aiRoster.filter(
    (ai) => socialRecords[ai.id]?.friendStatus === 'friends'
  );
  const incomingRequests = aiRoster.filter(
    (ai) => socialRecords[ai.id]?.friendStatus === 'pending_incoming'
  );

  const selectedRecord = selectedDragon ? socialRecords[selectedDragon.id] : null;
  const challengeRivalDragon = activeChallenge
    ? aiRoster.find((d) => d.id === activeChallenge.dragonId) || null
    : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => {
          pointerScreenRef.current = { x: e.clientX, y: e.clientY };
        }}
        onClick={handleCanvasClick}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {/* Top Navigation & Courtyard Header */}
      <header className="fixed top-4 left-4 right-4 z-10 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        {/* Online RPG Character Portrait Frame + Level/EXP + Dressing Room & Scale Shop */}
        <div className="pointer-events-auto flex items-center gap-3.5 bg-slate-950/92 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-slate-100 shadow-lg">
          <button
            type="button"
            onClick={onOpenDressingRoom}
            title="Open Dressing Room"
            className="relative w-[52px] h-[52px] rounded-lg overflow-hidden border border-amber-400/55 bg-slate-900 shrink-0 cursor-pointer hover:border-amber-300 transition-colors"
          >
            <canvas ref={avatarCanvasRef} className="w-[52px] h-[52px] block" />
          </button>

          <div className="min-w-[185px]">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span className="text-amber-300 truncate">
                {playerName || 'Pip'} · {getDragonTier(levelProgress.courtyardRadius)}
              </span>
              <span className="font-mono-num text-amber-200 shrink-0">
                Lv. {levelProgress.level}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-300 mt-0.5">
              <span className="font-mono-num font-bold text-emerald-300">
                {scales.toLocaleString()} Scales
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>
                Best{' '}
                <span className="font-mono-num font-semibold text-slate-100">
                  {bestBattleScore.toLocaleString()}
                </span>
              </span>
              {accountUsername && (
                <>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    title="Manage signed-in account"
                    className="font-semibold text-sky-300 hover:text-sky-200 cursor-pointer truncate max-w-[110px]"
                  >
                    @{accountUsername}
                  </button>
                </>
              )}
            </div>
            <div className="mt-1.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5 font-mono-num">
                <span>EXP</span>
                <span>
                  {levelProgress.currentLevelXp.toLocaleString()} /{' '}
                  {levelProgress.nextLevelXp.toLocaleString()}
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-[width] duration-300"
                  style={{ width: `${levelProgress.progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenDressingRoom}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-pink-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shirt className="w-3.5 h-3.5 text-pink-300" />
              Dressing
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-300" />
              Shop
            </button>
            <button
              type="button"
              onClick={onOpenDailyChallenges}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ListChecks className="w-3.5 h-3.5 text-amber-300" />
              Quests
              {dailyChallengesClaimable > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-emerald-400 text-slate-950 font-mono-num text-[10px] font-bold">
                  {dailyChallengesClaimable}
                </span>
              )}
            </button>
            {onOpenAccount && (
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5 text-sky-300" />
                Account
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Minigame Quick Launch + All Minigames Menu */}
        <div className="pointer-events-auto relative flex items-center gap-2 bg-slate-950/88 backdrop-blur-md border border-slate-700/80 rounded-xl p-1.5 shadow-lg">
          <button
            type="button"
            onClick={() => onLaunchMinigame('battle', null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Swords className="w-3.5 h-3.5" />
            Battle Mode
          </button>
          <button
            type="button"
            onClick={() => setGamesMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-sky-300" />
            Minigames ({MINIGAME_META.length})
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {gamesMenuOpen && (
            <div className="absolute right-0 top-12 w-72 max-h-[70vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl p-2 shadow-2xl space-y-1 z-30">
              {MINIGAME_META.map((mg) => (
                <button
                  key={mg.id}
                  type="button"
                  onClick={() => {
                    setGamesMenuOpen(false);
                    onLaunchMinigame(mg.id, null);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-slate-800 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {mg.id === 'battle' && <Swords className="w-4 h-4 text-amber-300" />}
                    {mg.id === 'fireball' && <Flame className="w-4 h-4 text-orange-400" />}
                    {mg.id === 'lavaleap' && <Flame className="w-4 h-4 text-red-400" />}
                    {mg.id === 'rings' && <Wind className="w-4 h-4 text-sky-400" />}
                    {mg.id === 'cloudseek' && <Cloud className="w-4 h-4 text-blue-300" />}
                    {mg.id === 'frostglide' && <Snowflake className="w-4 h-4 text-cyan-300" />}
                    {mg.id === 'coins' && <Sparkles className="w-4 h-4 text-emerald-400" />}
                    {mg.id === 'crowntag' && <Crown className="w-4 h-4 text-amber-400" />}
                    {mg.id === 'gemrush' && <Gem className="w-4 h-4 text-violet-400" />}
                    {mg.id === 'elderboss' && <Skull className="w-4 h-4 text-fuchsia-400" />}
                    {mg.id === 'flamehopper' && <Flame className="w-4 h-4 text-amber-400" />}
                    <div>
                      <div className={`text-xs font-bold ${mg.colorClass}`}>{mg.label}</div>
                      <div className="text-[10px] text-slate-400">{mg.biome}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-300">Play →</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Courtyard Floating Popup Messages (AI Dragons' Popups!) */}
      {popupNotices.length > 0 && (
        <div className="fixed top-20 right-4 z-10 flex flex-col gap-2 w-[310px] max-w-[calc(100vw-2rem)] pointer-events-none">
          {popupNotices.map((pop) => (
            <div
              key={pop.id}
              className="pointer-events-auto bg-slate-950/92 backdrop-blur-md border border-slate-700/90 rounded-xl px-3.5 py-2.5 text-slate-100 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: pop.dragonColor }}
                  />
                  <span className="text-xs font-bold text-slate-100 truncate">
                    {pop.dragonName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPopupNotices((prev) => prev.filter((item) => item.id !== pop.id))
                  }
                  className="text-slate-400 hover:text-slate-100 cursor-pointer"
                  aria-label="Dismiss popup"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-200 leading-snug">{pop.text}</p>
              {pop.challengeGame && (
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const rival =
                        aiRoster.find((d) => d.id === pop.dragonId) || null;
                      onLaunchMinigame(pop.challengeGame!, rival);
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Accept {getGameLabel(pop.challengeGame)}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Always-Visible Active Challenge Status & Score Tracker */}
      {activeChallenge && (
        <div className="fixed top-20 left-4 z-10 w-[330px] sm:w-[365px] max-w-[calc(100vw-2rem)] pointer-events-auto">
          <div className="bg-slate-950/90 backdrop-blur-md border border-amber-400/55 rounded-xl px-3.5 py-2.5 text-slate-100 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeChallenge.dragonColor }}
                />
                <span className="text-xs font-bold text-slate-100 truncate">
                  {activeChallenge.dragonName}
                </span>
                <span className="text-[11px] text-amber-300 truncate">
                  · {activeChallenge.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSetActiveChallenge(null)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
                aria-label="Clear challenge banner"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-1.5 flex items-center justify-between gap-3 text-xs">
              <span
                className={`font-medium truncate ${
                  activeChallenge.status === 'accepted' || activeChallenge.winner === 'player'
                    ? 'text-emerald-300'
                    : activeChallenge.status === 'declined' || activeChallenge.winner === 'rival'
                      ? 'text-rose-300'
                      : 'text-amber-200'
                }`}
              >
                {activeChallenge.rivalStatusText}
              </span>
              <span className="font-mono-num text-xs font-bold text-slate-100 shrink-0">
                You {activeChallenge.playerScore.toLocaleString()} · Rival{' '}
                {activeChallenge.rivalScore.toLocaleString()}
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2">
              {(activeChallenge.status === 'accepted' ||
                activeChallenge.status === 'completed') &&
                activeChallenge.type !== 'custom' &&
                challengeRivalDragon && (
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchMinigame(
                        activeChallenge.type as MinigameId,
                        challengeRivalDragon
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    {activeChallenge.status === 'completed' ? 'Rematch Now' : 'Launch Match'}
                  </button>
                )}
              <button
                type="button"
                onClick={() => setSelectedDragonId(activeChallenge.dragonId)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium cursor-pointer"
              >
                Inspect Dragon
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wanted Status & Guard Citation Notice */}
      {(wantedInfo.level > 0 || guardNotice || guardStatusInfo.state === 'hostile') && !inPrison && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none max-w-lg w-[92vw]">
          {guardStatusInfo.state === 'hostile' ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-red-950/94 border border-red-500/80 shadow-lg text-xs text-red-100">
              <Swords className="w-3.5 h-3.5 text-red-300 shrink-0" />
              <span className="font-bold text-red-300">
                GUARD BATTLE · {guardStatusInfo.guardsLeft} left
              </span>
              <span className="font-mono-num text-red-100">
                HP {guardStatusInfo.playerHp}/{guardStatusInfo.playerMaxHp}
              </span>
              <span className="text-red-200/80 hidden sm:inline">
                · Win = Safe · Lose = Prison
              </span>
            </div>
          ) : wantedInfo.level > 0 ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-950/92 border border-amber-400/75 shadow-lg text-xs text-amber-100">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-bold text-amber-300">
                WANTED Lv.{wantedInfo.level}
              </span>
              {guardStatusInfo.state === 'dispatching' ? (
                <span className="font-mono-num text-amber-200">
                  Guards arriving in {guardStatusInfo.responseTimer}s…
                </span>
              ) : (
                <>
                  <span className="font-mono-num text-amber-200/90">{wantedInfo.timer}s</span>
                  <span className="text-amber-100/80 hidden sm:inline">
                    · Caught = Pay Fine or Fight
                  </span>
                </>
              )}
            </div>
          ) : null}
          {guardNotice && (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/92 border border-slate-600/80 shadow-lg text-xs text-slate-100 text-center">
              <Shield className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span>{guardNotice}</span>
            </div>
          )}
        </div>
      )}

      {/* Royal Guard Confrontation Popup: Pay Fine vs Decline & Fight */}
      {guardPrompt.active && !inPrison && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-slate-950/96 border-2 border-amber-400/80 p-5 shadow-2xl text-slate-100">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-300 shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-base text-amber-300 leading-tight">
                  Royal Guard Halt!
                </div>
                <div className="text-[11px] text-slate-400">
                  {guardPrompt.reason}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed mb-4">
              The Royal Guards caught up to you and demand a{' '}
              <strong className="text-amber-300 font-mono-num">
                {guardPrompt.fine} Scales
              </strong>{' '}
              fine. Pay to clear your name, or decline and fight them off—if you defeat all guards, you&apos;re safe; if you lose, you go to Dragon Prison.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const lobby = lobbyRef.current;
                  if (lobby) resolveGuardPromptPayFine(lobby);
                  setGuardPrompt((p) => ({ ...p, active: false }));
                  keysPressedRef.current.clear();
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
              >
                Pay Fine (-{guardPrompt.fine})
              </button>
              <button
                type="button"
                onClick={() => {
                  const lobby = lobbyRef.current;
                  if (lobby) resolveGuardPromptDecline(lobby);
                  setGuardPrompt((p) => ({ ...p, active: false }));
                  keysPressedRef.current.clear();
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer transition-colors"
              >
                Decline &amp; Fight
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinematic MMO Zone Discovery Banner */}
      {biomeBanner && !nearbyZone && wantedInfo.level === 0 && !guardNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-10 pointer-events-none text-center">
          <div className="bg-slate-950/88 backdrop-blur-md border border-slate-700/80 rounded-xl px-5 py-2 shadow-xl">
            <div className="font-display text-sm font-bold text-amber-300">
              {biomeBanner.name}
            </div>
            <div className="text-[11px] text-slate-300">{biomeBanner.sub}</div>
          </div>
        </div>
      )}

      {/* Nearby Building / Minigame Entrance Prompt */}
      {nearbyZone && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-10 pointer-events-auto">
          <button
            type="button"
            onClick={() => handleActivateZone(nearbyZone)}
            className={`flex items-center gap-3 px-5 py-2.5 rounded-xl bg-slate-950/92 border text-slate-100 shadow-xl transition-transform cursor-pointer ${
              nearbyZone.id === 'fountain' && fountainClaimedToday
                ? 'border-slate-600/80 text-slate-300'
                : 'hover:bg-slate-900 border-amber-400/75 hover:scale-105'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor:
                  nearbyZone.id === 'fountain' && fountainClaimedToday
                    ? '#64748B'
                    : nearbyZone.accentColor,
              }}
            />
            <span className="text-xs font-semibold">
              {nearbyZone.id === 'fountain'
                ? fountainClaimedToday
                  ? 'Fountain of Sparks · Claimed Today'
                  : 'Scoop Daily Fountain Scales (+10)'
                : `Enter ${nearbyZone.title}`}
            </span>
            <span
              className={`text-[11px] font-mono-num ${
                nearbyZone.id === 'fountain' && fountainClaimedToday
                  ? 'text-slate-400'
                  : 'text-amber-300'
              }`}
            >
              {nearbyZone.id === 'fountain' && fountainClaimedToday
                ? 'Resets Tomorrow'
                : '[Enter / Click]'}
            </span>
          </button>
        </div>
      )}

      {/* Bottom-Center: Interactive Wayfinder Radar Minimap + WASD & Hold-E Controls */}
      <div className="hidden lg:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-10 flex-col items-center gap-2">
        {trackedInfo && (
          <div className="flex items-center gap-2 bg-slate-950/90 border border-sky-400/50 rounded-lg px-2.5 py-1 text-[11px] text-sky-200 shadow-lg">
            <Navigation className="w-3 h-3 text-sky-300 shrink-0" />
            <span className="truncate max-w-[160px]">Guiding to {trackedInfo.label}</span>
            <button
              type="button"
              onClick={() => {
                if (lobbyRef.current) lobbyRef.current.trackedTarget = null;
                setTrackedInfo(null);
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Clear wayfinder"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2.5">
          <div className="bg-slate-950/92 border border-slate-700/80 rounded-xl p-1.5 shadow-xl">
            <canvas
              ref={minimapCanvasRef}
              onClick={handleMinimapClick}
              title="Click any arena or dragon dot to guide your flight"
              className="w-[112px] h-[112px] rounded-lg block cursor-pointer"
            />
            <div className="mt-1 text-center text-[10px] text-slate-300 font-medium">
              {nearbyZone ? nearbyZone.biome : 'Click Map to Guide'}
            </div>
          </div>

          <div className="bg-slate-950/92 border border-slate-700/80 rounded-xl px-3 py-2 shadow-xl flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-200 font-medium whitespace-nowrap">
              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num text-[10px] text-amber-300">
                WASD
              </span>
              <span>Move</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num text-[10px] text-sky-300">
                Space
              </span>
              <span>Fly</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num text-[10px] text-indigo-300">
                Shift
              </span>
              <span>Boost</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num text-[10px] text-cyan-300">
                Q
              </span>
              <span>Dodge</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num text-[10px] text-emerald-300">
                C
              </span>
              <span>Stab</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-200 font-medium whitespace-nowrap">
              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num text-[10px] text-yellow-300">
                R
              </span>
              <span>Roar</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num text-[10px] text-orange-300">
                F
              </span>
              <span>Fire</span>
              <button
                type="button"
                onClick={() => {
                  setEmojiWheelOpen((prev) => !prev);
                  setHoveredEmote(null);
                }}
                className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700/90 hover:border-amber-400/60 text-[10px] font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Smile className="w-3 h-3 text-amber-300 shrink-0" />
                Hold [E]
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Left: Courtyard Speech & Popup Feed */}
      <div className="fixed bottom-4 left-4 z-10 w-[330px] sm:w-[360px] max-w-[calc(100vw-2rem)]">
        <div className="bg-slate-950/92 border border-slate-700/80 rounded-xl shadow-xl overflow-hidden text-slate-100">
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <MessageCircle className="w-3.5 h-3.5" />
              Courtyard Popups ({plazaMessages.length})
            </span>
            <button
              type="button"
              onClick={() => setPlazaChatOpen((o) => !o)}
              className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              {plazaChatOpen ? 'Minimize' : 'Open'}
            </button>
          </div>

          {plazaChatOpen && (
            <>
              <div
                ref={plazaScrollRef}
                className="h-36 overflow-y-auto px-3 py-2 space-y-2 text-xs"
              >
                {plazaMessages.map((m) => (
                  <div key={m.id} className="leading-snug">
                    <span
                      className="font-semibold mr-1.5"
                      style={{ color: m.senderColor }}
                    >
                      {m.senderName}:
                    </span>
                    <span className="text-slate-200">{m.text}</span>
                    {m.challengeType && m.challengeType !== 'none' && m.challengeType !== 'custom' && (
                      <button
                        type="button"
                        onClick={() => {
                          const rival = aiRoster.find((d) => d.id === m.senderId) || null;
                          onLaunchMinigame(m.challengeType as MinigameId, rival);
                        }}
                        className="ml-2 px-1.5 py-0.5 rounded bg-emerald-400/20 hover:bg-emerald-400/35 text-emerald-300 text-[10px] font-bold cursor-pointer"
                      >
                        Join {getGameLabel(m.challengeType)}
                      </button>
                    )}
                  </div>
                ))}
                {typingPlazaName && (
                  <div className="text-[11px] text-slate-400 italic">
                    {typingPlazaName} is typing...
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSendPlazaMessage}
                className="flex items-center gap-1.5 p-2 border-t border-slate-800 bg-slate-900/60"
              >
                <input
                  type="text"
                  value={plazaInput}
                  onChange={(e) => setPlazaInput(e.target.value)}
                  placeholder="Pop up a speech bubble..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={!plazaInput.trim()}
                  className="p-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 cursor-pointer"
                  aria-label="Say in Courtyard"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Bottom-Right: Players / Friends Roster OR Direct Message & 6-Game Challenge Card */}
      <div className="fixed bottom-4 right-4 z-10 w-[335px] sm:w-[375px] max-w-[calc(100vw-2rem)]">
        {selectedDragon ? (
          <div className="bg-slate-950/92 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl overflow-hidden text-slate-100">
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800 bg-slate-900/80 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                  style={{ backgroundColor: selectedDragon.palette.primary }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100 truncate">
                    <span className="truncate">{selectedDragon.name}</span>
                    {selectedRecord?.friendStatus === 'friends' && (
                      <Star className="w-3.5 h-3.5 text-emerald-300 fill-emerald-300 shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {selectedDragon.liveStatus} · {selectedDragon.mood}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleTrackDragon(selectedDragon)}
                  title="Guide Wayfinder Arrow to this dragon"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    trackedInfo?.kind === 'dragon' && trackedInfo.id === selectedDragon.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700'
                  }`}
                >
                  <Navigation className="w-3 h-3" />
                  Locate
                </button>
                <button
                  type="button"
                  disabled={
                    sendingTo !== null ||
                    selectedRecord?.friendStatus === 'pending_outgoing'
                  }
                  onClick={() => handleSendFriendRequest(selectedDragon)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    selectedRecord?.friendStatus === 'friends'
                      ? 'bg-emerald-400/20 border border-emerald-400/50 text-emerald-200 hover:bg-rose-500/20 hover:text-rose-200'
                      : selectedRecord?.friendStatus === 'pending_incoming'
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : selectedRecord?.friendStatus === 'pending_outgoing'
                          ? 'bg-slate-800 text-slate-400 border border-slate-700'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600'
                  }`}
                >
                  {selectedRecord?.friendStatus === 'friends' ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      Friends
                    </>
                  ) : selectedRecord?.friendStatus === 'pending_incoming' ? (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      Accept
                    </>
                  ) : selectedRecord?.friendStatus === 'pending_outgoing' ? (
                    <>Requested...</>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      Add Friend
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDragonId(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 cursor-pointer"
                  aria-label="Close chat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-3.5 py-2 bg-slate-900/40 border-b border-slate-800/80 text-[11px] flex items-center justify-between gap-2">
              <span className="text-slate-300 truncate">
                Lv.{selectedDragon.level ?? 10} · {selectedDragon.titleTag || 'Courtyard Dragon'}
              </span>
              <span className="font-mono-num text-amber-200 font-semibold shrink-0">
                Best {(selectedRecord?.bestScore ?? selectedDragon.baseBestScore).toLocaleString()} ·{' '}
                {selectedRecord?.losses ?? 0}W-{selectedRecord?.wins ?? 0}L
              </span>
            </div>

            {/* Challenge All 6 Minigames or Custom Dare */}
            <div className="px-3 py-2 border-b border-slate-800 flex flex-wrap gap-1.5">
              {MINIGAME_META.map((mg) => (
                <button
                  key={mg.id}
                  type="button"
                  disabled={sendingTo !== null}
                  onClick={() => handleSendChallenge(selectedDragon, mg.id)}
                  className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                >
                  <span className={mg.colorClass}>1v1 {mg.shortLabel}</span>
                </button>
              ))}
              <button
                type="button"
                disabled={sendingTo !== null}
                onClick={() => setShowCustomChallengeBox((v) => !v)}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-medium cursor-pointer"
              >
                Dare...
              </button>
            </div>

            {showCustomChallengeBox && (
              <div className="px-3 py-2 bg-slate-900/70 border-b border-slate-800 flex gap-1.5">
                <input
                  type="text"
                  value={customChallengeText}
                  onChange={(e) => setCustomChallengeText(e.target.value)}
                  placeholder="Challenge them to anything..."
                  className="flex-1 min-w-0 px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  disabled={!customChallengeText.trim() || sendingTo !== null}
                  onClick={() =>
                    handleSendChallenge(selectedDragon, 'custom', customChallengeText.trim())
                  }
                  className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-45"
                >
                  Dare
                </button>
              </div>
            )}

            <div className="px-3.5 py-2.5 space-y-2 text-xs">
              {selectedRecord?.friendStatus === 'pending_incoming' && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-amber-400/10 border border-amber-400/40">
                  <span className="text-[11px] font-semibold text-amber-200">
                    Sent you a friend request!
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAcceptIncomingFriend(selectedDragon.id)}
                      className="px-2 py-0.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[10px] font-bold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeclineIncomingFriend(selectedDragon.id)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {sendingTo === selectedDragon.id ? (
                <div className="text-[11px] text-amber-200 italic">
                  {selectedDragon.name} is reacting...
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 leading-snug">
                  Challenge {selectedDragon.name} to any of the {MINIGAME_META.length} minigames or send a Courtyard dare! Responses appear as Courtyard popups.
                </p>
              )}

              {chatError && (
                <div className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-800/70 rounded px-2 py-1">
                  {chatError}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-slate-950/88 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-xl p-3 text-slate-100">
            <div className="flex items-center gap-1.5 pb-2.5 mb-2.5 border-b border-slate-800">
              <button
                type="button"
                onClick={() => setRosterTab('players')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  rosterTab === 'players'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Online ({aiRoster.length + 1})
              </button>
              <button
                type="button"
                onClick={() => setRosterTab('friends')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  rosterTab === 'friends'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Friends ({friendsList.length})
                {incomingRequests.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                )}
              </button>
            </div>

            {rosterTab === 'players' ? (
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                {aiRoster.map((ai) => {
                  const rec = socialRecords[ai.id];
                  const isFriend = rec?.friendStatus === 'friends';
                  const isIncoming = rec?.friendStatus === 'pending_incoming';
                  const isTracked = trackedInfo?.kind === 'dragon' && trackedInfo.id === ai.id;
                  return (
                    <div
                      key={ai.id}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors bg-slate-900/80 border-slate-800 hover:border-slate-600"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDragonId(ai.id);
                          setChatError(null);
                        }}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ai.palette.primary }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 text-xs font-semibold text-slate-100 truncate">
                            {isFriend && (
                              <Star className="w-3 h-3 text-emerald-300 fill-emerald-300 shrink-0" />
                            )}
                            <span className="font-mono-num text-[10px] text-amber-300 shrink-0">
                              Lv.{ai.level ?? 10}
                            </span>
                            <span className="truncate">{ai.name}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {ai.liveStatus}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="font-mono-num text-[11px] font-semibold text-amber-200 mr-0.5">
                          {(rec?.bestScore ?? ai.baseBestScore).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleTrackDragon(ai)}
                          title={isTracked ? 'Stop guiding' : 'Locate in Courtyard'}
                          className={`p-1 rounded-md cursor-pointer transition-colors ${
                            isTracked
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-sky-300'
                          }`}
                        >
                          <Navigation className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={sendingTo !== null || rec?.friendStatus === 'pending_outgoing'}
                          onClick={() => handleSendFriendRequest(ai)}
                          className={`p-1 rounded-md text-[10px] cursor-pointer ${
                            isFriend
                              ? 'bg-emerald-400/20 text-emerald-300'
                              : isIncoming
                                ? 'bg-amber-400 text-slate-950 font-bold px-1.5'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                          }`}
                          title={isFriend ? 'Friends (click to remove)' : 'Add Friend'}
                        >
                          {isFriend ? (
                            <UserCheck className="w-3.5 h-3.5" />
                          ) : isIncoming ? (
                            'Accept'
                          ) : (
                            <UserPlus className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                {incomingRequests.length > 0 && (
                  <div className="space-y-1 pb-2 border-b border-slate-800">
                    <div className="text-[10px] font-semibold text-amber-300">
                      Incoming Friend Requests ({incomingRequests.length})
                    </div>
                    {incomingRequests.map((ai) => (
                      <div
                        key={`req-${ai.id}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-400/10 border border-amber-400/40"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: ai.palette.primary }}
                          />
                          <span className="text-xs font-semibold truncate">{ai.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAcceptIncomingFriend(ai.id)}
                            className="px-2 py-0.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[10px] font-bold cursor-pointer"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeclineIncomingFriend(ai.id)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] cursor-pointer"
                          >
                            Deny
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {friendsList.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400">
                    No dragon friends yet! Switch to <span className="text-amber-300 font-semibold">Players</span> or click any dragon to add friends.
                  </div>
                ) : (
                  friendsList.map((ai) => {
                    const rec = socialRecords[ai.id];
                    return (
                      <div
                        key={`fr-${ai.id}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-900/85 border border-emerald-500/30"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: ai.palette.primary }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-100 truncate">
                              {ai.name}
                            </div>
                            <div className="text-[10px] text-emerald-300 truncate">
                              Online · {ai.liveStatus}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono-num">
                              Best {(rec?.bestScore ?? ai.baseBestScore).toLocaleString()} ·{' '}
                              {rec?.losses ?? 0}W-{rec?.wins ?? 0}L vs U
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedDragonId(ai.id)}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-[10px] font-semibold cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSendChallenge(
                                ai,
                                ai.favoriteGame === 'Battle Mode'
                                  ? 'battle'
                                  : ai.favoriteGame === 'Fireball Blitz'
                                    ? 'fireball'
                                    : ai.favoriteGame === 'Cloud Hide & Seek'
                                      ? 'cloudseek'
                                      : ai.favoriteGame === 'Gem Rush'
                                        ? 'gemrush'
                                        : ai.favoriteGame === 'Coin Shower'
                                          ? 'coins'
                                          : ai.favoriteGame === 'Lava Leap'
                                            ? 'lavaleap'
                                            : ai.favoriteGame === 'Frostglide Slalom'
                                              ? 'frostglide'
                                              : ai.favoriteGame === 'Elder Siege Raid'
                                                ? 'elderboss'
                                                : ai.favoriteGame === 'Crown Tag Frenzy'
                                                  ? 'crowntag'
                                                  : ai.favoriteGame === 'The Flame Hopper'
                                                    ? 'flamehopper'
                                                    : 'rings'
                              )
                            }
                            className="px-2 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-bold cursor-pointer"
                          >
                            1v1
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <EmojiWheel
        open={emojiWheelOpen && !inPrison}
        hoveredEmote={hoveredEmote}
        onSelectEmote={(kind) => {
          wheelOpenRef.current = false;
          setEmojiWheelOpen(false);
          setHoveredEmote(null);
          hoveredEmoteRef.current = null;
          triggerPlayerEmote(kind);
        }}
      />

      {inPrison && (
        <DragonPrisonView
          playerName={playerName}
          playerPalette={playerPalette}
          playerPattern={playerPattern}
          customSprite={customSprite}
          customEyesOverlay={customEyesOverlay}
          customAccentColor={customAccentColor}
          playerCosmetics={playerCosmetics}
          scales={scales}
          finePaid={prisonFinePaid}
          onPayBail={(cost) => {
            onAddScales(-cost);
          }}
          onRelease={() => {
            const lobby = lobbyRef.current;
            if (lobby) {
              lobby.player.x = PLAZA_WIDTH * 0.5;
              lobby.player.y = PLAZA_HEIGHT * 0.5 + 185;
              lobby.player.speed = 0;
              lobby.player.hp = lobby.player.maxHp ?? 120;
              lobby.bountyLevel = 0;
              lobby.wantedTimer = 0;
              lobby.hadGuardBattle = false;
              lobby.guardHitGraceTimer = 3.0;
              lobby.guardState = 'idle';
              lobby.guardPromptActive = false;
              lobby.guardResponseTimer = 0;
              lobby.guards = createInitialLobbyGuards();
              lobby.captureNotice = 'Released from Dragon Prison! Your record is clean.';
              lobby.captureNoticeTimer = 4.5;
              lobby.playerSpeechBubble = 'Free at last!! Back in the Royal Courtyard!';
              lobby.playerSpeechTimer = 3.8;
            }
            keysPressedRef.current.clear();
            setGuardPrompt({ active: false, fine: 15, reason: '' });
            setWantedInfo({ level: 0, timer: 0 });
            setInPrison(false);
          }}
        />
      )}
    </div>
  );
};
