import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { useState } from 'react';
import {
  CameraMode,
  GameSettings,
  QualityLevel,
  TouchControlMode,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onChange,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const patch = (partial: Partial<GameSettings>) => {
    onChange({ ...settings, ...partial });
  };

  const qualities: QualityLevel[] = ['auto', 'high', 'medium', 'low'];
  const touchModes: Array<{ id: TouchControlMode; label: string }> = [
    { id: 'always', label: 'Always' },
    { id: 'auto', label: 'Mobile' },
    { id: 'hidden', label: 'Hidden' },
  ];
  const cameras: Array<{ id: CameraMode; label: string }> = [
    { id: 'chase', label: 'Chase' },
    { id: 'far', label: 'Far' },
    { id: 'hood', label: 'Hood' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/76 p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-md bg-slate-900 border border-slate-700 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="font-display text-xl font-bold italic uppercase tracking-wider text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto px-5 py-4">
          {/* Audio */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Audio
              </span>
              <button
                type="button"
                onClick={() => patch({ muted: !settings.muted })}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold uppercase ${
                  settings.muted
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {settings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{settings.muted ? 'Muted' : 'Sound On'}</span>
              </button>
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>Engine & SFX</span>
                <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) => patch({ sfxVolume: Number(e.target.value) / 100, muted: false })}
                className="racing-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>Racing Music</span>
                <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) => patch({ musicVolume: Number(e.target.value) / 100, muted: false })}
                className="racing-slider w-full"
              />
            </label>
          </div>

          {/* Controls */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <span className="block text-xs font-bold uppercase tracking-widest text-amber-400">
              Controls & Camera
            </span>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>Steering Sensitivity</span>
                <span className="tabular-nums">{settings.steeringSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={60}
                max={150}
                step={5}
                value={Math.round(settings.steeringSensitivity * 100)}
                onChange={(e) => patch({ steeringSensitivity: Number(e.target.value) / 100 })}
                className="racing-slider w-full"
              />
            </label>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-200">Auto-Accelerate</div>
                <div className="text-[11px] text-slate-400">Hold throttle automatically in races</div>
              </div>
              <button
                type="button"
                onClick={() => patch({ autoAccelerate: !settings.autoAccelerate })}
                className={`min-w-[72px] rounded px-3 py-1.5 text-xs font-bold uppercase transition-colors ${
                  settings.autoAccelerate
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {settings.autoAccelerate ? 'On' : 'Off'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-300">On-Screen Buttons</div>
              <div className="grid grid-cols-3 gap-1.5">
                {touchModes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => patch({ touchControls: m.id })}
                    className={`min-h-[36px] rounded text-xs font-bold uppercase ${
                      settings.touchControls === m.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-300">Camera View</div>
              <div className="grid grid-cols-3 gap-1.5">
                {cameras.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => patch({ cameraMode: c.id })}
                    className={`min-h-[36px] rounded text-xs font-bold uppercase ${
                      settings.cameraMode === c.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Graphics */}
          <div className="space-y-2 border-t border-slate-800 pt-4">
            <span className="block text-xs font-bold uppercase tracking-widest text-amber-400">
              Graphics Quality
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => patch({ quality: q })}
                  className={`min-h-[36px] rounded text-xs font-bold uppercase ${
                    settings.quality === q
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Reset Save */}
          <div className="border-t border-slate-800 pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full min-h-[38px] items-center justify-center gap-2 rounded bg-slate-800 text-xs font-bold uppercase tracking-wider text-red-400 border border-red-900/60 hover:bg-red-950/60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Saved Progress</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  className="flex-1 min-h-[38px] rounded bg-red-600 text-xs font-bold uppercase text-white hover:bg-red-500"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 min-h-[38px] rounded bg-slate-800 text-xs font-bold uppercase text-slate-200 hover:bg-slate-700"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded bg-amber-400 font-display text-base font-bold uppercase tracking-wider text-slate-950 hover:bg-amber-300"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
