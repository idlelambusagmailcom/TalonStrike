import React from 'react';
import { RotateCcw, Home, Trophy } from 'lucide-react';
import { GameSummary } from '../types/game';

interface GameOverModalProps {
  summary: GameSummary;
  plazaCoinsEarned: number;
  xpEarned?: number;
  onPlayAgain: () => void;
  onReturnToPlaza: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  plazaCoinsEarned,
  xpEarned = 0,
  onPlayAgain,
  onReturnToPlaza,
}) => {
  const mins = Math.floor(summary.timeSurvived / 60);
  const secs = Math.floor(summary.timeSurvived % 60);
  const timeFormatted = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 md:p-7 shadow-2xl text-slate-100">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold text-amber-300">
            Battle Complete
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Caught by <span className="font-semibold text-rose-300">{summary.defeatedBy}</span>
          </p>
        </div>

        <div className="mt-5 bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-center">
          <div className="text-xs text-slate-400">Final Hoard Score</div>
          <div className="mt-0.5 font-mono-num text-4xl font-bold text-amber-300">
            {summary.score.toLocaleString()}
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-3 text-xs text-slate-300">
            {summary.isNewBest ? (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                <Trophy className="w-3.5 h-3.5" />
                New Personal Best
              </span>
            ) : (
              <span>
                Best: <span className="font-mono-num font-semibold text-slate-100">{summary.bestScore.toLocaleString()}</span>
              </span>
            )}
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-emerald-300 font-semibold font-mono-num">
              +{plazaCoinsEarned} Scales
            </span>
            {xpEarned > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-sky-300 font-semibold font-mono-num">
                  +{xpEarned} EXP
                </span>
              </>
            )}
          </div>
          {summary.rivalName && typeof summary.rivalFinalScore === 'number' && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-300">
                Challenge vs <span className="font-semibold text-amber-200">{summary.rivalName}</span>
              </span>
              <span
                className={`font-mono-num font-bold ${
                  summary.score >= summary.rivalFinalScore ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {summary.score >= summary.rivalFinalScore ? 'YOU WON' : 'RIVAL LED'} ({summary.rivalFinalScore.toLocaleString()})
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">Peak Stage</div>
            <div className="mt-0.5 text-sm font-semibold text-slate-100">
              {summary.peakTier}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">Time Survived</div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-slate-100">
              {timeFormatted}
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">Treasures Eaten</div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-slate-100">
              {summary.coinsEaten} coins · {summary.gemsEaten} gems · {summary.chestsEaten} chests
            </div>
          </div>
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
            <div className="text-slate-400">Rivals Outgrown</div>
            <div className="mt-0.5 font-mono-num text-sm font-semibold text-slate-100">
              {summary.rivalsEaten}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 flex-1 px-5 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onReturnToPlaza}
            className="inline-flex items-center justify-center gap-2 flex-1 px-5 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            Dragon Plaza
          </button>
        </div>
      </div>
    </div>
  );
};
