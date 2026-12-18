import { useCallback, useEffect, useRef, useState } from 'react';
import { CarSelectScreen } from './components/CarSelectScreen';
import { GarageScreen } from './components/GarageScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { RacingHud } from './components/RacingHud';
import { ResultsScreen } from './components/ResultsScreen';
import { SettingsModal } from './components/SettingsModal';
import {
  createDefaultSave,
  getCarPaintHex,
  getCarSpec,
  getCarUpgrades,
  getEffectiveCarPerformance,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
} from './game/catalog';
import { RacingEngine } from './game/engine';
import {
  loadPlayerSave,
  loadSettings,
  persistPlayerSave,
  persistSettings,
} from './game/storage';
import {
  CameraMode,
  GameScreen,
  GameSettings,
  InputState,
  LoadingProgress,
  PlayerSave,
  RaceHudSnapshot,
  RaceResult,
  TrackId,
  UpgradeKey,
} from './game/types';

const INITIAL_HUD: RaceHudSnapshot = {
  speedKmh: 0,
  rpmRatio: 0.12,
  gear: 1,
  nitro: 55,
  nitroMax: 100,
  nitroActive: false,
  position: 4,
  totalRacers: 6,
  distanceMeters: 0,
  trackLengthMeters: 3200,
  progress: 0,
  opponentProgress: [0, 0, 0, 0, 0],
  elapsedSeconds: 0,
  score: 0,
  coinsCollected: 0,
  countdown: 3,
  countdownLabel: '3',
  hitFlash: 0,
  nearMissCount: 0,
  slipstreaming: false,
  braking: false,
  callout: null,
};

const CAMERA_CYCLE: CameraMode[] = ['chase', 'far', 'hood'];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);

  const [save, setSave] = useState<PlayerSave>(() => loadPlayerSave());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [screen, setScreen] = useState<GameScreen>('loading');
  const [loading, setLoading] = useState<LoadingProgress>({
    percent: 4,
    stage: 'Starting Turbo Racing 3D...',
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewCarId, setPreviewCarId] = useState<string>(save.selectedCarId);
  const [hud, setHud] = useState<RaceHudSnapshot>(INITIAL_HUD);
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);

  // Refs keeping latest state accessible inside engine callbacks without remounting WebGL
  const saveRef = useRef(save);
  saveRef.current = save;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;

  const updateSave = useCallback((updater: (prev: PlayerSave) => PlayerSave) => {
    setSave((prev) => {
      const next = updater(prev);
      persistPlayerSave(next);
      return next;
    });
  }, []);

  const updateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    persistSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const syncEngineCar = useCallback((carId: string, currentSave: PlayerSave) => {
    const spec = getCarSpec(carId);
    const upgrades = getCarUpgrades(currentSave, carId);
    const perf = getEffectiveCarPerformance(spec, upgrades);
    const paint = getCarPaintHex(currentSave, carId);
    engineRef.current?.setPlayerCar(carId, paint, perf);
  }, []);

  const startRace = useCallback(() => {
    const currentSave = saveRef.current;
    setSettingsOpen(false);
    setRaceResult(null);
    syncEngineCar(currentSave.selectedCarId, currentSave);
    engineRef.current?.setTrack(currentSave.selectedTrackId);
    setScreen('racing');
    engineRef.current?.startRace();
  }, [syncEngineCar]);

  const togglePause = useCallback(() => {
    const cur = screenRef.current;
    if (cur === 'racing') {
      setScreen('paused');
      engineRef.current?.setScreen('paused');
    } else if (cur === 'paused') {
      if (settingsOpenRef.current) {
        setSettingsOpen(false);
        return;
      }
      setScreen('racing');
      engineRef.current?.setScreen('racing');
    }
  }, []);

  const toggleMute = useCallback(() => {
    const cur = settingsRef.current;
    const next = { ...cur, muted: !cur.muted };
    updateSettings(next);
  }, [updateSettings]);

  const cycleCamera = useCallback(() => {
    const cur = settingsRef.current;
    const idx = CAMERA_CYCLE.indexOf(cur.cameraMode);
    const nextMode = CAMERA_CYCLE[(idx + 1) % CAMERA_CYCLE.length];
    updateSettings({ ...cur, cameraMode: nextMode });
    engineRef.current?.audio.playClick();
  }, [updateSettings]);

  // Mount Three.js RacingEngine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let readyTimer: number | null = null;
    const initialSave = saveRef.current;
    const initialSettings = settingsRef.current;
    const engine = new RacingEngine(
      el,
      initialSave.selectedCarId,
      getCarPaintHex(initialSave, initialSave.selectedCarId),
      getCarUpgrades(initialSave, initialSave.selectedCarId),
      initialSave.selectedTrackId,
      initialSettings,
      {
        onLoadingProgress: (p) => {
          setLoading(p);
          if (p.percent >= 100) {
            readyTimer = window.setTimeout(() => {
              setScreen('menu');
            }, 180);
          }
        },
        onHudUpdate: (snap) => {
          setHud(snap);
        },
        onRaceFinish: (rawResult) => {
          const cur = saveRef.current;
          const prevBestScore = cur.bestScores[rawResult.trackId] ?? 0;
          const prevBestTime = cur.bestTimes[rawResult.trackId] ?? Infinity;
          const isNewBestScore = rawResult.score > prevBestScore;
          const isNewBestTime = rawResult.elapsedSeconds < prevBestTime;
          updateSave((prev) => {
            const pScore = prev.bestScores[rawResult.trackId] ?? 0;
            const pTime = prev.bestTimes[rawResult.trackId] ?? Infinity;
            return {
              ...prev,
              coins: prev.coins + rawResult.totalCoinsEarned,
              racesCompleted: prev.racesCompleted + 1,
              racesWon: prev.racesWon + (rawResult.position === 1 ? 1 : 0),
              bestScores: {
                ...prev.bestScores,
                [rawResult.trackId]: Math.max(pScore, rawResult.score),
              },
              bestTimes: {
                ...prev.bestTimes,
                [rawResult.trackId]: Math.min(pTime, rawResult.elapsedSeconds),
              },
            };
          });
          setRaceResult({
            ...rawResult,
            isNewBestScore,
            isNewBestTime,
          });
          setScreen('results');
        },
        onTogglePause: () => togglePause(),
        onToggleMute: () => toggleMute(),
        onCycleCamera: () => cycleCamera(),
        onMenuStart: () => {
          if (!settingsOpenRef.current && screenRef.current === 'menu') {
            startRace();
          }
        },
      },
    );

    engineRef.current = engine;
    return () => {
      if (readyTimer !== null) window.clearTimeout(readyTimer);
      engine.dispose();
      engineRef.current = null;
    };
  }, [cycleCamera, startRace, toggleMute, togglePause, updateSave]);

  const navigateMenu = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playClick();
    setSettingsOpen(false);
    setRaceResult(null);
    syncEngineCar(saveRef.current.selectedCarId, saveRef.current);
    setScreen('menu');
    engineRef.current?.setScreen('menu');
  }, [syncEngineCar]);

  const navigateCars = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playClick();
    setSettingsOpen(false);
    setPreviewCarId(saveRef.current.selectedCarId);
    syncEngineCar(saveRef.current.selectedCarId, saveRef.current);
    setScreen('cars');
    engineRef.current?.setScreen('cars');
  }, [syncEngineCar]);

  const navigateGarage = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playClick();
    setSettingsOpen(false);
    syncEngineCar(saveRef.current.selectedCarId, saveRef.current);
    setScreen('garage');
    engineRef.current?.setScreen('garage');
  }, [syncEngineCar]);

  const handleSelectTrack = useCallback((trackId: TrackId) => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playClick();
    updateSave((prev) => ({ ...prev, selectedTrackId: trackId }));
    engineRef.current?.setTrack(trackId);
  }, [updateSave]);

  const handlePreviewCar = useCallback(
    (carId: string) => {
      engineRef.current?.audio.unlock();
      engineRef.current?.audio.playClick();
      setPreviewCarId(carId);
      syncEngineCar(carId, saveRef.current);
    },
    [syncEngineCar],
  );

  const handleBuyOrSelectCar = useCallback(
    (carId: string) => {
      const car = getCarSpec(carId);
      const cur = saveRef.current;
      engineRef.current?.audio.unlock();
      if (cur.unlockedCarIds.includes(carId)) {
        updateSave((prev) => ({ ...prev, selectedCarId: carId }));
        engineRef.current?.audio.playClick();
        return;
      }
      if (cur.coins < car.price) return;
      updateSave((prev) => {
        if (prev.unlockedCarIds.includes(carId) || prev.coins < car.price) return prev;
        return {
          ...prev,
          coins: prev.coins - car.price,
          unlockedCarIds: [...prev.unlockedCarIds, carId],
          selectedCarId: carId,
        };
      });
      engineRef.current?.audio.playUpgrade();
    },
    [updateSave],
  );

  const handleApplyOrBuyPaint = useCallback(
    (paintId: string, hex: string, price: number) => {
      engineRef.current?.audio.unlock();
      const cur = saveRef.current;
      const carId = cur.selectedCarId;
      const car = getCarSpec(carId);
      const owned =
        price === 0 ||
        cur.unlockedPaints.includes(paintId) ||
        car.defaultPaint.toLowerCase() === hex.toLowerCase();
      if (!owned && cur.coins < price) return;
      const nextPreview: PlayerSave = {
        ...cur,
        coins: owned ? cur.coins : cur.coins - price,
        unlockedPaints: owned ? cur.unlockedPaints : [...cur.unlockedPaints, paintId],
        carPaints: { ...cur.carPaints, [carId]: hex },
      };
      updateSave((prev) => {
        const isOwned =
          price === 0 ||
          prev.unlockedPaints.includes(paintId) ||
          car.defaultPaint.toLowerCase() === hex.toLowerCase();
        if (!isOwned && prev.coins < price) return prev;
        return {
          ...prev,
          coins: isOwned ? prev.coins : prev.coins - price,
          unlockedPaints: isOwned ? prev.unlockedPaints : [...prev.unlockedPaints, paintId],
          carPaints: { ...prev.carPaints, [carId]: hex },
        };
      });
      syncEngineCar(carId, nextPreview);
      if (!owned) engineRef.current?.audio.playUpgrade();
      else engineRef.current?.audio.playClick();
    },
    [syncEngineCar, updateSave],
  );

  const handleUpgrade = useCallback(
    (key: UpgradeKey) => {
      engineRef.current?.audio.unlock();
      const cur = saveRef.current;
      const carId = cur.selectedCarId;
      const curLevels = getCarUpgrades(cur, carId);
      const level = curLevels[key];
      if (level >= MAX_UPGRADE_LEVEL) return;
      const cost = getUpgradeCost(key, level);
      if (cur.coins < cost) return;
      const nextPreview: PlayerSave = {
        ...cur,
        coins: cur.coins - cost,
        upgrades: { ...cur.upgrades, [carId]: { ...curLevels, [key]: level + 1 } },
      };
      updateSave((prev) => {
        const prevLevels = getCarUpgrades(prev, carId);
        const lv = prevLevels[key];
        const c = getUpgradeCost(key, lv);
        if (lv >= MAX_UPGRADE_LEVEL || prev.coins < c) return prev;
        return {
          ...prev,
          coins: prev.coins - c,
          upgrades: { ...prev.upgrades, [carId]: { ...prevLevels, [key]: lv + 1 } },
        };
      });
      syncEngineCar(carId, nextPreview);
      engineRef.current?.audio.playUpgrade();
    },
    [syncEngineCar, updateSave],
  );

  const handleResetSave = useCallback(() => {
    const fresh = createDefaultSave();
    setSave(fresh);
    persistPlayerSave(fresh);
    setPreviewCarId(fresh.selectedCarId);
    syncEngineCar(fresh.selectedCarId, fresh);
    engineRef.current?.setTrack(fresh.selectedTrackId);
    engineRef.current?.audio.playClick();
  }, [syncEngineCar]);

  const handleTouchInput = useCallback((key: keyof InputState, pressed: boolean) => {
    engineRef.current?.setTouchInput(key, pressed);
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-slate-950">
      {/* Isolated WebGL canvas host (never re-created on React state updates) */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {screen === 'loading' && <LoadingScreen progress={loading} />}

      {screen === 'menu' && (
        <MainMenu
          save={save}
          muted={settings.muted}
          onPlay={startRace}
          onOpenCars={navigateCars}
          onOpenGarage={navigateGarage}
          onOpenSettings={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playClick();
            setSettingsOpen(true);
          }}
          onSelectTrack={handleSelectTrack}
          onToggleMute={toggleMute}
        />
      )}

      {screen === 'cars' && (
        <CarSelectScreen
          save={save}
          previewCarId={previewCarId}
          onPreviewCar={handlePreviewCar}
          onBuyOrSelect={handleBuyOrSelectCar}
          onRaceNow={startRace}
          onOpenGarage={navigateGarage}
          onBack={navigateMenu}
        />
      )}

      {screen === 'garage' && (
        <GarageScreen
          save={save}
          onApplyOrBuyPaint={handleApplyOrBuyPaint}
          onUpgrade={handleUpgrade}
          onBack={navigateMenu}
        />
      )}

      {(screen === 'racing' || screen === 'paused') && (
        <RacingHud
          hud={hud}
          settings={settings}
          onTouchInput={handleTouchInput}
          onPause={togglePause}
          onToggleMute={toggleMute}
          onCycleCamera={cycleCamera}
        />
      )}

      {screen === 'paused' && !settingsOpen && (
        <PauseModal
          muted={settings.muted}
          onResume={togglePause}
          onRestart={startRace}
          onOpenSettings={() => {
            engineRef.current?.audio.playClick();
            setSettingsOpen(true);
          }}
          onToggleMute={toggleMute}
          onQuitToMenu={navigateMenu}
        />
      )}

      {screen === 'results' && raceResult && (
        <ResultsScreen
          result={raceResult}
          totalBankCoins={save.coins}
          onRaceAgain={startRace}
          onOpenGarage={navigateGarage}
          onOpenCars={navigateCars}
          onMainMenu={navigateMenu}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onResetSave={handleResetSave}
          onClose={() => {
            engineRef.current?.audio.playClick();
            setSettingsOpen(false);
          }}
        />
      )}
    </div>
  );
}
