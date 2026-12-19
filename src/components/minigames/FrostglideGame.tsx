import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Snowflake, Trophy } from 'lucide-react';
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
  DailyChallengeEvent,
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

interface FrostglideGameProps {
  playerName: string;
  playerPalette: DragonPalette;
  playerPattern: DragonPatternId;
  customSprite: HTMLCanvasElement | null;
  customEyesOverlay: boolean;
  playerCosmetics?: EquippedCosmetics;
  playerRadius?: number;
  rival: LobbyAiDragon | null;
  onScoreUpdate?: (playerScore: number, rivalScore: number, rivalStatus: string) => void;
  onChallengeEvent?: (event: DailyChallengeEvent, amount?: number) => void;
  onComplete: (scalesEarned: number, playerScore: number, rivalScore: number) => void;
  onExit: () => void;
}

interface SlalomGate {
  x: number;
  y: number;
  radius: number;
  isBoost: boolean;
  phase: number;
}

interface SnowballHazard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export const FrostglideGame: React.FC<FrostglideGameProps> = ({
  playerName,
  playerPalette,
  playerPattern,
  customSprite,
  customEyesOverlay,
  playerCosmetics,
  playerRadius = 25,
  rival,
  onScoreUpdate,
  onChallengeEvent,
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
  const wheelOpenRef = useRef<boolean>(false);
  const hoveredEmoteRef = useRef<EmoteKind | null>(null);
  const onChallengeEventRef = useRef(onChallengeEvent);
  onChallengeEventRef.current = onChallengeEvent;

  const [timeLeft, setTimeLeft] = useState(36);
  const [playerScore, setPlayerScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [roarCd, setRoarCd] = useState(0);
  const [evadeCd, setEvadeCd] = useState(0);
  const [rivalStatus, setRivalStatus] = useState('Carving Gates');
  const [finished, setFinished] = useState(false);
  const [runId, setRunId] = useState(1);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [hoveredEmote, setHoveredEmote] = useState<EmoteKind | null>(null);

  const queueEmote = useCallback((kind: EmoteKind) => {
    pendingEmoteRef.current = kind;
  }, []);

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
      } else if (e.code === 'KeyR' && !e.repeat) queueEmote('roar');
      else if (e.code === 'KeyF' && !e.repeat) queueEmote('flame');
      else if (e.code === 'KeyQ' && !e.repeat) evadeRequestedRef.current = true;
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vwInit = window.innerWidth;
    const vhInit = window.innerHeight;

    const makeGate = (): SlalomGate => ({
      x: 85 + Math.random() * Math.max(220, window.innerWidth - 170),
      y: 110 + Math.random() * Math.max(220, window.innerHeight - 175),
      radius: 34,
      isBoost: Math.random() < 0.28,
      phase: Math.random() * Math.PI * 2,
    });

    const gates: SlalomGate[] = Array.from({ length: 6 }, makeGate);
    const snowballs: SnowballHazard[] = Array.from({ length: 4 }, (_, i) => ({
      x: 140 + i * 240,
      y: 140 + i * 110,
      vx: (i % 2 === 0 ? 1 : -1) * (175 + i * 20),
      vy: (i % 2 === 0 ? -1 : 1) * (150 + i * 15),
      radius: 22,
    }));

    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    const popups: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    let flameStampAccum = 0;
    let rivalFlameAccum = 0;

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: vwInit * 0.3,
      y: vhInit * 0.5,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 300,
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
      spawnProtection: 1.4,
      eatFlash: 0,
      hp: 100,
      maxHp: 100,
      roarCooldown: 0,
      evadeCooldown: 0,
      evadeTimer: 0,
      flameTrailTimer: 0,
    };

    const rivalDragon: Dragon | null = rival
      ? {
          ...rival,
          x: vwInit * 0.7,
          y: vhInit * 0.5,
          angle: Math.PI,
          targetAngle: Math.PI,
          speed: 255,
          radius: 25,
          score: 0,
          hp: 100,
          maxHp: 100,
          roarCooldown: 3.5,
          evadeCooldown: 2.5,
          evadeTimer: 0,
          flameTrailTimer: 0,
          spawnProtection: 1.4,
          eatFlash: 0,
        }
      : null;

    let elapsed = 0;
    const duration = 36;
    let isDone = false;
    let pScore = 0;
    let rScore = 0;
    let pCombo = 1;
    let pGlideBoost = 0;
    let lastUi = 0;
    let animId = 0;
    let lastTime = performance.now();

    setTimeLeft(duration);
    setPlayerScore(0);
    setRivalScore(0);
    setCombo(1);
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
          setRivalStatus('Slalom Complete');
          setFinished(true);
          const won = !rivalDragon || pScore >= rScore;
          const scalesEarned = Math.max(14, Math.round(pScore / 10) + (rivalDragon && won ? 45 : 12));
          onComplete(scalesEarned, pScore, rScore);
        }

        if (pGlideBoost > 0) pGlideBoost = Math.max(0, pGlideBoost - dt);
        if ((player.activeEmoteTimer ?? 0) > 0) {
          player.activeEmoteTimer = Math.max(0, (player.activeEmoteTimer ?? 0) - dt);
          if (player.activeEmoteTimer === 0) player.activeEmote = null;
        }
        if ((player.roarCooldown ?? 0) > 0) player.roarCooldown = Math.max(0, (player.roarCooldown ?? 0) - dt);
        if ((player.evadeCooldown ?? 0) > 0) player.evadeCooldown = Math.max(0, (player.evadeCooldown ?? 0) - dt);
        if (player.spawnProtection > 0) player.spawnProtection = Math.max(0, player.spawnProtection - dt);
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);

        if (evadeRequestedRef.current) {
          evadeRequestedRef.current = false;
          if ((player.evadeCooldown ?? 0) <= 0) {
            const dangers = [...snowballs, ...(rivalDragon ? [rivalDragon] : [])];
            const eAng = computeRandomOppositeEvadeAngle(player.x, player.y, player.angle, dangers);
            player.evadeCooldown = 2.2;
            player.evadeTimer = 0.25;
            player.evadeAngle = eAng;
            player.angle = eAng;
            player.targetAngle = eAng;
            player.eatFlash = 0.24;
            popups.push({ x: player.x, y: player.y - 24, text: 'EVADE!', color: '#A5F3FC', life: 0.7 });
            soundFX.playEvade();
            onChallengeEventRef.current?.('use_evade', 1);
          }
        }

        if (pendingEmoteRef.current) {
          const kind = pendingEmoteRef.current;
          pendingEmoteRef.current = null;
          const opt = EMOTE_WHEEL_OPTIONS.find((item) => item.id === kind);
          if (opt) {
            player.activeEmote = opt.emoji;
            player.activeEmoteTimer = kind === 'flame' ? 3.8 : 2.6;
            player.eatFlash = 0.28;
          }
          if (kind === 'flame') {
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
            soundFX.playFlame();
            onChallengeEventRef.current?.('flame_cast', 1);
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
            soundFX.playRoar();
            if ((player.roarCooldown ?? 0) <= 0) {
              player.roarCooldown = 4.2;
              if (rivalDragon) {
                const rDist = Math.hypot(rivalDragon.x - player.x, rivalDragon.y - player.y);
                let angDiff = Math.atan2(rivalDragon.y - player.y, rivalDragon.x - player.x) - player.angle;
                while (angDiff > Math.PI) angDiff -= Math.PI * 2;
                while (angDiff < -Math.PI) angDiff += Math.PI * 2;
                if (rDist <= blastRange + rivalDragon.radius && (Math.abs(angDiff) <= 0.85 || rDist < 85)) {
                  const stolen = Math.min(rScore, 45);
                  rScore = Math.max(0, rScore - stolen);
                  const gained = Math.max(25, stolen);
                  pScore += gained;
                  rivalDragon.x = Math.max(40, Math.min(vw - 40, rivalDragon.x + Math.cos(player.angle) * 72));
                  rivalDragon.y = Math.max(95, Math.min(vh - 45, rivalDragon.y + Math.sin(player.angle) * 72));
                  popups.push({ x: rivalDragon.x, y: rivalDragon.y - 24, text: `+${gained} STOLEN!`, color: '#FDE047', life: 1.2 });
                  soundFX.playSteal();
                  onChallengeEventRef.current?.('roar_steal', 1);
                }
              }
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
              x: player.x - Math.cos(player.angle) * (player.radius * 0.7),
              y: player.y - Math.sin(player.angle) * (player.radius * 0.7),
              radius: 10 + Math.random() * 5,
              angle: player.angle,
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
        for (let i = popups.length - 1; i >= 0; i--) {
          popups[i].y -= 30 * dt;
          popups[i].life -= dt;
          if (popups[i].life <= 0) popups.splice(i, 1);
        }

        // Player Movement (icy high-glide momentum!)
        if ((player.evadeTimer ?? 0) > 0) {
          player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
          const eAng = player.evadeAngle ?? player.angle;
          player.isBoosting = true;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(eAng) * 660 * dt));
          player.y = Math.max(90, Math.min(vh - 40, player.y + Math.sin(eAng) * 660 * dt));
        } else {
          const keys = keysRef.current;
          let kx = 0;
          let ky = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;

          const moving = kx !== 0 || ky !== 0;
          if (moving) player.targetAngle = Math.atan2(ky, kx);
          let diff = player.targetAngle - player.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          player.angle += Math.sign(diff) * Math.min(Math.abs(diff), 8.2 * dt);

          const boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
          player.isBoosting = (boostHeld && moving && player.stamina > 8) || pGlideBoost > 0;
          if (boostHeld && moving) player.stamina = Math.max(0, player.stamina - 32 * dt);
          else player.stamina = Math.min(100, player.stamina + 26 * dt);

          const targetSpd = moving || pGlideBoost > 0 ? (player.isBoosting ? 425 : 315) : 0;
          player.speed += (targetSpd - player.speed) * (1 - Math.exp(-6.5 * dt));
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(player.angle) * player.speed * dt));
          player.y = Math.max(90, Math.min(vh - 40, player.y + Math.sin(player.angle) * player.speed * dt));
        }
        player.wingPhase += dt * 11;
        player.tailPhase += dt * 7;

        // Rival AI with full Bot Parity
        if (rivalDragon) {
          if ((rivalDragon.roarCooldown ?? 0) > 0) rivalDragon.roarCooldown = Math.max(0, (rivalDragon.roarCooldown ?? 0) - dt);
          if ((rivalDragon.evadeCooldown ?? 0) > 0) rivalDragon.evadeCooldown = Math.max(0, (rivalDragon.evadeCooldown ?? 0) - dt);
          if ((rivalDragon.activeEmoteTimer ?? 0) > 0) {
            rivalDragon.activeEmoteTimer = Math.max(0, (rivalDragon.activeEmoteTimer ?? 0) - dt);
            if (rivalDragon.activeEmoteTimer === 0) rivalDragon.activeEmote = null;
          }
          if ((rivalDragon.flameTrailTimer ?? 0) > 0) {
            rivalDragon.flameTrailTimer = Math.max(0, (rivalDragon.flameTrailTimer ?? 0) - dt);
            rivalFlameAccum += dt;
            if (rivalFlameAccum >= 0.09) {
              rivalFlameAccum = 0;
              scorchMarks.push({
                x: rivalDragon.x - Math.cos(rivalDragon.angle) * (rivalDragon.radius * 0.7),
                y: rivalDragon.y - Math.sin(rivalDragon.angle) * (rivalDragon.radius * 0.7),
                radius: 9,
                angle: rivalDragon.angle,
                life: 4.5,
                maxLife: 4.5,
                variant: 2,
              });
            }
          }
          if (rivalDragon.spawnProtection > 0) rivalDragon.spawnProtection = Math.max(0, rivalDragon.spawnProtection - dt);
          if (rivalDragon.eatFlash > 0) rivalDragon.eatFlash = Math.max(0, rivalDragon.eatFlash - dt);

          const nearBall = snowballs.find((b) => Math.hypot(b.x - rivalDragon.x, b.y - rivalDragon.y) < 115);
          if (nearBall && (rivalDragon.evadeCooldown ?? 0) <= 0) {
            const eAng = computeRandomOppositeEvadeAngle(rivalDragon.x, rivalDragon.y, rivalDragon.angle, [nearBall]);
            rivalDragon.evadeCooldown = 4.2;
            rivalDragon.evadeTimer = 0.22;
            rivalDragon.evadeAngle = eAng;
            rivalDragon.activeEmote = '💨';
            rivalDragon.activeEmoteTimer = 1.6;
          }
          if ((rivalDragon.roarCooldown ?? 0) <= 0 && Math.hypot(player.x - rivalDragon.x, player.y - rivalDragon.y) < 250 && Math.random() < 0.035) {
            rivalDragon.roarCooldown = 7.5;
            const aim = Math.atan2(player.y - rivalDragon.y, player.x - rivalDragon.x);
            rivalDragon.angle = aim;
            rivalDragon.activeEmote = '⚡';
            rivalDragon.activeEmoteTimer = 2.0;
            energyBlasts.push({
              x: rivalDragon.x + Math.cos(aim) * rivalDragon.radius,
              y: rivalDragon.y + Math.sin(aim) * rivalDragon.radius,
              angle: aim,
              radius: 22,
              maxRadius: 270,
              color: '#FB7185',
              life: 0.55,
              maxLife: 0.55,
            });
            if (player.spawnProtection <= 0 && (player.evadeTimer ?? 0) <= 0 && Math.hypot(player.x - rivalDragon.x, player.y - rivalDragon.y) < 260) {
              const stolen = Math.min(pScore, 24);
              pScore = Math.max(0, pScore - stolen);
              rScore += Math.max(20, stolen);
              popups.push({ x: player.x, y: player.y - 24, text: `${rivalDragon.name} ROAR!`, color: '#FB7185', life: 1.0 });
            }
          } else if ((rivalDragon.flameTrailTimer ?? 0) <= 0 && Math.random() < 0.008) {
            rivalDragon.flameTrailTimer = 2.8;
            rivalDragon.activeEmote = '🔥';
            rivalDragon.activeEmoteTimer = 2.8;
          }

          if ((rivalDragon.evadeTimer ?? 0) > 0) {
            rivalDragon.evadeTimer = Math.max(0, (rivalDragon.evadeTimer ?? 0) - dt);
            const eAng = rivalDragon.evadeAngle ?? rivalDragon.angle;
            rivalDragon.x = Math.max(40, Math.min(vw - 40, rivalDragon.x + Math.cos(eAng) * 590 * dt));
            rivalDragon.y = Math.max(90, Math.min(vh - 45, rivalDragon.y + Math.sin(eAng) * 590 * dt));
          } else {
            const targetG = gates.reduce((b, g) =>
              Math.hypot(g.x - rivalDragon.x, g.y - rivalDragon.y) < Math.hypot(b.x - rivalDragon.x, b.y - rivalDragon.y) ? g : b
            );
            rivalDragon.targetAngle = Math.atan2(targetG.y - rivalDragon.y, targetG.x - rivalDragon.x);
            let rdiff = rivalDragon.targetAngle - rivalDragon.angle;
            while (rdiff > Math.PI) rdiff -= Math.PI * 2;
            while (rdiff < -Math.PI) rdiff += Math.PI * 2;
            rivalDragon.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 6.2 * dt);
            const rSpd = targetG.isBoost ? 315 : 265;
            rivalDragon.x = Math.max(40, Math.min(vw - 40, rivalDragon.x + Math.cos(rivalDragon.angle) * rSpd * dt));
            rivalDragon.y = Math.max(90, Math.min(vh - 45, rivalDragon.y + Math.sin(rivalDragon.angle) * rSpd * dt));
          }
          rivalDragon.wingPhase += dt * 9.5;
          rivalDragon.tailPhase += dt * 6;
        }

        // Gate Captures
        for (let i = 0; i < gates.length; i++) {
          const g = gates[i];
          if (Math.hypot(player.x - g.x, player.y - g.y) < g.radius + player.radius * 0.55) {
            const pts = (g.isBoost ? 40 : 25) + pCombo * 5;
            pScore += pts;
            pCombo = Math.min(8, pCombo + 1);
            if (g.isBoost) pGlideBoost = 1.6;
            player.eatFlash = 0.25;
            soundFX.playGem();
            popups.push({ x: g.x, y: g.y - 20, text: `+${pts} (${pCombo}x)`, color: '#67E8F9', life: 0.9 });
            gates[i] = makeGate();
          } else if (rivalDragon && Math.hypot(rivalDragon.x - g.x, rivalDragon.y - g.y) < g.radius + rivalDragon.radius * 0.55) {
            rScore += g.isBoost ? 45 : 30;
            rivalDragon.eatFlash = 0.25;
            gates[i] = makeGate();
          }
        }

        // Snowballs
        for (const b of snowballs) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < 40 || b.x > vw - 40) b.vx *= -1;
          if (b.y < 100 || b.y > vh - 40) b.vy *= -1;
          b.x = Math.max(40, Math.min(vw - 40, b.x));
          b.y = Math.max(100, Math.min(vh - 40, b.y));

          if (player.spawnProtection <= 0 && (player.evadeTimer ?? 0) <= 0 && Math.hypot(player.x - b.x, player.y - b.y) < b.radius + player.radius * 0.65) {
            pCombo = 1;
            pScore = Math.max(0, pScore - 20);
            player.spawnProtection = 1.4;
            popups.push({ x: player.x, y: player.y - 24, text: 'SNOWBALL! COMBO RESET', color: '#FB7185', life: 0.9 });
            soundFX.playChomp();
          }
        }

        if (now - lastUi > 120) {
          lastUi = now;
          setTimeLeft(Math.ceil(remaining));
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setCombo(pCombo);
          setRoarCd(player.roarCooldown ?? 0);
          setEvadeCd(player.evadeCooldown ?? 0);
          const status = !rivalDragon ? 'Solo Slalom' : rScore >= pScore ? 'Carving Ahead' : 'Chasing Gates';
          setRivalStatus(status);
          if (rivalDragon && onScoreUpdate) onScoreUpdate(pScore, rScore, status);
        }
      }

      // Render Glacial Arena
      ctx.save();
      ctx.scale(dpr, dpr);
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, '#0E7490');
      bg.addColorStop(1, '#1E3A5F');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      for (const g of gates) {
        const pulse = 1 + Math.sin(elapsed * 5 + g.phase) * 0.08;
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.strokeStyle = g.isBoost ? '#FDE047' : '#67E8F9';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, g.radius * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = g.isBoost ? 'rgba(253, 224, 71, 0.22)' : 'rgba(103, 232, 249, 0.16)';
        ctx.fill();
        ctx.restore();
      }

      for (const b of snowballs) {
        ctx.save();
        ctx.fillStyle = '#F1F5F9';
        ctx.strokeStyle = '#93C5FD';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (rivalDragon) drawCuteDragon(ctx, rivalDragon, elapsed, false, 'neutral');
      drawCuteDragon(ctx, player, elapsed, false, 'self');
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
  }, [runId, playerName, playerPalette, playerPattern, customSprite, customEyesOverlay, playerCosmetics, playerRadius, rival, onComplete, onScoreUpdate]);

  const won = !rival || playerScore >= rivalScore;
  const scalesEarned = Math.max(14, Math.round(playerScore / 10) + (rival && won ? 45 : 12));

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      <canvas ref={canvasRef} className="block w-full h-full touch-none cursor-crosshair" />

      <div className="fixed top-4 left-4 right-4 z-10 flex items-center justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-2.5 text-slate-100 shadow-lg">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Courtyard
          </button>
          <div>
            <div className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <Snowflake className="w-3.5 h-3.5" />
              Frostglide Slalom · <span className="font-mono-num text-amber-300">{combo}x Combo</span>
            </div>
            <div className="text-[11px] text-slate-400">
              WASD glide · Thread cyan/gold gates · R Roar Steal · F Fire · Q Evade · Hold E Emotes
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-5 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-2.5 text-slate-100 shadow-lg">
          <div>
            <div className="text-[11px] text-slate-400">Time</div>
            <div className="font-mono-num text-xl font-bold text-amber-300">{timeLeft}s</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Roar [R]</div>
            <div className={`font-mono-num text-sm font-bold ${roarCd <= 0 ? 'text-sky-300' : 'text-slate-400'}`}>
              {roarCd <= 0 ? 'Ready' : `${Math.ceil(roarCd)}s`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Evade [Q]</div>
            <div className={`font-mono-num text-sm font-bold ${evadeCd <= 0 ? 'text-cyan-300' : 'text-slate-400'}`}>
              {evadeCd <= 0 ? 'Ready' : `${Math.ceil(evadeCd)}s`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300">{playerScore}</div>
          </div>
          {rival && (
            <div className="border-l border-slate-800 pl-4">
              <div className="text-[11px] text-slate-300 font-semibold truncate max-w-[120px]">{rival.name}</div>
              <div className="font-mono-num text-xl font-bold text-amber-300">{rivalScore}</div>
              <div className="text-[10px] text-slate-400">{rivalStatus}</div>
            </div>
          )}
        </div>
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
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 text-slate-100 text-center shadow-2xl">
            <Trophy className="w-10 h-10 text-amber-300 mx-auto" />
            <h2 className="mt-2 font-display text-2xl font-bold text-cyan-300">
              {rival ? (won ? 'Frostpeak Champion!' : `${rival.name} Glided Faster!`) : 'Slalom Complete!'}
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
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex-1 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm cursor-pointer whitespace-nowrap"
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
