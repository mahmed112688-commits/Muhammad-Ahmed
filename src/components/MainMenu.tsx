import { Car, Play, Settings, Volume2, VolumeX, Wrench } from 'lucide-react';
import { getCarSpec, TRACK_CATALOG } from '../game/catalog';
import { PlayerSave, TrackId } from '../game/types';
import { CoinIcon, TitleLogo } from './TitleLogo';

interface MainMenuProps {
  save: PlayerSave;
  muted: boolean;
  onPlay: () => void;
  onOpenCars: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onSelectTrack: (id: TrackId) => void;
  onToggleMute: () => void;
}

export function MainMenu({
  save,
  muted,
  onPlay,
  onOpenCars,
  onOpenGarage,
  onOpenSettings,
  onSelectTrack,
  onToggleMute,
}: MainMenuProps) {
  const car = getCarSpec(save.selectedCarId);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top bar: Title lockup on left, coins & mute on right */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex flex-col gap-2">
          <TitleLogo />
          <div className="flex flex-wrap items-center gap-2 pl-1">
            <div className="flex items-center gap-1.5 rounded bg-slate-950/85 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 border border-amber-500/35 tabular-nums">
              <CoinIcon className="h-4 w-4" />
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <div className="rounded bg-slate-950/85 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-200 border border-slate-600/50">
              {car.name}
              <span className="ml-2 text-slate-400">· {car.category}</span>
            </div>
            {save.racesWon > 0 && (
              <div className="rounded bg-slate-950/85 px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300 border border-emerald-500/35 tabular-nums">
                {save.racesWon} {save.racesWon === 1 ? 'Win' : 'Wins'}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded bg-slate-950/85 text-slate-100 border border-slate-600/60 hover:bg-slate-800 active:scale-95 transition-transform"
        >
          {muted ? <VolumeX className="h-5 w-5 text-red-400" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Unified bottom motorsport dock (leaves center 3D cruising car unobstructed) */}
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-2.5 pb-1">
        {/* Track selector strip */}
        <div className="pointer-events-auto flex w-full flex-wrap items-center justify-center gap-1.5 rounded bg-slate-950/88 p-1.5 border border-slate-700/75">
          {TRACK_CATALOG.map((track) => {
            const active = track.id === save.selectedTrackId;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(track.id)}
                className={`flex min-h-[40px] flex-1 basis-[150px] flex-col items-start justify-center rounded px-3 py-1.5 text-left transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900/90 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-wide">
                    {track.name}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      active
                        ? 'bg-slate-950/20 text-slate-950'
                        : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {track.difficulty}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-medium tabular-nums ${
                    active ? 'text-slate-900/85' : 'text-slate-400'
                  }`}
                >
                  {(track.lengthMeters / 1000).toFixed(1)} km · 1st: +{track.rewardFirst}
                </span>
              </button>
            );
          })}
        </div>

        {/* Primary CTA + Cars / Garage / Settings row */}
        <div className="pointer-events-auto grid w-full grid-cols-3 sm:grid-cols-[1.65fr_1fr_1fr_1fr] gap-2 rounded bg-slate-950/90 p-2 border border-slate-700/80">
          <button
            type="button"
            onClick={onPlay}
            className="col-span-3 sm:col-span-1 flex min-h-[52px] items-center justify-center gap-2.5 rounded bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 px-6 font-display text-xl font-bold italic uppercase tracking-widest text-white hover:brightness-110 active:scale-[0.98] transition-transform"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenCars}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded bg-slate-800/95 px-3 font-display text-sm sm:text-base font-bold uppercase tracking-wider text-slate-100 border border-slate-600/60 hover:bg-slate-700 active:scale-[0.98] transition-transform"
          >
            <Car className="h-4 w-4 text-cyan-400" />
            <span>Cars</span>
          </button>

          <button
            type="button"
            onClick={onOpenGarage}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded bg-slate-800/95 px-3 font-display text-sm sm:text-base font-bold uppercase tracking-wider text-slate-100 border border-slate-600/60 hover:bg-slate-700 active:scale-[0.98] transition-transform"
          >
            <Wrench className="h-4 w-4 text-amber-400" />
            <span>Garage</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded bg-slate-800/95 px-3 font-display text-sm sm:text-base font-bold uppercase tracking-wider text-slate-100 border border-slate-600/60 hover:bg-slate-700 active:scale-[0.98] transition-transform"
          >
            <Settings className="h-4 w-4 text-slate-300" />
            <span>Settings</span>
          </button>
        </div>

        {/* Single flat control-hint line */}
        <div className="rounded bg-slate-950/78 px-3 py-1 text-center text-[11px] font-medium tracking-wide text-slate-300">
          Arrows / WASD Drive · Shift / Space Nitro · C Camera · Esc Pause · Touch Controls Ready
        </div>
      </div>
    </div>
  );
}
