import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Save,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { DragonLevelProgress } from '../game/constants';

interface AccountModalProps {
  mode: 'auth' | 'manage';
  username: string | null;
  playerName: string;
  scales: number;
  bestScore: number;
  flameHopperBest: number;
  levelProgress: DragonLevelProgress;
  lastSavedAt: number | null;
  isSaving: boolean;
  onSignIn: (username: string, password: string) => Promise<void>;
  onSignUp: (username: string, password: string) => Promise<void>;
  onSaveNow: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose?: () => void;
}

function formatTime(ts: number | null): string {
  if (!ts) return 'Not saved yet';
  try {
    return new Date(ts).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return 'Saved';
  }
}

export const AccountModal: React.FC<AccountModalProps> = ({
  mode,
  username,
  playerName,
  scales,
  bestScore,
  flameHopperBest,
  levelProgress,
  lastSavedAt,
  isSaving,
  onSignIn,
  onSignUp,
  onSaveNow,
  onSignOut,
  onClose,
}) => {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [inputUsername, setInputUsername] = useState('');
  const [inputPassword, setInputPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (mode !== 'manage' || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onClose]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedUser = inputUsername.trim();
    if (trimmedUser.length < 3 || trimmedUser.length > 24) {
      setErrorMsg('Username must be 3 to 24 characters long.');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]+$/.test(trimmedUser)) {
      setErrorMsg('Username can only use letters, numbers, "_", ".", or "-".');
      return;
    }
    if (inputPassword.length < 4) {
      setErrorMsg('Password must be at least 4 characters long.');
      return;
    }
    if (tab === 'signup' && inputPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'signin') {
        await onSignIn(trimmedUser, inputPassword);
      } else {
        await onSignUp(trimmedUser, inputPassword);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSave = async () => {
    setErrorMsg(null);
    try {
      await onSaveNow();
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 2200);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save progress.');
    }
  };

  const handleLogout = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSignOut();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-amber-400/55 rounded-2xl shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-950/75">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-amber-300 leading-tight truncate">
                {mode === 'auth' ? 'Dragon Courtyard Account' : `Signed in as @${username}`}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {mode === 'auth'
                  ? 'All dragon progress saves to your account permanently'
                  : 'Long-term server save active across refreshes'}
              </p>
            </div>
          </div>

          {mode === 'manage' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
              aria-label="Close Account"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {mode === 'auth' ? (
          <div className="p-5 space-y-4">
            {/* Sign In / Sign Up Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'signin'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'signup'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Sign Up
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="account-username"
                  className="block text-xs font-semibold text-slate-200 mb-1"
                >
                  Username
                </label>
                <input
                  id="account-username"
                  type="text"
                  autoComplete="username"
                  value={inputUsername}
                  onChange={(e) => setInputUsername(e.target.value)}
                  placeholder="Enter your dragon username"
                  maxLength={24}
                  disabled={submitting}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label
                  htmlFor="account-password"
                  className="block text-xs font-semibold text-slate-200 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="account-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                    value={inputPassword}
                    onChange={(e) => setInputPassword(e.target.value)}
                    placeholder={tab === 'signup' ? 'Create a password (4+ characters)' : 'Enter your password'}
                    maxLength={128}
                    disabled={submitting}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {tab === 'signup' && (
                <div>
                  <label
                    htmlFor="account-confirm-password"
                    className="block text-xs font-semibold text-slate-200 mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="account-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat your password"
                    maxLength={128}
                    disabled={submitting}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl bg-rose-950/60 border border-rose-500/60 px-3.5 py-2.5 text-xs text-rose-200 font-medium">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  tab === 'signin'
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                }`}
              >
                {submitting
                  ? tab === 'signin'
                    ? 'Signing In...'
                    : 'Creating Account...'
                  : tab === 'signin'
                    ? 'Sign In & Load Dragon'
                    : 'Create Account & Play'}
              </button>
            </form>

            <div className="flex items-center gap-2 rounded-xl bg-slate-950/70 border border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>
                Your dragon, Scales, XP, cosmetics, Cozy Lair, and scores stay saved in your game account even if you refresh or close the page.
              </span>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="rounded-xl border border-emerald-500/45 bg-emerald-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                    Active Account
                  </div>
                  <div className="text-xl font-extrabold text-white mt-0.5">@{username}</div>
                </div>
                <div className="text-right text-[11px] text-slate-400">
                  <div>{isSaving ? 'Saving...' : 'Synced'}</div>
                  <div className="font-mono-num text-slate-300">{formatTime(lastSavedAt)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-500/20 text-xs">
                <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Dragon</div>
                  <div className="font-semibold text-slate-100 truncate">{playerName || 'Pip'}</div>
                </div>
                <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Level</div>
                  <div className="font-mono-num font-bold text-amber-300">
                    Lv. {levelProgress.level}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Scales</div>
                  <div className="font-mono-num font-bold text-emerald-300">
                    {scales.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Best Scores</div>
                  <div className="font-mono-num font-bold text-sky-300">
                    {bestScore.toLocaleString()} / {flameHopperBest.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-950/60 border border-rose-500/60 px-3.5 py-2.5 text-xs text-rose-200 font-medium">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleManualSave}
                disabled={isSaving || submitting}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
              >
                {savedBanner ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Saved to Account
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Progress Now
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-rose-900/75 border border-slate-700 hover:border-rose-500/60 text-slate-200 hover:text-rose-100 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
