import React from 'react';
import { Play, RotateCcw, Home } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnToPlaza: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onReturnToPlaza,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl text-slate-100 text-center">
        <h2 className="font-display text-2xl font-bold text-amber-300">
          Battle Paused
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          Take a breather above the clouds.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Restart Battle
          </button>

          <button
            type="button"
            onClick={onReturnToPlaza}
            className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-slate-500 text-slate-300 font-medium text-sm transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Return to Dragon Plaza
          </button>
        </div>
      </div>
    </div>
  );
};
