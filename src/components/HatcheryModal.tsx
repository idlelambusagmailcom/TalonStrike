import React, { useRef, useState } from 'react';
import { Egg, Heart, X } from 'lucide-react';
import { DRAGON_PALETTES } from '../game/constants';
import { soundFX } from '../utils/sound';

interface HatcheryModalProps {
  playerName: string;
  onClose: () => void;
}

interface EggItem {
  id: number;
  taps: number;
  wobbleKey: number;
}

interface HatchlingItem {
  id: number;
  name: string;
  paletteIdx: number;
  mood: string;
  bubble: string | null;
  heartKey: number;
}

const HATCHLING_NAMES = [
  'Emberling',
  'Sooty',
  'Mossback',
  'Bubbles',
  'Nimbus',
  'Cinder',
  'Piplet',
  'Tofu',
  'Sprout',
  'Marzi',
];

const MOODS = ['Excited', 'Sleepy', 'Playful', 'Curious', 'Snuggly', 'Zoomy'];

const REACTIONS = [
  'Peep! Peep!',
  'You warm my scales!',
  'Wanna play tag in the plaza?',
  'I wanna be a Giant Elder someday!',
  'Zzz... oh! Hi!!',
  'Hehe that tickles!',
  'Teach me the Sky Ring Dash!!',
  'GG!! GG!!',
];

let nextItemId = 100;

export const HatcheryModal: React.FC<HatcheryModalProps> = ({ playerName, onClose }) => {
  const [eggs, setEggs] = useState<EggItem[]>([
    { id: 1, taps: 0, wobbleKey: 0 },
    { id: 2, taps: 0, wobbleKey: 0 },
    { id: 3, taps: 0, wobbleKey: 0 },
  ]);
  const [hatchlings, setHatchlings] = useState<HatchlingItem[]>(() => [
    {
      id: nextItemId++,
      name: HATCHLING_NAMES[Math.floor(Math.random() * HATCHLING_NAMES.length)],
      paletteIdx: Math.floor(Math.random() * DRAGON_PALETTES.length),
      mood: MOODS[Math.floor(Math.random() * MOODS.length)],
      bubble: null,
      heartKey: 0,
    },
    {
      id: nextItemId++,
      name: HATCHLING_NAMES[Math.floor(Math.random() * HATCHLING_NAMES.length)],
      paletteIdx: Math.floor(Math.random() * DRAGON_PALETTES.length),
      mood: MOODS[Math.floor(Math.random() * MOODS.length)],
      bubble: null,
      heartKey: 0,
    },
  ]);
  const [hatchFlash, setHatchFlash] = useState<string | null>(null);
  const bubbleTimers = useRef<Record<number, number>>({});

  const tapEgg = (egg: EggItem) => {
    const taps = egg.taps + 1;
    if (taps >= 3) {
      const paletteIdx = Math.floor(Math.random() * DRAGON_PALETTES.length);
      const usedNames = new Set(hatchlings.map((h) => h.name));
      const namePool = HATCHLING_NAMES.filter((n) => !usedNames.has(n));
      const name = namePool[Math.floor(Math.random() * namePool.length)] || 'Hatchling';
      setEggs((prev) => prev.filter((e) => e.id !== egg.id));
      setHatchlings((prev) => [
        ...prev,
        {
          id: nextItemId++,
          name,
          paletteIdx,
          mood: MOODS[Math.floor(Math.random() * MOODS.length)],
          bubble: 'Peep!! I just hatched!',
          heartKey: Date.now(),
        },
      ]);
      setHatchFlash(`${name} hatched from the egg! Say hi!`);
      window.setTimeout(() => setHatchFlash(null), 3200);
      soundFX.playGem();
      return;
    }
    setEggs((prev) =>
      prev.map((e) => (e.id === egg.id ? { ...e, taps, wobbleKey: e.wobbleKey + 1 } : e))
    );
    soundFX.playEmote();
  };

  const tapHatchling = (h: HatchlingItem) => {
    const reaction = REACTIONS[Math.floor(Math.random() * REACTIONS.length)];
    setHatchlings((prev) =>
      prev.map((item) =>
        item.id === h.id
          ? { ...item, bubble: reaction, heartKey: item.heartKey + 1 }
          : item
      )
    );
    window.clearTimeout(bubbleTimers.current[h.id]);
    bubbleTimers.current[h.id] = window.setTimeout(() => {
      setHatchlings((prev) =>
        prev.map((item) => (item.id === h.id ? { ...item, bubble: null } : item))
      );
    }, 2600);
    soundFX.playEmote();
  };

  const playWithAll = () => {
    setHatchlings((prev) =>
      prev.map((item) => ({
        ...item,
        bubble: REACTIONS[Math.floor(Math.random() * REACTIONS.length)],
        heartKey: item.heartKey + 1,
      }))
    );
    window.setTimeout(() => {
      setHatchlings((prev) => prev.map((item) => ({ ...item, bubble: null })));
    }, 2600);
    soundFX.playRoar();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <style>{`
        @keyframes hatch-wobble {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-9deg); }
          75% { transform: rotate(9deg); }
        }
        @keyframes hatch-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-7px); }
        }
        @keyframes hatch-pop {
          0% { transform: scale(0.4); opacity: 0; }
          60% { transform: scale(1.25); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      <div className="w-full max-w-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-amber-500/40 rounded-3xl shadow-2xl text-slate-100 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-amber-950/25">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-lg shadow-amber-500/20">
              <Egg className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-amber-300">Royal Hatchery</h2>
              <p className="text-xs text-amber-200/70">
                Hatchery connected to the Dragonet Playroom · Tap eggs 3 times to hatch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
            aria-label="Exit Hatchery"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {hatchFlash && (
            <div className="py-2.5 px-4 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-sm font-semibold text-center animate-bounce">
              {hatchFlash}
            </div>
          )}

          {/* Nest of Eggs */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
              Warm Egg Nest ({eggs.length} egg{eggs.length === 1 ? '' : 's'})
            </h4>
            <div className="bg-gradient-to-b from-amber-950/40 to-slate-950/60 border border-amber-900/50 rounded-2xl p-5">
              {eggs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  The nest is empty... new eggs arrive soon!
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-8">
                  {eggs.map((egg) => (
                    <button
                      key={egg.id}
                      type="button"
                      onClick={() => tapEgg(egg)}
                      className="relative cursor-pointer group focus:outline-none"
                      aria-label={`Tap egg ${egg.id}`}
                    >
                      <div
                        key={egg.wobbleKey}
                        className="w-16 h-20 relative"
                        style={{
                          animation: egg.taps > 0 ? 'hatch-wobble 0.45s ease-in-out 2' : undefined,
                        }}
                      >
                        <div
                          className="absolute inset-0 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border-2 border-amber-300/70 shadow-lg group-hover:shadow-amber-400/30"
                          style={{ background: 'linear-gradient(160deg, #FEF3C7, #F59E0B)' }}
                        />
                        <div className="absolute top-4 left-3 w-3 h-2.5 rounded-full bg-amber-600/50" />
                        <div className="absolute top-9 right-3.5 w-2.5 h-2 rounded-full bg-amber-600/40" />
                      </div>
                      <div className="mt-2 h-1.5 w-full">
                        <div
                          className="h-1.5 rounded-full bg-amber-400 transition-all"
                          style={{ width: `${(egg.taps / 3) * 100}%` }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-amber-200/60 text-center mt-3">
                Tap an egg 3 times and a hatchling pops out!
              </p>
            </div>
          </div>

          {/* Dragonet Playroom */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Dragonet Playroom ({hatchlings.length} hatchling{hatchlings.length === 1 ? '' : 's'})
              </h4>
              <button
                type="button"
                onClick={playWithAll}
                className="px-3.5 py-1.5 rounded-xl bg-pink-500/20 border border-pink-400/50 text-pink-300 hover:bg-pink-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Heart className="w-3.5 h-3.5" />
                Play With All
              </button>
            </div>
            <div className="bg-gradient-to-b from-pink-950/30 to-slate-950/60 border border-pink-900/50 rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
              {hatchlings.map((h) => {
                const p = DRAGON_PALETTES[h.paletteIdx % DRAGON_PALETTES.length];
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => tapHatchling(h)}
                    className="relative rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-pink-400/60 p-4 flex flex-col items-center gap-2 cursor-pointer transition-colors focus:outline-none"
                  >
                    {h.bubble && (
                      <div
                        key={`${h.id}-${h.bubble}-${h.heartKey}`}
                        className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 px-2.5 py-1 rounded-lg bg-white text-slate-900 text-[10px] font-bold shadow"
                        style={{ animation: 'hatch-pop 0.3s ease-out' }}
                      >
                        {h.bubble}
                      </div>
                    )}
                    <div
                      className="relative w-16 h-14"
                      style={{ animation: 'hatch-bob 2.2s ease-in-out infinite' }}
                    >
                      {/* wings */}
                      <div
                        className="absolute left-1 top-3 w-6 h-4 rounded-full opacity-80"
                        style={{ background: p.wing, transform: 'rotate(-24deg)' }}
                      />
                      <div
                        className="absolute right-1 top-3 w-6 h-4 rounded-full opacity-80"
                        style={{ background: p.wing, transform: 'rotate(24deg)' }}
                      />
                      {/* body */}
                      <div
                        className="absolute inset-x-2 top-2 bottom-0 rounded-[50%] border border-slate-950/40"
                        style={{ background: p.primary }}
                      />
                      {/* belly */}
                      <div
                        className="absolute inset-x-5 bottom-0.5 h-5 rounded-[50%]"
                        style={{ background: p.belly }}
                      />
                      {/* horns */}
                      <div
                        className="absolute left-4 -top-0.5 w-1.5 h-3 rounded-full"
                        style={{ background: p.horn }}
                      />
                      <div
                        className="absolute right-4 -top-0.5 w-1.5 h-3 rounded-full"
                        style={{ background: p.horn }}
                      />
                      {/* eyes */}
                      <div className="absolute top-4 left-3.5 w-2 h-2.5 rounded-full bg-slate-900">
                        <div className="w-1 h-1 rounded-full bg-white mt-0.5 ml-0.5" />
                      </div>
                      <div className="absolute top-4 right-3.5 w-2 h-2.5 rounded-full bg-slate-900">
                        <div className="w-1 h-1 rounded-full bg-white mt-0.5 ml-0.5" />
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-bold text-white">{h.name}</div>
                      <div className="text-[10px] text-slate-400">
                        Lv.1 Hatchling · {h.mood}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {playerName}, the hatchlings love visitors — tap them to chat like plaza dragons!
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs cursor-pointer transition-colors"
          >
            Back to Courtyard
          </button>
        </div>
      </div>
    </div>
  );
};
