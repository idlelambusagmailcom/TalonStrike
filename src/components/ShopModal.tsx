import React, { useState } from 'react';
import { Check, Flame, Palette, Shield, ShoppingBag, Sparkles, Wind, X, Zap } from 'lucide-react';
import { COSMETIC_CATALOG, SHOP_BOOSTS, SHOP_PALETTES } from '../game/constants';
import {
  CosmeticSlot,
  DragonCosmeticId,
  DragonPalette,
  MatchBoostId,
  ShopInventoryState,
} from '../types/game';

interface ShopModalProps {
  scales: number;
  shopInventory: ShopInventoryState;
  onBuyCosmetic: (id: DragonCosmeticId, price: number, slot: CosmeticSlot) => void;
  onEquipCosmetic: (slot: CosmeticSlot, id: DragonCosmeticId | null) => void;
  onBuyPalette: (palette: DragonPalette, price: number) => void;
  onSelectPalette: (palette: DragonPalette) => void;
  selectedPaletteId: string;
  onBuyBoost: (id: MatchBoostId, price: number) => void;
  onUpgradeSwiftWings: (price: number) => void;
  onUpgradeScaleCharm: (price: number) => void;
  onUpgradeStaminaCore: (price: number) => void;
  onClose: () => void;
  onOpenDressingRoom: () => void;
}

const SWIFT_WING_PRICES = [80, 160, 260];
const SCALE_CHARM_PRICES = [100, 190, 300];
const STAMINA_CORE_PRICES = [90, 175, 280];

export const ShopModal: React.FC<ShopModalProps> = ({
  scales,
  shopInventory,
  onBuyCosmetic,
  onEquipCosmetic,
  onBuyPalette,
  onSelectPalette,
  selectedPaletteId,
  onBuyBoost,
  onUpgradeSwiftWings,
  onUpgradeScaleCharm,
  onUpgradeStaminaCore,
  onClose,
  onOpenDressingRoom,
}) => {
  const [tab, setTab] = useState<'cosmetics' | 'palettes' | 'boosts'>('cosmetics');
  const [cosmeticFilter, setCosmeticFilter] = useState<'all' | CosmeticSlot>('all');

  const nextSwiftPrice =
    shopInventory.swiftWingLevel < 3 ? SWIFT_WING_PRICES[shopInventory.swiftWingLevel] : null;
  const nextCharmPrice =
    shopInventory.scaleCharmLevel < 3 ? SCALE_CHARM_PRICES[shopInventory.scaleCharmLevel] : null;
  const nextStaminaPrice =
    shopInventory.staminaCoreLevel < 3 ? STAMINA_CORE_PRICES[shopInventory.staminaCoreLevel] : null;

  const visibleCosmetics =
    cosmeticFilter === 'all'
      ? COSMETIC_CATALOG
      : COSMETIC_CATALOG.filter((item) => item.slot === cosmeticFilter);

  const hatCount = COSMETIC_CATALOG.filter((c) => c.slot === 'hat').length;
  const accCount = COSMETIC_CATALOG.filter((c) => c.slot === 'accessory').length;
  const trailCount = COSMETIC_CATALOG.filter((c) => c.slot === 'trail').length;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl p-6 md:p-7 text-slate-100 my-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-emerald-300 flex items-center gap-2.5">
              <ShoppingBag className="w-6 h-6 text-emerald-400" />
              Dragon Scale Shop
            </h2>
            <p className="mt-1 text-xs md:text-sm text-slate-300">
              Spend Scales earned in the Courtyard &amp; minigames on {COSMETIC_CATALOG.length} cosmetics,{' '}
              {SHOP_PALETTES.length} rare palettes, and Battle Mode boosts.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3.5 py-1.5 rounded-lg bg-slate-950 border border-emerald-500/45 text-sm font-bold text-emerald-300 font-mono-num">
              {scales.toLocaleString()} Scales
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              aria-label="Close Shop"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Shop Category Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('cosmetics')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'cosmetics'
                ? 'bg-emerald-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Cosmetics ({COSMETIC_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('palettes')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'palettes'
                ? 'bg-emerald-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Rare Palettes ({SHOP_PALETTES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('boosts')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              tab === 'boosts'
                ? 'bg-emerald-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Boosts &amp; Upgrades ({SHOP_BOOSTS.length + 3})
          </button>
        </div>

        <div className="mt-4 max-h-[410px] overflow-y-auto pr-1">
          {tab === 'cosmetics' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 p-1 rounded-lg bg-slate-950 border border-slate-800">
                  {(
                    [
                      { id: 'all', label: `All (${COSMETIC_CATALOG.length})` },
                      { id: 'hat', label: `Hats (${hatCount})` },
                      { id: 'accessory', label: `Accessories (${accCount})` },
                      { id: 'trail', label: `Trails (${trailCount})` },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setCosmeticFilter(btn.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        cosmeticFilter === btn.id
                          ? 'bg-emerald-400 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <span className="text-xs text-slate-400 font-mono-num">
                  Owned: {shopInventory.ownedCosmetics.length}/{COSMETIC_CATALOG.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleCosmetics.map((item) => {
                  const owned = shopInventory.ownedCosmetics.includes(item.id);
                  const equipped = shopInventory.equippedCosmetics[item.slot] === item.id;
                  const canAfford = scales >= item.price;
                  const slotLabel =
                    item.slot === 'hat' ? 'Hat' : item.slot === 'accessory' ? 'Accessory' : 'Trail';

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border ${
                        equipped
                          ? 'bg-slate-800/90 border-emerald-400'
                          : 'bg-slate-950/75 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-8 h-8 rounded-lg shrink-0 border border-white/25"
                          style={{ backgroundColor: item.previewColor }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-100 truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug">
                            <span>{slotLabel}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{item.description}</span>
                          </div>
                        </div>
                      </div>

                      {owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipCosmetic(item.slot, equipped ? null : item.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap ${
                            equipped
                              ? 'bg-emerald-400 text-slate-950'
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
                          className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-xs font-bold font-mono-num shrink-0 cursor-pointer whitespace-nowrap"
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

          {tab === 'palettes' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {SHOP_PALETTES.map((pal) => {
                const owned = shopInventory.ownedPalettes.includes(pal.id);
                const active = selectedPaletteId === pal.id;
                const canAfford = scales >= pal.price;

                return (
                  <div
                    key={pal.id}
                    className={`flex flex-col justify-between gap-3 p-4 rounded-xl border ${
                      active
                        ? 'bg-slate-800/90 border-emerald-400'
                        : 'bg-slate-950/75 border-slate-800'
                    }`}
                  >
                    <div>
                      <div
                        className="w-full h-14 rounded-lg border border-white/20 mb-2.5"
                        style={{
                          background: `linear-gradient(135deg, ${pal.primary} 0%, ${pal.secondary} 65%, ${pal.accent} 100%)`,
                        }}
                      />
                      <div className="text-sm font-bold text-slate-100">{pal.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Exclusive shop coat &amp; wing hues
                      </div>
                    </div>

                    {owned ? (
                      <button
                        type="button"
                        onClick={() => onSelectPalette(pal)}
                        className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                        }`}
                      >
                        {active ? 'Active Palette' : 'Equip Palette'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyPalette(pal, pal.price)}
                        className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-xs font-bold font-mono-num cursor-pointer"
                      >
                        Buy · {pal.price} Scales
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'boosts' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">
                  Next-Match Consumable Boosts (Auto-activated in Battle Mode)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {SHOP_BOOSTS.map((b) => {
                    const charges = shopInventory.boostCharges[b.id] || 0;
                    const canAfford = scales >= b.price;
                    return (
                      <div
                        key={b.id}
                        className="flex flex-col justify-between gap-3 p-3.5 rounded-xl bg-slate-950/75 border border-slate-800"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold" style={{ color: b.accent }}>
                              {b.name}
                            </span>
                            <span className="font-mono-num text-[11px] font-semibold text-slate-300">
                              x{charges}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">
                            {b.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyBoost(b.id, b.price)}
                          className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-xs font-bold font-mono-num cursor-pointer"
                        >
                          Buy +1 · {b.price} Scales
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">
                  Permanent Dragon Upgrades
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col justify-between gap-3 p-4 rounded-xl bg-slate-950/75 border border-slate-800">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                        <Wind className="w-4 h-4 shrink-0" />
                        Swift Wings (Lvl {shopInventory.swiftWingLevel}/3)
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        Permanent +8% flight speed per level in Battle Mode
                      </div>
                    </div>
                    {nextSwiftPrice !== null ? (
                      <button
                        type="button"
                        disabled={scales < nextSwiftPrice}
                        onClick={() => onUpgradeSwiftWings(nextSwiftPrice)}
                        className="w-full py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 text-slate-950 text-xs font-bold font-mono-num cursor-pointer"
                      >
                        Upgrade · {nextSwiftPrice} Scales
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-emerald-300 text-center py-1.5">
                        MAXED
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col justify-between gap-3 p-4 rounded-xl bg-slate-950/75 border border-slate-800">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <Shield className="w-4 h-4 shrink-0" />
                        Scale Charm (Lvl {shopInventory.scaleCharmLevel}/3)
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        Permanent +15% bonus Scales earned from all games per level
                      </div>
                    </div>
                    {nextCharmPrice !== null ? (
                      <button
                        type="button"
                        disabled={scales < nextCharmPrice}
                        onClick={() => onUpgradeScaleCharm(nextCharmPrice)}
                        className="w-full py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 text-slate-950 text-xs font-bold font-mono-num cursor-pointer"
                      >
                        Upgrade · {nextCharmPrice} Scales
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-emerald-300 text-center py-1.5">
                        MAXED
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col justify-between gap-3 p-4 rounded-xl bg-slate-950/75 border border-slate-800">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-orange-300">
                        <Flame className="w-4 h-4 shrink-0" />
                        Stamina Core (Lvl {shopInventory.staminaCoreLevel}/3)
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        Permanent -18% boost drain &amp; +18% regen per level in Battle Mode
                      </div>
                    </div>
                    {nextStaminaPrice !== null ? (
                      <button
                        type="button"
                        disabled={scales < nextStaminaPrice}
                        onClick={() => onUpgradeStaminaCore(nextStaminaPrice)}
                        className="w-full py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 text-slate-950 text-xs font-bold font-mono-num cursor-pointer"
                      >
                        Upgrade · {nextStaminaPrice} Scales
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-emerald-300 text-center py-1.5">
                        MAXED
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenDressingRoom}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-pink-300 font-semibold text-xs cursor-pointer"
          >
            Go to Dressing Room →
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Back to Courtyard
          </button>
        </div>
      </div>
    </div>
  );
};
