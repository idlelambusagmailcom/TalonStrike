import type { DragonSocialRecord } from '../types/game.ts';

export interface BotSocialDefaultSeed {
  id: string;
  baseBestScore: number;
  initialLiveStatus: string;
}

export const BOT_SOCIAL_SEEDS: BotSocialDefaultSeed[] = [
  { id: 'ai-pyrowing', baseBestScore: 1680, initialLiveStatus: 'Ember Caldera · 1v1s' },
  { id: 'ai-cozyhoard', baseBestScore: 740, initialLiveStatus: 'Blossom Bazaar · Shopping' },
  { id: 'ai-snoozewyrm', baseBestScore: 285, initialLiveStatus: 'AFK · Napping' },
  { id: 'ai-skyguide', baseBestScore: 980, initialLiveStatus: 'Royal Courtyard · Guiding' },
  { id: 'ai-doodledrake', baseBestScore: 690, initialLiveStatus: 'Dressing Room · Styling' },
  { id: 'ai-turbozoomz', baseBestScore: 1340, initialLiveStatus: 'Frostpeak · Speedrunning' },
  { id: 'ai-mochibeans', baseBestScore: 590, initialLiveStatus: 'Crystal Ruins · Playing Tag' },
  { id: 'ai-kronos', baseBestScore: 2450, initialLiveStatus: 'Guarding Colosseum' },
  { id: 'egg-sunfire', baseBestScore: 150, initialLiveStatus: 'Hatchery · Cozy Nest #1' },
  { id: 'egg-starlight', baseBestScore: 160, initialLiveStatus: 'Hatchery · Cozy Nest #2' },
  { id: 'egg-frostveil', baseBestScore: 140, initialLiveStatus: 'Hatchery · Cozy Nest #3' },
  { id: 'egg-meadow', baseBestScore: 145, initialLiveStatus: 'Hatchery · Cozy Nest #4' },
  { id: 'egg-solar', baseBestScore: 190, initialLiveStatus: 'Hatchery · Cozy Nest #5' },
  { id: 'egg-nebula', baseBestScore: 175, initialLiveStatus: 'Hatchery · Cozy Nest #6' },
  { id: 'egg-magma', baseBestScore: 210, initialLiveStatus: 'Hatchery · Cozy Nest #7' },
  { id: 'egg-thunder', baseBestScore: 185, initialLiveStatus: 'Hatchery · Cozy Nest #8' },
  { id: 'egg-moonpearl', baseBestScore: 165, initialLiveStatus: 'Hatchery · Cozy Nest #9' },
  { id: 'egg-coral', baseBestScore: 155, initialLiveStatus: 'Hatchery · Cozy Nest #10' },
  { id: 'baby-emberling', baseBestScore: 420, initialLiveStatus: 'Playroom · Playing Tag' },
  { id: 'baby-frostpuff', baseBestScore: 390, initialLiveStatus: 'Playroom · Block Tower' },
  { id: 'baby-sparky', baseBestScore: 410, initialLiveStatus: 'Playroom · Toy Toss' },
  { id: 'baby-bramble', baseBestScore: 340, initialLiveStatus: 'Playroom · Snack Rug' },
  { id: 'baby-pipkin', baseBestScore: 360, initialLiveStatus: 'Playroom · Zoomies' },
  { id: 'baby-pebble', baseBestScore: 310, initialLiveStatus: 'Playroom · Cushion Pile' },
  { id: 'npc-barkeep-ember', baseBestScore: 950, initialLiveStatus: 'Behind Tavern Counter' },
];

export function createInitialSocialRecords(): Record<string, DragonSocialRecord> {
  const records: Record<string, DragonSocialRecord> = {};
  for (const seed of BOT_SOCIAL_SEEDS) {
    records[seed.id] = {
      dragonId: seed.id,
      friendStatus: 'none',
      bestScore: seed.baseBestScore,
      lastScore: Math.round(seed.baseBestScore * 0.65),
      wins: 0,
      losses: 0,
      liveStatus: seed.initialLiveStatus,
    };
  }
  return records;
}
