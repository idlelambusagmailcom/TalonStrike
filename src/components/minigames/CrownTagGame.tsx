import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Crown, RotateCcw, Trophy } from 'lucide-react';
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

interface CrownTagGameProps {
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

export const CrownTagGame: React.FC<CrownTagGameProps> = ({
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

  const [timeLeft, setTimeLeft] = useState(40);
  const [playerScore, setPlayerScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [carrierName, setCarrierName] = useState('Unclaimed');
  const [playerHp, setPlayerHp] = useState(100);
  const [roarCd, setRoarCd] = useState(0);
  const [evadeCd, setEvadeCd] = useState(0);
  const [rivalStatus, setRivalStatus] = useState('Hunting Crown');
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

    const player: Dragon = {
      id: 'player',
      name: playerName || 'Pip',
      isPlayer: true,
      x: vwInit * 0.2,
      y: vhInit * 0.5,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      speed: 280,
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
      spawnProtection: 1.0,
      eatFlash: 0,
      hp: 100,
      maxHp: 100,
      roarCooldown: 0,
      evadeCooldown: 0,
      evadeTimer: 0,
      flameTrailTimer: 0,
    };

    const bots: Dragon[] = [
      rival
        ? {
            ...rival,
            x: vwInit * 0.8,
            y: vhInit * 0.48,
            angle: Math.PI,
            targetAngle: Math.PI,
            speed: 245,
            radius: 26,
            score: 0,
            hp: 100,
            maxHp: 100,
            roarCooldown: 3.0,
            evadeCooldown: 2.0,
            evadeTimer: 0,
            flameTrailTimer: 0,
            spawnProtection: 1.0,
            eatFlash: 0,
          }
        : {
            id: 'tag-rival-1',
            name: 'SkyDash_Bot',
            isPlayer: false,
            x: vwInit * 0.8,
            y: vhInit * 0.42,
            vx: 0,
            vy: 0,
            angle: Math.PI,
            targetAngle: Math.PI,
            speed: 245,
            radius: 26,
            mass: 0,
            score: 0,
            palette: DRAGON_PALETTES[2],
            pattern: 'stripes',
            wingPhase: 0,
            tailPhase: 0,
            blinkTimer: 2,
            isBlinking: false,
            stamina: 100,
            isBoosting: false,
            isHiddenInCloud: false,
            cloudId: null,
            spawnProtection: 1.0,
            eatFlash: 0,
            hp: 100,
            maxHp: 100,
            roarCooldown: 3.5,
            evadeCooldown: 2.2,
            evadeTimer: 0,
            flameTrailTimer: 0,
          },
      {
        id: 'tag-bot-2',
        name: 'BlossomSprinter',
        isPlayer: false,
        x: vwInit * 0.5,
        y: vhInit * 0.82,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        targetAngle: -Math.PI / 2,
        speed: 235,
        radius: 24,
        mass: 0,
        score: 0,
        palette: DRAGON_PALETTES[5],
        pattern: 'hearts',
        wingPhase: 1,
        tailPhase: 1,
        blinkTimer: 2,
        isBlinking: false,
        stamina: 100,
        isBoosting: false,
        isHiddenInCloud: false,
        cloudId: null,
        spawnProtection: 1.0,
        eatFlash: 0,
        hp: 100,
        maxHp: 100,
        roarCooldown: 4.5,
        evadeCooldown: 2.8,
        evadeTimer: 0,
        flameTrailTimer: 0,
      },
    ];

    let crownOwnerId: string | null = null;
    let crownX = vwInit * 0.5;
    let crownY = vhInit * 0.5;
    let tagLockTimer = 0;

    const scorchMarks: ScorchMark[] = [];
    const energyBlasts: EnergyBlast[] = [];
    const popups: Array<{ x: number; y: number; text: string; color: string; life: number }> = [];
    let flameStampAccum = 0;
    let elapsed = 0;
    const duration = 40;
    let isDone = false;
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
        const topBotScore = Math.round(Math.max(...bots.map((b) => b.score)));
        const pScoreRound = Math.round(player.score);

        if (remaining <= 0) {
          isDone = true;
          setTimeLeft(0);
          setPlayerScore(pScoreRound);
          setRivalScore(topBotScore);
          setRivalStatus('Match Complete');
          setFinished(true);
          const won = pScoreRound >= topBotScore;
          const scalesEarned = Math.max(15, Math.round(pScoreRound / 10) + (won ? 45 : 12));
          onComplete(scalesEarned, pScoreRound, topBotScore);
        }

        if (tagLockTimer > 0) tagLockTimer = Math.max(0, tagLockTimer - dt);
        if ((player.activeEmoteTimer ?? 0) > 0) {
          player.activeEmoteTimer = Math.max(0, (player.activeEmoteTimer ?? 0) - dt);
          if (player.activeEmoteTimer === 0) player.activeEmote = null;
        }
        if ((player.roarCooldown ?? 0) > 0) player.roarCooldown = Math.max(0, (player.roarCooldown ?? 0) - dt);
        if ((player.evadeCooldown ?? 0) > 0) player.evadeCooldown = Math.max(0, (player.evadeCooldown ?? 0) - dt);
        if (player.spawnProtection > 0) player.spawnProtection = Math.max(0, player.spawnProtection - dt);
        if (player.eatFlash > 0) player.eatFlash = Math.max(0, player.eatFlash - dt);
        player.hp = Math.min(100, (player.hp ?? 100) + 2.5 * dt);

        if (evadeRequestedRef.current) {
          evadeRequestedRef.current = false;
          if ((player.evadeCooldown ?? 0) <= 0) {
            const eAng = computeRandomOppositeEvadeAngle(player.x, player.y, player.angle, bots);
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
              player.roarCooldown = 4.0;
              for (const b of bots) {
                const rDist = Math.hypot(b.x - player.x, b.y - player.y);
                let angDiff = Math.atan2(b.y - player.y, b.x - player.x) - player.angle;
                while (angDiff > Math.PI) angDiff -= Math.PI * 2;
                while (angDiff < -Math.PI) angDiff += Math.PI * 2;
                if (rDist <= blastRange + b.radius && (Math.abs(angDiff) <= 0.86 || rDist < 88)) {
                  b.hp = Math.max(0, (b.hp ?? 100) - 34);
                  b.x = Math.max(40, Math.min(vw - 40, b.x + Math.cos(player.angle) * 75));
                  b.y = Math.max(95, Math.min(vh - 45, b.y + Math.sin(player.angle) * 75));
                  const stolen = Math.min(Math.round(b.score), 35);
                  b.score = Math.max(0, b.score - stolen);
                  player.score += Math.max(25, stolen);
                  if (crownOwnerId === b.id) {
                    crownOwnerId = 'player';
                    tagLockTimer = 0.8;
                    popups.push({ x: b.x, y: b.y - 34, text: 'CROWN SNATCHED!', color: '#FDE047', life: 1.3 });
                  } else {
                    popups.push({ x: b.x, y: b.y - 24, text: `-34 HP · +${Math.max(25, stolen)}!`, color: '#FDE047', life: 1.1 });
                  }
                  if ((b.hp ?? 1) <= 0) b.hp = 100;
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
          if (player.isBoosting) player.stamina = Math.max(0, player.stamina - 34 * dt);
          else player.stamina = Math.min(100, player.stamina + 26 * dt);
          const carrierBonus = crownOwnerId === 'player' ? 0.94 : 1.05;
          const spd = moving ? (player.isBoosting ? 380 : 280) * carrierBonus : 0;
          player.x = Math.max(36, Math.min(vw - 36, player.x + Math.cos(player.angle) * spd * dt));
          player.y = Math.max(90, Math.min(vh - 40, player.y + Math.sin(player.angle) * spd * dt));
        }
        player.wingPhase += dt * 10;
        player.tailPhase += dt * 6;

        // AI Bots with Full Action Parity (Chase Crown/Flee when carrying, Evade, Roar Steal, Fire, Emotes)
        const allDragons: Dragon[] = [player, ...bots];
        for (const b of bots) {
          if ((b.roarCooldown ?? 0) > 0) b.roarCooldown = Math.max(0, (b.roarCooldown ?? 0) - dt);
          if ((b.evadeCooldown ?? 0) > 0) b.evadeCooldown = Math.max(0, (b.evadeCooldown ?? 0) - dt);
          if ((b.activeEmoteTimer ?? 0) > 0) {
            b.activeEmoteTimer = Math.max(0, (b.activeEmoteTimer ?? 0) - dt);
            if (b.activeEmoteTimer === 0) b.activeEmote = null;
          }
          if ((b.flameTrailTimer ?? 0) > 0) {
            b.flameTrailTimer = Math.max(0, (b.flameTrailTimer ?? 0) - dt);
            if (Math.random() < dt * 10) {
              scorchMarks.push({
                x: b.x - Math.cos(b.angle) * (b.radius * 0.7),
                y: b.y - Math.sin(b.angle) * (b.radius * 0.7),
                radius: 9,
                angle: b.angle,
                life: 4.5,
                maxLife: 4.5,
                variant: 1,
              });
            }
          }
          if (b.eatFlash > 0) b.eatFlash = Math.max(0, b.eatFlash - dt);

          const isCarrier = crownOwnerId === b.id;
          const others = allDragons.filter((d) => d.id !== b.id);
          const closestOther = others.reduce((best, o) =>
            Math.hypot(o.x - b.x, o.y - b.y) < Math.hypot(best.x - b.x, best.y - b.y) ? o : best
          );
          const distOther = Math.hypot(closestOther.x - b.x, closestOther.y - b.y);

          if (isCarrier && distOther < 130 && (b.evadeCooldown ?? 0) <= 0) {
            const eAng = computeRandomOppositeEvadeAngle(b.x, b.y, b.angle, [closestOther]);
            b.evadeCooldown = 4.2;
            b.evadeTimer = 0.24;
            b.evadeAngle = eAng;
            b.activeEmote = '💨';
            b.activeEmoteTimer = 1.6;
          } else if (!isCarrier && crownOwnerId && (b.roarCooldown ?? 0) <= 0) {
            const carrier = allDragons.find((d) => d.id === crownOwnerId);
            if (carrier && Math.hypot(carrier.x - b.x, carrier.y - b.y) < 250) {
              b.roarCooldown = 6.0;
              const aim = Math.atan2(carrier.y - b.y, carrier.x - b.x);
              b.angle = aim;
              b.activeEmote = '⚡';
              b.activeEmoteTimer = 2.0;
              energyBlasts.push({
                x: b.x + Math.cos(aim) * b.radius,
                y: b.y + Math.sin(aim) * b.radius,
                angle: aim,
                radius: 22,
                maxRadius: 270,
                color: '#FB7185',
                life: 0.55,
                maxLife: 0.55,
              });
              if ((carrier.evadeTimer ?? 0) <= 0 && tagLockTimer <= 0 && Math.hypot(carrier.x - b.x, carrier.y - b.y) < 265) {
                crownOwnerId = b.id;
                tagLockTimer = 0.85;
                b.score += 20;
                if (carrier.id === 'player') {
                  player.hp = Math.max(0, (player.hp ?? 100) - 20);
                  popups.push({ x: player.x, y: player.y - 24, text: `${b.name} STOLE CROWN!`, color: '#FB7185', life: 1.1 });
                }
              }
            }
          } else if ((b.flameTrailTimer ?? 0) <= 0 && Math.random() < 0.007) {
            b.flameTrailTimer = 2.8;
            b.activeEmote = '🔥';
            b.activeEmoteTimer = 2.8;
          }

          if ((b.evadeTimer ?? 0) > 0) {
            b.evadeTimer = Math.max(0, (b.evadeTimer ?? 0) - dt);
            const eAng = b.evadeAngle ?? b.angle;
            b.x = Math.max(40, Math.min(vw - 40, b.x + Math.cos(eAng) * 590 * dt));
            b.y = Math.max(90, Math.min(vh - 45, b.y + Math.sin(eAng) * 590 * dt));
          } else {
            if (isCarrier) {
              b.targetAngle = Math.atan2(b.y - closestOther.y, b.x - closestOther.x);
              if (b.x < 120 || b.x > vw - 120 || b.y < 140 || b.y > vh - 100) {
                b.targetAngle = Math.atan2(vh * 0.5 - b.y, vw * 0.5 - b.x);
              }
            } else {
              const targetObj = crownOwnerId ? allDragons.find((d) => d.id === crownOwnerId) : { x: crownX, y: crownY };
              if (targetObj) {
                b.targetAngle = Math.atan2(targetObj.y - b.y, targetObj.x - b.x);
              }
            }
            let rdiff = b.targetAngle - b.angle;
            while (rdiff > Math.PI) rdiff -= Math.PI * 2;
            while (rdiff < -Math.PI) rdiff += Math.PI * 2;
            b.angle += Math.sign(rdiff) * Math.min(Math.abs(rdiff), 6.2 * dt);
            const spd = isCarrier ? 255 : 245;
            b.x = Math.max(40, Math.min(vw - 40, b.x + Math.cos(b.angle) * spd * dt));
            b.y = Math.max(90, Math.min(vh - 45, b.y + Math.sin(b.angle) * spd * dt));
          }
          b.wingPhase += dt * 9.5;
          b.tailPhase += dt * 6;
        }

        // Crown Pickups & Direct Tag Transfers
        if (!crownOwnerId) {
          for (const d of allDragons) {
            if (Math.hypot(d.x - crownX, d.y - crownY) < d.radius + 22) {
              crownOwnerId = d.id;
              tagLockTimer = 0.85;
              d.score += 15;
              soundFX.playChest();
              popups.push({ x: d.x, y: d.y - 30, text: `${d.name} TOOK CROWN!`, color: '#FDE047', life: 1.2 });
              break;
            }
          }
        } else {
          const owner = allDragons.find((d) => d.id === crownOwnerId);
          if (owner) {
            crownX = owner.x;
            crownY = owner.y - owner.radius - 16;
            owner.score += 28 * dt;
            if (tagLockTimer <= 0) {
              for (const challenger of allDragons) {
                if (challenger.id === owner.id) continue;
                if (Math.hypot(challenger.x - owner.x, challenger.y - owner.y) < challenger.radius + owner.radius + 6) {
                  crownOwnerId = challenger.id;
                  tagLockTimer = 0.9;
                  challenger.score += 20;
                  soundFX.playSteal();
                  popups.push({ x: challenger.x, y: challenger.y - 28, text: `TAGGED CROWN!`, color: '#FDE047', life: 1.1 });
                  break;
                }
              }
            }
          }
        }

        if ((player.hp ?? 100) <= 0) {
          player.hp = 100;
        }

        if (now - lastUi > 110) {
          lastUi = now;
          const ownerName = allDragons.find((d) => d.id === crownOwnerId)?.name ?? 'Floating Center';
          setTimeLeft(Math.ceil(remaining));
          setPlayerScore(Math.round(player.score));
          setRivalScore(Math.round(bots[0].score));
          setCarrierName(ownerName);
          setPlayerHp(Math.round(player.hp ?? 100));
          setRoarCd(player.roarCooldown ?? 0);
          setEvadeCd(player.evadeCooldown ?? 0);
          const status = crownOwnerId === bots[0].id ? 'Holding Crown!' : crownOwnerId === 'player' ? 'Chasing You' : 'Seeking Crown';
          setRivalStatus(status);
          if (rival && onScoreUpdate) onScoreUpdate(Math.round(player.score), Math.round(bots[0].score), status);
        }
      }

      // Render Blossom Crown Arena
      ctx.save();
      ctx.scale(dpr, dpr);
      const bg = ctx.createRadialGradient(vw / 2, vh / 2, 60, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
      bg.addColorStop(0, '#500724');
      bg.addColorStop(1, '#1E1B4B');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      if (scorchMarks.length > 0) drawScorchMarks(ctx, scorchMarks);

      for (const b of bots) drawCuteDragon(ctx, b, elapsed, false, 'neutral');
      drawCuteDragon(ctx, player, elapsed, false, 'self');

      // Draw Golden Sky Crown
      ctx.save();
      ctx.translate(crownX, crownY + (crownOwnerId ? 0 : Math.sin(elapsed * 4) * 5));
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.lineTo(-16, -8);
      ctx.lineTo(-6, 2);
      ctx.lineTo(0, -14);
      ctx.lineTo(6, 2);
      ctx.lineTo(16, -8);
      ctx.lineTo(16, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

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

  const won = playerScore >= rivalScore;
  const scalesEarned = Math.max(15, Math.round(playerScore / 10) + (won ? 45 : 12));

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
            <div className="text-xs font-semibold text-yellow-300 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              Crown Tag Frenzy · Carrier: <span className="text-white">{carrierName}</span>
            </div>
            <div className="text-[11px] text-slate-400">
              WASD fly · Bump or R Roar to snatch Crown · F Fire · Q Evade · Hold E Emotes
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
            <div className="text-[11px] text-slate-400">Your Pts</div>
            <div className="font-mono-num text-xl font-bold text-yellow-300">{playerScore}</div>
          </div>
          <div className="border-l border-slate-800 pl-4">
            <div className="text-[11px] text-slate-300 font-semibold truncate max-w-[120px]">
              {rival?.name ?? 'SkyDash_Bot'}
            </div>
            <div className="font-mono-num text-xl font-bold text-rose-300">{rivalScore}</div>
            <div className="text-[10px] text-slate-400">{rivalStatus}</div>
          </div>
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
            <h2 className="mt-2 font-display text-2xl font-bold text-yellow-300">
              {won ? 'Crown Monarch!' : `${rival?.name ?? 'Rival'} Held Longer!`}
            </h2>
            <p className="mt-1 text-sm text-slate-300 font-mono-num">
              Your Score: <span className="font-bold text-white">{playerScore}</span> · Top Rival: {rivalScore}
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
