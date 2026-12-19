import React, { useEffect, useRef } from 'react';
import { Cloud, Pause, ShieldAlert, Swords, Volume2, VolumeX, Wind } from 'lucide-react';
import { ELDER_RADIUS_THRESHOLD, WORLD_HEIGHT, WORLD_WIDTH } from '../game/constants';
import { ArenaFeedItem, Dragon, DragonTierName, LeaderboardEntry, MountainCloud, RivalTelemetry, Treasure } from '../types/game';

interface HudOverlayProps {
  score: number;
  tier: DragonTierName;
  dragonLevel?: number;
  radius: number;
  stamina: number;
  hp?: number;
  maxHp?: number;
  roarCooldown?: number;
  tailStabCooldown?: number;
  evadeCooldown?: number;
  comboCount?: number;
  comboMultiplier?: number;
  isHiddenInCloud: boolean;
  top10: LeaderboardEntry[];
  playerRank: number;
  totalDragons: number;
  rivalTelemetry: RivalTelemetry | null;
  arenaFeed?: ArenaFeedItem[];
  isMuted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  minimapStateRef: React.MutableRefObject<{
    player: Dragon;
    aiDragons: Dragon[];
    clouds: MountainCloud[];
    treasures: Treasure[];
  } | null>;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  score,
  tier,
  dragonLevel = 1,
  radius,
  stamina,
  hp = 100,
  maxHp = 100,
  roarCooldown = 0,
  tailStabCooldown = 0,
  evadeCooldown = 0,
  comboCount = 0,
  comboMultiplier = 1,
  isHiddenInCloud,
  top10,
  playerRank,
  totalDragons,
  rivalTelemetry,
  arenaFeed = [],
  isMuted,
  onToggleMute,
  onPause,
  minimapStateRef,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isElder = radius >= ELDER_RADIUS_THRESHOLD;

  useEffect(() => {
    let animId = 0;
    const size = 128;

    const drawMinimap = () => {
      const canvas = minimapCanvasRef.current;
      const sim = minimapStateRef.current;
      if (canvas && sim) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
            canvas.width = size * dpr;
            canvas.height = size * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, size, size);

          // Map background
          ctx.fillStyle = 'rgba(15, 35, 25, 0.85)';
          ctx.fillRect(0, 0, size, size);

          const sx = size / WORLD_WIDTH;
          const sy = size / WORLD_HEIGHT;

          // Mountain cloud sanctuaries
          ctx.fillStyle = 'rgba(241, 245, 249, 0.35)';
          for (const c of sim.clouds) {
            ctx.beginPath();
            ctx.arc(c.x * sx, c.y * sy, Math.max(3, c.radius * sx), 0, Math.PI * 2);
            ctx.fill();
          }

          // Treasure chests (amber glints)
          ctx.fillStyle = '#FBBF24';
          for (const t of sim.treasures) {
            if (t.type !== 'chest') continue;
            ctx.fillRect(t.x * sx - 1, t.y * sy - 1, 2.2, 2.2);
          }

          // Giant Elder Dragons (red markers) & normal AI
          for (const ai of sim.aiDragons) {
            if (ai.isHiddenInCloud) continue;
            if (ai.radius >= ELDER_RADIUS_THRESHOLD) {
              ctx.fillStyle = '#F87171';
              ctx.beginPath();
              ctx.arc(ai.x * sx, ai.y * sy, 3.2, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
              ctx.beginPath();
              ctx.arc(ai.x * sx, ai.y * sy, 1.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Player marker
          ctx.fillStyle = '#FDE047';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sim.player.x * sx, sim.player.y * sy, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.restore();
        }
      }
      animId = requestAnimationFrame(drawMinimap);
    };

    animId = requestAnimationFrame(drawMinimap);
    return () => cancelAnimationFrame(animId);
  }, [minimapStateRef]);

  const playerInTop10 = top10.some((entry) => entry.isPlayer);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none p-4 flex flex-col justify-between">
      {/* Top Row: Left Score/Status HUD & Right Top-10 Leaderboard */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Compact Status Panel */}
        <div className="pointer-events-auto bg-slate-950/80 backdrop-blur-md border border-slate-700/70 rounded-xl px-4 py-3 text-slate-100 shadow-lg min-w-[230px]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
                <span>Hoard Score</span>
                {comboCount >= 2 && (
                  <span className="font-mono-num font-bold text-emerald-300">
                    {comboCount}x · ×{comboMultiplier.toFixed(2)}
                  </span>
                )}
              </div>
              <div className="font-mono-num text-2xl font-bold text-amber-300 leading-tight">
                {score.toLocaleString()}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMute}
                className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onPause}
                className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                aria-label="Pause game"
                title="Pause (Esc)"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-800/90 flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-200">
              {tier} <span className="text-amber-300 font-mono-num">· Lv. {dragonLevel}</span>
            </span>
            <span className="text-slate-400 font-mono-num">
              Rank {playerRank}/{totalDragons}
            </span>
          </div>

          {/* Dragon HP */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
              <span>Dragon HP</span>
              <span className="font-mono-num">
                {Math.round(hp)} / {Math.round(maxHp)}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hp / Math.max(1, maxHp) > 0.55
                    ? 'bg-emerald-400'
                    : hp / Math.max(1, maxHp) > 0.25
                      ? 'bg-amber-400'
                      : 'bg-rose-400'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100))}%` }}
              />
            </div>
          </div>

          {/* Wing Boost Stamina */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3 h-3" />
                Wing Boost
              </span>
              <span className="font-mono-num">{Math.round(stamina)}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${Math.max(0, Math.min(100, stamina))}%` }}
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Roar Steal [R]</span>
            <span
              className={`font-mono-num font-semibold ${
                roarCooldown <= 0 ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              {roarCooldown <= 0 ? 'Ready' : `${Math.ceil(roarCooldown)}s`}
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Tail Stab [C]</span>
            <span
              className={`font-mono-num font-semibold ${
                tailStabCooldown <= 0 ? 'text-emerald-300' : 'text-slate-400'
              }`}
            >
              {tailStabCooldown <= 0 ? 'Ready' : `${Math.ceil(tailStabCooldown)}s`}
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Dodge [Q]</span>
            <span
              className={`font-mono-num font-semibold ${
                evadeCooldown <= 0 ? 'text-cyan-300' : 'text-slate-400'
              }`}
            >
              {evadeCooldown <= 0 ? 'Ready' : `${Math.ceil(evadeCooldown)}s`}
            </span>
          </div>

          {/* Explicit Cloud Shelter Indicator */}
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            {isHiddenInCloud ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="font-medium text-emerald-300">
                  Hidden in Cloud (Safe)
                </span>
              </>
            ) : isElder ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="font-medium text-amber-300">
                  Elder Dragon (Above Clouds)
                </span>
              </>
            ) : (
              <>
                <Cloud className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-400">
                  Open Sky (Seek Clouds vs Elders)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-Center: Live Online Arena Event Feed */}
        {arenaFeed.length > 0 && (
          <div className="hidden md:flex flex-col items-center gap-1 pt-0.5 max-w-xs">
            {arenaFeed.map((ev) => (
              <div
                key={ev.id}
                className="bg-slate-950/75 backdrop-blur-sm border border-slate-700/70 rounded-lg px-3 py-1 text-[11px] font-medium text-slate-100 shadow-md whitespace-nowrap"
              >
                <span style={{ color: ev.accentColor }} className="mr-1.5 font-bold">
                  •
                </span>
                {ev.text}
              </div>
            ))}
          </div>
        )}

        {/* Top-Right: Top-10 Leaderboard + Active Challenged Rival Card */}
        <div className="flex flex-col gap-2.5 w-56 sm:w-64">
          {rivalTelemetry && (
            <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/60 rounded-xl px-3.5 py-2.5 text-slate-100 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                  <Swords className="w-3.5 h-3.5" />
                  1v1 Challenge Rival
                </span>
                <span className="text-[11px] font-mono-num text-slate-400">
                  #{rivalTelemetry.rank}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: rivalTelemetry.color }}
                  />
                  <span className="text-xs font-bold text-slate-100 truncate">
                    {rivalTelemetry.name}
                  </span>
                </div>
                <span className="font-mono-num text-sm font-bold text-amber-200 shrink-0">
                  {rivalTelemetry.score.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                <span className="truncate">{rivalTelemetry.status}</span>
                <span className="shrink-0">{rivalTelemetry.tier}</span>
              </div>
            </div>
          )}

          <div className="bg-slate-950/80 backdrop-blur-md border border-slate-700/70 rounded-xl px-3.5 py-3 text-slate-100 shadow-lg">
            <div className="flex items-center justify-between pb-2 mb-1.5 border-b border-slate-800">
              <h2 className="text-xs font-semibold text-amber-300">
                Top 10 Leaderboard
              </h2>
              <span className="font-mono-num text-[11px] text-slate-400">
                {totalDragons} Active
              </span>
            </div>

            <ol className="space-y-1 text-xs">
              {top10.map((entry, idx) => {
                const rank = idx + 1;
                return (
                  <li
                    key={entry.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1 rounded ${
                      entry.isPlayer
                        ? 'bg-amber-400/20 text-amber-200 font-semibold'
                        : 'text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-num w-4 text-right text-slate-400 shrink-0">
                        {rank}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="truncate">
                        {entry.name}
                        {entry.radius >= ELDER_RADIUS_THRESHOLD ? ' 👑' : ''}
                      </span>
                    </div>
                    <span className="font-mono-num shrink-0">
                      {entry.score.toLocaleString()}
                    </span>
                  </li>
                );
              })}
            </ol>

            {!playerInTop10 && (
              <div className="mt-1.5 pt-1.5 border-t border-slate-800 flex items-center justify-between px-2 py-0.5 text-xs text-amber-300 font-semibold">
                <span className="font-mono-num">#{playerRank} You</span>
                <span className="font-mono-num">{score.toLocaleString()}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Subtle Controls Hint Left & Minimap Right */}
      <div className="flex items-end justify-between gap-4">
        <div className="hidden sm:block bg-slate-950/65 backdrop-blur-sm border border-slate-800/70 rounded-lg px-3 py-1.5 text-[11px] text-slate-300">
          WASD (toward cursor) · Hold Space fly · Shift boost (flying) · R Roar · F Fire · Q Dodge · C Tail Stab · Hold E Emotes · Esc pause
        </div>

        <div className="ml-auto bg-slate-950/80 backdrop-blur-md border border-slate-700/70 rounded-xl p-1.5 shadow-lg">
          <canvas
            ref={minimapCanvasRef}
            className="w-[128px] h-[128px] rounded-lg block"
          />
          <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-slate-400">
            <span>Kingdom Map</span>
            <span className="text-red-300">Red = Elder</span>
          </div>
        </div>
      </div>
    </div>
  );
};
