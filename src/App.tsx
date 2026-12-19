import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { DressingRoomModal } from './components/DressingRoomModal';
import {
  EMOTE_WHEEL_OPTIONS,
  EmojiWheel,
  EmoteKind,
  getEmoteFromCursorOffset,
} from './components/EmojiWheel';
import { GameOverModal } from './components/GameOverModal';
import { HomeCenterView } from './components/HomeCenterView';
import { HudOverlay } from './components/HudOverlay';
import { CloudSeekGame } from './components/minigames/CloudSeekGame';
import { CoinShowerGame } from './components/minigames/CoinShowerGame';
import { FireballBlitzGame } from './components/minigames/FireballBlitzGame';
import { GemRushGame } from './components/minigames/GemRushGame';
import { SkyRingDash } from './components/minigames/SkyRingDash';
import { LavaLeapGame } from './components/minigames/LavaLeapGame';
import { FrostglideGame } from './components/minigames/FrostglideGame';
import { ElderBossGame } from './components/minigames/ElderBossGame';
import { CrownTagGame } from './components/minigames/CrownTagGame';
import { FlameHopperGame } from './components/minigames/FlameHopperGame';
import { PauseModal } from './components/PauseModal';
import { ShopModal } from './components/ShopModal';
import { CozyHomeModal } from './components/CozyHomeModal';
import { HatcheryModal } from './components/HatcheryModal';
import { PlayroomModal } from './components/PlayroomModal';
import { TrainingModal } from './components/TrainingModal';
import { ArmoryModal } from './components/ArmoryModal';
import { AlchemistModal } from './components/AlchemistModal';
import { TavernModal } from './components/TavernModal';
import { DailyChallengesModal } from './components/DailyChallengesModal';
import {
  advanceDailyChallenge,
  createDailyChallengesForDay,
  DAILY_ALL_CLEAR_BONUS,
  getLocalDayKey,
  normalizeDailyChallenges,
} from './game/dailyChallenges';
import {
  CozyHomeConfig,
  DEFAULT_COZY_CONFIG,
  normalizeCozyHomeConfig,
} from './game/cozyHomeConfig';
import {
  COSMETIC_CATALOG,
  CosmeticItemDef,
  DRAGON_PALETTES,
  getDragonLevelProgress,
  getDragonTier,
  SHOP_PALETTES,
} from './game/constants';
import { dataUrlToSpriteCanvas } from './game/customSprite';
import {
  BattleBoostConfig,
  buildGameSummary,
  computeLeaderboard,
  createInitialSimulation,
  SimulationState,
  stepSimulation,
  triggerBattleEmote,
  triggerBattleEvade,
  triggerBattleTailStab,
} from './game/engine';
import { createInitialSocialRecords } from './game/lobbyData';
import { renderGameWorld } from './game/renderer';
import { generateKingdomWorld, KingdomWorld } from './game/worldGen';
import {
  ActiveChallenge,
  AppScreen,
  ArenaFeedItem,
  CosmeticSlot,
  DailyChallengeEvent,
  DailyChallengesState,
  DragonCosmeticId,
  DragonCustomizationMode,
  DragonPalette,
  DragonPatternId,
  DragonSocialRecord,
  DragonTierName,
  GameState,
  GameSummary,
  LeaderboardEntry,
  LobbyAiDragon,
  MatchBoostId,
  MinigameId,
  RivalTelemetry,
  ShopInventoryState,
} from './types/game';
import { soundFX } from './utils/sound';

interface StoredPlayerConfig {
  name: string;
  paletteId: string;
  patternId: DragonPatternId;
  mode: DragonCustomizationMode;
  customDrawingDataUrl: string;
  customEyesOverlay: boolean;
}

interface AccountGameDataPayload {
  playerConfig: StoredPlayerConfig;
  scales: number;
  totalXp: number;
  shopInventory: ShopInventoryState;
  socialRecords: Record<string, DragonSocialRecord>;
  dailyChallenges: DailyChallengesState;
  bestScore: number;
  cozyHomeConfig: CozyHomeConfig;
  fountainLastClaimDate: string | null;
  flameHopperBest: number;
}

const DEFAULT_PLAYER_CONFIG: StoredPlayerConfig = {
  name: 'Pip',
  paletteId: DRAGON_PALETTES[0].id,
  patternId: 'classic',
  mode: 'preset',
  customDrawingDataUrl: '',
  customEyesOverlay: true,
};

const DEFAULT_SHOP_INVENTORY: ShopInventoryState = {
  ownedCosmetics: [],
  ownedPalettes: [],
  equippedCosmetics: {
    hat: null,
    accessory: null,
    trail: null,
  },
  boostCharges: {
    boost_turbo: 0,
    boost_magnet: 0,
    boost_shield: 0,
    boost_feast: 0,
    boost_crown: 0,
  },
  swiftWingLevel: 0,
  scaleCharmLevel: 0,
  staminaCoreLevel: 0,
};

const ALL_PALETTES: DragonPalette[] = [...DRAGON_PALETTES, ...SHOP_PALETTES];

const MINIGAME_LABELS: Record<MinigameId, string> = {
  battle: 'Battle Mode',
  rings: 'Sky Ring Dash',
  coins: 'Coin Shower Frenzy',
  fireball: 'Fireball Target Blitz',
  cloudseek: 'Cloud Hide & Seek',
  gemrush: 'Gem Rush Relay',
  lavaleap: 'Lava Leap Survival',
  frostglide: 'Frostglide Slalom',
  elderboss: 'Elder Siege Raid',
  crowntag: 'Crown Tag Frenzy',
  flamehopper: 'The Flame Hopper (2D)',
};

export default function App() {
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [accountUsername, setAccountUsername] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [isSavingAccount, setIsSavingAccount] = useState<boolean>(false);
  const isHydratingAccountRef = useRef<boolean>(false);
  const saveTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<AppScreen>('HOME_CENTER');
  const [activeModal, setActiveModal] = useState<
    | 'none'
    | 'dressing'
    | 'shop'
    | 'cozy'
    | 'hatchery'
    | 'playroom'
    | 'training'
    | 'armory'
    | 'alchemist'
    | 'tavern'
    | 'daily'
    | 'account'
  >('none');
  const [dailyChallenges, setDailyChallenges] = useState<DailyChallengesState>(() =>
    createDailyChallengesForDay(getLocalDayKey())
  );
  const [battleState, setBattleState] = useState<GameState>('PLAYING');
  const [activeRival, setActiveRival] = useState<LobbyAiDragon | null>(null);
  const [socialRecords, setSocialRecords] = useState<Record<string, DragonSocialRecord>>(() =>
    createInitialSocialRecords()
  );
  const [activeChallenge, setActiveChallenge] = useState<ActiveChallenge | null>(null);
  const [isSimulationMode, setIsSimulationMode] = useState<boolean>(false);

  const [playerName, setPlayerName] = useState<string>(DEFAULT_PLAYER_CONFIG.name);
  const [customizationMode, setCustomizationMode] = useState<DragonCustomizationMode>(
    DEFAULT_PLAYER_CONFIG.mode
  );
  const [selectedPalette, setSelectedPalette] = useState<DragonPalette>(DRAGON_PALETTES[0]);
  const [selectedPattern, setSelectedPattern] = useState<DragonPatternId>(
    DEFAULT_PLAYER_CONFIG.patternId
  );
  const [customDrawingDataUrl, setCustomDrawingDataUrl] = useState<string>('');
  const [customEyesOverlay, setCustomEyesOverlay] = useState<boolean>(true);
  const [customSpriteCanvas, setCustomSpriteCanvas] = useState<HTMLCanvasElement | null>(null);
  const [customAccentColor, setCustomAccentColor] = useState<string>('#34D399');

  const [scales, setScales] = useState<number>(120);
  const [totalXp, setTotalXp] = useState<number>(0);
  const levelProgress = getDragonLevelProgress(totalXp);
  const [shopInventory, setShopInventory] = useState<ShopInventoryState>(DEFAULT_SHOP_INVENTORY);
  const [bestScore, setBestScore] = useState<number>(0);
  const bestScoreRef = useRef<number>(bestScore);
  bestScoreRef.current = bestScore;
  const [cozyHomeConfig, setCozyHomeConfig] = useState<CozyHomeConfig>(() => ({
    ...DEFAULT_COZY_CONFIG,
    slots: [...DEFAULT_COZY_CONFIG.slots],
  }));
  const [fountainLastClaimDate, setFountainLastClaimDate] = useState<string | null>(null);
  const [flameHopperBest, setFlameHopperBest] = useState<number>(0);
  const [lastBattleScales, setLastBattleScales] = useState<number>(0);
  const [lastBattleXp, setLastBattleXp] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [hudData, setHudData] = useState<{
    score: number;
    tier: DragonTierName;
    radius: number;
    stamina: number;
    hp: number;
    maxHp: number;
    roarCooldown: number;
    tailStabCooldown: number;
    evadeCooldown: number;
    comboCount: number;
    comboMultiplier: number;
    isHiddenInCloud: boolean;
    top10: LeaderboardEntry[];
    playerRank: number;
    totalDragons: number;
    rivalTelemetry: RivalTelemetry | null;
    arenaFeed: ArenaFeedItem[];
  }>({
    score: 0,
    tier: 'Hatchling',
    radius: 20,
    stamina: 100,
    hp: 100,
    maxHp: 100,
    roarCooldown: 0,
    tailStabCooldown: 0,
    evadeCooldown: 0,
    comboCount: 0,
    comboMultiplier: 1,
    isHiddenInCloud: false,
    top10: [],
    playerRank: 1,
    totalDragons: 23,
    rivalTelemetry: null,
    arenaFeed: [],
  });

  const [summary, setSummary] = useState<GameSummary | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<KingdomWorld | null>(null);
  const simRef = useRef<SimulationState | null>(null);
  const screenRef = useRef<AppScreen>(screen);
  screenRef.current = screen;
  const battleStateRef = useRef<GameState>(battleState);
  battleStateRef.current = battleState;

  const pointerScreenRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 400,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 300,
  });
  const boostMouseRef = useRef<boolean>(false);
  const battleKeysRef = useRef<Set<string>>(new Set());
  const [battleWheelOpen, setBattleWheelOpen] = useState<boolean>(false);
  const [battleHoveredEmote, setBattleHoveredEmote] = useState<EmoteKind | null>(null);
  const battleWheelOpenRef = useRef<boolean>(false);
  battleWheelOpenRef.current = battleWheelOpen;
  const battleHoveredEmoteRef = useRef<EmoteKind | null>(null);
  battleHoveredEmoteRef.current = battleHoveredEmote;
  const lastBattleHudSyncRef = useRef<number>(0);
  const passiveBattleXpRef = useRef<number>(0);

  // Restore saved custom sprite canvas
  useEffect(() => {
    if (!customDrawingDataUrl) {
      setCustomSpriteCanvas(null);
      return;
    }
    let active = true;
    dataUrlToSpriteCanvas(customDrawingDataUrl).then(({ canvas, hasContent, accentColor }) => {
      if (!active) return;
      setCustomSpriteCanvas(hasContent ? canvas : null);
      setCustomAccentColor(accentColor);
    });
    return () => {
      active = false;
    };
  }, [customDrawingDataUrl]);

  const hydrateFromAccountData = useCallback((username: string, rawData: AccountGameDataPayload) => {
    isHydratingAccountRef.current = true;
    const cfg = rawData.playerConfig || DEFAULT_PLAYER_CONFIG;
    const palette =
      ALL_PALETTES.find((p) => p.id === cfg.paletteId) || DRAGON_PALETTES[0];

    setPlayerName(cfg.name || username || 'Pip');
    setCustomizationMode(cfg.mode === 'custom' ? 'custom' : 'preset');
    setSelectedPalette(palette);
    setSelectedPattern(cfg.patternId || 'classic');
    setCustomDrawingDataUrl(cfg.customDrawingDataUrl || '');
    setCustomEyesOverlay(typeof cfg.customEyesOverlay === 'boolean' ? cfg.customEyesOverlay : true);
    setScales(Math.max(0, Number(rawData.scales) || 0));
    setTotalXp(Math.max(0, Number(rawData.totalXp) || 0));
    setShopInventory(rawData.shopInventory || DEFAULT_SHOP_INVENTORY);
    setSocialRecords(rawData.socialRecords || createInitialSocialRecords());
    setDailyChallenges(normalizeDailyChallenges(rawData.dailyChallenges));
    setBestScore(Math.max(0, Number(rawData.bestScore) || 0));
    setCozyHomeConfig(normalizeCozyHomeConfig(rawData.cozyHomeConfig));
    setFountainLastClaimDate(rawData.fountainLastClaimDate || null);
    setFlameHopperBest(Math.max(0, Number(rawData.flameHopperBest) || 0));
    setActiveChallenge(null);
    setActiveRival(null);
    setAccountUsername(username);
    setActiveModal('none');
    setScreen('HOME_CENTER');

    window.setTimeout(() => {
      isHydratingAccountRef.current = false;
    }, 60);
  }, []);

  const resetToLoggedOutDefaults = useCallback(() => {
    isHydratingAccountRef.current = true;
    setAccountUsername(null);
    setPlayerName(DEFAULT_PLAYER_CONFIG.name);
    setCustomizationMode(DEFAULT_PLAYER_CONFIG.mode);
    setSelectedPalette(DRAGON_PALETTES[0]);
    setSelectedPattern(DEFAULT_PLAYER_CONFIG.patternId);
    setCustomDrawingDataUrl('');
    setCustomEyesOverlay(true);
    setScales(120);
    setTotalXp(0);
    setShopInventory(DEFAULT_SHOP_INVENTORY);
    setSocialRecords(createInitialSocialRecords());
    setDailyChallenges(createDailyChallengesForDay(getLocalDayKey()));
    setBestScore(0);
    setCozyHomeConfig({ ...DEFAULT_COZY_CONFIG, slots: [...DEFAULT_COZY_CONFIG.slots] });
    setFountainLastClaimDate(null);
    setFlameHopperBest(0);
    setActiveChallenge(null);
    setActiveRival(null);
    setLastSavedAt(null);
    setActiveModal('none');
    setScreen('HOME_CENTER');
    window.setTimeout(() => {
      isHydratingAccountRef.current = false;
    }, 60);
  }, []);

  const buildAccountPayload = useCallback((): AccountGameDataPayload => ({
    playerConfig: {
      name: playerName,
      paletteId: selectedPalette.id,
      patternId: selectedPattern,
      mode: customizationMode,
      customDrawingDataUrl,
      customEyesOverlay,
    },
    scales,
    totalXp,
    shopInventory,
    socialRecords,
    dailyChallenges,
    bestScore,
    cozyHomeConfig,
    fountainLastClaimDate,
    flameHopperBest,
  }), [
    playerName,
    selectedPalette,
    selectedPattern,
    customizationMode,
    customDrawingDataUrl,
    customEyesOverlay,
    scales,
    totalXp,
    shopInventory,
    socialRecords,
    dailyChallenges,
    bestScore,
    cozyHomeConfig,
    fountainLastClaimDate,
    flameHopperBest,
  ]);

  const payloadRef = useRef<AccountGameDataPayload>(buildAccountPayload());
  payloadRef.current = buildAccountPayload();
  const accountUsernameRef = useRef<string | null>(accountUsername);
  accountUsernameRef.current = accountUsername;

  const saveAccountToServer = useCallback(async (overridePayload?: AccountGameDataPayload) => {
    if (!accountUsernameRef.current) return;
    setIsSavingAccount(true);
    try {
      const res = await fetch('/api/account/save', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'DragonCourtyard',
        },
        body: JSON.stringify({ gameData: overridePayload || payloadRef.current }),
      });
      if (res.ok) {
        const body = (await res.json()) as { savedAt?: number };
        setLastSavedAt(body.savedAt || Date.now());
      }
    } catch {
      // ignore transient network errors
    } finally {
      setIsSavingAccount(false);
    }
  }, []);

  // Restore signed-in session from server cookie on initial load or page refresh
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          authenticated: boolean;
          username?: string;
          updatedAt?: number;
          gameData?: AccountGameDataPayload;
        };
      })
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data.username && data.gameData) {
          hydrateFromAccountData(data.username, data.gameData);
          setLastSavedAt(data.updatedAt || Date.now());
        }
      })
      .catch(() => {
        // leave unauthenticated so sign-in modal shows
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, [hydrateFromAccountData]);

  // Debounced automatic server persistence whenever any account game state changes
  useEffect(() => {
    if (!accountUsername || isHydratingAccountRef.current) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    const snapshot = buildAccountPayload();
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void saveAccountToServer(snapshot);
    }, 200);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [accountUsername, buildAccountPayload, saveAccountToServer]);

  // Flush save if user switches tab, refreshes, or closes the tab/window
  useEffect(() => {
    const flushOnExit = () => {
      if (!accountUsernameRef.current) return;
      try {
        fetch('/api/account/save', {
          method: 'POST',
          credentials: 'include',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'DragonCourtyard',
          },
          body: JSON.stringify({ gameData: payloadRef.current }),
        });
      } catch {
        // ignore exit flush errors
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushOnExit();
      }
    };
    window.addEventListener('pagehide', flushOnExit);
    window.addEventListener('beforeunload', flushOnExit);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushOnExit);
      window.removeEventListener('beforeunload', flushOnExit);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const parseJsonSafe = async <T,>(res: Response): Promise<T> => {
    const raw = await res.text();
    try {
      return (raw ? JSON.parse(raw) : {}) as T;
    } catch {
      return {} as T;
    }
  };

  const handleSignIn = useCallback(
    async (username: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'DragonCourtyard',
        },
        body: JSON.stringify({ username, password }),
      });
      const data = await parseJsonSafe<{
        username?: string;
        gameData?: AccountGameDataPayload;
        error?: string;
      }>(res);
      if (!res.ok || !data.username || !data.gameData) {
        throw new Error(data.error || `Unable to sign in (${res.status}).`);
      }
      hydrateFromAccountData(data.username, data.gameData);
      setLastSavedAt(Date.now());
      soundFX.playGem();
    },
    [hydrateFromAccountData]
  );

  const handleSignUp = useCallback(
    async (username: string, password: string) => {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'DragonCourtyard',
        },
        body: JSON.stringify({ username, password }),
      });
      const data = await parseJsonSafe<{
        username?: string;
        gameData?: AccountGameDataPayload;
        error?: string;
      }>(res);
      if (!res.ok || !data.username || !data.gameData) {
        throw new Error(data.error || `Unable to create account (${res.status}).`);
      }
      hydrateFromAccountData(data.username, data.gameData);
      setLastSavedAt(Date.now());
      soundFX.playChest();
    },
    [hydrateFromAccountData]
  );

  const handleSignOut = useCallback(async () => {
    await saveAccountToServer();
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'DragonCourtyard',
      },
    });
    resetToLoggedOutDefaults();
  }, [saveAccountToServer, resetToLoggedOutDefaults]);

  const addXp = useCallback((amount: number) => {
    const gain = Math.max(0, Math.round(amount));
    if (gain === 0) return;
    setTotalXp((prev) => {
      const prevLvl = getDragonLevelProgress(prev).level;
      const nextTotal = prev + gain;
      const nextLvl = getDragonLevelProgress(nextTotal).level;
      if (nextLvl > prevLvl) {
        soundFX.playChest();
      }
      return nextTotal;
    });
  }, []);

  const addScales = useCallback(
    (amount: number) => {
      if (amount === 0) return;
      if (amount < 0) {
        const penalty = Math.round(Math.abs(amount));
        setScales((prev) => Math.max(0, prev - penalty));
        return;
      }
      const bonusMultiplier = 1 + 0.15 * shopInventory.scaleCharmLevel;
      const awarded = Math.max(1, Math.round(amount * bonusMultiplier));
      setScales((prev) => prev + awarded);
    },
    [shopInventory.scaleCharmLevel]
  );

  const handleChallengeEvent = useCallback((event: DailyChallengeEvent, amount = 1) => {
    setDailyChallenges((prev) => advanceDailyChallenge(prev, event, amount));
  }, []);

  const handleClaimDailyChallenge = useCallback(
    (id: DailyChallengeEvent) => {
      const target = dailyChallenges.challenges.find(
        (c) => c.id === id && !c.claimed && c.progress >= c.target
      );
      if (!target) return;
      soundFX.playGem();
      addScales(target.rewardScales);
      addXp(target.rewardXp);
      setDailyChallenges((prev) => ({
        ...prev,
        challenges: prev.challenges.map((c) =>
          c.id === id && !c.claimed && c.progress >= c.target
            ? { ...c, claimed: true }
            : c
        ),
      }));
    },
    [dailyChallenges.challenges, addScales, addXp]
  );

  const handleClaimDailyBonus = useCallback(() => {
    const allDone = dailyChallenges.challenges.every((c) => c.progress >= c.target);
    if (!allDone || dailyChallenges.bonusClaimed) return;
    soundFX.playChest();
    addScales(DAILY_ALL_CLEAR_BONUS.scales);
    addXp(DAILY_ALL_CLEAR_BONUS.xp);
    setDailyChallenges((prev) => ({ ...prev, bonusClaimed: true }));
  }, [dailyChallenges, addScales, addXp]);

  const handleBuyCosmetic = useCallback(
    (id: DragonCosmeticId, price: number, slot: CosmeticSlot) => {
      if (shopInventory.ownedCosmetics.includes(id)) return;
      if (scales < price) return;
      soundFX.playGem();
      setScales((prev) => Math.max(0, prev - price));
      setShopInventory((prev) => ({
        ...prev,
        ownedCosmetics: prev.ownedCosmetics.includes(id)
          ? prev.ownedCosmetics
          : [...prev.ownedCosmetics, id],
        equippedCosmetics: {
          ...prev.equippedCosmetics,
          [slot]: id,
        },
      }));
    },
    [scales, shopInventory.ownedCosmetics]
  );

  const handleEquipCosmetic = useCallback(
    (slot: CosmeticSlot, id: DragonCosmeticId | null) => {
      soundFX.playCoin();
      setShopInventory((prev) => ({
        ...prev,
        equippedCosmetics: {
          ...prev.equippedCosmetics,
          [slot]: id,
        },
      }));
    },
    []
  );

  const handleBuyPalette = useCallback(
    (palette: DragonPalette, price: number) => {
      if (shopInventory.ownedPalettes.includes(palette.id)) {
        setSelectedPalette(palette);
        return;
      }
      if (scales < price) return;
      soundFX.playGem();
      setScales((prev) => Math.max(0, prev - price));
      setShopInventory((prev) => ({
        ...prev,
        ownedPalettes: prev.ownedPalettes.includes(palette.id)
          ? prev.ownedPalettes
          : [...prev.ownedPalettes, palette.id],
      }));
      setSelectedPalette(palette);
      setCustomizationMode('preset');
    },
    [scales, shopInventory.ownedPalettes]
  );

  const handleBuyBoost = useCallback(
    (id: MatchBoostId, price: number) => {
      if (scales < price) return;
      soundFX.playCoin();
      setScales((prev) => Math.max(0, prev - price));
      setShopInventory((prev) => ({
        ...prev,
        boostCharges: {
          ...prev.boostCharges,
          [id]: (prev.boostCharges[id] || 0) + 1,
        },
      }));
    },
    [scales]
  );

  const handleUpgradeSwiftWings = useCallback(
    (price: number) => {
      if (shopInventory.swiftWingLevel >= 3 || scales < price) return;
      soundFX.playChest();
      setScales((prev) => Math.max(0, prev - price));
      setShopInventory((prev) => ({
        ...prev,
        swiftWingLevel: Math.min(3, prev.swiftWingLevel + 1),
      }));
    },
    [scales, shopInventory.swiftWingLevel]
  );

  const handleUpgradeScaleCharm = useCallback(
    (price: number) => {
      if (shopInventory.scaleCharmLevel >= 3 || scales < price) return;
      soundFX.playChest();
      setScales((prev) => Math.max(0, prev - price));
      setShopInventory((prev) => ({
        ...prev,
        scaleCharmLevel: Math.min(3, prev.scaleCharmLevel + 1),
      }));
    },
    [scales, shopInventory.scaleCharmLevel]
  );

  const handleReincarnate = useCallback((): {
    cosmetic: CosmeticItemDef;
    allOwnedBonus: boolean;
  } => {
    const ownedSet = new Set(shopInventory.ownedCosmetics);
    const locked = COSMETIC_CATALOG.filter((item) => !ownedSet.has(item.id));
    const allOwnedBonus = locked.length === 0;
    const pool = locked.length > 0 ? locked : COSMETIC_CATALOG;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    soundFX.playChest();
    setTotalXp(0);
    if (allOwnedBonus) {
      setScales((prev) => prev + 350);
    }
    setShopInventory((prev) => ({
      ...prev,
      ownedCosmetics: prev.ownedCosmetics.includes(chosen.id)
        ? prev.ownedCosmetics
        : [...prev.ownedCosmetics, chosen.id],
      equippedCosmetics: {
        ...prev.equippedCosmetics,
        [chosen.slot]: chosen.id,
      },
    }));
    return { cosmetic: chosen, allOwnedBonus };
  }, [shopInventory.ownedCosmetics]);

  const handleUpgradeStaminaCore = useCallback(
    (price: number) => {
      if (shopInventory.staminaCoreLevel >= 3 || scales < price) return;
      soundFX.playChest();
      setScales((prev) => Math.max(0, prev - price));
      setShopInventory((prev) => ({
        ...prev,
        staminaCoreLevel: Math.min(3, prev.staminaCoreLevel + 1),
      }));
    },
    [scales, shopInventory.staminaCoreLevel]
  );

  const handleUpdateSocialRecord = useCallback(
    (dragonId: string, updater: (prev: DragonSocialRecord) => DragonSocialRecord) => {
      setSocialRecords((prev) => {
        const existing =
          prev[dragonId] ||
          createInitialSocialRecords()[dragonId] || {
            dragonId,
            friendStatus: 'none',
            bestScore: 0,
            lastScore: 0,
            wins: 0,
            losses: 0,
            liveStatus: 'In Plaza',
          };
        return { ...prev, [dragonId]: updater(existing) };
      });
    },
    []
  );

  const handleChangeCustomDrawing = useCallback(
    (
      dataUrl: string,
      spriteCanvas: HTMLCanvasElement | null,
      hasContent: boolean,
      accentColor: string
    ) => {
      setCustomDrawingDataUrl(dataUrl);
      setCustomSpriteCanvas(hasContent ? spriteCanvas : null);
      setCustomAccentColor(accentColor);
    },
    []
  );

  const syncHudFromSim = useCallback((sim: SimulationState) => {
    const lb = computeLeaderboard(sim);
    setHudData({
      score: sim.player.score,
      tier: getDragonTier(sim.player.radius),
      radius: sim.player.radius,
      stamina: sim.player.stamina,
      hp: sim.player.hp ?? 100,
      maxHp: sim.player.maxHp ?? 100,
      roarCooldown: sim.player.roarCooldown ?? 0,
      tailStabCooldown: sim.player.tailStabCooldown ?? 0,
      evadeCooldown: sim.player.evadeCooldown ?? 0,
      comboCount: sim.comboCount ?? 0,
      comboMultiplier: sim.comboMultiplier ?? 1,
      isHiddenInCloud: sim.player.isHiddenInCloud,
      top10: lb.top10,
      playerRank: lb.playerRank,
      totalDragons: lb.totalDragons,
      rivalTelemetry: lb.rivalTelemetry,
      arenaFeed: sim.arenaFeed,
    });
    if (lb.rivalTelemetry) {
      setActiveChallenge((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: 'in_progress',
          rivalStatusText: `In Battle · ${lb.rivalTelemetry!.status}`,
          playerScore: sim.player.score,
          rivalScore: lb.rivalTelemetry!.score,
          updatedAt: Date.now(),
        };
      });
    }
  }, []);

  const startBattleMode = useCallback(
    (rival: LobbyAiDragon | null = null) => {
      if (!worldRef.current) {
        worldRef.current = generateKingdomWorld();
      }

      const boosts: BattleBoostConfig = {
        turbo: shopInventory.boostCharges.boost_turbo > 0,
        magnet: shopInventory.boostCharges.boost_magnet > 0,
        shield: shopInventory.boostCharges.boost_shield > 0,
        feast: shopInventory.boostCharges.boost_feast > 0,
        crown: shopInventory.boostCharges.boost_crown > 0,
        swiftWingLevel: shopInventory.swiftWingLevel,
        staminaCoreLevel: shopInventory.staminaCoreLevel,
        levelBonusMass: levelProgress.battleBonusMass,
        playerLevel: levelProgress.level,
      };

      if (boosts.turbo || boosts.magnet || boosts.shield || boosts.feast || boosts.crown) {
        setShopInventory((prev) => ({
          ...prev,
          boostCharges: {
            boost_turbo: Math.max(0, prev.boostCharges.boost_turbo - (boosts.turbo ? 1 : 0)),
            boost_magnet: Math.max(0, prev.boostCharges.boost_magnet - (boosts.magnet ? 1 : 0)),
            boost_shield: Math.max(0, prev.boostCharges.boost_shield - (boosts.shield ? 1 : 0)),
            boost_feast: Math.max(0, prev.boostCharges.boost_feast - (boosts.feast ? 1 : 0)),
            boost_crown: Math.max(0, prev.boostCharges.boost_crown - (boosts.crown ? 1 : 0)),
          },
        }));
      }

      const useCustom =
        customizationMode === 'custom' && customSpriteCanvas !== null;
      const sim = createInitialSimulation(
        playerName,
        selectedPalette,
        selectedPattern,
        worldRef.current.initialClouds,
        useCustom ? customSpriteCanvas : null,
        customEyesOverlay,
        useCustom ? customAccentColor : undefined,
        rival,
        shopInventory.equippedCosmetics,
        boosts,
        handleChallengeEvent
      );
      simRef.current = sim;
      setActiveModal('none');
      setActiveRival(rival);
      if (rival) {
        setActiveChallenge((prev) =>
          prev && prev.dragonId === rival.id
            ? {
                ...prev,
                status: 'in_progress',
                rivalStatusText: 'In Battle Arena vs You',
                playerScore: 0,
                rivalScore: 280,
                updatedAt: Date.now(),
              }
            : {
                id: `chal-${Date.now()}`,
                dragonId: rival.id,
                dragonName: rival.name,
                dragonColor: rival.palette.primary,
                type: 'battle',
                label: 'Battle Mode',
                status: 'in_progress',
                rivalStatusText: 'In Battle Arena vs You',
                playerScore: 0,
                rivalScore: 280,
                updatedAt: Date.now(),
              }
        );
      }
      setSummary(null);
      setLastBattleScales(0);
      setLastBattleXp(0);
      syncHudFromSim(sim);
      setBattleState('PLAYING');
      setScreen('BATTLE_MODE');
    },
    [
      playerName,
      customizationMode,
      selectedPalette,
      selectedPattern,
      customSpriteCanvas,
      customEyesOverlay,
      customAccentColor,
      shopInventory,
      levelProgress.battleBonusMass,
      levelProgress.level,
      syncHudFromSim,
      handleChallengeEvent,
    ]
  );

  const handleLaunchMinigame = useCallback(
    (
      game: MinigameId,
      rival: LobbyAiDragon | null,
      options?: { isSimulation?: boolean }
    ) => {
      const simMode = Boolean(options?.isSimulation);
      if (simMode && game === 'battle') {
        return;
      }
      setActiveModal('none');
      setIsSimulationMode(simMode);
      const effectiveRival = simMode ? null : rival;
      setActiveRival(effectiveRival);
      if (effectiveRival) {
        const label = MINIGAME_LABELS[game] || 'Minigame';
        setActiveChallenge((prev) => ({
          id: prev?.dragonId === effectiveRival.id ? prev.id : `chal-${Date.now()}`,
          dragonId: effectiveRival.id,
          dragonName: effectiveRival.name,
          dragonColor: effectiveRival.palette.primary,
          type: game,
          label,
          status: 'in_progress',
          rivalStatusText: `In ${label} vs You`,
          playerScore: 0,
          rivalScore: 0,
          updatedAt: Date.now(),
        }));
      }
      if (game === 'battle') {
        startBattleMode(effectiveRival);
      } else if (game === 'rings') {
        setScreen('MINIGAME_RINGS');
      } else if (game === 'coins') {
        setScreen('MINIGAME_COINS');
      } else if (game === 'fireball') {
        setScreen('MINIGAME_FIREBALL');
      } else if (game === 'cloudseek') {
        setScreen('MINIGAME_CLOUDSEEK');
      } else if (game === 'gemrush') {
        setScreen('MINIGAME_GEMRUSH');
      } else if (game === 'lavaleap') {
        setScreen('MINIGAME_LAVALEAP');
      } else if (game === 'frostglide') {
        setScreen('MINIGAME_FROSTGLIDE');
      } else if (game === 'elderboss') {
        setScreen('MINIGAME_ELDERBOSS');
      } else if (game === 'crowntag') {
        setScreen('MINIGAME_CROWNTAG');
      } else if (game === 'flamehopper') {
        setScreen('MINIGAME_FLAMEHOPPER');
      }
    },
    [startBattleMode]
  );

  const handleMinigameLiveScore = useCallback(
    (playerScore: number, rivalScore: number, rivalStatus: string) => {
      if (isSimulationMode) return;
      setActiveChallenge((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: 'in_progress',
          rivalStatusText: rivalStatus,
          playerScore,
          rivalScore,
          updatedAt: Date.now(),
        };
      });
    },
    [isSimulationMode]
  );

  const handleMinigameComplete = useCallback(
    (scalesEarned: number, playerScore: number, rivalScore: number) => {
      if (isSimulationMode) return;
      addScales(scalesEarned);
      const earnedXp = Math.max(22, Math.round(scalesEarned * 1.15));
      addXp(earnedXp);
      handleChallengeEvent('play_minigame', 1);
      if (scalesEarned > 0) {
        handleChallengeEvent('collect_scales', scalesEarned);
      }
      if (activeRival) {
        const won = playerScore >= rivalScore;
        const winner: 'player' | 'rival' | 'tie' =
          playerScore > rivalScore ? 'player' : playerScore < rivalScore ? 'rival' : 'tie';
        if (winner === 'player') {
          handleChallengeEvent('win_rival', 1);
        }
        handleUpdateSocialRecord(activeRival.id, (prev) => ({
          ...prev,
          bestScore: Math.max(prev.bestScore, rivalScore),
          lastScore: rivalScore,
          wins: prev.wins + (winner === 'rival' ? 1 : 0),
          losses: prev.losses + (winner === 'player' ? 1 : 0),
        }));
        setActiveChallenge((prev) =>
          prev && prev.dragonId === activeRival.id
            ? {
                ...prev,
                status: 'completed',
                rivalStatusText: won
                  ? `You Won (${playerScore} - ${rivalScore})`
                  : `${activeRival.name} Won (${rivalScore} - ${playerScore})`,
                playerScore,
                rivalScore,
                winner,
                updatedAt: Date.now(),
              }
            : prev
        );
      }
    },
    [isSimulationMode, addScales, addXp, activeRival, handleUpdateSocialRecord, handleChallengeEvent]
  );

  const exitMinigameToLobby = useCallback(() => {
    setIsSimulationMode(false);
    setScreen('HOME_CENTER');
    void saveAccountToServer();
  }, [saveAccountToServer]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundFX.setMuted(next);
      return next;
    });
  }, []);

  const triggerBattleWheelEmote = useCallback((kind: EmoteKind) => {
    const sim = simRef.current;
    if (!sim || sim.gameOver) return;
    const opt = EMOTE_WHEEL_OPTIONS.find((item) => item.id === kind);
    if (!opt) return;
    triggerBattleEmote(sim, kind, opt.emoji, opt.color);
  }, []);

  // Battle Mode WASD / Arrow movement + Hold-E Emoji Wheel + Pause shortcuts
  useEffect(() => {
    const updateBattleHovered = (clientX: number, clientY: number) => {
      const dx = clientX - window.innerWidth / 2;
      const dy = clientY - window.innerHeight / 2;
      const pick = getEmoteFromCursorOffset(dx, dy);
      battleHoveredEmoteRef.current = pick;
      setBattleHoveredEmote(pick);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerScreenRef.current = { x: e.clientX, y: e.clientY };
      if (battleWheelOpenRef.current) {
        updateBattleHovered(e.clientX, e.clientY);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (screenRef.current !== 'BATTLE_MODE') return;
      battleKeysRef.current.add(e.code);

      if (e.code === 'Space') {
        if (battleStateRef.current === 'PLAYING') {
          e.preventDefault();
        }
      } else if (e.code === 'KeyE') {
        if (battleStateRef.current === 'PLAYING' && !e.repeat && !battleWheelOpenRef.current) {
          battleWheelOpenRef.current = true;
          setBattleWheelOpen(true);
          updateBattleHovered(pointerScreenRef.current.x, pointerScreenRef.current.y);
        }
      } else if (e.code === 'KeyR' && !e.repeat) {
        if (battleStateRef.current === 'PLAYING') {
          triggerBattleWheelEmote('roar');
        }
      } else if (e.code === 'KeyF' && !e.repeat) {
        if (battleStateRef.current === 'PLAYING') {
          triggerBattleWheelEmote('flame');
        }
      } else if (e.code === 'KeyQ' && !e.repeat) {
        if (battleStateRef.current === 'PLAYING' && simRef.current) {
          triggerBattleEvade(simRef.current);
        }
      } else if (e.code === 'KeyC' && !e.repeat) {
        if (battleStateRef.current === 'PLAYING' && simRef.current) {
          triggerBattleTailStab(simRef.current);
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (battleWheelOpenRef.current) {
          battleWheelOpenRef.current = false;
          setBattleWheelOpen(false);
          setBattleHoveredEmote(null);
          battleHoveredEmoteRef.current = null;
        }
        if (battleStateRef.current === 'PLAYING') {
          setBattleState('PAUSED');
        } else if (battleStateRef.current === 'PAUSED') {
          setBattleState('PLAYING');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      battleKeysRef.current.delete(e.code);
      if (e.code === 'KeyE' && battleWheelOpenRef.current) {
        const chosen = battleHoveredEmoteRef.current;
        battleWheelOpenRef.current = false;
        setBattleWheelOpen(false);
        setBattleHoveredEmote(null);
        battleHoveredEmoteRef.current = null;
        if (chosen && screenRef.current === 'BATTLE_MODE' && battleStateRef.current === 'PLAYING') {
          triggerBattleWheelEmote(chosen);
        }
      }
    };

    const onBlur = () => {
      battleKeysRef.current.clear();
      boostMouseRef.current = false;
      if (battleWheelOpenRef.current) {
        battleWheelOpenRef.current = false;
        setBattleWheelOpen(false);
        setBattleHoveredEmote(null);
        battleHoveredEmoteRef.current = null;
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
  }, [triggerBattleWheelEmote]);

  // Shared Battle Mode simulation step (used by both 3D WebGL & 2D Canvas!)
  const runBattleStep = useCallback(
    (dt: number, now: number, cursorWorldX: number, cursorWorldY: number) => {
      const sim = simRef.current;
      if (!sim || battleStateRef.current !== 'PLAYING') return;

      passiveBattleXpRef.current += dt;
      if (passiveBattleXpRef.current >= 3.0) {
        passiveBattleXpRef.current -= 3.0;
        addXp(1);
      }

      const keys = battleKeysRef.current;
      let kx = 0;
      let ky = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;

      stepSimulation(sim, dt, {
        keyDirX: kx,
        keyDirY: ky,
        boostPressed:
          boostMouseRef.current || keys.has('ShiftLeft') || keys.has('ShiftRight'),
        flyPressed: keys.has('Space'),
        cursorWorldX,
        cursorWorldY,
      });

      if (sim.gameOver) {
        const gameSummary = buildGameSummary(sim, bestScoreRef.current);
        const earned = Math.max(12, Math.round(gameSummary.score / 22));
        const earnedXp = Math.max(18, Math.round(gameSummary.score / 20));
        setBestScore(gameSummary.bestScore);
        setLastBattleScales(earned);
        setLastBattleXp(earnedXp);
        addScales(earned);
        addXp(earnedXp);
        handleChallengeEvent('play_minigame', 1);
        handleChallengeEvent('collect_scales', earned);
        setSummary(gameSummary);
        syncHudFromSim(sim);

        if (activeRival && typeof gameSummary.rivalFinalScore === 'number') {
          const rScore = gameSummary.rivalFinalScore;
          const pScore = gameSummary.score;
          const winner: 'player' | 'rival' | 'tie' =
            pScore > rScore ? 'player' : pScore < rScore ? 'rival' : 'tie';
          if (winner === 'player') {
            handleChallengeEvent('win_rival', 1);
          }
          handleUpdateSocialRecord(activeRival.id, (prev) => ({
            ...prev,
            bestScore: Math.max(prev.bestScore, rScore),
            lastScore: rScore,
            wins: prev.wins + (winner === 'rival' ? 1 : 0),
            losses: prev.losses + (winner === 'player' ? 1 : 0),
          }));
          setActiveChallenge((prev) =>
            prev && prev.dragonId === activeRival.id
              ? {
                  ...prev,
                  status: 'completed',
                  rivalStatusText:
                    winner === 'player'
                      ? `You Beat ${activeRival.name}!`
                      : `${activeRival.name} Led`,
                  playerScore: pScore,
                  rivalScore: rScore,
                  winner,
                  updatedAt: Date.now(),
                }
              : prev
          );
        }

        setBattleState('GAME_OVER');
      } else if (now - lastBattleHudSyncRef.current > 110) {
        lastBattleHudSyncRef.current = now;
        syncHudFromSim(sim);
      }
    },
    [syncHudFromSim, addScales, addXp, activeRival, handleUpdateSocialRecord, handleChallengeEvent]
  );

  // Classic 2D Render Loop for BATTLE_MODE
  useEffect(() => {
    if (screen !== 'BATTLE_MODE') return;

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
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      if (canvas.width !== Math.floor(viewW * dpr) || canvas.height !== Math.floor(viewH * dpr)) {
        canvas.width = Math.floor(viewW * dpr);
        canvas.height = Math.floor(viewH * dpr);
      }

      const sim = simRef.current;
      const world = worldRef.current;

      if (sim && world) {
        if (battleStateRef.current === 'PLAYING') {
          const zoom = sim.zoom || 1;
          const cursorWorldX = sim.cameraX + (pointerScreenRef.current.x - viewW / 2) / zoom;
          const cursorWorldY = sim.cameraY + (pointerScreenRef.current.y - viewH / 2) / zoom;
          runBattleStep(dt, now, cursorWorldX, cursorWorldY);
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        renderGameWorld(ctx, viewW, viewH, {
          terrainCanvas: world.terrainCanvas,
          player: sim.player,
          dragons: [sim.player, ...sim.aiDragons],
          treasures: sim.treasures,
          clouds: sim.clouds,
          particles: sim.particles,
          floatingTexts: sim.floatingTexts,
          scorchMarks: sim.scorchMarks,
          energyBlasts: sim.energyBlasts,
          cameraX: sim.cameraX,
          cameraY: sim.cameraY,
          zoom: sim.zoom,
          time: sim.time,
        });
        ctx.restore();
      }

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [screen, runBattleStep]);

  const effectiveUseCustom =
    customizationMode === 'custom' && customSpriteCanvas !== null;

  if (authChecking) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-950 text-amber-300 font-display text-lg">
        Loading Dragon Courtyard Account...
      </div>
    );
  }

  if (screen === 'HOME_CENTER') {
    const dailyChallengesClaimable =
      dailyChallenges.challenges.filter((c) => !c.claimed && c.progress >= c.target).length +
      (!dailyChallenges.bonusClaimed &&
      dailyChallenges.challenges.every((c) => c.progress >= c.target)
        ? 1
        : 0);

    return (
      <div className="relative w-full h-full overflow-hidden bg-slate-950">
        <HomeCenterView
          key={accountUsername || 'signed-out-preview'}
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          customAccentColor={effectiveUseCustom ? customAccentColor : undefined}
          playerCosmetics={shopInventory.equippedCosmetics}
          scales={scales}
          levelProgress={levelProgress}
          bestBattleScore={bestScore}
          isMuted={isMuted}
          socialRecords={socialRecords}
          activeChallenge={activeChallenge}
          onSetActiveChallenge={setActiveChallenge}
          onUpdateSocialRecord={handleUpdateSocialRecord}
          onToggleMute={handleToggleMute}
          onAddScales={addScales}
          onAddXp={addXp}
          onReincarnate={handleReincarnate}
          onOpenDressingRoom={() => setActiveModal('dressing')}
          onOpenShop={() => setActiveModal('shop')}
          onOpenCozyHome={() => setActiveModal('cozy')}
          onOpenHatchery={() => setActiveModal('hatchery')}
          onOpenPlayroom={() => setActiveModal('playroom')}
          onOpenTrainingHall={() => setActiveModal('training')}
          onOpenArmory={() => setActiveModal('armory')}
          onOpenAlchemist={() => setActiveModal('alchemist')}
          onOpenTavern={() => setActiveModal('tavern')}
          onOpenDailyChallenges={() => setActiveModal('daily')}
          dailyChallengesClaimable={dailyChallengesClaimable}
          onChallengeEvent={handleChallengeEvent}
          onLaunchFlameHopper={() => handleLaunchMinigame('flamehopper', null)}
          accountUsername={accountUsername}
          cozyHomeConfig={cozyHomeConfig}
          fountainLastClaimDate={fountainLastClaimDate}
          onClaimFountain={(dayKey) => setFountainLastClaimDate(dayKey)}
          onOpenAccount={() => {
            void saveAccountToServer();
            setActiveModal('account');
          }}
          suppressHotkeys={!accountUsername || activeModal !== 'none'}
          onLaunchMinigame={handleLaunchMinigame}
        />

        {activeModal === 'cozy' && (
          <CozyHomeModal
            playerName={playerName}
            scales={scales}
            levelProgress={levelProgress}
            playerPalette={selectedPalette}
            playerPattern={selectedPattern}
            playerCosmetics={shopInventory.equippedCosmetics}
            bestBattleScore={bestScore}
            initialConfig={cozyHomeConfig}
            onConfigChange={setCozyHomeConfig}
            onAddScales={addScales}
            onClose={() => {
              void saveAccountToServer();
              setActiveModal('none');
            }}
          />
        )}

        {activeModal === 'hatchery' && (
          <HatcheryModal
            playerName={playerName}
            onClose={() => setActiveModal('none')}
          />
        )}

        {activeModal === 'playroom' && (
          <PlayroomModal
            playerName={playerName}
            onClose={() => setActiveModal('none')}
            onAddScales={addScales}
            onAddXp={addXp}
          />
        )}

        {activeModal === 'training' && (
          <TrainingModal
            onClose={() => setActiveModal('none')}
            onLaunchSimulation={(game) =>
              handleLaunchMinigame(game, null, { isSimulation: true })
            }
            onAddXp={addXp}
          />
        )}

        {activeModal === 'armory' && (
          <ArmoryModal
            scales={scales}
            onClose={() => setActiveModal('none')}
            onAddScales={addScales}
            onAddXp={addXp}
          />
        )}

        {activeModal === 'alchemist' && (
          <AlchemistModal
            scales={scales}
            onClose={() => setActiveModal('none')}
            onAddScales={addScales}
            onAddXp={addXp}
          />
        )}

        {activeModal === 'tavern' && (
          <TavernModal
            scales={scales}
            onClose={() => setActiveModal('none')}
            onAddScales={addScales}
            onAddXp={addXp}
          />
        )}

        {activeModal === 'daily' && (
          <DailyChallengesModal
            state={dailyChallenges}
            onClaimChallenge={handleClaimDailyChallenge}
            onClaimAllBonus={handleClaimDailyBonus}
            onClose={() => setActiveModal('none')}
          />
        )}

        {activeModal === 'dressing' && (
          <DressingRoomModal
            playerName={playerName}
            onChangeName={setPlayerName}
            customizationMode={customizationMode}
            onChangeMode={setCustomizationMode}
            selectedPalette={selectedPalette}
            onSelectPalette={setSelectedPalette}
            selectedPattern={selectedPattern}
            onSelectPattern={setSelectedPattern}
            customDrawingDataUrl={customDrawingDataUrl}
            customEyesOverlay={customEyesOverlay}
            onToggleCustomEyes={setCustomEyesOverlay}
            onChangeCustomDrawing={handleChangeCustomDrawing}
            scales={scales}
            levelProgress={levelProgress}
            shopInventory={shopInventory}
            onBuyCosmetic={handleBuyCosmetic}
            onEquipCosmetic={handleEquipCosmetic}
            onBuyPalette={handleBuyPalette}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onClose={() => setActiveModal('none')}
            onOpenShop={() => setActiveModal('shop')}
          />
        )}

        {activeModal === 'shop' && (
          <ShopModal
            scales={scales}
            shopInventory={shopInventory}
            onBuyCosmetic={handleBuyCosmetic}
            onEquipCosmetic={handleEquipCosmetic}
            onBuyPalette={handleBuyPalette}
            onSelectPalette={(palette) => {
              setSelectedPalette(palette);
              setCustomizationMode('preset');
            }}
            selectedPaletteId={selectedPalette.id}
            onBuyBoost={handleBuyBoost}
            onUpgradeSwiftWings={handleUpgradeSwiftWings}
            onUpgradeScaleCharm={handleUpgradeScaleCharm}
            onUpgradeStaminaCore={handleUpgradeStaminaCore}
            onClose={() => setActiveModal('none')}
            onOpenDressingRoom={() => setActiveModal('dressing')}
          />
        )}

        {(!accountUsername || activeModal === 'account') && (
          <AccountModal
            mode={!accountUsername ? 'auth' : 'manage'}
            username={accountUsername}
            playerName={playerName}
            scales={scales}
            bestScore={bestScore}
            flameHopperBest={flameHopperBest}
            levelProgress={levelProgress}
            lastSavedAt={lastSavedAt}
            isSaving={isSavingAccount}
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onSaveNow={() => saveAccountToServer()}
            onSignOut={handleSignOut}
            onClose={() => setActiveModal('none')}
          />
        )}
      </div>
    );
  }

  const simulationOverlay = isSimulationMode ? (
    <div className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-sky-950/95 border border-sky-400/70 text-sky-200 text-xs font-semibold shadow-xl">
      TRAINING SIMULATION · Zero-loss practice (No points, scales, or W/L stats affected)
    </div>
  ) : null;

  if (screen === 'MINIGAME_RINGS') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <SkyRingDash
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_COINS') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <CoinShowerGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_FIREBALL') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <FireballBlitzGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_CLOUDSEEK') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <CloudSeekGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_GEMRUSH') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <GemRushGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_LAVALEAP') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <LavaLeapGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_FROSTGLIDE') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <FrostglideGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_ELDERBOSS') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <ElderBossGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_CROWNTAG') {
    return (
      <div className="relative w-full h-full">
        {simulationOverlay}
        <CrownTagGame
          playerName={playerName}
          playerPalette={selectedPalette}
          playerPattern={selectedPattern}
          customSprite={effectiveUseCustom ? customSpriteCanvas : null}
          customEyesOverlay={customEyesOverlay}
          playerCosmetics={shopInventory.equippedCosmetics}
          playerRadius={levelProgress.minigameRadius}
          rival={activeRival}
          onScoreUpdate={handleMinigameLiveScore}
          onComplete={handleMinigameComplete}
          onExit={exitMinigameToLobby}
        />
      </div>
    );
  }

  if (screen === 'MINIGAME_FLAMEHOPPER') {
    return (
      <FlameHopperGame
        playerName={playerName}
        playerPalette={selectedPalette}
        playerPattern={selectedPattern}
        customSprite={effectiveUseCustom ? customSpriteCanvas : null}
        customEyesOverlay={customEyesOverlay}
        playerCosmetics={shopInventory.equippedCosmetics}
        playerRadius={levelProgress.minigameRadius}
        rival={activeRival}
        isSimulation={isSimulationMode}
        initialBestScore={flameHopperBest}
        onBestScoreChange={setFlameHopperBest}
        onScoreUpdate={handleMinigameLiveScore}
        onComplete={handleMinigameComplete}
        onExit={exitMinigameToLobby}
      />
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => {
          pointerScreenRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerDown={(e) => {
          pointerScreenRef.current = { x: e.clientX, y: e.clientY };
          if (e.button === 0 && screen === 'BATTLE_MODE' && battleState === 'PLAYING') {
            boostMouseRef.current = true;
          }
        }}
        onPointerUp={() => {
          boostMouseRef.current = false;
        }}
        onPointerCancel={() => {
          boostMouseRef.current = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {screen === 'BATTLE_MODE' && battleState === 'PLAYING' && (
        <>
          <HudOverlay
            score={hudData.score}
            tier={hudData.tier}
            dragonLevel={levelProgress.level}
            radius={hudData.radius}
            stamina={hudData.stamina}
            hp={hudData.hp}
            maxHp={hudData.maxHp}
            roarCooldown={hudData.roarCooldown}
            tailStabCooldown={hudData.tailStabCooldown}
            evadeCooldown={hudData.evadeCooldown}
            comboCount={hudData.comboCount}
            comboMultiplier={hudData.comboMultiplier}
            isHiddenInCloud={hudData.isHiddenInCloud}
            top10={hudData.top10}
            playerRank={hudData.playerRank}
            totalDragons={hudData.totalDragons}
            rivalTelemetry={hudData.rivalTelemetry}
            arenaFeed={hudData.arenaFeed}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onPause={() => setBattleState('PAUSED')}
            minimapStateRef={simRef}
          />
          <EmojiWheel
            open={battleWheelOpen}
            hoveredEmote={battleHoveredEmote}
            onSelectEmote={(kind) => {
              battleWheelOpenRef.current = false;
              setBattleWheelOpen(false);
              setBattleHoveredEmote(null);
              battleHoveredEmoteRef.current = null;
              triggerBattleWheelEmote(kind);
            }}
          />
        </>
      )}

      {screen === 'BATTLE_MODE' && battleState === 'PAUSED' && (
        <PauseModal
          onResume={() => setBattleState('PLAYING')}
          onRestart={() => startBattleMode(activeRival)}
          onReturnToPlaza={() => setScreen('HOME_CENTER')}
        />
      )}

      {screen === 'BATTLE_MODE' && battleState === 'GAME_OVER' && summary && (
        <GameOverModal
          summary={summary}
          plazaCoinsEarned={lastBattleScales}
          xpEarned={lastBattleXp}
          onPlayAgain={() => startBattleMode(activeRival)}
          onReturnToPlaza={() => setScreen('HOME_CENTER')}
        />
      )}
    </div>
  );
}
