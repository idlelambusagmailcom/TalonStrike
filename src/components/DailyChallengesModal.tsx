import React from 'react';
import { Check, Gift, ScrollText, Sparkles, Trophy, X } from 'lucide-react';
import { DAILY_ALL_CLEAR_BONUS } from '../game/dailyChallenges';
import { DailyChallengeEvent, DailyChallengesState } from '../types/game';

interface DailyChallengesModalProps {
  state: DailyChallengesState;
  onClaimChallenge: (id: DailyChallengeEvent) => void;
  onClaimAllBonus: () => void;
  onClose: () => void;
}

export const DailyChallengesModal: React.FC<DailyChallengesModalProps> = ({
  state,
  onClaimChallenge,
  onClaimAllBonus,
  onClose,
}) => {
  const completedCount = state.challenges.filter((c) => c.progress >= c.target).length;
  const claimedCount = state.challenges.filter((c) => c.claimed).length;
  const allClaimed =
    state.challenges.length > 0 && state.challenges.every((c) => c.claimed);
  const canClaimBonus = allClaimed && !state.bonusClaimed;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl text-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <ScrollText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-amber-300">
                Daily Dragon Challenges
              </h2>
              <p className="text-xs text-slate-400 font-mono-num">
                {state.dayKey} · {completedCount}/{state.challenges.length} Completed ·{' '}
                {claimedCount}/{state.challenges.length} Claimed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
            aria-label="Close daily challenges"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Challenge List */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1">
          {state.challenges.map((item) => {
            const pct = Math.min(100, Math.round((item.progress / item.target) * 100));
            const isComplete = item.progress >= item.target;

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  item.claimed
                    ? 'bg-slate-950/45 border-slate-800/80 opacity-75'
                    : isComplete
                      ? 'bg-emerald-950/25 border-emerald-400/50'
                      : 'bg-slate-950/70 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-100">{item.title}</h3>
                      {item.claimed && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          Claimed
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{item.description}</p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold font-mono-num text-emerald-300">
                      +{item.rewardScales} Scales
                    </div>
                    <div className="text-[11px] font-semibold font-mono-num text-sky-300">
                      +{item.rewardXp} EXP
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400 mb-1">
                      <span>Progress</span>
                      <span className={isComplete ? 'text-emerald-300 font-bold' : 'text-slate-200'}>
                        {item.progress} / {item.target}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-300 ${
                          item.claimed
                            ? 'bg-slate-600'
                            : isComplete
                              ? 'bg-emerald-400'
                              : 'bg-amber-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!isComplete || item.claimed}
                    onClick={() => onClaimChallenge(item.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                      item.claimed
                        ? 'bg-slate-800 text-slate-500 cursor-default'
                        : isComplete
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {item.claimed ? 'Done' : isComplete ? 'Claim' : 'Active'}
                  </button>
                </div>
              </div>
            );
          })}

          {/* All-Complete Daily Chest */}
          <div
            className={`rounded-xl border p-4 flex items-center justify-between gap-4 ${
              state.bonusClaimed
                ? 'bg-slate-950/45 border-slate-800/70'
                : canClaimBonus
                  ? 'bg-amber-400/15 border-amber-400/60'
                  : 'bg-slate-950/80 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  canClaimBonus
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-amber-300'
                }`}
              >
                {state.bonusClaimed ? (
                  <Trophy className="w-5 h-5 text-emerald-300" />
                ) : (
                  <Gift className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  Daily Grand Hoard Chest
                </div>
                <p className="text-xs text-slate-300">
                  Claim all {state.challenges.length} daily challenges ·{' '}
                  <span className="font-mono-num font-bold text-emerald-300">
                    +{DAILY_ALL_CLEAR_BONUS.scales} Scales
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono-num font-bold text-sky-300">
                    +{DAILY_ALL_CLEAR_BONUS.xp} EXP
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!canClaimBonus}
              onClick={onClaimAllBonus}
              className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                state.bonusClaimed
                  ? 'bg-slate-800 text-emerald-300 cursor-default'
                  : canClaimBonus
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {state.bonusClaimed ? 'Opened' : canClaimBonus ? 'Open Chest' : `${claimedCount}/${state.challenges.length}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
