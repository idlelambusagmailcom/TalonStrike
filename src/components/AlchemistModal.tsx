import React, { useState } from 'react';
import { Beaker, Coins, Flame, Sparkles, Wind, X } from 'lucide-react';
import { soundFX } from '../utils/sound';

interface AlchemistModalProps {
  scales: number;
  onClose: () => void;
  onAddScales: (amount: number) => void;
  onAddXp: (amount: number) => void;
}

const POTIONS = [
  {
    id: 'gale',
    name: 'Gale Wing Tonic',
    cost: 12,
    xp: 28,
    accent: 'text-sky-300',
    cauldronGlow: 'from-sky-500/40 to-cyan-500/20',
    desc: 'Infuses wingtips with crisp mountain updrafts (+28 EXP & brisk flight vigor).',
  },
  {
    id: 'inferno',
    name: 'Inferno Firebrew',
    cost: 18,
    xp: 45,
    accent: 'text-orange-300',
    cauldronGlow: 'from-orange-500/40 to-amber-500/20',
    desc: 'Concentrated ember draught for blazing breath stamina (+45 EXP).',
  },
  {
    id: 'magnet',
    name: 'Scale Magnet Oil',
    cost: 24,
    xp: 60,
    accent: 'text-violet-300',
    cauldronGlow: 'from-violet-500/40 to-fuchsia-500/20',
    desc: 'Arcane stardust glaze that draws treasure aura closer (+60 EXP).',
  },
] as const;

export const AlchemistModal: React.FC<AlchemistModalProps> = ({
  scales,
  onClose,
  onAddScales,
  onAddXp,
}) => {
  const [brewCount, setBrewCount] = useState(0);
  const [lastBrew, setLastBrew] = useState<string>(
    'Stir the Arcane Cauldron or distill elemental tonics from gathered scales.'
  );

  const handleBrew = (potion: (typeof POTIONS)[number]) => {
    if (scales < potion.cost) return;
    soundFX.playGem();
    onAddScales(-potion.cost);
    onAddXp(potion.xp);
    setBrewCount((c) => c + 1);
    setLastBrew(`Distilled ${potion.name}! Drank the elixir for +${potion.xp} EXP.`);
  };

  const handleFreeStir = () => {
    soundFX.playEmote();
    onAddXp(6);
    setBrewCount((c) => c + 1);
    setLastBrew('Swirled shimmering starlight vapors in the cauldron (+6 EXP).');
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-end p-3 sm:p-5">
      <div className="pointer-events-auto relative w-full max-w-xl bg-slate-900/95 backdrop-blur-md border border-violet-400/50 rounded-2xl shadow-2xl overflow-hidden text-slate-100 max-h-[82vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-violet-950/80 via-slate-900 to-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-violet-500/20 border border-violet-400/40">
              <Beaker className="w-5 h-5 text-violet-300" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-violet-200">
                Alchemist&apos;s Arcane Sanctum
              </h2>
              <p className="text-[11px] text-slate-400">
                West Building Gateway · Open-Air Plaza Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono-num font-bold text-emerald-300">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              {scales.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Close Alchemist Sanctum"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-violet-950/60 to-slate-950 border border-violet-500/35 px-4 py-3">
            <div className="text-xs text-violet-100">{lastBrew}</div>
            <button
              type="button"
              onClick={handleFreeStir}
              className="px-3 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              Stir Cauldron ({brewCount})
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {POTIONS.map((p) => {
              const affordable = scales >= p.cost;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl bg-gradient-to-b ${p.cauldronGlow} border border-slate-700/80 p-3.5 flex flex-col justify-between gap-3`}
                >
                  <div>
                    <div className={`flex items-center gap-1.5 text-xs font-bold ${p.accent} mb-1`}>
                      {p.id === 'gale' && <Wind className="w-3.5 h-3.5" />}
                      {p.id === 'inferno' && <Flame className="w-3.5 h-3.5" />}
                      {p.id === 'magnet' && <Sparkles className="w-3.5 h-3.5" />}
                      {p.name}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{p.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => handleBrew(p)}
                    className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                      affordable
                        ? 'bg-violet-400 hover:bg-violet-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Brew ({p.cost} Scales)
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
