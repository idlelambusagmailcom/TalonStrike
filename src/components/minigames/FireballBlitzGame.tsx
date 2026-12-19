import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flame, RotateCcw, Trophy } from 'lucide-react';
import {
  computeCursorRelativeMoveAngle,
  computeRandomOppositeEvadeAngle,
} from '../../game/abilities';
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

interface FireballBlitzGameProps {
  playerName: string;
  playerPalette: DragonPalette;
  playerPattern: DragonPatternId;
  customSprite: HTMLCanvasElement | null;
  customEyesOverlay: boolean;
  playerCosmetics?: EquippedCosmetics;
  playerRadius?: number;
  rival: LobbyAiDragon | null;
  onScoreUpdate?: (playerScore: number, rivalScore: number, rivalStatus: string) => void;
  onComplete: (scalesEarned: number, playerScore: number, rivalScore: number) => void;
  onExit: () => void;
}

interface FireballShot {
  owner: 'player' | 'rival';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface TargetDisk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  kind: 'standard' | 'gold' | 'barrel';
  value: number;
  phase: number;
}

interface BlastRing {
  x: number;
  y: number;
  color: string;
  life: number;
}

export const FireballBlitzGame: React.FC<FireballBlitzGameProps> = ({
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
  const pointerRef = useRef<{ x: number; y: number }>({ x: 600, y: 300 });
  const fireTriggerRef = useRef<boolean>(false);
  const keysRef = useRef<Set<string>>(new Set());
  const actionQueueRef = useRef<Array<'roar' | 'flame' | 'evade'>>([]);

  const [timeLeft, setTimeLeft] = useState(35);
  const [playerScore, setPlayerScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [evadeCd, setEvadeCd] = useState(0);
  const [rivalStatus, setRivalStatus] = useState('Lining Up Shots');
  const [finished, setFinished] = useState(false);
  const [runId, setRunId] = useState(1);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        fireTriggerRef.current = true;
      } else if (e.code === 'KeyR' && !e.repeat) {
        actionQueueRef.current.push('roar');
      } else if (e.code === 'KeyF' && !e.repeat) {
        actionQueueRef.current.push('flame');
      } else if (e.code === 'KeyQ' && !e.repeat) {
        actionQueueRef.current.push('evade');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      if (e.code === 'Space') fireTriggerRef.current = false;
    };
    const onBlur = () => {
      keysRef.current.clear();
      fireTriggerRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vwInit = window.innerWidth;
    const vhInit = window.innerHeight;

    const spawnTarget = (): TargetDisk => {
      const roll = Math.random();
      const kind: TargetDisk['kind'] =
        roll > 0.84 ? 'gold' : roll > 0.62 ? 'barrel' : 'standard';
      const fromLeft = Math.random() < 0.5;
      return {
        x: fromLeft ? -30 : window.innerWidth + 30,
        y: 110 + Math.random() * Math.max(200, window.innerHeight - 230),
        vx: (fromLeft ? 1 : -1) * (85 + Math.random() * 115),
        vy: (Math.random() - 0.5) * 45,
        radius: kind === 'gold' ? 20 : kind === 'barrel' ? 25 : 27,
        kind,
        value: kind === 'gold' ? 60 : kind === 'barrel' ? 45 : 25,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: vwInit * 0.42,
      y: vhInit * 0.62,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      targetAngle: -Math.PI / 2,
      speed: 255,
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
          x: vwInit * 0.6,
          y: vhInit * 0.62,
          angle: -Math.PI / 2,
          targetAngle: -Math.PI / 2,
          speed: 220,
          radius: 26,
          score: 0,
          eatFlash: 0,
        }
      : null;

    const shots: FireballShot[] = [];
    const targets: TargetDisk[] = Array.from({ length: 8 }, spawnTarget);
    const blasts: BlastRing[] = [];
    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    let flameStampAccum = 0;

    let elapsed = 0;
    const duration = 35;
    let isDone = false;
    let pScore = 0;
    let rScore = 0;
    let playerCooldown = 0;
    let rivalCooldown = 0.6;
    let lastUi = 0;
    let animId = 0;
    let lastTime = performance.now();

    setTimeLeft(duration);
    setPlayerScore(0);
    setRivalScore(0);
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
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setRivalStatus('Match Complete');
          setFinished(true);
          const won = !rivalDragon || pScore >= rScore;
          const scalesEarned = Math.max(12, Math.round(pScore / 8) + (rivalDragon && won ? 45 : 10));
          onComplete(scalesEarned, pScore, rScore);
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

        // Player cursor aim + WASD / Arrow movement + Q Evade
        const dx = pointerRef.current.x - player.x;
        const dy = pointerRef.current.y - player.y;
        const dist = Math.hypot(dx, dy);
        let aimAngle = player.angle;
        if (dist > 4) {
          aimAngle = Math.atan2(dy, dx);
          player.targetAngle = aimAngle;
        }
        let diff = player.targetAngle - player.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.angle += Math.sign(diff) * Math.min(Math.abs(diff), 24.0 * dt);

        if ((player.evadeTimer ?? 0) > 0) {
          player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
          const eAng = player.evadeAngle ?? player.angle;
          player.isBoosting = true;
          player.x = Math.max(40, Math.min(vw - 40, player.x + Math.cos(eAng) * 630 * dt));
          player.y = Math.max(85, Math.min(vh - 45, player.y + Math.sin(eAng) * 630 * dt));
        } else {
          player.isBoosting = false;
          const keys = keysRef.current;
          let kx = 0;
          let ky = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
          const kLen = Math.hypot(kx, ky);
          if (kLen > 0) {
            const moveAng = computeCursorRelativeMoveAngle(aimAngle, kx, ky);
            const moveSpd = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 340 : 255;
            player.x = Math.max(40, Math.min(vw - 40, player.x + Math.cos(moveAng) * moveSpd * dt));
            player.y = Math.max(85, Math.min(vh - 45, player.y + Math.sin(moveAng) * moveSpd * dt));
          }
        }
        player.wingPhase += dt * 10;
        player.tailPhase += dt * 7;
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);

        playerCooldown = Math.max(0, playerCooldown - dt);
        if (fireTriggerRef.current && playerCooldown <= 0) {
          playerCooldown = 0.22;
          soundFX.playCoin();
          shots.push({
            owner: 'player',
            x: player.x + Math.cos(player.angle) * (player.radius + 14),
            y: player.y + Math.sin(player.angle) * (player.radius + 14),
            vx: Math.cos(player.angle) * 680,
            vy: Math.sin(player.angle) * 680,
            life: 1.5,
          });
        }

        // Rival target tracking & shooting
        if (rivalDragon && targets.length > 0) {
          let bestT = targets[0];
          let bestVal = -1;
          for (const t of targets) {
            const d = Math.hypot(t.x - rivalDragon.x, t.y - rivalDragon.y);
            const rank = t.value / (d + 80);
            if (rank > bestVal) {
              bestVal = rank;
              bestT = t;
            }
          }
          rivalDragon.targetAngle = Math.atan2(bestT.y - rivalDragon.y, bestT.x - rivalDragon.x);
          let rdiff = rivalDragon.targetAngle - rivalDragon.angle;
          while (rdiff > Math.PI) rdiff -= Math.PI * 2;
          while (rdiff < -Math.PI) rdiff += Math.PI * 2;
          rivalDragon.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 5.8 * dt);
          rivalDragon.x = Math.max(50, Math.min(vw - 50, rivalDragon.x + Math.cos(rivalDragon.angle) * 155 * dt));
          rivalDragon.y = Math.max(100, Math.min(vh - 60, rivalDragon.y + Math.sin(rivalDragon.angle) * 155 * dt));
          rivalDragon.wingPhase += dt * 9;
          rivalDragon.tailPhase += dt * 6;
          if (rivalDragon.eatFlash > 0) rivalDragon.eatFlash = Math.max(0, rivalDragon.eatFlash - dt);

          rivalCooldown -= dt;
          if (rivalCooldown <= 0 && Math.abs(rdiff) < 0.35) {
            rivalCooldown = 0.48 + Math.random() * 0.25;
            shots.push({
              owner: 'rival',
              x: rivalDragon.x + Math.cos(rivalDragon.angle) * (rivalDragon.radius + 12),
              y: rivalDragon.y + Math.sin(rivalDragon.angle) * (rivalDragon.radius + 12),
              vx: Math.cos(rivalDragon.angle) * 610,
              vy: Math.sin(rivalDragon.angle) * 610,
              life: 1.4,
            });
          }
        }

        // Update targets
        for (let i = targets.length - 1; i >= 0; i--) {
          const t = targets[i];
          t.x += t.vx * dt;
          t.y += t.vy * dt + Math.sin(elapsed * 3 + t.phase) * 28 * dt;
          if (t.y < 95) t.y = 95;
          if (t.y > vh - 55) t.y = vh - 55;
          if (t.x < -70 || t.x > vw + 70) {
            targets[i] = spawnTarget();
          }
        }
        while (targets.length < 9) targets.push(spawnTarget());

        // Check fireballs hitting targets
        for (let si = shots.length - 1; si >= 0; si--) {
          const s = shots[si];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.life <= 0 || s.x < -40 || s.x > vw + 40 || s.y < -40 || s.y > vh + 40) {
            shots.splice(si, 1);
            continue;
          }

          let hit = false;
          for (let ti = targets.length - 1; ti >= 0; ti--) {
            const t = targets[ti];
            if (Math.hypot(s.x - t.x, s.y - t.y) <= t.radius + 11) {
              hit = true;
              if (s.owner === 'player') {
                pScore += t.value;
                player.eatFlash = 0.28;
                soundFX.playGem();
              } else if (rivalDragon) {
                rScore += t.value;
                rivalDragon.eatFlash = 0.28;
              }
              blasts.push({
                x: t.x,
                y: t.y,
                color: t.kind === 'gold' ? '#FDE047' : '#FB923C',
                life: 0.35,
              });
              targets.splice(ti, 1);
              break;
            }
          }
          if (hit) shots.splice(si, 1);
        }

        for (let bi = blasts.length - 1; bi >= 0; bi--) {
          blasts[bi].life -= dt;
          if (blasts[bi].life <= 0) blasts.splice(bi, 1);
        }

        if (now - lastUi > 120) {
          lastUi = now;
          setTimeLeft(Math.ceil(remaining));
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setEvadeCd(player.evadeCooldown ?? 0);
          const status = !rivalDragon
            ? 'Solo Blitz'
            : rScore > pScore
              ? `Ahead by ${rScore - pScore}`
              : rScore === pScore
                ? 'Tied · Blasting'
                : `Trailing by ${pScore - rScore}`;
          setRivalStatus(status);
          if (rivalDragon && onScoreUpdate) {
            onScoreUpdate(pScore, rScore, status);
          }
        }
      }

      // Render Volcanic Range
      ctx.save();
      ctx.scale(dpr, dpr);
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, '#2A1215');
      bg.addColorStop(1, '#451A03');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      // Subtle glowing ember floor speckles
      ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
      for (let i = 0; i < 20; i++) {
        const ex = ((i * 197 + elapsed * 25) % vw);
        const ey = ((i * 131 - elapsed * 18 + vh * 2) % vh);
        ctx.beginPath();
        ctx.arc(ex, ey, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      // Targets
      for (const t of targets) {
        ctx.save();
        ctx.translate(t.x, t.y);
        if (t.kind === 'barrel') {
          ctx.fillStyle = '#9A3412';
          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-t.radius * 0.85, -t.radius * 0.85, t.radius * 1.7, t.radius * 1.7, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FDE047';
          ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${t.value}`, 0, 0);
        } else {
          ctx.fillStyle = t.kind === 'gold' ? '#F59E0B' : '#F8FAFC';
          ctx.beginPath();
          ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = t.kind === 'gold' ? '#FEF08A' : '#EF4444';
          ctx.beginPath();
          ctx.arc(0, 0, t.radius * 0.64, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = t.kind === 'gold' ? '#92400E' : '#F8FAFC';
          ctx.beginPath();
          ctx.arc(0, 0, t.radius * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Fireballs
      for (const s of shots) {
        ctx.save();
        ctx.fillStyle = s.owner === 'player' ? '#F97316' : '#C084FC';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Blast rings
      for (const b of blasts) {
        const prog = 1 - b.life / 0.35;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 12 + prog * 36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (rivalDragon) drawCuteDragon(ctx, rivalDragon, elapsed, false, 'neutral');
      drawCuteDragon(ctx, player, elapsed, false, 'self');
      if (energyBlasts.length > 0) drawEnergyBlasts(ctx, energyBlasts);
      ctx.restore();

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [
    runId,
    playerName,
    playerPalette,
    playerPattern,
    customSprite,
    customEyesOverlay,
    playerCosmetics,
    rival,
    onComplete,
    onScoreUpdate,
  ]);

  const won = !rival || playerScore >= rivalScore;
  const scalesEarned = Math.max(12, Math.round(playerScore / 8) + (rival && won ? 45 : 10));

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => {
          pointerRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerDown={() => {
          fireTriggerRef.current = true;
        }}
        onPointerUp={() => {
          fireTriggerRef.current = false;
        }}
        onPointerCancel={() => {
          fireTriggerRef.current = false;
        }}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      <div className="fixed top-4 left-4 right-4 z-10 flex items-center justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-2.5 text-slate-100 shadow-lg">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Courtyard
          </button>
          <div>
            <div className="text-xs font-semibold text-orange-300 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              Fireball Target Blitz
            </div>
            <div className="text-[11px] text-slate-400">
              WASD move · Mouse aim · Click/Space shoot · Q Evade · F Fire · R Roar
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-5 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-2.5 text-slate-100 shadow-lg">
          <div>
            <div className="text-[11px] text-slate-400">Time</div>
            <div className="font-mono-num text-xl font-bold text-amber-300">{timeLeft}s</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Evade [Q]</div>
            <div className={`font-mono-num text-sm font-bold ${evadeCd <= 0 ? 'text-cyan-300' : 'text-slate-400'}`}>
              {evadeCd <= 0 ? 'Ready' : `${Math.ceil(evadeCd)}s`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Your Score</div>
            <div className="font-mono-num text-xl font-bold text-orange-300">{playerScore}</div>
          </div>
          {rival && (
            <div className="border-l border-slate-800 pl-4">
              <div className="text-[11px] text-slate-300 font-semibold truncate max-w-[120px]">
                {rival.name}
              </div>
              <div className="font-mono-num text-xl font-bold text-violet-300">{rivalScore}</div>
              <div className="text-[10px] text-slate-400">{rivalStatus}</div>
            </div>
          )}
        </div>
      </div>

      {finished && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 text-slate-100 text-center shadow-2xl">
            <Trophy className="w-10 h-10 text-amber-300 mx-auto" />
            <h2 className="mt-2 font-display text-2xl font-bold text-orange-300">
              {rival ? (won ? 'You Won the Blitz!' : `${rival.name} Outshot You!`) : 'Blitz Complete!'}
            </h2>
            <p className="mt-1 text-sm text-slate-300 font-mono-num">
              Your Score: <span className="font-bold text-white">{playerScore}</span>
              {rival ? ` · ${rival.name}: ${rivalScore}` : ''}
            </p>
            <p className="mt-2 text-xs text-emerald-300 font-semibold font-mono-num">
              +{scalesEarned} Scales Earned
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setRunId((n) => n + 1)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex-1 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
              >
                Courtyard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
