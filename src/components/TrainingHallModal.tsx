import React from 'react';
import { Dumbbell, Gamepad2, X } from 'lucide-react';
import { MinigameId } from '../types/game';
import { soundFX } from '../utils/sound';

interface TrainingHallModalProps {
  onLaunchMinigame: (game: MinigameId) => void;
  onClose: () => void;
}

const TRAINING_MODULES: Array<{
  id: MinigameId;
  title: string;
  description: string;
  accent: string;
  chipClass: string;
}> = [
  {
    id: 'battle',
    title: 'Battle Mode',
    description: 'Full arena brawl — eat treasure, grow huge, outscore your rival.',
    accent: '#F59E0B',
    chipClass: 'bg-amber-500/15 border-amber-400/40 hover:border-amber-300',
  },
  {
    id: 'fireball',
    title: 'Fireball Target Blitz',
    description: 'Blast moving volcanic targets and golden bullseyes.',
    accent: '#F97316',
    chipClass: 'bg-orange-500/15 border-orange-400/40 hover:border-orange-300',
  },
  {
    id: 'lavaleap',
    title: 'Lava Leap Survival',
    description: 'Dodge erupting magma and meteors while hoarding ember shards.',
    accent: '#EF4444',
    chipClass: 'bg-red-500/15 border-red-400/40 hover:border-red-300',
  },
  {
    id: 'rings',
    title: 'Sky Ring Dash',
    description: 'Soar through icy sky hoops before the timer melts away.',
    accent: '#38BDF8',
    chipClass: 'bg-sky-500/15 border-sky-400/40 hover:border-sky-300',
  },
  {
    id: 'cloudseek',
    title: 'Cloud Hide & Seek',
    description: 'Snatch frost gems while dodging Giant Elders inside clouds.',
    accent: '#93C5FD',
    chipClass: 'bg-blue-500/15 border-blue-400/40 hover:border-blue-300',
  },
  {
    id: 'frostglide',
    title: 'Frostglide Slalom',
    description: 'Thread glacial boost gates and evade rolling snowballs.',
    accent: '#67E8F9',
    chipClass: 'bg-cyan-500/15 border-cyan-400/40 hover:border-cyan-300',
  },
  {
    id: 'coins',
    title: 'Coin Shower Frenzy',
    description: 'Catch falling treasure and dodge storm bolts.',
    accent: '#34D399',
    chipClass: 'bg-emerald-500/15 border-emerald-400/40 hover:border-emerald-300',
  },
  {
    id: 'crowntag',
    title: 'Crown Tag Frenzy',
    description: 'Steal the Golden Sky Crown with a roar or a direct tag.',
    accent: '#FDE047',
    chipClass: 'bg-yellow-500/15 border-yellow-400/40 hover:border-yellow-300',
  },
  {
    id: 'gemrush',
    title: 'Gem Rush Relay',
    description: 'Haul heavy Arcane Crystals to the Shrine before your rival.',
    accent: '#C084FC',
    chipClass: 'bg-violet-500/15 border-violet-400/40 hover:border-violet-300',
  },
  {
    id: 'elderboss',
    title: 'Elder Siege Raid',
    description: 'Blast the Armored Void Elder boss and snag radiant cores.',
    accent: '#E879F9',
    chipClass: 'bg-fuchsia-500/15 border-fuchsia-400/40 hover:border-fuchsia-300',
  },
];

export const TrainingHallModal: React.FC<TrainingHallModalProps> = ({
  onLaunchMinigame,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="w-full max-w-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-orange-500/40 rounded-3xl shadow-2xl text-slate-100 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-orange-950/25">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center text-orange-300 shadow-lg shadow-orange-500/20">
              <Dumbbell className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-orange-300">Training Hall Console</h2>
              <p className="text-xs text-orange-200/70">
                Pick a training module — every arena drill launches from this console
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
            aria-label="Exit Training Hall"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TRAINING_MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  soundFX.playEmote();
                  onLaunchMinigame(m.id);
                }}
                className={`text-left rounded-2xl border p-4 transition-all cursor-pointer group ${m.chipClass}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: m.accent }}
                      />
                      {m.title}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                      {m.description}
                    </p>
                  </div>
                  <Gamepad2
                    className="w-5 h-5 text-slate-500 group-hover:text-white shrink-0 transition-colors"
                    style={{ color: undefined }}
                  />
                </div>
                <div className="mt-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-white transition-colors">
                  Start Training Run
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            Training runs pay Scales and XP exactly like the arena zones outside.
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
