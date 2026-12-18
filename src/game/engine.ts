import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RacingAudio } from './audio';
import {
  AI_RIVAL_NAMES,
  CAR_CATALOG,
  getCarSpec,
  getEffectiveCarPerformance,
  getTrackSpec,
  PLACEMENT_REWARD_MULTIPLIERS,
} from './catalog';
import {
  buildRoadObstacle,
  buildSportsCar,
  buildTrafficVehicle,
  createSharedModelAssets,
  SharedModelAssets,
  SportsCarRig,
  TrafficKind,
  TrafficRig,
} from './models';
import { ParticlePool } from './particles';
import { createGameTextures, GameTextureBundle } from './textures';
import { LANE_CENTERS, PLAYER_MAX_U, RaceWorld } from './track';
import {
  CarSpec,
  EffectiveCarPerformance,
  GameScreen,
  GameSettings,
  HudCallout,
  InputState,
  LoadingProgress,
  RaceHudSnapshot,
  RacerStanding,
  RaceResult,
  TrackSpec,
  UpgradeLevels,
} from './types';

interface AiRacer {
  id: string;
  name: string;
  carSpec: CarSpec;
  paintHex: string;
  rig: SportsCarRig;
  s: number;
  u: number;
  targetU: number;
  speedMs: number;
  basePaceFactor: number;
  laneTimer: number;
  nitroTimer: number;
  wheelAngle: number;
  finished: boolean;
  finishTime: number;
}

interface TrafficEntity {
  rig: TrafficRig;
  active: boolean;
  s: number;
  lane: number;
  u: number;
  speedMs: number;
  wheelAngle: number;
  nearMissed: boolean;
  hitCooldown: number;
}

interface ObstacleEntity {
  mesh: THREE.Group;
  active: boolean;
  s: number;
  lane: number;
  u: number;
  halfWidth: number;
  hitCooldown: number;
}

interface CoinEntity {
  mesh: THREE.Group;
  active: boolean;
  s: number;
  u: number;
  phase: number;
}

export interface EngineCallbacks {
  onLoadingProgress: (p: LoadingProgress) => void;
  onHudUpdate: (snap: RaceHudSnapshot) => void;
  onRaceFinish: (result: RaceResult) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onMenuStart: () => void;
}

const SHOWROOM_S = 18;
const SHOWROOM_Z = -SHOWROOM_S;
const PLAYER_HALF_W = 0.96;
const PLAYER_HALF_L = 2.22;
const TRAFFIC_COLORS = [
  '#f1f5f9',
  '#94a3b8',
  '#475569',
  '#0284c7',
  '#15803d',
  '#b45309',
  '#be123c',
  '#e2e8f0',
  '#334155',
  '#0f766e',
];

// Pre-allocated scratch vectors to keep the render loop allocation-free
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _camLookAtSmooth = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RacingEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;
  readonly audio = new RacingAudio();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private pmremTex: THREE.Texture | null = null;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private textures!: GameTextureBundle;
  private shared!: SharedModelAssets;
  private world!: RaceWorld;
  private particles!: ParticlePool;

  private playerRig: SportsCarRig | null = null;
  private currentCarId = '';
  private currentPaintHex = '';
  private currentCarSpec: CarSpec;
  private currentPerf: EffectiveCarPerformance;
  private currentTrack: TrackSpec;
  private settings: GameSettings;

  private aiRacers: AiRacer[] = [];
  private traffic: TrafficEntity[] = [];
  private obstacles: ObstacleEntity[] = [];
  private coins: CoinEntity[] = [];

  private screen: GameScreen = 'loading';
  private racePhase: 'idle' | 'countdown' | 'active' | 'finished' = 'idle';

  // Player state
  private playerS = 0;
  private playerU = 0;
  private playerVelU = 0;
  private playerSpeedMs = 0;
  private playerWheelAngle = 0;
  private playerRoll = 0;
  private playerPitch = 0;
  private playerNitro = 50;
  private playerNitroActive = false;
  private playerTopSpeedKmh = 0;
  private playerScore = 0;
  private playerCoins = 0;
  private coinCombo = 0;
  private coinComboTimer = 0;
  private nearMissCount = 0;
  private raceElapsed = 0;
  private countdownTimer = 0;
  private lastCountdownInt = -2;
  private goBannerTimer = 0;
  private finalSprintAnnounced = false;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private hitFlash = 0;
  private guardScrapeCooldown = 0;
  private callout: HudCallout | null = null;
  private calloutTimer = 0;
  private calloutSeq = 1;
  private slipstreaming = false;
  private smoothFov = 62;

  // Menu & showroom camera state
  private menuCruiseS = 40;
  private elapsedTotal = 0;
  private showroomYaw = -0.62;
  private showroomYawVel = 0;
  private draggingShowroom = false;
  private lastPointerX = 0;

  // Input state (keyboard + touch merged cleanly)
  private readonly keyInput: InputState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    nitro: false,
  };
  private readonly touchInput: InputState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    nitro: false,
  };

  private frameId = 0;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private initialized = false;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialCarId: string,
    initialPaintHex: string,
    initialUpgrades: UpgradeLevels,
    initialTrackId: TrackSpec['id'],
    initialSettings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.settings = { ...initialSettings };
    this.currentCarSpec = getCarSpec(initialCarId);
    this.currentPerf = getEffectiveCarPerformance(this.currentCarSpec, initialUpgrades);
    this.currentTrack = getTrackSpec(initialTrackId);
    this.currentPaintHex = initialPaintHex;

    this.audio.applySettings(this.settings);
    void this.initialize();
  }

  private yieldFrame(): Promise<void> {
    return new Promise((resolve) => {
      window.setTimeout(resolve, this.isSoftwareGl ? 30 : 70);
    });
  }

  private async initialize(): Promise<void> {
    const report = (percent: number, stage: string) => {
      if (!this.disposed) this.callbacks.onLoadingProgress({ percent, stage });
    };

    report(12, 'Initializing 3D graphics engine...');
    await this.yieldFrame();
    if (this.disposed) return;

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(width, height);
    this.applyQualitySettings();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.2, 920);
    this.camera.position.set(3.5, 2.2, 6);

    // Mandatory RoomEnvironment IBL reflections for glossy car clearcoat & chrome
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.pmremTex = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.pmremTex;
    this.scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    // Balanced 3-point outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xa8dcff, 0x3d5a35, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 2.35);
    this.sunLight.castShadow = !this.isSoftwareGl && this.getEffectiveQuality() !== 'low';
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 190;
    this.applyShadowResolution();
    this.scene.add(this.sunLight, this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    this.rimLight.position.set(28, 22, 48);
    this.scene.add(this.rimLight);

    report(36, 'Forging asphalt textures & skyline...');
    await this.yieldFrame();
    if (this.disposed) return;

    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createGameTextures(maxAniso);
    this.shared = createSharedModelAssets(this.textures);

    this.world = new RaceWorld(this.currentTrack, this.textures, this.shared);
    this.world.addAtmosphereToScene(this.scene);
    this.applyTrackAtmosphere(this.currentTrack);

    report(62, 'Sculpting sports cars & traffic...');
    await this.yieldFrame();
    if (this.disposed) return;

    this.setPlayerCar(this.currentCarSpec.id, this.currentPaintHex, this.currentPerf);
    this.createEntityPools();

    this.particles = new ParticlePool(this.textures.particleGlow);
    this.scene.add(this.particles.points);

    report(86, 'Tuning turbo physics & audio...');
    await this.yieldFrame();
    if (this.disposed) return;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.initialized = true;
    this.lastFrameMs = performance.now();
    this.screen = 'menu';
    this.enterMenuMode();

    report(100, 'Engines ready!');
    this.tick();
  }

  private getEffectiveQuality(): 'high' | 'medium' | 'low' {
    if (this.settings.quality !== 'auto') return this.settings.quality;
    if (this.isSoftwareGl) return 'medium';
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    return isMobile ? 'medium' : 'high';
  }

  private applyQualitySettings(): void {
    if (!this.renderer) return;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const q = this.getEffectiveQuality();
    const dpr = window.devicePixelRatio || 1;
    const cap = q === 'high' ? 2 : q === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(dpr, cap));
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  private applyShadowResolution(): void {
    if (!this.sunLight) return;
    const q = this.getEffectiveQuality();
    const enable = !this.isSoftwareGl && q !== 'low';
    this.sunLight.castShadow = enable;
    const size = q === 'high' ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.width !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  private applyTrackAtmosphere(track: TrackSpec): void {
    this.scene.fog = new THREE.Fog(track.fogColor, track.fogNear, track.fogFar);
    this.scene.background = new THREE.Color(track.fogColor);
    this.sunLight.color.set(track.sunColor);
    this.sunLight.intensity = track.sunIntensity;
    this.hemiLight.color.set(track.hemiSky);
    this.hemiLight.groundColor.set(track.hemiGround);
    this.hemiLight.intensity = track.hemiIntensity;
  }

  private createEntityPools(): void {
    // 10 pooled traffic vehicles
    const kinds: TrafficKind[] = [
      'sedan', 'suv', 'sedan', 'van', 'sedan',
      'truck', 'suv', 'sedan', 'van', 'sedan',
    ];
    for (let i = 0; i < kinds.length; i++) {
      const rig = buildTrafficVehicle(kinds[i], TRAFFIC_COLORS[i], this.shared);
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.traffic.push({
        rig,
        active: false,
        s: -999,
        lane: 0,
        u: 0,
        speedMs: 26,
        wheelAngle: 0,
        nearMissed: false,
        hitCooldown: 0,
      });
    }

    // 6 pooled road obstacles
    for (let i = 0; i < 6; i++) {
      const kind = i % 2 === 0 ? 'barrier' : 'cones';
      const mesh = buildRoadObstacle(kind, this.textures, this.shared);
      mesh.visible = false;
      this.scene.add(mesh);
      this.obstacles.push({
        mesh,
        active: false,
        s: -999,
        lane: 0,
        u: 0,
        halfWidth: kind === 'barrier' ? 1.1 : 0.92,
        hitCooldown: 0,
      });
    }

    // 30 pooled spinning gold coins
    for (let i = 0; i < 30; i++) {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(this.shared.coinGeo, this.shared.coinMat);
      const rim = new THREE.Mesh(this.shared.coinRimGeo, this.shared.coinMat);
      g.add(disc, rim);
      g.visible = false;
      this.scene.add(g);
      this.coins.push({
        mesh: g,
        active: false,
        s: -999,
        u: 0,
        phase: i * 0.45,
      });
    }
  }

  private rebuildAiRacers(): void {
    for (const ai of this.aiRacers) {
      this.scene.remove(ai.rig.group);
      ai.rig.dispose();
    }
    this.aiRacers = [];

    // Pick 5 varied rival sports cars and driver names from the catalog each race
    const pool = CAR_CATALOG.filter((c) => c.id !== this.currentCarSpec.id);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const rivalSpecs = pool.slice(0, 5);
    const names = [...AI_RIVAL_NAMES];
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
    const gridSlots: Array<[number, number, number]> = [
      [-5, -2.0, 1.05],
      [-7.5, 2.0, 1.01],
      [-11.5, -2.0, 0.97],
      [-17.5, -5.0, 0.93],
      [-19.5, 5.0, 0.89],
    ];

    for (let i = 0; i < 5; i++) {
      const spec = rivalSpecs[i % rivalSpecs.length];
      const [slotS, slotU, pace] = gridSlots[i];
      const rig = buildSportsCar(spec, spec.defaultPaint, this.shared);
      this.scene.add(rig.group);
      this.aiRacers.push({
        id: `ai-${i}`,
        name: names[i % names.length],
        carSpec: spec,
        paintHex: spec.defaultPaint,
        rig,
        s: slotS,
        u: slotU,
        targetU: slotU,
        speedMs: 0,
        basePaceFactor: pace,
        laneTimer: 1.5 + i * 0.7,
        nitroTimer: 0,
        wheelAngle: 0,
        finished: false,
        finishTime: 0,
      });
    }
  }

  private hideRaceEntities(): void {
    for (const ai of this.aiRacers) ai.rig.group.visible = false;
    for (const t of this.traffic) {
      t.active = false;
      t.rig.group.visible = false;
    }
    for (const o of this.obstacles) {
      o.active = false;
      o.mesh.visible = false;
    }
    for (const c of this.coins) {
      c.active = false;
      c.mesh.visible = false;
    }
  }

  setPlayerCar(carId: string, paintHex: string, perf: EffectiveCarPerformance): void {
    this.currentCarSpec = getCarSpec(carId);
    this.currentPerf = perf;
    this.currentPaintHex = paintHex;

    if (!this.scene || !this.shared) return;

    if (this.currentCarId === carId && this.playerRig) {
      this.playerRig.paintMat.color.set(paintHex);
      return;
    }

    if (this.playerRig) {
      this.scene.remove(this.playerRig.group);
      this.playerRig.dispose();
    }

    this.currentCarId = carId;
    this.playerRig = buildSportsCar(this.currentCarSpec, paintHex, this.shared);
    this.scene.add(this.playerRig.group);

    if (this.screen === 'cars' || this.screen === 'garage') {
      this.placeCarOnShowroom();
    }
  }

  setTrack(trackId: TrackSpec['id']): void {
    const next = getTrackSpec(trackId);
    if (next.id === this.currentTrack.id) return;
    this.currentTrack = next;
    if (this.world) {
      this.world.applyTrack(next);
      this.applyTrackAtmosphere(next);
      this.world.update(this.screen === 'menu' ? this.menuCruiseS : 0, 0);
    }
  }

  updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.applySettings(this.settings);
    if (this.initialized) {
      this.applyQualitySettings();
      this.applyShadowResolution();
    }
  }

  setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (!this.initialized) return;

    if (screen === 'menu') {
      this.enterMenuMode();
    } else if (screen === 'cars' || screen === 'garage') {
      this.enterShowroomMode();
    } else if (screen === 'paused') {
      this.audio.setEngineActive(false);
    } else if (screen === 'racing') {
      this.audio.setEngineActive(true);
      this.lastFrameMs = performance.now();
    }
  }

  private enterMenuMode(): void {
    this.racePhase = 'idle';
    this.clearInputs();
    this.hideRaceEntities();
    this.particles.clear();
    this.world.showroomGroup.visible = false;
    this.world.setStartLights(-1);
    this.audio.setEngineActive(false);
    this.audio.setMusicPlaying(false);
    this.menuCruiseS = 60;
    this.world.update(this.menuCruiseS, 0);
    this.positionMenuHeroCar(0);
    if (this.playerRig) {
      this.setFlames(this.playerRig, false, 0);
      this.playerRig.brakeLightMat.emissiveIntensity = 1.2;
    }
    this.smoothFov = 58;
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.updateMenuCamera(1);
  }

  private enterShowroomMode(): void {
    this.racePhase = 'idle';
    this.clearInputs();
    this.hideRaceEntities();
    this.particles.clear();
    this.world.setStartLights(-1);
    this.world.showroomGroup.visible = true;
    this.world.showroomGroup.position.set(0, 0, SHOWROOM_Z);
    this.world.update(0, 0);
    this.audio.setEngineActive(false);
    this.audio.setMusicPlaying(false);
    this.showroomYaw = -0.64;
    this.showroomYawVel = 0;
    this.placeCarOnShowroom();
    if (this.playerRig) {
      this.setFlames(this.playerRig, false, 0);
      this.playerRig.brakeLightMat.emissiveIntensity = 1.5;
    }
    this.smoothFov = 44;
    this.camera.fov = 44;
    this.camera.updateProjectionMatrix();
    this.updateShowroomCamera(1);
  }

  private placeCarOnShowroom(): void {
    if (!this.playerRig) return;
    this.playerRig.group.position.set(0, 0.16, SHOWROOM_Z);
    this.playerRig.group.rotation.set(0, this.showroomYaw, 0);
    this.playerRig.bodyPivot.rotation.set(0, 0, 0);
    for (const p of this.playerRig.frontSteerPivots) p.rotation.y = 0.24;
  }

  startRace(): void {
    if (!this.initialized) return;
    this.audio.unlock();
    this.clearInputs();
    this.particles.clear();
    this.world.showroomGroup.visible = false;

    this.screen = 'racing';
    this.racePhase = 'countdown';
    this.playerS = -14;
    this.playerU = 1.8;
    this.playerVelU = 0;
    this.playerSpeedMs = 0;
    this.playerWheelAngle = 0;
    this.playerRoll = 0;
    this.playerPitch = 0;
    this.playerNitro = this.currentPerf.nitroCapacity * 0.55;
    this.playerNitroActive = false;
    this.playerTopSpeedKmh = 0;
    this.playerScore = 0;
    this.playerCoins = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.nearMissCount = 0;
    this.raceElapsed = 0;
    this.countdownTimer = 2.9;
    this.lastCountdownInt = 4;
    this.goBannerTimer = 0;
    this.finalSprintAnnounced = false;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.hitFlash = 0;
    this.guardScrapeCooldown = 0;
    this.callout = null;
    this.calloutTimer = 0;
    this.slipstreaming = false;

    this.world.applyTrack(this.currentTrack);
    this.applyTrackAtmosphere(this.currentTrack);
    this.world.update(0, 0);
    this.world.setStartLights(3);

    this.rebuildAiRacers();
    this.resetTrafficAndCoins();
    this.syncPlayerTransform(0);
    for (const ai of this.aiRacers) this.syncAiTransform(ai, 0);

    this.smoothFov = 62;
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.updateRaceCamera(1, true);

    this.audio.setEngineActive(true);
    this.audio.setMusicPlaying(true);
    this.audio.playCountdown(false);
    this.lastCountdownInt = 3;
    this.emitHud();
  }

  private resetTrafficAndCoins(): void {
    for (const t of this.traffic) {
      t.active = false;
      t.rig.group.visible = false;
      t.nearMissed = false;
      t.hitCooldown = 0;
    }
    for (const o of this.obstacles) {
      o.active = false;
      o.mesh.visible = false;
      o.hitCooldown = 0;
    }
    for (const c of this.coins) {
      c.active = false;
      c.mesh.visible = false;
    }
    // Seed initial ahead wave
    this.populateAhead(true);
  }

  setTouchInput(key: keyof InputState, pressed: boolean): void {
    this.audio.unlock();
    this.touchInput[key] = pressed;
  }

  clearInputs(): void {
    this.keyInput.left = false;
    this.keyInput.right = false;
    this.keyInput.accelerate = false;
    this.keyInput.brake = false;
    this.keyInput.nitro = false;
    this.touchInput.left = false;
    this.touchInput.right = false;
    this.touchInput.accelerate = false;
    this.touchInput.brake = false;
    this.touchInput.nitro = false;
  }

  private getMergedInput(): InputState {
    return {
      left: this.keyInput.left || this.touchInput.left,
      right: this.keyInput.right || this.touchInput.right,
      accelerate:
        this.keyInput.accelerate ||
        this.touchInput.accelerate ||
        (this.settings.autoAccelerate && this.racePhase === 'active' && !this.keyInput.brake && !this.touchInput.brake),
      brake: this.keyInput.brake || this.touchInput.brake,
      nitro: this.keyInput.nitro || this.touchInput.nitro,
    };
  }

  private triggerCallout(text: string, subtext: string | undefined, tone: HudCallout['tone']): void {
    this.callout = { id: this.calloutSeq++, text, subtext, tone };
    this.calloutTimer = 1.25;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.05);

    this.elapsedTotal += dt;

    if (this.screen === 'menu') {
      this.stepMenu(dt);
    } else if (this.screen === 'cars' || this.screen === 'garage') {
      this.stepShowroom(dt);
    } else if (this.screen === 'racing' || this.screen === 'results') {
      this.stepRace(dt);
    }

    this.world.syncSkyToCamera(this.camera.position);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepMenu(dt: number): void {
    const cruiseSpeed = 36; // ~130 km/h smooth highway showcase
    this.menuCruiseS += cruiseSpeed * dt;
    if (this.menuCruiseS > this.currentTrack.lengthMeters - 420) {
      this.menuCruiseS = 60;
    }
    this.world.update(this.menuCruiseS, dt);
    this.positionMenuHeroCar(dt);
    this.updateSunShadowAnchor(
      this.world.getRoadCenterX(this.menuCruiseS),
      this.world.getRoadY(this.menuCruiseS),
      -this.menuCruiseS,
    );
    this.updateMenuCamera(dt);
  }

  private positionMenuHeroCar(dt: number): void {
    if (!this.playerRig) return;
    const s = this.menuCruiseS;
    const u = Math.sin(this.elapsedTotal * 0.42) * 1.4;
    const cx = this.world.getRoadCenterX(s);
    const cy = this.world.getRoadY(s);
    const yaw = this.world.getRoadYaw(s);
    const pitch = this.world.getRoadPitch(s);
    const slope = this.world.getRoadSlopeX(s);
    const inv = 1 / Math.hypot(slope, 1);

    this.playerRig.group.position.set(cx + u * inv, cy, -s + u * slope * inv);
    this.playerRig.group.rotation.set(pitch, yaw, 0, 'YXZ');
    this.playerRig.bodyPivot.rotation.set(0, 0, -Math.cos(this.elapsedTotal * 0.42) * 0.025);
    this.playerWheelAngle -= (36 / 0.36) * dt;
    for (const w of this.playerRig.wheels) w.rotation.x = this.playerWheelAngle;
    for (const p of this.playerRig.frontSteerPivots) p.rotation.y = 0;
  }

  private updateMenuCamera(dt: number): void {
    if (!this.playerRig) return;
    const p = this.playerRig.group.position;
    const sway = Math.sin(this.elapsedTotal * 0.32) * 0.9;
    const yaw = this.world.getRoadYaw(this.menuCruiseS);
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);

    // Sweeping low rear-3/4 hero chase framing with calm sky above left for title lockup
    const side = 3.2 + sway;
    const back = 6.2;
    _camTargetPos.set(
      p.x + cosY * side + sinY * back,
      p.y + 2.15 + Math.sin(this.elapsedTotal * 0.5) * 0.14,
      p.z - sinY * side + cosY * back,
    );
    const alpha = dt >= 0.99 ? 1 : 1 - Math.exp(-5.5 * dt);
    this.camera.position.lerp(_camTargetPos, alpha);

    _camLookAt.set(
      p.x - sinY * 14 - cosY * 0.35,
      p.y + 1.15,
      p.z - cosY * 14 + sinY * 0.35,
    );
    _camLookAtSmooth.lerp(_camLookAt, alpha);
    this.camera.lookAt(_camLookAtSmooth);
  }

  private stepShowroom(dt: number): void {
    if (!this.draggingShowroom) {
      if (Math.abs(this.showroomYawVel) > 0.01) {
        this.showroomYaw += this.showroomYawVel * dt;
        this.showroomYawVel *= Math.exp(-5.5 * dt);
      } else {
        this.showroomYaw += dt * 0.28;
      }
    }
    this.world.update(0, dt);
    if (this.playerRig) {
      this.playerRig.group.rotation.y = this.showroomYaw;
      this.playerRig.bodyPivot.position.y = Math.sin(this.elapsedTotal * 2.1) * 0.006;
    }
    this.world.showroomGroup.rotation.y = this.showroomYaw;
    this.updateSunShadowAnchor(0, 0, SHOWROOM_Z);
    this.updateShowroomCamera(dt);
  }

  private updateShowroomCamera(dt: number): void {
    const isNarrow = this.camera.aspect < 0.85;
    const dist = isNarrow ? 9.4 : 7.1;
    const elev = isNarrow ? 2.65 : 2.05;
    _camTargetPos.set(dist * 0.28, elev, SHOWROOM_Z + dist * 0.96);
    const alpha = dt >= 0.99 ? 1 : 1 - Math.exp(-6.5 * dt);
    this.camera.position.lerp(_camTargetPos, alpha);
    _camLookAt.set(0, isNarrow ? 0.45 : 0.62, SHOWROOM_Z);
    _camLookAtSmooth.lerp(_camLookAt, alpha);
    this.camera.lookAt(_camLookAtSmooth);
  }

  private stepRace(dt: number): void {
    // Hitstop brief freeze on heavy impacts for punchy arcade feel
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.4);
      this.particles.update(dt * 0.35);
      this.updateRaceCamera(dt, false);
      return;
    }

    const input = this.getMergedInput();

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.callout = null;
    }
    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) this.coinCombo = 0;
    }
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.6);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);
    this.guardScrapeCooldown = Math.max(0, this.guardScrapeCooldown - dt);

    if (this.racePhase === 'countdown') {
      this.countdownTimer -= dt;
      const curInt = Math.ceil(this.countdownTimer);
      if (curInt !== this.lastCountdownInt && curInt >= 1) {
        this.lastCountdownInt = curInt;
        this.world.setStartLights(curInt);
        this.audio.playCountdown(false);
        this.emitHud();
      }
      // Allow satisfying engine revving on the grid
      const rev = input.accelerate ? 0.72 + Math.sin(this.elapsedTotal * 26) * 0.08 : 0.14;
      this.audio.updateEngine(rev, input.accelerate ? 0.85 : 0.1, false, 0);
      if (this.playerRig) {
        this.playerRig.bodyPivot.rotation.x = input.accelerate ? -0.015 : 0;
        this.playerRig.brakeLightMat.emissiveIntensity = input.brake ? 3.2 : 1.4;
      }
      if (this.countdownTimer <= 0) {
        this.racePhase = 'active';
        this.goBannerTimer = 0.85;
        this.world.setStartLights(0);
        this.audio.playCountdown(true);
        // Perfect launch bonus if holding throttle right on GO
        if (input.accelerate) {
          this.playerSpeedMs = 15;
          this.triggerCallout('BOOST LAUNCH!', '+200', 'amber');
          this.playerScore += 200;
        }
        this.emitHud();
      }
      this.world.update(this.playerS, dt);
      this.updateSunShadowAnchor(
        this.world.getRoadCenterX(this.playerS),
        this.world.getRoadY(this.playerS),
        -this.playerS,
      );
      this.updateRaceCamera(dt, false);
      return;
    }

    if (this.goBannerTimer > 0) {
      this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);
      if (this.goBannerTimer === 0) this.world.setStartLights(-1);
    }

    if (this.racePhase === 'active') {
      this.raceElapsed += dt;
      this.updatePlayerPhysics(dt, input);
      this.updateAiRacers(dt);
      this.updateTrafficAndObstacles(dt);
      this.updateCoins(dt);
      this.populateAhead(false);

      // Final sprint banner
      if (!this.finalSprintAnnounced && this.currentTrack.lengthMeters - this.playerS <= 500) {
        this.finalSprintAnnounced = true;
        this.triggerCallout('FINAL 500M!', 'PUSH TO THE LINE', 'amber');
      }

      // Check finish line
      if (this.playerS >= this.currentTrack.lengthMeters) {
        this.finishRace();
      }
    } else if (this.racePhase === 'finished') {
      // Smooth victory cruise beyond finish line
      const cruiseTarget = 30;
      this.playerSpeedMs = THREE.MathUtils.damp(this.playerSpeedMs, cruiseTarget, 1.4, dt);
      this.playerS += this.playerSpeedMs * dt;
      this.playerU = THREE.MathUtils.damp(this.playerU, 0, 2.2, dt);
      this.playerNitroActive = false;
      this.syncPlayerTransform(dt);
      if (this.playerRig) this.setFlames(this.playerRig, false, dt);
      this.updateAiRacers(dt);
      this.audio.updateEngine(0.28, 0.15, false, 0);
    }

    this.world.update(this.playerS, dt);
    this.particles.update(dt);

    const px = this.world.getRoadCenterX(this.playerS) + this.playerU;
    const py = this.world.getRoadY(this.playerS);
    this.updateSunShadowAnchor(px, py, -this.playerS);
    this.updateRaceCamera(dt, false);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerPhysics(dt: number, input: InputState): void {
    const perf = this.currentPerf;
    const baseMaxMs = perf.maxSpeedKmh / 3.6;
    const nitroBonusMs = perf.nitroPower / 3.6;
    const progress = Math.max(0, Math.min(1, this.playerS / this.currentTrack.lengthMeters));
    // Subtle escalating top-end tension late in race
    const speedRamp = 1 + progress * 0.06;

    // Nitro activation & consumption
    const minToIgnite = this.playerNitroActive ? 0.5 : 10;
    const wantsNitro = input.nitro && !input.brake && this.playerNitro >= minToIgnite && this.playerSpeedMs > 12;
    if (wantsNitro && !this.playerNitroActive) {
      this.audio.playNitroIgnite();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
    }
    this.playerNitroActive = wantsNitro;

    if (this.playerNitroActive) {
      this.playerNitro = Math.max(0, this.playerNitro - 28 * dt);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.07);
    } else if (this.playerSpeedMs > 38) {
      // Passive recharge at racing speed
      this.playerNitro = Math.min(perf.nitroCapacity, this.playerNitro + 3.8 * dt);
    }

    // Slipstream detection behind traffic or AI cars
    this.slipstreaming = false;
    if (this.playerSpeedMs > 40) {
      for (const t of this.traffic) {
        if (!t.active) continue;
        const ds = t.s - this.playerS;
        if (ds > 8 && ds < 28 && Math.abs(t.u - this.playerU) < 1.35) {
          this.slipstreaming = true;
          break;
        }
      }
      if (!this.slipstreaming) {
        for (const ai of this.aiRacers) {
          const ds = ai.s - this.playerS;
          if (ds > 7 && ds < 26 && Math.abs(ai.u - this.playerU) < 1.3) {
            this.slipstreaming = true;
            break;
          }
        }
      }
    }
    if (this.slipstreaming) {
      this.playerNitro = Math.min(perf.nitroCapacity, this.playerNitro + 14 * dt);
    }

    const slipBonusMs = this.slipstreaming ? 6.5 : 0;
    const targetMaxMs = (baseMaxMs + (this.playerNitroActive ? nitroBonusMs : 0) + slipBonusMs) * speedRamp;
    const accelMs2 = perf.accelRate / 3.6;

    if (input.brake) {
      this.playerSpeedMs = Math.max(0, this.playerSpeedMs - 44 * dt);
    } else if (input.accelerate || this.playerNitroActive) {
      const ratio = this.playerSpeedMs / Math.max(1, targetMaxMs);
      const torque = 1.28 - ratio * 0.72;
      const nitroMult = this.playerNitroActive ? 2.15 : 1.0;
      const accel = accelMs2 * Math.max(0.28, torque) * nitroMult;
      this.playerSpeedMs += accel * dt;
      if (this.playerSpeedMs > targetMaxMs) {
        this.playerSpeedMs = THREE.MathUtils.damp(this.playerSpeedMs, targetMaxMs, 2.8, dt);
      }
    } else {
      // Natural aerodynamic drag & rolling resistance
      const drag = 7.5 + this.playerSpeedMs * 0.16;
      this.playerSpeedMs = Math.max(0, this.playerSpeedMs - drag * dt);
    }

    // Steering & road curvature centrifugal force
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const speedFactor = Math.min(1, this.playerSpeedMs / 16);
    const maxLatSpeed = 12.2 * perf.steerResponsiveness * this.settings.steeringSensitivity;
    const targetVelU = steerInput * maxLatSpeed * (0.35 + 0.65 * speedFactor);
    this.playerVelU = THREE.MathUtils.damp(this.playerVelU, targetVelU, 10.5, dt);

    const curvature = this.world.getRoadCurvature(this.playerS);
    const centrifugal = -curvature * this.playerSpeedMs * this.playerSpeedMs * 0.0022;
    this.playerU += (this.playerVelU + centrifugal) * dt;

    // Guardrail containment & spark scrape
    if (Math.abs(this.playerU) > PLAYER_MAX_U) {
      const side = Math.sign(this.playerU);
      this.playerU = side * PLAYER_MAX_U;
      this.playerVelU = -side * 2.4;
      this.playerSpeedMs *= 0.94;
      if (this.guardScrapeCooldown <= 0 && this.playerSpeedMs > 18) {
        this.guardScrapeCooldown = 0.28;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.26);
        this.audio.playCollision(0.35);
        const cx = this.world.getRoadCenterX(this.playerS) + this.playerU + side * 0.95;
        const cy = this.world.getRoadY(this.playerS) + 0.55;
        this.particles.burstSparks(cx, cy, -this.playerS, 12);
      }
    }

    const ds = this.playerSpeedMs * dt;
    this.playerS += ds;

    const speedKmh = this.playerSpeedMs * 3.6;
    if (speedKmh > this.playerTopSpeedKmh) this.playerTopSpeedKmh = speedKmh;

    // Distance score accumulation (bonus while boosting!)
    this.playerScore += ds * (this.playerNitroActive ? 2.4 : 1.0);

    // Visual body roll, pitch, steer wheels, nitro flames & sparks
    this.playerRoll = THREE.MathUtils.damp(this.playerRoll, -steerInput * 0.068 * speedFactor, 10, dt);
    const targetPitch = input.brake
      ? -0.042
      : this.playerNitroActive
        ? 0.04
        : input.accelerate
          ? 0.02
          : 0;
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, targetPitch, 9, dt);

    if (this.playerRig) {
      this.playerRig.brakeLightMat.emissiveIntensity = input.brake ? 3.8 : 1.25;
      for (const p of this.playerRig.frontSteerPivots) {
        p.rotation.y = THREE.MathUtils.damp(p.rotation.y, -steerInput * 0.34, 12, dt);
      }
      this.setFlames(this.playerRig, this.playerNitroActive, dt);
      if (this.playerNitroActive && Math.random() < 0.85) {
        const gp = this.playerRig.group.position;
        this.particles.emit(
          gp.x + (Math.random() - 0.5) * 0.9,
          gp.y + 0.3,
          gp.z + 2.5,
          (Math.random() - 0.5) * 2.2,
          0.4 + Math.random() * 0.8,
          12 + Math.random() * 10,
          0.1,
          0.85,
          1.0,
          0.22,
          0,
        );
      }
    }

    this.syncPlayerTransform(dt);

    // Update audio engine pitch/RPM & tire screech
    const { rpmRatio } = this.computeGearbox(speedKmh);
    const screech =
      (input.brake && speedKmh > 95 ? 0.65 : 0) +
      (Math.abs(steerInput) > 0 && speedKmh > 175 ? 0.35 : 0);
    this.audio.updateEngine(
      rpmRatio,
      input.accelerate || this.playerNitroActive ? 1 : 0.08,
      this.playerNitroActive,
      Math.min(1, screech),
    );
  }

  private computeGearbox(speedKmh: number): { gear: number; rpmRatio: number } {
    const thresholds = [0, 56, 108, 162, 218, 276, 420];
    let gear = 1;
    for (let i = 1; i <= 6; i++) {
      if (speedKmh >= thresholds[i - 1]) gear = i;
    }
    const lo = thresholds[gear - 1];
    const hi = thresholds[gear];
    const t = Math.max(0, Math.min(1, (speedKmh - lo) / Math.max(1, hi - lo)));
    const rpmRatio = gear === 1 ? 0.14 + t * 0.84 : 0.42 + t * 0.56;
    return { gear, rpmRatio };
  }

  private syncPlayerTransform(dt: number): void {
    if (!this.playerRig) return;
    const s = this.playerS;
    const cx = this.world.getRoadCenterX(s);
    const cy = this.world.getRoadY(s);
    const slope = this.world.getRoadSlopeX(s);
    const inv = 1 / Math.hypot(slope, 1);
    const yaw = this.world.getRoadYaw(s) - this.playerVelU * 0.011;
    const pitch = this.world.getRoadPitch(s);

    this.playerRig.group.position.set(cx + this.playerU * inv, cy, -s + this.playerU * slope * inv);
    this.playerRig.group.rotation.set(pitch, yaw, 0, 'YXZ');
    this.playerRig.bodyPivot.rotation.set(this.playerPitch, 0, this.playerRoll);

    this.playerWheelAngle -= (this.playerSpeedMs / 0.36) * dt;
    for (const w of this.playerRig.wheels) w.rotation.x = this.playerWheelAngle;
  }

  private setFlames(rig: SportsCarRig, visible: boolean, _dt: number): void {
    for (let i = 0; i < rig.flames.length; i++) {
      const f = rig.flames[i];
      f.visible = visible;
      if (visible) {
        const flicker = 0.82 + Math.sin(this.elapsedTotal * 55 + i * 2.1) * 0.28 + Math.random() * 0.2;
        f.scale.set(0.95 + Math.random() * 0.2, 0.95 + Math.random() * 0.2, flicker);
      }
    }
  }

  private updateAiRacers(dt: number): void {
    const playerBaseMs = this.currentPerf.maxSpeedKmh / 3.6;
    const progress = Math.max(0, Math.min(1, this.playerS / this.currentTrack.lengthMeters));
    const difficultyRamp = 1 + progress * 0.05;

    for (const ai of this.aiRacers) {
      if (this.racePhase === 'finished' && ai.s > this.currentTrack.lengthMeters + 160) {
        continue;
      }

      // Gentle competitive rubber-banding so races feel close & exciting
      const gap = ai.s - this.playerS;
      let rubber = 1.0;
      if (gap > 85) rubber = 0.88;
      else if (gap > 45) rubber = 0.95;
      else if (gap < -90) rubber = 1.1;
      else if (gap < -45) rubber = 1.04;

      if (ai.nitroTimer > 0) {
        ai.nitroTimer -= dt;
      } else if (gap < -18 && Math.random() < dt * 0.16) {
        ai.nitroTimer = 1.8;
      }

      const targetSpeed =
        playerBaseMs *
        this.currentTrack.aiSpeedMultiplier *
        ai.basePaceFactor *
        difficultyRamp *
        rubber *
        (ai.nitroTimer > 0 ? 1.14 : 1.0);

      ai.speedMs = THREE.MathUtils.damp(ai.speedMs, targetSpeed, 1.35, dt);
      ai.s += ai.speedMs * dt;

      // Smart lane avoidance around traffic & obstacles
      ai.laneTimer -= dt;
      const blocked = this.isLaneBlockedAhead(ai.s, ai.targetU, 42);
      if (blocked || ai.laneTimer <= 0) {
        ai.laneTimer = 1.6 + Math.random() * 2.2;
        const candidates = [...LANE_CENTERS].sort(
          (a, b) => Math.abs(a - ai.u) - Math.abs(b - ai.u),
        );
        for (const cand of candidates) {
          if (!this.isLaneBlockedAhead(ai.s, cand, 46)) {
            ai.targetU = cand + (Math.random() - 0.5) * 0.35;
            break;
          }
        }
      }

      const prevU = ai.u;
      ai.u = THREE.MathUtils.damp(ai.u, ai.targetU, 3.6, dt);
      const latVel = (ai.u - prevU) / Math.max(0.001, dt);
      ai.rig.bodyPivot.rotation.z = THREE.MathUtils.clamp(-latVel * 0.012, -0.06, 0.06);
      this.setFlames(ai.rig, ai.nitroTimer > 0, dt);

      if (!ai.finished && ai.s >= this.currentTrack.lengthMeters) {
        ai.finished = true;
        ai.finishTime = this.raceElapsed;
      }

      this.syncAiTransform(ai, dt);

      // Player <-> AI bump collision
      if (this.racePhase === 'active') {
        const ds = Math.abs(ai.s - this.playerS);
        const du = Math.abs(ai.u - this.playerU);
        if (ds < 4.2 && du < 1.85) {
          const pushDir = this.playerU >= ai.u ? 1 : -1;
          this.playerU = THREE.MathUtils.clamp(this.playerU + pushDir * 0.35, -PLAYER_MAX_U, PLAYER_MAX_U);
          ai.u = THREE.MathUtils.clamp(ai.u - pushDir * 0.35, -PLAYER_MAX_U, PLAYER_MAX_U);
          this.playerVelU += pushDir * 5.2;
          if (this.playerS < ai.s && this.playerSpeedMs > ai.speedMs) {
            this.playerSpeedMs = Math.max(ai.speedMs * 0.88, this.playerSpeedMs * 0.84);
          }
          if (this.guardScrapeCooldown <= 0) {
            this.guardScrapeCooldown = 0.35;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
            this.audio.playCollision(0.45);
            const mx = (this.playerRig!.group.position.x + ai.rig.group.position.x) * 0.5;
            const my = this.playerRig!.group.position.y + 0.6;
            const mz = (this.playerRig!.group.position.z + ai.rig.group.position.z) * 0.5;
            this.particles.burstSparks(mx, my, mz, 16);
          }
        }
      }
    }
  }

  private syncAiTransform(ai: AiRacer, dt: number): void {
    const cx = this.world.getRoadCenterX(ai.s);
    const cy = this.world.getRoadY(ai.s);
    const slope = this.world.getRoadSlopeX(ai.s);
    const inv = 1 / Math.hypot(slope, 1);
    ai.rig.group.position.set(cx + ai.u * inv, cy, -ai.s + ai.u * slope * inv);
    ai.rig.group.rotation.set(this.world.getRoadPitch(ai.s), this.world.getRoadYaw(ai.s), 0, 'YXZ');
    ai.wheelAngle -= (ai.speedMs / 0.36) * dt;
    for (const w of ai.rig.wheels) w.rotation.x = ai.wheelAngle;
  }

  private isLaneBlockedAhead(s: number, u: number, lookAhead: number): boolean {
    for (const t of this.traffic) {
      if (!t.active) continue;
      const ds = t.s - s;
      if (ds > -6 && ds < lookAhead && Math.abs(t.u - u) < 2.2) return true;
    }
    for (const o of this.obstacles) {
      if (!o.active) continue;
      const ds = o.s - s;
      if (ds > -5 && ds < lookAhead && Math.abs(o.u - u) < 2.1) return true;
    }
    return false;
  }

  private updateTrafficAndObstacles(dt: number): void {
    const despawnS = this.playerS - 36;

    for (const t of this.traffic) {
      if (!t.active) continue;
      t.s += t.speedMs * dt;
      t.hitCooldown = Math.max(0, t.hitCooldown - dt);

      if (t.s < despawnS || t.s > this.currentTrack.lengthMeters - 70) {
        t.active = false;
        t.rig.group.visible = false;
        continue;
      }

      const cx = this.world.getRoadCenterX(t.s);
      const cy = this.world.getRoadY(t.s);
      const slope = this.world.getRoadSlopeX(t.s);
      const inv = 1 / Math.hypot(slope, 1);
      t.rig.group.position.set(cx + t.u * inv, cy, -t.s + t.u * slope * inv);
      t.rig.group.rotation.set(this.world.getRoadPitch(t.s), this.world.getRoadYaw(t.s), 0, 'YXZ');
      t.wheelAngle -= (t.speedMs / 0.38) * dt;
      for (const w of t.rig.wheels) w.rotation.x = t.wheelAngle;

      // Collision check with player
      const ds = Math.abs(t.s - this.playerS);
      const du = Math.abs(t.u - this.playerU);
      const hitL = PLAYER_HALF_L + t.rig.halfLength - 0.15;
      const hitW = PLAYER_HALF_W + t.rig.halfWidth - 0.12;

      if (t.hitCooldown <= 0 && ds < hitL && du < hitW) {
        t.hitCooldown = 1.1;
        this.handleHeavyCollision(t.rig.group.position, t.u, 0.54);
        // Push traffic slightly forward so player doesn't get stuck inside
        t.s += 3.2;
      } else if (
        !t.nearMissed &&
        t.hitCooldown <= 0 &&
        this.playerSpeedMs > 38 &&
        this.playerS > t.s &&
        this.playerS - t.s < 8 &&
        du >= hitW &&
        du < hitW + 1.15
      ) {
        t.nearMissed = true;
        this.nearMissCount++;
        this.playerScore += 150;
        this.playerNitro = Math.min(this.currentPerf.nitroCapacity, this.playerNitro + 14);
        this.audio.playNearMiss();
        this.triggerCallout('NEAR MISS!', '+150 · +NITRO', 'cyan');
      }
    }

    for (const o of this.obstacles) {
      if (!o.active) continue;
      o.hitCooldown = Math.max(0, o.hitCooldown - dt);
      if (o.s < despawnS) {
        o.active = false;
        o.mesh.visible = false;
        continue;
      }
      const ds = Math.abs(o.s - this.playerS);
      const du = Math.abs(o.u - this.playerU);
      if (o.hitCooldown <= 0 && ds < PLAYER_HALF_L + 0.55 && du < PLAYER_HALF_W + o.halfWidth - 0.15) {
        o.hitCooldown = 1.2;
        this.handleHeavyCollision(o.mesh.position, o.u, 0.62);
        o.active = false;
        o.mesh.visible = false;
      }
    }
  }

  private handleHeavyCollision(otherPos: THREE.Vector3, otherU: number, speedKeep: number): void {
    this.playerSpeedMs = Math.max(12, this.playerSpeedMs * speedKeep);
    this.playerNitroActive = false;
    const pushDir = this.playerU >= otherU ? 1 : -1;
    this.playerVelU = pushDir * 8.5;
    this.playerU = THREE.MathUtils.clamp(this.playerU + pushDir * 0.65, -PLAYER_MAX_U, PLAYER_MAX_U);
    this.hitstopTimer = 0.048;
    this.shakeIntensity = 0.68;
    this.hitFlash = 0.78;
    this.coinCombo = 0;
    this.audio.playCollision(1.0);
    if (this.playerRig) {
      const pp = this.playerRig.group.position;
      this.particles.burstSparks(
        (pp.x + otherPos.x) * 0.5,
        pp.y + 0.7,
        (pp.z + otherPos.z) * 0.5,
        28,
      );
    }
  }

  private updateCoins(dt: number): void {
    const despawnS = this.playerS - 20;
    for (const c of this.coins) {
      if (!c.active) continue;
      if (c.s < despawnS) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.mesh.rotation.y += dt * 3.8;
      const baseY = this.world.getRoadY(c.s) + 0.78;
      c.mesh.position.y = baseY + Math.sin(this.elapsedTotal * 4.2 + c.phase) * 0.14;

      if (Math.abs(c.s - this.playerS) < 2.65 && Math.abs(c.u - this.playerU) < 1.65) {
        c.active = false;
        c.mesh.visible = false;
        this.playerCoins += 1;
        this.coinCombo += 1;
        this.coinComboTimer = 2.6;
        this.playerScore += 50 + Math.min(5, this.coinCombo - 1) * 15;
        this.playerNitro = Math.min(this.currentPerf.nitroCapacity, this.playerNitro + 7);
        this.audio.playCoin(this.coinCombo);
        this.particles.burstCoin(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z);
      }
    }
  }

  private populateAhead(initial: boolean): void {
    const progress = Math.max(0, Math.min(1, this.playerS / this.currentTrack.lengthMeters));
    const maxAllowedTraffic = Math.min(
      this.traffic.length,
      Math.round((5 + progress * 3.5) * this.currentTrack.trafficDensity),
    );
    const maxAllowedObstacles = Math.min(
      this.obstacles.length,
      Math.round((2 + progress * 2.5) * this.currentTrack.trafficDensity),
    );

    const minSpawnS = Math.max(95, this.playerS + (initial ? 110 : 250));
    const maxSpawnS = Math.min(this.currentTrack.lengthMeters - 130, this.playerS + 460);
    if (minSpawnS >= maxSpawnS) return;

    // Spawn traffic vehicles safely (guaranteeing open passage lane)
    let activeTraffic = 0;
    for (const t of this.traffic) if (t.active) activeTraffic++;

    for (const t of this.traffic) {
      if (activeTraffic >= maxAllowedTraffic) break;
      if (t.active) continue;
      for (let attempt = 0; attempt < 8; attempt++) {
        const s = minSpawnS + Math.random() * (maxSpawnS - minSpawnS);
        const lane = Math.floor(Math.random() * 4);
        const u = LANE_CENTERS[lane];
        if (this.canPlaceHazard(s, lane)) {
          t.active = true;
          t.s = s;
          t.lane = lane;
          t.u = u;
          t.speedMs = 21 + lane * 2.4 + Math.random() * 9 + progress * 4;
          t.nearMissed = false;
          t.hitCooldown = 0;
          t.rig.group.visible = true;
          activeTraffic++;
          break;
        }
      }
    }

    // Spawn road obstacles
    let activeObs = 0;
    for (const o of this.obstacles) if (o.active) activeObs++;
    for (const o of this.obstacles) {
      if (activeObs >= maxAllowedObstacles) break;
      if (o.active) continue;
      for (let attempt = 0; attempt < 6; attempt++) {
        const s = minSpawnS + 30 + Math.random() * Math.max(10, maxSpawnS - minSpawnS - 30);
        const lane = Math.floor(Math.random() * 4);
        const u = LANE_CENTERS[lane];
        if (this.canPlaceHazard(s, lane)) {
          o.active = true;
          o.s = s;
          o.lane = lane;
          o.u = u;
          o.hitCooldown = 0;
          const cx = this.world.getRoadCenterX(s);
          const cy = this.world.getRoadY(s);
          const slope = this.world.getRoadSlopeX(s);
          const inv = 1 / Math.hypot(slope, 1);
          o.mesh.position.set(cx + u * inv, cy, -s + u * slope * inv);
          o.mesh.rotation.set(this.world.getRoadPitch(s), this.world.getRoadYaw(s), 0, 'YXZ');
          o.mesh.visible = true;
          activeObs++;
          break;
        }
      }
    }

    // Spawn inviting ribbons of 5 gold coins
    let freeCoins = 0;
    for (const c of this.coins) if (!c.active) freeCoins++;
    if (freeCoins >= 5) {
      const startS = Math.max(60, this.playerS + (initial ? 65 : 190)) + Math.random() * 140;
      if (startS < this.currentTrack.lengthMeters - 90) {
        const lane = Math.floor(Math.random() * 4);
        const u = LANE_CENTERS[lane];
        if (!this.isLaneBlockedAhead(startS - 10, u, 52)) {
          let placed = 0;
          for (const c of this.coins) {
            if (c.active) continue;
            const cs = startS + placed * 9;
            const cx = this.world.getRoadCenterX(cs);
            const cy = this.world.getRoadY(cs);
            const slope = this.world.getRoadSlopeX(cs);
            const inv = 1 / Math.hypot(slope, 1);
            c.active = true;
            c.s = cs;
            c.u = u;
            c.mesh.position.set(cx + u * inv, cy + 0.78, -cs + u * slope * inv);
            c.mesh.visible = true;
            placed++;
            if (placed >= 5) break;
          }
        }
      }
    }
  }

  private canPlaceHazard(s: number, lane: number): boolean {
    const blockedLanes = new Set<number>([lane]);
    for (const t of this.traffic) {
      if (!t.active) continue;
      const ds = Math.abs(t.s - s);
      if (t.lane === lane && ds < 46) return false;
      if (ds < 26) blockedLanes.add(t.lane);
    }
    for (const o of this.obstacles) {
      if (!o.active) continue;
      const ds = Math.abs(o.s - s);
      if (o.lane === lane && ds < 54) return false;
      if (ds < 28) blockedLanes.add(o.lane);
    }
    // Always leave at least 1 lane completely open (prefer 2)
    return blockedLanes.size <= 2;
  }

  private computePosition(): number {
    let rank = 1;
    for (const ai of this.aiRacers) {
      if (ai.s > this.playerS) rank++;
    }
    return rank;
  }

  private finishRace(): void {
    this.racePhase = 'finished';
    this.playerNitroActive = false;
    this.screen = 'results';

    const finishX = this.world.getRoadCenterX(this.currentTrack.lengthMeters);
    const finishY = this.world.getRoadY(this.currentTrack.lengthMeters);
    this.particles.burstConfetti(finishX, finishY + 2, -this.currentTrack.lengthMeters - 6);

    const standings: RacerStanding[] = [
      {
        id: 'player',
        name: 'You',
        carName: this.currentCarSpec.name,
        paintHex: this.currentPaintHex,
        isPlayer: true,
        position: 1,
        finishTime: this.raceElapsed,
        gapSeconds: 0,
      },
      ...this.aiRacers.map((ai) => {
        const estTime = ai.finished
          ? ai.finishTime
          : this.raceElapsed +
            Math.max(0.15, (this.currentTrack.lengthMeters - ai.s) / Math.max(30, ai.speedMs));
        return {
          id: ai.id,
          name: ai.name,
          carName: ai.carSpec.name,
          paintHex: ai.paintHex,
          isPlayer: false,
          position: 1,
          finishTime: estTime,
          gapSeconds: 0,
        };
      }),
    ];

    standings.sort((a, b) => a.finishTime - b.finishTime);
    const winnerTime = standings[0].finishTime;
    standings.forEach((st, idx) => {
      st.position = idx + 1;
      st.gapSeconds = Math.max(0, st.finishTime - winnerTime);
    });

    const playerStanding = standings.find((s) => s.isPlayer)!;
    const position = playerStanding.position;
    const mult = PLACEMENT_REWARD_MULTIPLIERS[position - 1] ?? 0.16;
    const placementBonus = Math.round(this.currentTrack.rewardFirst * mult);
    const totalCoinsEarned = this.playerCoins + placementBonus;
    const finalScore = Math.round(this.playerScore + (7 - position) * 450);

    this.audio.playFinish(position === 1);
    this.emitHud();

    this.callbacks.onRaceFinish({
      trackId: this.currentTrack.id,
      trackName: this.currentTrack.name,
      position,
      totalRacers: standings.length,
      elapsedSeconds: this.raceElapsed,
      topSpeedKmh: Math.round(this.playerTopSpeedKmh),
      distanceMeters: this.currentTrack.lengthMeters,
      score: finalScore,
      coinsCollected: this.playerCoins,
      placementBonus,
      totalCoinsEarned,
      nearMisses: this.nearMissCount,
      isNewBestScore: false,
      isNewBestTime: false,
      standings,
    });
  }

  private updateRaceCamera(dt: number, snap: boolean): void {
    if (!this.playerRig) return;
    const p = this.playerRig.group.position;
    const yaw = this.world.getRoadYaw(this.playerS);
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const mode = this.settings.cameraMode;
    const speedRatio = Math.min(1.2, this.playerSpeedMs / 82);

    if (this.racePhase === 'finished') {
      // Celebratory sweeping front-3/4 victory cam
      const ang = this.elapsedTotal * 0.55;
      _camTargetPos.set(p.x + Math.sin(ang) * 6.8, p.y + 2.4, p.z + Math.cos(ang) * 6.8);
      _camLookAt.set(p.x, p.y + 0.9, p.z);
    } else if (mode === 'hood') {
      _camTargetPos.set(p.x - sinY * 0.9, p.y + 1.28, p.z - cosY * 0.9);
      _camLookAt.set(
        this.world.getRoadCenterX(this.playerS + 38) + this.playerU * 0.65,
        this.world.getRoadY(this.playerS + 38) + 0.95,
        -(this.playerS + 38),
      );
    } else {
      const isFar = mode === 'far';
      const back = (isFar ? 8.8 : 6.7) + (this.playerNitroActive ? 0.85 : 0);
      const up = isFar ? 3.55 : 2.68;
      const isNarrow = this.camera.aspect < 0.78;
      const backAdj = isNarrow ? back + 1.6 : back;
      const upAdj = isNarrow ? up + 0.55 : up;
      _camTargetPos.set(
        p.x + sinY * backAdj,
        p.y + upAdj,
        p.z + cosY * backAdj,
      );
      _camLookAt.set(
        this.world.getRoadCenterX(this.playerS + 26) + this.playerU * 0.52,
        this.world.getRoadY(this.playerS + 26) + 1.05,
        -(this.playerS + 26),
      );
    }

    const alpha = snap ? 1 : 1 - Math.exp(-9.5 * dt);
    this.camera.position.lerp(_camTargetPos, alpha);
    _camLookAtSmooth.lerp(_camLookAt, snap ? 1 : 1 - Math.exp(-11.5 * dt));

    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 0.55;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.42;
    }

    const baseFov = mode === 'hood' ? 68 : 60;
    const targetFov = baseFov + speedRatio * 10 + (this.playerNitroActive ? 9 : 0);
    this.smoothFov = snap ? baseFov : THREE.MathUtils.damp(this.smoothFov, targetFov, 5.5, dt);
    if (Math.abs(this.camera.fov - this.smoothFov) > 0.05) {
      this.camera.fov = this.smoothFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(_camLookAtSmooth);
  }

  private updateSunShadowAnchor(x: number, y: number, z: number): void {
    const [sx, sy, sz] = this.currentTrack.sunPosition;
    this.sunLight.position.set(x + sx * 0.6, y + sy * 0.75, z + sz * 0.55);
    this.sunLight.target.position.set(x, y, z - 12);
    this.sunLight.target.updateMatrixWorld();
  }

  private emitHud(): void {
    const speedKmh = Math.round(this.playerSpeedMs * 3.6);
    const { gear, rpmRatio } = this.computeGearbox(speedKmh);
    const countdown =
      this.racePhase === 'countdown'
        ? Math.max(1, Math.ceil(this.countdownTimer))
        : this.goBannerTimer > 0
          ? 0
          : -1;
    const input = this.getMergedInput();

    this.callbacks.onHudUpdate({
      speedKmh,
      rpmRatio,
      gear,
      nitro: this.playerNitro,
      nitroMax: this.currentPerf.nitroCapacity,
      nitroActive: this.playerNitroActive,
      position: this.computePosition(),
      totalRacers: this.aiRacers.length + 1,
      distanceMeters: Math.max(0, Math.min(this.currentTrack.lengthMeters, Math.round(this.playerS))),
      trackLengthMeters: this.currentTrack.lengthMeters,
      progress: Math.max(0, Math.min(1, this.playerS / this.currentTrack.lengthMeters)),
      opponentProgress: this.aiRacers.map((ai) =>
        Math.max(0, Math.min(1, ai.s / this.currentTrack.lengthMeters)),
      ),
      elapsedSeconds: this.raceElapsed,
      score: Math.round(this.playerScore),
      coinsCollected: this.playerCoins,
      countdown,
      countdownLabel: countdown > 0 ? String(countdown) : countdown === 0 ? 'GO!' : '',
      hitFlash: this.hitFlash,
      nearMissCount: this.nearMissCount,
      slipstreaming: this.slipstreaming,
      braking: input.brake,
      callout: this.callout,
    });
  }

  private handleResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.applyQualitySettings();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'ArrowLeft' || code === 'KeyA') this.keyInput.left = true;
    if (code === 'ArrowRight' || code === 'KeyD') this.keyInput.right = true;
    if (code === 'ArrowUp' || code === 'KeyW') this.keyInput.accelerate = true;
    if (code === 'ArrowDown' || code === 'KeyS') this.keyInput.brake = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space' || code === 'KeyN') {
      this.keyInput.nitro = true;
    }

    if (!e.repeat) {
      if ((code === 'Escape' || code === 'KeyP') && (this.screen === 'racing' || this.screen === 'paused')) {
        this.callbacks.onTogglePause();
      } else if (code === 'KeyM') {
        this.callbacks.onToggleMute();
      } else if (code === 'KeyC' && this.screen === 'racing') {
        this.callbacks.onCycleCamera();
      } else if (
        (code === 'Enter' || code === 'Space') &&
        this.screen === 'menu' &&
        (document.activeElement === document.body || document.activeElement === null)
      ) {
        this.callbacks.onMenuStart();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') this.keyInput.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') this.keyInput.right = false;
    if (code === 'ArrowUp' || code === 'KeyW') this.keyInput.accelerate = false;
    if (code === 'ArrowDown' || code === 'KeyS') this.keyInput.brake = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space' || code === 'KeyN') {
      this.keyInput.nitro = false;
    }
  };

  private handleBlur = (): void => {
    this.clearInputs();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearInputs();
      if (this.screen === 'racing') {
        this.callbacks.onTogglePause();
      }
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.screen !== 'cars' && this.screen !== 'garage') return;
    this.draggingShowroom = true;
    this.lastPointerX = e.clientX;
    this.showroomYawVel = 0;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.draggingShowroom) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.showroomYaw += dx * 0.0095;
    this.showroomYawVel = dx * 0.24;
  };

  private handlePointerUp = (): void => {
    this.draggingShowroom = false;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    }

    this.audio.dispose();
    if (this.playerRig) this.playerRig.dispose();
    for (const ai of this.aiRacers) ai.rig.dispose();
    for (const t of this.traffic) t.rig.dispose();
    for (const o of this.obstacles) {
      o.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else (m.material as THREE.Material).dispose();
        }
      });
    }
    if (this.particles) this.particles.dispose();
    if (this.world) this.world.dispose();
    if (this.shared) this.shared.dispose();
    if (this.textures) this.textures.dispose();
    if (this.pmremTex) this.pmremTex.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
