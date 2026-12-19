import {
  Dragon,
  DragonCosmeticId,
  EnergyBlast,
  FloatingText,
  MountainCloud,
  Particle,
  ScorchMark,
  Treasure,
} from '../types/game';
import { ELDER_RADIUS_THRESHOLD, WORLD_HEIGHT, WORLD_WIDTH } from './constants';
import { TAIL_STAB_DURATION } from './abilities';

export interface RenderContextState {
  terrainCanvas: HTMLCanvasElement;
  player: Dragon;
  dragons: Dragon[];
  treasures: Treasure[];
  clouds: MountainCloud[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  scorchMarks?: ScorchMark[];
  energyBlasts?: EnergyBlast[];
  cameraX: number;
  cameraY: number;
  zoom: number;
  time: number;
}

export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: RenderContextState
) {
  const {
    terrainCanvas,
    player,
    dragons,
    treasures,
    clouds,
    particles,
    floatingTexts,
    scorchMarks,
    energyBlasts,
    cameraX,
    cameraY,
    zoom,
    time,
  } = state;

  ctx.save();
  ctx.fillStyle = '#234B2D';
  ctx.fillRect(0, 0, width, height);

  // Transform to world camera
  ctx.translate(width / 2, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cameraX, -cameraY);

  const halfW = width / 2 / zoom + 160;
  const halfH = height / 2 / zoom + 160;
  const minX = cameraX - halfW;
  const maxX = cameraX + halfW;
  const minY = cameraY - halfH;
  const maxY = cameraY + halfH;

  // 1. Blit pre-rendered Fantasy Kingdom terrain slice
  const terrainScale = terrainCanvas.width / WORLD_WIDTH; // 0.5
  const sx = Math.max(0, Math.floor(minX * terrainScale));
  const sy = Math.max(0, Math.floor(minY * terrainScale));
  const sx2 = Math.min(terrainCanvas.width, Math.ceil(maxX * terrainScale));
  const sy2 = Math.min(terrainCanvas.height, Math.ceil(maxY * terrainScale));
  const sw = sx2 - sx;
  const sh = sy2 - sy;

  if (sw > 0 && sh > 0) {
    ctx.drawImage(
      terrainCanvas,
      sx,
      sy,
      sw,
      sh,
      sx / terrainScale,
      sy / terrainScale,
      sw / terrainScale,
      sh / terrainScale
    );
  }

  // Subtle animated ambient water sparkles across visible area
  drawWaterShimmer(ctx, minX, maxX, minY, maxY, time);

  // 1b. Charred black scorch marks on the ground from fire effects
  if (scorchMarks && scorchMarks.length > 0) {
    drawScorchMarks(ctx, scorchMarks, minX, maxX, minY, maxY);
  }

  // 2. Treasures (Coins, Gems, Chests)
  for (let i = 0; i < treasures.length; i++) {
    const t = treasures[i];
    if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) continue;
    drawTreasure(ctx, t, time);
  }

  // 3. Particles (under/around dragons)
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha * (p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Dragons sorted by altitude (grounded first, flying on top!), then by size
  const visibleDragons = dragons
    .filter((d) => d.x >= minX && d.x <= maxX && d.y >= minY && d.y <= maxY)
    .sort((a, b) => {
      const aAir = a.isFlying ? 1 : 0;
      const bAir = b.isFlying ? 1 : 0;
      if (aAir !== bAir) return aAir - bAir;
      return a.radius - b.radius;
    });

  // Draw shadows first
  for (const d of visibleDragons) {
    if (d.isHiddenInCloud && !d.isPlayer) continue;
    drawDragonShadow(ctx, d);
  }

  // Draw dragons that are NOT hidden inside clouds (or player hidden inside cloud so player stays visible)
  for (const d of visibleDragons) {
    if (d.isHiddenInCloud && !d.isPlayer) continue;
    const relation = d.isPlayer
      ? 'self'
      : d.radius >= player.radius * 1.15
        ? 'danger'
        : player.radius >= d.radius * 1.15
          ? 'prey'
          : 'neutral';
    drawCuteDragon(ctx, d, time, false, relation);
  }

  // 5. Fluffy Mountain Clouds (drawn ABOVE smaller dragons to shelter them!)
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    if ((c.opacity ?? 1) <= 0.01) continue;
    if (
      c.x + c.radius * 1.5 < minX ||
      c.x - c.radius * 1.5 > maxX ||
      c.y + c.radius * 1.5 < minY ||
      c.y - c.radius * 1.5 > maxY
    ) {
      continue;
    }
    const playerInsideThis = player.isHiddenInCloud && player.cloudId === c.id;
    const playerNearby = Math.hypot(player.x - c.x, player.y - c.y) < c.radius + player.radius + 45;
    drawMountainCloud(ctx, c, time, playerInsideThis, playerNearby, player.radius < ELDER_RADIUS_THRESHOLD);
  }

  // When the player is inside/under a cloud, softly reveal the player AND any other dragons
  // tucked under clouds (smaller or bigger than you), as long as they are NOT flying above as Giant Elders!
  if (player.isHiddenInCloud) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    for (const d of visibleDragons) {
      if (d.isPlayer) continue;
      if (!d.isHiddenInCloud) continue;
      if (d.radius >= ELDER_RADIUS_THRESHOLD) continue;
      const relation =
        d.radius >= player.radius * 1.15
          ? 'danger'
          : player.radius >= d.radius * 1.15
            ? 'prey'
            : 'neutral';
      drawCuteDragon(ctx, d, time, false, relation);
    }
    drawCuteDragon(ctx, player, time, false, 'self');
    ctx.restore();
  }

  // Giant Elders fly ABOVE the mountain clouds! Redraw Giant Elders that happen to cross a cloud
  for (const d of visibleDragons) {
    if (d.radius >= ELDER_RADIUS_THRESHOLD) {
      const relation = d.isPlayer ? 'self' : 'danger';
      drawCuteDragon(ctx, d, time, false, relation);
    }
  }

  // 5b. Roar Energy Blasts (blasting energy shockwaves over dragons)
  if (energyBlasts && energyBlasts.length > 0) {
    drawEnergyBlasts(ctx, energyBlasts);
  }

  // 6. Floating score / chomp popups
  for (let i = 0; i < floatingTexts.length; i++) {
    const ft = floatingTexts[i];
    if (ft.x < minX || ft.x > maxX || ft.y < minY || ft.y > maxY) continue;
    const progress = 1 - ft.life / ft.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * progress);
    ctx.font = `700 ${Math.round(16 * ft.scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();
}

function drawWaterShimmer(
  ctx: CanvasRenderingContext2D,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  time: number
) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  const step = 280;
  const startX = Math.floor(minX / step) * step;
  const startY = Math.floor(minY / step) * step;
  for (let gx = startX; gx <= maxX; gx += step) {
    for (let gy = startY; gy <= maxY; gy += step) {
      // Only draw sparkles near the main diagonal river corridor
      const riverY = 1400 + (gx / WORLD_WIDTH) * 3650;
      if (Math.abs(gy - riverY) < 180) {
        const pulse = Math.sin(time * 2.5 + gx * 0.01 + gy * 0.02);
        if (pulse > 0.35) {
          ctx.beginPath();
          ctx.arc(gx + Math.sin(gy) * 40, gy + Math.cos(gx) * 30, 3 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}

function drawTreasure(ctx: CanvasRenderingContext2D, t: Treasure, time: number) {
  const bob = Math.sin(time * 3.2 + t.phase) * 2.5;
  ctx.save();
  ctx.translate(t.x, t.y + bob);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(2, t.radius * 0.72 - bob, t.radius * 0.8, t.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (t.type === 'coin') {
    const spinWidth = 0.65 + 0.35 * Math.abs(Math.cos(time * 2.8 + t.phase));
    ctx.scale(spinWidth, 1);

    // Gold coin rim
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bright gold face
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, t.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Center shine slit
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(-1.5, -t.radius * 0.38, 3, t.radius * 0.76);
  } else if (t.type === 'gem') {
    const gemColors: Record<string, { main: string; light: string; dark: string }> = {
      ruby: { main: '#F43F5E', light: '#FDA4AF', dark: '#9F1239' },
      sapphire: { main: '#38BDF8', light: '#BAE6FD', dark: '#0369A1' },
      emerald: { main: '#10B981', light: '#A7F3D0', dark: '#065F46' },
      amethyst: { main: '#C084FC', light: '#E9D5FF', dark: '#6B21A8' },
    };
    const c = gemColors[t.gemColor || 'ruby'];
    const r = t.radius;

    // Faceted diamond/hex gem
    ctx.fillStyle = c.main;
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.85, -r * 0.28);
    ctx.lineTo(r * 0.68, r * 0.82);
    ctx.lineTo(-r * 0.68, r * 0.82);
    ctx.lineTo(-r * 0.85, -r * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top bright facet
    ctx.fillStyle = c.light;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(r * 0.45, -r * 0.2);
    ctx.lineTo(0, r * 0.12);
    ctx.lineTo(-r * 0.45, -r * 0.2);
    ctx.closePath();
    ctx.fill();

    // Twinkle glint
    const glint = Math.max(0, Math.sin(time * 4.5 + t.phase));
    if (glint > 0.5) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.42, 2.5 * glint, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Ornate Treasure Chest
    const w = t.radius * 1.9;
    const h = t.radius * 1.45;

    // Warm golden glow under chest
    const glow = 0.25 + 0.12 * Math.sin(time * 3 + t.phase);
    ctx.fillStyle = `rgba(251, 191, 36, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, 0, t.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Chest wooden base
    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 5);
    ctx.fill();
    ctx.stroke();

    // Chest lid top highlight
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h * 0.46, [4, 4, 0, 0]);
    ctx.fill();

    // Gold straps
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(-w * 0.34, -h / 2, w * 0.14, h);
    ctx.fillRect(w * 0.2, -h / 2, w * 0.14, h);

    // Center gold clasp
    ctx.fillStyle = '#FDE047';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-5, -4, 10, 10, 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawDragonShadow(ctx: CanvasRenderingContext2D, d: Dragon) {
  const r = d.radius;
  const wingFold = typeof d.wingFold === 'number' ? d.wingFold : d.isFlying === false ? 1 : 0;
  const airFactor = 1 - wingFold;
  const flap = Math.sin(d.wingPhase) * airFactor;
  ctx.save();
  ctx.translate(
    d.x + r * (0.2 + airFactor * 0.35),
    d.y + r * (0.26 + airFactor * 0.59)
  );
  ctx.rotate(d.angle);
  ctx.fillStyle = `rgba(15, 23, 42, ${0.28 - airFactor * 0.06})`;

  // Body shadow
  ctx.beginPath();
  ctx.ellipse(0, 0, r * (0.86 + airFactor * 0.09), r * (0.58 - airFactor * 0.02), 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing shadows only appear when wings unfold in flight
  if (airFactor > 0.08) {
    ctx.globalAlpha = airFactor;
    const wingSpan = r * (1.25 - flap * 0.18) * (0.45 + airFactor * 0.55);
    ctx.beginPath();
    ctx.ellipse(-r * 0.05, -wingSpan * 0.72, r * 0.52, wingSpan * 0.55, -0.2, 0, Math.PI * 2);
    ctx.ellipse(-r * 0.05, wingSpan * 0.72, r * 0.52, wingSpan * 0.55, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawCuteDragon(
  ctx: CanvasRenderingContext2D,
  d: Dragon,
  time: number,
  isPreview = false,
  relation: 'self' | 'prey' | 'danger' | 'neutral' = 'self'
) {
  const r = d.radius;
  const isElder = r >= ELDER_RADIUS_THRESHOLD;
  const wingFold = typeof d.wingFold === 'number' ? d.wingFold : d.isFlying === false ? 1 : 0;
  const airFactor = Math.max(0, Math.min(1, 1 - wingFold));
  const flap = Math.sin(d.wingPhase) * airFactor; // -1 to 1 when flying, 0 when wings folded
  const wingSpread = 1.0 + flap * 0.22;
  const walkPhase = d.walkPhase ?? 0;
  const walkStride = wingFold * Math.min(1, Math.max(0, (d.speed - 16) / 110));
  const tailWag = Math.sin(d.tailPhase) * (0.2 + airFactor * 0.14);
  const p = d.palette;

  ctx.save();
  ctx.translate(d.x, d.y);
  if (!isPreview && airFactor > 0.01) {
    const liftScale = 1 + airFactor * 0.065;
    ctx.scale(liftScale, liftScale);
  }

  // Subtle danger/prey ring on world map (not in preview)
  if (!isPreview && !d.isPlayer) {
    if (relation === 'danger') {
      ctx.save();
      ctx.strokeStyle = isElder ? 'rgba(239, 68, 68, 0.55)' : 'rgba(249, 115, 22, 0.42)';
      ctx.lineWidth = isElder ? 3.5 : 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (relation === 'prey') {
      ctx.save();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Spawn protection shimmer or eat happiness pulse
  if (d.spawnProtection > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(d.angle);

  // Equipped Aura Trail behind tail
  if (d.cosmetics?.trail) {
    drawDragonTrail(ctx, r, d.cosmetics.trail, time, d.tailPhase);
  }

  // Boost wind streak behind dragon
  if (d.isBoosting) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.lineCap = 'round';
    for (const oy of [-r * 0.5, r * 0.5]) {
      ctx.beginPath();
      ctx.moveTo(-r * 1.1, oy);
      ctx.lineTo(-r * 2.0, oy * 1.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Back-layered Accessories (Capes, Scarf Streamers, Celestial Mantle)
  if (d.cosmetics?.accessory === 'acc_cape') {
    drawDragonCape(ctx, r, d.tailPhase);
  } else if (d.cosmetics?.accessory === 'acc_scarf') {
    drawDragonScarfTail(ctx, r, d.tailPhase);
  } else if (d.cosmetics?.accessory === 'acc_angelwings' && wingFold < 0.85) {
    drawDragonAngelWings(ctx, r, flap, wingFold);
  }

  if (d.customSprite) {
    // Walking paws peeking beneath belly when standing/walking
    if (wingFold > 0.2) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (wingFold - 0.2) / 0.45);
      ctx.fillStyle = p.secondary;
      for (const side of [-1, 1]) {
        const frontStride = Math.sin(walkPhase + (side < 0 ? 0 : Math.PI)) * r * 0.14 * walkStride;
        const rearStride = Math.sin(walkPhase + (side < 0 ? Math.PI : 0)) * r * 0.14 * walkStride;
        ctx.beginPath();
        ctx.ellipse(r * 0.2 + frontStride, side * r * 0.56, r * 0.16, r * 0.12, side * 0.25, 0, Math.PI * 2);
        ctx.ellipse(-r * 0.32 + rearStride, side * r * 0.56, r * 0.17, r * 0.12, side * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const drawSize = r * 4.16;
    ctx.save();
    // Standing/walking: slightly tucked narrower profile; flying: lively flapping stretch
    const stanceWidth = 1 - wingFold * 0.12;
    ctx.scale(1 - flap * 0.035, (1 + flap * 0.11) * stanceWidth);
    ctx.drawImage(d.customSprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();

    if (isElder) {
      ctx.save();
      ctx.translate(r * 0.44, 0);
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(1.5, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.18);
      ctx.lineTo(-r * 0.23, -r * 0.28);
      ctx.lineTo(-r * 0.12, -r * 0.05);
      ctx.lineTo(-r * 0.3, 0);
      ctx.lineTo(-r * 0.12, r * 0.05);
      ctx.lineTo(-r * 0.23, r * 0.28);
      ctx.lineTo(-r * 0.1, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (d.customEyesOverlay) {
      const lookDiff = normalizeAngle(d.targetAngle - d.angle);
      const pupilShiftY = Math.sin(lookDiff) * r * 0.045;
      const pupilShiftX = Math.cos(lookDiff) * r * 0.035;

      for (const side of [-1, 1]) {
        const ex = r * 0.68;
        const ey = side * r * 0.22;
        const er = r * 0.135;

        if (d.isBlinking) {
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = Math.max(1.8, r * 0.065);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(ex, ey, er * 0.7, side > 0 ? 0.2 : Math.PI - 0.2, side > 0 ? Math.PI - 0.2 : 0.2, side < 0);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = Math.max(1.2, r * 0.04);
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isElder ? '#991B1B' : '#0F172A';
          ctx.beginPath();
          ctx.arc(ex + pupilShiftX + r * 0.02, ey + pupilShiftY, er * 0.58, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex + pupilShiftX + r * 0.045, ey + pupilShiftY - er * 0.22, er * 0.24, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (d.cosmetics?.accessory === 'acc_backpack') {
      drawDragonBackpack(ctx, r, -r * 0.16);
    } else if (d.cosmetics?.accessory === 'acc_bowtie') {
      drawDragonBowtie(ctx, r, r * 0.34);
    } else if (d.cosmetics?.accessory === 'acc_bandana') {
      drawDragonBandana(ctx, r, r * 0.32);
    } else if (d.cosmetics?.accessory === 'acc_amulet') {
      drawDragonAmulet(ctx, r, r * 0.32, time);
    } else if (d.cosmetics?.accessory === 'acc_scarf') {
      drawDragonScarfCollar(ctx, r, r * 0.34);
    }
    if (d.cosmetics?.accessory === 'acc_glasses') {
      ctx.save();
      ctx.translate(r * 0.56, 0);
      drawDragonGlasses(ctx, r);
      ctx.restore();
    } else if (d.cosmetics?.accessory === 'acc_monocle') {
      ctx.save();
      ctx.translate(r * 0.56, 0);
      drawDragonMonocle(ctx, r);
      ctx.restore();
    }
    if (d.cosmetics?.hat) {
      ctx.save();
      ctx.translate(r * 0.56, 0);
      drawDragonHat(ctx, r, d.cosmetics.hat, time);
      ctx.restore();
    }
  } else {
    // 1. Long Wiggly Tapering Tail (2x length) with Venomous Stinger Tip
  ctx.save();
  const tailLen = r * 2.5;
  const stabTimer = d.tailStabTimer ?? 0;
  const isStabbing = stabTimer > 0;
  const stabProgress = isStabbing ? 1 - Math.min(1, stabTimer / TAIL_STAB_DURATION) : 0;
  const stabPulse = isStabbing ? Math.sin(stabProgress * Math.PI) : 0;

  // Compute local tip coordinates (whip around toward target direction when stabbing!)
  let tipX = -r * 0.65 - tailLen;
  let tipY = Math.sin(d.tailPhase) * r * 0.68;
  let midX = -r * 0.65 - tailLen * 0.48;
  let midY = tailWag * r * 0.85;
  let ctrl2X = -r * 0.65 - tailLen * 0.78;
  let ctrl2Y = Math.cos(d.tailPhase * 0.8) * r * 0.52;

  if (isStabbing) {
    let relStab = (d.tailStabAngle ?? d.angle) - d.angle;
    while (relStab > Math.PI) relStab -= Math.PI * 2;
    while (relStab < -Math.PI) relStab += Math.PI * 2;
    const baseX = -r * 0.65;
    const isSideStab =
      d.tailStabZone === 'LEFT' ||
      d.tailStabZone === 'RIGHT' ||
      (!d.tailStabZone && Math.abs(relStab) > 0.65);

    if (isSideStab) {
      // Target is LEFT or RIGHT -> whip the tail cleanly from that side without extending
      const swingSide = d.tailStabZone === 'LEFT' ? -1 : d.tailStabZone === 'RIGHT' ? 1 : relStab >= 0 ? 1 : -1;
      let deltaFromRear = relStab - Math.PI;
      while (deltaFromRear > Math.PI) deltaFromRear -= Math.PI * 2;
      while (deltaFromRear < -Math.PI) deltaFromRear += Math.PI * 2;
      if (Math.abs(deltaFromRear) < 0.01) deltaFromRear = swingSide * Math.PI;
      const swingAngle = Math.PI + deltaFromRear * stabPulse;
      const midAngle = Math.PI + deltaFromRear * stabPulse * 0.55 + swingSide * 0.28 * stabPulse;
      const ctrl2Angle = Math.PI + deltaFromRear * stabPulse * 0.85 + swingSide * 0.14 * stabPulse;

      tipX = baseX + Math.cos(swingAngle) * tailLen;
      tipY = Math.sin(swingAngle) * tailLen;
      midX = baseX + Math.cos(midAngle) * (tailLen * 0.48);
      midY = Math.sin(midAngle) * (tailLen * 0.48);
      ctrl2X = baseX + Math.cos(ctrl2Angle) * (tailLen * 0.78);
      ctrl2Y = Math.sin(ctrl2Angle) * (tailLen * 0.78);
    } else {
      // Target is FRONT or BELOW (or no side target) -> curl straight underneath/below the belly
      // (no sideways swing, strictly constant tailLen!)
      const forwardFrac = stabPulse;
      const dirX = Math.cos(relStab);
      const dirY = Math.sin(relStab);
      const endTipX = baseX + dirX * tailLen;
      const endTipY = dirY * tailLen;

      // Slide cleanly down the centerline underneath the dragon (tucking under belly then poking out front)
      const restTipX = baseX - tailLen;
      const restTipY = Math.sin(d.tailPhase) * r * 0.68 * (1 - forwardFrac);
      // Use a smooth cosine arc along X so it visually dips under the body and emerges straight ahead
      const archProgress = Math.cos((1 - forwardFrac) * Math.PI); // -1 at rest -> +1 at peak
      const clampedX = baseX + archProgress * tailLen;
      const blendedTipX =
        d.tailStabZone === 'BELOW'
          ? baseX + (dirX * tailLen * 0.65 - tailLen * (1 - forwardFrac)) * (0.4 + 0.6 * forwardFrac)
          : Math.min(endTipX, clampedX);
      const blendedTipY =
        d.tailStabZone === 'BELOW'
          ? restTipY + endTipY * 0.55 * forwardFrac
          : restTipY * (1 - forwardFrac) + endTipY * forwardFrac * 0.45;

      tipX = Math.max(restTipX, Math.min(endTipX, blendedTipX));
      tipY = blendedTipY;
      // Keep control points straight along the centerline under the belly (never bulging left/right!)
      midX = baseX + (tipX - baseX) * 0.38;
      midY = tipY * 0.25;
      ctrl2X = baseX + (tipX - baseX) * 0.72;
      ctrl2Y = tipY * 0.65;
    }
  }

  ctx.fillStyle = p.primary;
  ctx.strokeStyle = p.secondary;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, -r * 0.24);
  ctx.bezierCurveTo(midX, midY - r * 0.16, ctrl2X, ctrl2Y - r * 0.11, tipX, tipY);
  ctx.bezierCurveTo(ctrl2X, ctrl2Y + r * 0.11, midX, midY + r * 0.16, -r * 0.52, r * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Venom slash trail during active stab
  if (isStabbing) {
    ctx.save();
    ctx.strokeStyle = '#4ADE80';
    ctx.globalAlpha = 0.8 * stabPulse;
    ctx.lineWidth = Math.max(3, r * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, 0);
    ctx.bezierCurveTo(midX, midY, ctrl2X, ctrl2Y, tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.stroke();
    ctx.restore();
  }

  // Sharp Venomous Stinger Tip (emerald-violet venom glow at tail end!)
  ctx.save();
  const tipAngle = Math.atan2(tipY - ctrl2Y, tipX - ctrl2X);
  ctx.translate(tipX, tipY);
  ctx.rotate(tipAngle);

  // Subtle venom aura around stinger tip (flares brightly when stabbing)
  const glowR = isStabbing ? r * (0.48 + 0.35 * stabPulse) : r * 0.28;
  const glowGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
  glowGrad.addColorStop(0, isStabbing ? 'rgba(74, 222, 128, 0.92)' : 'rgba(74, 222, 128, 0.42)');
  glowGrad.addColorStop(0.55, isStabbing ? 'rgba(168, 85, 247, 0.58)' : 'rgba(168, 85, 247, 0.16)');
  glowGrad.addColorStop(1, 'rgba(34, 197, 94, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isStabbing ? '#4ADE80' : p.accent;
  ctx.strokeStyle = isStabbing ? '#14532D' : p.secondary;
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  if (d.pattern === 'hearts' && !isStabbing) {
    drawTinyHeart(ctx, 0, 0, r * 0.25);
    ctx.fill();
    ctx.stroke();
  } else {
    // Sleek barbed venomous stinger blade
    ctx.beginPath();
    ctx.moveTo(r * 0.34, 0);
    ctx.quadraticCurveTo(-r * 0.04, -r * 0.22, -r * 0.22, -r * 0.1);
    ctx.lineTo(-r * 0.1, 0);
    ctx.lineTo(-r * 0.22, r * 0.1);
    ctx.quadraticCurveTo(-r * 0.04, r * 0.22, r * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Venom drop bead on tip
    ctx.fillStyle = '#86EFAC';
    ctx.beginPath();
    ctx.arc(r * 0.3, 0, Math.max(2, r * 0.075), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();

  // 2. Cute Stubby Little Paws (animated quadruped gait when walking, tucked when flying)
  ctx.fillStyle = p.secondary;
  for (const side of [-1, 1]) {
    const rearStride = Math.sin(walkPhase + (side < 0 ? Math.PI : 0)) * r * 0.16 * walkStride;
    ctx.beginPath();
    ctx.ellipse(
      -r * 0.34 + rearStride,
      side * r * (0.52 + wingFold * 0.06),
      r * 0.18,
      r * 0.13,
      side * 0.35 + rearStride * 0.4,
      0,
      Math.PI * 2
    );
    ctx.fill();

    if (wingFold > 0.12) {
      const frontStride = Math.sin(walkPhase + (side < 0 ? 0 : Math.PI)) * r * 0.16 * walkStride;
      ctx.save();
      ctx.globalAlpha = Math.min(1, wingFold * 1.15);
      ctx.beginPath();
      ctx.ellipse(
        r * 0.22 + frontStride,
        side * r * 0.51,
        r * 0.16,
        r * 0.12,
        side * 0.25 + frontStride * 0.4,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }
  }

  // 3. Morphing Dragon Wings (under the body while spread, sweeping smoothly up over the back to fold)
  if (wingFold < 0.45) {
    drawMorphingDragonWings(ctx, d, r, flap, wingFold, wingSpread);
  }

  // 4. Plump Rounded Body
  ctx.save();
  ctx.fillStyle = p.primary;
  ctx.strokeStyle = p.secondary;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  ctx.ellipse(-r * 0.08, 0, r * 0.72, r * 0.54, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clip body for skin pattern rendering
  ctx.save();
  ctx.clip();

  // Soft warm highlight along center back
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.05, -r * 0.12, r * 0.55, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body skin patterns
  if (d.pattern === 'classic') {
    // Cute dorsal ridge ovals
    ctx.fillStyle = p.horn;
    for (const bx of [-r * 0.45, -r * 0.2, r * 0.05]) {
      ctx.beginPath();
      ctx.ellipse(bx, 0, r * 0.09, r * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (d.pattern === 'spots') {
    ctx.fillStyle = p.belly;
    const spots = [
      [-r * 0.35, -r * 0.22, r * 0.11],
      [-r * 0.15, r * 0.2, r * 0.12],
      [-r * 0.48, r * 0.14, r * 0.08],
      [r * 0.08, -r * 0.2, r * 0.09],
      [-r * 0.22, -r * 0.02, r * 0.08],
    ];
    for (const [sx, sy, sr] of spots) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (d.pattern === 'stripes') {
    ctx.strokeStyle = p.secondary;
    ctx.lineWidth = Math.max(2.5, r * 0.11);
    ctx.lineCap = 'round';
    for (const bx of [-r * 0.42, -r * 0.16, r * 0.08]) {
      ctx.beginPath();
      ctx.arc(bx + r * 0.12, 0, r * 0.42, Math.PI * 0.68, Math.PI * 1.32);
      ctx.stroke();
    }
  } else if (d.pattern === 'stars') {
    ctx.fillStyle = p.horn;
    drawFourPointStar(ctx, -r * 0.34, -r * 0.16, r * 0.12);
    ctx.fill();
    drawFourPointStar(ctx, -r * 0.06, r * 0.18, r * 0.11);
    ctx.fill();
    drawFourPointStar(ctx, -r * 0.45, r * 0.16, r * 0.09);
    ctx.fill();
  } else if (d.pattern === 'hearts') {
    ctx.fillStyle = p.belly;
    drawTinyHeart(ctx, -r * 0.18, 0, r * 0.16);
    ctx.fill();
    drawTinyHeart(ctx, -r * 0.45, -r * 0.16, r * 0.09);
    ctx.fill();
  }
  ctx.restore();

  // Body crisp outline
  ctx.strokeStyle = p.secondary;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  ctx.ellipse(-r * 0.08, 0, r * 0.72, r * 0.54, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4b. Morphing Dragon Wings over the back as they tuck neatly into folded position
  if (wingFold >= 0.45) {
    drawMorphingDragonWings(ctx, d, r, flap, wingFold, wingSpread);
  }

  if (d.cosmetics?.accessory === 'acc_backpack') {
    drawDragonBackpack(ctx, r, -r * 0.2);
  } else if (d.cosmetics?.accessory === 'acc_bowtie') {
    drawDragonBowtie(ctx, r, r * 0.25);
  } else if (d.cosmetics?.accessory === 'acc_bandana') {
    drawDragonBandana(ctx, r, r * 0.24);
  } else if (d.cosmetics?.accessory === 'acc_amulet') {
    drawDragonAmulet(ctx, r, r * 0.26, time);
  } else if (d.cosmetics?.accessory === 'acc_scarf') {
    drawDragonScarfCollar(ctx, r, r * 0.28);
  }

  // 5. Cute Rounded Dragon Head & Snout
  ctx.save();
  ctx.translate(r * 0.56, 0);

  // Cute Little Horns (swept softly back)
  for (const side of [-1, 1]) {
    ctx.fillStyle = p.horn;
    ctx.strokeStyle = p.secondary;
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, side * r * 0.28);
    ctx.quadraticCurveTo(-r * 0.36, side * r * 0.48, -r * 0.48, side * r * 0.38);
    ctx.quadraticCurveTo(-r * 0.32, side * r * 0.26, -r * 0.16, side * r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Elder Royal Crown / Crest if Giant Elder Dragon!
  if (isElder) {
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = Math.max(1.5, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, -r * 0.18);
    ctx.lineTo(-r * 0.35, -r * 0.28);
    ctx.lineTo(-r * 0.24, -r * 0.05);
    ctx.lineTo(-r * 0.42, 0);
    ctx.lineTo(-r * 0.24, r * 0.05);
    ctx.lineTo(-r * 0.35, r * 0.28);
    ctx.lineTo(-r * 0.22, r * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Head + rounded cute snout shape
  ctx.fillStyle = p.primary;
  ctx.strokeStyle = p.secondary;
  ctx.lineWidth = Math.max(2, r * 0.085);
  ctx.beginPath();
  ctx.ellipse(r * 0.06, 0, r * 0.46, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout tip highlight
  ctx.fillStyle = p.belly;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(r * 0.34, 0, r * 0.14, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Cute rosy cheeks
  ctx.fillStyle = 'rgba(251, 113, 133, 0.48)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(r * 0.08, side * r * 0.31, r * 0.1, r * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny adorable nostrils
  ctx.fillStyle = p.secondary;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(r * 0.4, side * r * 0.11, Math.max(1.5, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }

  // Big Expressive Cartoon Eyes
  const lookDiff = normalizeAngle(d.targetAngle - d.angle);
  const pupilShiftY = Math.sin(lookDiff) * r * 0.045;
  const pupilShiftX = Math.cos(lookDiff) * r * 0.035;

  for (const side of [-1, 1]) {
    const ex = r * 0.12;
    const ey = side * r * 0.24;
    const er = r * 0.14;

    if (d.isBlinking) {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = Math.max(1.8, r * 0.065);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey, er * 0.7, side > 0 ? 0.2 : Math.PI - 0.2, side > 0 ? Math.PI - 0.2 : 0.2, side < 0);
      ctx.stroke();
    } else {
      // Eye sclera
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = p.secondary;
      ctx.lineWidth = Math.max(1.2, r * 0.04);
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute dark pupil
      ctx.fillStyle = isElder ? '#991B1B' : '#0F172A';
      ctx.beginPath();
      ctx.arc(ex + pupilShiftX + r * 0.02, ey + pupilShiftY, er * 0.58, 0, Math.PI * 2);
      ctx.fill();

      // Eye shine catchlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + pupilShiftX + r * 0.045, ey + pupilShiftY - er * 0.22, er * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Head Cosmetics (Eyewear & Hats)
  if (d.cosmetics?.accessory === 'acc_glasses') {
    drawDragonGlasses(ctx, r);
  } else if (d.cosmetics?.accessory === 'acc_monocle') {
    drawDragonMonocle(ctx, r);
  }
  if (d.cosmetics?.hat) {
    drawDragonHat(ctx, r, d.cosmetics.hat, time);
  }

  ctx.restore(); // end head
  } // end preset dragon vs customSprite

  // Happy eat sparkle ring
  if (d.eatFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, d.eatFlash * 2.5);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end rotation

  // 6. Online-Game Dragon Nameplate, Level Badge, Title & Overhead Emote (unrotated)
  if (!isPreview) {
    ctx.save();
    const labelY = -r * 1.18 - 10;
    const isHighlight = d.isPlayer || isElder || d.isChallengedRival || d.isFriend;
    const fontWeight = isHighlight ? '700' : '600';
    const fontSize = isElder ? 12.5 : 11.5;
    ctx.font = `${fontWeight} ${fontSize}px "Plus Jakarta Sans", sans-serif`;

    const prefix = d.isChallengedRival ? '⚔ ' : d.isFriend ? '★ ' : isElder ? '👑 ' : '';
    const lvText = typeof d.level === 'number' ? `Lv.${d.level} ` : '';
    const fullName = `${prefix}${lvText}${d.name}`;
    const textW = ctx.measureText(fullName).width;

    const platePadX = 7;
    const plateW = textW + platePadX * 2;
    const plateH = 18;
    const plateTop = labelY - plateH;

    // Subtle dark nameplate backing for real MMO readability
    ctx.fillStyle = d.isPlayer
      ? 'rgba(15, 23, 42, 0.84)'
      : 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = d.isPlayer
      ? 'rgba(253, 224, 71, 0.72)'
      : d.isChallengedRival
        ? 'rgba(251, 191, 36, 0.75)'
        : d.isFriend
          ? 'rgba(52, 211, 153, 0.65)'
          : isElder
            ? 'rgba(248, 113, 113, 0.65)'
            : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = d.isPlayer || d.isChallengedRival ? 1.4 : 1;
    ctx.beginPath();
    ctx.roundRect(-plateW / 2, plateTop, plateW, plateH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = d.isPlayer
      ? '#FDE047'
      : d.isChallengedRival
        ? '#FBBF24'
        : d.isFriend
          ? '#6EE7B7'
          : isElder
            ? '#FCA5A5'
            : '#F8FAFC';
    ctx.fillText(fullName, 0, plateTop + plateH / 2 + 0.5);

    // Optional guild/tier title under or above nameplate for player/elders/rivals
    if (d.titleTag && (d.isPlayer || isElder || d.isChallengedRival || d.isFriend)) {
      ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
      const titleY = plateTop - 7;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeText(`<${d.titleTag}>`, 0, titleY);
      ctx.fillStyle = d.isPlayer ? '#BAE6FD' : '#CBD5E1';
      ctx.fillText(`<${d.titleTag}>`, 0, titleY);
    }

    // Compact HP bar in competitive modes (when dragon has maxHp & HP is damaged, challenged rival, or player)
    const showHpBar =
      typeof d.maxHp === 'number' &&
      typeof d.hp === 'number' &&
      d.maxHp > 0 &&
      (d.isPlayer || d.hp < d.maxHp || d.isChallengedRival);
    if (showHpBar) {
      const hpRatio = Math.max(0, Math.min(1, (d.hp ?? 0) / (d.maxHp ?? 100)));
      const barW = Math.max(44, plateW);
      const barH = 4.5;
      const barY = plateTop + plateH + 3;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-barW / 2, barY, barW, barH, 2.5);
      ctx.fill();
      ctx.fillStyle = hpRatio > 0.55 ? '#34D399' : hpRatio > 0.25 ? '#FBBF24' : '#FB7185';
      if (hpRatio > 0) {
        ctx.beginPath();
        ctx.roundRect(-barW / 2 + 0.5, barY + 0.5, Math.max(2, (barW - 1) * hpRatio), barH - 1, 2);
        ctx.fill();
      }
    }

    // Animated overhead Quick Emote pop above dragon
    if (d.activeEmote && (d.activeEmoteTimer ?? 0) > 0) {
      const rem = d.activeEmoteTimer ?? 0;
      const popBob = Math.sin(time * 9) * 3;
      const fade = Math.min(1, rem * 1.5);
      ctx.globalAlpha = fade;
      const emoteY = plateTop - (d.titleTag ? 26 : 16) + popBob;
      ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeText(d.activeEmote, 0, emoteY);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(d.activeEmote, 0, emoteY);
    }

    ctx.restore();
  }

  // Venom/Poison afflicted aura (emerald-violet bubbles rising around body)
  if ((d.venomTimer ?? 0) > 0) {
    ctx.save();
    const venomPulse = 0.5 + 0.5 * Math.sin(time * 9);
    ctx.strokeStyle = `rgba(74, 222, 128, ${0.42 + venomPulse * 0.28})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let b = 0; b < 4; b++) {
      const ba = time * 2.8 + b * (Math.PI / 2);
      const bx = Math.cos(ba) * r * (0.78 + 0.22 * Math.sin(time * 5 + b));
      const by = Math.sin(ba) * r * (0.68 + 0.2 * Math.cos(time * 4 + b));
      ctx.fillStyle = b % 2 === 0 ? '#4ADE80' : '#C084FC';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(2.5, r * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawMountainCloud(
  ctx: CanvasRenderingContext2D,
  c: MountainCloud,
  time: number,
  playerInsideThis: boolean,
  playerNearby: boolean,
  playerCanHide: boolean
) {
  const cloudFade = typeof c.opacity === 'number' ? Math.max(0, Math.min(1, c.opacity)) : 1;
  if (cloudFade <= 0.01) return;

  ctx.save();
  ctx.translate(c.x, c.y);

  // Subtle safe-zone halo when player is near or inside
  if (playerCanHide && (playerInsideThis || playerNearby)) {
    ctx.save();
    ctx.globalAlpha = cloudFade;
    ctx.strokeStyle = playerInsideThis
      ? 'rgba(110, 231, 183, 0.85)'
      : 'rgba(224, 242, 254, 0.5)';
    ctx.lineWidth = playerInsideThis ? 3.5 : 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, c.radius * 0.96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Cloud opacity: fades gently when player is tucked inside and quickly when dispersed by Fire [F]
  ctx.globalAlpha = (playerInsideThis ? 0.48 : 0.93) * cloudFade;

  // Soft cloud shadow beneath puffs
  ctx.fillStyle = '#CBD5E1';
  for (let i = 0; i < c.puffs.length; i++) {
    const pf = c.puffs[i];
    const breathe = Math.sin(time * 1.4 + c.driftPhase + i) * 2.5;
    ctx.beginPath();
    ctx.arc(pf.ox + 4, pf.oy + 8, pf.r + breathe, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft pure-white fluffy upper puffs
  ctx.fillStyle = '#F8FAFC';
  for (let i = 0; i < c.puffs.length; i++) {
    const pf = c.puffs[i];
    const breathe = Math.sin(time * 1.4 + c.driftPhase + i) * 2.5;
    ctx.beginPath();
    ctx.arc(pf.ox, pf.oy, pf.r + breathe, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm sunlit top highlight on central puffs
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < Math.min(3, c.puffs.length); i++) {
    const pf = c.puffs[i];
    ctx.beginPath();
    ctx.arc(pf.ox - 4, pf.oy - 5, pf.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTinyHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(x + size * 0.4, y);
  ctx.bezierCurveTo(x + size * 0.85, y - size * 0.65, x - size * 0.4, y - size * 0.85, x - size * 0.55, y);
  ctx.bezierCurveTo(x - size * 0.4, y + size * 0.85, x + size * 0.85, y + size * 0.65, x + size * 0.4, y);
  ctx.closePath();
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.4;
    const a = (i * Math.PI) / 4;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function drawDragonTrail(
  ctx: CanvasRenderingContext2D,
  r: number,
  trailId: DragonCosmeticId,
  time: number,
  tailPhase: number
) {
  ctx.save();
  const count = 6;
  const rainbowColors = ['#F43F5E', '#F97316', '#FDE047', '#34D399', '#38BDF8', '#C084FC'];
  for (let i = 0; i < count; i++) {
    const tOffset = (time * 3.5 + i * 0.45) % 2.4;
    const tx = -r * (1.45 + tOffset * 0.9);
    const ty = Math.sin(tailPhase - i * 0.9) * r * (0.35 + i * 0.05);
    const sparkR = Math.max(1.8, r * (0.14 - tOffset * 0.04));
    ctx.globalAlpha = Math.max(0.15, 0.85 - tOffset * 0.34);

    if (trailId === 'trail_flame') {
      ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FDE047';
      ctx.beginPath();
      ctx.arc(tx, ty, sparkR * 1.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (trailId === 'trail_rainbow') {
      ctx.fillStyle = rainbowColors[i % rainbowColors.length];
      ctx.beginPath();
      ctx.arc(tx, ty, sparkR * 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (trailId === 'trail_bubbles') {
      ctx.strokeStyle = i % 2 === 0 ? '#7DD3FC' : '#A7F3D0';
      ctx.fillStyle = 'rgba(224, 242, 254, 0.28)';
      ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.beginPath();
      ctx.arc(tx, ty, sparkR * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tx - sparkR * 0.35, ty - sparkR * 0.35, sparkR * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (trailId === 'trail_sakura') {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(time * 2.4 + i * 1.1);
      ctx.fillStyle = i % 2 === 0 ? '#F9A8D4' : '#FBCFE8';
      ctx.beginPath();
      ctx.ellipse(0, 0, sparkR * 1.35, sparkR * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (trailId === 'trail_frost') {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(time * 1.5 + i);
      ctx.strokeStyle = i % 2 === 0 ? '#E0F2FE' : '#7DD3FC';
      ctx.lineWidth = Math.max(1, r * 0.04);
      const arm = sparkR * 1.35;
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -arm, Math.sin(a) * -arm);
        ctx.lineTo(Math.cos(a) * arm, Math.sin(a) * arm);
        ctx.stroke();
      }
      ctx.restore();
    } else if (trailId === 'trail_emerald') {
      ctx.fillStyle = i % 2 === 0 ? '#34D399' : '#FDE047';
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.PI / 4 + i * 0.4);
      ctx.fillRect(-sparkR * 0.9, -sparkR * 0.9, sparkR * 1.8, sparkR * 1.8);
      ctx.restore();
    } else if (trailId === 'trail_lightning') {
      ctx.strokeStyle = i % 2 === 0 ? '#22D3EE' : '#FEF08A';
      ctx.lineWidth = Math.max(1.3, r * 0.055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx + sparkR, ty - sparkR * 0.7);
      ctx.lineTo(tx, ty + sparkR * 0.3);
      ctx.lineTo(tx - sparkR * 0.4, ty - sparkR * 0.2);
      ctx.lineTo(tx - sparkR * 1.3, ty + sparkR * 0.8);
      ctx.stroke();
    } else if (trailId === 'trail_void') {
      ctx.fillStyle = i % 2 === 0 ? '#7E22CE' : '#C084FC';
      ctx.beginPath();
      ctx.arc(tx, ty, sparkR * 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5D0FE';
      ctx.beginPath();
      ctx.arc(tx, ty, sparkR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#E0F2FE';
      drawFourPointStar(ctx, tx, ty, sparkR * 1.3);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDragonCape(ctx: CanvasRenderingContext2D, r: number, tailPhase: number) {
  ctx.save();
  const wave = Math.sin(tailPhase * 0.85) * r * 0.16;
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(r * 0.15, -r * 0.32);
  ctx.quadraticCurveTo(-r * 0.55, -r * 0.56 + wave * 0.4, -r * 1.18, -r * 0.42 + wave);
  ctx.quadraticCurveTo(-r * 0.92, wave * 0.6, -r * 1.18, r * 0.42 + wave);
  ctx.quadraticCurveTo(-r * 0.55, r * 0.56 + wave * 0.4, r * 0.15, r * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDragonScarfTail(ctx: CanvasRenderingContext2D, r: number, tailPhase: number) {
  ctx.save();
  const wave = Math.sin(tailPhase * 1.1) * r * 0.18;
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = '#0369A1';
  ctx.lineWidth = Math.max(1.3, r * 0.045);
  ctx.beginPath();
  ctx.moveTo(r * 0.18, r * 0.16);
  ctx.quadraticCurveTo(-r * 0.38, r * 0.44 + wave * 0.5, -r * 1.05, r * 0.34 + wave);
  ctx.lineTo(-r * 0.98, r * 0.14 + wave);
  ctx.quadraticCurveTo(-r * 0.38, r * 0.22 + wave * 0.4, r * 0.18, r * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E0F2FE';
  ctx.beginPath();
  ctx.arc(-r * 0.72, r * 0.25 + wave * 0.75, r * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDragonScarfCollar(ctx: CanvasRenderingContext2D, r: number, xPos: number) {
  ctx.save();
  ctx.translate(xPos, 0);
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = '#0369A1';
  ctx.lineWidth = Math.max(1.4, r * 0.05);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.15, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E0F2FE';
  for (const sy of [-r * 0.22, 0, r * 0.22]) {
    ctx.beginPath();
    ctx.ellipse(0, sy, r * 0.09, r * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function parseColorRgb(color: string): [number, number, number] | null {
  const c = color.trim();
  if (c.startsWith('#')) {
    const hex = c.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : hex;
    if (full.length === 6) {
      const n = parseInt(full, 16);
      if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  const m = c.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

function lerpColor(a: string, b: string, t: number): string {
  const ra = parseColorRgb(a);
  const rb = parseColorRgb(b);
  if (!ra || !rb) return t < 0.5 ? a : b;
  const r = Math.round(lerpNum(ra[0], rb[0], t));
  const g = Math.round(lerpNum(ra[1], rb[1], t));
  const bl = Math.round(lerpNum(ra[2], rb[2], t));
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Single continuous morphing wing animation between spread flying wings (wingFold = 0)
 * and color-matched folded dorsal wings (wingFold = 1).
 */
function drawMorphingDragonWings(
  ctx: CanvasRenderingContext2D,
  d: Dragon,
  r: number,
  flap: number,
  wingFold: number,
  wingSpread: number
) {
  const p = d.palette;
  const rawT = Math.max(0, Math.min(1, wingFold));
  const e = rawT * rawT * (3 - 2 * rawT); // smoothstep ease-in-out
  const wSpan = r * 1.38 * wingSpread;
  const wChord = r * 0.84;
  // Subtle outward sweep arc halfway through folding so wings physically swing around the shoulders
  const sweepArc = Math.sin(e * Math.PI) * r * 0.14;

  const fillColor = lerpColor(p.wing, p.primary, e);
  const edgeColor = lerpColor(p.wingEdge, p.secondary, e);

  // Morph every bezier point 1-to-1 from open wing -> folded dorsal wing
  const p0x = lerpNum(r * 0.15, r * 0.08, e);
  const p0y = lerpNum(0, r * 0.01, e);
  const c1x = lerpNum(r * 0.35, -r * 0.32, e);
  const c1y = lerpNum(wSpan * 0.65, r * 0.46, e) + sweepArc;
  const t1x = lerpNum(-r * 0.05, -r * 1.04, e);
  const t1y = lerpNum(wSpan, r * 0.25, e) + sweepArc * 0.7;
  const c2x = lerpNum(-wChord * 0.35, -r * 0.86, e);
  const c2y = lerpNum(wSpan * 0.82, r * 0.15, e) + sweepArc * 0.45;
  const t2x = lerpNum(-wChord * 0.48, -r * 0.74, e);
  const t2y = lerpNum(wSpan * 0.58, r * 0.07, e) + sweepArc * 0.3;
  const c3x = lerpNum(-wChord * 0.72, -r * 0.52, e);
  const c3y = lerpNum(wSpan * 0.44, -r * 0.04, e);
  const t3x = lerpNum(-wChord * 0.66, -r * 0.18, e);
  const t3y = lerpNum(wSpan * 0.18, -r * 0.02, e);
  const c4x = lerpNum(-wChord * 0.45, -r * 0.06, e);
  const c4y = lerpNum(0, -r * 0.01, e);

  const shadowAlpha = Math.max(0, (e - 0.35) / 0.65) * 0.32;
  const ridgeAlpha = Math.max(0, (e - 0.35) / 0.65) * 0.48;

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(lerpNum(r * 0.06, r * 0.14, e), side * lerpNum(r * 0.35, r * 0.13, e));
    ctx.scale(1, side);
    ctx.rotate(lerpNum(-0.14 + flap * 0.28, 0, e));

    // Soft contact shadow rises smoothly beneath the wing as it settles over the dragon's back
    if (shadowAlpha > 0.01) {
      ctx.fillStyle = `rgba(15, 23, 42, ${shadowAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(p0x, p0y + r * 0.08);
      ctx.quadraticCurveTo(c1x, c1y + r * 0.07, t1x, t1y + r * 0.07);
      ctx.quadraticCurveTo(c2x, c2y + r * 0.07, t2x, t2y + r * 0.06);
      ctx.quadraticCurveTo(c3x, c3y + r * 0.05, t3x, t3y + r * 0.04);
      ctx.quadraticCurveTo(c4x, c4y + r * 0.04, p0x, p0y + r * 0.08);
      ctx.closePath();
      ctx.fill();
    }

    // Main morphing wing membrane
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = Math.max(2, r * lerpNum(0.08, 0.09, e));
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.quadraticCurveTo(c1x, c1y, t1x, t1y);
    ctx.quadraticCurveTo(c2x, c2y, t2x, t2y);
    ctx.quadraticCurveTo(c3x, c3y, t3x, t3y);
    ctx.quadraticCurveTo(c4x, c4y, p0x, p0y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright top ridge highlight along leading wing bone when tucked on back
    if (ridgeAlpha > 0.01) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${ridgeAlpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.3, r * 0.048);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lerpNum(r * 0.08, 0, e), lerpNum(r * 0.06, r * 0.05, e));
      ctx.quadraticCurveTo(
        lerpNum(r * 0.2, -r * 0.34, e),
        lerpNum(wSpan * 0.56, r * 0.36, e) + sweepArc * 0.6,
        lerpNum(-r * 0.05, -r * 0.88, e),
        lerpNum(wSpan * 0.88, r * 0.22, e) + sweepArc * 0.5
      );
      ctx.stroke();
    }

    // Inner wing rib smoothly morphing into folded pleat crease
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = Math.max(1.2, r * 0.046);
    ctx.globalAlpha = lerpNum(0.45, 0.65, e);
    ctx.beginPath();
    ctx.moveTo(lerpNum(0, -r * 0.08, e), lerpNum(r * 0.1, r * 0.06, e));
    ctx.quadraticCurveTo(
      lerpNum(-wChord * 0.15, -r * 0.42, e),
      lerpNum(wSpan * 0.5, r * 0.24, e) + sweepArc * 0.45,
      lerpNum(-wChord * 0.42, -r * 0.82, e),
      lerpNum(wSpan * 0.55, r * 0.16, e) + sweepArc * 0.35
    );
    ctx.stroke();
    if (e > 0.3) {
      ctx.globalAlpha = ((e - 0.3) / 0.7) * 0.55;
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, r * 0.03);
      ctx.lineTo(-r * 0.62, r * 0.28 + sweepArc * 0.3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Wing skin patterns smoothly riding the wing as it folds
    const patX = lerpNum(-wChord * 0.14, -r * 0.46, e);
    const patY = lerpNum(wSpan * 0.48, r * 0.18, e) + sweepArc * 0.4;
    if (d.pattern === 'spots') {
      ctx.fillStyle = p.belly;
      ctx.beginPath();
      ctx.arc(patX, patY, lerpNum(r * 0.1, r * 0.072, e), 0, Math.PI * 2);
      ctx.fill();
      if (e < 0.7) {
        ctx.globalAlpha = 1 - e / 0.7;
        ctx.beginPath();
        ctx.arc(-wChord * 0.28, wSpan * 0.3, r * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (d.pattern === 'stars') {
      ctx.fillStyle = p.horn;
      drawFourPointStar(ctx, patX, patY, lerpNum(r * 0.13, r * 0.095, e));
      ctx.fill();
    } else if (d.pattern === 'hearts') {
      ctx.fillStyle = p.accent;
      drawTinyHeart(ctx, patX, patY, lerpNum(r * 0.11, r * 0.082, e));
      ctx.fill();
    } else if (d.pattern === 'stripes') {
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = Math.max(1.6, r * lerpNum(0.07, 0.055, e));
      ctx.lineCap = 'round';
      ctx.globalAlpha = lerpNum(0.55, 0.68, e);
      ctx.beginPath();
      ctx.moveTo(lerpNum(r * 0.05, -r * 0.34, e), lerpNum(wSpan * 0.35, r * 0.06, e));
      ctx.lineTo(
        lerpNum(-wChord * 0.28, -r * 0.42, e),
        lerpNum(wSpan * 0.38, r * 0.29, e) + sweepArc * 0.35
      );
      ctx.moveTo(lerpNum(-r * 0.02, -r * 0.56, e), lerpNum(wSpan * 0.65, r * 0.06, e));
      ctx.lineTo(
        lerpNum(-wChord * 0.25, -r * 0.64, e),
        lerpNum(wSpan * 0.65, r * 0.26, e) + sweepArc * 0.35
      );
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}

function drawDragonAngelWings(
  ctx: CanvasRenderingContext2D,
  r: number,
  flap: number,
  wingFold = 0
) {
  const t = Math.max(0, Math.min(1, wingFold / 0.85));
  const e = t * t * (3 - 2 * t);
  const alpha = Math.max(0, 1 - e);
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(r * lerpNum(0.04, 0.14, e), side * r * lerpNum(0.26, 0.12, e));
    ctx.scale(lerpNum(1, 0.38, e), side * lerpNum(1, 0.2, e));
    ctx.rotate(lerpNum(-0.1 + flap * 0.18, -1.05, e));
    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.ellipse(-r * (0.28 + f * 0.14), r * (0.62 - f * 0.14), r * 0.42, r * 0.14, 0.35 + f * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawDragonBackpack(ctx: CanvasRenderingContext2D, r: number, xPos: number) {
  ctx.save();
  ctx.translate(xPos, 0);
  // Straps
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, -r * 0.4);
  ctx.lineTo(r * 0.18, -r * 0.24);
  ctx.moveTo(-r * 0.1, r * 0.4);
  ctx.lineTo(r * 0.18, r * 0.24);
  ctx.stroke();
  // Leather satchel
  ctx.fillStyle = '#B45309';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = Math.max(1.4, r * 0.05);
  ctx.beginPath();
  ctx.roundRect(-r * 0.3, -r * 0.3, r * 0.36, r * 0.6, r * 0.09);
  ctx.fill();
  ctx.stroke();
  // Golden buckle & coin glint
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(-r * 0.12, -r * 0.12, r * 0.075, 0, Math.PI * 2);
  ctx.arc(-r * 0.08, r * 0.1, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDragonBowtie(ctx: CanvasRenderingContext2D, r: number, xPos: number) {
  ctx.save();
  ctx.translate(xPos, 0);
  ctx.fillStyle = '#EF4444';
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = Math.max(1.2, r * 0.045);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-r * 0.14, side * r * 0.24);
    ctx.lineTo(r * 0.14, side * r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDragonBandana(ctx: CanvasRenderingContext2D, r: number, xPos: number) {
  ctx.save();
  ctx.translate(xPos, 0);
  ctx.fillStyle = '#F97316';
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = Math.max(1.3, r * 0.045);
  ctx.beginPath();
  ctx.moveTo(-r * 0.08, -r * 0.36);
  ctx.lineTo(r * 0.24, 0);
  ctx.lineTo(-r * 0.08, r * 0.36);
  ctx.quadraticCurveTo(r * 0.04, 0, -r * 0.08, -r * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Knot tails
  ctx.beginPath();
  ctx.ellipse(-r * 0.16, r * 0.2, r * 0.12, r * 0.06, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDragonAmulet(ctx: CanvasRenderingContext2D, r: number, xPos: number, time: number) {
  ctx.save();
  ctx.translate(xPos, 0);
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = Math.max(1.3, r * 0.045);
  ctx.beginPath();
  ctx.arc(-r * 0.02, 0, r * 0.26, -1.1, 1.1);
  ctx.stroke();
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(r * 0.24, 0, r * 0.11 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  drawFourPointStar(ctx, r * 0.24, 0, r * 0.065);
  ctx.fill();
  ctx.restore();
}

function drawDragonGlasses(ctx: CanvasRenderingContext2D, r: number) {
  ctx.save();
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = Math.max(1.5, r * 0.055);
  // Bridge
  ctx.beginPath();
  ctx.moveTo(r * 0.14, -r * 0.11);
  ctx.lineTo(r * 0.14, r * 0.11);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(r * 0.02, side * r * 0.24 - r * 0.14, r * 0.24, r * 0.28, r * 0.06);
    ctx.fill();
    ctx.stroke();
    // Reflection glint
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath();
    ctx.moveTo(r * 0.08, side * r * 0.24 - r * 0.07);
    ctx.lineTo(r * 0.18, side * r * 0.24 + r * 0.05);
    ctx.stroke();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = Math.max(1.5, r * 0.055);
  }
  ctx.restore();
}

function drawDragonMonocle(ctx: CanvasRenderingContext2D, r: number) {
  ctx.save();
  const eyeX = r * 0.12;
  const eyeY = r * 0.24;
  ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = Math.max(1.6, r * 0.055);
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Gold chain draping toward cheek
  ctx.lineWidth = Math.max(1, r * 0.032);
  ctx.beginPath();
  ctx.moveTo(eyeX - r * 0.05, eyeY + r * 0.15);
  ctx.quadraticCurveTo(-r * 0.06, eyeY + r * 0.28, -r * 0.18, eyeY + r * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawDragonHat(
  ctx: CanvasRenderingContext2D,
  r: number,
  hatId: DragonCosmeticId,
  time: number
) {
  ctx.save();
  if (hatId === 'hat_crown') {
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = Math.max(1.4, r * 0.055);
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, -r * 0.22);
    ctx.lineTo(-r * 0.34, -r * 0.28);
    ctx.lineTo(-r * 0.22, -r * 0.08);
    ctx.lineTo(-r * 0.42, 0);
    ctx.lineTo(-r * 0.22, r * 0.08);
    ctx.lineTo(-r * 0.34, r * 0.28);
    ctx.lineTo(-r * 0.12, r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(-r * 0.18, 0, r * 0.065, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatId === 'hat_wizard') {
    ctx.fillStyle = '#6D28D9';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(-r * 0.12, 0, r * 0.26, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7C3AED';
    ctx.beginPath();
    ctx.moveTo(-r * 0.05, -r * 0.2);
    ctx.quadraticCurveTo(-r * 0.42, -r * 0.1, -r * 0.65, r * 0.08);
    ctx.quadraticCurveTo(-r * 0.32, r * 0.18, -r * 0.05, r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    drawFourPointStar(ctx, -r * 0.32, 0, r * 0.09);
    ctx.fill();
  } else if (hatId === 'hat_beanie') {
    ctx.fillStyle = '#F43F5E';
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(-r * 0.18, 0, r * 0.26, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.ellipse(-r * 0.04, 0, r * 0.08, r * 0.33, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF1F2';
    ctx.beginPath();
    ctx.arc(-r * 0.42, 0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hatId === 'hat_halo') {
    const bob = Math.sin(time * 3.5) * r * 0.05;
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = Math.max(2.2, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(-r * 0.24 + bob, 0, r * 0.18, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = Math.max(3.5, r * 0.14);
    ctx.stroke();
  } else if (hatId === 'hat_sakura') {
    ctx.save();
    ctx.translate(-r * 0.14, -r * 0.26);
    ctx.fillStyle = '#F9A8D4';
    ctx.strokeStyle = '#BE185D';
    ctx.lineWidth = Math.max(1.1, r * 0.04);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1, r * 0.1, r * 0.065, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (hatId === 'hat_beret') {
    ctx.save();
    ctx.translate(-r * 0.15, -r * 0.06);
    ctx.fillStyle = '#EC4899';
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = Math.max(1.3, r * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.28, r * 0.36, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9D174D';
    ctx.beginPath();
    ctx.arc(-r * 0.16, 0, r * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (hatId === 'hat_chef') {
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = Math.max(1.3, r * 0.045);
    // Band
    ctx.beginPath();
    ctx.roundRect(-r * 0.16, -r * 0.24, r * 0.16, r * 0.48, r * 0.05);
    ctx.fill();
    ctx.stroke();
    // Puffy top
    for (const py of [-r * 0.14, 0, r * 0.14]) {
      ctx.beginPath();
      ctx.arc(-r * 0.26, py, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (hatId === 'hat_pirate') {
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = Math.max(1.5, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(r * 0.05, 0);
    ctx.quadraticCurveTo(-r * 0.15, -r * 0.44, -r * 0.36, -r * 0.3);
    ctx.quadraticCurveTo(-r * 0.28, 0, -r * 0.36, r * 0.3);
    ctx.quadraticCurveTo(-r * 0.15, r * 0.44, r * 0.05, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-r * 0.16, 0, r * 0.075, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatId === 'hat_viking') {
    // Iron helmet cap
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(-r * 0.16, 0, r * 0.24, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Curved Viking horns
    ctx.fillStyle = '#FEFCE8';
    ctx.strokeStyle = '#78350F';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, side * r * 0.28);
      ctx.quadraticCurveTo(-r * 0.2, side * r * 0.62, -r * 0.45, side * r * 0.56);
      ctx.quadraticCurveTo(-r * 0.3, side * r * 0.44, -r * 0.22, side * r * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (hatId === 'hat_tophat') {
    // Wide brim
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(1.3, r * 0.045);
    ctx.beginPath();
    ctx.ellipse(-r * 0.14, 0, r * 0.2, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tall crown
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-r * 0.44, -r * 0.22, r * 0.3, r * 0.44, r * 0.05);
    ctx.fill();
    ctx.stroke();
    // Emerald ribbon
    ctx.fillStyle = '#10B981';
    ctx.fillRect(-r * 0.2, -r * 0.21, r * 0.06, r * 0.42);
  } else if (hatId === 'hat_jester') {
    ctx.lineWidth = Math.max(1.3, r * 0.045);
    ctx.strokeStyle = '#4C1D95';
    for (const [idx, side] of ([-1, 1] as const).entries()) {
      ctx.fillStyle = idx === 0 ? '#A855F7' : '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, side * r * 0.06);
      ctx.quadraticCurveTo(-r * 0.36, side * r * 0.34, -r * 0.48, side * r * 0.42);
      ctx.quadraticCurveTo(-r * 0.26, side * r * 0.44, -r * 0.12, side * r * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(-r * 0.48, side * r * 0.42, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (hatId === 'hat_crystal') {
    const glow = 0.75 + Math.sin(time * 4) * 0.25;
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#22D3EE';
    ctx.strokeStyle = '#CFFAFE';
    ctx.lineWidth = Math.max(1.2, r * 0.04);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, side * r * 0.22);
      ctx.lineTo(-r * 0.42, side * r * 0.56);
      ctx.lineTo(-r * 0.28, side * r * 0.32);
      ctx.lineTo(-r * 0.54, side * r * 0.42);
      ctx.lineTo(-r * 0.24, side * r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawScorchMarks(
  ctx: CanvasRenderingContext2D,
  marks: ScorchMark[],
  minX?: number,
  maxX?: number,
  minY?: number,
  maxY?: number
) {
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    if (
      typeof minX === 'number' &&
      typeof maxX === 'number' &&
      typeof minY === 'number' &&
      typeof maxY === 'number' &&
      (m.x + m.radius * 2 < minX ||
        m.x - m.radius * 2 > maxX ||
        m.y + m.radius * 2 < minY ||
        m.y - m.radius * 2 > maxY)
    ) {
      continue;
    }
    const ratio = Math.max(0, Math.min(1, m.life / m.maxLife));
    const fade = ratio < 0.45 ? ratio / 0.45 : 1;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);

    // Outer smoky ash ring
    ctx.globalAlpha = 0.42 * fade;
    ctx.fillStyle = '#27272A';
    ctx.beginPath();
    ctx.ellipse(0, 0, m.radius * 1.25, m.radius * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark charred black center mark
    ctx.globalAlpha = 0.72 * fade;
    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.ellipse(0, 0, m.radius * 0.86, m.radius * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small organic soot flecks around the black mark
    ctx.globalAlpha = 0.55 * fade;
    const fleckSign = m.variant % 2 === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.arc(-m.radius * 0.65, fleckSign * m.radius * 0.42, m.radius * 0.24, 0, Math.PI * 2);
    ctx.arc(m.radius * 0.55, -fleckSign * m.radius * 0.36, m.radius * 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle fading hot ember glint right after stamping
    if (ratio > 0.72) {
      ctx.globalAlpha = ((ratio - 0.72) / 0.28) * 0.6;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, m.radius * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function drawEnergyBlasts(ctx: CanvasRenderingContext2D, blasts: EnergyBlast[]) {
  for (let i = 0; i < blasts.length; i++) {
    const b = blasts[i];
    const progress = 1 - Math.max(0, b.life / b.maxLife);
    const fade = Math.max(0, 1 - progress * progress);
    const curRadius = Math.min(
      b.maxRadius,
      24 + (b.maxRadius - 24) * Math.min(1, progress * 1.35)
    );
    const isFlame = b.kind === 'flame';
    const coneHalf = b.coneHalf ?? (isFlame ? 0.56 : 0.66);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);

    if (isFlame) {
      // 1. Blazing layered dragon-breath fire cone ending cleanly at maxRadius
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, curRadius);
      grad.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
      grad.addColorStop(0.28, 'rgba(254, 240, 138, 0.88)');
      grad.addColorStop(0.62, 'rgba(249, 115, 22, 0.72)');
      grad.addColorStop(0.92, 'rgba(239, 68, 68, 0.48)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.globalAlpha = fade * 0.95;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, curRadius, -coneHalf, coneHalf);
      ctx.closePath();
      ctx.fill();

      // 2. Inner white-hot flame core cone
      ctx.globalAlpha = fade * 0.82;
      const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, curRadius * 0.68);
      coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      coreGrad.addColorStop(0.55, 'rgba(253, 224, 71, 0.68)');
      coreGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, curRadius * 0.68, -coneHalf * 0.65, coneHalf * 0.65);
      ctx.closePath();
      ctx.fill();

      // 3. Flickering flame tongues staying strictly inside curRadius & coneHalf
      ctx.globalAlpha = fade * 0.88;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.2 * fade + 1;
      for (const lane of [-0.34, 0, 0.34]) {
        const clampedLane = lane * (coneHalf / 0.56);
        const endR = curRadius * 0.94;
        const midR = curRadius * 0.5;
        const wobble = Math.sin(progress * 28 + lane * 10) * Math.min(11, curRadius * 0.06);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.quadraticCurveTo(
          Math.cos(clampedLane) * midR,
          Math.sin(clampedLane) * midR + wobble,
          Math.cos(clampedLane) * endR,
          Math.sin(clampedLane) * endR
        );
        ctx.stroke();
      }

      // 4. Crisp outer fire edge arc showing exact flame reach
      ctx.globalAlpha = fade * 0.9;
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 5 * fade + 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, curRadius * 0.98, -coneHalf, coneHalf);
      ctx.stroke();

      // 5. Tight warm mouth flare matching FLAME_INNER_RING (24px)
      ctx.globalAlpha = fade * 0.72;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + progress * 14, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // 1. Directional roar energy blast cone matching exact ROAR_CONE_HALF & maxRadius
      const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, curRadius);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.52)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.globalAlpha = fade * 0.88;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, curRadius, -coneHalf, coneHalf);
      ctx.closePath();
      ctx.fill();

      // 2. Blazing shockwave crescent arcs blasting forward to the exact outer cone edge
      ctx.globalAlpha = fade;
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 6 * fade + 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, curRadius * 0.98, -coneHalf, coneHalf);
      ctx.stroke();

      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3 * fade + 1;
      ctx.beginPath();
      ctx.arc(0, 0, curRadius * 0.68, -coneHalf * 0.85, coneHalf * 0.85);
      ctx.stroke();

      // 3. Jagged forward energy bolts inside the cone
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.4;
      for (const lane of [-0.36, 0, 0.36]) {
        const endX = Math.cos(lane) * curRadius * 0.94;
        const endY = Math.sin(lane) * curRadius * 0.94;
        const midX = Math.cos(lane) * curRadius * 0.48;
        const midY =
          Math.sin(lane) * curRadius * 0.48 +
          Math.sin(progress * 26 + lane * 8) * 14;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(midX, midY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      }

      // 4. Inner omnidirectional shock ring reaching exactly 96px (ROAR_INNER_RING)
      ctx.globalAlpha = fade * 0.68;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + progress * 78, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
