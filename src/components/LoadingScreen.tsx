import { LoadingProgress } from '../game/types';
import { TitleLogo } from './TitleLogo';

interface LoadingScreenProps {
  progress: LoadingProgress;
}

const SEGMENTS = 20;

export function LoadingScreen({ progress }: LoadingScreenProps) {
  const filled = Math.round((progress.percent / 100) * SEGMENTS);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 px-6 text-slate-100"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 35%, rgba(239, 68, 68, 0.22), rgba(15, 23, 42, 0.96) 55%, #020617 100%)',
      }}
    >
      {/* Subtle angled motorsport track lines */}
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-55deg, transparent 0px, transparent 36px, rgba(248,250,252,0.18) 36px, rgba(248,250,252,0.18) 38px)',
        }}
      />

      <div className="relative flex w-full max-w-md flex-col items-center gap-8">
        <TitleLogo />

        <div className="w-full space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-slate-300">
            <span>{progress.stage}</span>
            <span className="font-display text-sm font-bold text-amber-400 tabular-nums">
              {progress.percent}%
            </span>
          </div>

          {/* Segmented RPM loading meter */}
          <div className="flex gap-1.5 rounded bg-slate-900/90 p-1.5 border border-slate-700/80">
            {Array.from({ length: SEGMENTS }).map((_, idx) => {
              const active = idx < filled;
              const colorClass = !active
                ? 'bg-slate-800'
                : idx >= 16
                  ? 'bg-red-500'
                  : idx >= 11
                    ? 'bg-amber-400'
                    : 'bg-cyan-400';
              return (
                <div
                  key={idx}
                  className={`h-3 flex-1 skew-x-[-14deg] transition-colors duration-100 ${colorClass}`}
                />
              );
            })}
          </div>
        </div>

        <p className="text-center text-xs font-medium tracking-wide text-slate-400">
          TIP: Pass close to traffic for a Near Miss bonus and extra Nitro boost.
        </p>
      </div>
    </div>
  );
}
