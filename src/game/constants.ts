import type {
  CosmeticSlot,
  DragonCosmeticId,
  DragonPalette,
  DragonPatternId,
  DragonTierName,
  MatchBoostId,
} from '../types/game.ts';

export const WORLD_WIDTH = 6400;
export const WORLD_HEIGHT = 6400;
export const WORLD_PADDING = 100;

export const INITIAL_MASS = 0;
export const ELDER_RADIUS_THRESHOLD = 62; // Dragons >= 62px radius are Giant Elder Dragons & cannot hide in clouds
export const MAX_DRAGON_RADIUS = 104;

export const TREASURE_TARGET_COUNTS = {
  coin: 380,
  gem: 105,
  chest: 34,
};

export const AI_DRAGON_COUNT = 30;
export const MOUNTAIN_CLOUD_COUNT = 32;

export const DRAGON_PALETTES: DragonPalette[] = [
  {
    id: 'meadow',
    name: 'Meadow Emerald',
    primary: '#34D399',
    secondary: '#059669',
    belly: '#D1FAE5',
    wing: '#6EE7B7',
    wingEdge: '#047857',
    horn: '#FDE68A',
    accent: '#F59E0B',
  },
  {
    id: 'ember',
    name: 'Ember Ruby',
    primary: '#FB7185',
    secondary: '#E11D48',
    belly: '#FFE4E6',
    wing: '#FDA4AF',
    wingEdge: '#BE123C',
    horn: '#FEF08A',
    accent: '#F97316',
  },
  {
    id: 'azure',
    name: 'Sky Azure',
    primary: '#38BDF8',
    secondary: '#0284C7',
    belly: '#E0F2FE',
    wing: '#7DD3FC',
    wingEdge: '#0369A1',
    horn: '#FDE68A',
    accent: '#60A5FA',
  },
  {
    id: 'amethyst',
    name: 'Twilight Violet',
    primary: '#C084FC',
    secondary: '#9333EA',
    belly: '#F3E8FF',
    wing: '#D8B4FE',
    wingEdge: '#6B21A8',
    horn: '#FDE047',
    accent: '#EC4899',
  },
  {
    id: 'sunbeam',
    name: 'Sunbeam Gold',
    primary: '#FBBF24',
    secondary: '#D97706',
    belly: '#FEF3C7',
    wing: '#FDE68A',
    wingEdge: '#B45309',
    horn: '#FFFBEB',
    accent: '#EF4444',
  },
  {
    id: 'sakura',
    name: 'Blossom Coral',
    primary: '#F472B6',
    secondary: '#DB2777',
    belly: '#FCE7F3',
    wing: '#F9A8D4',
    wingEdge: '#9D174D',
    horn: '#FEF9C3',
    accent: '#FB923C',
  },
];

export const DRAGON_PATTERNS: { id: DragonPatternId; name: string; description: string }[] = [
  { id: 'classic', name: 'Royal Ridge', description: 'Clean dorsal crest scales' },
  { id: 'spots', name: 'Pebble Spots', description: 'Playful polka dots along wings' },
  { id: 'stripes', name: 'Tiger Bands', description: 'Curved stripes across the back' },
  { id: 'stars', name: 'Starlight', description: 'Twinkling star marks on wings' },
  { id: 'hearts', name: 'Sweetheart', description: 'Charming heart crest & wing tips' },
];

export const AI_DRAGON_NAMES: string[] = [
  'Pebble',
  'Cinder',
  'Bramble',
  'Pippin',
  'Zephyr',
  'Clover',
  'Nugget',
  'Saffron',
  'Thistle',
  'Glimmer',
  'Biscuit',
  'Fern',
  'Cobalt',
  'Maple',
  'Acorn',
  'Vesper',
  'Ignis',
  'Boreas',
  'Aurelius',
  'Obsidian',
  'Solstice',
  'Verdant',
  'Magnus',
  'Kronos',
  'Seraphina',
  'Valerius',
  'Nimbus',
  'Mossy',
];

export function massToRadius(mass: number): number {
  return Math.min(MAX_DRAGON_RADIUS, 20 + Math.sqrt(Math.max(0, mass)) * 1.15);
}

export function getDragonTier(radius: number): DragonTierName {
  if (radius < 30) return 'Hatchling';
  if (radius < 43) return 'Young Drake';
  if (radius < 55) return 'Sky Wyvern';
  if (radius < ELDER_RADIUS_THRESHOLD) return 'Royal Dragon';
  return 'Giant Elder';
}

export const PLAZA_WIDTH = 30000;
export const PLAZA_HEIGHT = 30000;
export const HUB_X = PLAZA_WIDTH * 0.5; // 15000
export const HUB_Y = PLAZA_HEIGHT * 0.5; // 15000
export const CENTER_SQUARE_MIN = 4200;
export const CENTER_SQUARE_MAX = 25800; // 21,600 x 21,600 (16x larger area than old 5,400 x 5,400!)
export const WING_MIN = HUB_X - 1000; // 14000
export const WING_MAX = HUB_X + 1000; // 16000
export const GATEWAY_THICKNESS = 720;
export const NORTH_GW_MIN = CENTER_SQUARE_MIN - GATEWAY_THICKNESS; // 3480
export const SOUTH_GW_MAX = CENTER_SQUARE_MAX + GATEWAY_THICKNESS; // 26520
export const WEST_GW_MIN = CENTER_SQUARE_MIN - GATEWAY_THICKNESS; // 3480
export const EAST_GW_MAX = CENTER_SQUARE_MAX + GATEWAY_THICKNESS; // 26520
export const OUTER_CITADEL_MIN = NORTH_GW_MIN - 2000; // 1480
export const OUTER_CITADEL_MAX = SOUTH_GW_MAX + 2000; // 28520
export const CITADEL_WORLD_MIN = OUTER_CITADEL_MIN - 200; // 1280
export const CITADEL_WORLD_MAX = OUTER_CITADEL_MAX + 200; // 28720
export const CITADEL_WORLD_SPAN = CITADEL_WORLD_MAX - CITADEL_WORLD_MIN; // 27440

export const BEST_SCORE_STORAGE_KEY = 'dragon_hoard_best_score_v1';
export const PLAYER_CONFIG_STORAGE_KEY = 'dragon_hoard_player_config_v1';
export const SCALES_STORAGE_KEY = 'dragon_hoard_scales_v1';
export const XP_STORAGE_KEY = 'dragon_hoard_xp_v1';
export const SHOP_INVENTORY_STORAGE_KEY = 'dragon_hoard_shop_inventory_v1';
export const SOCIAL_STATE_STORAGE_KEY = 'dragon_hoard_social_v1';
export const FOUNTAIN_LAST_CLAIMED_STORAGE_KEY = 'dragon_hoard_fountain_claimed_v1';
export const DAILY_CHALLENGES_STORAGE_KEY = 'dragon_hoard_daily_challenges_v1';
export const COZY_HOME_STORAGE_KEY = 'dragon_cozy_home_config_v1';

export const MAX_DRAGON_LEVEL = 30;

export const DRAGON_LEVEL_NAMES: string[] = [
  'Shellspark Pip',
  'Tiny Hatchling',
  'Pebble Whelp',
  'Ember Nibbler',
  'Fluffscale Sprout',
  'Cinder Fledgling',
  'Meadow Hopper',
  'Dewdrop Drake',
  'Breeze Runner',
  'Copper Winglet',
  'Cloud Skimmer',
  'Young Drake',
  'Ridge Glider',
  'Suncrest Flyer',
  'Gale Strider',
  'Sky Wyvern',
  'Frostpeak Soarer',
  'Stormwing Lancer',
  'Obsidian Talon',
  'Ruby Crest',
  'Royal Dragon',
  'Citadel Warden',
  'Magma Sovereign',
  'Arcane Archdrake',
  'Starlight Regent',
  'Aurora Leviathan',
  'Giant Elder',
  'Mythic Behemoth',
  'Astral Monarch',
  'Eternal Apex Wyrm',
];

export function getLevelName(level: number): string {
  const idx = Math.max(0, Math.min(DRAGON_LEVEL_NAMES.length - 1, Math.floor(level) - 1));
  return DRAGON_LEVEL_NAMES[idx];
}

export interface DragonLevelProgress {
  level: number;
  levelName: string;
  isMaxLevel: boolean;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  courtyardRadius: number;
  minigameRadius: number;
  battleBonusMass: number;
  previewRadius: number;
}

export function xpForNextLevel(level: number): number {
  const safeLvl = Math.max(1, Math.floor(level));
  return 420 + (safeLvl - 1) * 320 + Math.floor((safeLvl - 1) * (safeLvl - 1) * 28);
}

export function getDragonLevelProgress(totalXp: number): DragonLevelProgress {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let needed = xpForNextLevel(level);

  while (remaining >= needed && level < MAX_DRAGON_LEVEL) {
    remaining -= needed;
    level++;
    needed = xpForNextLevel(level);
  }

  const isMaxLevel = level >= MAX_DRAGON_LEVEL;
  const growthSteps = level - 1;
  const finalNeeded = isMaxLevel ? xpForNextLevel(MAX_DRAGON_LEVEL - 1) : needed;
  const finalCurrent = isMaxLevel ? finalNeeded : remaining;

  return {
    level,
    levelName: getLevelName(level),
    isMaxLevel,
    totalXp: Math.max(0, Math.floor(totalXp)),
    currentLevelXp: finalCurrent,
    nextLevelXp: finalNeeded,
    progressPct: isMaxLevel ? 100 : Math.min(100, Math.max(0, (remaining / needed) * 100)),
    courtyardRadius: 22 + growthSteps * 1.15,
    minigameRadius: 22 + growthSteps * 0.65,
    battleBonusMass: growthSteps * 12,
    previewRadius: 30 + growthSteps * 0.72,
  };
}

export interface PremiumPaletteEntry extends DragonPalette {
  price: number;
}

export const SHOP_PALETTES: PremiumPaletteEntry[] = [
  {
    id: 'mint_gelato',
    name: 'Mint Gelato',
    primary: '#5EEAD4',
    secondary: '#0F766E',
    belly: '#F0FDFA',
    wing: '#99F6E4',
    wingEdge: '#115E59',
    horn: '#FEF3C7',
    accent: '#F472B6',
    price: 70,
  },
  {
    id: 'desert_amber',
    name: 'Sunlit Amber',
    primary: '#FB923C',
    secondary: '#9A3412',
    belly: '#FFEDD5',
    wing: '#FDBA74',
    wingEdge: '#7C2D12',
    horn: '#FEF08A',
    accent: '#FACC15',
    price: 85,
  },
  {
    id: 'obsidian_flame',
    name: 'Volcanic Obsidian',
    primary: '#475569',
    secondary: '#0F172A',
    belly: '#FDBA74',
    wing: '#F97316',
    wingEdge: '#9A3412',
    horn: '#FDE047',
    accent: '#EF4444',
    price: 90,
  },
  {
    id: 'cotton_candy',
    name: 'Cloudberry Sherbet',
    primary: '#F9A8D4',
    secondary: '#BE185D',
    belly: '#FDF2F8',
    wing: '#93C5FD',
    wingEdge: '#1D4ED8',
    horn: '#FEF9C3',
    accent: '#38BDF8',
    price: 100,
  },
  {
    id: 'frost_opal',
    name: 'Frostpeak Opal',
    primary: '#A5F3FC',
    secondary: '#0E7490',
    belly: '#ECFEFF',
    wing: '#E0F2FE',
    wingEdge: '#0369A1',
    horn: '#F8FAFC',
    accent: '#67E8F9',
    price: 110,
  },
  {
    id: 'cyber_jade',
    name: 'Neon Jade',
    primary: '#10B981',
    secondary: '#064E3B',
    belly: '#A7F3D0',
    wing: '#34D399',
    wingEdge: '#047857',
    horn: '#67E8F9',
    accent: '#22D3EE',
    price: 125,
  },
  {
    id: 'cosmic_star',
    name: 'Starlight Arcane',
    primary: '#6366F1',
    secondary: '#312E81',
    belly: '#E0E7FF',
    wing: '#A78BFA',
    wingEdge: '#4C1D95',
    horn: '#FDE047',
    accent: '#38BDF8',
    price: 140,
  },
  {
    id: 'shadow_crimson',
    name: 'Crimson Nightwing',
    primary: '#9F1239',
    secondary: '#1E1B2E',
    belly: '#FECDD3',
    wing: '#E11D48',
    wingEdge: '#4C0519',
    horn: '#FBBF24',
    accent: '#FB7185',
    price: 150,
  },
  {
    id: 'royal_aurora',
    name: 'Aurora Borealis',
    primary: '#2DD4BF',
    secondary: '#4338CA',
    belly: '#CCFBF1',
    wing: '#C084FC',
    wingEdge: '#3730A3',
    horn: '#A5F3FC',
    accent: '#34D399',
    price: 175,
  },
  {
    id: 'golden_phoenix',
    name: 'Solar Phoenix',
    primary: '#FACC15',
    secondary: '#B45309',
    belly: '#FEF9C3',
    wing: '#FB7185',
    wingEdge: '#991B1B',
    horn: '#FFFFFF',
    accent: '#F97316',
    price: 230,
  },
];

export interface CosmeticItemDef {
  id: DragonCosmeticId;
  slot: CosmeticSlot;
  name: string;
  description: string;
  price: number;
  previewColor: string;
}

export const COSMETIC_CATALOG: CosmeticItemDef[] = [
  // Hats (12)
  {
    id: 'hat_beanie',
    slot: 'hat',
    name: 'Cozy Knit Beanie',
    description: 'Warm pom-pom beanie for Frostpeak Glade',
    price: 45,
    previewColor: '#F43F5E',
  },
  {
    id: 'hat_beret',
    slot: 'hat',
    name: 'Sky Painter Beret',
    description: 'Jaunty velvet beret for creative dragon artists',
    price: 50,
    previewColor: '#EC4899',
  },
  {
    id: 'hat_sakura',
    slot: 'hat',
    name: 'Sakura Blossom',
    description: 'Soft pink petals tucked behind your horns',
    price: 60,
    previewColor: '#F472B6',
  },
  {
    id: 'hat_chef',
    slot: 'hat',
    name: 'Tavern Chef Hat',
    description: 'Tall pleated toque for champion feast hunters',
    price: 70,
    previewColor: '#F8FAFC',
  },
  {
    id: 'hat_wizard',
    slot: 'hat',
    name: 'Arcane Wizard Hat',
    description: 'Starry pointed hat from Crystal Ruins',
    price: 95,
    previewColor: '#8B5CF6',
  },
  {
    id: 'hat_pirate',
    slot: 'hat',
    name: 'Sky Pirate Tricorn',
    description: 'Gold-trimmed captain hat for bold sky raiders',
    price: 105,
    previewColor: '#334155',
  },
  {
    id: 'hat_viking',
    slot: 'hat',
    name: 'Frostpeak Viking Helm',
    description: 'Forged iron helm with mighty curved horns',
    price: 125,
    previewColor: '#94A3B8',
  },
  {
    id: 'hat_tophat',
    slot: 'hat',
    name: 'Obsidian Top Hat',
    description: 'Sleek evening top hat with an emerald silk band',
    price: 140,
    previewColor: '#1E293B',
  },
  {
    id: 'hat_crown',
    slot: 'hat',
    name: 'Royal Dragon Crown',
    description: 'Gleaming gold crown with ruby jewel',
    price: 150,
    previewColor: '#FBBF24',
  },
  {
    id: 'hat_jester',
    slot: 'hat',
    name: 'Court Jester Cap',
    description: 'Playful twin-bell royal jester hat',
    price: 160,
    previewColor: '#A855F7',
  },
  {
    id: 'hat_halo',
    slot: 'hat',
    name: 'Sky Halo Ring',
    description: 'Floating golden ring above your head',
    price: 180,
    previewColor: '#FDE047',
  },
  {
    id: 'hat_crystal',
    slot: 'hat',
    name: 'Crystal Elder Antlers',
    description: 'Radiant prism antlers mined from Crystal Ruins',
    price: 240,
    previewColor: '#22D3EE',
  },

  // Accessories (9)
  {
    id: 'acc_bandana',
    slot: 'accessory',
    name: 'Ember Aviator Bandana',
    description: 'Wind-swept orange bandana tied around the neck',
    price: 45,
    previewColor: '#F97316',
  },
  {
    id: 'acc_glasses',
    slot: 'accessory',
    name: 'Cool Shades',
    description: 'Sleek tinted sunglasses for flexing in Courtyard',
    price: 55,
    previewColor: '#0EA5E9',
  },
  {
    id: 'acc_bowtie',
    slot: 'accessory',
    name: 'Dapper Bowtie',
    description: 'Sharp red-gold bowtie worn on your chest',
    price: 65,
    previewColor: '#EF4444',
  },
  {
    id: 'acc_scarf',
    slot: 'accessory',
    name: 'Frostpeak Cozy Scarf',
    description: 'Striped winter scarf fluttering smoothly behind you',
    price: 75,
    previewColor: '#38BDF8',
  },
  {
    id: 'acc_monocle',
    slot: 'accessory',
    name: 'Royal Golden Monocle',
    description: 'Polished gold monocle with delicate chain',
    price: 90,
    previewColor: '#FBBF24',
  },
  {
    id: 'acc_backpack',
    slot: 'accessory',
    name: 'Explorer Treasure Pack',
    description: 'Adventurer pack overflowing with shiny gold coins',
    price: 115,
    previewColor: '#D97706',
  },
  {
    id: 'acc_cape',
    slot: 'accessory',
    name: 'Hero Wing Cape',
    description: 'Flowing crimson banner cape while you fly',
    price: 120,
    previewColor: '#DC2626',
  },
  {
    id: 'acc_amulet',
    slot: 'accessory',
    name: 'Arcane Star Amulet',
    description: 'Glowing sapphire chest pendant on a golden cord',
    price: 135,
    previewColor: '#60A5FA',
  },
  {
    id: 'acc_angelwings',
    slot: 'accessory',
    name: 'Celestial Mantle',
    description: 'Radiant golden-white feathered shoulder plumes',
    price: 210,
    previewColor: '#FEF08A',
  },

  // Trails (9)
  {
    id: 'trail_bubbles',
    slot: 'trail',
    name: 'Lagoon Bubble Drift',
    description: 'Iridescent floating bubbles shimmering behind your tail',
    price: 60,
    previewColor: '#7DD3FC',
  },
  {
    id: 'trail_starlight',
    slot: 'trail',
    name: 'Starlight Aura',
    description: 'Twinkling golden sparkles trailing your tail',
    price: 85,
    previewColor: '#FDE047',
  },
  {
    id: 'trail_sakura',
    slot: 'trail',
    name: 'Sakura Petal Breeze',
    description: 'Soft cherry-blossom petals drifting in your wake',
    price: 90,
    previewColor: '#F9A8D4',
  },
  {
    id: 'trail_frost',
    slot: 'trail',
    name: 'Frostpeak Snowflakes',
    description: 'Crisp six-point ice crystals swirling as you soar',
    price: 105,
    previewColor: '#BAE6FD',
  },
  {
    id: 'trail_flame',
    slot: 'trail',
    name: 'Ember Trail',
    description: 'Glowing volcanic embers swirling behind you',
    price: 110,
    previewColor: '#F97316',
  },
  {
    id: 'trail_emerald',
    slot: 'trail',
    name: 'Scale Glitter Wake',
    description: 'Sparkling emerald and gold dragon scales',
    price: 130,
    previewColor: '#34D399',
  },
  {
    id: 'trail_lightning',
    slot: 'trail',
    name: 'Storm Bolt Surge',
    description: 'Crackling electric cyan lightning arcs behind your tail',
    price: 155,
    previewColor: '#22D3EE',
  },
  {
    id: 'trail_rainbow',
    slot: 'trail',
    name: 'Prism Aura',
    description: 'Shimmering rainbow sparks everywhere you soar',
    price: 165,
    previewColor: '#EC4899',
  },
  {
    id: 'trail_void',
    slot: 'trail',
    name: 'Abyssal Nebula',
    description: 'Swirling violet-magenta stardust orbs',
    price: 220,
    previewColor: '#C084FC',
  },
];

export interface BoostShopDef {
  id: MatchBoostId;
  name: string;
  description: string;
  price: number;
  accent: string;
}

export const SHOP_BOOSTS: BoostShopDef[] = [
  {
    id: 'boost_turbo',
    name: 'Turbo Wing Fuel',
    description: '+35% faster boost & rapid stamina regen in your next match',
    price: 30,
    accent: '#38BDF8',
  },
  {
    id: 'boost_magnet',
    name: 'Treasure Magnet Charm',
    description: 'Pulls nearby coins & gems toward your dragon in Battle Mode',
    price: 40,
    accent: '#34D399',
  },
  {
    id: 'boost_feast',
    name: 'Dragon Feast Headstart',
    description: 'Start your next Battle Mode run larger (+110 mass & 120 bonus score)',
    price: 45,
    accent: '#F472B6',
  },
  {
    id: 'boost_shield',
    name: 'Elder Guard Bubble',
    description: 'Blocks 1 fatal Giant Elder hit in Battle Mode and blasts away',
    price: 55,
    accent: '#F59E0B',
  },
  {
    id: 'boost_crown',
    name: 'Golden Hoard Aura',
    description: '+40% bonus score from every coin, gem & chest in your next match',
    price: 65,
    accent: '#FDE047',
  },
];
