import type {
  DailyChallengeEvent,
  DailyChallengeItem,
  DailyChallengesState,
} from '../types/game.ts';

export function getLocalDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface ChallengeTemplate {
  id: DailyChallengeEvent;
  title: string;
  description: string;
  target: number;
  rewardScales: number;
  rewardXp: number;
}

const CHALLENGE_POOL: ChallengeTemplate[] = [
  {
    id: 'roar_steal',
    title: 'Arcane Thief',
    description: 'Steal treasure or Scales using Roar [R] against dragons',
    target: 3,
    rewardScales: 55,
    rewardXp: 90,
  },
  {
    id: 'use_evade',
    title: 'Untouchable Wings',
    description: 'Trigger Wing Dodge [Q] to evade danger',
    target: 6,
    rewardScales: 40,
    rewardXp: 65,
  },
  {
    id: 'flame_cast',
    title: 'Scorched Earth',
    description: 'Unleash Fire trails [F] across biomes or arenas',
    target: 4,
    rewardScales: 35,
    rewardXp: 60,
  },
  {
    id: 'defeat_guard',
    title: 'Outlaw Slayer',
    description: 'Fight off Armored Courtyard Guards sent for your bounty',
    target: 2,
    rewardScales: 85,
    rewardXp: 140,
  },
  {
    id: 'play_minigame',
    title: 'Arena Challenger',
    description: 'Complete any minigames or Battle Mode runs',
    target: 3,
    rewardScales: 65,
    rewardXp: 110,
  },
  {
    id: 'win_rival',
    title: 'Rival Conqueror',
    description: 'Beat an AI rival in a minigame or Battle Mode',
    target: 2,
    rewardScales: 80,
    rewardXp: 130,
  },
  {
    id: 'collect_scales',
    title: 'Scale Gatherer',
    description: 'Pick up floating Dragon Scales around the Courtyard',
    target: 30,
    rewardScales: 50,
    rewardXp: 80,
  },
  {
    id: 'fountain_scoop',
    title: 'Fountain Blessing',
    description: 'Scoop your daily reward from Fountain of Sparks',
    target: 1,
    rewardScales: 30,
    rewardXp: 50,
  },
];

export const DAILY_ALL_CLEAR_BONUS = {
  scales: 120,
  xp: 200,
};

function hashDayKey(dayKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dayKey.length; i++) {
    h ^= dayKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createDailyChallengesForDay(dayKey: string): DailyChallengesState {
  // Always pick 5 quests deterministically for the calendar day
  let seed = hashDayKey(dayKey);
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Guarantee combat + guard + minigame variety every day
  const mandatory: DailyChallengeEvent[] = ['roar_steal', 'defeat_guard', 'play_minigame'];
  const rest = CHALLENGE_POOL.filter((t) => !mandatory.includes(t.id));
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }

  const chosenTemplates = [
    ...CHALLENGE_POOL.filter((t) => mandatory.includes(t.id)),
    ...rest.slice(0, 2),
  ];

  const challenges: DailyChallengeItem[] = chosenTemplates.map((tpl) => ({
    id: tpl.id,
    title: tpl.title,
    description: tpl.description,
    target: tpl.target,
    progress: 0,
    rewardScales: tpl.rewardScales,
    rewardXp: tpl.rewardXp,
    claimed: false,
  }));

  return {
    dayKey,
    challenges,
    bonusClaimed: false,
  };
}

export function normalizeDailyChallenges(
  raw: Partial<DailyChallengesState> | null | undefined
): DailyChallengesState {
  const today = getLocalDayKey();
  if (!raw || raw.dayKey !== today || !Array.isArray(raw.challenges) || raw.challenges.length === 0) {
    return createDailyChallengesForDay(today);
  }
  return {
    dayKey: today,
    challenges: raw.challenges.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      target: Math.max(1, c.target || 1),
      progress: Math.max(0, Math.min(c.target || 1, c.progress || 0)),
      rewardScales: Math.max(10, c.rewardScales || 25),
      rewardXp: Math.max(10, c.rewardXp || 40),
      claimed: Boolean(c.claimed),
    })),
    bonusClaimed: Boolean(raw.bonusClaimed),
  };
}

export function advanceDailyChallenge(
  state: DailyChallengesState,
  event: DailyChallengeEvent,
  amount = 1
): DailyChallengesState {
  const today = getLocalDayKey();
  const base = state.dayKey === today ? state : createDailyChallengesForDay(today);
  const inc = Math.max(1, Math.round(amount));

  let changed = false;
  const challenges = base.challenges.map((c) => {
    if (c.id !== event || c.progress >= c.target) return c;
    changed = true;
    return {
      ...c,
      progress: Math.min(c.target, c.progress + inc),
    };
  });

  if (!changed && base === state) return state;
  return {
    ...base,
    challenges,
  };
}
