import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
  RotateCw,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CAR_CATALOG,
  getCarUpgrades,
  getEffectiveCarPerformance,
} from '../game/catalog';
import { CarClass, PlayerSave } from '../game/types';
import { CoinIcon } from './TitleLogo';

type FilterTab = 'All' | CarClass | 'Owned';

const FILTER_TABS: FilterTab[] = ['All', 'Street', 'Sport', 'Super', 'Hyper', 'Owned'];

const CLASS_BADGE_STYLES: Record<CarClass, string> = {
  Street: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  Sport: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  Super: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  Hyper: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
};

interface CarSelectScreenProps {
  save: PlayerSave;
  previewCarId: string;
  onPreviewCar: (carId: string) => void;
  onBuyOrSelect: (carId: string) => void;
  onRaceNow: () => void;
  onOpenGarage: () => void;
  onBack: () => void;
}

export function CarSelectScreen({
  save,
  previewCarId,
  onPreviewCar,
  onBuyOrSelect,
  onRaceNow,
  onOpenGarage,
  onBack,
}: CarSelectScreenProps) {
  const [filter, setFilter] = useState<FilterTab>('All');
  const tileRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const filteredCars = useMemo(() => {
    if (filter === 'All') return CAR_CATALOG;
    if (filter === 'Owned') {
      return CAR_CATALOG.filter((c) => save.unlockedCarIds.includes(c.id));
    }
    return CAR_CATALOG.filter((c) => c.carClass === filter);
  }, [filter, save.unlockedCarIds]);

  const list = filteredCars.length > 0 ? filteredCars : CAR_CATALOG;
  const activeIdx = Math.max(0, list.findIndex((c) => c.id === previewCarId));
  const car = CAR_CATALOG.find((c) => c.id === previewCarId) ?? list[0];
  const owned = save.unlockedCarIds.includes(car.id);
  const selected = save.selectedCarId === car.id;
  const canAfford = save.coins >= car.price;
  const upgrades = getCarUpgrades(save, car.id);
  const perf = getEffectiveCarPerformance(car, upgrades);

  // Keep the active car tile smoothly centered inside the horizontal strip
  useEffect(() => {
    const el = tileRefs.current[car.id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [car.id, filter]);

  const handleFilterChange = (next: FilterTab) => {
    setFilter(next);
    const nextList =
      next === 'All'
        ? CAR_CATALOG
        : next === 'Owned'
          ? CAR_CATALOG.filter((c) => save.unlockedCarIds.includes(c.id))
          : CAR_CATALOG.filter((c) => c.carClass === next);
    if (nextList.length > 0 && !nextList.some((c) => c.id === previewCarId)) {
      onPreviewCar(nextList[0].id);
    }
  };

  const step = (delta: number) => {
    const nextIdx = (activeIdx + delta + list.length) % list.length;
    onPreviewCar(list[nextIdx].id);
  };

  const statRows = [
    { label: 'Speed', value: perf.stats.topSpeed, raw: `${perf.maxSpeedKmh} km/h`, color: 'bg-red-500' },
    { label: 'Accel', value: perf.stats.acceleration, raw: `${Math.round(perf.stats.acceleration)}`, color: 'bg-amber-400' },
    { label: 'Handling', value: perf.stats.handling, raw: `${Math.round(perf.stats.handling)}`, color: 'bg-emerald-400' },
    { label: 'Nitro', value: perf.stats.nitro, raw: `${Math.round(perf.nitroCapacity)}`, color: 'bg-cyan-400' },
  ];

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
          <div className="flex items-center gap-2.5 rounded bg-slate-950/88 px-4 py-2 border border-slate-700/70">
            <h1 className="font-display text-base sm:text-lg font-bold italic uppercase tracking-wider text-white">
              Showroom
            </h1>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300 tabular-nums">
              {save.unlockedCarIds.length}/{CAR_CATALOG.length}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 rounded bg-slate-950/78 px-3 py-2 text-xs font-medium text-slate-300 border border-slate-700/60">
            <RotateCw className="h-3.5 w-3.5 text-amber-400" />
            <span>Drag car to inspect</span>
          </div>
          <div className="flex items-center gap-1.5 rounded bg-slate-950/88 px-3.5 py-2 text-sm font-bold text-amber-300 border border-amber-500/40 tabular-nums">
            <CoinIcon className="h-4 w-4" />
            <span>{save.coins.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Bottom unified dock (keeps 3D turntable unobstructed in center) */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-5xl flex-col gap-2.5 rounded-md bg-slate-950/92 p-3 sm:p-4 border border-slate-700/80">
        {/* Class filter row */}
        <div className="no-scrollbar flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
          <div className="flex items-center gap-1.5">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab;
              const count =
                tab === 'All'
                  ? CAR_CATALOG.length
                  : tab === 'Owned'
                    ? save.unlockedCarIds.length
                    : CAR_CATALOG.filter((c) => c.carClass === tab).length;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleFilterChange(tab)}
                  className={`flex min-h-[30px] shrink-0 items-center gap-1.5 rounded px-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    active
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`tabular-nums text-[10px] ${
                      active ? 'text-slate-900/80' : 'text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="hidden md:inline text-[11px] font-semibold uppercase tracking-wider text-slate-400 tabular-nums">
            {activeIdx + 1} / {list.length}
          </span>
        </div>

        {/* Main details row */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Car identity + prev/next */}
          <div className="flex items-center justify-between md:justify-start gap-2.5">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous car"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded bg-slate-800 text-slate-100 border border-slate-600/60 hover:bg-slate-700 active:scale-95 transition-transform"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="min-w-[175px] text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-1.5">
                <span
                  className={`rounded border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${CLASS_BADGE_STYLES[car.carClass]}`}
                >
                  {car.carClass}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 truncate">
                  {car.category}
                </span>
              </div>
              <div className="font-display text-2xl font-bold italic uppercase tracking-wide text-white leading-tight">
                {car.name}
              </div>
            </div>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next car"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded bg-slate-800 text-slate-100 border border-slate-600/60 hover:bg-slate-700 active:scale-95 transition-transform"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* 4 compact stat bars */}
          <div className="grid flex-1 grid-cols-2 sm:grid-cols-4 gap-2.5 md:max-w-lg">
            {statRows.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide">
                  <span className="text-slate-400">{row.label}</span>
                  <span className="text-slate-100 tabular-nums">{row.raw}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-800">
                  <div
                    className={`h-full transition-[width] duration-200 ${row.color}`}
                    style={{ width: `${Math.min(100, row.value)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Action button(s) */}
          <div className="flex items-center gap-2 shrink-0">
            {owned ? (
              selected ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenGarage}
                    aria-label="Tune in Garage"
                    className="flex h-[46px] items-center justify-center gap-1.5 rounded bg-slate-800 px-3.5 text-xs font-bold uppercase tracking-wider text-amber-300 border border-slate-600/60 hover:bg-slate-700 active:scale-95 transition-transform"
                  >
                    <Wrench className="h-4 w-4" />
                    <span className="hidden sm:inline">Tune</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRaceNow}
                    className="flex min-h-[46px] flex-1 md:flex-none items-center justify-center gap-2 rounded bg-gradient-to-r from-red-600 to-amber-500 px-5 font-display text-base font-bold italic uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-transform"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Race</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onBuyOrSelect(car.id)}
                  className="flex min-h-[46px] flex-1 md:flex-none items-center justify-center gap-2 rounded bg-emerald-500 px-5 font-display text-base font-bold uppercase tracking-wider text-slate-950 hover:bg-emerald-400 active:scale-95 transition-transform"
                >
                  <Check className="h-4 w-4" />
                  <span>Select</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => onBuyOrSelect(car.id)}
                disabled={!canAfford}
                className={`flex min-h-[46px] flex-1 md:flex-none items-center justify-center gap-2 rounded px-5 font-display text-base font-bold uppercase tracking-wider tabular-nums transition-transform ${
                  canAfford
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-95'
                    : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                }`}
              >
                {canAfford ? <CoinIcon className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                <span>Buy {car.price.toLocaleString()}</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable 14-car quick selector strip */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pt-1.5 border-t border-slate-800">
          {list.map((item) => {
            const isPrev = item.id === car.id;
            const isOwned = save.unlockedCarIds.includes(item.id);
            const isSel = save.selectedCarId === item.id;
            const swatch = save.carPaints[item.id] ?? item.defaultPaint;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tileRefs.current[item.id] = el;
                }}
                type="button"
                onClick={() => onPreviewCar(item.id)}
                className={`flex min-w-[132px] shrink-0 flex-col gap-0.5 rounded px-2.5 py-2 text-left transition-colors ${
                  isPrev
                    ? 'bg-slate-800 text-white border border-amber-400'
                    : 'bg-slate-900/90 text-slate-300 border border-slate-800 hover:bg-slate-800/70'
                }`}
              >
                <div className="flex w-full items-center gap-1.5">
                  <span
                    className="h-3 w-3 shrink-0 rounded-xs border border-white/30"
                    style={{ backgroundColor: swatch }}
                  />
                  <span className="truncate font-display text-xs font-bold uppercase">
                    {item.name}
                  </span>
                  {isSel ? (
                    <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : !isOwned ? (
                    <Lock className="ml-auto h-3 w-3 shrink-0 text-slate-500" />
                  ) : null}
                </div>
                <div className="flex w-full items-center justify-between text-[10px] font-semibold tabular-nums">
                  <span className="text-slate-400 uppercase">{item.carClass}</span>
                  <span className={isOwned ? 'text-emerald-400' : 'text-amber-300'}>
                    {isSel ? 'Active' : isOwned ? 'Owned' : item.price.toLocaleString()}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
