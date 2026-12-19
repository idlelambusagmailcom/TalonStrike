import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import type { CozyHomeConfig } from '../game/cozyHomeConfig.ts';
import {
  DEFAULT_COZY_CONFIG,
  normalizeCozyHomeConfig,
} from '../game/cozyHomeConfig.ts';
import {
  createInitialSocialRecords,
} from '../game/botSocialDefaults.ts';
import {
  DRAGON_PALETTES,
  DRAGON_PATTERNS,
} from '../game/constants.ts';
import {
  createDailyChallengesForDay,
  getLocalDayKey,
} from '../game/dailyChallenges.ts';
import type {
  DailyChallengesState,
  DragonCustomizationMode,
  DragonPatternId,
  DragonSocialRecord,
  ShopInventoryState,
} from '../types/game.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const DATA_DIR = path.resolve(PROJECT_ROOT, 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'dragon_accounts.json');

export const SESSION_DURATION_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

export interface StoredPlayerConfigSnapshot {
  name: string;
  paletteId: string;
  patternId: DragonPatternId;
  mode: DragonCustomizationMode;
  customDrawingDataUrl: string;
  customEyesOverlay: boolean;
}

export interface AccountGameData {
  playerConfig: StoredPlayerConfigSnapshot;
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

interface StoredUserRecord {
  username: string;
  usernameKey: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: number;
  updatedAt: number;
  gameData: AccountGameData;
}

interface StoredSessionRecord {
  tokenHash: string;
  usernameKey: string;
  createdAt: number;
  expiresAt: number;
}

interface AccountDatabase {
  users: Record<string, StoredUserRecord>;
  sessions: Record<string, StoredSessionRecord>;
}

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

function createInitialSocialMap(): Record<string, DragonSocialRecord> {
  return createInitialSocialRecords();
}

export function createDefaultAccountGameData(displayName = 'Pip'): AccountGameData {
  return {
    playerConfig: {
      name: displayName.slice(0, 24) || 'Pip',
      paletteId: DRAGON_PALETTES[0].id,
      patternId: 'classic',
      mode: 'preset',
      customDrawingDataUrl: '',
      customEyesOverlay: true,
    },
    scales: 120,
    totalXp: 0,
    shopInventory: {
      ...DEFAULT_SHOP_INVENTORY,
      ownedCosmetics: [],
      ownedPalettes: [],
      equippedCosmetics: { ...DEFAULT_SHOP_INVENTORY.equippedCosmetics },
      boostCharges: { ...DEFAULT_SHOP_INVENTORY.boostCharges },
    },
    socialRecords: createInitialSocialMap(),
    dailyChallenges: createDailyChallengesForDay(getLocalDayKey()),
    bestScore: 0,
    cozyHomeConfig: { ...DEFAULT_COZY_CONFIG, slots: [...DEFAULT_COZY_CONFIG.slots] },
    fountainLastClaimDate: null,
    flameHopperBest: 0,
  };
}

export function sanitizeAccountGameData(
  input: unknown,
  fallbackName = 'Pip'
): AccountGameData {
  const base = createDefaultAccountGameData(fallbackName);
  if (!input || typeof input !== 'object') return base;
  const raw = input as Partial<AccountGameData>;

  const rawCfg = raw.playerConfig as Partial<StoredPlayerConfigSnapshot> | undefined;
  const rawDataUrl =
    typeof rawCfg?.customDrawingDataUrl === 'string' &&
    rawCfg.customDrawingDataUrl.startsWith('data:image/') &&
    rawCfg.customDrawingDataUrl.length <= 450_000
      ? rawCfg.customDrawingDataUrl
      : '';

  const playerConfig: StoredPlayerConfigSnapshot = {
    name:
      typeof rawCfg?.name === 'string' && rawCfg.name.trim()
        ? rawCfg.name.trim().slice(0, 24)
        : base.playerConfig.name,
    paletteId:
      typeof rawCfg?.paletteId === 'string'
        ? rawCfg.paletteId.slice(0, 40)
        : base.playerConfig.paletteId,
    patternId: DRAGON_PATTERNS.some((p) => p.id === rawCfg?.patternId)
      ? (rawCfg!.patternId as DragonPatternId)
      : 'classic',
    mode: rawCfg?.mode === 'custom' ? 'custom' : 'preset',
    customDrawingDataUrl: rawDataUrl,
    customEyesOverlay:
      typeof rawCfg?.customEyesOverlay === 'boolean' ? rawCfg.customEyesOverlay : true,
  };

  const rawShop = raw.shopInventory as Partial<ShopInventoryState> | undefined;
  const shopInventory: ShopInventoryState = {
    ownedCosmetics: Array.isArray(rawShop?.ownedCosmetics)
      ? rawShop.ownedCosmetics.filter((x): x is any => typeof x === 'string').slice(0, 80)
      : [],
    ownedPalettes: Array.isArray(rawShop?.ownedPalettes)
      ? rawShop.ownedPalettes.filter((x): x is string => typeof x === 'string').slice(0, 60)
      : [],
    equippedCosmetics: {
      hat:
        typeof rawShop?.equippedCosmetics?.hat === 'string'
          ? (rawShop.equippedCosmetics.hat as any)
          : null,
      accessory:
        typeof rawShop?.equippedCosmetics?.accessory === 'string'
          ? (rawShop.equippedCosmetics.accessory as any)
          : null,
      trail:
        typeof rawShop?.equippedCosmetics?.trail === 'string'
          ? (rawShop.equippedCosmetics.trail as any)
          : null,
    },
    boostCharges: {
      boost_turbo: Math.max(0, Math.min(999, Math.floor(Number(rawShop?.boostCharges?.boost_turbo) || 0))),
      boost_magnet: Math.max(0, Math.min(999, Math.floor(Number(rawShop?.boostCharges?.boost_magnet) || 0))),
      boost_shield: Math.max(0, Math.min(999, Math.floor(Number(rawShop?.boostCharges?.boost_shield) || 0))),
      boost_feast: Math.max(0, Math.min(999, Math.floor(Number(rawShop?.boostCharges?.boost_feast) || 0))),
      boost_crown: Math.max(0, Math.min(999, Math.floor(Number(rawShop?.boostCharges?.boost_crown) || 0))),
    },
    swiftWingLevel: Math.min(3, Math.max(0, Math.floor(Number(rawShop?.swiftWingLevel) || 0))),
    scaleCharmLevel: Math.min(3, Math.max(0, Math.floor(Number(rawShop?.scaleCharmLevel) || 0))),
    staminaCoreLevel: Math.min(3, Math.max(0, Math.floor(Number(rawShop?.staminaCoreLevel) || 0))),
  };

  const defaultsSocial = createInitialSocialMap();
  const socialRecords: Record<string, DragonSocialRecord> = { ...defaultsSocial };
  if (raw.socialRecords && typeof raw.socialRecords === 'object') {
    for (const key of Object.keys(defaultsSocial)) {
      const rec = (raw.socialRecords as Record<string, Partial<DragonSocialRecord>>)[key];
      if (rec && typeof rec === 'object') {
        socialRecords[key] = {
          dragonId: key,
          friendStatus:
            rec.friendStatus === 'friends' ||
            rec.friendStatus === 'pending_outgoing' ||
            rec.friendStatus === 'pending_incoming'
              ? rec.friendStatus
              : 'none',
          bestScore: Math.max(0, Math.floor(Number(rec.bestScore) || 0)),
          lastScore: Math.max(0, Math.floor(Number(rec.lastScore) || 0)),
          wins: Math.max(0, Math.floor(Number(rec.wins) || 0)),
          losses: Math.max(0, Math.floor(Number(rec.losses) || 0)),
          liveStatus:
            typeof rec.liveStatus === 'string'
              ? rec.liveStatus.slice(0, 64)
              : defaultsSocial[key].liveStatus,
        };
      }
    }
  }

  const today = getLocalDayKey();
  const rawDaily = raw.dailyChallenges as Partial<DailyChallengesState> | undefined;
  let dailyChallenges: DailyChallengesState;
  if (
    rawDaily &&
    rawDaily.dayKey === today &&
    Array.isArray(rawDaily.challenges) &&
    rawDaily.challenges.length > 0
  ) {
    dailyChallenges = {
      dayKey: today,
      challenges: rawDaily.challenges.slice(0, 10).map((c) => ({
        id: c.id,
        title: String(c.title || '').slice(0, 60),
        description: String(c.description || '').slice(0, 140),
        target: Math.max(1, Math.floor(Number(c.target) || 1)),
        progress: Math.max(
          0,
          Math.min(Math.max(1, Math.floor(Number(c.target) || 1)), Math.floor(Number(c.progress) || 0))
        ),
        rewardScales: Math.max(0, Math.floor(Number(c.rewardScales) || 25)),
        rewardXp: Math.max(0, Math.floor(Number(c.rewardXp) || 40)),
        claimed: Boolean(c.claimed),
      })),
      bonusClaimed: Boolean(rawDaily.bonusClaimed),
    };
  } else {
    dailyChallenges = createDailyChallengesForDay(today);
  }

  return {
    playerConfig,
    scales: Math.max(0, Math.min(100_000_000, Math.floor(Number(raw.scales) || 0))),
    totalXp: Math.max(0, Math.min(100_000_000, Math.floor(Number(raw.totalXp) || 0))),
    shopInventory,
    socialRecords,
    dailyChallenges,
    bestScore: Math.max(0, Math.min(100_000_000, Math.floor(Number(raw.bestScore) || 0))),
    cozyHomeConfig: normalizeCozyHomeConfig(raw.cozyHomeConfig),
    fountainLastClaimDate:
      typeof raw.fountainLastClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.fountainLastClaimDate)
        ? raw.fountainLastClaimDate
        : null,
    flameHopperBest: Math.max(0, Math.min(100_000_000, Math.floor(Number(raw.flameHopperBest) || 0))),
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function withStoreLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

async function readDb(): Promise<AccountDatabase> {
  try {
    const raw = await fs.readFile(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountDatabase>;
    return {
      users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
    };
  } catch (err: any) {
    if (err?.code === 'ENOENT') {
      return { users: {}, sessions: {} };
    }
    throw err;
  }
}

async function writeDb(db: AccountDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const now = Date.now();
  for (const tokenHash of Object.keys(db.sessions)) {
    if (db.sessions[tokenHash].expiresAt <= now) {
      delete db.sessions[tokenHash];
    }
  }
  const tmpFile = `${ACCOUNTS_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(db), 'utf8');
  await fs.rename(tmpFile, ACCOUNTS_FILE);
}

function hashPassword(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) reject(err);
      else resolve(derived.toString('hex'));
    });
  });
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function validateUsername(rawUsername: unknown): {
  ok: true;
  username: string;
  usernameKey: string;
} | {
  ok: false;
  error: string;
} {
  if (typeof rawUsername !== 'string') {
    return { ok: false, error: 'Username is required.' };
  }
  const trimmed = rawUsername.trim();
  if (trimmed.length < 3 || trimmed.length > 24) {
    return { ok: false, error: 'Username must be 3 to 24 characters long.' };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Username can only contain letters, numbers, underscores (_), dots (.), or hyphens (-).',
    };
  }
  return {
    ok: true,
    username: trimmed,
    usernameKey: trimmed.toLowerCase(),
  };
}

export function validatePassword(rawPassword: unknown): {
  ok: true;
  password: string;
} | {
  ok: false;
  error: string;
} {
  if (typeof rawPassword !== 'string') {
    return { ok: false, error: 'Password is required.' };
  }
  if (rawPassword.length < 4 || rawPassword.length > 128) {
    return { ok: false, error: 'Password must be 4 to 128 characters long.' };
  }
  return { ok: true, password: rawPassword };
}

export async function signUpAccount(
  rawUsername: unknown,
  rawPassword: unknown
): Promise<{
  ok: true;
  username: string;
  token: string;
  gameData: AccountGameData;
} | {
  ok: false;
  status: number;
  error: string;
}> {
  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) return { ok: false, status: 400, error: uCheck.error };

  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) return { ok: false, status: 400, error: pCheck.error };

  return withStoreLock(async () => {
    const db = await readDb();
    if (db.users[uCheck.usernameKey]) {
      return { ok: false, status: 409, error: 'That username is already taken.' };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = await hashPassword(pCheck.password, salt);
    const now = Date.now();
    const gameData = createDefaultAccountGameData(uCheck.username);

    db.users[uCheck.usernameKey] = {
      username: uCheck.username,
      usernameKey: uCheck.usernameKey,
      passwordSalt: salt,
      passwordHash,
      createdAt: now,
      updatedAt: now,
      gameData,
    };

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    db.sessions[tokenHash] = {
      tokenHash,
      usernameKey: uCheck.usernameKey,
      createdAt: now,
      expiresAt: now + SESSION_DURATION_MS,
    };

    await writeDb(db);
    return {
      ok: true,
      username: uCheck.username,
      token,
      gameData,
    };
  });
}

export async function loginAccount(
  rawUsername: unknown,
  rawPassword: unknown
): Promise<{
  ok: true;
  username: string;
  token: string;
  gameData: AccountGameData;
} | {
  ok: false;
  status: number;
  error: string;
}> {
  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) return { ok: false, status: 400, error: uCheck.error };

  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) return { ok: false, status: 400, error: pCheck.error };

  return withStoreLock(async () => {
    const db = await readDb();
    const user = db.users[uCheck.usernameKey];
    if (!user) {
      return { ok: false, status: 401, error: 'Invalid username or password.' };
    }

    const attemptHash = await hashPassword(pCheck.password, user.passwordSalt);
    const aBuf = Buffer.from(attemptHash, 'hex');
    const bBuf = Buffer.from(user.passwordHash, 'hex');
    if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
      return { ok: false, status: 401, error: 'Invalid username or password.' };
    }

    const now = Date.now();
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    db.sessions[tokenHash] = {
      tokenHash,
      usernameKey: user.usernameKey,
      createdAt: now,
      expiresAt: now + SESSION_DURATION_MS,
    };

    await writeDb(db);
    return {
      ok: true,
      username: user.username,
      token,
      gameData: sanitizeAccountGameData(user.gameData, user.username),
    };
  });
}

export async function getSessionAccount(
  token: string | undefined | null
): Promise<{ username: string; gameData: AccountGameData; updatedAt: number } | null> {
  if (!token || typeof token !== 'string') return null;
  return withStoreLock(async () => {
    const db = await readDb();
    const tokenHash = hashToken(token);
    const session = db.sessions[tokenHash];
    if (!session || session.expiresAt <= Date.now()) {
      return null;
    }
    const user = db.users[session.usernameKey];
    if (!user) return null;
    return {
      username: user.username,
      gameData: sanitizeAccountGameData(user.gameData, user.username),
      updatedAt: user.updatedAt,
    };
  });
}

export async function saveSessionGameData(
  token: string | undefined | null,
  rawGameData: unknown
): Promise<{ ok: true; savedAt: number } | { ok: false; status: number; error: string }> {
  if (!token || typeof token !== 'string') {
    return { ok: false, status: 401, error: 'Not signed in.' };
  }
  return withStoreLock(async () => {
    const db = await readDb();
    const tokenHash = hashToken(token);
    const session = db.sessions[tokenHash];
    if (!session || session.expiresAt <= Date.now()) {
      return { ok: false, status: 401, error: 'Session expired. Please sign in again.' };
    }
    const user = db.users[session.usernameKey];
    if (!user) {
      return { ok: false, status: 401, error: 'Account not found.' };
    }

    const now = Date.now();
    user.gameData = sanitizeAccountGameData(rawGameData, user.username);
    user.updatedAt = now;
    await writeDb(db);
    return { ok: true, savedAt: now };
  });
}

export async function logoutSession(token: string | undefined | null): Promise<void> {
  if (!token || typeof token !== 'string') return;
  await withStoreLock(async () => {
    const db = await readDb();
    const tokenHash = hashToken(token);
    if (db.sessions[tokenHash]) {
      delete db.sessions[tokenHash];
      await writeDb(db);
    }
  });
}
