import React, { useState } from 'react';
import { Award, Flame, Heart, Home, Shield, Sparkles, X } from 'lucide-react';
import { DragonLevelProgress } from '../game/constants';
import {
  COMPANION_PETS,
  COZY_DECOR_CATALOG,
  CozyDecorId,
  CozyHomeConfig,
  DEFAULT_COZY_CONFIG,
  NEST_THEMES,
  NestThemeId,
  PetCompanionId,
} from '../game/cozyHomeConfig';
import { DragonPalette, DragonPatternId, EquippedCosmetics } from '../types/game';
import { soundFX } from '../utils/sound';

interface CozyHomeModalProps {
  playerName: string;
  scales: number;
  levelProgress: DragonLevelProgress;
  playerPalette: DragonPalette;
  playerPattern: DragonPatternId;
  playerCosmetics: EquippedCosmetics;
  bestBattleScore: number;
  initialConfig?: CozyHomeConfig;
  inlineDrawer?: boolean;
  onConfigChange?: (config: CozyHomeConfig) => void;
  onAddScales: (amount: number) => void;
  onClose: () => void;
}

const DECOR_IDS = Object.keys(COZY_DECOR_CATALOG) as CozyDecorId[];
const THEME_IDS = Object.keys(NEST_THEMES) as NestThemeId[];

export const CozyHomeModal: React.FC<CozyHomeModalProps> = ({
  playerName,
  scales,
  levelProgress,
  playerPalette,
  playerCosmetics,
  bestBattleScore,
  initialConfig,
  inlineDrawer = false,
  onConfigChange,
  onAddScales,
  onClose,
}) => {
  const [config, setConfig] = useState<CozyHomeConfig>(() => {
    const base = initialConfig || DEFAULT_COZY_CONFIG;
    return {
      ...base,
      homeTitle: base.homeTitle || `${playerName}'s Cozy Hoard Lair`,
    };
  });
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [restedNotice, setRestedNotice] = useState(false);

  const updateConfig = (updater: (prev: CozyHomeConfig) => CozyHomeConfig) => {
    setConfig((prev) => {
      const next = updater(prev);
      onConfigChange?.(next);
      return next;
    });
  };

  const handleRestInNest = () => {
    soundFX.playGem();
    onAddScales(15);
    setRestedNotice(true);
    window.setTimeout(() => setRestedNotice(false), 3000);
  };

  const handlePlaceItemInSlot = (decorId: CozyDecorId) => {
    soundFX.playCoin();
    updateConfig((prev) => {
      const nextSlots = [...prev.slots] as [CozyDecorId, CozyDecorId, CozyDecorId, CozyDecorId];
      nextSlots[activeSlot] = decorId;
      return { ...prev, slots: nextSlots };
    });
  };

  const activePet =
    COMPANION_PETS.find((p) => p.id === config.companionPet) || COMPANION_PETS[0];
  const activeTheme = NEST_THEMES[config.nestTheme] || NEST_THEMES.sunset;

  const wrapperClass = inlineDrawer
    ? 'fixed inset-0 z-30 pointer-events-none flex items-center justify-end p-3 sm:p-5'
    : 'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4';

  const cardClass = inlineDrawer
    ? 'pointer-events-auto w-full max-w-xl bg-slate-900/95 backdrop-blur-md border border-pink-500/45 rounded-3xl shadow-2xl text-slate-100 overflow-hidden flex flex-col max-h-[84vh]'
    : 'w-full max-w-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-pink-500/40 rounded-3xl shadow-2xl text-slate-100 overflow-hidden flex flex-col max-h-[90vh]';

  return (
    <div className={wrapperClass}>
      <div className={cardClass}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-pink-950/25">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-pink-500/20 border border-pink-400/50 flex items-center justify-center text-pink-300 shadow-lg shrink-0">
              <Home className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-pink-300 truncate">
                {config.homeTitle}
              </h2>
              <p className="text-[11px] text-pink-200/75 truncate">
                South Building Gateway · Open-Air Interior Customizer
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
            aria-label="Close Customizer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Interactive Lair Showcase */}
          <div className={`rounded-2xl border p-4 bg-gradient-to-r ${activeTheme.previewClass}`}>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-16 h-16 rounded-2xl border-2 border-amber-400/60 shadow-xl flex items-center justify-center relative shrink-0"
                  style={{ backgroundColor: playerPalette.primary }}
                >
                  <span className="text-2xl">🐲</span>
                  {playerCosmetics.hat && <span className="absolute -top-2.5 -right-2 text-lg">👑</span>}
                  {config.companionPet !== 'none' && (
                    <span
                      title={activePet.name}
                      className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-slate-900 border border-amber-300/60 flex items-center justify-center text-sm shadow-lg"
                    >
                      {activePet.emoji}
                    </span>
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-500/20 text-pink-200 border border-pink-400/30">
                      Lv.{levelProgress.level} · {levelProgress.levelName}
                    </span>
                    <span className="text-xs text-amber-300 font-mono-num font-bold">
                      {scales.toLocaleString()} Scales
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 mt-1">
                    {config.fireplaceLit ? '🔥 Hearth blazing live' : '🕯️ Hearth unlit'} ·{' '}
                    {config.companionPet !== 'none' ? `Pet: ${activePet.name}` : 'Solo Quiet'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRestInNest}
                className="px-4 py-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-slate-950 font-bold text-xs shadow-lg flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 shrink-0"
              >
                <Heart className="w-3.5 h-3.5 text-slate-950 fill-current" />
                Cozy Nap (+15 Scales)
              </button>
            </div>

            {/* 4 Customizable Furniture Slots */}
            <div className="mt-3.5 pt-3.5 border-t border-white/10">
              <div className="text-[10px] font-bold text-slate-200 uppercase tracking-wider mb-2">
                Room Corners (Select a slot below, then click furniture to place live on floor)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {config.slots.map((decorId, idx) => {
                  const item = COZY_DECOR_CATALOG[decorId] || COZY_DECOR_CATALOG.hoard_chest;
                  const isSelected = activeSlot === idx;
                  return (
                    <button
                      key={`slot-${idx}`}
                      type="button"
                      onClick={() => setActiveSlot(idx)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-pink-500/25 border-pink-400 ring-2 ring-pink-400/30 shadow-lg'
                          : 'bg-slate-950/75 border-slate-700/70 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xl">{item.emoji}</span>
                        <span className="text-[10px] font-mono text-slate-400">#{idx + 1}</span>
                      </div>
                      <div className="text-[11px] font-bold text-slate-100 mt-1 truncate">
                        {item.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {restedNotice && (
              <div className="mt-2.5 py-1.5 px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold text-center">
                ✨ You curled up in your cozy nest! +15 Scales collected!
              </div>
            )}
          </div>

          {/* Decor Picker for Selected Slot */}
          <div className="bg-slate-950/65 border border-slate-800 rounded-2xl p-3.5">
            <h4 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-2.5">
              Place Contents into Corner #{activeSlot + 1}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DECOR_IDS.map((decorId) => {
                const item = COZY_DECOR_CATALOG[decorId];
                const isEquippedInSlot = config.slots[activeSlot] === decorId;
                return (
                  <button
                    key={decorId}
                    type="button"
                    onClick={() => handlePlaceItemInSlot(decorId)}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                      isEquippedInSlot
                        ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">{item.emoji}</span>
                      <span className="text-[11px] font-bold truncate">{item.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nest Bedding, Companion Pet, Welcome Plaque & Hearth */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-950/65 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
              <h4 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                Welcome Plaque &amp; Nest Bedding
              </h4>
              <input
                type="text"
                maxLength={36}
                value={config.homeTitle}
                onChange={(e) => updateConfig((prev) => ({ ...prev, homeTitle: e.target.value }))}
                placeholder="Name your cozy home..."
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-pink-400"
              />
              <div className="grid grid-cols-5 gap-1.5">
                {THEME_IDS.map((tId) => {
                  const theme = NEST_THEMES[tId];
                  return (
                    <button
                      key={tId}
                      type="button"
                      onClick={() => {
                        updateConfig((prev) => ({ ...prev, nestTheme: tId }));
                        soundFX.playEmote();
                      }}
                      className={`py-1.5 px-1 rounded-xl border text-[10px] font-bold flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                        config.nestTheme === tId
                          ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/40"
                        style={{ backgroundColor: theme.cushionColor }}
                      />
                      {theme.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-slate-950/65 border border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between space-y-2.5">
              <div>
                <h4 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Lair Companion Pet &amp; Hearth
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {COMPANION_PETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        updateConfig((prev) => ({
                          ...prev,
                          companionPet: p.id as PetCompanionId,
                        }));
                        soundFX.playEmote();
                      }}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                        config.companionPet === p.id
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{p.emoji}</span>
                      <span>{p.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateConfig((prev) => ({ ...prev, fireplaceLit: !prev.fireplaceLit }));
                  soundFX.playFlame();
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  config.fireplaceLit
                    ? 'bg-orange-500/20 border-orange-400/50 text-orange-300 hover:bg-orange-500/30'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {config.fireplaceLit ? 'Hearth Blazing Live' : 'Hearth Unlit (Click to Ignite)'}
              </button>
            </div>
          </div>

          {/* Trophies Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2.5 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400">Battle Best</div>
                <div className="text-xs font-bold font-mono-num text-amber-300 truncate">
                  {bestBattleScore.toLocaleString()}
                </div>
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2.5 flex items-center gap-2">
              <Shield className="w-4 h-4 text-sky-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400">Size</div>
                <div className="text-xs font-bold font-mono-num text-sky-300 truncate">
                  {levelProgress.courtyardRadius}R
                </div>
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2.5 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400">Rank</div>
                <div className="text-xs font-bold text-emerald-300 truncate">Sanctuary</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/65 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Updates live on your open-air floor · Fly freely in any direction
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
