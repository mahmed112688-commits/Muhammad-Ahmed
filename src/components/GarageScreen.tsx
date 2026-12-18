import { ArrowLeft, Check, Gauge, Lock, Palette, RotateCw, Wrench } from 'lucide-react';
import { useState } from 'react';
import {
  getCarPaintHex,
  getCarSpec,
  getCarUpgrades,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  PAINT_SWATCHES,
  UPGRADE_META,
} from '../game/catalog';
import { PlayerSave, UpgradeKey } from '../game/types';
import { CoinIcon } from './TitleLogo';

interface GarageScreenProps {
  save: PlayerSave;
  onApplyOrBuyPaint: (paintId: string, hex: string, price: number) => void;
  onUpgrade: (key: UpgradeKey) => void;
  onBack: () => void;
}

const UPGRADE_KEYS: UpgradeKey[] = ['engine', 'turbo', 'handling', 'nitro'];

export function GarageScreen({
  save,
  onApplyOrBuyPaint,
  onUpgrade,
  onBack,
}: GarageScreenProps) {
  const [tab, setTab] = useState<'upgrades' | 'paint'>('upgrades');
  const car = getCarSpec(save.selectedCarId);
  const upgrades = getCarUpgrades(save, car.id);
  const activePaintHex = getCarPaintHex(save, car.id);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top header */}
      <div className="flex items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-11 items-center gap-2 rounded bg-slate-950/88 px-3.5 text-sm font-bold uppercase tracking-wider text-slate-100 border border-slate-600/60 hover:bg-slate-800 active:scale-95 transition-transform"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <div className="rounded bg-slate-950/88 px-4 py-2 border border-slate-700/70">
            <h1 className="font-display text-base sm:text-lg font-bold italic uppercase tracking-wider text-white">
              Garage <span className="ml-1.5 text-amber-400">· {car.name}</span>
            </h1>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 rounded bg-slate-950/78 px-3 py-2 text-xs font-medium text-slate-300 border border-slate-700/60">
            <RotateCw className="h-3.5 w-3.5 text-amber-400" />
            <span>Drag to rotate</span>
          </div>
          <div className="flex items-center gap-1.5 rounded bg-slate-950/88 px-3.5 py-2 text-sm font-bold text-amber-300 border border-amber-500/40 tabular-nums">
            <CoinIcon className="h-4 w-4" />
            <span>{save.coins.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Bottom dock */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-4xl flex-col gap-3 rounded-md bg-slate-950/92 p-3 sm:p-4 border border-slate-700/80">
        {/* Tabs */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`flex min-h-[40px] items-center gap-2 rounded px-4 font-display text-sm font-bold uppercase tracking-wider transition-colors ${
                tab === 'upgrades'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Gauge className="h-4 w-4" />
              <span>Performance</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('paint')}
              className={`flex min-h-[40px] items-center gap-2 rounded px-4 font-display text-sm font-bold uppercase tracking-wider transition-colors ${
                tab === 'paint'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Palette className="h-4 w-4" />
              <span>Paint Shop</span>
            </button>
          </div>
          <span className="hidden sm:inline text-xs font-medium text-slate-400">
            Tuning applies permanently to {car.name}
          </span>
        </div>

        {tab === 'upgrades' ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {UPGRADE_KEYS.map((key) => {
              const meta = UPGRADE_META[key];
              const level = upgrades[key];
              const maxed = level >= MAX_UPGRADE_LEVEL;
              const cost = getUpgradeCost(key, level);
              const affordable = save.coins >= cost;
              return (
                <div
                  key={key}
                  className="flex flex-col justify-between gap-2.5 rounded bg-slate-900/95 p-3 border border-slate-800"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      <span>{meta.statLabel}</span>
                      <span className="text-amber-300 tabular-nums">
                        LV {level}/{MAX_UPGRADE_LEVEL}
                      </span>
                    </div>
                    <div className="mt-0.5 font-display text-sm sm:text-base font-bold uppercase text-white">
                      {meta.label}
                    </div>
                    <div className="mt-2 flex gap-1">
                      {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-2 flex-1 rounded-xs ${
                            i < level ? 'bg-amber-400' : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={maxed || !affordable}
                    onClick={() => onUpgrade(key)}
                    className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded px-2 text-xs font-bold uppercase tracking-wider tabular-nums transition-transform ${
                      maxed
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60 cursor-default'
                        : affordable
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    {maxed ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Maxed</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="h-3.5 w-3.5" />
                        <span>{cost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {PAINT_SWATCHES.map((sw) => {
              const isOwned =
                sw.price === 0 ||
                save.unlockedPaints.includes(sw.id) ||
                car.defaultPaint.toLowerCase() === sw.hex.toLowerCase();
              const isActive = activePaintHex.toLowerCase() === sw.hex.toLowerCase();
              const canBuy = save.coins >= sw.price;
              return (
                <button
                  key={sw.id}
                  type="button"
                  disabled={!isOwned && !canBuy}
                  onClick={() => onApplyOrBuyPaint(sw.id, sw.hex, sw.price)}
                  className={`flex flex-col items-center gap-1.5 rounded p-2 text-center transition-colors ${
                    isActive
                      ? 'bg-slate-800 border-2 border-amber-400'
                      : isOwned || canBuy
                        ? 'bg-slate-900 border border-slate-700 hover:bg-slate-800'
                        : 'bg-slate-900/70 border border-slate-800 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <span
                    className="flex h-9 w-full items-center justify-center rounded-sm border border-white/25"
                    style={{ backgroundColor: sw.hex }}
                  >
                    {isActive && <Check className="h-4 w-4 text-white drop-shadow" />}
                    {!isOwned && !isActive && <Lock className="h-3.5 w-3.5 text-white drop-shadow" />}
                  </span>
                  <span className="truncate w-full text-[10px] font-bold uppercase text-slate-200">
                    {sw.name.split(' ')[1] ?? sw.name}
                  </span>
                  <span className="text-[10px] font-semibold text-amber-300 tabular-nums">
                    {isOwned ? (isActive ? 'Equipped' : 'Owned') : `${sw.price}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
