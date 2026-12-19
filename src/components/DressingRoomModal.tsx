import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Lock,
  Palette,
  Pencil,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  COSMETIC_CATALOG,
  DRAGON_PALETTES,
  DRAGON_PATTERNS,
  DragonLevelProgress,
  SHOP_PALETTES,
} from '../game/constants';
import { dataUrlToSpriteCanvas } from '../game/customSprite';
import { drawCuteDragon } from '../game/renderer';
import {
  CosmeticSlot,
  Dragon,
  DragonCosmeticId,
  DragonCustomizationMode,
  DragonPalette,
  DragonPatternId,
  ShopInventoryState,
} from '../types/game';
import { DragonDrawer } from './DragonDrawer';

interface DressingRoomModalProps {
  playerName: string;
  onChangeName: (name: string) => void;
  customizationMode: DragonCustomizationMode;
  onChangeMode: (mode: DragonCustomizationMode) => void;
  selectedPalette: DragonPalette;
  onSelectPalette: (palette: DragonPalette) => void;
  selectedPattern: DragonPatternId;
  onSelectPattern: (pattern: DragonPatternId) => void;
  customDrawingDataUrl: string;
  customEyesOverlay: boolean;
  onToggleCustomEyes: (enabled: boolean) => void;
  onChangeCustomDrawing: (
    dataUrl: string,
    spriteCanvas: HTMLCanvasElement | null,
    hasContent: boolean,
    accentColor: string
  ) => void;
  scales: number;
  levelProgress?: DragonLevelProgress;
  shopInventory: ShopInventoryState;
  onBuyCosmetic: (id: DragonCosmeticId, price: number, slot: CosmeticSlot) => void;
  onEquipCosmetic: (slot: CosmeticSlot, id: DragonCosmeticId | null) => void;
  onBuyPalette: (palette: DragonPalette, price: number) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
  onOpenShop: () => void;
}

export const DressingRoomModal: React.FC<DressingRoomModalProps> = ({
  playerName,
  onChangeName,
  customizationMode,
  onChangeMode,
  selectedPalette,
  onSelectPalette,
  selectedPattern,
  onSelectPattern,
  customDrawingDataUrl,
  customEyesOverlay,
  onToggleCustomEyes,
  onChangeCustomDrawing,
  scales,
  levelProgress,
  shopInventory,
  onBuyCosmetic,
  onEquipCosmetic,
  onBuyPalette,
  isMuted,
  onToggleMute,
  onClose,
  onOpenShop,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 180, y: 90 });
  const customSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const [hasCustomContent, setHasCustomContent] = useState<boolean>(Boolean(customDrawingDataUrl));
  const [emptyDrawHint, setEmptyDrawHint] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'preset' | 'custom' | 'cosmetics'>(
    customizationMode === 'custom' ? 'custom' : 'preset'
  );
  const [cosmeticFilter, setCosmeticFilter] = useState<'all' | CosmeticSlot>('all');
  const [previewStance, setPreviewStance] = useState<'stand' | 'fly'>('stand');
  const previewStanceRef = useRef<'stand' | 'fly'>('stand');
  useEffect(() => {
    previewStanceRef.current = previewStance;
  }, [previewStance]);

  useEffect(() => {
    let active = true;
    if (!customDrawingDataUrl) {
      customSpriteRef.current = null;
      return;
    }
    dataUrlToSpriteCanvas(customDrawingDataUrl).then(({ canvas, hasContent }) => {
      if (!active) return;
      customSpriteRef.current = hasContent ? canvas : null;
      setHasCustomContent(hasContent);
    });
    return () => {
      active = false;
    };
  }, [customDrawingDataUrl]);

  const handleDrawerChange = async (
    dataUrl: string,
    hasContent: boolean,
    accentColor: string
  ) => {
    setHasCustomContent(hasContent);
    if (hasContent) setEmptyDrawHint(false);
    if (!dataUrl || !hasContent) {
      customSpriteRef.current = null;
      onChangeCustomDrawing('', null, false, accentColor);
      return;
    }
    const { canvas } = await dataUrlToSpriteCanvas(dataUrl);
    customSpriteRef.current = canvas;
    onChangeCustomDrawing(dataUrl, canvas, true, accentColor);
  };

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const startTime = performance.now();
    let angle = -0.15;
    let blinkTimer = 1.8;
    let isBlinking = false;
    let animWingFold = previewStanceRef.current === 'fly' ? 0 : 1;
    let lastTime = startTime;

    const renderPreview = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const dpr = window.devicePixelRatio || 1;
      const displayW = 260;
      const displayH = 180;
      if (canvas.width !== displayW * dpr || canvas.height !== displayH * dpr) {
        canvas.width = displayW * dpr;
        canvas.height = displayH * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, displayW, displayH);

      const sky = ctx.createRadialGradient(130, 88, 12, 130, 90, 130);
      sky.addColorStop(0, '#4F3557');
      sky.addColorStop(1, '#1E1B2E');
      ctx.fillStyle = sky;
      ctx.beginPath();
      ctx.roundRect(0, 0, displayW, displayH, 14);
      ctx.fill();

      ctx.fillStyle = 'rgba(249, 168, 212, 0.14)';
      ctx.beginPath();
      ctx.arc(48, 42, 24, 0, Math.PI * 2);
      ctx.arc(214, 142, 22, 0, Math.PI * 2);
      ctx.fill();

      const cx = displayW / 2;
      const cy = displayH / 2 + Math.sin(elapsed * 2.2) * 5;
      const targetAngle = Math.atan2(pointerRef.current.y - cy, pointerRef.current.x - cx);
      let diff = targetAngle - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      angle += diff * Math.min(1, dt * 6);

      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        isBlinking = !isBlinking;
        blinkTimer = isBlinking ? 0.14 : 2.2 + Math.random() * 2;
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx + 12, cy + 28, 34, 18, angle, 0, Math.PI * 2);
      ctx.fill();

      const useCustom = customizationMode === 'custom' && customSpriteRef.current !== null;

      const isPreviewFlying = previewStanceRef.current === 'fly';
      const targetFold = isPreviewFlying ? 0 : 1;
      animWingFold += (targetFold - animWingFold) * (1 - Math.exp(-8.5 * dt));

      const previewDragon: Dragon = {
        id: 'preview',
        name: playerName || 'Pip',
        isPlayer: true,
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        angle,
        targetAngle,
        speed: isPreviewFlying ? 180 : 0,
        radius: levelProgress?.previewRadius ?? 34,
        mass: 150,
        score: 0,
        palette: selectedPalette,
        pattern: selectedPattern,
        customSprite: useCustom ? customSpriteRef.current : null,
        customEyesOverlay,
        cosmetics: shopInventory.equippedCosmetics,
        wingPhase: elapsed * 8.5,
        tailPhase: elapsed * 5.8,
        blinkTimer,
        isBlinking,
        stamina: 100,
        isBoosting: false,
        isHiddenInCloud: false,
        cloudId: null,
        spawnProtection: 0,
        eatFlash: 0,
        isFlying: isPreviewFlying,
        wingFold: animWingFold,
        walkPhase: 0,
      };

      drawCuteDragon(ctx, previewDragon, elapsed, true, 'self');
      ctx.restore();

      animId = requestAnimationFrame(renderPreview);
    };

    animId = requestAnimationFrame(renderPreview);
    return () => cancelAnimationFrame(animId);
  }, [
    playerName,
    customizationMode,
    selectedPalette,
    selectedPattern,
    customEyesOverlay,
    shopInventory.equippedCosmetics,
    levelProgress?.previewRadius,
  ]);

  const handlePreviewPointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleDoneClick = () => {
    if (customizationMode === 'custom' && !hasCustomContent) {
      setEmptyDrawHint(true);
      return;
    }
    onClose();
  };

  const visibleCosmetics = COSMETIC_CATALOG.filter(
    (c) => cosmeticFilter === 'all' || c.slot === cosmeticFilter
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl p-6 md:p-7 text-slate-100 my-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-pink-300">
              Dressing Room Boutique
            </h2>
            <p className="mt-1 text-xs md:text-sm text-slate-300">
              Customize your dragon&apos;s name, skin patterns, hand-drawn art, and equipped cosmetics.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-emerald-500/40 text-xs font-semibold text-emerald-300 font-mono-num">
              {scales.toLocaleString()} Scales
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              aria-label={isMuted ? 'Unmute sound effects' : 'Mute sound effects'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleDoneClick}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              aria-label="Close Dressing Room"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Live Dragon Mirror & Name */}
          <div className="md:col-span-5 flex flex-col gap-4">
            <div className="flex flex-col items-center bg-slate-950/70 border border-slate-800 rounded-xl p-4">
              <canvas
                ref={previewCanvasRef}
                onMouseMove={handlePreviewPointerMove}
                className="w-[260px] h-[180px] rounded-xl cursor-crosshair"
              />
              <div className="mt-2.5 flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setPreviewStance('stand')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    previewStance === 'stand'
                      ? 'bg-pink-500/25 text-pink-200 border border-pink-400/50'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Standing (Folded)
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStance('fly')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    previewStance === 'fly'
                      ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Flying (Spread)
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-400 text-center">
                Move cursor over mirror to preview folded &amp; flying wings, hats, capes &amp; trails
              </p>
              {levelProgress && (
                <div className="w-full mt-3 pt-2.5 border-t border-slate-800/80">
                  <div className="flex items-center justify-between text-[11px] mb-1 gap-2">
                    <span className="font-bold text-amber-300 truncate">
                      Lv. {levelProgress.level} · {levelProgress.levelName}
                    </span>
                    <span className="font-mono-num text-slate-400 shrink-0">
                      {levelProgress.isMaxLevel
                        ? 'MAX'
                        : `${levelProgress.currentLevelXp.toLocaleString()} / ${levelProgress.nextLevelXp.toLocaleString()} EXP`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-[width] duration-200"
                      style={{ width: `${levelProgress.progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="dragon-name"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Dragon Name
              </label>
              <input
                id="dragon-name"
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => onChangeName(e.target.value)}
                placeholder="Pip"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs space-y-1.5">
              <div className="font-semibold text-slate-200">Currently Equipped</div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Headwear</span>
                <span className="text-slate-200 font-medium">
                  {COSMETIC_CATALOG.find((c) => c.id === shopInventory.equippedCosmetics.hat)?.name ||
                    'None'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Accessory</span>
                <span className="text-slate-200 font-medium">
                  {COSMETIC_CATALOG.find(
                    (c) => c.id === shopInventory.equippedCosmetics.accessory
                  )?.name || 'None'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Aura Trail</span>
                <span className="text-slate-200 font-medium">
                  {COSMETIC_CATALOG.find((c) => c.id === shopInventory.equippedCosmetics.trail)
                    ?.name || 'None'}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Preset Styles, Draw Dragon, or Cosmetics Wardrobe */}
          <div className="md:col-span-7 flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('preset');
                  onChangeMode('preset');
                  setEmptyDrawHint(false);
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'preset'
                    ? 'bg-slate-800 text-pink-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Colors &amp; Skins
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('custom');
                  onChangeMode('custom');
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'custom'
                    ? 'bg-slate-800 text-pink-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                Draw Dragon
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cosmetics')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'cosmetics'
                    ? 'bg-slate-800 text-pink-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Cosmetics
              </button>
            </div>

            {activeTab === 'preset' && (
              <div className="flex flex-col gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-300">Color Palette</span>
                    <span className="text-xs text-amber-300 font-medium">{selectedPalette.name}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DRAGON_PALETTES.map((pal) => {
                      const active = pal.id === selectedPalette.id && customizationMode === 'preset';
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() => {
                            onChangeMode('preset');
                            onSelectPalette(pal);
                          }}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-800 border-pink-400 text-white'
                              : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-white/30"
                            style={{
                              background: `linear-gradient(135deg, ${pal.primary} 0%, ${pal.secondary} 100%)`,
                            }}
                          />
                          <span className="text-xs font-medium truncate">{pal.name}</span>
                        </button>
                      );
                    })}
                    {SHOP_PALETTES.map((pal) => {
                      const owned = shopInventory.ownedPalettes.includes(pal.id);
                      const active = pal.id === selectedPalette.id && customizationMode === 'preset';
                      const canAfford = scales >= pal.price;
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() => {
                            if (owned) {
                              onChangeMode('preset');
                              onSelectPalette(pal);
                            } else if (canAfford) {
                              onBuyPalette(pal, pal.price);
                              onChangeMode('preset');
                            }
                          }}
                          disabled={!owned && !canAfford}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                            active
                              ? 'bg-slate-800 border-pink-400 text-white'
                              : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-4 h-4 rounded-full shrink-0 border border-white/30"
                              style={{
                                background: `linear-gradient(135deg, ${pal.primary} 0%, ${pal.secondary} 100%)`,
                              }}
                            />
                            <span className="text-xs font-medium truncate">{pal.name}</span>
                          </span>
                          {!owned && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono-num text-emerald-300 shrink-0">
                              <Lock className="w-2.5 h-2.5" />
                              {pal.price}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-300">Skin Pattern</span>
                    <span className="text-xs text-amber-300 font-medium">
                      {DRAGON_PATTERNS.find((p) => p.id === selectedPattern)?.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DRAGON_PATTERNS.map((pat) => {
                      const active = pat.id === selectedPattern;
                      return (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => onSelectPattern(pat.id)}
                          className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-800 border-pink-400 text-white'
                              : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="text-xs font-semibold truncate">{pat.name}</div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {pat.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'custom' && (
              <div>
                <DragonDrawer
                  initialDataUrl={customDrawingDataUrl}
                  customEyesOverlay={customEyesOverlay}
                  onToggleCustomEyes={onToggleCustomEyes}
                  onDrawingChange={handleDrawerChange}
                />
                {emptyDrawHint && (
                  <p className="mt-2.5 text-xs text-rose-300 font-medium">
                    Your canvas is empty — draw your dragon or click Outline to start painting!
                  </p>
                )}
              </div>
            )}

            {activeTab === 'cosmetics' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['all', 'hat', 'accessory', 'trail'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setCosmeticFilter(f)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          cosmeticFilter === f
                            ? 'bg-pink-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {f === 'all'
                          ? 'All'
                          : f === 'hat'
                            ? 'Hats'
                            : f === 'accessory'
                              ? 'Accessories'
                              : 'Trails'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenShop}
                    className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                  >
                    Visit Scale Shop →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {visibleCosmetics.map((item) => {
                    const owned = shopInventory.ownedCosmetics.includes(item.id);
                    const equipped = shopInventory.equippedCosmetics[item.slot] === item.id;
                    const canAfford = scales >= item.price;

                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                          equipped
                            ? 'bg-slate-800/90 border-pink-400'
                            : 'bg-slate-950/70 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg shrink-0 border border-white/20"
                            style={{ backgroundColor: item.previewColor }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-100 truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {item.description}
                            </div>
                          </div>
                        </div>

                        {owned ? (
                          <button
                            type="button"
                            onClick={() =>
                              onEquipCosmetic(item.slot, equipped ? null : item.id)
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                              equipped
                                ? 'bg-pink-400 text-slate-950'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                            }`}
                          >
                            {equipped && <Check className="w-3.5 h-3.5" />}
                            {equipped ? 'Equipped' : 'Equip'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyCosmetic(item.id, item.price, item.slot)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 text-slate-950 text-xs font-bold font-mono-num shrink-0 cursor-pointer"
                          >
                            {item.price} Scales
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-1 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onOpenShop}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold text-xs transition-colors cursor-pointer"
              >
                Open Scale Shop
              </button>
              <button
                type="button"
                onClick={handleDoneClick}
                className="px-6 py-2.5 rounded-lg bg-pink-400 hover:bg-pink-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                Save &amp; Return to Courtyard
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
