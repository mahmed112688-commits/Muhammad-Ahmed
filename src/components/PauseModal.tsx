import { Home, Play, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onQuitToMenu: () => void;
}

export function PauseModal({
  muted,
  onResume,
  onRestart,
  onOpenSettings,
  onToggleMute,
  onQuitToMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/76 p-4">
      <div className="w-full max-w-sm rounded-md bg-slate-900 border border-slate-700 p-5 text-slate-100">
        <div className="mb-5 text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
            Race Paused
          </div>
          <h2 className="mt-0.5 font-display text-3xl font-bold italic uppercase tracking-wider text-white">
            Pit Stop
          </h2>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded bg-gradient-to-r from-red-600 to-amber-500 font-display text-lg font-bold italic uppercase tracking-wider text-white hover:brightness-110 active:scale-[0.98] transition-transform"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded bg-slate-800 font-display text-base font-bold uppercase tracking-wider text-slate-100 border border-slate-600/60 hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4 text-cyan-400" />
            <span>Restart Race</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded bg-slate-800 text-xs font-bold uppercase tracking-wider text-slate-200 border border-slate-700 hover:bg-slate-700"
            >
              {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? 'Unmute' : 'Mute'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded bg-slate-800 text-xs font-bold uppercase tracking-wider text-slate-200 border border-slate-700 hover:bg-slate-700"
            >
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onQuitToMenu}
            className="mt-1 flex min-h-[42px] items-center justify-center gap-2 rounded bg-slate-950 text-xs font-bold uppercase tracking-wider text-slate-300 border border-slate-700/80 hover:bg-slate-800"
          >
            <Home className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
