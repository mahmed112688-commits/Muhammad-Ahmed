import { Car, Home, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { formatOrdinal, formatRaceTime } from '../game/catalog';
import { RaceResult } from '../game/types';
import { CoinIcon } from './TitleLogo';

interface ResultsScreenProps {
  result: RaceResult;
  totalBankCoins: number;
  onRaceAgain: () => void;
  onOpenGarage: () => void;
  onOpenCars: () => void;
  onMainMenu: () => void;
}

export function ResultsScreen({
  result,
  totalBankCoins,
  onRaceAgain,
  onOpenGarage,
  onOpenCars,
  onMainMenu,
}: ResultsScreenProps) {
  const isPodium = result.position <= 3;
  const rankColor =
    result.position === 1
      ? 'text-amber-300'
      : result.position === 2
        ? 'text-slate-200'
        : result.position === 3
          ? 'text-orange-400'
          : 'text-slate-300';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/76 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-md bg-slate-900 border border-slate-700 text-slate-100">
        {/* Header banner */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded ${
                result.position === 1
                  ? 'bg-amber-400 text-slate-950'
                  : isPodium
                    ? 'bg-slate-800 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}
            >
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                {result.trackName} · Race Complete
              </div>
              <div className="flex items-center gap-2">
                <h2 className={`font-display text-3xl font-bold italic uppercase leading-none ${rankColor}`}>
                  {formatOrdinal(result.position)} Place
                </h2>
                {result.isNewBestScore && (
                  <span className="rounded bg-emerald-500 px-2 py-0.5 text-[10px] font-extrabold uppercase text-slate-950">
                    New Best
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Bank
            </div>
            <div className="flex items-center justify-end gap-1.5 font-display text-lg font-bold text-amber-300 tabular-nums">
              <CoinIcon className="h-4 w-4" />
              <span>{totalBankCoins.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {/* 4 key metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded bg-slate-950/90 p-2.5 border border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Time
              </div>
              <div className="font-display text-lg font-bold text-white tabular-nums">
                {formatRaceTime(result.elapsedSeconds)}
              </div>
            </div>
            <div className="rounded bg-slate-950/90 p-2.5 border border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Top Speed
              </div>
              <div className="font-display text-lg font-bold text-cyan-300 tabular-nums">
                {result.topSpeedKmh} <span className="text-xs font-semibold">km/h</span>
              </div>
            </div>
            <div className="rounded bg-slate-950/90 p-2.5 border border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Score
              </div>
              <div className="font-display text-lg font-bold text-amber-300 tabular-nums">
                {result.score.toLocaleString()}
              </div>
            </div>
            <div className="rounded bg-slate-950/90 p-2.5 border border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Near Misses
              </div>
              <div className="font-display text-lg font-bold text-emerald-300 tabular-nums">
                {result.nearMisses}
              </div>
            </div>
          </div>

          {/* Rewards breakdown */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-amber-500/12 px-3.5 py-2.5 border border-amber-500/35">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-200 tabular-nums">
              <span>Race Coins: +{result.coinsCollected}</span>
              <span>Placement Bonus: +{result.placementBonus}</span>
            </div>
            <div className="flex items-center gap-1.5 font-display text-lg font-bold text-amber-300 tabular-nums">
              <CoinIcon className="h-4.5 w-4.5" />
              <span>+{result.totalCoinsEarned} Earned</span>
            </div>
          </div>

          {/* Standings */}
          <div className="overflow-hidden rounded border border-slate-800">
            <div className="bg-slate-950 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Final Standings
            </div>
            <div className="divide-y divide-slate-800/80">
              {result.standings.map((st) => (
                <div
                  key={st.id}
                  className={`flex items-center justify-between px-3 py-2 text-xs ${
                    st.isPlayer ? 'bg-amber-400/14 font-bold text-white' : 'bg-slate-900/70 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 font-display font-bold tabular-nums text-amber-300">
                      {st.position}
                    </span>
                    <span
                      className="h-3 w-3 shrink-0 rounded-xs border border-white/25"
                      style={{ backgroundColor: st.paintHex }}
                    />
                    <span className="truncate">{st.name}</span>
                    <span className="hidden sm:inline truncate text-[11px] text-slate-400">
                      {st.carName}
                    </span>
                  </div>
                  <span className="font-mono text-xs tabular-nums">
                    {st.position === 1
                      ? formatRaceTime(st.finishTime)
                      : `+${st.gapSeconds.toFixed(1)}s`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="grid grid-cols-3 sm:grid-cols-[1.5fr_1fr_1fr_1fr] gap-2 border-t border-slate-800 bg-slate-950 px-4 py-3">
          <button
            type="button"
            onClick={onRaceAgain}
            className="col-span-3 sm:col-span-1 flex min-h-[46px] items-center justify-center gap-2 rounded bg-gradient-to-r from-red-600 to-amber-500 font-display text-base font-bold italic uppercase tracking-wider text-white hover:brightness-110 active:scale-[0.98] transition-transform"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Race Again</span>
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded bg-slate-800 text-xs font-bold uppercase text-slate-100 hover:bg-slate-700"
          >
            <Wrench className="h-3.5 w-3.5 text-amber-400" />
            <span>Garage</span>
          </button>
          <button
            type="button"
            onClick={onOpenCars}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded bg-slate-800 text-xs font-bold uppercase text-slate-100 hover:bg-slate-700"
          >
            <Car className="h-3.5 w-3.5 text-cyan-400" />
            <span>Cars</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded bg-slate-800 text-xs font-bold uppercase text-slate-100 hover:bg-slate-700"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
