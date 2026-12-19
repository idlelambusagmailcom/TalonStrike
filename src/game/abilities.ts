export function computeRandomOppositeEvadeAngle(
  px: number,
  py: number,
  currentAngle: number,
  nearbyDragons: ReadonlyArray<{ x: number; y: number }>
): number {
  let closest: { x: number; y: number } | null = null;
  let closestDist = Infinity;

  for (const d of nearbyDragons) {
    const dist = Math.hypot(d.x - px, d.y - py);
    if (dist < closestDist) {
      closestDist = dist;
      closest = d;
    }
  }

  // Random jitter (-0.6 to +0.6 rad) away from the direct opposite vector
  const jitter = (Math.random() - 0.5) * 1.2;
  if (closest && closestDist > 1) {
    const awayAngle = Math.atan2(py - closest.y, px - closest.x);
    return awayAngle + jitter;
  }

  // Fallback if completely alone: randomly opposite current heading
  return currentAngle + Math.PI + jitter;
}

export const TAIL_STAB_DURATION = 0.4;
export const TAIL_STAB_COOLDOWN = 0.8;
export const VENOM_DURATION = 3.5;
export const VENOM_TICK_INTERVAL = 0.7;

/**
 * Computes world movement angle from WASD inputs relative to the dragon's facing/cursor angle.
 * In screen coords (+Y down): W (keyDirY = -1) moves forward along aimAngle,
 * S (keyDirY = +1) moves backward, D (keyDirX = +1) strafes right, A (keyDirX = -1) strafes left.
 */
export function computeCursorRelativeMoveAngle(
  aimAngle: number,
  keyDirX: number,
  keyDirY: number
): number {
  if (keyDirX === 0 && keyDirY === 0) return aimAngle;
  const forward = -keyDirY;
  const right = keyDirX;
  const cos = Math.cos(aimAngle);
  const sin = Math.sin(aimAngle);
  const mx = cos * forward - sin * right;
  const my = sin * forward + cos * right;
  if (mx === 0 && my === 0) return aimAngle;
  return Math.atan2(my, mx);
}

/**
 * Reach for the doubled-length venomous dragon tail tip stab.
 */
export function getTailStabReach(radius: number): number {
  return radius * 2.5 + 16;
}

export type TailStabZone = 'FRONT' | 'LEFT' | 'RIGHT' | 'BELOW';

/**
 * Checks whether a target is within tail venom stab range in bottom/below, front, left, or right.
 * Targets above the dragon (flying higher) or strictly behind on the same plane cannot be stabbed.
 */
export function checkTailVenomStabTarget(
  attacker: { x: number; y: number; angle: number; radius: number; isFlying?: boolean },
  target: { x: number; y: number; radius: number; isFlying?: boolean }
): { hit: boolean; dist: number; angleToTarget: number; zone: TailStabZone } {
  const dx = target.x - attacker.x;
  const dy = target.y - attacker.y;
  const dist = Math.hypot(dx, dy);
  const angleToTarget = Math.atan2(dy, dx);
  const reach = getTailStabReach(attacker.radius);

  if (dist > reach + target.radius) {
    return { hit: false, dist, angleToTarget, zone: 'FRONT' };
  }

  const attackerAir = Boolean(attacker.isFlying);
  const targetAir = Boolean(target.isFlying);

  // Cannot stab targets flying ABOVE you
  if (!attackerAir && targetAir) {
    return { hit: false, dist, angleToTarget, zone: 'FRONT' };
  }

  // Flying above a grounded target -> target is BELOW (bottom) of you!
  if (attackerAir && !targetAir && dist <= reach * 0.88 + target.radius) {
    return {
      hit: true,
      dist,
      angleToTarget,
      zone: 'BELOW',
    };
  }

  // Relative angle from attacker's facing (cursor direction)
  let rel = angleToTarget - attacker.angle;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;

  // Front, left, or right (~123° each side from front)
  if (Math.abs(rel) <= 2.15) {
    let zone: TailStabZone = 'FRONT';
    if (rel < -0.65) zone = 'LEFT';
    else if (rel > 0.65) zone = 'RIGHT';
    return { hit: true, dist, angleToTarget, zone };
  }

  // Directly bottom/below on the 2D screen plane
  if (dy > 0 && dist <= reach * 0.78 + target.radius && dy >= Math.abs(dx) * 0.85) {
    return {
      hit: true,
      dist,
      angleToTarget,
      zone: 'BELOW',
    };
  }

  return { hit: false, dist, angleToTarget, zone: 'FRONT' };
}

/**
 * Separates two dragons solidly when NEITHER is flying.
 * If either dragon is flying (SPACE), they can soar cleanly over/under each other.
 */
export function resolveGroundedSeparation(
  a: { x: number; y: number; radius: number; isFlying?: boolean },
  b: { x: number; y: number; radius: number; isFlying?: boolean },
  pushRatioA = 1.0,
  minPadding = 2
): boolean {
  if (a.isFlying || b.isFlying) return false;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.radius + b.radius + minPadding;
  if (dist >= minDist) return false;

  const overlap = minDist - dist;
  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  const pushRatioB = 1 - pushRatioA;

  a.x += nx * overlap * pushRatioA;
  a.y += ny * overlap * pushRatioA;
  b.x -= nx * overlap * pushRatioB;
  b.y -= ny * overlap * pushRatioB;
  return true;
}

