import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Trophy } from 'lucide-react';
import { computeRandomOppositeEvadeAngle } from '../../game/abilities';
import {
  FLAME_CONE_HALF,
  getFlameOrigin,
  getFlameRange,
  getRoarOrigin,
  getRoarRange,
  ROAR_CONE_HALF,
} from '../../game/lobbyCanvas';
import { drawCuteDragon, drawEnergyBlasts, drawScorchMarks } from '../../game/renderer';
import {
  Dragon,
  DragonPalette,
  DragonPatternId,
  EnergyBlast,
  EquippedCosmetics,
  LobbyAiDragon,
  ScorchMark,
} from '../../types/game';
import { soundFX } from '../../utils/sound';

interface SkyRingDashProps {
  playerName: string;
  playerPalette: DragonPalette;
  playerPattern: DragonPatternId;
  customSprite: HTMLCanvasElement | null;
  customEyesOverlay: boolean;
  playerCosmetics?: EquippedCosmetics;
  playerRadius?: number;
  rival: LobbyAiDragon | null;
  onScoreUpdate?: (playerScore: number, rivalScore: number, rivalStatus: string) => void;
  onComplete: (coinsEarned: number, playerScore: number, rivalScore: number) => void;
  onExit: () => void;
}

interface SkyRing {
  x: number;
  y: number;
  radius: number;
  phase: number;
}

export const SkyRingDash: React.FC<SkyRingDashProps> = ({
  playerName,
  playerPalette,
  playerPattern,
  customSprite,
  customEyesOverlay,
  playerCosmetics,
  playerRadius = 26,
  rival,
  onScoreUpdate,
  onComplete,
  onExit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const actionQueueRef = useRef<Array<'roar' | 'flame' | 'evade'>>([]);

  const [timeLeft, setTimeLeft] = useState(35);
  const [playerRings, setPlayerRings] = useState(0);
  const [rivalRings, setRivalRings] = useState(0);
  const [evadeCd, setEvadeCd] = useState(0);
  const [rivalStatus, setRivalStatus] = useState('Chasing Rings');
  const [finished, setFinished] = useState(false);
  const [runId, setRunId] = useState(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const worldW = 1600;
    const worldH = 1000;

    const makeRing = (avoidX: number, avoidY: number): SkyRing => {
      let rx = 180 + Math.random() * (worldW - 360);
      let ry = 140 + Math.random() * (worldH - 280);
      if (Math.hypot(rx - avoidX, ry - avoidY) < 240) {
        rx = worldW - rx;
        ry = worldH - ry;
      }
      return { x: rx, y: ry, radius: 44, phase: Math.random() * Math.PI * 2 };
    };

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: worldW * 0.35,
      y: worldH * 0.5,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 240,
      radius: playerRadius,
      mass: 0,
      score: 0,
      palette: playerPalette,
      pattern: playerPattern,
      customSprite,
      customEyesOverlay,
      cosmetics: playerCosmetics,
      wingPhase: 0,
      tailPhase: 0,
      blinkTimer: 2,
      isBlinking: false,
      stamina: 100,
      isBoosting: false,
      isHiddenInCloud: false,
      cloudId: null,
      spawnProtection: 0,
      eatFlash: 0,
      flameTrailTimer: 0,
      evadeCooldown: 0,
      evadeTimer: 0,
    };

    const rivalDragon: Dragon | null = rival
      ? {
          ...rival,
          x: worldW * 0.35,
          y: worldH * 0.62,
          angle: 0,
          targetAngle: 0,
          speed: 215,
          radius: 26,
          score: 0,
          isBoosting: false,
          eatFlash: 0,
        }
      : null;

    const rings: SkyRing[] = [
      makeRing(player.x, player.y),
      makeRing(worldW * 0.5, worldH * 0.5),
      makeRing(worldW * 0.7, worldH * 0.4),
    ];

    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    let flameStampAccum = 0;

    let camX = player.x;
    let camY = player.y;
    let elapsed = 0;
    const duration = 35;
    let isDone = false;
    let pCount = 0;
    let rCount = 0;
    let lastUi = 0;
    let animId = 0;
    let lastTime = performance.now();

    setTimeLeft(duration);
    setPlayerRings(0);
    setRivalRings(0);
    setEvadeCd(0);
    setFinished(false);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (canvas.width !== Math.floor(vw * dpr) || canvas.height !== Math.floor(vh * dpr)) {
        canvas.width = Math.floor(vw * dpr);
        canvas.height = Math.floor(vh * dpr);
      }

      if (!isDone) {
        elapsed += dt;
        const remaining = Math.max(0, duration - elapsed);
        if (remaining <= 0) {
          isDone = true;
          setTimeLeft(0);
          setPlayerRings(pCount);
          setRivalRings(rCount);
          setRivalStatus('Race Finished');
          setFinished(true);
          const won = !rivalDragon || pCount >= rCount;
          const coins = pCount * 10 + (rivalDragon && won ? 45 : 10);
          onComplete(coins, pCount, rCount);
        }

        if ((player.activeEmoteTimer ?? 0) > 0) {
          player.activeEmoteTimer = Math.max(0, (player.activeEmoteTimer ?? 0) - dt);
          if (player.activeEmoteTimer === 0) player.activeEmote = null;
        }
        if ((player.evadeCooldown ?? 0) > 0) {
          player.evadeCooldown = Math.max(0, (player.evadeCooldown ?? 0) - dt);
        }

        while (actionQueueRef.current.length > 0) {
          const act = actionQueueRef.current.shift()!;
          if (act === 'flame') {
            player.activeEmote = '🔥';
            player.activeEmoteTimer = 3.8;
            player.flameTrailTimer = 3.8;
            const origin = getFlameOrigin(player);
            const flameRange = getFlameRange(player.radius);
            energyBlasts.push({
              x: origin.x,
              y: origin.y,
              angle: player.angle,
              radius: Math.max(12, player.radius * 0.25),
              maxRadius: flameRange,
              color: '#F97316',
              life: 0.58,
              maxLife: 0.58,
              kind: 'flame',
              coneHalf: FLAME_CONE_HALF,
            });
            scorchMarks.push({
              x: origin.x + Math.cos(player.angle) * (flameRange * 0.45),
              y: origin.y + Math.sin(player.angle) * (flameRange * 0.45),
              radius: 14,
              angle: player.angle,
              life: 4.5,
              maxLife: 4.5,
              variant: 0,
            });
            soundFX.playFlame();
          } else if (act === 'roar') {
            player.activeEmote = '⚡';
            player.activeEmoteTimer = 2.4;
            const origin = getRoarOrigin(player);
            energyBlasts.push({
              x: origin.x,
              y: origin.y,
              angle: player.angle,
              radius: 24,
              maxRadius: getRoarRange(player.radius),
              color: '#38BDF8',
              life: 0.65,
              maxLife: 0.65,
              kind: 'roar',
              coneHalf: ROAR_CONE_HALF,
            });
            soundFX.playRoar();
          } else if (act === 'evade' && (player.evadeCooldown ?? 0) <= 0) {
            const eAng = computeRandomOppositeEvadeAngle(
              player.x,
              player.y,
              player.angle,
              rivalDragon ? [rivalDragon] : []
            );
            player.evadeCooldown = 2.4;
            player.evadeTimer = 0.24;
            player.evadeAngle = eAng;
            player.angle = eAng;
            player.targetAngle = eAng;
            player.eatFlash = 0.25;
            soundFX.playEvade();
          }
        }

        if ((player.flameTrailTimer ?? 0) > 0) {
          player.flameTrailTimer = Math.max(0, (player.flameTrailTimer ?? 0) - dt);
          flameStampAccum += dt;
          if (flameStampAccum >= 0.08) {
            flameStampAccum = 0;
            scorchMarks.push({
              x: player.x - Math.cos(player.angle) * (player.radius * 0.7) + (Math.random() - 0.5) * 8,
              y: player.y - Math.sin(player.angle) * (player.radius * 0.7) + (Math.random() - 0.5) * 8,
              radius: 10 + Math.random() * 5,
              angle: player.angle + (Math.random() - 0.5) * 0.5,
              life: 4.5,
              maxLife: 4.5,
              variant: Math.floor(Math.random() * 4),
            });
            if (scorchMarks.length > 90) scorchMarks.shift();
          }
        }
        for (let i = scorchMarks.length - 1; i >= 0; i--) {
          scorchMarks[i].life -= dt;
          if (scorchMarks[i].life <= 0) scorchMarks.splice(i, 1);
        }
        for (let i = energyBlasts.length - 1; i >= 0; i--) {
          energyBlasts[i].life -= dt;
          if (energyBlasts[i].life <= 0) energyBlasts.splice(i, 1);
        }

        // Player WASD / Arrow movement + Q Evade
        if ((player.evadeTimer ?? 0) > 0) {
          player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
          const eAng = player.evadeAngle ?? player.angle;
          player.angle = eAng;
          player.targetAngle = eAng;
          player.isBoosting = true;
          player.speed = 650;
          player.x = Math.max(40, Math.min(worldW - 40, player.x + Math.cos(eAng) * player.speed * dt));
          player.y = Math.max(40, Math.min(worldH - 40, player.y + Math.sin(eAng) * player.speed * dt));
        } else {
          const keys = keysRef.current;
          let kx = 0;
          let ky = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;

          const isMoving = kx !== 0 || ky !== 0;
          if (isMoving) player.targetAngle = Math.atan2(ky, kx);

          let diff = player.targetAngle - player.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = 8.4 * dt;
          player.angle = Math.abs(diff) <= maxTurn ? player.targetAngle : player.angle + Math.sign(diff) * maxTurn;

          const boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
          if (boostHeld && isMoving && player.stamina > 5) {
            player.isBoosting = true;
            player.stamina = Math.max(0, player.stamina - 35 * dt);
          } else {
            player.isBoosting = false;
            player.stamina = Math.min(100, player.stamina + 24 * dt);
          }

          const targetSpd = isMoving ? (player.isBoosting ? 390 : 285) : 0;
          player.speed += (targetSpd - player.speed) * (1 - Math.exp(-11 * dt));
          player.x = Math.max(40, Math.min(worldW - 40, player.x + Math.cos(player.angle) * player.speed * dt));
          player.y = Math.max(40, Math.min(worldH - 40, player.y + Math.sin(player.angle) * player.speed * dt));
        }
        player.wingPhase += dt * 11;
        player.tailPhase += dt * 7;
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);

        // AI rival steers toward nearest ring
        if (rivalDragon) {
          let nearest = rings[0];
          let minD = Infinity;
          for (const rg of rings) {
            const d = Math.hypot(rg.x - rivalDragon.x, rg.y - rivalDragon.y);
            if (d < minD) {
              minD = d;
              nearest = rg;
            }
          }
          rivalDragon.targetAngle = Math.atan2(nearest.y - rivalDragon.y, nearest.x - rivalDragon.x);
          let rdiff = rivalDragon.targetAngle - rivalDragon.angle;
          while (rdiff > Math.PI) rdiff -= Math.PI * 2;
          while (rdiff < -Math.PI) rdiff += Math.PI * 2;
          rivalDragon.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 5.6 * dt);
          rivalDragon.x += Math.cos(rivalDragon.angle) * 245 * dt;
          rivalDragon.y += Math.sin(rivalDragon.angle) * 245 * dt;
          rivalDragon.wingPhase += dt * 10;
          rivalDragon.tailPhase += dt * 6.5;
          if (rivalDragon.eatFlash > 0) rivalDragon.eatFlash = Math.max(0, rivalDragon.eatFlash - dt);
        }

        // Check ring captures
        for (let i = 0; i < rings.length; i++) {
          const rg = rings[i];
          if (Math.hypot(player.x - rg.x, player.y - rg.y) < rg.radius + player.radius * 0.6) {
            pCount++;
            player.eatFlash = 0.3;
            soundFX.playGem();
            rings[i] = makeRing(player.x, player.y);
          } else if (
            rivalDragon &&
            Math.hypot(rivalDragon.x - rg.x, rivalDragon.y - rg.y) < rg.radius + rivalDragon.radius * 0.5
          ) {
            rCount++;
            rivalDragon.eatFlash = 0.3;
            rings[i] = makeRing(rivalDragon.x, rivalDragon.y);
          }
        }

        camX += (player.x - camX) * (1 - Math.exp(-8 * dt));
        camY += (player.y - camY) * (1 - Math.exp(-8 * dt));

        if (now - lastUi > 140) {
          lastUi = now;
          setTimeLeft(Math.ceil(remaining));
          setPlayerRings(pCount);
          setRivalRings(rCount);
          setEvadeCd(player.evadeCooldown ?? 0);
          const status = !rivalDragon
            ? 'Solo Flight'
            : rCount > pCount
              ? `Ahead by ${rCount - pCount}`
              : rCount === pCount
                ? 'Tied · Racing'
                : `Trailing by ${pCount - rCount}`;
          setRivalStatus(status);
          if (rivalDragon && onScoreUpdate) {
            onScoreUpdate(pCount, rCount, status);
          }
        }
      }

      // Render Sky Track
      ctx.save();
      ctx.scale(dpr, dpr);
      const sky = ctx.createLinearGradient(0, 0, 0, vh);
      sky.addColorStop(0, '#0284C7');
      sky.addColorStop(1, '#38BDF8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, vh);

      ctx.translate(vw / 2 - camX, vh / 2 - camY);

      // Sky track boundary
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 6;
      ctx.setLineDash([16, 14]);
      ctx.strokeRect(20, 20, worldW - 40, worldH - 40);
      ctx.setLineDash([]);

      // Fluffy decorative cloud islands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      for (let i = 0; i < 10; i++) {
        const cx = 140 + ((i * 290) % (worldW - 280));
        const cy = 120 + ((i * 190) % (worldH - 240));
        ctx.beginPath();
        ctx.arc(cx, cy, 52, 0, Math.PI * 2);
        ctx.arc(cx + 38, cy + 8, 40, 0, Math.PI * 2);
        ctx.arc(cx - 34, cy + 12, 36, 0, Math.PI * 2);
        ctx.fill();
      }

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      // Glowing Sky Rings
      for (const rg of rings) {
        const pulse = 1 + Math.sin(elapsed * 5 + rg.phase) * 0.08;
        ctx.save();
        ctx.translate(rg.x, rg.y);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, rg.radius * pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, rg.radius * 0.78 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (rivalDragon) {
        drawCuteDragon(ctx, rivalDragon, elapsed, false, 'neutral');
      }
      drawCuteDragon(ctx, player, elapsed, false, 'self');
      if (energyBlasts.length > 0) drawEnergyBlasts(ctx, energyBlasts);

      ctx.restore();
      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [runId, playerName, playerPalette, playerPattern, customSprite, customEyesOverlay, playerCosmetics, rival, onScoreUpdate, onComplete]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') e.preventDefault();
      keysRef.current.add(e.code);
      if (e.code === 'KeyR' && !e.repeat) actionQueueRef.current.push('roar');
      else if (e.code === 'KeyF' && !e.repeat) actionQueueRef.current.push('flame');
      else if (e.code === 'KeyQ' && !e.repeat) actionQueueRef.current.push('evade');
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const blur = () => keysRef.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const wonRace = !rival || playerRings >= rivalRings;
  const coinsWon = playerRings * 10 + (rival && wonRace ? 45 : 10);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {/* Top HUD */}
      <div className="fixed top-4 left-4 right-4 z-10 flex items-start justify-between pointer-events-none">
        <div className="pointer-events-auto bg-slate-950/80 backdrop-blur-md border border-slate-700 rounded-xl px-4 py-3 text-slate-100 flex items-center gap-5">
          <div>
            <div className="text-[11px] text-slate-400">Sky Ring Dash · WASD · Q Evade · F Fire · R Roar</div>
            <div className="font-mono-num text-2xl font-bold text-amber-300">
              {timeLeft}s
            </div>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <div className="text-[11px] text-slate-400">Evade [Q]</div>
            <div className={`font-mono-num text-sm font-bold ${evadeCd <= 0 ? 'text-cyan-300' : 'text-slate-400'}`}>
              {evadeCd <= 0 ? 'Ready' : `${Math.ceil(evadeCd)}s`}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <div className="text-[11px] text-slate-400">Your Rings</div>
            <div className="font-mono-num text-2xl font-bold text-sky-300">
              {playerRings}
            </div>
          </div>
          {rival && (
            <>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <div className="text-[11px] text-slate-400">
                  {rival.name} · <span className="text-amber-300">{rivalStatus}</span>
                </div>
                <div className="font-mono-num text-2xl font-bold text-rose-300">
                  {rivalRings}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onExit}
          className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Plaza
        </button>
      </div>

      {finished && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center text-slate-100 shadow-2xl">
            <Trophy className="w-10 h-10 text-amber-300 mx-auto" />
            <h2 className="mt-2 font-display text-2xl font-bold text-amber-300">
              {rival
                ? wonRace
                  ? `You Beat ${rival.name}!`
                  : `${rival.name} Took the Lead!`
                : 'Race Complete!'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Rings cleared: <span className="font-mono-num font-bold text-sky-300">{playerRings}</span>
              {rival && (
                <span> · {rival.name}: <span className="font-mono-num font-bold text-rose-300">{rivalRings}</span></span>
              )}
            </p>
            <div className="mt-4 bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-xs text-slate-400">Scales Earned</div>
              <div className="font-mono-num text-2xl font-bold text-emerald-300">
                +{coinsWon}
              </div>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setRunId((n) => n + 1)}
                className="inline-flex items-center justify-center gap-2 flex-1 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex-1 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
              >
                Plaza
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
