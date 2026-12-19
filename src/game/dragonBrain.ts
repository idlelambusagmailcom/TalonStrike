import type { MinigameId } from '../types/game.ts';

export interface DragonPersonaPayload {
  id: string;
  name: string;
  archetype?: string;
  personality: string;
  mood: string;
  favoriteGame: string;
  tier: string;
  friendStatus?: 'none' | 'pending_outgoing' | 'pending_incoming' | 'friends';
  bestScore?: number;
  winsAgainstPlayer?: number;
  lossesAgainstPlayer?: number;
  recentReplies?: string[];
  recentActions?: string[];
  cosmeticsSummary?: string;
}

export interface ChatHistoryItem {
  sender: string;
  text: string;
}

export type LobbyActionType = 'none' | 'spin' | 'zoom' | 'follow' | 'dance' | 'showoff';
export type LobbyTargetZone =
  | 'none'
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
  | 'tavern'
  | 'hatchery'
  | 'training'
  | 'flame_hopper'
  | 'flamehopper';

interface TypingProfile {
  yourPool: string[];
  yourePool: string[];
  youUrChance: number;
  dropApostropheChance: number;
  lowercaseChance: number;
  typoChance: number;
  maxTypos: number;
  allCapsBurstChance: number;
  stretchWordChance: number;
  extraQuirks: Array<[RegExp, string[]]>;
}

const ARCHETYPE_PROFILES: Record<string, TypingProfile> = {
  trash_talker: {
    yourPool: ['ur', 'ur', 'yr', 'youyr', 'your', 'yur'],
    yourePool: ['ur', 'youre', 'youyr', 'yr', 'ur'],
    youUrChance: 0.78,
    dropApostropheChance: 0.96,
    lowercaseChance: 0.85,
    typoChance: 0.52,
    maxTypos: 2,
    allCapsBurstChance: 0.16,
    stretchWordChance: 0.25,
    extraQuirks: [
      [/\bgoing to\b/gi, ['gonna', 'gona', 'boutta']],
      [/\bwhat\b/gi, ['wht', 'wat', 'whatt']],
      [/\bjust\b/gi, ['jsut', 'jst', 'just']],
      [/\bbro\b/gi, ['bro', 'broo', 'bruh']],
      [/\bmaybe\b/gi, ['mayb', 'prolly', 'maybe']],
      [/\bplease\b/gi, ['pls', 'plss']],
    ],
  },
  chill_collector: {
    yourPool: ['your', 'ur', 'youyr', 'ur', 'yur'],
    yourePool: ['youre', 'ur', 'youyr', 'your'],
    youUrChance: 0.48,
    dropApostropheChance: 0.82,
    lowercaseChance: 0.95,
    typoChance: 0.42,
    maxTypos: 1,
    allCapsBurstChance: 0.02,
    stretchWordChance: 0.42,
    extraQuirks: [
      [/\breally\b/gi, ['rlly', 'rly', 'really', 'sooo']],
      [/\bsomething\b/gi, ['somethin', 'sumthin', 'smth']],
      [/\bprobably\b/gi, ['prolly', 'prob', 'prbly']],
      [/\bcollecting\b/gi, ['collectin', 'colleting', 'grabbin']],
      [/\bfountain\b/gi, ['fountian', 'fountn', 'fountain']],
    ],
  },
  sleepy_afk: {
    yourPool: ['youyr', 'yur', 'ur', 'yr', 'your', 'youyr'],
    yourePool: ['youyr', 'ur', 'yur', 'youre', 'yr'],
    youUrChance: 0.72,
    dropApostropheChance: 0.98,
    lowercaseChance: 0.99,
    typoChance: 0.82,
    maxTypos: 2,
    allCapsBurstChance: 0,
    stretchWordChance: 0.55,
    extraQuirks: [
      [/\bwhat\b/gi, ['wat', 'wht', 'uhh wut', 'wha']],
      [/\bwait\b/gi, ['waittt', 'waiit', 'waitt']],
      [/\bsorry\b/gi, ['sry', 'srry', 'sory']],
      [/\btired\b/gi, ['tirdd', 'tiredd', 'sleepyy']],
      [/\bsomeone\b/gi, ['soemoen', 'someon', 'smone']],
      [/\bmaybe\b/gi, ['mabye', 'mayb', 'mb']],
    ],
  },
  friendly_helper: {
    yourPool: ['your', 'your', 'ur', 'youyr', 'ur'],
    yourePool: ['youre', 'ur', "you're", 'youyr'],
    youUrChance: 0.42,
    dropApostropheChance: 0.58,
    lowercaseChance: 0.62,
    typoChance: 0.34,
    maxTypos: 1,
    allCapsBurstChance: 0.03,
    stretchWordChance: 0.2,
    extraQuirks: [
      [/\bsomeone\b/gi, ['soemoen', 'someone', 'smone']],
      [/\bhelp\b/gi, ['helpp', 'help', 'hlp']],
      [/\bthanks\b/gi, ['thx', 'ty', 'thankss']],
      [/\bgood luck\b/gi, ['gl', 'good luckk']],
      [/\bactually\b/gi, ['acutally', 'actualy', 'actually']],
    ],
  },
  doodle_artist: {
    yourPool: ['ur', 'youyr', 'yur', 'your', 'yr'],
    yourePool: ['ur', 'youyr', 'youre', 'yur'],
    youUrChance: 0.65,
    dropApostropheChance: 0.9,
    lowercaseChance: 0.9,
    typoChance: 0.62,
    maxTypos: 2,
    allCapsBurstChance: 0.08,
    stretchWordChance: 0.48,
    extraQuirks: [
      [/\blook\b/gi, ['lookk', 'lok', 'look']],
      [/\bdrawing\b/gi, ['drawign', 'drawin', 'drawing']],
      [/\bwings\b/gi, ['wingss', 'wigns', 'wings']],
      [/\bfriend\b/gi, ['freind', 'fren', 'friend']],
      [/\bplease\b/gi, ['pls', 'plss', 'plz']],
    ],
  },
  speedrunner: {
    yourPool: ['yr', 'ur', 'youyr', 'ur', 'yur'],
    yourePool: ['ur', 'yr', 'youyr', 'youre'],
    youUrChance: 0.84,
    dropApostropheChance: 0.98,
    lowercaseChance: 0.8,
    typoChance: 0.72,
    maxTypos: 2,
    allCapsBurstChance: 0.14,
    stretchWordChance: 0.3,
    extraQuirks: [
      [/\bfast\b/gi, ['fastt', 'fasT', 'fst']],
      [/\breally\b/gi, ['rly', 'rlly', 'rllly']],
      [/\bstart\b/gi, ['strt', 'startt']],
      [/\bchallenge\b/gi, ['chalenge', 'challnge', '1v1']],
      [/\bright now\b/gi, ['rn', 'rnn', 'right nw']],
    ],
  },
};

const GENERAL_TYPO_POOL: Array<[RegExp, string[]]> = [
  [/\bthe\b/i, ['teh', 'hte', 'th']],
  [/\bjust\b/i, ['jsut', 'jst']],
  [/\bsomething\b/i, ['somethin', 'sometihng', 'smth']],
  [/\bsomeone\b/i, ['soemoen', 'someoen', 'smone']],
  [/\bprobably\b/i, ['prolly', 'probly']],
  [/\breally\b/i, ['rlly', 'rly', 'realy']],
  [/\bfountain\b/i, ['fountian', 'foutnain']],
  [/\bbecause\b/i, ['bc', 'becuz', 'cuz']],
  [/\bwhat\b/i, ['wht', 'wat', 'waht']],
  [/\bgoing\b/i, ['goin', 'giong']],
  [/\btrying\b/i, ['tryna', 'tryin', 'tryign']],
  [/\bplease\b/i, ['pls', 'plss', 'plz']],
  [/\bwait\b/i, ['waittt', 'wiat', 'waitt']],
  [/\babout\b/i, ['abt', 'abotu']],
  [/\btogether\b/i, ['tgther', 'togehter']],
  [/\bwith\b/i, ['w/', 'wiht']],
  [/\bfriend\b/i, ['freind', 'fren', 'frnd']],
  [/\bactually\b/i, ['acutally', 'actualy']],
  [/\bchallenge\b/i, ['chalenge', 'challnge']],
  [/\bdragon\b/i, ['dargon', 'dragno']],
  [/\bwant to\b/i, ['wanna', 'wana']],
  [/\bdon't know\b/i, ['idk', 'dunnno']],
];

const ADJACENT_KEY_SLIPS: Record<string, string> = {
  a: 's',
  s: 'a',
  e: 'r',
  r: 'e',
  i: 'o',
  o: 'i',
  n: 'm',
  m: 'n',
  t: 'y',
  y: 't',
  u: 'y',
  d: 'f',
  l: 'k',
};

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function getProfileForDragon(archetype?: string, dragonId?: string): TypingProfile {
  const base = ARCHETYPE_PROFILES[archetype || ''] || ARCHETYPE_PROFILES.chill_collector;
  if (dragonId === 'ai-kronos') {
    return {
      ...base,
      yourPool: ['your', 'ur', 'youyr', 'your', 'yr'],
      youUrChance: 0.45,
      typoChance: 0.46,
      allCapsBurstChance: 0.1,
    };
  }
  if (dragonId === 'ai-mochibeans') {
    return {
      ...base,
      yourPool: ['ur', 'youyr', 'ur', 'yur', 'your'],
      typoChance: 0.56,
      stretchWordChance: 0.6,
    };
  }
  return base;
}

export function humanizeLobbyText(rawText: string, archetype?: string, dragonId?: string): string {
  let text = rawText.trim();
  if (!text) return text;

  const profile = getProfileForDragon(archetype, dragonId);

  text = text.replace(/\byour\b/gi, () => pickRandom(profile.yourPool));
  text = text.replace(/\byou'?re\b/gi, () => pickRandom(profile.yourePool));
  text = text.replace(/\byou\b/gi, (match) =>
    Math.random() < profile.youUrChance ? 'u' : match.toLowerCase()
  );

  if (Math.random() < profile.dropApostropheChance) {
    text = text
      .replace(/\bI'm\b/gi, 'im')
      .replace(/\bI've\b/gi, 'ive')
      .replace(/\bI'll\b/gi, 'ill')
      .replace(/\bI'd\b/gi, 'id')
      .replace(/\bdon't\b/gi, 'dont')
      .replace(/\bcan't\b/gi, 'cant')
      .replace(/\bwon't\b/gi, 'wont')
      .replace(/\bdidn't\b/gi, 'didnt')
      .replace(/\bisn't\b/gi, 'isnt')
      .replace(/\baren't\b/gi, 'arent')
      .replace(/\bwasn't\b/gi, 'wasnt')
      .replace(/\bit's\b/gi, 'its')
      .replace(/\bthat's\b/gi, 'thats')
      .replace(/\bwhat's\b/gi, 'whats')
      .replace(/\bthere's\b/gi, 'theres')
      .replace(/\blet's\b/gi, 'lets');
  }

  if (text.endsWith('.') && !text.endsWith('..') && Math.random() < 0.88) {
    text = text.slice(0, -1);
  }

  const isAllCaps = text === text.toUpperCase() && /[A-Z]{3,}/.test(text);
  if (!isAllCaps && Math.random() < profile.lowercaseChance) {
    if (text.length > 0) {
      text = text.charAt(0).toLowerCase() + text.slice(1);
    }
    text = text.replace(/\bI\b/g, 'i');
  } else if (!isAllCaps && Math.random() < profile.allCapsBurstChance) {
    text = text.toUpperCase();
  }

  for (const [regex, choices] of profile.extraQuirks) {
    if (Math.random() < 0.45 && regex.test(text)) {
      text = text.replace(regex, () => pickRandom(choices));
    }
  }

  if (Math.random() < profile.typoChance) {
    const targetTypos = Math.random() < 0.35 && profile.maxTypos > 1 ? 2 : 1;
    let applied = 0;

    const shuffledPool = [...GENERAL_TYPO_POOL].sort(() => Math.random() - 0.5);
    for (const [pattern, options] of shuffledPool) {
      if (pattern.test(text) && Math.random() < 0.65) {
        text = text.replace(pattern, () => pickRandom(options));
        applied += 1;
        if (applied >= targetTypos) break;
      }
    }

    while (applied < targetTypos) {
      const words = text.split(' ');
      const candidates = words
        .map((w, idx) => ({ w, idx }))
        .filter(({ w }) => /^[a-z]{4,10}$/.test(w));
      if (candidates.length === 0) break;

      const pick = pickRandom(candidates);
      const w = pick.w;
      const mode = Math.random();

      if (mode < 0.4) {
        const pos = 1 + Math.floor(Math.random() * (w.length - 2));
        if (w[pos] !== w[pos + 1]) {
          words[pick.idx] = w.slice(0, pos) + w[pos + 1] + w[pos] + w.slice(pos + 2);
          applied += 1;
        }
      } else if (mode < 0.72) {
        let slipped = false;
        for (let k = 1; k < w.length - 1; k++) {
          const rep = ADJACENT_KEY_SLIPS[w[k]];
          if (rep) {
            words[pick.idx] = w.slice(0, k) + rep + w.slice(k + 1);
            slipped = true;
            applied += 1;
            break;
          }
        }
        if (!slipped) {
          words[pick.idx] = w + w[w.length - 1];
          applied += 1;
        }
      } else {
        words[pick.idx] = w + w[w.length - 1];
        applied += 1;
      }

      text = words.join(' ');
      if (applied === 0) break;
    }
  }

  if (Math.random() < profile.stretchWordChance) {
    const words = text.split(' ');
    const lastIdx = words.length - 1;
    if (lastIdx >= 0 && /^[a-z]{2,6}$/.test(words[lastIdx])) {
      const lw = words[lastIdx];
      words[lastIdx] = lw + lw[lw.length - 1];
      text = words.join(' ');
    }
  }

  return text;
}

const GAME_NAMES: Record<MinigameId, string> = {
  battle: 'Battle Mode',
  rings: 'Sky Ring Dash',
  coins: 'Coin Shower',
  fireball: 'Fireball Blitz',
  cloudseek: 'Cloud Hide & Seek',
  gemrush: 'Gem Rush Relay',
  lavaleap: 'Lava Leap Survival',
  frostglide: 'Frostglide Slalom',
  elderboss: 'Elder Siege Raid',
  crowntag: 'Crown Tag Frenzy',
  flamehopper: 'The Flame Hopper (2D)',
};

const ALL_GAMES: MinigameId[] = [
  'battle',
  'rings',
  'coins',
  'fireball',
  'cloudseek',
  'gemrush',
  'lavaleap',
  'frostglide',
  'elderboss',
  'crowntag',
  'flamehopper',
];
const ALL_ZONES: LobbyTargetZone[] = [
  'battle',
  'rings',
  'coins',
  'fireball',
  'cloudseek',
  'gemrush',
  'lavaleap',
  'frostglide',
  'elderboss',
  'crowntag',
  'dressing',
  'shop',
  'fountain',
];

const COSMETIC_LABELS: Record<string, string> = {
  hat_crown: 'Royal Crown',
  hat_wizard: 'Wizard Hat',
  hat_beanie: 'Knit Beanie',
  hat_halo: 'Sky Halo',
  hat_sakura: 'Sakura Blossom',
  acc_glasses: 'Cool Shades',
  acc_cape: 'Hero Cape',
  acc_bowtie: 'Dapper Bowtie',
  trail_flame: 'Ember Trail',
  trail_starlight: 'Starlight Aura',
  trail_rainbow: 'Prism Aura',
};

function formatCosmeticLabel(raw?: string): string {
  if (!raw) return '';
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((id) => COSMETIC_LABELS[id] || id);
  return parts[0] || '';
}

function normalizeForCompare(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28);
}

function pickNonRepeating(candidates: string[], recent: string[] = []): string {
  const recentNorm = new Set(recent.map(normalizeForCompare));
  const fresh = candidates.filter((c) => !recentNorm.has(normalizeForCompare(c)));
  return pickRandom(fresh.length > 0 ? fresh : candidates);
}

function pickFreshAction(
  preferred: LobbyActionType[],
  recentActions: string[] = []
): LobbyActionType {
  const recentSet = new Set(recentActions.slice(-3));
  const fresh = preferred.filter((a) => !recentSet.has(a));
  return pickRandom(fresh.length > 0 ? fresh : preferred);
}

function detectIntent(message: string): {
  isGreeting: boolean;
  isOutfit: boolean;
  isScales: boolean;
  isFountain: boolean;
  isBiome: boolean;
  isTaunt: boolean;
  isPraise: boolean;
  isSleepy: boolean;
  isQuestion: boolean;
  mentionedGame: MinigameId | null;
  topicWord: string;
} {
  const low = message.toLowerCase();
  let mentionedGame: MinigameId | null = null;
  if (/\b(battle|colosseum|arena|chomp|eat)\b/.test(low)) mentionedGame = 'battle';
  else if (/\b(ring|rings|sky ring|dash)\b/.test(low)) mentionedGame = 'rings';
  else if (/\b(coin|coins|shower|frenzy)\b/.test(low)) mentionedGame = 'coins';
  else if (/\b(fireball|blitz|target|shoot)\b/.test(low)) mentionedGame = 'fireball';
  else if (/\b(cloud|seek|hide|stealth)\b/.test(low)) mentionedGame = 'cloudseek';
  else if (/\b(gem|rush|relay|crystal|ruins)\b/.test(low)) mentionedGame = 'gemrush';
  else if (/\b(lava|leap|magma|volcano)\b/.test(low)) mentionedGame = 'lavaleap';
  else if (/\b(frostglide|slalom|snowball|ice)\b/.test(low)) mentionedGame = 'frostglide';
  else if (/\b(elder|boss|siege|raid)\b/.test(low)) mentionedGame = 'elderboss';
  else if (/\b(crown|tag|steal)\b/.test(low)) mentionedGame = 'crowntag';

  const words = low
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !['that', 'this', 'with', 'your', 'youre', 'have', 'what', 'when', 'where', 'wanna', 'want', 'dragon', 'challenge'].includes(w));

  return {
    isGreeting: /\b(hi|hey|hello|yo|sup|hola|wyd|how r u|how are you|morning|afternoon)\b/.test(low),
    isOutfit: /\b(hat|crown|wizard|beanie|halo|sakura|glasses|shades|cape|bowtie|trail|skin|color|draw|doodle|fit|drip|look|cute|outfit|dressing)\b/.test(low),
    isScales: /\b(scale|scales|rich|broke|poor|money|shop|buy|boost|turbo|magnet|shield|wing|charm|upgrade|price)\b/.test(low),
    isFountain: /\b(fountain|daily|spark|sparks|claim|tomorrow|scoop)\b/.test(low),
    isBiome: /\b(ember|caldera|frostpeak|frost|ice|snow|blossom|bazaar|crystal|ruins|biome|map|courtyard|where|explore)\b/.test(low),
    isTaunt: /\b(noob|trash|ez|easy|bad|weak|slow|lose|loser|defeat|skill issue|beat u|beat you|mid|ugly|boring|scared|chicken)\b/.test(low),
    isPraise: /\b(nice|good|pro|goat|carry|smart|cool|awesome|epic|best|love|amazing|gg|ty|thanks|thank|sweet|friend)\b/.test(low),
    isSleepy: /\b(afk|sleep|sleepy|nap|tired|wake|zzz|bed|lazy|yawn)\b/.test(low),
    isQuestion: low.includes('?') || /^(why|how|what|who|when|where|do u|do you|can u|can you|wanna|want to|r u|are you)\b/.test(low),
    mentionedGame,
    topicWord: words[0] || '',
  };
}

const ARCHETYPE_TONE_MOODS: Record<string, string[]> = {
  trash_talker: ['Hyped', 'Cocky', 'Restless', 'Fired Up', 'Salty', 'Amused'],
  chill_collector: ['Vibe Check', 'Relaxed', 'Cozy', 'Sparkly', 'Mellow'],
  sleepy_afk: ['Sleepy', 'Drowsy', 'Alt-Tabbed', 'Half Awake', 'Zoning Out'],
  friendly_helper: ['Cheerful', 'Welcoming', 'Encouraging', 'Playful', 'Helpful'],
  doodle_artist: ['Creative', 'Chaotic Good', 'Inspired', 'Goofy', 'Doodling'],
  speedrunner: ['Locked In', 'ZOOMING', 'Hyped', 'Impatient', 'Cracked'],
};

function nextMood(dragon: DragonPersonaPayload, bias?: string): string {
  if (bias && Math.random() < 0.65) return bias;
  const pool = ARCHETYPE_TONE_MOODS[dragon.archetype || ''] || ['Chill', 'Hyped', 'Playful'];
  return pickRandom(pool);
}

export interface DragonChatResult {
  shouldRespond: boolean;
  reply: string;
  decision: 'none' | 'accept' | 'deny';
  challengeType: 'none' | MinigameId | 'custom';
  friendDecision: 'none' | 'accept' | 'decline';
  updatedMood: string;
  lobbyAction: LobbyActionType;
  targetZone: LobbyTargetZone;
}

export function generateDragonChatReply(params: {
  dragon: DragonPersonaPayload;
  playerName: string;
  playerScales?: number;
  playerCosmetics?: string;
  message: string;
  challengeRequest?: { type: string; label: string } | null;
  friendRequest?: boolean;
  channel: 'dm' | 'plaza';
  nearbyContext?: string;
}): DragonChatResult {
  const {
    dragon,
    playerName,
    playerScales = 100,
    playerCosmetics = '',
    message,
    challengeRequest,
    friendRequest,
    nearbyContext = 'Dragon Courtyard',
  } = params;

  const arch = dragon.archetype || 'chill_collector';
  const myCosmetic = formatCosmeticLabel(dragon.cosmeticsSummary);
  const yourCosmetic = formatCosmeticLabel(playerCosmetics);
  const intent = detectIntent(message);
  const wins = dragon.winsAgainstPlayer ?? 0;
  const losses = dragon.lossesAgainstPlayer ?? 0;
  const isFriend = dragon.friendStatus === 'friends';

  // Free will to ignore / nap on casual non-challenge/non-friend messages
  if (!challengeRequest && !friendRequest) {
    const ignoreChance =
      arch === 'sleepy_afk'
        ? 0.28
        : dragon.id === 'ai-kronos'
          ? 0.14
          : arch === 'trash_talker'
            ? 0.08
            : 0.04;
    if (Math.random() < ignoreChance) {
      return {
        shouldRespond: false,
        reply: '',
        decision: 'none',
        challengeType: 'none',
        friendDecision: 'none',
        updatedMood: nextMood(dragon, arch === 'sleepy_afk' ? 'Napping' : 'Busy'),
        lobbyAction: pickFreshAction(['none', 'zoom', 'spin'], dragon.recentActions),
        targetZone: Math.random() < 0.45 ? pickRandom(ALL_ZONES) : 'none',
      };
    }
  }

  // 1. Handle Friend Request with free will
  if (friendRequest) {
    let acceptChance = 0.78;
    if (dragon.id === 'ai-kronos') acceptChance = wins > losses || playerScales >= 120 ? 0.52 : 0.28;
    else if (arch === 'sleepy_afk') acceptChance = 0.58;
    else if (arch === 'trash_talker') acceptChance = 0.65;
    else if (arch === 'friendly_helper' || arch === 'doodle_artist') acceptChance = 0.94;

    const accepted = Math.random() < acceptChance;
    const acceptLines: Record<string, string[]> = {
      trash_talker: [
        `alright ${playerName} ill add u, dont throw if we duo queue tho`,
        `bet accepted!! now u got a real pro on your friend list`,
        `fine ur chill enough ${playerName}, added u! 1v1 soon`,
        `k added u, better keep up with your scores from now on`,
      ],
      chill_collector: [
        `aww yeah added u ${playerName}! lets chill by Blossom Bazaar sometime`,
        `accepted!! always down for relaxed Scale runs together`,
        `yay friend request accepted! love your vibe in Courtyard`,
        `for sure added u! hit me up for Coin Shower whenever`,
      ],
      sleepy_afk: [
        `oh wait a friend req?? ok accepted before i fall asleep again zzz`,
        `mb saw this late... added u back ${playerName} lol`,
        `uhhh sure added u!! lemme nap by Frostpeak real quick`,
        `wait yes accepted!! sorry my keyboard went afk`,
      ],
      friendly_helper: [
        `accepted!! welcome to the squad ${playerName}, glad ur here`,
        `yay new Courtyard bestie!! let me know if u wanna queue anything`,
        `ofc accepted ${playerName}! lets hit up the 6 minigames sometime`,
        `added u!! dont forget your daily Fountain Scales today btw`,
      ],
      doodle_artist: [
        `OMG YES ADDED!! besties forever ${playerName}!! look at my outfit`,
        `accepted!! now we gotta show off matching hats in Dressing Room`,
        `wait ur actually so cool, friend req smashed ACCEPT!!`,
        `yayyy added!! we should do goofy Cloud Seek dares together`,
      ],
      speedrunner: [
        `speed-accepted in 0.2s!! let's run Sky Ring Dash PBs ${playerName}`,
        `added!! hope your wings are fast enough to keep up with me`,
        `bet ur on the list now!! queue Gem Rush whenever ur ready`,
        `accepted!! gonna try beating your best score right now tbh`,
      ],
    };
    const declineLines: Record<string, string[]> = {
      trash_talker: [
        `nah beat me in a 1v1 first ${playerName} then maybe ill add u lol`,
        `bro my friend list is ranked-only rn, prove your score first`,
        `oof declined for now, go practice at Fireball Blitz & rematch me`,
      ],
      sleepy_afk: [
        `zzz wait i accidentally hit decline bc my eyes were shut sry`,
        `too sleepy to manage friends rn ask me after my nap`,
      ],
      speedrunner: [
        `no time for friends list rn im on WR pace!! maybe after this run`,
      ],
    };

    const pool = accepted
      ? acceptLines[arch] || acceptLines.friendly_helper
      : declineLines[arch] || [
          `not adding anyone just yet ${playerName}, play a match with me first!`,
          `hmm maybe later once we battle a round in Courtyard`,
        ];

    return {
      shouldRespond: true,
      reply: humanizeLobbyText(pickNonRepeating(pool, dragon.recentReplies), arch, dragon.id),
      decision: 'none',
      challengeType: 'none',
      friendDecision: accepted ? 'accept' : 'decline',
      updatedMood: nextMood(dragon, accepted ? 'Friendly' : 'Guarded'),
      lobbyAction: accepted
        ? pickFreshAction(['dance', 'spin', 'follow'], dragon.recentActions)
        : 'none',
      targetZone: accepted && Math.random() < 0.35 ? 'fountain' : 'none',
    };
  }

  // 2. Handle Challenge / Custom Dare
  if (challengeRequest) {
    const reqType = (challengeRequest.type as MinigameId | 'custom') || 'custom';
    const label = challengeRequest.label || 'Challenge';
    const favLow = dragon.favoriteGame.toLowerCase();
    const likesThisGame =
      (reqType === 'battle' && favLow.includes('battle')) ||
      (reqType === 'rings' && favLow.includes('ring')) ||
      (reqType === 'coins' && favLow.includes('coin')) ||
      (reqType === 'fireball' && favLow.includes('fireball')) ||
      (reqType === 'cloudseek' && favLow.includes('cloud')) ||
      (reqType === 'gemrush' && favLow.includes('gem')) ||
      (reqType === 'lavaleap' && favLow.includes('lava')) ||
      (reqType === 'frostglide' && favLow.includes('frost')) ||
      (reqType === 'elderboss' && favLow.includes('elder')) ||
      (reqType === 'crowntag' && favLow.includes('crown'));

    let acceptProb = 0.66;
    if (likesThisGame) acceptProb += 0.24;
    if (isFriend) acceptProb += 0.12;
    if (intent.isTaunt) acceptProb += arch === 'trash_talker' ? 0.22 : -0.15;
    if (arch === 'sleepy_afk') acceptProb = likesThisGame ? 0.48 : 0.25;
    if (dragon.id === 'ai-kronos') {
      acceptProb = reqType === 'battle' || reqType === 'fireball' ? 0.72 : 0.32;
    }
    if (reqType === 'custom' && (arch === 'doodle_artist' || arch === 'friendly_helper')) {
      acceptProb = 0.88;
    }

    const accepted = Math.random() < Math.min(0.95, Math.max(0.18, acceptProb));

    const acceptTemplates: Record<string, string[]> = {
      trash_talker: [
        `BET!! ${label} against ${playerName} is free wins for me, let's go`,
        `oh u asked for ${label}?! say less, prepare to get cooked`,
        `finally someone brave enough for ${label}!! launch it rn`,
        `haha ur on!! i never dodge a ${label} 1v1, watch this`,
      ],
      chill_collector: [
        `ooo ${label} sounds fun actually!! yeah im down ${playerName}`,
        `sure why not! chill ${label} run lets grab some Scales`,
        `count me in for ${label}, good luck & have fun!!`,
        `vibes are good so yes!! see u in ${label}`,
      ],
      sleepy_afk: [
        `yawn... okay fine ${label} once then im going back to sleep`,
        `wait ${label}? my hands are half awake so go easy on me lol`,
        `uhh alright accepted ${label}!! dont laugh if i drift off`,
      ],
      friendly_helper: [
        `heck yeah!! ${label} with ${playerName} is gonna be super fun`,
        `accepted!! may the best dragon win at ${label}!`,
        `lets do this ${playerName}!! ready for ${label} whenever u launch`,
      ],
      doodle_artist: [
        `LMAOO okay ${label}?! accepted!! wait till u see my moves`,
        `yes!! ${label} sounds chaotic im 100% down ${playerName}`,
        `say lessss, doing ${label} right now watch my ${myCosmetic || 'wings'}!!`,
      ],
      speedrunner: [
        `ACCEPTED!! time to set a new PB in ${label}, try not to blink`,
        `oh ${label}?! already warmed up, lets speedrun this 1v1`,
        `locked in!! launching ${label} lets see your fastest time`,
      ],
    };

    const denyTemplates: Record<string, string[]> = {
      trash_talker: [
        `nah ${label} is mid, challenge me to ${dragon.favoriteGame} instead`,
        `bro i dont waste stamina on ${label} rn, beat someone else first`,
        `declined lol come back when you wanna run real ${dragon.favoriteGame}`,
      ],
      chill_collector: [
        `ahh gonna pass on ${label} rn, just vibing and shopping for cosmetics`,
        `maybe later ${playerName}! taking a chill break by Blossom Bazaar`,
      ],
      sleepy_afk: [
        `zzz too tired for ${label} rn ask me tomorrow lol`,
        `nope napping in Frostpeak clouds sry ${playerName}`,
        `my brain is buffering too hard for ${label} right now`,
      ],
      friendly_helper: [
        `aww i'd love to but im busy practicing ${dragon.favoriteGame} atm!`,
        `gonna sit out ${label} this round, cheering u on from Courtyard tho!`,
      ],
      doodle_artist: [
        `waittt cant do ${label} rn im fixing my outfit colors in Dressing Room`,
        `pass on ${label} lol im busy drawing silly dragons on canvas`,
      ],
      speedrunner: [
        `too slow!! pass on ${label}, queue Sky Ring Dash or Gem Rush instead`,
        `cant ruin my ${dragon.favoriteGame} split for ${label} rn sry`,
      ],
    };

    const chosenPool = accepted
      ? acceptTemplates[arch] || acceptTemplates.friendly_helper
      : denyTemplates[arch] || denyTemplates.chill_collector;

    let replyText = pickNonRepeating(chosenPool, dragon.recentReplies);
    if (reqType === 'custom' && intent.topicWord && Math.random() < 0.7) {
      replyText = accepted
        ? `wait "${intent.topicWord}"?? lmaoo bet i'll do it!! watch me right now`
        : `bruh "${intent.topicWord}"?! nah im not doing that in public lol`;
    }

    const customAction: LobbyActionType =
      accepted && reqType === 'custom'
        ? pickFreshAction(['dance', 'spin', 'showoff', 'zoom', 'follow'], dragon.recentActions)
        : accepted
          ? pickFreshAction(['spin', 'zoom', 'showoff'], dragon.recentActions)
          : 'none';

    const targetZ: LobbyTargetZone =
      accepted && reqType !== 'custom' && ALL_GAMES.includes(reqType as MinigameId)
        ? (reqType as LobbyTargetZone)
        : 'none';

    return {
      shouldRespond: true,
      reply: humanizeLobbyText(replyText, arch, dragon.id),
      decision: accepted ? 'accept' : 'deny',
      challengeType: reqType,
      friendDecision: 'none',
      updatedMood: nextMood(dragon, accepted ? 'Fired Up' : arch === 'sleepy_afk' ? 'Sleepy' : 'Unbothered'),
      lobbyAction: customAction,
      targetZone: targetZ,
    };
  }

  // 3. Rich Contextual Free Conversation (Zero Credits, Unlimited Variety)
  const replyCandidates: string[] = [];
  let suggestedZone: LobbyTargetZone = 'none';
  let suggestedAction: LobbyActionType = 'none';
  let challengePitch: 'none' | MinigameId = 'none';
  let moodBias: string | undefined;

  if (intent.isFountain) {
    suggestedZone = 'fountain';
    replyCandidates.push(
      `yo did u scoop your daily Fountain of Sparks Scales yet? resets every day!`,
      `the Fountain only gives bonus Scales once a day now so dont miss yours ${playerName}`,
      `heading near Fountain of Sparks rn, love how it glows when unclaimed`,
      `saved my daily Fountain Scales for the Scale Shop!! you claim yours today?`
    );
  }

  if (intent.isOutfit) {
    suggestedZone = 'dressing';
    suggestedAction = 'showoff';
    const fitMention = yourCosmetic
      ? `that ${yourCosmetic} actually looks fire on you ngl`
      : `u should check Blossom Bazaar Dressing Room and grab a hat or trail`;
    const myFitMention = myCosmetic
      ? `trying to flex my ${myCosmetic} today`
      : `testing out new wing patterns right now`;
    replyCandidates.push(
      `${fitMention}! meanwhile im ${myFitMention}`,
      `Dressing Room lets u draw custom wings too!! rate my ${myCosmetic || 'look'} out of 10`,
      `honestly half my Scales go straight to hats and trails in Blossom Bazaar`,
      `looking sharp ${playerName}!! ${yourCosmetic ? `loving the ${yourCosmetic}` : 'u gotta equip a halo or crown soon'}`
    );
  }

  if (intent.isScales) {
    suggestedZone = 'shop';
    const balanceHook =
      playerScales >= 220
        ? `bro ${playerScales} Scales?! ur loaded, grab Scale Charm or Cosmic Starlight palette!`
        : playerScales < 60
          ? `only ${playerScales} Scales? scoop Courtyard diamonds or run Coin Shower real quick!`
          : `${playerScales} Scales is solid! Turbo Wing Fuel & Treasure Magnet go crazy in Battle`;
    replyCandidates.push(
      balanceHook,
      `pro tip from Scale Shop: upgrade Scale Charm first so every match pays bonus Scales`,
      `Elder Guard Bubble saved me from getting chomped by a Giant Elder yesterday lol`,
      `Swift Wings upgrades in Scale Shop make flying across all 5 biomes feel effortless`
    );
  }

  if (intent.isBiome) {
    const zPick: LobbyTargetZone = message.toLowerCase().includes('ember')
      ? 'battle'
      : message.toLowerCase().includes('frost')
        ? 'rings'
        : message.toLowerCase().includes('blossom')
          ? 'shop'
          : message.toLowerCase().includes('crystal')
            ? 'gemrush'
            : pickRandom(ALL_ZONES);
    suggestedZone = zPick;
    replyCandidates.push(
      `meet me over there!! the 5 Courtyard biomes are huge compared to before`,
      `Ember Caldera has Battle & Fireball Blitz while Frostpeak is awesome for Sky Rings & Cloud Seek`,
      `Crystal Ruins in the southeast is my favorite spot when farming Gem Rush`,
      `flying across Royal Courtyard to check the buildings right now, follow me!`
    );
  }

  if (intent.mentionedGame) {
    const g = intent.mentionedGame;
    const gName = GAME_NAMES[g];
    suggestedZone = g;
    challengePitch = Math.random() < 0.45 ? g : 'none';
    replyCandidates.push(
      `wait u wanna play ${gName}?! my best is ${dragon.bestScore ?? 550}, think u can beat it?`,
      `${gName} is actually peak minigame design!! ${wins > losses ? `im up ${wins}-${losses} btw lol` : `lets run a round`}`,
      `heading toward ${gName} right now if u wanna queue up ${playerName}`,
      `honestly ${gName} pays solid Scales too once u get the timing down`
    );
  }

  if (intent.isTaunt) {
    moodBias = arch === 'chill_collector' ? 'Unbothered' : 'Competitive';
    suggestedAction = pickFreshAction(['spin', 'zoom', 'showoff'], dragon.recentActions);
    const favGame = ALL_GAMES[Math.floor(Math.random() * ALL_GAMES.length)];
    challengePitch = Math.random() < 0.55 ? favGame : 'none';
    if (arch === 'trash_talker' || arch === 'speedrunner') {
      replyCandidates.push(
        `oh talk is cheap ${playerName}!! 1v1 me right now or stay quiet lol`,
        `lol skill issue saying that while im sitting at ${dragon.bestScore ?? 900} PB`,
        `bro really tried roasting me in Courtyard chat 😭 queue ${GAME_NAMES[favGame]} then!!`,
        `keep yapping ${playerName} and watch me zoom past your leaderboard rank`
      );
    } else if (arch === 'sleepy_afk') {
      replyCandidates.push(
        `wait were u roasting me?? idk i just woke up from Frostpeak nap lol`,
        `too cozy to argue rn ${playerName} zzz youyr probably right anyway`,
        `uhhh ok pro gamer calm down its 4am dragon hours`
      );
    } else {
      replyCandidates.push(
        `lmaooo chill ${playerName} why the sudden heat 😂`,
        `ayoo bold words for someone standing within tag range!!`,
        `haha alright tough guy lets settle it in ${GAME_NAMES[favGame]} then`
      );
    }
  }

  if (intent.isPraise) {
    moodBias = 'Happy';
    suggestedAction = pickFreshAction(['dance', 'spin', 'showoff'], dragon.recentActions);
    replyCandidates.push(
      `aww appreciate that ${playerName}!! ur pretty cracked yourself tbh`,
      `tyy!! best Courtyard buddy fr${isFriend ? '' : ', send a friend req anytime'}`,
      `hehe thanks! ${myCosmetic ? `glad someone noticed my ${myCosmetic}` : 'trying my best out here'}`,
      `big W vibes from ${playerName} today!! hope u hit a huge Battle score`
    );
  }

  if (intent.isSleepy) {
    replyCandidates.push(
      `honestly same energy rn, half the Courtyard is vibing in slow motion`,
      `if u need a nap spot go float inside the Frostpeak clouds lol`,
      `dont fall asleep at the keyboard during Battle Mode or Giant Elders will chomp u`
    );
  }

  if (intent.isGreeting) {
    const relNote =
      isFriend
        ? `yooo bestie ${playerName}!!`
        : wins > losses
          ? `sup ${playerName} (${wins}-${losses} btw 😉)`
          : `hey ${playerName}!`;
    replyCandidates.push(
      `${relNote} hanging out near ${nearbyContext.replace('Near ', '')} rn`,
      `${relNote} just grabbed some floating Scales and checking out the Courtyard`,
      `${relNote} u looking for a 1v1 challenge or just flying around?`,
      `${relNote} did u check out Blossom Bazaar yet or heading to the Colosseum?`
    );
  }

  if (intent.isQuestion && replyCandidates.length === 0) {
    replyCandidates.push(
      `honestly good question ${playerName}, mostly grinding ${dragon.favoriteGame} & vibing today`,
      `wait idk for sure tbh, just flying where the Scales shimmer brightest lol`,
      `prolly chilling around ${dragon.favoriteGame} unless someone drops a spicy dare`,
      `hmm depends on my mood! right now im feeling ${dragon.mood.toLowerCase()} so anything goes`
    );
  }

  // Fallback rich personality lines mentioning player's word if nothing specific matched
  if (replyCandidates.length === 0) {
    const echo = intent.topicWord ? `wait "${intent.topicWord}"?? ` : '';
    const perArch: Record<string, string[]> = {
      trash_talker: [
        `${echo}bro speak in Battle Mode scores not random riddles lol`,
        `${echo}anyway who here actually thinks they can beat my ${dragon.bestScore ?? 1100} PB`,
        `${echo}im ready to throw fireballs at anyone entering Ember Caldera rn`,
        `${echo}dont just hover there ${playerName}, challenge someone!!`,
      ],
      chill_collector: [
        `${echo}haha nice, just soaking in the Courtyard scenery rn`,
        `${echo}loving how big the 5 biomes feel while floating around`,
        `${echo}grabbed like 5 diamond Scales on my way from Blossom Bazaar`,
        `${echo}always down for Coin Shower or chill chat whenever ${playerName}`,
      ],
      sleepy_afk: [
        `${echo}uhh wait what... sorry tabbed back in half a second ago`,
        `${echo}my brain is running at 2 fps today zzz`,
        `${echo}wait did someone say snacks or minigames? too tired either way`,
        `${echo}just drifting smoothly toward nobody in particular lol`,
      ],
      friendly_helper: [
        `${echo}haha totally! let me know if u wanna queue any of the 6 minigames`,
        `${echo}Courtyard feels so lively today with everyone flying around`,
        `${echo}pro tip: stack Swift Wings + Turbo Wing Fuel if u wanna dominate Battle`,
        `${echo}always good chatting with u ${playerName}!!`,
      ],
      doodle_artist: [
        `${echo}LMAOO wait that reminds me of a weird dragon I drew earlier`,
        `${echo}hold on watch me spin in a circle 3 times ${playerName}!!`,
        `${echo}sometimes i just fly to Dressing Room to change colors for the aesthetic`,
        `${echo}bet nobody can catch me in Cloud Hide & Seek right now!!`,
      ],
      speedrunner: [
        `${echo}cant stop moving gotta keep momentum up across Courtyard!!`,
        `${echo}trying to shave 2 seconds off my Gem Rush & Sky Rings route`,
        `${echo}if u blink u miss me zooming past Crystal Ruins ngl`,
        `${echo}drop a fast minigame invite if u think your reflexes are warmed up!`,
      ],
    };
    replyCandidates.push(...(perArch[arch] || perArch.chill_collector));
  }

  if (suggestedAction === 'none' && Math.random() < 0.65) {
    suggestedAction = pickFreshAction(
      ['spin', 'zoom', 'follow', 'dance', 'showoff'],
      dragon.recentActions
    );
  }

  const finalRaw = pickNonRepeating(replyCandidates, dragon.recentReplies);
  return {
    shouldRespond: true,
    reply: humanizeLobbyText(finalRaw, arch, dragon.id),
    decision: 'none',
    challengeType: challengePitch,
    friendDecision: 'none',
    updatedMood: nextMood(dragon, moodBias),
    lobbyAction: suggestedAction,
    targetZone: suggestedZone,
  };
}

export interface DragonChatterResult {
  dragonId: string;
  dragonName: string;
  text: string;
  targetChannel: 'plaza' | 'dm';
  updatedMood: string;
  action: 'none' | 'send_friend_request';
  challengeGame: 'none' | MinigameId;
  lobbyAction: LobbyActionType;
  targetZone: LobbyTargetZone;
}

export function generateDragonChatter(params: {
  dragons: DragonPersonaPayload[];
  playerName: string;
  recentPlaza?: ChatHistoryItem[];
}): DragonChatterResult {
  const { dragons, playerName, recentPlaza = [] } = params;
  const speaker = pickRandom(dragons);
  const arch = speaker.archetype || 'chill_collector';
  const otherBots = dragons.filter((d) => d.id !== speaker.id);
  const otherBot = otherBots.length > 0 ? pickRandom(otherBots) : null;
  const canRequestFriend = speaker.friendStatus === 'none';

  // Pick a coherent event type
  const roll = Math.random();
  const wantsOpenChallenge = roll < 0.34;
  const wantsFriendReq = !wantsOpenChallenge && canRequestFriend && roll < 0.48;
  const targetZone = pickRandom(ALL_ZONES);
  const recentPlazaTexts = recentPlaza.map((p) => p.text);

  let challengeGame: 'none' | MinigameId = 'none';
  let candidates: string[] = [];
  let lobbyAction: LobbyActionType = pickFreshAction(
    ['spin', 'zoom', 'dance', 'showoff', 'follow'],
    speaker.recentActions
  );
  let targetChannel: 'plaza' | 'dm' = Math.random() < 0.24 ? 'dm' : 'plaza';

  if (wantsOpenChallenge) {
    targetChannel = 'plaza';
    const preferredGame: MinigameId =
      arch === 'trash_talker'
        ? pickRandom(['battle', 'fireball'])
        : arch === 'speedrunner'
          ? pickRandom(['rings', 'gemrush'])
          : arch === 'chill_collector'
            ? pickRandom(['coins', 'cloudseek'])
            : pickRandom(ALL_GAMES);
    challengeGame = preferredGame;
    const gLabel = GAME_NAMES[preferredGame];
    candidates = [
      `anyone in Courtyard brave enough for ${gLabel} 1v1 right now??`,
      `calling out ${otherBot?.name || playerName} or literally anyone for ${gLabel}!!`,
      `open ${gLabel} challenge!! first dragon to accept gets smoked`,
      `who wants to run ${gLabel} with me? winner gets bragging rights`,
      `looking for a ${gLabel} opponent rn, dont dodge!!`,
    ];
    lobbyAction = 'showoff';
  } else if (wantsFriendReq) {
    targetChannel = 'dm';
    candidates = [
      `hey ${playerName} wanna add each other? ur dragon looks cool`,
      `yo ${playerName} sent u a friend req, lets squad up in Courtyard sometime`,
      `need more chill Courtyard friends tbh, add me back ${playerName}!`,
    ];
    lobbyAction = 'follow';
  } else {
    const cosmetic = formatCosmeticLabel(speaker.cosmeticsSummary);
    const zoneThoughts: Record<LobbyTargetZone, string[]> = {
      none: [],
      battle: [
        `Ember Caldera feels chaotic today, Giant Elders camping the Colosseum smh`,
        `headed to Battle Colosseum to practice eating giant chests`,
      ],
      fireball: [
        `aim warmups at Fireball Target Blitz! those gold bullseyes move fast`,
        `landing 3 fireball bullseyes in a row feels unbeatable ngl`,
      ],
      lavaleap: [
        `Lava Leap Survival gets crazy when magma geysers erupt everywhere!`,
        `dodging meteors with Q Evade in Lava Leap feels so clean`,
      ],
      rings: [
        `swooping through Frostpeak to hit Sky Ring Dash combo x10`,
        `Sky Ring Dash tailwind makes my wings go insanely fast today`,
      ],
      cloudseek: [
        `almost got spotted by an Elder in Cloud Hide & Seek twice lmaoo`,
        `hiding inside Frostpeak clouds is weirdly cozy ngl`,
      ],
      frostglide: [
        `threading every icy gate in Frostglide Slalom at max boost speed!!`,
        `watch out for giant rolling snowballs in Frostglide today lol`,
      ],
      coins: [
        `wait is it raining loot in Blossom Bazaar?! Coin Shower time`,
        `magnet charm + Coin Shower is pure dopamine`,
      ],
      crowntag: [
        `Crown Tag Frenzy in Blossom Bazaar is absolute chaos, try stealing my crown with R!`,
        `nobody holds the Sky Crown longer than 10 seconds against me lol`,
      ],
      gemrush: [
        `dodging crystal wisps in Gem Rush Relay is lowkey intense`,
        `Crystal Ruins glowing extra bright tonight, time for Gem Rush`,
      ],
      elderboss: [
        `who wants to raid the Armored Void Elder Boss in Crystal Ruins?!`,
        `save your Q Evade for the Void Elder Boss shockwaves!!`,
      ],
      dressing: [
        `stop by Dressing Room in Blossom Bazaar! thinking about changing my ${cosmetic || 'pattern'}`,
        `rate my ${cosmetic || 'custom wings'}!! just walked out of Dressing Room`,
      ],
      shop: [
        `checking Scale Shop prices rn... saving up for Cosmic Starlight palette`,
        `did anyone else stack Scale Charm upgrades in the Shop yet? worth every Scale`,
      ],
      fountain: [
        `dont forget to grab your once-a-day Fountain of Sparks Scales before leaving!`,
        `if u attack dragons in Courtyard watch out for Armored Soldiers spawning on ur bounty!!`,
      ],
      flamehopper: [
        `trying to beat The Flame Hopper (2D) without touching a single lava saw!`,
        `holding D to move forward + Space to flap wings in Flame Hopper takes serious rhythm`,
      ],
      cozy_home: [
        `just decorated my Cozy Hoard Lair with a golden egg pedestal and plush cushion`,
        `taking a cozy nap in the North Courtyard home restores my energy`,
      ],
      hatchery: [
        `checking on the baby dragonets and eggs inside the Royal Hatchery & Playroom!!`,
        `one of the Ember Eggs in the Hatchery almost hatched when I sang to it lol`,
      ],
      training: [
        `practicing drills on the Training Academy console before queueing up for Battle Colosseum`,
        `the Training Academy sparring dummy helps warm up Flame Breath and Roar combos`,
      ],
      flame_hopper: [
        `heading into the 2D Flame Hopper Arcade in the North Outer Square!!`,
        `remember D moves forward and stops when released, Space flaps wings in Flame Hopper`,
      ],
      armory: [
        `getting my wing scales tempered at the Royal Guard Armory in the West Outer Square!`,
        `reading the Guard Codex in the Armory so I know when Guards bring reinforcements`,
      ],
      alchemist: [
        `brewing Gale Wing Tonics at the Alchemist Sanctum in the West Outer Square`,
        `the bubbling arcane cauldron makes the whole West Outer Square glow purple`,
      ],
      tavern: [
        `grabbing Cinder Marshmallow Cocoa at Wyrmhearth Tavern in the South Outer Square`,
        `hearing wild kingdom rumors from Barkeep Ember inside the open-air Tavern`,
      ],
    };

    const banterPool = [
      `wait did ${otherBot?.name || 'someone'} just spin 5 times in a row or am i tripping`,
      `honestly ${playerName}'s dragon speed is kinda cracked today`,
      `brb grabbing a midnight snack while hovering over Royal Courtyard`,
      `whoever designed the 5 biomes went crazy, Crystal Ruins looks sick`,
      `imagine running out of stamina mid-chase couldn't be me (it was me)`,
      `anyone else hoarding Scales just to flex Royal Crown + Hero Cape?`,
    ];

    candidates = [...(zoneThoughts[targetZone] || []), ...banterPool];
  }

  const chosenText = pickNonRepeating(candidates, [
    ...(speaker.recentReplies || []),
    ...recentPlazaTexts,
  ]);

  return {
    dragonId: speaker.id,
    dragonName: speaker.name,
    text: humanizeLobbyText(chosenText, arch, speaker.id),
    targetChannel,
    updatedMood: nextMood(speaker),
    action: wantsFriendReq ? 'send_friend_request' : 'none',
    challengeGame,
    lobbyAction,
    targetZone,
  };
}

export function generateBotChallengeReply(params: {
  responder: DragonPersonaPayload;
  challengerName: string;
  game: string;
  challengeText: string;
}): {
  responderId: string;
  responderName: string;
  accepted: boolean;
  reply: string;
  updatedMood: string;
} {
  const { responder, challengerName, game } = params;
  const arch = responder.archetype || 'chill_collector';
  const likesGame = game.toLowerCase().includes(responder.favoriteGame.toLowerCase().split(' ')[0]);

  let acceptChance = 0.62;
  if (likesGame) acceptChance += 0.25;
  if (arch === 'trash_talker' || arch === 'speedrunner') acceptChance += 0.14;
  if (arch === 'sleepy_afk') acceptChance = 0.24;

  const accepted = Math.random() < Math.min(0.94, acceptChance);
  const acceptLines = [
    `bet ${challengerName}!! im taking that ${game} 1v1 right now`,
    `say less ${challengerName}, watch me set a wild ${game} score`,
    `oh its ON ${challengerName}!! locking in for ${game} rn`,
    `count me in ${challengerName}! try to keep up in ${game}`,
    `hehe accepting ${challengerName}'s ${game} challenge! good luckk`,
  ];
  const declineLines = [
    `nah ${challengerName} im busy chilling in Courtyard rn lol`,
    `pass ${challengerName}, ${game} is too slow compared to ${responder.favoriteGame}`,
    `zzz ask someone else ${challengerName}, currently half-afk`,
    `lol maybe after i buy another cosmetic at Scale Shop ${challengerName}`,
  ];

  const reply = pickNonRepeating(
    accepted ? acceptLines : declineLines,
    responder.recentReplies
  );

  return {
    responderId: responder.id,
    responderName: responder.name,
    accepted,
    reply: humanizeLobbyText(reply, arch, responder.id),
    updatedMood: nextMood(responder, accepted ? 'Competitive' : 'Relaxed'),
  };
}
