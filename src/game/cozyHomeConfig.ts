export type CozyDecorId =
  | 'golden_egg'
  | 'hoard_chest'
  | 'crystal_lamp'
  | 'plush_dragon'
  | 'bonsai_tree'
  | 'star_globe'
  | 'weapon_rack'
  | 'bookshelf';

export type NestThemeId = 'sunset' | 'emerald' | 'amethyst' | 'frost' | 'obsidian';
export type PetCompanionId = 'none' | 'ember_pup' | 'cloud_sprite' | 'gold_crab' | 'mini_owl';

export interface CozyHomeConfig {
  homeTitle: string;
  nestTheme: NestThemeId;
  companionPet: PetCompanionId;
  fireplaceLit: boolean;
  slots: [CozyDecorId, CozyDecorId, CozyDecorId, CozyDecorId];
}

export const COZY_DECOR_CATALOG: Record<
  CozyDecorId,
  { name: string; emoji: string; accent: string; desc: string }
> = {
  golden_egg: { name: 'Golden Hatch Egg', emoji: '🥚', accent: '#FBBF24', desc: 'A shimmering heirloom dragon egg.' },
  hoard_chest: { name: 'Treasury Hoard Chest', emoji: '🧰', accent: '#F59E0B', desc: 'Overflowing with royal Scales & gems.' },
  crystal_lamp: { name: 'Starlight Chandelier', emoji: '🔮', accent: '#C084FC', desc: 'Floating amethyst crystals lighting the room.' },
  plush_dragon: { name: 'Dragon Plushie', emoji: '🧸', accent: '#F472B6', desc: 'Super soft stuffed dragon friend.' },
  bonsai_tree: { name: 'Sakura Bonsai', emoji: '🌸', accent: '#FB7185', desc: 'Miniature blooming cherry blossom tree.' },
  star_globe: { name: 'Celestial Astrolabe', emoji: '🪐', accent: '#38BDF8', desc: 'Spinning brass orb charting all 5 biomes.' },
  weapon_rack: { name: 'Guardian Halberds', emoji: '⚔️', accent: '#94A3B8', desc: 'Ceremonial shields from the Royal Armory.' },
  bookshelf: { name: 'Lore Tome Shelf', emoji: '📚', accent: '#34D399', desc: 'Ancient scrolls on dragon flight mastery.' },
};

export const NEST_THEMES: Record<
  NestThemeId,
  { name: string; cushionColor: string; rimColor: string; previewClass: string }
> = {
  sunset: {
    name: 'Crimson Velvet',
    cushionColor: '#FB7185',
    rimColor: '#F59E0B',
    previewClass: 'from-rose-500/40 to-amber-500/30 border-rose-400/60',
  },
  emerald: {
    name: 'Forest Moss',
    cushionColor: '#34D399',
    rimColor: '#14B8A6',
    previewClass: 'from-emerald-500/40 to-teal-500/30 border-emerald-400/60',
  },
  amethyst: {
    name: 'Starlight Velvet',
    cushionColor: '#A855F7',
    rimColor: '#E879F9',
    previewClass: 'from-violet-500/40 to-fuchsia-500/30 border-violet-400/60',
  },
  frost: {
    name: 'Cloud Frost',
    cushionColor: '#38BDF8',
    rimColor: '#BAE6FD',
    previewClass: 'from-sky-400/40 to-cyan-400/30 border-sky-300/60',
  },
  obsidian: {
    name: 'Obsidian Gold',
    cushionColor: '#475569',
    rimColor: '#FBBF24',
    previewClass: 'from-slate-700/70 to-amber-600/30 border-amber-400/60',
  },
};

export const COMPANION_PETS: Array<{ id: PetCompanionId; name: string; emoji: string; color: string }> = [
  { id: 'none', name: 'Quiet Solo Nest', emoji: '✨', color: '#94A3B8' },
  { id: 'ember_pup', name: 'Ember Drake Pup', emoji: '🦎', color: '#FB923C' },
  { id: 'cloud_sprite', name: 'Fluffy Cloud Wisp', emoji: '☁️', color: '#E0F2FE' },
  { id: 'gold_crab', name: 'Treasure Coin Crab', emoji: '🦀', color: '#FBBF24' },
  { id: 'mini_owl', name: 'Starlight Owlet', emoji: '🦉', color: '#C084FC' },
];

export const DEFAULT_COZY_CONFIG: CozyHomeConfig = {
  homeTitle: 'Warm Cozy Dragon Lair',
  nestTheme: 'sunset',
  companionPet: 'ember_pup',
  fireplaceLit: true,
  slots: ['hoard_chest', 'crystal_lamp', 'plush_dragon', 'bonsai_tree'],
};

export function normalizeCozyHomeConfig(input: unknown): CozyHomeConfig {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_COZY_CONFIG, slots: [...DEFAULT_COZY_CONFIG.slots] };
  }
  const parsed = input as Partial<CozyHomeConfig>;
  const validSlots =
    Array.isArray(parsed.slots) &&
    parsed.slots.length === 4 &&
    parsed.slots.every((s) => typeof s === 'string' && s in COZY_DECOR_CATALOG);
  return {
    homeTitle:
      typeof parsed.homeTitle === 'string' && parsed.homeTitle.trim()
        ? parsed.homeTitle.trim().slice(0, 48)
        : DEFAULT_COZY_CONFIG.homeTitle,
    nestTheme:
      parsed.nestTheme && parsed.nestTheme in NEST_THEMES
        ? parsed.nestTheme
        : DEFAULT_COZY_CONFIG.nestTheme,
    companionPet:
      parsed.companionPet && COMPANION_PETS.some((p) => p.id === parsed.companionPet)
        ? parsed.companionPet
        : DEFAULT_COZY_CONFIG.companionPet,
    fireplaceLit:
      typeof parsed.fireplaceLit === 'boolean' ? parsed.fireplaceLit : true,
    slots: validSlots
      ? ([...parsed.slots!] as [CozyDecorId, CozyDecorId, CozyDecorId, CozyDecorId])
      : [...DEFAULT_COZY_CONFIG.slots],
  };
}

