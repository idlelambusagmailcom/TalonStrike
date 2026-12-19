import React, { useState } from 'react';
import { Coins, Coffee, Flame, MessageSquareQuote, Sparkles, X } from 'lucide-react';
import { soundFX } from '../utils/sound';

interface TavernModalProps {
  scales: number;
  onClose: () => void;
  onAddScales: (amount: number) => void;
  onAddXp: (amount: number) => void;
}

const TAVERN_MENU = [
  { id: 'cocoa', name: 'Cinder Marshmallow Cocoa', cost: 8, xp: 20, emoji: '☕' },
  { id: 'tea', name: 'Frostberry Mint Tea', cost: 12, xp: 30, emoji: '🫖' },
  { id: 'pie', name: 'Golden Sun-Apple Pie', cost: 18, xp: 45, emoji: '🥧' },
] as const;

const RUMORS = [
  'Barkeep Ember: "Rumor has it Flame Hopper players who hold [D] steadily glide cleaner past twin lava saws."',
  'Bard Zephyr: "Baby dragonets inside the Courtyard Hatchery love custom chat nicknames and extra berries!"',
  'Scout Nova: "You spawn by the center Fountain — cross through any Building Gateway Layer between the Biomes and Outer Squares to explore all 4 sides!"',
  'Guildmaster Pyre: "The Training Academy console runs simulation drills for every single minigame in the kingdom."',
];

export const TavernModal: React.FC<TavernModalProps> = ({
  scales,
  onClose,
  onAddScales,
  onAddXp,
}) => {
  const [rumorIdx, setRumorIdx] = useState(0);
  const [notice, setNotice] = useState<string>(
    'Warm up by the Wyrmhearth fireplace, order dragon treats, or hear kingdom rumors.'
  );

  const handleOrder = (item: (typeof TAVERN_MENU)[number]) => {
    if (scales < item.cost) return;
    soundFX.playChest();
    onAddScales(-item.cost);
    onAddXp(item.xp);
    setNotice(`Enjoyed ${item.emoji} ${item.name}! Restored battle spirits (+${item.xp} EXP).`);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-end p-3 sm:p-5">
      <div className="pointer-events-auto relative w-full max-w-xl bg-slate-900/95 backdrop-blur-md border border-amber-400/55 rounded-2xl shadow-2xl overflow-hidden text-slate-100 max-h-[82vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-amber-950/80 via-slate-900 to-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/20 border border-amber-400/40">
              <Coffee className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-amber-200">
                Wyrmhearth Tavern &amp; Lounge
              </h2>
              <p className="text-[11px] text-slate-400">
                South Building Gateway · Open-Air Plaza Console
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
              aria-label="Close Tavern"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/35 text-xs text-amber-100">
            <Flame className="w-4 h-4 text-orange-400 shrink-0" />
            <span>{notice}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {TAVERN_MENU.map((item) => {
              const affordable = scales >= item.cost;
              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-2xl mb-1">{item.emoji}</div>
                    <div className="text-xs font-bold text-amber-200">{item.name}</div>
                    <div className="text-[11px] text-emerald-300 mt-0.5 font-mono-num">
                      +{item.xp} EXP
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => handleOrder(item)}
                    className={`w-full py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                      affordable
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Order ({item.cost} Scales)
                  </button>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-xs text-slate-300">
              <MessageSquareQuote className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{RUMORS[rumorIdx]}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFX.playCoin();
                setRumorIdx((i) => (i + 1) % RUMORS.length);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-200 shrink-0 cursor-pointer"
            >
              Hear Rumor
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
