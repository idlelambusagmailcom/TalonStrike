import React, { useState } from 'react';
import { Award, CheckCircle2, Coins, Shield, Sparkles, Swords, X } from 'lucide-react';
import { soundFX } from '../utils/sound';

interface ArmoryModalProps {
  scales: number;
  onClose: () => void;
  onAddScales: (amount: number) => void;
  onAddXp: (amount: number) => void;
}

const GUARD_LAWS = [
  'Surrendering peacefully to approaching Royal Guards incurs only a flat 15-Scale courtyard bail.',
  'Firing Flame [F] or Roar [R] inside guard patrol radius alerts reinforcements within 5 seconds.',
  'Pressing [R] Royal Roar near a rival steals ~50 Scales straight from targets holding gold.',
  'Armored Halberd Shields absorb 40% incoming fire damage—use [Q] Dodge to outflank patrol squads and [C] Tail Stab to bypass armor with venom.',
];

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  scales,
  onClose,
  onAddScales,
  onAddXp,
}) => {
  const [dummyHp, setDummyHp] = useState(100);
  const [hits, setHits] = useState(0);
  const [fortified, setFortified] = useState(false);
  const [lawIdx, setLawIdx] = useState(0);
  const [bannerText, setBannerText] = useState<string>(
    'Inspect royal weaponry, strike the steel Knight Dummy, or polish your scales for battle.'
  );

  const handleStrikeDummy = () => {
    soundFX.playFlame();
    const dmg = 20 + Math.floor(Math.random() * 15);
    setHits((h) => h + 1);
    setDummyHp((hp) => {
      const next = hp - dmg;
      if (next <= 0) {
        soundFX.playChest();
        onAddScales(8);
        onAddXp(18);
        setBannerText('Knight Dummy shattered! Guard Captain awarded +8 Scales & +18 EXP.');
        return 100;
      }
      setBannerText(`Clang! Direct strike dealt ${dmg} damage to the iron training dummy.`);
      return next;
    });
  };

  const handleFortify = () => {
    if (fortified || scales < 25) return;
    soundFX.playGem();
    onAddScales(-25);
    onAddXp(40);
    setFortified(true);
    setBannerText('Scale Shield tempered with Sunfire Steel! Earned +40 EXP.');
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-end p-3 sm:p-5">
      <div className="pointer-events-auto relative w-full max-w-xl bg-slate-900/95 backdrop-blur-md border border-sky-400/50 rounded-2xl shadow-2xl overflow-hidden text-slate-100 max-h-[82vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-gradient-to-r from-sky-950/80 via-slate-900 to-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-sky-500/20 border border-sky-400/40">
              <Shield className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-sky-200">
                Royal Guard Armory &amp; Barracks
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
              aria-label="Close Armory"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="px-3.5 py-2 rounded-lg bg-sky-500/10 border border-sky-400/30 text-xs text-sky-100">
            {bannerText}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-200 mb-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Swords className="w-4 h-4 text-amber-400" />
                    Iron Halberd Dummy
                  </span>
                  <span className="font-mono-num text-amber-300">{dummyHp}/100 HP</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden mb-3">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-[width] duration-150"
                    style={{ width: `${dummyHp}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Shatter the armored dummy to sharpen combat precision and win guard bounty scales. Hits landed: <span className="font-mono-num text-slate-200 font-bold">{hits}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleStrikeDummy}
                className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
              >
                Strike Armored Dummy (+XP / Scales)
              </button>
            </div>

            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200 mb-1.5">
                  <Award className="w-4 h-4 text-sky-400" />
                  Sunfire Scale Temper
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Commission the Master Blacksmith to temper your wing scales with dragon-forged steel plating (+40 EXP).
                </p>
              </div>
              <button
                type="button"
                disabled={fortified || scales < 25}
                onClick={handleFortify}
                className={`w-full py-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  fortified
                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 cursor-default'
                    : scales >= 25
                      ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {fortified ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Tempered Today
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" /> Temper Armor (25 Scales)
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              <span className="font-bold text-amber-300 mr-1.5">Guard Codex #{lawIdx + 1}:</span>
              {GUARD_LAWS[lawIdx]}
            </div>
            <button
              type="button"
              onClick={() => {
                soundFX.playCoin();
                setLawIdx((i) => (i + 1) % GUARD_LAWS.length);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-200 shrink-0 cursor-pointer"
            >
              Next Law
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
