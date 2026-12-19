import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, RotateCcw, Trophy, Zap } from 'lucide-react';
import {
  DragonPalette,
  DragonPatternId,
  EquippedCosmetics,
  LobbyAiDragon,
} from '../../types/game';
import { soundFX } from '../../utils/sound';

interface FlameHopperGameProps {
  playerName: string;
  playerPalette: DragonPalette;
  playerPattern: DragonPatternId;
  customSprite?: HTMLCanvasElement | null;
  customEyesOverlay?: boolean;
  playerCosmetics?: EquippedCosmetics;
  playerRadius?: number;
  rival?: LobbyAiDragon | null;
  isSimulation?: boolean;
  initialBestScore?: number;
  onBestScoreChange?: (newBest: number) => void;
  onScoreUpdate?: (playerScore: number, rivalScore: number, rivalStatus: string) => void;
  onComplete?: (coinsEarned: number, playerScore: number, rivalScore: number) => void;
  onExit: () => void;
}

interface HopperObstacle {
  id: number;
  x: number;
  gapY: number;
  gapH: number;
  scored: boolean;
  w: number;
  kind: 'spike' | 'block';
}

interface HopperCoin {
  id: number;
  x: number;
  y: number;
  taken: boolean;
  phase: number;
}

interface HopperParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  r: number;
}

const WORLD_H = 540;
const GROUND_H = 76;
const GRAVITY = 1500;
const FLAP_IMPULSE = -520;
const MAX_FALL = 720;
const SCROLL_BASE = 250;
const OBSTACLE_SPACING = 360;
const PLAYER_R = 17;

export const FlameHopperGame: React.FC<FlameHopperGameProps> = ({
  playerName,
  playerPalette,
  playerPattern,
  rival = null,
  isSimulation = false,
  initialBestScore = 0,
  onBestScoreChange,
  onScoreUpdate,
  onComplete,
  onExit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const startedRef = useRef(false);

  const [phase, setPhase] = useState<'ready' | 'running' | 'dead'>('ready');
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [best, setBest] = useState(() => Math.max(0, initialBestScore));
  const [runKey, setRunKey] = useState(1);
  const [finalCoins, setFinalCoins] = useState(0);
  const [earnedScales, setEarnedScales] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const bestRef = useRef(best);
  bestRef.current = best;
  const onBestScoreChangeRef = useRef(onBestScoreChange);
  onBestScoreChangeRef.current = onBestScoreChange;
  const onScoreUpdateRef = useRef(onScoreUpdate);
  onScoreUpdateRef.current = onScoreUpdate;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const startRun = useCallback(() => {
    setScore(0);
    setCoins(0);
    setFinalCoins(0);
    setEarnedScales(0);
    setRivalScore(0);
    setStreak(0);
    setPhase('running');
  }, []);

  const resetRun = useCallback(() => {
    setScore(0);
    setCoins(0);
    setFinalCoins(0);
    setEarnedScales(0);
    setRivalScore(0);
    setStreak(0);
    setPhase('ready');
  }, []);

  // Keyboard: D = forward, Space = flap / fly up
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') e.preventDefault();
      keysRef.current.add(e.code);
      if ((e.code === 'Space' || e.code === 'KeyD') && !e.repeat) {
        if (phaseRef.current === 'ready') {
          startedRef.current = true;
          startRun();
        } else if (phaseRef.current === 'dead') {
          setRunKey((k) => k + 1);
          setPhase('ready');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startRun]);

  const handleTouch = useCallback(() => {
    if (phaseRef.current === 'ready') {
      startedRef.current = true;
      startRun();
    } else if (phaseRef.current === 'dead') {
      setRunKey((k) => k + 1);
      setPhase('ready');
    }
  }, [startRun]);

  // Sim + render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();

    const player = { x: 260, y: WORLD_H * 0.45, vy: 0, wingPhase: 0, tilt: 0, onGround: false };
    let scrollX = 0;
    let dist = 0;
    let coinCount = 0;
    let scoreCount = 0;
    let coinStreak = 0;
    let streakTimer = 0;
    let rivalSimScore = 0;
    let rivalSyncAccum = 0;
    let camX = 0;
    let deadFlag = false;
    let nextObstacleDist = 620;
    let nextCoinTrain = 900;
    const obstacles: HopperObstacle[] = [];
    const coinList: HopperCoin[] = [];
    const particles: HopperParticle[] = [];
    const trailMarks: Array<{ x: number; y: number; a: number }> = [];

    const resetWorld = () => {
      obstacles.length = 0;
      coinList.length = 0;
      particles.length = 0;
      trailMarks.length = 0;
      player.x = 260;
      player.y = WORLD_H * 0.45;
      player.vy = 0;
      player.tilt = 0;
      scrollX = 0;
      dist = 0;
      coinCount = 0;
      scoreCount = 0;
      coinStreak = 0;
      streakTimer = 0;
      rivalSimScore = 0;
      rivalSyncAccum = 0;
      camX = 0;
      deadFlag = false;
      nextObstacleDist = 620;
      nextCoinTrain = 900;
      startedRef.current = false;
    };
    resetWorld();

    const die = () => {
      if (deadFlag) return;
      deadFlag = true;
      soundFX.playGameOver();
      setScore(scoreCount);
      setCoins(coinCount);
      setFinalCoins(coinCount);
      setRivalScore(Math.round(rivalSimScore));
      const scalesReward = isSimulation
        ? 0
        : Math.max(4, Math.round(scoreCount / 12 + coinCount * 2));
      setEarnedScales(scalesReward);
      setPhase('dead');
      if (!isSimulation) {
        const newBest = Math.max(bestRef.current, scoreCount);
        if (newBest !== bestRef.current) {
          bestRef.current = newBest;
          setBest(newBest);
          onBestScoreChangeRef.current?.(newBest);
        }
        onCompleteRef.current?.(scalesReward, scoreCount, Math.round(rivalSimScore));
      }
    };

    const burst = (x: number, y: number, color: string, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 60 + Math.random() * 190;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 60,
          life: 0.55 + Math.random() * 0.3,
          maxLife: 0.85,
          color,
          r: 2 + Math.random() * 2.6,
        });
      }
    };

    const spawnObstacle = () => {
      const gapH = Math.max(132, 200 - dist * 0.012);
      const margin = 66;
      const gapY = margin + Math.random() * (WORLD_H - GROUND_H - margin * 2 - gapH);
      obstacles.push({
        id: nextObstacleDist,
        x: 0,
        gapY,
        gapH,
        scored: false,
        w: 46,
        kind: Math.random() < 0.5 ? 'spike' : 'block',
      });
      nextObstacleDist += OBSTACLE_SPACING + Math.random() * 90;
    };

    const spawnCoins = () => {
      const n = 3 + Math.floor(Math.random() * 3);
      const baseY = 90 + Math.random() * (WORLD_H - GROUND_H - 220);
      for (let i = 0; i < n; i++) {
        coinList.push({
          id: nextCoinTrain + i,
          x: 0,
          y: baseY + Math.sin(i * 0.9) * 26,
          taken: false,
          phase: Math.random() * Math.PI * 2,
        });
      }
      nextCoinTrain += 700 + Math.random() * 500;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (canvas.width !== Math.floor(vw * dpr) || canvas.height !== Math.floor(vh * dpr)) {
        canvas.width = Math.floor(vw * dpr);
        canvas.height = Math.floor(vh * dpr);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);

      // Fit the fixed world height into the screen
      const scale = Math.min(1, vh / WORLD_H);
      ctx.save();
      ctx.scale(scale, scale);

      const running = phaseRef.current === 'running';
      const speed = SCROLL_BASE + Math.min(210, dist * 0.028);

      if (running) {
        if (startedRef.current) {
          dist += speed * dt;
          scrollX += speed * dt;

          // D = forward: dragon stops when D is not held
          const pressingD = keysRef.current.has('KeyD');
          const pressingSpace = keysRef.current.has('Space');
          if (pressingD) {
            player.x += 240 * dt;
          } else {
            player.x -= 300 * dt;
          }
          player.x = Math.max(70, Math.min(vw / scale / 2 + 40, player.x));

          if (pressingSpace) {
            player.vy = FLAP_IMPULSE;
            player.wingPhase = 0;
            if (Math.random() < 0.7 && particles.length < 90) {
              particles.push({
                x: player.x - 14,
                y: player.y + 6,
                vx: -90 - Math.random() * 70,
                vy: 40 + Math.random() * 50,
                life: 0.4,
                maxLife: 0.4,
                color: '#FDBA74',
                r: 2 + Math.random() * 2.4,
              });
            }
          }

          player.vy = Math.min(MAX_FALL, player.vy + GRAVITY * dt);
          player.y += player.vy * dt;
          const floorY = WORLD_H - GROUND_H;
          if (player.y > floorY - PLAYER_R) {
            player.y = floorY - PLAYER_R;
            player.vy = 0;
            player.onGround = true;
          } else {
            player.onGround = false;
          }
          if (player.y < PLAYER_R) {
            player.y = PLAYER_R;
            player.vy = Math.max(player.vy, 0);
          }

          player.wingPhase += dt * (player.vy < 0 ? 22 : 12);
          player.tilt = Math.max(-0.5, Math.min(1.1, player.vy / 620));

          // Camera follows player.x
          camX += (Math.max(0, player.x - vw / scale * 0.35) - camX) * (1 - Math.exp(-8 * dt));

          // Spawn by world distance
          while (nextObstacleDist < dist + vw / scale + 400) {
            spawnObstacle();
            obstacles[obstacles.length - 1].x = nextObstacleDist;
          }
          while (nextCoinTrain < dist + vw / scale + 300) {
            spawnCoins();
            const n = coinList.length;
            for (let i = 0; i < n; i++) {
              const c = coinList[coinList.length - 1 - i];
              if (c) c.x = nextCoinTrain - dist + (i % 5) * 34;
            }
            nextCoinTrain += 700 + Math.random() * 500;
          }

          // Move obstacles & coins with the world
          for (const ob of obstacles) ob.x -= speed * dt;
          for (const c of coinList) c.x -= speed * dt;

          // Score when passing obstacle
          for (const ob of obstacles) {
            if (!ob.scored && ob.x + ob.w < player.x - PLAYER_R) {
              ob.scored = true;
              scoreCount += 10;
              setScore(scoreCount);
              soundFX.playEmote();
            }
          }
          // Cull far-behind
          while (obstacles.length > 0 && obstacles[0].x < camX - 220) obstacles.shift();
          while (coinList.length > 0 && coinList[0].x < camX - 160) coinList.shift();

          if (streakTimer > 0) {
            streakTimer = Math.max(0, streakTimer - dt);
            if (streakTimer === 0 && coinStreak > 0) {
              coinStreak = 0;
              setStreak(0);
            }
          }

          // Coin pickup (+ streak bonus!)
          for (const c of coinList) {
            if (!c.taken && Math.hypot(c.x - player.x, c.y - player.y) < PLAYER_R + 14) {
              c.taken = true;
              coinCount += 1;
              coinStreak += 1;
              streakTimer = 2.4;
              const streakBonus = coinStreak >= 3 ? Math.min(15, coinStreak * 2) : 0;
              scoreCount += 5 + streakBonus;
              setScore(scoreCount);
              setCoins(coinCount);
              setStreak(coinStreak);
              burst(c.x, c.y, coinStreak >= 3 ? '#34D399' : '#FDE047', 9);
              soundFX.playGem();
            }
          }

          if (rival && !isSimulation) {
            rivalSimScore += dt * (9.5 + Math.random() * 4.5);
            rivalSyncAccum += dt;
            if (rivalSyncAccum >= 0.4) {
              rivalSyncAccum = 0;
              const roundedRival = Math.round(rivalSimScore);
              setRivalScore(roundedRival);
              onScoreUpdateRef.current?.(
                scoreCount,
                roundedRival,
                scoreCount >= roundedRival ? 'You Lead!' : `${rival.name} Leading`
              );
            }
          }

          // Collisions
          for (const ob of obstacles) {
            const withinX = player.x + PLAYER_R * 0.72 > ob.x && player.x - PLAYER_R * 0.72 < ob.x + ob.w;
            if (!withinX) continue;
            const hitTop = player.y - PLAYER_R * 0.78 < ob.gapY;
            const hitBottom = player.y + PLAYER_R * 0.78 > ob.gapY + ob.gapH;
            if (hitTop || hitBottom) {
              burst(player.x, player.y, '#FDBA74', 22);
              die();
              break;
            }
          }
          if (!deadFlag && player.onGround && player.y >= floorY - PLAYER_R - 1) {
            // standing is safe; hazard only via obstacles
          }
        }
      }

      // Particles tick
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 300 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      // Ground texture marks
      trailMarks.push({ x: player.x, y: WORLD_H - GROUND_H + 8, a: 0.5 });
      while (trailMarks.length > 40) trailMarks.shift();

      // ==== RENDER ====
      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      sky.addColorStop(0, '#1A1030');
      sky.addColorStop(0.5, '#4A1C2E');
      sky.addColorStop(1, '#7C2D12');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw / scale, WORLD_H);

      // Sun
      ctx.save();
      ctx.translate(vw / scale * 0.78, 92);
      const sunG = ctx.createRadialGradient(0, 0, 8, 0, 0, 60);
      sunG.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
      sunG.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(0, 0, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Far mountains (parallax)
      ctx.fillStyle = 'rgba(30, 17, 42, 0.85)';
      const mOff = -(dist * 0.16) % 640;
      for (let i = -1; i < vw / scale / 640 + 2; i++) {
        const bx = mOff + i * 640;
        ctx.beginPath();
        ctx.moveTo(bx, WORLD_H - GROUND_H);
        ctx.lineTo(bx + 160, 190);
        ctx.lineTo(bx + 320, 320);
        ctx.lineTo(bx + 470, 150);
        ctx.lineTo(bx + 640, WORLD_H - GROUND_H);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      ctx.translate(-camX, 0);

      // Ground
      const groundGrad = ctx.createLinearGradient(0, WORLD_H - GROUND_H, 0, WORLD_H);
      groundGrad.addColorStop(0, '#3B1D12');
      groundGrad.addColorStop(1, '#1C0E08');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(camX, WORLD_H - GROUND_H, vw / scale + 240, GROUND_H);
      ctx.fillStyle = '#F97316';
      ctx.fillRect(camX, WORLD_H - GROUND_H, vw / scale + 240, 4);

      // Lava cracks
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
      ctx.lineWidth = 2.5;
      const crackOff = (dist * 1.0) % 130;
      for (let i = 0; i < vw / scale / 130 + 2; i++) {
        const lx = camX + i * 130 + crackOff;
        ctx.beginPath();
        ctx.moveTo(lx, WORLD_H - GROUND_H + 14);
        ctx.lineTo(lx + 16, WORLD_H - GROUND_H + 40);
        ctx.lineTo(lx - 6, WORLD_H - GROUND_H + 62);
        ctx.stroke();
      }

      // Trail marks
      for (const t of trailMarks) {
        ctx.fillStyle = `rgba(251, 146, 60, ${t.a * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        t.a -= dt * 0.35;
      }

      // Obstacles (lava columns with gaps)
      for (const ob of obstacles) {
        const topH = ob.gapY;
        const botY = ob.gapY + ob.gapH;
        const botH = WORLD_H - GROUND_H - botY;
        const grad = ctx.createLinearGradient(ob.x, 0, ob.x + ob.w, 0);
        grad.addColorStop(0, '#7C2D12');
        grad.addColorStop(0.5, ob.kind === 'spike' ? '#B45309' : '#92400E');
        grad.addColorStop(1, '#5B240E');
        ctx.fillStyle = grad;
        if (topH > 0) {
          ctx.beginPath();
          ctx.roundRect(ob.x, -20, ob.w, topH + 20, 8);
          ctx.fill();
        }
        if (botH > 0) {
          ctx.beginPath();
          ctx.roundRect(ob.x, botY, ob.w, botH + 6, 8);
          ctx.fill();
        }
        // glowing rims
        ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
        if (topH > 0) ctx.fillRect(ob.x + 3, topH - 5, ob.w - 6, 3.4);
        if (botH > 0) ctx.fillRect(ob.x + 3, botY + 2, ob.w - 6, 3.4);
        if (ob.kind === 'spike') {
          ctx.fillStyle = '#FDE047';
          for (let k = 0; k < 3; k++) {
            const sxp = ob.x + 8 + k * 13;
            if (topH > 18) {
              ctx.beginPath();
              ctx.moveTo(sxp - 5, topH - 4);
              ctx.lineTo(sxp, topH + 9);
              ctx.lineTo(sxp + 5, topH - 4);
              ctx.closePath();
              ctx.fill();
            }
            if (botH > 18) {
              ctx.beginPath();
              ctx.moveTo(sxp - 5, botY + 4);
              ctx.lineTo(sxp, botY - 9);
              ctx.lineTo(sxp + 5, botY + 4);
              ctx.closePath();
              ctx.fill();
            }
          }
        }
      }

      // Coins
      for (const c of coinList) {
        if (c.taken) continue;
        const bob = Math.sin(now * 0.004 + c.phase) * 4;
        ctx.save();
        ctx.translate(c.x, c.y + bob);
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(-2.5, -2.5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dragon (2D side view)
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.tilt);
      const flap = Math.sin(player.wingPhase);
      // tail
      ctx.strokeStyle = playerPalette.secondary;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, 4);
      ctx.quadraticCurveTo(-30, 8 + flap * 4, -40, 2 + flap * 7);
      ctx.stroke();
      // wing (behind)
      ctx.fillStyle = playerPalette.wing;
      ctx.save();
      ctx.rotate(flap * 0.55);
      ctx.beginPath();
      ctx.ellipse(-3, -8, 17, 9, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // body
      ctx.fillStyle = playerPalette.primary;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // belly
      ctx.fillStyle = playerPalette.belly;
      ctx.beginPath();
      ctx.ellipse(2, 5, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // wing (front)
      ctx.fillStyle = playerPalette.wingEdge;
      ctx.save();
      ctx.rotate(flap * 0.7);
      ctx.beginPath();
      ctx.ellipse(1, -9, 14, 7, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // head
      ctx.fillStyle = playerPalette.primary;
      ctx.beginPath();
      ctx.arc(15, -3, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // snout
      ctx.fillStyle = playerPalette.accent;
      ctx.beginPath();
      ctx.roundRect(20, -6, 9, 6, 2.5);
      ctx.fill();
      // horn
      ctx.fillStyle = playerPalette.horn;
      ctx.beginPath();
      ctx.moveTo(12, -11);
      ctx.lineTo(15, -18);
      ctx.lineTo(17, -10.5);
      ctx.closePath();
      ctx.fill();
      // eye
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(17, -4.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(18, -5.4, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore(); // cam
      ctx.restore(); // world scale

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [playerPalette, playerPattern, runKey, rival, isSimulation]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handleTouch}
        className="block w-full h-full touch-none"
      />

      {/* HUD */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 pointer-events-none">
        <div className="px-4 py-2 rounded-2xl bg-slate-950/75 border border-orange-400/40 backdrop-blur flex items-center gap-4">
          <span className="text-xs font-bold text-orange-300 uppercase tracking-wider flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" /> Flame Hopper
          </span>
          <span className="text-lg font-bold text-white font-mono-num leading-none">{score}</span>
          <span className="text-xs font-bold text-amber-300 flex items-center gap-1 font-mono-num">
            <Trophy className="w-3.5 h-3.5" /> {best}
          </span>
          <span className="text-xs font-bold text-yellow-300 flex items-center gap-1 font-mono-num">
            <Zap className="w-3.5 h-3.5" /> {phase === 'dead' ? finalCoins : coins}
          </span>
          {streak >= 3 && phase === 'running' && (
            <span className="text-xs font-bold text-emerald-300 font-mono-num">
              {streak}x Chain!
            </span>
          )}
          {rival && !isSimulation && (
            <span className="text-xs font-semibold text-amber-200 font-mono-num border-l border-slate-700 pl-3">
              {rival.name}: {rivalScore}
            </span>
          )}
        </div>
      </div>

      <div className="absolute top-4 right-4 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setRunKey((k) => k + 1);
            resetRun();
          }}
          className="px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
        <button
          type="button"
          onClick={onExit}
          className="px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-xs font-bold cursor-pointer transition-colors"
        >
          Back to Courtyard
        </button>
      </div>

      {phase === 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-slate-950/85 border border-orange-400/40 rounded-3xl px-8 py-6 text-center backdrop-blur max-w-md mx-4">
            <h3 className="text-xl font-bold text-orange-300">Flame Hopper</h3>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Hold <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white font-bold">D</kbd> to
              fly forward — release it and you stall backwards!
              <br />
              Tap <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white font-bold">Space</kbd>{' '}
              to flap your wings and rise.
              <br />
              Thread the lava columns, chain coins, don&apos;t touch the rock!
            </p>
            <p className="text-xs text-slate-400 mt-3">Press D or Space to launch</p>
          </div>
        </div>
      )}

      {phase === 'dead' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-slate-950/85 border border-rose-400/40 rounded-3xl px-8 py-6 text-center backdrop-blur max-w-sm mx-4">
            <h3 className="text-xl font-bold text-rose-300">Singed! Crash Landing</h3>
            <p className="text-sm text-slate-300 mt-2">
              Score <span className="font-bold text-white font-mono-num">{score}</span> · Coins{' '}
              <span className="font-bold text-amber-300 font-mono-num">{finalCoins}</span> · Best{' '}
              <span className="font-bold text-amber-300 font-mono-num">{best}</span>
            </p>
            {!isSimulation && earnedScales > 0 && (
              <p className="text-xs font-bold text-emerald-300 mt-1.5 font-mono-num">
                +{earnedScales} Scales Earned!
              </p>
            )}
            {rival && !isSimulation && (
              <p className="text-xs text-amber-200 mt-1 font-mono-num">
                {score >= rivalScore
                  ? `Beat ${rival.name} (${score} - ${rivalScore})!`
                  : `${rival.name} led (${rivalScore} - ${score})`}
              </p>
            )}
            <p className="text-xs text-slate-400 mt-3">Press D or Space to try again</p>
          </div>
        </div>
      )}

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[11px] text-slate-400 pointer-events-none">
        {playerName} · Hold D = forward · Space = flap
      </div>
    </div>
  );
};
