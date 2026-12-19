import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, ShieldAlert, Trophy } from 'lucide-react';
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

interface ElderBossGameProps {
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

interface BossPulseOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
}

interface BossCoreDrop {
  x: number;
  y: number;
  value: number;
  phase: number;
}

export const ElderBossGame: React.FC<ElderBossGameProps> = ({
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

  const [timeLeft, setTimeLeft] = useState(45);
  const [bossHp, setBossHp] = useState(750);
  const [playerHp, setPlayerHp] = useState(120);
  const [playerScore, setPlayerScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [roarCd, setRoarCd] = useState(0);
  const [evadeCd, setEvadeCd] = useState(0);
  const [rivalStatus, setRivalStatus] = useState('Raiding Boss');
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

    const boss: Dragon = {
      id: 'void-elder-boss',
      name: 'Armored Void Elder',
      isPlayer: false,
      x: vwInit * 0.5,
      y: vhInit * 0.48,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 95,
      radius: 68,
      mass: 2400,
      score: 0,
      palette: DRAGON_PALETTES[3],
      pattern: 'stars',
      cosmetics: { hat: 'hat_crown', accessory: 'acc_cape', trail: 'trail_void' },
      wingPhase: 0,
      tailPhase: 0,
      blinkTimer: 3,
      isBlinking: false,
      stamina: 100,
      isBoosting: false,
      isHiddenInCloud: false,
      cloudId: null,
      spawnProtection: 0,
      eatFlash: 0,
      hp: 750,
      maxHp: 750,
      level: 99,
      titleTag: 'Raid Boss',
    };

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: vwInit * 0.2,
      y: vhInit * 0.55,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 270,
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
      spawnProtection: 1.5,
      eatFlash: 0,
      hp: 120,
      maxHp: 120,
      roarCooldown: 0,
      evadeCooldown: 0,
      evadeTimer: 0,
      flameTrailTimer: 0,
    };

    const rivalDragon: Dragon | null = rival
      ? {
          ...rival,
          x: vwInit * 0.8,
          y: vhInit * 0.55,
          angle: Math.PI,
          targetAngle: Math.PI,
          speed: 245,
          radius: 26,
          score: 0,
          hp: 120,
          maxHp: 120,
          roarCooldown: 3.0,
          evadeCooldown: 2.0,
          evadeTimer: 0,
          flameTrailTimer: 0,
          spawnProtection: 1.5,
          eatFlash: 0,
        }
      : null;

    const orbs: BossPulseOrb[] = [];
    const cores: BossCoreDrop[] = [];
    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    const popups: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    let bossWaveTimer = 1.6;
    let flameStampAccum = 0;
    let rivalFlameAccum = 0;
    let elapsed = 0;
    const duration = 45;
    let isDone = false;
    let pScore = 0;
    let rScore = 0;
    let lastUi = 0;
    let animId = 0;
    let lastTime = performance.now();

    setTimeLeft(duration);
    setBossHp(750);
    setPlayerHp(120);
    setPlayerScore(0);
    setRivalScore(0);
    setRoarCd(0);
    setEvadeCd(0);
    setFinished(false);

    const dropBossCores = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 80 + Math.random() * 140;
        cores.push({
          x: Math.max(70, Math.min(window.innerWidth - 70, cx + Math.cos(a) * d)),
          y: Math.max(110, Math.min(window.innerHeight - 60, cy + Math.sin(a) * d)),
          value: 45,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };
    dropBossCores(vwInit * 0.5, vhInit * 0.48, 5);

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
        const bossSlain = (boss.hp ?? 0) <= 0;

        if (remaining <= 0 || bossSlain) {
          if (bossSlain) pScore += 150;
          isDone = true;
          setTimeLeft(Math.ceil(remaining));
          setBossHp(Math.max(0, Math.round(boss.hp ?? 0)));
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setRivalStatus(bossSlain ? 'Elder Defeated!' : 'Raid Over');
          setFinished(true);
          const won = !rivalDragon || pScore >= rScore;
          const scalesEarned = Math.max(20, Math.round(pScore / 7) + (bossSlain ? 50 : 0) + (rivalDragon && won ? 45 : 10));
          onComplete(scalesEarned, pScore, rScore);
        }

        if ((player.activeEmoteTimer ?? 0) > 0) {
          player.activeEmoteTimer = Math.max(0, (player.activeEmoteTimer ?? 0) - dt);
          if (player.activeEmoteTimer === 0) player.activeEmote = null;
        }
        if ((player.roarCooldown ?? 0) > 0) player.roarCooldown = Math.max(0, (player.roarCooldown ?? 0) - dt);
        if ((player.evadeCooldown ?? 0) > 0) player.evadeCooldown = Math.max(0, (player.evadeCooldown ?? 0) - dt);
        if (player.spawnProtection > 0) player.spawnProtection = Math.max(0, player.spawnProtection - dt);
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);
        player.hp = Math.min(120, (player.hp ?? 120) + 3.5 * dt);

        if (evadeRequestedRef.current) {
          evadeRequestedRef.current = false;
          if ((player.evadeCooldown ?? 0) <= 0) {
            const dangers = [boss, ...orbs, ...(rivalDragon ? [rivalDragon] : [])];
            const eAng = computeRandomOppositeEvadeAngle(player.x, player.y, player.angle, dangers);
            player.evadeCooldown = 2.1;
            player.evadeTimer = 0.25;
            player.evadeAngle = eAng;
            player.angle = eAng;
            player.targetAngle = eAng;
            player.eatFlash = 0.25;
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
              radius: 26,
              maxRadius: blastRange,
              color: '#38BDF8',
              life: 0.65,
              maxLife: 0.65,
              kind: 'roar',
              coneHalf: ROAR_CONE_HALF,
            });
            soundFX.playRoar();
            if ((player.roarCooldown ?? 0) <= 0) {
              player.roarCooldown = 3.2;
              // Hit Void Elder Boss!
              const bDist = Math.hypot(boss.x - player.x, boss.y - player.y);
              let bAngDiff = Math.atan2(boss.y - player.y, boss.x - player.x) - player.angle;
              while (bAngDiff > Math.PI) bAngDiff -= Math.PI * 2;
              while (bAngDiff < -Math.PI) bAngDiff += Math.PI * 2;
              if (bDist <= blastRange + boss.radius && (Math.abs(bAngDiff) <= 0.88 || bDist < 110)) {
                boss.hp = Math.max(0, (boss.hp ?? 750) - 85);
                boss.eatFlash = 0.35;
                pScore += 75;
                dropBossCores(boss.x, boss.y, 2);
                popups.push({ x: boss.x, y: boss.y - 45, text: '-85 BOSS HP! +75', color: '#E879F9', life: 1.1 });
                soundFX.playGem();
              }
              // Steal from rival too
              if (rivalDragon) {
                const rDist = Math.hypot(rivalDragon.x - player.x, rivalDragon.y - player.y);
                let angDiff = Math.atan2(rivalDragon.y - player.y, rivalDragon.x - player.x) - player.angle;
                while (angDiff > Math.PI) angDiff -= Math.PI * 2;
                while (angDiff < -Math.PI) angDiff += Math.PI * 2;
                if (rDist <= blastRange + rivalDragon.radius && (Math.abs(angDiff) <= 0.85 || rDist < 85)) {
                  const stolen = Math.min(rScore, 35);
                  rScore = Math.max(0, rScore - stolen);
                  const gained = Math.max(25, stolen);
                  pScore += gained;
                  rivalDragon.hp = Math.max(0, (rivalDragon.hp ?? 120) - 30);
                  popups.push({ x: rivalDragon.x, y: rivalDragon.y - 24, text: `+${gained} STOLEN!`, color: '#FDE047', life: 1.15 });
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
            const sx = player.x - Math.cos(player.angle) * (player.radius * 0.7);
            const sy = player.y - Math.sin(player.angle) * (player.radius * 0.7);
            scorchMarks.push({
              x: sx,
              y: sy,
              radius: 11 + Math.random() * 5,
              angle: player.angle,
              life: 4.5,
              maxLife: 4.5,
              variant: Math.floor(Math.random() * 4),
            });
            if (Math.hypot(boss.x - sx, boss.y - sy) < boss.radius + 25) {
              boss.hp = Math.max(0, (boss.hp ?? 750) - 18);
              pScore += 16;
            }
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

        // Player Movement
        if ((player.evadeTimer ?? 0) > 0) {
          player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
          const eAng = player.evadeAngle ?? player.angle;
          player.isBoosting = true;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(eAng) * 650 * dt));
          player.y = Math.max(90, Math.min(vh - 40, player.y + Math.sin(eAng) * 650 * dt));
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
          player.angle += Math.sign(diff) * Math.min(Math.abs(diff), 9.0 * dt);
          const boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
          player.isBoosting = boostHeld && moving && player.stamina > 8;
          if (player.isBoosting) player.stamina = Math.max(0, player.stamina - 35 * dt);
          else player.stamina = Math.min(100, player.stamina + 26 * dt);
          const spd = moving ? (player.isBoosting ? 385 : 285) : 0;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(player.angle) * spd * dt));
          player.y = Math.max(90, Math.min(vh - 40, player.y + Math.sin(player.angle) * spd * dt));
        }
        player.wingPhase += dt * 10;
        player.tailPhase += dt * 6;

        // Rival AI with full Bot Parity (Fights Boss + Collects Cores + Roars + Evades + Fires)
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

          const nearOrb = orbs.find((o) => Math.hypot(o.x - rivalDragon.x, o.y - rivalDragon.y) < 105);
          if (nearOrb && (rivalDragon.evadeCooldown ?? 0) <= 0) {
            const eAng = computeRandomOppositeEvadeAngle(rivalDragon.x, rivalDragon.y, rivalDragon.angle, [nearOrb]);
            rivalDragon.evadeCooldown = 4.0;
            rivalDragon.evadeTimer = 0.22;
            rivalDragon.evadeAngle = eAng;
            rivalDragon.activeEmote = '💨';
            rivalDragon.activeEmoteTimer = 1.6;
          }
          if ((rivalDragon.roarCooldown ?? 0) <= 0 && Math.hypot(boss.x - rivalDragon.x, boss.y - rivalDragon.y) < 280) {
            rivalDragon.roarCooldown = 4.5;
            const aim = Math.atan2(boss.y - rivalDragon.y, boss.x - rivalDragon.x);
            rivalDragon.angle = aim;
            rivalDragon.activeEmote = '⚡';
            rivalDragon.activeEmoteTimer = 2.0;
            energyBlasts.push({
              x: rivalDragon.x + Math.cos(aim) * rivalDragon.radius,
              y: rivalDragon.y + Math.sin(aim) * rivalDragon.radius,
              angle: aim,
              radius: 22,
              maxRadius: 270,
              color: '#FDE047',
              life: 0.55,
              maxLife: 0.55,
            });
            boss.hp = Math.max(0, (boss.hp ?? 750) - 55);
            rScore += 55;
            dropBossCores(boss.x, boss.y, 1);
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
            if (cores.length > 0) {
              const best = cores.reduce((b, c) =>
                Math.hypot(c.x - rivalDragon.x, c.y - rivalDragon.y) < Math.hypot(b.x - rivalDragon.x, b.y - rivalDragon.y) ? c : b
              );
              rivalDragon.targetAngle = Math.atan2(best.y - rivalDragon.y, best.x - rivalDragon.x);
            } else {
              rivalDragon.targetAngle = Math.atan2(boss.y - rivalDragon.y, boss.x - rivalDragon.x);
            }
            let rdiff = rivalDragon.targetAngle - rivalDragon.angle;
            while (rdiff > Math.PI) rdiff -= Math.PI * 2;
            while (rdiff < -Math.PI) rdiff += Math.PI * 2;
            rivalDragon.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 6.2 * dt);
            rivalDragon.x = Math.max(40, Math.min(vw - 40, rivalDragon.x + Math.cos(rivalDragon.angle) * 245 * dt));
            rivalDragon.y = Math.max(90, Math.min(vh - 45, rivalDragon.y + Math.sin(rivalDragon.angle) * 245 * dt));
          }
          rivalDragon.wingPhase += dt * 9.5;
          rivalDragon.tailPhase += dt * 6;
        }

        // Boss AI Patrol & Radial Shockwave Orbs
        const orbitAng = elapsed * 0.45;
        boss.targetAngle = Math.atan2(vh * 0.5 + Math.sin(orbitAng) * 140 - boss.y, vw * 0.5 + Math.cos(orbitAng) * 220 - boss.x);
        boss.angle += (boss.targetAngle - boss.angle) * 0.08;
        boss.x += Math.cos(boss.angle) * boss.speed * dt;
        boss.y += Math.sin(boss.angle) * boss.speed * dt;
        boss.wingPhase += dt * 6.5;
        boss.tailPhase += dt * 4.5;
        if (boss.eatFlash > 0) boss.eatFlash = Math.max(0, boss.eatFlash - dt);

        bossWaveTimer -= dt;
        if (bossWaveTimer <= 0) {
          bossWaveTimer = 2.0;
          const burstCount = 8;
          const offset = elapsed;
          for (let k = 0; k < burstCount; k++) {
            const a = offset + (k / burstCount) * Math.PI * 2;
            orbs.push({
              x: boss.x + Math.cos(a) * boss.radius,
              y: boss.y + Math.sin(a) * boss.radius,
              vx: Math.cos(a) * 225,
              vy: Math.sin(a) * 225,
              radius: 13,
              life: 3.6,
            });
          }
        }

        for (let i = orbs.length - 1; i >= 0; i--) {
          const o = orbs[i];
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.life -= dt;
          if (o.life <= 0 || o.x < -30 || o.x > vw + 30 || o.y < 30 || o.y > vh + 30) {
            orbs.splice(i, 1);
            continue;
          }
          if (player.spawnProtection <= 0 && (player.evadeTimer ?? 0) <= 0 && Math.hypot(player.x - o.x, player.y - o.y) < player.radius + o.radius) {
            player.hp = Math.max(0, (player.hp ?? 120) - 18);
            player.spawnProtection = 1.0;
            popups.push({ x: player.x, y: player.y - 24, text: '-18 HP!', color: '#FB7185', life: 0.85 });
            soundFX.playChomp();
            orbs.splice(i, 1);
          }
        }

        // Collect Boss Cores
        for (let i = cores.length - 1; i >= 0; i--) {
          const c = cores[i];
          if (Math.hypot(player.x - c.x, player.y - c.y) < player.radius + 18) {
            pScore += c.value;
            player.eatFlash = 0.28;
            soundFX.playGem();
            cores.splice(i, 1);
            if (cores.length < 3) dropBossCores(boss.x, boss.y, 2);
          } else if (rivalDragon && Math.hypot(rivalDragon.x - c.x, rivalDragon.y - c.y) < rivalDragon.radius + 18) {
            rScore += c.value;
            rivalDragon.eatFlash = 0.28;
            cores.splice(i, 1);
            if (cores.length < 3) dropBossCores(boss.x, boss.y, 2);
          }
        }

        if ((player.hp ?? 120) <= 0) {
          player.hp = 120;
          player.spawnProtection = 2.0;
          pScore = Math.max(0, pScore - 30);
        }

        if (now - lastUi > 110) {
          lastUi = now;
          setTimeLeft(Math.ceil(remaining));
          setBossHp(Math.max(0, Math.round(boss.hp ?? 0)));
          setPlayerHp(Math.round(player.hp ?? 120));
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setRoarCd(player.roarCooldown ?? 0);
          setEvadeCd(player.evadeCooldown ?? 0);
          const status = !rivalDragon ? 'Solo Raid' : rScore >= pScore ? 'Blasting Boss' : 'Grabbing Cores';
          setRivalStatus(status);
          if (rivalDragon && onScoreUpdate) onScoreUpdate(pScore, rScore, status);
        }
      }

      // Render Arcane Raid Arena
      ctx.save();
      ctx.scale(dpr, dpr);
      const bg = ctx.createRadialGradient(vw / 2, vh / 2, 60, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
      bg.addColorStop(0, '#4C1D95');
      bg.addColorStop(1, '#0F172A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      for (const c of cores) {
        const bob = Math.sin(elapsed * 4 + c.phase) * 3;
        ctx.save();
        ctx.translate(c.x, c.y + bob);
        ctx.fillStyle = '#E879F9';
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 15);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const o of orbs) {
        ctx.save();
        ctx.fillStyle = '#F43F5E';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      drawCuteDragon(ctx, boss, elapsed, false, 'danger');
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
  const scalesEarned = Math.max(20, Math.round(playerScore / 7) + (bossHp <= 0 ? 50 : 0) + (rival && won ? 45 : 10));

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
            <div className="text-xs font-semibold text-fuchsia-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              Elder Siege Raid · Boss HP <span className="font-mono-num text-rose-300">{bossHp}/750</span>
            </div>
            <div className="text-[11px] text-slate-400">
              WASD fly · Blast Boss with R Roar &amp; F Fire · Q Evade orbs · Hold E Emotes
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-5 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-2.5 text-slate-100 shadow-lg">
          <div>
            <div className="text-[11px] text-slate-400">Time</div>
            <div className="font-mono-num text-xl font-bold text-amber-300">{timeLeft}s</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">HP</div>
            <div className="font-mono-num text-xl font-bold text-emerald-300">{playerHp}</div>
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
            <div className="text-[11px] text-slate-400">Raid Pts</div>
            <div className="font-mono-num text-xl font-bold text-fuchsia-300">{playerScore}</div>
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
            <h2 className="mt-2 font-display text-2xl font-bold text-fuchsia-300">
              {bossHp <= 0 ? 'Elder Boss Defeated!' : rival ? (won ? 'Top Raid Score!' : `${rival.name} Outscored You!`) : 'Raid Complete!'}
            </h2>
            <p className="mt-1 text-sm text-slate-300 font-mono-num">
              Raid Score: <span className="font-bold text-white">{playerScore}</span>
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
