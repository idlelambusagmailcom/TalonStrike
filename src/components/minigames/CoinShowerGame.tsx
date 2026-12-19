import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import {
  EMOTE_WHEEL_OPTIONS,
  EmojiWheel,
  EmoteKind,
  getEmoteFromCursorOffset,
} from '../EmojiWheel';

interface CoinShowerGameProps {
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

interface FallingDrop {
  x: number;
  y: number;
  vy: number;
  kind: 'coin' | 'gem' | 'spark';
  radius: number;
}

export const CoinShowerGame: React.FC<CoinShowerGameProps> = ({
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
  const pointerScreenRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 400,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 300,
  });
  const pendingEmoteRef = useRef<EmoteKind | null>(null);
  const evadeRequestedRef = useRef<boolean>(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [hoveredEmote, setHoveredEmote] = useState<EmoteKind | null>(null);
  const wheelOpenRef = useRef(false);
  wheelOpenRef.current = wheelOpen;
  const hoveredEmoteRef = useRef<EmoteKind | null>(null);
  hoveredEmoteRef.current = hoveredEmote;

  const [timeLeft, setTimeLeft] = useState(30);
  const [playerScore, setPlayerScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [playerHp, setPlayerHp] = useState(100);
  const [roarCd, setRoarCd] = useState(0);
  const [evadeCd, setEvadeCd] = useState(0);
  const [rivalStatus, setRivalStatus] = useState('Catching Loot');
  const [finished, setFinished] = useState(false);
  const [runId, setRunId] = useState(1);

  const queueEmote = useCallback((kind: EmoteKind) => {
    pendingEmoteRef.current = kind;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: window.innerWidth * 0.45,
      y: window.innerHeight * 0.65,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      targetAngle: -Math.PI / 2,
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
      isHiddenInCloud: false,
      cloudId: null,
      spawnProtection: 0,
      eatFlash: 0,
      hp: 100,
      maxHp: 100,
      flameTrailTimer: 0,
      roarCooldown: 0,
      evadeCooldown: 0,
      evadeTimer: 0,
    };

    const rivalDragon: Dragon | null = rival
      ? {
          ...rival,
          x: window.innerWidth * 0.58,
          y: window.innerHeight * 0.65,
          angle: -Math.PI / 2,
          targetAngle: -Math.PI / 2,
          speed: 220,
          radius: 26,
          score: 0,
          eatFlash: 0,
          hp: 100,
          maxHp: 100,
        }
      : null;

    const drops: FallingDrop[] = [];
    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    const popups: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    let flameStampAccum = 0;
    let spawnTimer = 0;
    let elapsed = 0;
    const duration = 30;
    let isDone = false;
    let pScore = 0;
    let rScore = 0;
    let stunTimer = 0;
    let rivalStunTimer = 0;
    let lastUi = 0;
    let animId = 0;
    let lastTime = performance.now();

    setTimeLeft(duration);
    setPlayerScore(0);
    setRivalScore(0);
    setPlayerHp(100);
    setRoarCd(0);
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
          setRivalStatus('Match Finished');
          setFinished(true);
          const won = !rivalDragon || pScore >= rScore;
          const coinsEarned = Math.max(10, Math.round(pScore * 0.35) + (rivalDragon && won ? 40 : 0));
          onComplete(coinsEarned, pScore, rScore);
        }

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = 0.24;
          const roll = Math.random();
          const kind: FallingDrop['kind'] = roll > 0.84 ? 'spark' : roll > 0.62 ? 'gem' : 'coin';
          drops.push({
            x: 70 + Math.random() * Math.max(100, vw - 140),
            y: -24,
            vy: kind === 'spark' ? 235 + Math.random() * 90 : 165 + Math.random() * 95,
            kind,
            radius: kind === 'coin' ? 12 : kind === 'gem' ? 15 : 16,
          });
        }

        if (stunTimer > 0) stunTimer = Math.max(0, stunTimer - dt);
        if (rivalStunTimer > 0) rivalStunTimer = Math.max(0, rivalStunTimer - dt);

        if ((player.activeEmoteTimer ?? 0) > 0) {
          player.activeEmoteTimer = Math.max(0, (player.activeEmoteTimer ?? 0) - dt);
          if (player.activeEmoteTimer === 0) player.activeEmote = null;
        }
        if ((player.roarCooldown ?? 0) > 0) {
          player.roarCooldown = Math.max(0, (player.roarCooldown ?? 0) - dt);
        }
        if ((player.evadeCooldown ?? 0) > 0) {
          player.evadeCooldown = Math.max(0, (player.evadeCooldown ?? 0) - dt);
        }
        player.hp = Math.min(100, (player.hp ?? 100) + 2.5 * dt);
        if (rivalDragon) {
          rivalDragon.hp = Math.min(100, (rivalDragon.hp ?? 100) + 2 * dt);
        }

        if (evadeRequestedRef.current) {
          evadeRequestedRef.current = false;
          if ((player.evadeCooldown ?? 0) <= 0) {
            const evadeTargets = rivalDragon ? [rivalDragon] : drops.filter((d) => d.kind === 'spark');
            const eAng = computeRandomOppositeEvadeAngle(
              player.x,
              player.y,
              player.angle,
              evadeTargets
            );
            player.evadeCooldown = 2.4;
            player.evadeTimer = 0.24;
            player.evadeAngle = eAng;
            player.angle = eAng;
            player.targetAngle = eAng;
            player.eatFlash = 0.22;
            popups.push({ x: player.x, y: player.y - 24, text: 'EVADE!', color: '#A5F3FC', life: 0.75 });
            soundFX.playEvade();
          }
        }

        if (pendingEmoteRef.current) {
          const kind = pendingEmoteRef.current;
          pendingEmoteRef.current = null;
          const opt = EMOTE_WHEEL_OPTIONS.find((item) => item.id === kind);
          if (opt) {
            player.activeEmote = opt.emoji;
            player.activeEmoteTimer = kind === 'flame' ? 4.0 : 2.8;
            player.eatFlash = 0.28;
          }
          if (kind === 'flame') {
            player.flameTrailTimer = 4.0;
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
          } else if (kind === 'roar') {
            const origin = getRoarOrigin(player);
            const blastRange = getRoarRange(player.radius);
            energyBlasts.push({
              x: origin.x,
              y: origin.y,
              angle: player.angle,
              radius: 24,
              maxRadius: blastRange,
              color: '#38BDF8',
              life: 0.65,
              maxLife: 0.65,
              kind: 'roar',
              coneHalf: ROAR_CONE_HALF,
            });
            if ((player.roarCooldown ?? 0) <= 0) {
              player.roarCooldown = 4.5;
              soundFX.playRoar();
              if (rivalDragon) {
                const rdx = rivalDragon.x - player.x;
                const rdy = rivalDragon.y - player.y;
                const rDist = Math.hypot(rdx, rdy);
                let angDiff = Math.atan2(rdy, rdx) - player.angle;
                while (angDiff > Math.PI) angDiff -= Math.PI * 2;
                while (angDiff < -Math.PI) angDiff += Math.PI * 2;
                if (rDist <= blastRange + rivalDragon.radius && (Math.abs(angDiff) <= 0.82 || rDist < 85)) {
                  rivalDragon.hp = Math.max(0, (rivalDragon.hp ?? 100) - 34);
                  rivalDragon.eatFlash = 0.35;
                  rivalDragon.x = Math.max(36, Math.min(vw - 36, rivalDragon.x + Math.cos(player.angle) * 65));
                  rivalDragon.y = Math.max(85, Math.min(vh - 36, rivalDragon.y + Math.sin(player.angle) * 65));
                  const stolen = Math.min(rScore, 35);
                  rScore = Math.max(0, rScore - stolen);
                  const gained = Math.max(20, stolen);
                  pScore += gained;
                  if ((rivalDragon.hp ?? 1) <= 0) {
                    rivalStunTimer = 2.2;
                    rivalDragon.hp = 100;
                  }
                  popups.push({
                    x: rivalDragon.x,
                    y: rivalDragon.y - 24,
                    text: `-34 HP · +${gained} STOLEN!`,
                    color: '#FDE047',
                    life: 1.25,
                  });
                  soundFX.playSteal();
                }
              }
            } else {
              soundFX.playRoar();
            }
          } else {
            soundFX.playEmote();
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
            if (scorchMarks.length > 100) scorchMarks.shift();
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
        for (let i = popups.length - 1; i >= 0; i--) {
          popups[i].y -= 32 * dt;
          popups[i].life -= dt;
          if (popups[i].life <= 0) popups.splice(i, 1);
        }

        // Player WASD / Arrow movement + Q Evade burst
        if ((player.evadeTimer ?? 0) > 0) {
          player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
          const eAng = player.evadeAngle ?? player.angle;
          player.angle = eAng;
          player.targetAngle = eAng;
          player.isBoosting = true;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(eAng) * 640 * dt));
          player.y = Math.max(85, Math.min(vh - 36, player.y + Math.sin(eAng) * 640 * dt));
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
          player.angle += Math.sign(diff) * Math.min(Math.abs(diff), 9.0 * dt);

          const boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
          player.isBoosting = boostHeld && isMoving && stunTimer <= 0;
          const spd = !isMoving ? 0 : stunTimer > 0 ? 115 : player.isBoosting ? 385 : 295;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(player.angle) * spd * dt));
          player.y = Math.max(85, Math.min(vh - 36, player.y + Math.sin(player.angle) * spd * dt));
        }
        player.wingPhase += dt * 10;
        player.tailPhase += dt * 6.5;
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);

        // Rival AI chases best nearby coin/gem
        if (rivalDragon) {
          let targetDrop: FallingDrop | null = null;
          let bestDist = Infinity;
          for (const dr of drops) {
            if (dr.kind === 'spark') continue;
            const d = Math.hypot(dr.x - rivalDragon.x, dr.y - rivalDragon.y);
            if (d < bestDist) {
              bestDist = d;
              targetDrop = dr;
            }
          }
          if (targetDrop) {
            rivalDragon.targetAngle = Math.atan2(targetDrop.y - rivalDragon.y, targetDrop.x - rivalDragon.x);
          }
          let rdiff = rivalDragon.targetAngle - rivalDragon.angle;
          while (rdiff > Math.PI) rdiff -= Math.PI * 2;
          while (rdiff < -Math.PI) rdiff += Math.PI * 2;
          rivalDragon.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 6 * dt);
          const rMoveSpd = rivalStunTimer > 0 ? 80 : 235;
          rivalDragon.x = Math.max(36, Math.min(vw - 36, rivalDragon.x + Math.cos(rivalDragon.angle) * rMoveSpd * dt));
          rivalDragon.y = Math.max(85, Math.min(vh - 36, rivalDragon.y + Math.sin(rivalDragon.angle) * rMoveSpd * dt));
          rivalDragon.wingPhase += dt * 9.5;
          rivalDragon.tailPhase += dt * 6;
          if (rivalDragon.eatFlash > 0) rivalDragon.eatFlash = Math.max(0, rivalDragon.eatFlash - dt);
        }

        // Update drops & collisions
        for (let i = drops.length - 1; i >= 0; i--) {
          const dr = drops[i];
          dr.y += dr.vy * dt;
          if (dr.y > vh + 40) {
            drops.splice(i, 1);
            continue;
          }

          if (Math.hypot(player.x - dr.x, player.y - dr.y) < player.radius + dr.radius) {
            if (dr.kind === 'spark') {
              stunTimer = 0.7;
              player.hp = Math.max(0, (player.hp ?? 100) - 20);
              if (player.hp <= 0) {
                player.hp = 100;
                stunTimer = 1.6;
              }
              pScore = Math.max(0, pScore - 15);
              soundFX.playChomp();
            } else {
              pScore += dr.kind === 'gem' ? 30 : 10;
              player.eatFlash = 0.22;
              if (dr.kind === 'gem') soundFX.playGem();
              else soundFX.playCoin();
            }
            drops.splice(i, 1);
            continue;
          }

          if (
            rivalDragon &&
            dr.kind !== 'spark' &&
            Math.hypot(rivalDragon.x - dr.x, rivalDragon.y - dr.y) < rivalDragon.radius + dr.radius
          ) {
            rScore += dr.kind === 'gem' ? 30 : 10;
            rivalDragon.eatFlash = 0.2;
            drops.splice(i, 1);
          }
        }

        if (now - lastUi > 140) {
          lastUi = now;
          setTimeLeft(Math.ceil(remaining));
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setPlayerHp(Math.round(player.hp ?? 100));
          setRoarCd(player.roarCooldown ?? 0);
          setEvadeCd(player.evadeCooldown ?? 0);
          const status = !rivalDragon
            ? 'Solo Haul'
            : rScore > pScore
              ? `Ahead (+${rScore - pScore})`
              : rScore === pScore
                ? 'Tied · Snatching'
                : `Behind (-${pScore - rScore})`;
          setRivalStatus(status);
          if (rivalDragon && onScoreUpdate) {
            onScoreUpdate(pScore, rScore, status);
          }
        }
      }

      // Draw Treasury Courtyard
      ctx.save();
      ctx.scale(dpr, dpr);
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, '#1E293B');
      bg.addColorStop(1, '#334155');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      // Floor courtyard border
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fillRect(0, vh - 90, vw, 90);

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      for (const dr of drops) {
        ctx.save();
        ctx.translate(dr.x, dr.y);
        if (dr.kind === 'coin') {
          ctx.fillStyle = '#FBBF24';
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, dr.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (dr.kind === 'gem') {
          ctx.fillStyle = '#38BDF8';
          ctx.strokeStyle = '#0369A1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -dr.radius);
          ctx.lineTo(dr.radius * 0.8, 0);
          ctx.lineTo(0, dr.radius);
          ctx.lineTo(-dr.radius * 0.8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Storm spark hazard
          ctx.fillStyle = '#A855F7';
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, dr.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      if (rivalDragon) drawCuteDragon(ctx, rivalDragon, elapsed, false, 'neutral');
      if (stunTimer > 0) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        drawCuteDragon(ctx, player, elapsed, false, 'self');
        ctx.restore();
      } else {
        drawCuteDragon(ctx, player, elapsed, false, 'self');
      }
      if (energyBlasts.length > 0) drawEnergyBlasts(ctx, energyBlasts);
      for (const pop of popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life));
        ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.lineWidth = 3.5;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      ctx.restore();
      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [runId, playerName, playerPalette, playerPattern, customSprite, customEyesOverlay, playerCosmetics, rival, onScoreUpdate, onComplete]);

  useEffect(() => {
    const updateHovered = (cx: number, cy: number) => {
      const pick = getEmoteFromCursorOffset(cx - window.innerWidth / 2, cy - window.innerHeight / 2);
      hoveredEmoteRef.current = pick;
      setHoveredEmote(pick);
    };
    const onPointerMove = (e: PointerEvent) => {
      pointerScreenRef.current = { x: e.clientX, y: e.clientY };
      if (wheelOpenRef.current) updateHovered(e.clientX, e.clientY);
    };
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') e.preventDefault();
      keysRef.current.add(e.code);
      if (e.code === 'KeyE' && !e.repeat && !wheelOpenRef.current) {
        wheelOpenRef.current = true;
        setWheelOpen(true);
        updateHovered(pointerScreenRef.current.x, pointerScreenRef.current.y);
      } else if (e.code === 'KeyR' && !e.repeat) {
        queueEmote('roar');
      } else if (e.code === 'KeyF' && !e.repeat) {
        queueEmote('flame');
      } else if (e.code === 'KeyQ' && !e.repeat) {
        evadeRequestedRef.current = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      if (e.code === 'KeyE' && wheelOpenRef.current) {
        const chosen = hoveredEmoteRef.current;
        wheelOpenRef.current = false;
        setWheelOpen(false);
        setHoveredEmote(null);
        hoveredEmoteRef.current = null;
        if (chosen) queueEmote(chosen);
      }
    };
    const blur = () => {
      keysRef.current.clear();
      if (wheelOpenRef.current) {
        wheelOpenRef.current = false;
        setWheelOpen(false);
        setHoveredEmote(null);
        hoveredEmoteRef.current = null;
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [queueEmote]);

  const wonMatch = !rival || playerScore >= rivalScore;
  const coinsEarned = Math.max(10, Math.round(playerScore * 0.35) + (rival && wonMatch ? 40 : 0));

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      <div className="fixed top-4 left-4 right-4 z-10 flex items-start justify-between pointer-events-none">
        <div className="pointer-events-auto bg-slate-950/80 backdrop-blur-md border border-slate-700 rounded-xl px-4 py-3 text-slate-100 flex items-center gap-5">
          <div>
            <div className="text-[11px] text-slate-400">Coin Shower · R Roar · F Fire · Q Evade</div>
            <div className="font-mono-num text-2xl font-bold text-amber-300">{timeLeft}s</div>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <div className="text-[11px] text-slate-400">HP</div>
            <div className="font-mono-num text-2xl font-bold text-emerald-300">{playerHp}</div>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <div className="text-[11px] text-slate-400">Roar [R]</div>
            <div className={`font-mono-num text-sm font-bold ${roarCd <= 0 ? 'text-sky-300' : 'text-slate-400'}`}>
              {roarCd <= 0 ? 'Ready' : `${Math.ceil(roarCd)}s`}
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
            <div className="text-[11px] text-slate-400">Your Haul</div>
            <div className="font-mono-num text-2xl font-bold text-emerald-300">{playerScore}</div>
          </div>
          {rival && (
            <>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <div className="text-[11px] text-slate-400">
                  {rival.name} · <span className="text-amber-300">{rivalStatus}</span>
                </div>
                <div className="font-mono-num text-2xl font-bold text-rose-300">{rivalScore}</div>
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

      <EmojiWheel
        open={wheelOpen}
        hoveredEmote={hoveredEmote}
        onSelectEmote={(kind) => {
          wheelOpenRef.current = false;
          setWheelOpen(false);
          setHoveredEmote(null);
          hoveredEmoteRef.current = null;
          queueEmote(kind);
        }}
      />

      {finished && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center text-slate-100 shadow-2xl">
            <Trophy className="w-10 h-10 text-amber-300 mx-auto" />
            <h2 className="mt-2 font-display text-2xl font-bold text-amber-300">
              {rival
                ? wonMatch
                  ? `You Out-Snatched ${rival.name}!`
                  : `${rival.name} Grabbed More!`
                : 'Shower Complete!'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Haul score: <span className="font-mono-num font-bold text-emerald-300">{playerScore}</span>
              {rival && (
                <span> · {rival.name}: <span className="font-mono-num font-bold text-rose-300">{rivalScore}</span></span>
              )}
            </p>
            <div className="mt-4 bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-xs text-slate-400">Scales Earned</div>
              <div className="font-mono-num text-2xl font-bold text-emerald-300">
                +{coinsEarned}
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
