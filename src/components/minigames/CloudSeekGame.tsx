import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Cloud, RotateCcw, Trophy } from 'lucide-react';
import { computeRandomOppositeEvadeAngle } from '../../game/abilities';
import { DRAGON_PALETTES } from '../../game/constants';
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

interface CloudSeekGameProps {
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

interface SeekCloud {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  phase: number;
}

interface FrostLoot {
  x: number;
  y: number;
  value: number;
  isStar: boolean;
  phase: number;
}

export const CloudSeekGame: React.FC<CloudSeekGameProps> = ({
  playerName,
  playerPalette,
  playerPattern,
  customSprite,
  customEyesOverlay,
  playerCosmetics,
  playerRadius = 25,
  rival,
  onScoreUpdate,
  onComplete,
  onExit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const actionQueueRef = useRef<Array<'roar' | 'flame' | 'evade'>>([]);

  const [timeLeft, setTimeLeft] = useState(35);
  const [playerScore, setPlayerScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [isSafeInCloud, setIsSafeInCloud] = useState(false);
  const [evadeCd, setEvadeCd] = useState(0);
  const [rivalStatus, setRivalStatus] = useState('Sneaking Gems');
  const [finished, setFinished] = useState(false);
  const [runId, setRunId] = useState(1);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') e.preventDefault();
      keysRef.current.add(e.code);
      if (e.code === 'KeyR' && !e.repeat) actionQueueRef.current.push('roar');
      else if (e.code === 'KeyF' && !e.repeat) actionQueueRef.current.push('flame');
      else if (e.code === 'KeyQ' && !e.repeat) actionQueueRef.current.push('evade');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => keysRef.current.clear();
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

    const clouds: SeekCloud[] = [
      { x: vwInit * 0.22, y: vhInit * 0.3, baseX: vwInit * 0.22, baseY: vhInit * 0.3, radius: 74, phase: 0.2 },
      { x: vwInit * 0.52, y: vhInit * 0.26, baseX: vwInit * 0.52, baseY: vhInit * 0.26, radius: 78, phase: 1.4 },
      { x: vwInit * 0.78, y: vhInit * 0.34, baseX: vwInit * 0.78, baseY: vhInit * 0.34, radius: 74, phase: 2.5 },
      { x: vwInit * 0.28, y: vhInit * 0.72, baseX: vwInit * 0.28, baseY: vhInit * 0.72, radius: 76, phase: 3.1 },
      { x: vwInit * 0.64, y: vhInit * 0.7, baseX: vwInit * 0.64, baseY: vhInit * 0.7, radius: 80, phase: 4.2 },
    ];

    const makeLoot = (): FrostLoot => ({
      x: 90 + Math.random() * Math.max(220, window.innerWidth - 180),
      y: 110 + Math.random() * Math.max(220, window.innerHeight - 200),
      value: Math.random() < 0.22 ? 50 : 25,
      isStar: Math.random() < 0.22,
      phase: Math.random() * Math.PI * 2,
    });

    const loots: FrostLoot[] = Array.from({ length: 12 }, makeLoot);

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: vwInit * 0.22,
      y: vhInit * 0.3,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 250,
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
      isHiddenInCloud: true,
      cloudId: null,
      spawnProtection: 2,
      eatFlash: 0,
      flameTrailTimer: 0,
      evadeCooldown: 0,
      evadeTimer: 0,
    };

    const rivalDragon: Dragon | null = rival
      ? {
          ...rival,
          x: vwInit * 0.78,
          y: vhInit * 0.34,
          angle: Math.PI,
          targetAngle: Math.PI,
          speed: 215,
          radius: 25,
          score: 0,
          isHiddenInCloud: true,
          spawnProtection: 2,
          eatFlash: 0,
        }
      : null;

    const seekers: Dragon[] = [0, 1, 2].map((idx) => ({
      id: `seeker-${idx}`,
      name: idx === 0 ? 'Elder Frostfang' : idx === 1 ? 'Elder Boreas' : 'Elder Glacia',
      isPlayer: false,
      x: vwInit * (0.2 + idx * 0.3),
      y: vhInit * 0.5,
      vx: 0,
      vy: 0,
      angle: idx * 2.1,
      targetAngle: idx * 2.1,
      speed: 175,
      radius: 64,
      mass: 2000,
      score: 0,
      palette: DRAGON_PALETTES[1],
      pattern: 'classic',
      wingPhase: idx,
      tailPhase: idx,
      blinkTimer: 2,
      isBlinking: false,
      stamina: 100,
      isBoosting: false,
      isHiddenInCloud: false,
      cloudId: null,
      spawnProtection: 0,
      eatFlash: 0,
    }));

    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    let flameStampAccum = 0;

    let elapsed = 0;
    const duration = 35;
    let isDone = false;
    let pScore = 0;
    let rScore = 0;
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
          setRivalStatus('Hide & Seek Over');
          setFinished(true);
          const won = !rivalDragon || pScore >= rScore;
          const scalesEarned = Math.max(12, Math.round(pScore / 8) + (rivalDragon && won ? 45 : 10));
          onComplete(scalesEarned, pScore, rScore);
        }

        // Drift clouds
        for (const c of clouds) {
          c.phase += dt * 0.45;
          c.x = c.baseX + Math.sin(c.phase) * 32;
          c.y = c.baseY + Math.cos(c.phase * 0.8) * 20;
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
            const nearbyDragons = rivalDragon ? [...seekers, rivalDragon] : seekers;
            const eAng = computeRandomOppositeEvadeAngle(
              player.x,
              player.y,
              player.angle,
              nearbyDragons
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

        // Player WASD / Arrow movement + Q Evade burst
        if ((player.evadeTimer ?? 0) > 0) {
          player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
          const eAng = player.evadeAngle ?? player.angle;
          player.angle = eAng;
          player.targetAngle = eAng;
          player.isBoosting = true;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(eAng) * 630 * dt));
          player.y = Math.max(85, Math.min(vh - 40, player.y + Math.sin(eAng) * 630 * dt));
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
          player.angle += Math.sign(diff) * Math.min(Math.abs(diff), 8.6 * dt);

          const boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
          player.isBoosting = boostHeld && isMoving && player.stamina > 8;
          if (player.isBoosting) player.stamina = Math.max(0, player.stamina - 35 * dt);
          else player.stamina = Math.min(100, player.stamina + 25 * dt);

          const spd = isMoving ? (player.isBoosting ? 365 : 265) : 0;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(player.angle) * spd * dt));
          player.y = Math.max(85, Math.min(vh - 40, player.y + Math.sin(player.angle) * spd * dt));
        }
        player.wingPhase += dt * 10;
        player.tailPhase += dt * 6;
        if (player.spawnProtection > 0) player.spawnProtection = Math.max(0, player.spawnProtection - dt);
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);

        // Cloud checks for player & rival
        const wasHidden = player.isHiddenInCloud;
        player.isHiddenInCloud = clouds.some((c) => Math.hypot(player.x - c.x, player.y - c.y) < c.radius * 0.9);
        if (!wasHidden && player.isHiddenInCloud) soundFX.playCloudEnter();

        if (rivalDragon) {
          rivalDragon.isHiddenInCloud = clouds.some(
            (c) => Math.hypot(rivalDragon.x - c.x, rivalDragon.y - c.y) < c.radius * 0.9
          );
          if (rivalDragon.spawnProtection > 0) rivalDragon.spawnProtection = Math.max(0, rivalDragon.spawnProtection - dt);
          if (rivalDragon.eatFlash > 0) rivalDragon.eatFlash = Math.max(0, rivalDragon.eatFlash - dt);

          const nearestElder = seekers.reduce((best, s) =>
            Math.hypot(s.x - rivalDragon.x, s.y - rivalDragon.y) <
            Math.hypot(best.x - rivalDragon.x, best.y - rivalDragon.y)
              ? s
              : best
          );
          const elderDist = Math.hypot(nearestElder.x - rivalDragon.x, nearestElder.y - rivalDragon.y);

          if (elderDist < 220) {
            // Duck to nearest cloud!
            const bestCloud = clouds.reduce((bc, c) =>
              Math.hypot(c.x - rivalDragon.x, c.y - rivalDragon.y) <
              Math.hypot(bc.x - rivalDragon.x, bc.y - rivalDragon.y)
                ? c
                : bc
            );
            rivalDragon.targetAngle = Math.atan2(bestCloud.y - rivalDragon.y, bestCloud.x - rivalDragon.x);
          } else if (loots.length > 0) {
            const targetL = loots.reduce((bl, l) =>
              Math.hypot(l.x - rivalDragon.x, l.y - rivalDragon.y) <
              Math.hypot(bl.x - rivalDragon.x, bl.y - rivalDragon.y)
                ? l
                : bl
            );
            rivalDragon.targetAngle = Math.atan2(targetL.y - rivalDragon.y, targetL.x - rivalDragon.x);
          }
          let rdiff = rivalDragon.targetAngle - rivalDragon.angle;
          while (rdiff > Math.PI) rdiff -= Math.PI * 2;
          while (rdiff < -Math.PI) rdiff += Math.PI * 2;
          rivalDragon.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 5.8 * dt);
          rivalDragon.x = Math.max(40, Math.min(vw - 40, rivalDragon.x + Math.cos(rivalDragon.angle) * 215 * dt));
          rivalDragon.y = Math.max(90, Math.min(vh - 45, rivalDragon.y + Math.sin(rivalDragon.angle) * 215 * dt));
          rivalDragon.wingPhase += dt * 9;
          rivalDragon.tailPhase += dt * 6;
        }

        // Giant Elder Seekers patrol + chase exposed dragons!
        for (const s of seekers) {
          let chaseTarget: Dragon | null = null;
          if (!player.isHiddenInCloud && player.spawnProtection <= 0 && Math.hypot(player.x - s.x, player.y - s.y) < 280) {
            chaseTarget = player;
          } else if (
            rivalDragon &&
            !rivalDragon.isHiddenInCloud &&
            rivalDragon.spawnProtection <= 0 &&
            Math.hypot(rivalDragon.x - s.x, rivalDragon.y - s.y) < 260
          ) {
            chaseTarget = rivalDragon;
          }

          if (chaseTarget) {
            s.targetAngle = Math.atan2(chaseTarget.y - s.y, chaseTarget.x - s.x);
          } else {
            s.targetAngle += (Math.random() - 0.5) * 1.4 * dt;
            if (s.x < 120) s.targetAngle = 0;
            else if (s.x > vw - 120) s.targetAngle = Math.PI;
            else if (s.y < 140) s.targetAngle = Math.PI / 2;
            else if (s.y > vh - 100) s.targetAngle = -Math.PI / 2;
          }

          let sdiff = s.targetAngle - s.angle;
          while (sdiff > Math.PI) sdiff -= Math.PI * 2;
          while (sdiff < -Math.PI) sdiff += Math.PI * 2;
          s.angle += Math.sign(sdiff) * Math.min(Math.abs(sdiff), 2.8 * dt);
          const sSpd = chaseTarget ? 210 : 155;
          s.x = Math.max(70, Math.min(vw - 70, s.x + Math.cos(s.angle) * sSpd * dt));
          s.y = Math.max(100, Math.min(vh - 70, s.y + Math.sin(s.angle) * sSpd * dt));
          s.wingPhase += dt * 7;
          s.tailPhase += dt * 4.5;

          if (!player.isHiddenInCloud && player.spawnProtection <= 0) {
            if (Math.hypot(player.x - s.x, player.y - s.y) < s.radius * 0.72 + player.radius * 0.5) {
              pScore = Math.max(0, pScore - 35);
              player.spawnProtection = 1.8;
              soundFX.playGameOver();
            }
          }
          if (rivalDragon && !rivalDragon.isHiddenInCloud && rivalDragon.spawnProtection <= 0) {
            if (Math.hypot(rivalDragon.x - s.x, rivalDragon.y - s.y) < s.radius * 0.72 + rivalDragon.radius * 0.5) {
              rScore = Math.max(0, rScore - 35);
              rivalDragon.spawnProtection = 1.8;
            }
          }
        }

        // Collect Frost Loot
        for (let i = 0; i < loots.length; i++) {
          const l = loots[i];
          if (Math.hypot(player.x - l.x, player.y - l.y) < player.radius + 16) {
            pScore += l.value;
            player.eatFlash = 0.25;
            soundFX.playGem();
            loots[i] = makeLoot();
          } else if (rivalDragon && Math.hypot(rivalDragon.x - l.x, rivalDragon.y - l.y) < rivalDragon.radius + 16) {
            rScore += l.value;
            rivalDragon.eatFlash = 0.25;
            loots[i] = makeLoot();
          }
        }

        if (now - lastUi > 120) {
          lastUi = now;
          setTimeLeft(Math.ceil(remaining));
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setEvadeCd(player.evadeCooldown ?? 0);
          setIsSafeInCloud(player.isHiddenInCloud);
          const status = !rivalDragon
            ? 'Hiding & Collecting'
            : rivalDragon.isHiddenInCloud
              ? 'Hidden in Cloud'
              : rScore >= pScore
                ? 'Sneaking Lead'
                : 'Chasing Ice Gems';
          setRivalStatus(status);
          if (rivalDragon && onScoreUpdate) {
            onScoreUpdate(pScore, rScore, status);
          }
        }
      }

      // Render Frostpeak Glade
      ctx.save();
      ctx.scale(dpr, dpr);
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, '#0C4A6E');
      bg.addColorStop(1, '#1E3A5F');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      // Frost gems
      for (const l of loots) {
        const bob = Math.sin(elapsed * 3.5 + l.phase) * 3;
        ctx.save();
        ctx.translate(l.x, l.y + bob);
        ctx.fillStyle = l.isStar ? '#FDE047' : '#7DD3FC';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 13);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (rivalDragon && !rivalDragon.isHiddenInCloud) {
        drawCuteDragon(ctx, rivalDragon, elapsed, false, 'neutral');
      }
      if (!player.isHiddenInCloud) {
        drawCuteDragon(ctx, player, elapsed, false, 'self');
      }

      // Fluffy sanctuary clouds drawn above hidden dragons
      for (const c of clouds) {
        ctx.save();
        ctx.translate(c.x, c.y);
        const inside = Math.hypot(player.x - c.x, player.y - c.y) < c.radius * 0.9;
        ctx.strokeStyle = inside ? 'rgba(110, 231, 183, 0.9)' : 'rgba(224, 242, 254, 0.45)';
        ctx.lineWidth = inside ? 3.5 : 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = inside ? 0.46 : 0.92;
        ctx.fillStyle = '#F8FAFC';
        for (const [px, py, pr] of [
          [-26, -8, c.radius * 0.56],
          [24, -6, c.radius * 0.54],
          [0, -16, c.radius * 0.6],
          [-18, 16, c.radius * 0.5],
          [20, 16, c.radius * 0.52],
        ]) {
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (player.isHiddenInCloud) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        drawCuteDragon(ctx, player, elapsed, false, 'self');
        ctx.restore();
      }

      // Giant Elder Seekers fly high ABOVE clouds
      for (const s of seekers) {
        drawCuteDragon(ctx, s, elapsed, false, 'danger');
      }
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
            <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              Cloud Hide &amp; Seek ·{' '}
              <span className={isSafeInCloud ? 'text-emerald-300' : 'text-amber-300'}>
                {isSafeInCloud ? 'Safe Inside Cloud' : 'Open Sky (Watch Out!)'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              WASD fly · Shift boost · Q Evade · F Fire · R Roar · Hide in clouds!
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
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-mono-num text-xl font-bold text-sky-300">{playerScore}</div>
          </div>
          {rival && (
            <div className="border-l border-slate-800 pl-4">
              <div className="text-[11px] text-slate-300 font-semibold truncate max-w-[120px]">
                {rival.name}
              </div>
              <div className="font-mono-num text-xl font-bold text-amber-300">{rivalScore}</div>
              <div className="text-[10px] text-slate-400">{rivalStatus}</div>
            </div>
          )}
        </div>
      </div>

      {finished && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 text-slate-100 text-center shadow-2xl">
            <Trophy className="w-10 h-10 text-amber-300 mx-auto" />
            <h2 className="mt-2 font-display text-2xl font-bold text-sky-300">
              {rival ? (won ? 'You Outsneaked Them!' : `${rival.name} Won Hide & Seek`) : 'Valley Cleared!'}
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
