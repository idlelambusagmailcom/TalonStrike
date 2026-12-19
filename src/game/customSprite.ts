export const DRAW_CANVAS_SIZE = 280;

export function dataUrlToSpriteCanvas(
  dataUrl: string
): Promise<{ canvas: HTMLCanvasElement; hasContent: boolean; accentColor: string }> {
  return new Promise((resolve) => {
    const out = document.createElement('canvas');
    out.width = 256;
    out.height = 256;
    const ctx = out.getContext('2d');
    if (!ctx || !dataUrl) {
      resolve({ canvas: out, hasContent: false, accentColor: '#34D399' });
      return;
    }

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, out.width, out.height);
      ctx.drawImage(img, 0, 0, out.width, out.height);
      const { hasContent, accentColor } = analyzeSpriteCanvas(out);
      resolve({ canvas: out, hasContent, accentColor });
    };
    img.onerror = () => {
      resolve({ canvas: out, hasContent: false, accentColor: '#34D399' });
    };
    img.src = dataUrl;
  });
}

export function analyzeSpriteCanvas(canvas: HTMLCanvasElement): {
  hasContent: boolean;
  accentColor: string;
} {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { hasContent: false, accentColor: '#34D399' };
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  let opaqueCount = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let colorSamples = 0;

  // Sample every 4th pixel for speed
  for (let i = 0; i < data.length; i += 16) {
    const a = data[i + 3];
    if (a > 24) {
      opaqueCount++;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Prefer vibrant non-black/non-white colors for leaderboard swatch
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (maxC - minC > 28 && maxC > 50) {
        rSum += r;
        gSum += g;
        bSum += b;
        colorSamples++;
      }
    }
  }

  let accentColor = '#34D399';
  if (colorSamples > 0) {
    const r = Math.round(rSum / colorSamples);
    const g = Math.round(gSum / colorSamples);
    const b = Math.round(bSum / colorSamples);
    accentColor = `rgb(${r}, ${g}, ${b})`;
  } else if (opaqueCount > 8) {
    accentColor = '#FBBF24';
  }

  return {
    hasContent: opaqueCount > 8,
    accentColor,
  };
}

/**
 * Draws a clean, cute top-down dragon ink outline facing Right (+X)
 * so players can color it in with the bucket/brush or modify it freely.
 */
export function drawStarterDragonOutline(ctx: CanvasRenderingContext2D, size: number) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.24; // ~67px radius equivalent inside 280x280

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;

  // Tail (left side)
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.22);
  ctx.quadraticCurveTo(-r * 1.1, -r * 0.28, -r * 1.72, 0);
  ctx.quadraticCurveTo(-r * 1.1, r * 0.28, -r * 0.5, r * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail spade tip
  ctx.beginPath();
  ctx.moveTo(-r * 1.92, 0);
  ctx.quadraticCurveTo(-r * 1.72, -r * 0.24, -r * 1.56, 0);
  ctx.quadraticCurveTo(-r * 1.72, r * 0.24, -r * 1.92, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Plump oval body (wingless template so wings aren't baked into custom drawings)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(-r * 0.06, 0, r * 0.72, r * 0.54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute horns
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.moveTo(r * 0.44, side * r * 0.28);
    ctx.quadraticCurveTo(r * 0.2, side * r * 0.48, r * 0.08, side * r * 0.38);
    ctx.quadraticCurveTo(r * 0.24, side * r * 0.24, r * 0.4, side * r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cute head & snout
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(r * 0.64, 0, r * 0.46, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Little nostrils
  ctx.fillStyle = '#1E293B';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(r * 0.96, side * r * 0.1, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function createDoodleDragonSprite(
  variant: 'sketchy' | 'chibi' | 'derpy',
  bodyColor: string,
  accentColor: string
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;
  const r = 60;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (variant === 'chibi') {
    // Chubby round doodle blob dragon with sprout/crown & rosy cheeks
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4.5;

    // Tiny stubby doodle wings
    for (const side of [-1, 1]) {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.ellipse(-r * 0.05, side * r * 0.85, r * 0.35, r * 0.55, side * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Short wiggly tail
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.18);
    ctx.quadraticCurveTo(-r * 1.35, -r * 0.08, -r * 1.48, r * 0.12);
    ctx.quadraticCurveTo(-r * 1.1, r * 0.26, -r * 0.6, r * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chubby body + head merged bean
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(r * 0.1, 0, r * 0.92, r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Silly star sticker on back
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-r * 0.25, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute goofy blush & eyes
    ctx.fillStyle = 'rgba(251, 113, 133, 0.65)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(r * 0.52, side * r * 0.36, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0F172A';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(r * 0.68, side * r * 0.22, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'derpy') {
    // Quirky zig-zag wing doodle dragon
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;

    // Zig-zag tail with flame doodle
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, 0);
    ctx.lineTo(-r * 1.0, -r * 0.22);
    ctx.lineTo(-r * 1.4, r * 0.15);
    ctx.lineTo(-r * 1.72, -r * 0.05);
    ctx.stroke();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(r * 0.1, side * r * 0.3);
      ctx.lineTo(r * 0.25, side * r * 1.25);
      ctx.lineTo(-r * 0.2, side * r * 1.05);
      ctx.lineTo(-r * 0.45, side * r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(-r * 0.65, -r * 0.45, r * 1.65, r * 0.9, 28);
    ctx.fill();
    ctx.stroke();

    // Crooked doodle horns
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(r * 0.42, -r * 0.3);
    ctx.lineTo(r * 0.1, -r * 0.58);
    ctx.lineTo(r * 0.25, -r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(r * 0.45, r * 0.28);
    ctx.lineTo(r * 0.18, r * 0.6);
    ctx.lineTo(r * 0.26, r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Goofy mismatched eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(r * 0.68, -r * 0.2, r * 0.15, 0, Math.PI * 2);
    ctx.arc(r * 0.68, r * 0.2, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(r * 0.72, -r * 0.18, r * 0.06, 0, Math.PI * 2);
    ctx.arc(r * 0.7, r * 0.22, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 'sketchy' hand-drawn marker dragon
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4.5;

    for (const side of [-1, 1]) {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(r * 0.12, side * r * 0.25);
      ctx.quadraticCurveTo(r * 0.42, side * r * 1.15, -r * 0.22, side * r * 1.18);
      ctx.quadraticCurveTo(-r * 0.55, side * r * 0.7, -r * 0.3, side * r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.2);
    ctx.lineTo(-r * 1.65, -r * 0.08);
    ctx.lineTo(-r * 1.5, r * 0.16);
    ctx.lineTo(-r * 0.6, r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.74, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stripes painted by hand
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 6;
    for (const sx of [-r * 0.3, -r * 0.05, r * 0.2]) {
      ctx.beginPath();
      ctx.moveTo(sx, -r * 0.28);
      ctx.lineTo(sx - 4, r * 0.28);
      ctx.stroke();
    }

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4.5;
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(r * 0.68, 0, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Happy doodle eyes
    ctx.fillStyle = '#FFFFFF';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(r * 0.75, side * r * 0.2, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#0F172A';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(r * 0.79, side * r * 0.2, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  return canvas;
}

