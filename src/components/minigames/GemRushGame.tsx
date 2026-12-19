import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Gem, RotateCcw, Trophy } from 'lucide-react';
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

interface GemRushGameProps {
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

interface ArcaneCrystal {
  x: number;
  y: number;
  value: number;
  isRoyal: boolean;
  phase: number;
}

interface RuneWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export const GemRushGame: React.FC<GemRushGameProps> = ({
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

  const [timeLeft, setTimeLeft] = useState(40);
  const [playerScore, setPlayerScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [playerHp, setPlayerHp] = useState(100);
  const [roarCd, setRoarCd] = useState(0);
  const [evadeCd, setEvadeCd] = useState(0);
  const [carryingValue, setCarryingValue] = useState<number>(0);
  const [rivalStatus, setRivalStatus] = useState('Hunting Crystals');
  const [finished, setFinished] = useState(false);
  const [runId, setRunId] = useState(1);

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
    const onKeyDown = (e: KeyboardEvent) => {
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
    const onKeyUp = (e: KeyboardEvent) => {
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
    const onBlur = () => {
      keysRef.current.clear();
      if (wheelOpenRef.current) {
        wheelOpenRef.current = false;
        setWheelOpen(false);
        setHoveredEmote(null);
        hoveredEmoteRef.current = null;
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [queueEmote]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vwInit = window.innerWidth;
    const vhInit = window.innerHeight;
    const shrineX = () => window.innerWidth * 0.5;
    const shrineY = () => window.innerHeight * 0.52;

    const makeCrystal = (): ArcaneCrystal => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const angle = Math.random() * Math.PI * 2;
      const distX = Math.max(150, vw * 0.34);
      const distY = Math.max(120, vh * 0.32);
      const isRoyal = Math.random() < 0.28;
      return {
        x: Math.max(70, Math.min(vw - 70, vw * 0.5 + Math.cos(angle) * distX * (0.75 + Math.random() * 0.35))),
        y: Math.max(115, Math.min(vh - 70, vh * 0.52 + Math.sin(angle) * distY * (0.75 + Math.random() * 0.35))),
        value: isRoyal ? 90 : 50,
        isRoyal,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const crystals: ArcaneCrystal[] = Array.from({ length: 8 }, makeCrystal);
    const wisps: RuneWisp[] = [0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2;
      return {
        x: vwInit * 0.5 + Math.cos(a) * 165,
        y: vhInit * 0.52 + Math.sin(a) * 145,
        vx: Math.cos(a + 1.2) * 145,
        vy: Math.sin(a + 1.2) * 145,
        radius: 15,
      };
    });

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: vwInit * 0.44,
      y: vhInit * 0.52,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 260,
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
          x: vwInit * 0.56,
          y: vhInit * 0.52,
          angle: Math.PI,
          targetAngle: Math.PI,
          speed: 225,
          radius: 26,
          score: 0,
          spawnProtection: 0,
          eatFlash: 0,
          hp: 100,
          maxHp: 100,
        }
      : null;

    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    const popups: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    let flameStampAccum = 0;
    let playerCarry = 0;
    let rivalCarry = 0;
    let playerKoTimer = 0;
    let rivalKoTimer = 0;
    let elapsed = 0;
    const duration = 40;
    let isDone = false;
    let pScore = 0;
    let rScore = 0;
    let lastUi = 0;
    let animId = 0;
    let lastTime = performance.now();

    setTimeLeft(duration);
    setPlayerScore(0);
    setRivalScore(0);
    setPlayerHp(100);
    setRoarCd(0);
    setEvadeCd(0);
    setCarryingValue(0);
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

      const sx = shrineX();
      const sy = shrineY();

      if (!isDone) {
        elapsed += dt;
        const remaining = Math.max(0, duration - elapsed);
        if (remaining <= 0) {
          isDone = true;
          setTimeLeft(0);
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setCarryingValue(0);
          setRivalStatus('Relay Complete');
          setFinished(true);
          const won = !rivalDragon || pScore >= rScore;
          const scalesEarned = Math.max(15, Math.round(pScore / 9) + (rivalDragon && won ? 45 : 10));
          onComplete(scalesEarned, pScore, rScore);
        }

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
        if (playerKoTimer > 0) {
          playerKoTimer = Math.max(0, playerKoTimer - dt);
          if (playerKoTimer === 0) player.hp = 100;
        } else {
          player.hp = Math.min(100, (player.hp ?? 100) + 2.5 * dt);
        }

        if (evadeRequestedRef.current) {
          evadeRequestedRef.current = false;
          if ((player.evadeCooldown ?? 0) <= 0) {
            const evadeTargets = rivalDragon ? [rivalDragon] : wisps;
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

        // Process queued Emoji Wheel / R / F actions
        if (pendingEmoteRef.current) {
          const kind = pendingEmoteRef.current;
          pendingEmoteRef.current = null;
          const opt = EMOTE_WHEEL_OPTIONS.find((item) => item.id === kind);
          if (opt) {
            player.activeEmote = opt.emoji;
            player.activeEmoteTimer = kind === 'flame' ? 4.0 : 2.8;
            player.eatFlash = 0.3;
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
              if (rivalDragon && rivalKoTimer <= 0) {
                const rdx = rivalDragon.x - player.x;
                const rdy = rivalDragon.y - player.y;
                const rDist = Math.hypot(rdx, rdy);
                let angDiff = Math.atan2(rdy, rdx) - player.angle;
                while (angDiff > Math.PI) angDiff -= Math.PI * 2;
                while (angDiff < -Math.PI) angDiff += Math.PI * 2;
                if (rDist <= blastRange + rivalDragon.radius && (Math.abs(angDiff) <= 0.82 || rDist < 85)) {
                  rivalDragon.hp = Math.max(0, (rivalDragon.hp ?? 100) - 34);
                  rivalDragon.eatFlash = 0.4;
                  rivalDragon.x = Math.max(40, Math.min(vw - 40, rivalDragon.x + Math.cos(player.angle) * 65));
                  rivalDragon.y = Math.max(90, Math.min(vh - 45, rivalDragon.y + Math.sin(player.angle) * 65));
                  if (rivalCarry > 0) {
                    const stolenCarry = rivalCarry;
                    rivalCarry = 0;
                    if (playerCarry === 0) {
                      playerCarry = stolenCarry;
                      popups.push({ x: rivalDragon.x, y: rivalDragon.y - 24, text: `STOLE +${stolenCarry} CRYSTAL!`, color: '#FDE047', life: 1.25 });
                    } else {
                      pScore += stolenCarry;
                      popups.push({ x: rivalDragon.x, y: rivalDragon.y - 24, text: `STOLE +${stolenCarry} TREASURE!`, color: '#FDE047', life: 1.25 });
                    }
                  } else {
                    const stolen = Math.min(rScore, 40);
                    rScore = Math.max(0, rScore - stolen);
                    const gained = Math.max(25, stolen);
                    pScore += gained;
                    popups.push({ x: rivalDragon.x, y: rivalDragon.y - 24, text: `-34 HP · +${gained} STOLEN!`, color: '#FDE047', life: 1.25 });
                  }
                  if ((rivalDragon.hp ?? 1) <= 0) {
                    rivalKoTimer = 2.4;
                    popups.push({ x: rivalDragon.x, y: rivalDragon.y - 42, text: 'KNOCKED OUT!', color: '#FB7185', life: 1.4 });
                  }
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

        // Flame blackmarks stamping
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

        // Player WASD / Arrow flight + Q Evade burst
        if ((player.evadeTimer ?? 0) > 0) {
          player.evadeTimer = Math.max(0, (player.evadeTimer ?? 0) - dt);
          const eAng = player.evadeAngle ?? player.angle;
          player.angle = eAng;
          player.targetAngle = eAng;
          player.isBoosting = true;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(eAng) * 640 * dt));
          player.y = Math.max(85, Math.min(vh - 40, player.y + Math.sin(eAng) * 640 * dt));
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
          if (player.isBoosting) player.stamina = Math.max(0, player.stamina - 34 * dt);
          else player.stamina = Math.min(100, player.stamina + 26 * dt);

          const carryPenalty = playerCarry > 0 ? 0.88 : 1.0;
          const koPenalty = playerKoTimer > 0 ? 0.35 : 1.0;
          const spd = isMoving ? (player.isBoosting ? 375 : 275) * carryPenalty * koPenalty : 0;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(player.angle) * spd * dt));
          player.y = Math.max(85, Math.min(vh - 40, player.y + Math.sin(player.angle) * spd * dt));
        }
        player.wingPhase += dt * 10;
        player.tailPhase += dt * 6;
        if (player.spawnProtection > 0) player.spawnProtection = Math.max(0, player.spawnProtection - dt);
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);

        // Pick up crystal or bank at shrine (player)
        if (playerCarry === 0 && playerKoTimer <= 0) {
          for (let i = 0; i < crystals.length; i++) {
            const c = crystals[i];
            if (Math.hypot(player.x - c.x, player.y - c.y) < player.radius + 18) {
              playerCarry = c.value;
              soundFX.playCoin();
              crystals[i] = makeCrystal();
              break;
            }
          }
        } else if (playerCarry > 0 && Math.hypot(player.x - sx, player.y - sy) < 62 + player.radius * 0.5) {
          pScore += playerCarry;
          playerCarry = 0;
          player.eatFlash = 0.35;
          soundFX.playChest();
        }

        // Rival AI haul & deliver
        if (rivalDragon) {
          if (rivalKoTimer > 0) {
            rivalKoTimer = Math.max(0, rivalKoTimer - dt);
            if (rivalKoTimer === 0) rivalDragon.hp = 100;
          } else {
            rivalDragon.hp = Math.min(100, (rivalDragon.hp ?? 100) + 2 * dt);
          }
          if (rivalDragon.spawnProtection > 0) rivalDragon.spawnProtection = Math.max(0, rivalDragon.spawnProtection - dt);
          if (rivalDragon.eatFlash > 0) rivalDragon.eatFlash = Math.max(0, rivalDragon.eatFlash - dt);

          if (rivalCarry > 0) {
            rivalDragon.targetAngle = Math.atan2(sy - rivalDragon.y, sx - rivalDragon.x);
          } else if (crystals.length > 0) {
            const targetC = crystals.reduce((bc, c) =>
              Math.hypot(c.x - rivalDragon.x, c.y - rivalDragon.y) <
              Math.hypot(bc.x - rivalDragon.x, bc.y - rivalDragon.y)
                ? c
                : bc
            );
            rivalDragon.targetAngle = Math.atan2(targetC.y - rivalDragon.y, targetC.x - rivalDragon.x);
          }
          let rdiff = rivalDragon.targetAngle - rivalDragon.angle;
          while (rdiff > Math.PI) rdiff -= Math.PI * 2;
          while (rdiff < -Math.PI) rdiff += Math.PI * 2;
          rivalDragon.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 6.2 * dt);
          const rSpd = rivalKoTimer > 0 ? 75 : rivalCarry > 0 ? 205 : 235;
          rivalDragon.x = Math.max(40, Math.min(vw - 40, rivalDragon.x + Math.cos(rivalDragon.angle) * rSpd * dt));
          rivalDragon.y = Math.max(90, Math.min(vh - 45, rivalDragon.y + Math.sin(rivalDragon.angle) * rSpd * dt));
          rivalDragon.wingPhase += dt * 9.5;
          rivalDragon.tailPhase += dt * 6;

          if (rivalCarry === 0 && rivalKoTimer <= 0) {
            for (let i = 0; i < crystals.length; i++) {
              const c = crystals[i];
              if (Math.hypot(rivalDragon.x - c.x, rivalDragon.y - c.y) < rivalDragon.radius + 18) {
                rivalCarry = c.value;
                crystals[i] = makeCrystal();
                break;
              }
            }
          } else if (rivalCarry > 0 && Math.hypot(rivalDragon.x - sx, rivalDragon.y - sy) < 62 + rivalDragon.radius * 0.5) {
            rScore += rivalCarry;
            rivalCarry = 0;
            rivalDragon.eatFlash = 0.35;
          }
        }

        // Bouncing Arcane Wisps (deal 25 HP damage & drop carried crystal)
        for (const w of wisps) {
          w.x += w.vx * dt;
          w.y += w.vy * dt;
          if (w.x < 50 || w.x > vw - 50) w.vx *= -1;
          if (w.y < 100 || w.y > vh - 50) w.vy *= -1;
          w.x = Math.max(50, Math.min(vw - 50, w.x));
          w.y = Math.max(100, Math.min(vh - 50, w.y));

          if (player.spawnProtection <= 0 && playerKoTimer <= 0 && Math.hypot(player.x - w.x, player.y - w.y) < player.radius + w.radius) {
            playerCarry = 0;
            player.hp = Math.max(0, (player.hp ?? 100) - 25);
            if (player.hp <= 0) playerKoTimer = 2.2;
            player.spawnProtection = 1.4;
            popups.push({ x: player.x, y: player.y - 24, text: '-25 HP!', color: '#FB7185', life: 0.9 });
            soundFX.playGameOver();
          }
          if (rivalDragon && rivalDragon.spawnProtection <= 0 && rivalKoTimer <= 0 && Math.hypot(rivalDragon.x - w.x, rivalDragon.y - w.y) < rivalDragon.radius + w.radius) {
            rivalCarry = 0;
            rivalDragon.hp = Math.max(0, (rivalDragon.hp ?? 100) - 25);
            if (rivalDragon.hp <= 0) rivalKoTimer = 2.2;
            rivalDragon.spawnProtection = 1.4;
          }
        }

        if (now - lastUi > 120) {
          lastUi = now;
          setTimeLeft(Math.ceil(remaining));
          setPlayerScore(pScore);
          setRivalScore(rScore);
          setPlayerHp(Math.round(player.hp ?? 100));
          setRoarCd(player.roarCooldown ?? 0);
          setEvadeCd(player.evadeCooldown ?? 0);
          setCarryingValue(playerCarry);
          const status = !rivalDragon
            ? 'Solo Relay'
            : rivalCarry > 0
              ? 'Hauling Crystal to Shrine'
              : 'Collecting Crystal';
          setRivalStatus(status);
          if (rivalDragon && onScoreUpdate) {
            onScoreUpdate(pScore, rScore, status);
          }
        }
      }

      // Render Starlight Crystal Ruins
      ctx.save();
      ctx.scale(dpr, dpr);
      const bg = ctx.createRadialGradient(sx, sy, 60, sx, sy, Math.max(vw, vh) * 0.7);
      bg.addColorStop(0, '#3B0764');
      bg.addColorStop(1, '#1E1B4B');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      // Center Shrine Delivery Ring
      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = playerCarry > 0 ? '#FDE047' : '#A855F7';
      ctx.lineWidth = playerCarry > 0 ? 5 : 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F3E8FF';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(playerCarry > 0 ? 'DROP CRYSTAL HERE!' : 'CRYSTAL SHRINE', 0, 4);
      ctx.restore();

      // Crystals around arena
      for (const c of crystals) {
        const bob = Math.sin(elapsed * 3.5 + c.phase) * 3;
        ctx.save();
        ctx.translate(c.x, c.y + bob);
        ctx.fillStyle = c.isRoyal ? '#E879F9' : '#38BDF8';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(13, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(-13, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Rune wisps
      for (const w of wisps) {
        ctx.save();
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FECDD3';
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (rivalDragon) {
        drawCuteDragon(ctx, rivalDragon, elapsed, false, 'neutral');
        if (rivalCarry > 0) {
          ctx.fillStyle = rivalCarry >= 90 ? '#E879F9' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(rivalDragon.x, rivalDragon.y - 34, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawCuteDragon(ctx, player, elapsed, false, 'self');
      if (playerCarry > 0) {
        ctx.fillStyle = playerCarry >= 90 ? '#E879F9' : '#38BDF8';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - 46);
        ctx.lineTo(player.x + 10, player.y - 34);
        ctx.lineTo(player.x, player.y - 22);
        ctx.lineTo(player.x - 10, player.y - 34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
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
  const scalesEarned = Math.max(15, Math.round(playerScore / 9) + (rival && won ? 45 : 10));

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
            <div className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
              <Gem className="w-3.5 h-3.5" />
              Gem Rush Relay ·{' '}
              <span className={carryingValue > 0 ? 'text-amber-300' : 'text-slate-300'}>
                {carryingValue > 0 ? `Carrying +${carryingValue} Crystal!` : 'Grab an outer Crystal'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              WASD fly · R Roar Steal · F Fire · Q Evade · Hold E Emotes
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
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-mono-num text-xl font-bold text-violet-300">{playerScore}</div>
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
            <h2 className="mt-2 font-display text-2xl font-bold text-violet-300">
              {rival ? (won ? 'Shrine Champion!' : `${rival.name} Hauled More!`) : 'Relay Complete!'}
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
