import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Eraser,
  PaintBucket,
  Undo2,
  Trash2,
  Sparkles,
  FlipHorizontal2,
  Eye,
  Compass,
} from 'lucide-react';
import {
  analyzeSpriteCanvas,
  DRAW_CANVAS_SIZE,
  drawStarterDragonOutline,
} from '../game/customSprite';

type DrawTool = 'brush' | 'eraser' | 'fill';

const DRAW_COLORS = [
  '#34D399', // Emerald
  '#FB7185', // Ruby
  '#38BDF8', // Azure
  '#C084FC', // Violet
  '#FBBF24', // Gold
  '#F97316', // Flame Orange
  '#F472B6', // Blossom Pink
  '#2DD4BF', // Teal
  '#F8FAFC', // Snow White
  '#FEF08A', // Cream Horn
  '#78350F', // Bark Brown
  '#1E293B', // Ink Charcoal
];

const BRUSH_SIZES = [4, 10, 18, 28];

interface DragonDrawerProps {
  initialDataUrl: string;
  customEyesOverlay: boolean;
  onToggleCustomEyes: (enabled: boolean) => void;
  onDrawingChange: (dataUrl: string, hasContent: boolean, accentColor: string) => void;
}

export const DragonDrawer: React.FC<DragonDrawerProps> = ({
  initialDataUrl,
  customEyesOverlay,
  onToggleCustomEyes,
  onDrawingChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const initializedRef = useRef(false);

  const [tool, setTool] = useState<DrawTool>('brush');
  const [color, setColor] = useState<string>(DRAW_COLORS[0]);
  const [brushSize, setBrushSize] = useState<number>(10);
  const [mirrorY, setMirrorY] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [canUndo, setCanUndo] = useState<boolean>(false);

  const emitChange = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { hasContent, accentColor } = analyzeSpriteCanvas(canvas);
    const dataUrl = hasContent ? canvas.toDataURL('image/png') : '';
    onDrawingChange(dataUrl, hasContent, accentColor);
  }, [onDrawingChange]);

  const pushUndoSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > 25) {
      undoStackRef.current.shift();
    }
    setCanUndo(undoStackRef.current.length > 0);
  }, []);

  // Load saved drawing or seed cute starter outline on initial mount
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, DRAW_CANVAS_SIZE, DRAW_CANVAS_SIZE);
        ctx.drawImage(img, 0, 0, DRAW_CANVAS_SIZE, DRAW_CANVAS_SIZE);
        emitChange();
      };
      img.src = initialDataUrl;
    } else {
      // Start with a clean, friendly starter outline so the player can either paint right away or Clear to draw from scratch
      drawStarterDragonOutline(ctx, DRAW_CANVAS_SIZE);
      emitChange();
    }
  }, [initialDataUrl, emitChange]);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * DRAW_CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * DRAW_CANVAS_SIZE;
    return { x, y };
  };

  const strokeSegment = (
    ctx: CanvasRenderingContext2D,
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;

    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
    }

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    if (mirrorY) {
      ctx.beginPath();
      ctx.moveTo(from.x, DRAW_CANVAS_SIZE - from.y);
      ctx.lineTo(to.x, DRAW_CANVAS_SIZE - to.y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCanvasCoords(e);
    pushUndoSnapshot();

    if (tool === 'fill') {
      const targetColor = hexToRgba(color);
      floodFill(ctx, Math.round(pt.x), Math.round(pt.y), targetColor);
      if (mirrorY) {
        const mirrorPy = Math.round(DRAW_CANVAS_SIZE - pt.y);
        if (Math.abs(mirrorPy - Math.round(pt.y)) > 2) {
          floodFill(ctx, Math.round(pt.x), mirrorPy, targetColor);
        }
      }
      emitChange();
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    strokeSegment(ctx, pt, { x: pt.x + 0.01, y: pt.y + 0.01 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const pt = getCanvasCoords(e);
    strokeSegment(ctx, lastPointRef.current, pt);
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    emitChange();
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || undoStackRef.current.length === 0) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const prev = undoStackRef.current.pop()!;
    ctx.putImageData(prev, 0, 0);
    setCanUndo(undoStackRef.current.length > 0);
    emitChange();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    pushUndoSnapshot();
    ctx.clearRect(0, 0, DRAW_CANVAS_SIZE, DRAW_CANVAS_SIZE);
    emitChange();
  };

  const handleLoadStarter = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    pushUndoSnapshot();
    ctx.clearRect(0, 0, DRAW_CANVAS_SIZE, DRAW_CANVAS_SIZE);
    drawStarterDragonOutline(ctx, DRAW_CANVAS_SIZE);
    emitChange();
  };

  return (
    <div className="flex flex-col sm:flex-row gap-4 items-start">
      {/* Drawing Canvas Box */}
      <div className="flex flex-col items-center gap-2 shrink-0">
        <div className="relative w-[240px] h-[240px] sm:w-[256px] sm:h-[256px] rounded-xl border border-slate-700 bg-slate-950 overflow-hidden shadow-inner">
          {/* Subtle checkerboard transparency grid */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #334155 25%, transparent 25%), linear-gradient(-45deg, #334155 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #334155 75%), linear-gradient(-45deg, transparent 75%, #334155 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
            }}
          />

          {/* Non-exported Orientation & Symmetry Guide */}
          {showGuide && (
            <svg
              viewBox="0 0 280 280"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
            >
              {mirrorY && (
                <line
                  x1="10"
                  y1="140"
                  x2="270"
                  y2="140"
                  stroke="#38BDF8"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              )}
              <ellipse
                cx="136"
                cy="140"
                rx="48"
                ry="34"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <ellipse
                cx="184"
                cy="140"
                rx="28"
                ry="24"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <text
                x="232"
                y="134"
                textAnchor="middle"
                fill="#FBBF24"
                fontSize="10"
                fontWeight="600"
              >
                HEAD →
              </text>
              <text
                x="44"
                y="134"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="9"
              >
                TAIL
              </text>
            </svg>
          )}

          <canvas
            ref={canvasRef}
            width={DRAW_CANVAS_SIZE}
            height={DRAW_CANVAS_SIZE}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative z-10 w-full h-full touch-none cursor-dragon-quill block"
          />
        </div>

        {/* Quick Canvas Actions */}
        <div className="flex items-center justify-between w-full gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-xs text-slate-200 transition-colors cursor-pointer"
            title="Undo last stroke"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>

          <button
            type="button"
            onClick={handleLoadStarter}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 transition-colors cursor-pointer"
            title="Load a cute dragon outline to color in"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Outline
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/70 hover:text-rose-200 text-xs text-slate-300 transition-colors cursor-pointer"
            title="Clear canvas to draw from scratch"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Tool Controls Column */}
      <div className="flex-1 min-w-0 flex flex-col gap-3.5 w-full">
        {/* Tool Selector */}
        <div>
          <span className="block text-[11px] font-semibold text-slate-400 mb-1.5">
            Tool
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setTool('brush')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                tool === 'brush'
                  ? 'bg-slate-800 border-amber-400 text-amber-300'
                  : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Brush className="w-3.5 h-3.5" />
              Brush
            </button>
            <button
              type="button"
              onClick={() => setTool('fill')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                tool === 'fill'
                  ? 'bg-slate-800 border-amber-400 text-amber-300'
                  : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <PaintBucket className="w-3.5 h-3.5" />
              Fill
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                tool === 'eraser'
                  ? 'bg-slate-800 border-amber-400 text-amber-300'
                  : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              Erase
            </button>
          </div>
        </div>

        {/* Brush Size */}
        <div>
          <span className="block text-[11px] font-semibold text-slate-400 mb-1.5">
            Brush Size
          </span>
          <div className="flex items-center gap-2">
            {BRUSH_SIZES.map((sz) => {
              const active = brushSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBrushSize(sz)}
                  className={`flex-1 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-800 border-amber-400'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
                  }`}
                  aria-label={`Brush size ${sz}`}
                >
                  <span
                    className="rounded-full bg-slate-200 block"
                    style={{
                      width: Math.min(20, Math.max(4, sz * 0.72)),
                      height: Math.min(20, Math.max(4, sz * 0.72)),
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Swatches */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold text-slate-400">
              Paint Color
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
              <span>Custom</span>
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  if (tool === 'eraser') setTool('brush');
                }}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
              />
            </label>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {DRAW_COLORS.map((swatch) => {
              const active = color.toLowerCase() === swatch.toLowerCase() && tool !== 'eraser';
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => {
                    setColor(swatch);
                    if (tool === 'eraser') setTool('brush');
                  }}
                  className={`h-7 rounded-md border transition-transform cursor-pointer ${
                    active
                      ? 'border-white scale-105 ring-2 ring-amber-400/70'
                      : 'border-slate-700 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch }}
                  aria-label={`Select color ${swatch}`}
                />
              );
            })}
          </div>
        </div>

        {/* Helper Toggles */}
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => setMirrorY((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              mirrorY
                ? 'bg-sky-500/15 border-sky-400/60 text-sky-200'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            Mirror Wings
          </button>

          <button
            type="button"
            onClick={() => onToggleCustomEyes(!customEyesOverlay)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              customEyesOverlay
                ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Animated Eyes
          </button>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              showGuide
                ? 'bg-slate-800 border-slate-600 text-slate-200'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Guide
          </button>
        </div>
      </div>
    </div>
  );
};

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

function floodFill(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillRgba: [number, number, number, number]
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (startX < 0 || startX >= w || startY < 0 || startY >= h) return;

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const startIdx = (startY * w + startX) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = fillRgba;
  if (
    Math.abs(sr - fr) < 6 &&
    Math.abs(sg - fg) < 6 &&
    Math.abs(sb - fb) < 6 &&
    Math.abs(sa - fa) < 6
  ) {
    return;
  }

  const tolerance = 38;
  const visited = new Uint8Array(w * h);
  const stack: number[] = [startX, startY];

  const matchesStart = (idx: number) => {
    return (
      Math.abs(data[idx] - sr) <= tolerance &&
      Math.abs(data[idx + 1] - sg) <= tolerance &&
      Math.abs(data[idx + 2] - sb) <= tolerance &&
      Math.abs(data[idx + 3] - sa) <= tolerance
    );
  };

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    const pIdx = y * w + x;
    if (visited[pIdx]) continue;
    const dIdx = pIdx * 4;
    if (!matchesStart(dIdx)) continue;

    visited[pIdx] = 1;
    data[dIdx] = fr;
    data[dIdx + 1] = fg;
    data[dIdx + 2] = fb;
    data[dIdx + 3] = fa;

    if (x > 0 && !visited[pIdx - 1]) stack.push(x - 1, y);
    if (x < w - 1 && !visited[pIdx + 1]) stack.push(x + 1, y);
    if (y > 0 && !visited[pIdx - w]) stack.push(x, y - 1);
    if (y < h - 1 && !visited[pIdx + w]) stack.push(x, y + 1);
  }

  ctx.putImageData(imageData, 0, 0);
}
