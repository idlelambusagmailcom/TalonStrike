import React, { useState } from 'react';
import {
  Flame,
  Play,
  RotateCcw,
  Shield,
  Target,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { MinigameId } from '../types/game';
import { soundFX } from '../utils/sound';

interface TrainingModalProps {
  onClose: () => void;
  onLaunchSimulation: (game: Exclude<MinigameId, 'battle'>) => void;
  onAddXp: (amount: number) => void;
}

interface TrainingGameOption {
  id: Exclude<MinigameId, 'battle'>;
  title: string;
  category: string;
  description: string;
  color: string;
  icon: string;
}

// All Minigames EXCEPT Battle Mode (Zero-Loss Practice Simulations)
const TRAINING_GAMES: TrainingGameOption[] = [
  {
    id: 'fireball',
    title: 'Fireball Target Blitz',
    category: 'Aim & Precision Sim',
    description: 'Practice aiming flame projectiles at moving targets & bullseyes without risking stats.',
    color: '#F97316',
    icon: '🎯',
  },
  {
    id: 'flamehopper',
    title: 'The Flame Hopper (2D)',
    category: 'Fixed 2D Side-Scroll Sim',
    description: 'Practice the fixed 2D Geometry Dash landscape: hold [D] to move, [Space] to flap.',
    color: '#EF4444',
    icon: '🕹️',
  },
  {
    id: 'rings',
    title: 'Sky Ring Dash',
    category: 'Flight Speed Sim',
    description: 'Drill tight turns, sky hoop threading, and boost gate routing safely.',
    color: '#38BDF8',
    icon: '⭕',
  },
  {
    id: 'lavaleap',
    title: 'Lava Leap Survival',
    category: 'Reaction Evasion Sim',
    description: 'Simulate magma wave jumps, falling meteors, and floating rock perching.',
    color: '#DC2626',
    icon: '🌋',
  },
  {
    id: 'cloudseek',
    title: 'Cloud Hide & Seek',
    category: 'Stealth & Radar Sim',
    description: 'Practice sneaking through clouds, grabbing frost gems, and elder avoidance.',
    color: '#93C5FD',
    icon: '☁️',
  },
  {
    id: 'frostglide',
    title: 'Frostglide Slalom',
    category: 'Agility & Gliding Sim',
    description: 'Simulate glacial slalom gate runs without affecting competitive scores.',
    color: '#67E8F9',
    icon: '❄️',
  },
  {
    id: 'coins',
    title: 'Coin Shower Frenzy',
    category: 'Loot Collection Sim',
    description: 'Simulate treasure catching & storm-bolt dodging cleanly.',
    color: '#FBBF24',
    icon: '🪙',
  },
  {
    id: 'crowntag',
    title: 'Crown Tag Frenzy',
    category: 'Tag & Steal Sim',
    description: 'Drill [R] Roar steals and sharp evades while holding the Sky Crown.',
    color: '#FDE047',
    icon: '👑',
  },
  {
    id: 'gemrush',
    title: 'Gem Rush Relay',
    category: 'Arcane Hauling Sim',
    description: 'Practice crystal hauling stamina pacing without losing points or rival W/L records.',
    color: '#C084FC',
    icon: '💎',
  },
  {
    id: 'elderboss',
    title: 'Elder Siege Raid',
    category: 'Raid Boss Sim',
    description: 'Simulate Void Elder weak-spot targeting & beam dodging zero-risk.',
    color: '#E879F9',
    icon: '👾',
  },
];

export const TrainingModal: React.FC<TrainingModalProps> = ({
  onClose,
  onLaunchSimulation,
  onAddXp,
}) => {
  const [selectedGameId, setSelectedGameId] = useState<Exclude<MinigameId, 'battle'>>('fireball');
  const [drillMode, setDrillMode] = useState<'standard' | 'speed' | 'stamina' | 'focus'>(
    'standard'
  );
  const [dummyHp, setDummyHp] = useState<number>(600);
  const dummyMaxHp = 600;
  const [lastDamage, setLastDamage] = useState<{ text: string; color: string } | null>(null);
  const [comboHits, setComboHits] = useState<number>(0);

  const selectedGame =
    TRAINING_GAMES.find((g) => g.id === selectedGameId) || TRAINING_GAMES[0];

  const handleStrikeDummy = (type: 'flame' | 'roar' | 'stab' | 'tackle') => {
    let dmg = 0;
    let label = '';
    let color = '#FDE047';

    if (type === 'flame') {
      soundFX.playFlame();
      dmg = 38;
      label = '-38 FLAME HIT!';
      color = '#F97316';
    } else if (type === 'roar') {
      soundFX.playRoar();
      dmg = 50;
      label = '-50 ROAR STUN!';
      color = '#38BDF8';
    } else if (type === 'stab') {
      soundFX.playEvade();
      dmg = 34;
      label = '-34 VENOM STAB!';
      color = '#4ADE80';
    } else {
      soundFX.playEvade();
      dmg = 24;
      label = '-24 WING DODGE!';
      color = '#A78BFA';
    }

    setDummyHp((prev) => Math.max(0, prev - dmg));
    setLastDamage({ text: label, color });
    setComboHits((prev) => prev + 1);
    onAddXp(10);

    window.setTimeout(() => {
      setLastDamage(null);
    }, 1200);
  };

  const handleResetDummy = () => {
    setDummyHp(dummyMaxHp);
    setComboHits(0);
    soundFX.playCoin();
  };

  const handleLaunch = () => {
    onClose();
    onLaunchSimulation(selectedGame.id);
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-end p-3 sm:p-5 select-none font-sans">
      <div className="pointer-events-auto bg-slate-900/95 backdrop-blur-md border border-sky-500/40 rounded-3xl max-w-3xl w-full h-[84vh] max-h-[680px] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 bg-slate-950/85 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-300">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-100">
                Dragon Training Academy · Simulation Console
              </h2>
              <p className="text-[11px] text-slate-400">
                Zero-Loss Simulations of all {TRAINING_GAMES.length} Minigames (Battle Mode excluded · No points lost)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 p-6 gap-6">
          <div className="md:col-span-5 flex flex-col space-y-3 overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Simulations ({TRAINING_GAMES.length} Modes · No Battle)
              </span>
              <span className="text-[10px] font-semibold text-emerald-400">0 Risk</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {TRAINING_GAMES.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => setSelectedGameId(game.id)}
                  className={`w-full p-3 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                    selectedGameId === game.id
                      ? 'bg-sky-500/10 border-sky-500/60 shadow-lg'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-xl border flex items-center justify-center text-lg shrink-0"
                    style={{
                      backgroundColor: `${game.color}22`,
                      borderColor: game.color,
                    }}
                  >
                    {game.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-100 truncate">{game.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">{game.category}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-7 bg-slate-950/85 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between overflow-y-auto space-y-4">
            <div className="space-y-1.5 pb-4 border-b border-slate-800">
              <div className="flex items-center justify-between">
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider"
                  style={{
                    backgroundColor: `${selectedGame.color}22`,
                    color: selectedGame.color,
                  }}
                >
                  {selectedGame.category}
                </span>
                <span className="text-xs font-mono text-emerald-300">
                  No Points Lost
                </span>
              </div>
              <h3 className="text-lg font-black text-slate-100 flex items-center gap-2">
                <span>{selectedGame.icon}</span>
                <span>{selectedGame.title}</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">{selectedGame.description}</p>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-300">Simulation Preset:</span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { id: 'standard', label: 'Standard Simulation', desc: 'True speed, zero point loss' },
                  { id: 'speed', label: 'Agility Warmup', desc: 'Quick flight practice' },
                  { id: 'stamina', label: 'Endurance Run', desc: 'Calm scoreless lap' },
                  { id: 'focus', label: 'Precision Replay', desc: 'Drill tricky patterns' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setDrillMode(mode.id as typeof drillMode)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      drillMode === mode.id
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="font-bold">{mode.label}</div>
                    <div className="text-[10px] text-slate-500">{mode.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center relative">
              <div className="w-full flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
                <span className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400" /> Sparring Knight Dummy
                </span>
                <span className="text-amber-400 font-mono">
                  {dummyHp} / {dummyMaxHp} HP
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800 mb-3">
                <div
                  className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 transition-all duration-150"
                  style={{ width: `${(dummyHp / dummyMaxHp) * 100}%` }}
                />
              </div>

              <div className="relative my-1.5">
                <div className="w-16 h-16 rounded-2xl bg-sky-500/10 border-2 border-sky-400/50 flex items-center justify-center text-3xl">
                  🛡️
                </div>
                {lastDamage && (
                  <span
                    className="absolute -top-3 left-1/2 -translate-x-1/2 font-black text-xs px-2 py-0.5 rounded-full bg-slate-950 border shadow-lg whitespace-nowrap"
                    style={{ color: lastDamage.color, borderColor: lastDamage.color }}
                  >
                    {lastDamage.text}
                  </span>
                )}
              </div>

              <div className="text-[11px] text-slate-400 mb-3">
                Combo: <strong className="text-amber-300">{comboHits} Hits</strong>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-1.5 w-full">
                <button
                  type="button"
                  onClick={() => handleStrikeDummy('flame')}
                  className="flex-1 py-2 px-2 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" /> Flame [F]
                </button>
                <button
                  type="button"
                  onClick={() => handleStrikeDummy('roar')}
                  className="flex-1 py-2 px-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" /> Roar [R]
                </button>
                <button
                  type="button"
                  onClick={() => handleStrikeDummy('stab')}
                  className="flex-1 py-2 px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" /> Stab [C]
                </button>
                <button
                  type="button"
                  onClick={() => handleStrikeDummy('tackle')}
                  className="flex-1 py-2 px-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Wind className="w-3.5 h-3.5 shrink-0" /> Dodge [Q]
                </button>
                {dummyHp < dummyMaxHp && (
                  <button
                    type="button"
                    onClick={handleResetDummy}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    title="Reset Dummy HP"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLaunch}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 text-slate-950 font-black text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              START {selectedGame.title.toUpperCase()} SIMULATION
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
