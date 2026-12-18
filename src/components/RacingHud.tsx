import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Flag,
  Flame,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatOrdinal, formatRaceTime } from '../game/catalog';
import { GameSettings, InputState, RaceHudSnapshot } from '../game/types';
import { CoinIcon } from './TitleLogo';

interface RacingHudProps {
  hud: RaceHudSnapshot;
  settings: GameSettings;
  onTouchInput: (key: keyof InputState, pressed: boolean) => void;
  onPause: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
}

interface TouchHoldButtonProps {
  label: string;
  inputKey: keyof InputState;
  onTouchInput: (key: keyof InputState, pressed: boolean) => void;
  className: string;
  activeClassName: string;
  disabled?: boolean;
  children: React.ReactNode;
}

function TouchHoldButton({
  label,
  inputKey,
  onTouchInput,
  className,
  activeClassName,
  disabled = false,
  children,
}: TouchHoldButtonProps) {
  const [pressed, setPressed] = useState(false);

  const release = () => {
    setPressed(false);
    onTouchInput(inputKey, false);
  };

  useEffect(() => {
    if (disabled && pressed) {
      setPressed(false);
      onTouchInput(inputKey, false);
    }
  }, [disabled, pressed, inputKey, onTouchInput]);

  useEffect(() => {
    return () => {
      onTouchInput(inputKey, false);
    };
  }, [inputKey, onTouchInput]);

  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic events.
        }
        setPressed(true);
        onTouchInput(inputKey, true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className={`touch-control pointer-events-auto flex flex-col items-center justify-center rounded-md border-2 transition-transform duration-75 ${
        pressed ? `scale-95 ${activeClassName}` : className
      } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      {children}
    </button>
  );
}

const RPM_BARS = 14;

export function RacingHud({
  hud,
  settings,
  onTouchInput,
  onPause,
  onToggleMute,
  onCycleCamera,
}: RacingHudProps) {
  const [isTouchOrCompact, setIsTouchOrCompact] = useState(false);

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsTouchOrCompact(coarse || window.innerWidth <= 960);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const showControls =
    settings.touchControls === 'always' ||
    (settings.touchControls === 'auto' && isTouchOrCompact);

  const nitroPct = Math.max(0, Math.min(100, (hud.nitro / Math.max(1, hud.nitroMax)) * 100));
  const nitroReady = hud.nitro >= 10 || hud.nitroActive;
  const filledRpm = Math.round(Math.min(1, hud.rpmRatio) * RPM_BARS);
  const remainingMeters = Math.max(0, hud.trackLengthMeters - hud.distanceMeters);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Collision red vignette flash */}
      {hud.hitFlash > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            opacity: hud.hitFlash * 0.68,
            boxShadow: 'inset 0 0 110px 36px rgba(239, 68, 68, 0.95)',
          }}
        />
      )}

      {/* Nitro cyan speed edge glow */}
      {hud.nitroActive && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 95px 22px rgba(6, 182, 212, 0.52)',
          }}
        />
      )}

      {/* TOP BAR */}
      <div className="relative flex items-start justify-between gap-2">
        {/* Top-left: Position + Score + Coins */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-stretch overflow-hidden rounded bg-slate-950/84 border border-slate-700/80">
            <div className="flex items-baseline gap-0.5 bg-amber-400 px-2.5 py-1 text-slate-950">
              <span className="font-display text-xl sm:text-2xl font-bold italic leading-none tabular-nums">
                {formatOrdinal(hud.position)}
              </span>
              <span className="text-[11px] font-extrabold opacity-75">/{hud.totalRacers}</span>
            </div>
            <div className="flex flex-col justify-center px-2.5 py-1">
              <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400 leading-none">
                Score
              </span>
              <span className="font-display text-sm sm:text-base font-bold text-white leading-tight tabular-nums">
                {hud.score.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-start rounded bg-slate-950/84 px-2.5 py-1 text-xs font-bold text-amber-300 border border-amber-500/35 tabular-nums">
            <CoinIcon className="h-3.5 w-3.5" />
            <span>{hud.coinsCollected}</span>
          </div>
        </div>

        {/* Top-center: Progress bar, distance & timer */}
        <div className="flex flex-1 max-w-xs sm:max-w-sm flex-col items-center gap-1 rounded bg-slate-950/84 px-3 py-1.5 border border-slate-700/80">
          <div className="flex w-full items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-200 tabular-nums">
            <span>{formatRaceTime(hud.elapsedSeconds)}</span>
            <span className="text-amber-300">
              {remainingMeters >= 1000
                ? `${(remainingMeters / 1000).toFixed(2)} km left`
                : `${remainingMeters} m left`}
            </span>
          </div>
          <div className="relative flex h-3 w-full items-center">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-amber-400"
                style={{ width: `${hud.progress * 100}%` }}
              />
            </div>
            {/* Opponent markers */}
            {hud.opponentProgress.map((p, idx) => (
              <span
                key={idx}
                className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-400 border border-slate-950"
                style={{ left: `${p * 100}%` }}
              />
            ))}
            {/* Player marker */}
            <span
              className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 border-2 border-slate-950"
              style={{ left: `${hud.progress * 100}%` }}
            />
            <Flag className="ml-1.5 h-3.5 w-3.5 shrink-0 text-slate-100" />
          </div>
        </div>

        {/* Top-right: Camera, Mute, Pause */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCycleCamera}
            aria-label="Switch camera view"
            className="flex h-11 w-11 items-center justify-center rounded bg-slate-950/84 text-slate-100 border border-slate-600/70 hover:bg-slate-800 active:scale-95 transition-transform"
          >
            <Camera className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-11 w-11 items-center justify-center rounded bg-slate-950/84 text-slate-100 border border-slate-600/70 hover:bg-slate-800 active:scale-95 transition-transform"
          >
            {settings.muted ? (
              <VolumeX className="h-4.5 w-4.5 text-red-400" />
            ) : (
              <Volume2 className="h-4.5 w-4.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause race"
            className="flex h-11 w-11 items-center justify-center rounded bg-slate-950/84 text-slate-100 border border-slate-600/70 hover:bg-slate-800 active:scale-95 transition-transform"
          >
            <Pause className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* CENTER TRANSIENT MESSAGES (Countdown & Callouts) */}
      <div className="pointer-events-none relative flex flex-1 flex-col items-center justify-center">
        {hud.countdown >= 0 && (
          <div className="flex flex-col items-center">
            <span
              className={`font-display text-7xl sm:text-8xl font-bold italic tracking-tight drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)] ${
                hud.countdown === 0 ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {hud.countdownLabel}
            </span>
          </div>
        )}

        {hud.callout && hud.countdown < 0 && (
          <div
            key={hud.callout.id}
            className={`mt-[-110px] rounded px-4 py-1.5 text-center border bg-slate-950/88 ${
              hud.callout.tone === 'cyan'
                ? 'border-cyan-400 text-cyan-300'
                : hud.callout.tone === 'emerald'
                  ? 'border-emerald-400 text-emerald-300'
                  : hud.callout.tone === 'rose'
                    ? 'border-red-400 text-red-300'
                    : 'border-amber-400 text-amber-300'
            }`}
          >
            <div className="font-display text-base sm:text-lg font-bold italic uppercase tracking-wider leading-tight">
              {hud.callout.text}
            </div>
            {hud.callout.subtext && (
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-200">
                {hud.callout.subtext}
              </div>
            )}
          </div>
        )}

        {hud.slipstreaming && !hud.callout && hud.countdown < 0 && (
          <div className="mt-[-120px] rounded bg-slate-950/80 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-cyan-300 border border-cyan-500/50">
            Drafting · +Nitro
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Steering (left) + Speedometer/Nitro (center) + Pedals/Nitro (right) */}
      <div className="relative flex items-end justify-between gap-2 pb-1">
        {/* Left: Steering controls */}
        {showControls ? (
          <div className="flex items-end gap-2">
            <TouchHoldButton
              label="Steer Left"
              inputKey="left"
              onTouchInput={onTouchInput}
              className="h-16 w-16 sm:h-[70px] sm:w-[70px] bg-slate-950/80 border-slate-500/80 text-white"
              activeClassName="bg-amber-400 border-amber-200 text-slate-950"
            >
              <ArrowLeft className="h-7 w-7" />
              <span className="text-[9px] font-extrabold uppercase tracking-wider">Left</span>
            </TouchHoldButton>
            <TouchHoldButton
              label="Steer Right"
              inputKey="right"
              onTouchInput={onTouchInput}
              className="h-16 w-16 sm:h-[70px] sm:w-[70px] bg-slate-950/80 border-slate-500/80 text-white"
              activeClassName="bg-amber-400 border-amber-200 text-slate-950"
            >
              <ArrowRight className="h-7 w-7" />
              <span className="text-[9px] font-extrabold uppercase tracking-wider">Right</span>
            </TouchHoldButton>
          </div>
        ) : (
          <div className="hidden sm:block text-[11px] font-semibold text-slate-200 bg-slate-950/70 px-2.5 py-1 rounded">
            WASD / Arrows · Shift Nitro · C Cam
          </div>
        )}

        {/* Center: Compact Speedometer + RPM + Nitro Gauge */}
        <div
          className={`flex flex-col gap-1.5 rounded-md bg-slate-950/88 px-3 py-2 border border-slate-700/85 ${
            showControls ? 'min-w-[138px] sm:min-w-[186px]' : 'ml-auto min-w-[200px]'
          }`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1">
              <span
                className={`font-display text-3xl sm:text-4xl font-bold italic leading-none tabular-nums ${
                  hud.nitroActive ? 'text-cyan-300' : 'text-white'
                }`}
              >
                {hud.speedKmh}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                km/h
              </span>
            </div>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-display text-xs font-bold text-amber-300 tabular-nums border border-slate-600/60">
              G{hud.gear}
            </span>
          </div>

          {/* Segmented RPM strip */}
          <div className="flex gap-0.5">
            {Array.from({ length: RPM_BARS }).map((_, i) => {
              const on = i < filledRpm;
              const tone = !on
                ? 'bg-slate-800'
                : i >= 11
                  ? 'bg-red-500'
                  : i >= 8
                    ? 'bg-amber-400'
                    : 'bg-emerald-400';
              return <div key={i} className={`h-1.5 flex-1 ${tone}`} />;
            })}
          </div>

          {/* Nitro gauge */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-widest">
              <span className={hud.nitroActive ? 'text-cyan-300' : 'text-slate-400'}>Nitro</span>
              <span className="text-cyan-300 tabular-nums">{Math.round(nitroPct)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-xs bg-slate-800">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.nitroActive
                    ? 'bg-cyan-300'
                    : nitroReady
                      ? 'bg-cyan-500'
                      : 'bg-slate-600'
                }`}
                style={{ width: `${nitroPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Nitro, Brake, Gas buttons */}
        {showControls && (
          <div className="flex flex-col items-end gap-2">
            <TouchHoldButton
              label="Nitro Boost"
              inputKey="nitro"
              onTouchInput={onTouchInput}
              disabled={!nitroReady}
              className="h-12 w-[136px] sm:w-[148px] bg-cyan-950/88 border-cyan-400 text-cyan-200 flex-row gap-1.5"
              activeClassName="bg-cyan-400 border-white text-slate-950 flex-row gap-1.5"
            >
              <Flame className="h-4.5 w-4.5" />
              <span className="font-display text-sm font-bold italic uppercase tracking-wider">
                Nitro
              </span>
            </TouchHoldButton>

            <div className="flex items-end gap-2">
              <TouchHoldButton
                label="Brake"
                inputKey="brake"
                onTouchInput={onTouchInput}
                className="h-16 w-16 sm:h-[70px] sm:w-[70px] bg-slate-950/80 border-red-500/80 text-red-300"
                activeClassName="bg-red-600 border-red-200 text-white"
              >
                <ArrowDown className="h-6 w-6" />
                <span className="text-[9px] font-extrabold uppercase tracking-wider">Brake</span>
              </TouchHoldButton>
              <TouchHoldButton
                label="Accelerate"
                inputKey="accelerate"
                onTouchInput={onTouchInput}
                className="h-16 w-16 sm:h-[70px] sm:w-[70px] bg-emerald-950/86 border-emerald-400 text-emerald-200"
                activeClassName="bg-emerald-400 border-white text-slate-950"
              >
                <ArrowUp className="h-6 w-6" />
                <span className="text-[9px] font-extrabold uppercase tracking-wider">Gas</span>
              </TouchHoldButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
