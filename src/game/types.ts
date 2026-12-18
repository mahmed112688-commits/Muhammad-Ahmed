export type GameScreen =
  | 'loading'
  | 'menu'
  | 'cars'
  | 'garage'
  | 'racing'
  | 'paused'
  | 'results';

export type CarBodyStyle =
  | 'coupe'
  | 'muscle'
  | 'gt'
  | 'spyder'
  | 'hyper'
  | 'proto'
  | 'rally'
  | 'retro'
  | 'cyber'
  | 'formula';

export type CarClass = 'Street' | 'Sport' | 'Super' | 'Hyper';

export type UpgradeKey = 'engine' | 'turbo' | 'handling' | 'nitro';

export type CameraMode = 'chase' | 'far' | 'hood';

export type QualityLevel = 'auto' | 'high' | 'medium' | 'low';

export type TouchControlMode = 'always' | 'auto' | 'hidden';

export type TrackId = 'coastal' | 'sunset' | 'alpine';

export interface CarStats {
  topSpeed: number; // 0..100 display scale
  acceleration: number; // 0..100 display scale
  handling: number; // 0..100 display scale
  nitro: number; // 0..100 display scale
}

export interface CarSpec {
  id: string;
  name: string;
  category: string;
  carClass: CarClass;
  bodyStyle: CarBodyStyle;
  defaultPaint: string;
  accentColor: string;
  caliperColor: string;
  price: number;
  baseStats: CarStats;
  // Physical performance bounds
  maxSpeedKmh: number;
  accelRate: number; // km/h per second baseline
  steerResponsiveness: number; // lateral responsiveness multiplier
  nitroCapacity: number; // max nitro charge (100 base)
  nitroPower: number; // bonus top speed km/h
  // Optional visual trim overrides so each car has a distinct look
  stripeStyle?: 'single' | 'twin' | 'none';
  roofScoop?: boolean;
  rallyLights?: boolean;
  widebody?: boolean;
  lightbar?: boolean;
  wingOverride?: 'low' | 'gt' | 'swan' | 'fin' | 'ducktail' | 'rally' | 'formula' | 'none';
}

export interface PaintSwatch {
  id: string;
  name: string;
  hex: string;
  price: number;
}

export interface UpgradeLevels {
  engine: number; // 0..5
  turbo: number; // 0..5
  handling: number; // 0..5
  nitro: number; // 0..5
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: 'Rookie' | 'Pro' | 'Elite';
  lengthMeters: number;
  rewardFirst: number;
  aiSpeedMultiplier: number;
  trafficDensity: number;
  // Lighting & atmosphere
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  grassNear: string;
  grassFar: string;
  mountainColor: string;
  snowCapColor: string;
  hasCoastWater: boolean;
  windowGlow: number;
  // Curve profile harmonics
  curveFreq1: number;
  curveAmp1: number;
  curveFreq2: number;
  curveAmp2: number;
  hillFreq: number;
  hillAmp: number;
}

export interface PlayerSave {
  coins: number;
  selectedCarId: string;
  unlockedCarIds: string[];
  selectedTrackId: TrackId;
  carPaints: Record<string, string>; // carId -> hex
  unlockedPaints: string[]; // paint ids
  upgrades: Record<string, UpgradeLevels>; // carId -> levels
  bestScores: Record<string, number>; // trackId -> score
  bestTimes: Record<string, number>; // trackId -> seconds
  racesCompleted: number;
  racesWon: number;
}

export interface GameSettings {
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  quality: QualityLevel;
  steeringSensitivity: number; // 0.6..1.5
  touchControls: TouchControlMode;
  autoAccelerate: boolean;
  cameraMode: CameraMode;
}

export interface InputState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  nitro: boolean;
}

export interface HudCallout {
  id: number;
  text: string;
  subtext?: string;
  tone: 'cyan' | 'amber' | 'emerald' | 'rose';
}

export interface RaceHudSnapshot {
  speedKmh: number;
  rpmRatio: number; // 0..1
  gear: number; // 1..6
  nitro: number; // 0..100
  nitroMax: number;
  nitroActive: boolean;
  position: number; // 1..6
  totalRacers: number;
  distanceMeters: number;
  trackLengthMeters: number;
  progress: number; // 0..1
  opponentProgress: number[]; // 0..1 for each AI
  elapsedSeconds: number;
  score: number;
  coinsCollected: number;
  countdown: number; // 3, 2, 1, 0 (GO), -1 (racing)
  countdownLabel: string;
  hitFlash: number; // 0..1
  nearMissCount: number;
  slipstreaming: boolean;
  braking: boolean;
  callout: HudCallout | null;
}

export interface RacerStanding {
  id: string;
  name: string;
  carName: string;
  paintHex: string;
  isPlayer: boolean;
  position: number;
  finishTime: number;
  gapSeconds: number;
}

export interface RaceResult {
  trackId: TrackId;
  trackName: string;
  position: number;
  totalRacers: number;
  elapsedSeconds: number;
  topSpeedKmh: number;
  distanceMeters: number;
  score: number;
  coinsCollected: number;
  placementBonus: number;
  totalCoinsEarned: number;
  nearMisses: number;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
  standings: RacerStanding[];
}

export interface LoadingProgress {
  percent: number;
  stage: string;
}

export interface EffectiveCarPerformance {
  stats: CarStats;
  maxSpeedKmh: number;
  accelRate: number;
  steerResponsiveness: number;
  nitroCapacity: number;
  nitroPower: number;
}
