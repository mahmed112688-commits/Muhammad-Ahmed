import * as THREE from 'three';
import { buildGantry, SharedModelAssets, StartGantryRig } from './models';
import { createSkyTexture, GameTextureBundle } from './textures';
import { TrackSpec } from './types';

export const ROAD_WIDTH = 16;
export const ROAD_HALF = ROAD_WIDTH / 2;
export const LANE_CENTERS = [-5.4, -1.8, 1.8, 5.4] as const;
export const PLAYER_MAX_U = 6.95;

const SLICE_STEP = 5.0;
const SLICES = 104; // 515m visible ribbon (45m behind + 470m ahead)
const BEHIND_SLICES = 9;

// Pre-allocated scratch objects for zero-GC updates
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface RibbonHandle {
  mesh: THREE.Mesh;
  pos: THREE.BufferAttribute;
  uv: THREE.BufferAttribute;
}

function createRibbon(
  material: THREE.Material,
  slices: number,
  flipWinding = false,
): RibbonHandle {
  const vertCount = slices * 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint16Array((slices - 1) * 6);

  for (let i = 0; i < vertCount; i++) {
    normals[i * 3 + 1] = 1;
    uvs[i * 2] = i % 2 === 0 ? 0 : 1;
  }

  let ptr = 0;
  for (let i = 0; i < slices - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (!flipWinding) {
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = c;
    } else {
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(positions, 3);
  const uv = new THREE.BufferAttribute(uvs, 2);
  pos.setUsage(THREE.DynamicDrawUsage);
  uv.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', uv);
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return { mesh, pos, uv };
}

interface TerrainSideHandle {
  mesh: THREE.Mesh;
  pos: THREE.BufferAttribute;
  uv: THREE.BufferAttribute;
  col: THREE.BufferAttribute;
  cols: number;
}

function createTerrainSide(
  material: THREE.Material,
  slices: number,
  offsets: number[],
): TerrainSideHandle {
  const cols = offsets.length;
  const vertCount = slices * cols;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices = new Uint32Array((slices - 1) * (cols - 1) * 6);

  for (let i = 0; i < vertCount; i++) {
    normals[i * 3 + 1] = 1;
    colors[i * 3] = 1;
    colors[i * 3 + 1] = 1;
    colors[i * 3 + 2] = 1;
  }

  let ptr = 0;
  for (let i = 0; i < slices - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(positions, 3);
  const uv = new THREE.BufferAttribute(uvs, 2);
  const col = new THREE.BufferAttribute(colors, 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  uv.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', uv);
  geo.setAttribute('color', col);
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return { mesh, pos, uv, col, cols };
}

const LEFT_OFFSETS = [-240, -145, -82, -42, -19, -8.8];
const RIGHT_OFFSETS = [8.8, 19, 42, 82, 145, 240];

export class RaceWorld {
  readonly group = new THREE.Group();
  readonly showroomGroup = new THREE.Group();
  readonly skyMesh: THREE.Mesh;
  readonly sunSprite: THREE.Sprite;
  readonly startGantry: StartGantryRig;
  readonly finishGantry: StartGantryRig;
  readonly signGantries: StartGantryRig[] = [];

  private track: TrackSpec;
  private skyTex: THREE.CanvasTexture;
  private readonly road: RibbonHandle;
  private readonly curbL: RibbonHandle;
  private readonly curbR: RibbonHandle;
  private readonly railL: RibbonHandle;
  private readonly railR: RibbonHandle;
  private readonly terrainL: TerrainSideHandle;
  private readonly terrainR: TerrainSideHandle;
  private readonly waterMesh: THREE.Mesh;
  private readonly waterMat: THREE.MeshStandardMaterial;

  // Instanced environment props
  private readonly treeTrunks: THREE.InstancedMesh;
  private readonly treeCrownsLow: THREE.InstancedMesh;
  private readonly treeCrownsTop: THREE.InstancedMesh;
  private readonly mountains: THREE.InstancedMesh;
  private readonly snowCaps: THREE.InstancedMesh;
  private readonly mountainMat: THREE.MeshStandardMaterial;
  private readonly snowMat: THREE.MeshStandardMaterial;
  private readonly buildingInsts: THREE.InstancedMesh[] = [];
  private readonly buildingMats: THREE.MeshStandardMaterial[] = [];
  private readonly buildingRoofs: THREE.InstancedMesh;
  private readonly lampPoles: THREE.InstancedMesh;
  private readonly lampHeads: THREE.InstancedMesh;
  private readonly railPosts: THREE.InstancedMesh;
  private readonly clouds: THREE.Group;

  private readonly startLineMesh: THREE.Mesh;
  private readonly finishLineMesh: THREE.Mesh;
  private lastAnchorIndex = -999999;

  private readonly nearColor = new THREE.Color();
  private readonly farColor = new THREE.Color();
  private readonly coastSand = new THREE.Color('#d6c294');

  constructor(
    track: TrackSpec,
    textures: GameTextureBundle,
    shared: SharedModelAssets,
  ) {
    this.track = track;

    // Sky dome (follows camera position externally)
    this.skyTex = createSkyTexture(track.skyTop, track.skyMid, track.skyHorizon);
    const skyGeo = new THREE.SphereGeometry(760, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.renderOrder = -10;

    // Glowing sun sprite
    const sunMat = new THREE.SpriteMaterial({
      map: textures.sunGlow,
      color: new THREE.Color(track.sunColor),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.sunSprite = new THREE.Sprite(sunMat);
    this.sunSprite.scale.set(110, 110, 1);

    // Asphalt highway ribbon
    const roadMat = new THREE.MeshStandardMaterial({
      map: textures.roadMap,
      roughnessMap: textures.roadRoughness,
      roughness: 1.0,
      metalness: 0.08,
    });
    this.road = createRibbon(roadMat, SLICES);
    this.road.mesh.receiveShadow = true;
    this.group.add(this.road.mesh);

    // Red/white rumble curbs
    const curbMat = new THREE.MeshStandardMaterial({
      map: textures.curbMap,
      roughness: 0.72,
      metalness: 0.05,
    });
    this.curbL = createRibbon(curbMat, SLICES);
    this.curbR = createRibbon(curbMat, SLICES);
    this.curbL.mesh.receiveShadow = true;
    this.curbR.mesh.receiveShadow = true;
    this.group.add(this.curbL.mesh, this.curbR.mesh);

    // Metallic guardrails
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd0d7e2,
      metalness: 0.78,
      roughness: 0.34,
      side: THREE.DoubleSide,
    });
    this.railL = createRibbon(railMat, SLICES, true);
    this.railR = createRibbon(railMat, SLICES, false);
    this.group.add(this.railL.mesh, this.railR.mesh);

    // Undulating green terrain skirts
    const terrainMat = new THREE.MeshStandardMaterial({
      map: textures.grassMap,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });
    this.terrainL = createTerrainSide(terrainMat, SLICES, LEFT_OFFSETS);
    this.terrainR = createTerrainSide(terrainMat, SLICES, RIGHT_OFFSETS);
    this.group.add(this.terrainL.mesh, this.terrainR.mesh);

    // Coastal turquoise ocean plane (toggled on coastal track)
    this.waterMat = new THREE.MeshStandardMaterial({
      map: textures.waterMap,
      color: 0x16a5c6,
      roughness: 0.22,
      metalness: 0.52,
    });
    const waterGeo = new THREE.PlaneGeometry(520, 1200);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.set(300, -4.5, 0);
    this.group.add(this.waterMesh);

    // Painted start & finish road strips
    const checkerTex = this.createRoadCheckerTexture();
    const stripMat = new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const stripGeo = new THREE.PlaneGeometry(ROAD_WIDTH - 0.8, 3.2);
    stripGeo.rotateX(-Math.PI / 2);
    this.startLineMesh = new THREE.Mesh(stripGeo, stripMat);
    this.finishLineMesh = new THREE.Mesh(stripGeo, stripMat);
    this.group.add(this.startLineMesh, this.finishLineMesh);

    // Instanced composite pine trees (trunk + 2 layered crowns)
    const maxTrees = 180;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.0, 6);
    trunkGeo.translate(0, 1.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c4033,
      roughness: 0.92,
    });
    this.treeTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
    this.treeTrunks.frustumCulled = false;

    const crownLowGeo = new THREE.ConeGeometry(2.5, 5.2, 7);
    crownLowGeo.translate(0, 5.0, 0);
    const crownTopGeo = new THREE.ConeGeometry(1.75, 4.4, 7);
    crownTopGeo.translate(0, 7.8, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      flatShading: true,
    });
    this.treeCrownsLow = new THREE.InstancedMesh(crownLowGeo, crownMat, maxTrees);
    this.treeCrownsTop = new THREE.InstancedMesh(crownTopGeo, crownMat, maxTrees);
    this.treeCrownsLow.frustumCulled = false;
    this.treeCrownsTop.frustumCulled = false;
    this.group.add(this.treeTrunks, this.treeCrownsLow, this.treeCrownsTop);

    // Instanced distant mountains + snow caps
    const maxMtns = 44;
    const mtnGeo = new THREE.ConeGeometry(1, 1, 6);
    mtnGeo.translate(0, 0.5, 0);
    this.mountainMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(track.mountainColor),
      roughness: 0.94,
      flatShading: true,
    });
    this.mountains = new THREE.InstancedMesh(mtnGeo, this.mountainMat, maxMtns);
    this.mountains.frustumCulled = false;

    const snowGeo = new THREE.ConeGeometry(0.36, 0.36, 6);
    snowGeo.translate(0, 0.825, 0);
    this.snowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(track.snowCapColor),
      roughness: 0.78,
      flatShading: true,
    });
    this.snowCaps = new THREE.InstancedMesh(snowGeo, this.snowMat, maxMtns);
    this.snowCaps.frustumCulled = false;
    this.group.add(this.mountains, this.snowCaps);

    // Instanced city skyline buildings (4 architectural styles)
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    bGeo.translate(0, 0.5, 0);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        map: textures.buildingMaps[i],
        emissiveMap: textures.buildingEmissives[i],
        emissive: new THREE.Color('#ffdd99'),
        emissiveIntensity: track.windowGlow,
        roughness: 0.38,
        metalness: 0.36,
      });
      this.buildingMats.push(mat);
      const inst = new THREE.InstancedMesh(bGeo, mat, 28);
      inst.frustumCulled = false;
      this.buildingInsts.push(inst);
      this.group.add(inst);
    }

    // Rooftop mechanical penthouse accent blocks
    const roofGeo = new THREE.BoxGeometry(0.55, 0.12, 0.55);
    roofGeo.translate(0, 0.06, 0);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.65,
      metalness: 0.4,
    });
    this.buildingRoofs = new THREE.InstancedMesh(roofGeo, roofMat, 112);
    this.buildingRoofs.frustumCulled = false;
    this.group.add(this.buildingRoofs);

    // Instanced highway streetlamps
    const maxLamps = 40;
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.16, 7.6, 6);
    poleGeo.translate(0, 3.8, 0);
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.72,
      roughness: 0.35,
    });
    this.lampPoles = new THREE.InstancedMesh(poleGeo, poleMat, maxLamps);
    this.lampPoles.frustumCulled = false;

    const headGeo = new THREE.BoxGeometry(1.6, 0.18, 0.42);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 1.4,
    });
    this.lampHeads = new THREE.InstancedMesh(headGeo, headMat, maxLamps);
    this.lampHeads.frustumCulled = false;
    this.group.add(this.lampPoles, this.lampHeads);

    // Instanced guardrail posts
    const postGeo = new THREE.BoxGeometry(0.16, 0.95, 0.16);
    postGeo.translate(0, 0.475, 0);
    this.railPosts = new THREE.InstancedMesh(postGeo, shared.darkTrimMat, 120);
    this.railPosts.frustumCulled = false;
    this.group.add(this.railPosts);

    // Overhead gliding clouds
    this.clouds = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      fog: false,
    });
    const puffGeo = new THREE.DodecahedronGeometry(1, 0);
    for (let i = 0; i < 14; i++) {
      const cluster = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.position.set((p - 1) * 14, (p % 2) * 3.5, (p - 1.5) * 4);
        m.scale.set(16 + hash1(i * 11 + p) * 10, 6 + hash1(i * 7 + p) * 3, 10 + hash1(i * 5 + p) * 6);
        cluster.add(m);
      }
      cluster.position.set(
        (hash1(i * 31) - 0.5) * 640,
        125 + hash1(i * 19) * 55,
        -120 - hash1(i * 43) * 480,
      );
      this.clouds.add(cluster);
    }

    // Gantries
    this.startGantry = buildGantry(textures.startBanner, true, shared);
    this.finishGantry = buildGantry(textures.finishBanner, false, shared);
    this.group.add(this.startGantry.group, this.finishGantry.group);
    for (let i = 0; i < 3; i++) {
      const g = buildGantry(textures.signBanners[i], false, shared);
      this.signGantries.push(g);
      this.group.add(g.group);
    }

    // Showroom turntable platform (elevated cleanly above road, visible only in Cars/Garage)
    const stageBase = new THREE.Mesh(
      new THREE.CylinderGeometry(4.15, 4.45, 0.2, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.72,
        roughness: 0.3,
      }),
    );
    stageBase.position.y = 0.04;
    stageBase.receiveShadow = true;
    this.showroomGroup.add(stageBase);

    const stageTop = new THREE.Mesh(
      new THREE.CircleGeometry(4.12, 48),
      new THREE.MeshStandardMaterial({
        map: textures.turntableMap,
        metalness: 0.55,
        roughness: 0.22,
      }),
    );
    stageTop.rotation.x = -Math.PI / 2;
    stageTop.position.y = 0.16;
    stageTop.receiveShadow = true;
    this.showroomGroup.add(stageTop);

    // Glowing amber rim ring around turntable
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.18, 0.045, 8, 64),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.16;
    this.showroomGroup.add(rimRing);

    // Sleek dark motorsport apron ring surrounding turntable inside the road curbs
    const apron = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.55,
        metalness: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = 0.025;
    apron.receiveShadow = true;
    this.showroomGroup.add(apron);

    this.showroomGroup.visible = false;

    this.applyTrack(track);
    this.update(0, 0);
  }

  private createRoadCheckerTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const sq = 32;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 16; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(c * sq, r * sq, sq, sq);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  applyTrack(track: TrackSpec): void {
    this.track = track;
    this.nearColor.set(track.grassNear);
    this.farColor.set(track.grassFar);
    this.mountainMat.color.set(track.mountainColor);
    this.snowMat.color.set(track.snowCapColor);
    this.waterMesh.visible = track.hasCoastWater;
    for (const mat of this.buildingMats) {
      mat.emissiveIntensity = track.windowGlow;
    }

    const nextSky = createSkyTexture(track.skyTop, track.skyMid, track.skyHorizon);
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map = nextSky;
    skyMat.needsUpdate = true;
    this.skyTex.dispose();
    this.skyTex = nextSky;
    (this.sunSprite.material as THREE.SpriteMaterial).color.set(track.sunColor);

    this.positionGantry(this.startGantry.group, 0);
    this.positionGantry(this.finishGantry.group, track.lengthMeters);
    this.positionStrip(this.startLineMesh, 0);
    this.positionStrip(this.finishLineMesh, track.lengthMeters);

    const milestones = [0.28, 0.58, 0.84];
    for (let i = 0; i < 3; i++) {
      this.positionGantry(this.signGantries[i].group, track.lengthMeters * milestones[i]);
    }

    this.lastAnchorIndex = -999999;
  }

  private positionGantry(g: THREE.Group, s: number): void {
    const x = this.getRoadCenterX(s);
    const y = this.getRoadY(s);
    const yaw = this.getRoadYaw(s);
    g.position.set(x, y, -s);
    g.rotation.set(0, yaw, 0);
  }

  private positionStrip(m: THREE.Mesh, s: number): void {
    const x = this.getRoadCenterX(s);
    const y = this.getRoadY(s);
    const yaw = this.getRoadYaw(s);
    m.position.set(x, y + 0.025, -s);
    m.rotation.set(0, yaw, 0);
  }

  setStartLights(countdown: number): void {
    // countdown: 3, 2, 1, 0 (GO), -1 (off)
    const lights = this.startGantry.lights;
    for (let i = 0; i < lights.length; i++) {
      const mat = lights[i];
      if (countdown === 0) {
        mat.color.setHex(0x22c55e);
        mat.emissive.setHex(0x22c55e);
        mat.emissiveIntensity = 2.8;
      } else if (countdown > 0 && i < 4 - countdown) {
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0xef4444);
        mat.emissiveIntensity = 2.6;
      } else {
        mat.color.setHex(0x1e293b);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  }

  /** Smooth ramp from 0 near start grid so turntable & grid stay level. */
  private getCurveEnvelope(s: number): number {
    if (s <= 40) return 0;
    if (s >= 180) return 1;
    const t = (s - 40) / 140;
    return t * t * (3 - 2 * t);
  }

  getRoadCenterX(s: number): number {
    const env = this.getCurveEnvelope(s);
    if (env === 0) return 0;
    const t = this.track;
    return (
      env *
      (Math.sin(s * t.curveFreq1) * t.curveAmp1 +
        Math.sin(s * t.curveFreq2 + 1.1) * t.curveAmp2)
    );
  }

  /** Derivative dX/ds for tangent orientation and centrifugal force. */
  getRoadSlopeX(s: number): number {
    const eps = 1.0;
    return (this.getRoadCenterX(s + eps) - this.getRoadCenterX(s - eps)) * 0.5;
  }

  /** Curvature d2X/ds2 for realistic arcade centrifugal corner drift. */
  getRoadCurvature(s: number): number {
    const eps = 2.0;
    return (
      (this.getRoadCenterX(s + eps) -
        2 * this.getRoadCenterX(s) +
        this.getRoadCenterX(s - eps)) /
      (eps * eps)
    );
  }

  getRoadY(s: number): number {
    const env = this.getCurveEnvelope(s);
    if (env === 0) return 0;
    const t = this.track;
    return env * (Math.sin(s * t.hillFreq) * t.hillAmp + Math.sin(s * t.hillFreq * 2.1 + 0.6) * t.hillAmp * 0.35);
  }

  getRoadPitch(s: number): number {
    const eps = 1.2;
    const dy = this.getRoadY(s + eps) - this.getRoadY(s - eps);
    return Math.atan2(dy, eps * 2);
  }

  /** Three.js Y-rotation aligning local -Z along the road forward tangent. */
  getRoadYaw(s: number): number {
    const dx = this.getRoadSlopeX(s);
    return Math.atan2(-dx, 1);
  }

  private getTerrainHeightOffset(s: number, u: number): number {
    const absU = Math.abs(u);
    if (absU <= 10.5) return -0.08;
    // If coastal track and on right side, gently drop toward sandy beach & turquoise ocean
    if (this.track.hasCoastWater && u > 18) {
      const drop = Math.min(1, (u - 18) / 38);
      return -0.2 - drop * 6.8 + Math.sin(s * 0.015 + u * 0.06) * 0.45;
    }
    const dist = absU - 10.5;
    const rise = Math.pow(dist / 58, 1.38) * 14.5;
    const wave =
      Math.sin(s * 0.012 + u * 0.045) * 3.8 +
      Math.cos(s * 0.026 - u * 0.03) * 1.9;
    return rise + wave * Math.min(1, dist / 28);
  }

  update(playerS: number, dt: number): void {
    // Animate gentle ocean shimmer & clouds
    if (this.waterMesh.visible) {
      this.waterMesh.position.set(this.getRoadCenterX(playerS + 160) + 275, -5.2, -(playerS + 140));
      this.waterMat.map!.offset.y -= dt * 0.08;
    }
    for (let i = 0; i < this.clouds.children.length; i++) {
      const c = this.clouds.children[i];
      c.position.x += dt * (1.2 + (i % 3) * 0.45);
      if (c.position.x > 360) c.position.x = -360;
    }

    const anchorIdx = Math.floor(playerS / SLICE_STEP) - BEHIND_SLICES;
    if (anchorIdx === this.lastAnchorIndex) return;
    this.lastAnchorIndex = anchorIdx;

    const baseS = anchorIdx * SLICE_STEP;

    // Update road, curbs, and guardrails ribbons
    for (let i = 0; i < SLICES; i++) {
      const s = baseS + i * SLICE_STEP;
      const cx = this.getRoadCenterX(s);
      const cy = this.getRoadY(s);
      const z = -s;
      const slope = this.getRoadSlopeX(s);
      const invLen = 1 / Math.hypot(slope, 1);
      // Horizontal right vector perpendicular to road tangent
      const rx = invLen;
      const rz = slope * invLen;

      const vRoad = s / 18;
      const vCurb = s / 5;
      const i0 = i * 2;
      const i1 = i0 + 1;

      // Asphalt surface
      this.road.pos.setXYZ(i0, cx - rx * ROAD_HALF, cy, z - rz * ROAD_HALF);
      this.road.pos.setXYZ(i1, cx + rx * ROAD_HALF, cy, z + rz * ROAD_HALF);
      this.road.uv.setXY(i0, 0, vRoad);
      this.road.uv.setXY(i1, 1, vRoad);

      // Left curb
      this.curbL.pos.setXYZ(i0, cx - rx * (ROAD_HALF + 0.95), cy + 0.025, z - rz * (ROAD_HALF + 0.95));
      this.curbL.pos.setXYZ(i1, cx - rx * (ROAD_HALF - 0.05), cy + 0.025, z - rz * (ROAD_HALF - 0.05));
      this.curbL.uv.setXY(i0, 0, vCurb);
      this.curbL.uv.setXY(i1, 1, vCurb);

      // Right curb
      this.curbR.pos.setXYZ(i0, cx + rx * (ROAD_HALF - 0.05), cy + 0.025, z + rz * (ROAD_HALF - 0.05));
      this.curbR.pos.setXYZ(i1, cx + rx * (ROAD_HALF + 0.95), cy + 0.025, z + rz * (ROAD_HALF + 0.95));
      this.curbR.uv.setXY(i0, 0, vCurb);
      this.curbR.uv.setXY(i1, 1, vCurb);

      // Guardrail beams (left & right)
      const railU = ROAD_HALF + 1.05;
      this.railL.pos.setXYZ(i0, cx - rx * railU, cy + 0.42, z - rz * railU);
      this.railL.pos.setXYZ(i1, cx - rx * railU, cy + 0.86, z - rz * railU);
      this.railL.uv.setXY(i0, 0, vCurb);
      this.railL.uv.setXY(i1, 1, vCurb);

      this.railR.pos.setXYZ(i0, cx + rx * railU, cy + 0.42, z + rz * railU);
      this.railR.pos.setXYZ(i1, cx + rx * railU, cy + 0.86, z + rz * railU);
      this.railR.uv.setXY(i0, 0, vCurb);
      this.railR.uv.setXY(i1, 1, vCurb);

      // Terrain left side
      for (let j = 0; j < LEFT_OFFSETS.length; j++) {
        const u = LEFT_OFFSETS[j];
        const hy = cy + this.getTerrainHeightOffset(s, u);
        const idx = i * this.terrainL.cols + j;
        this.terrainL.pos.setXYZ(idx, cx + rx * u, hy, z + rz * u);
        this.terrainL.uv.setXY(idx, u / 28, s / 28);
        const blend = Math.min(1, (Math.abs(u) - 8.8) / 140);
        _color.copy(this.nearColor).lerp(this.farColor, blend);
        this.terrainL.col.setXYZ(idx, _color.r, _color.g, _color.b);
      }

      // Terrain right side
      for (let j = 0; j < RIGHT_OFFSETS.length; j++) {
        const u = RIGHT_OFFSETS[j];
        const hy = cy + this.getTerrainHeightOffset(s, u);
        const idx = i * this.terrainR.cols + j;
        this.terrainR.pos.setXYZ(idx, cx + rx * u, hy, z + rz * u);
        this.terrainR.uv.setXY(idx, u / 28, s / 28);
        if (this.track.hasCoastWater && u > 18) {
          const sb = Math.min(1, (u - 18) / 26);
          _color.copy(this.nearColor).lerp(this.coastSand, sb);
        } else {
          const blend = Math.min(1, (Math.abs(u) - 8.8) / 140);
          _color.copy(this.nearColor).lerp(this.farColor, blend);
        }
        this.terrainR.col.setXYZ(idx, _color.r, _color.g, _color.b);
      }
    }

    this.road.pos.needsUpdate = true;
    this.road.uv.needsUpdate = true;
    this.curbL.pos.needsUpdate = true;
    this.curbL.uv.needsUpdate = true;
    this.curbR.pos.needsUpdate = true;
    this.curbR.uv.needsUpdate = true;
    this.railL.pos.needsUpdate = true;
    this.railL.uv.needsUpdate = true;
    this.railR.pos.needsUpdate = true;
    this.railR.uv.needsUpdate = true;
    this.terrainL.pos.needsUpdate = true;
    this.terrainL.uv.needsUpdate = true;
    this.terrainL.col.needsUpdate = true;
    this.terrainR.pos.needsUpdate = true;
    this.terrainR.uv.needsUpdate = true;
    this.terrainR.col.needsUpdate = true;

    this.updateProps(playerS);
  }

  private isCityZone(s: number): boolean {
    const mod = ((s % 1600) + 1600) % 1600;
    // Alternating open scenic valley & dramatic skyline metropolis stretches (with towers visible near start too!)
    return (s >= 180 && s <= 560) || (mod >= 560 && mod <= 1180);
  }

  private updateProps(playerS: number): void {
    const minS = playerS - 40;
    const maxS = playerS + 455;

    // 1. Guardrail posts every 10m on both sides
    let postPtr = 0;
    const postStart = Math.floor(minS / 10) * 10;
    for (let s = postStart; s <= maxS && postPtr < this.railPosts.count - 1; s += 10) {
      const cx = this.getRoadCenterX(s);
      const cy = this.getRoadY(s);
      const yaw = this.getRoadYaw(s);
      for (const side of [-1, 1]) {
        const u = side * (ROAD_HALF + 1.16);
        _dummy.position.set(cx + u, cy, -s);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.railPosts.setMatrixAt(postPtr++, _dummy.matrix);
      }
    }
    this.hideRemaining(this.railPosts, postPtr);

    // 2. Streetlamps every 32m on both sides
    let lampPtr = 0;
    const lampStart = Math.floor(minS / 32) * 32;
    for (let s = lampStart; s <= maxS && lampPtr < this.lampPoles.count - 1; s += 32) {
      const cx = this.getRoadCenterX(s);
      const cy = this.getRoadY(s);
      const yaw = this.getRoadYaw(s);
      for (const side of [-1, 1]) {
        const u = side * (ROAD_HALF + 1.55);
        _dummy.position.set(cx + u, cy, -s);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.lampPoles.setMatrixAt(lampPtr, _dummy.matrix);

        _dummy.position.set(cx + u - side * 0.65, cy + 7.55, -s);
        _dummy.updateMatrix();
        this.lampHeads.setMatrixAt(lampPtr, _dummy.matrix);
        lampPtr++;
      }
    }
    this.hideRemaining(this.lampPoles, lampPtr);
    this.hideRemaining(this.lampHeads, lampPtr);

    // 3. Trees every 12m (denser in scenic valley, lighter lining in city zone)
    let treePtr = 0;
    const treeStart = Math.floor(minS / 12) * 12;
    for (let s = treeStart; s <= maxS && treePtr < this.treeTrunks.count; s += 12) {
      const idx = Math.floor(s / 12);
      const city = this.isCityZone(s);
      for (const side of [-1, 1]) {
        if (treePtr >= this.treeTrunks.count) break;
        if (this.track.hasCoastWater && side === 1 && hash1(idx * 9 + 1) > 0.35) continue;
        const countHere = city ? 1 : 2;
        for (let k = 0; k < countHere && treePtr < this.treeTrunks.count; k++) {
          const seed = idx * 17 + (side > 0 ? 5 : 0) + k * 3;
          const r1 = hash1(seed);
          const r2 = hash1(seed + 41);
          const r3 = hash1(seed + 83);
          const uDist = city
            ? 12.8 + r1 * 4.0
            : this.track.hasCoastWater && side === 1
              ? 12.5 + r1 * 5.2
              : 13.0 + r1 * 46;
          const u = side * uDist;
          const sPos = s + (r2 - 0.5) * 8;
          const cx = this.getRoadCenterX(sPos);
          const cy = this.getRoadY(sPos) + this.getTerrainHeightOffset(sPos, u);
          const scale = 0.8 + r3 * 0.62;
          _dummy.position.set(cx + u, cy - 0.15, -sPos);
          _dummy.rotation.set(0, r1 * Math.PI * 2, 0);
          _dummy.scale.set(scale, scale * (0.9 + r2 * 0.25), scale);
          _dummy.updateMatrix();
          this.treeTrunks.setMatrixAt(treePtr, _dummy.matrix);
          this.treeCrownsLow.setMatrixAt(treePtr, _dummy.matrix);
          this.treeCrownsTop.setMatrixAt(treePtr, _dummy.matrix);

          // Rich varied foliage greens
          _color.setHSL(0.32 + (r2 - 0.5) * 0.08, 0.48 + r3 * 0.16, 0.24 + r1 * 0.12);
          this.treeCrownsLow.setColorAt(treePtr, _color);
          _color.offsetHSL(0.01, 0.04, 0.06);
          this.treeCrownsTop.setColorAt(treePtr, _color);
          treePtr++;
        }
      }
    }
    this.hideRemaining(this.treeTrunks, treePtr);
    this.hideRemaining(this.treeCrownsLow, treePtr);
    this.hideRemaining(this.treeCrownsTop, treePtr);
    if (this.treeCrownsLow.instanceColor) this.treeCrownsLow.instanceColor.needsUpdate = true;
    if (this.treeCrownsTop.instanceColor) this.treeCrownsTop.instanceColor.needsUpdate = true;

    // 4. City skyline buildings every 28m
    const bPtrs = [0, 0, 0, 0];
    let roofPtr = 0;
    const bStart = Math.floor(minS / 28) * 28;
    for (let s = bStart; s <= maxS; s += 28) {
      const idx = Math.floor(s / 28);
      const city = this.isCityZone(s);
      if (!city) continue;
      for (const side of [-1, 1]) {
        if (this.track.hasCoastWater && side === 1) continue;
        const rows = this.track.hasCoastWater ? 2 : 1 + (hash1(idx * 13 + side) > 0.35 ? 1 : 0);
        for (let row = 0; row < rows; row++) {
          const seed = idx * 29 + (side > 0 ? 7 : 0) + row * 11;
          const style = Math.floor(hash1(seed) * 4) % 4;
          const inst = this.buildingInsts[style];
          if (bPtrs[style] >= inst.count) continue;
          const bw = 11 + hash1(seed + 3) * 14;
          const bd = 12 + hash1(seed + 5) * 14;
          const bh = (row === 0 ? 22 : 42) + hash1(seed + 9) * (row === 0 ? 34 : 58);
          const u = side * (29 + row * 24 + hash1(seed + 13) * 8);
          const cx = this.getRoadCenterX(s);
          const cy = this.getRoadY(s) + this.getTerrainHeightOffset(s, u) - 1.5;
          _dummy.position.set(cx + u, cy, -s);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(bw, bh, bd);
          _dummy.updateMatrix();
          inst.setMatrixAt(bPtrs[style]++, _dummy.matrix);

          if (roofPtr < this.buildingRoofs.count) {
            _dummy.position.set(cx + u, cy + bh, -s);
            _dummy.scale.set(bw * 0.72, Math.max(4, bh * 0.2), bd * 0.72);
            _dummy.updateMatrix();
            this.buildingRoofs.setMatrixAt(roofPtr++, _dummy.matrix);
          }
        }
      }
    }
    for (let i = 0; i < 4; i++) this.hideRemaining(this.buildingInsts[i], bPtrs[i]);
    this.hideRemaining(this.buildingRoofs, roofPtr);

    // 5. Distant dramatic mountains + snow caps every 52m
    let mPtr = 0;
    const mStart = Math.floor((minS - 40) / 52) * 52;
    for (let s = mStart; s <= maxS + 80 && mPtr < this.mountains.count; s += 52) {
      const idx = Math.floor(s / 52);
      for (const side of [-1, 1]) {
        if (mPtr >= this.mountains.count) break;
        if (this.track.hasCoastWater && side === 1) continue;
        const seed = idx * 37 + (side > 0 ? 15 : 0);
        const r1 = hash1(seed);
        const r2 = hash1(seed + 11);
        const r3 = hash1(seed + 23);
        const radius = 38 + r1 * 54;
        const height = 46 + r2 * 82 + (this.track.id === 'alpine' ? 24 : 0);
        const u = side * (112 + r3 * 88);
        const cx = this.getRoadCenterX(s);
        const cy = this.getRoadY(s) - 6;
        _dummy.position.set(cx + u, cy, -s);
        _dummy.rotation.set(0, r1 * Math.PI * 2, 0);
        _dummy.scale.set(radius, height, radius * (0.85 + r3 * 0.35));
        _dummy.updateMatrix();
        this.mountains.setMatrixAt(mPtr, _dummy.matrix);
        this.snowCaps.setMatrixAt(mPtr, _dummy.matrix);
        mPtr++;
      }
    }
    this.hideRemaining(this.mountains, mPtr);
    this.hideRemaining(this.snowCaps, mPtr);
  }

  private hideRemaining(inst: THREE.InstancedMesh, used: number): void {
    _dummy.position.set(0, -9999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = used; i < inst.count; i++) {
      inst.setMatrixAt(i, _dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  syncSkyToCamera(camPos: THREE.Vector3): void {
    this.skyMesh.position.copy(camPos);
    const [sx, sy, sz] = this.track.sunPosition;
    this.sunSprite.position.set(camPos.x + sx * 4.5, camPos.y + sy * 4.0, camPos.z + sz * 4.5);
    this.clouds.position.set(camPos.x * 0.25, 0, camPos.z);
  }

  addAtmosphereToScene(scene: THREE.Scene): void {
    scene.add(this.skyMesh, this.sunSprite, this.clouds, this.group, this.showroomGroup);
  }

  dispose(): void {
    this.skyTex.dispose();
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    (this.sunSprite.material as THREE.Material).dispose();
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else (m.material as THREE.Material).dispose();
      }
    });
    this.showroomGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else (m.material as THREE.Material).dispose();
      }
    });
  }
}
