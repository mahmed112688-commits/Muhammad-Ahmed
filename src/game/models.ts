import * as THREE from 'three';
import { GameTextureBundle } from './textures';
import { CarBodyStyle, CarSpec } from './types';

export interface SportsCarRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  flames: THREE.Mesh[];
  paintMat: THREE.MeshPhysicalMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export type TrafficKind = 'sedan' | 'suv' | 'van' | 'truck';

export interface TrafficRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  halfWidth: number;
  halfLength: number;
  dispose: () => void;
}

export interface StartGantryRig {
  group: THREE.Group;
  lights: THREE.MeshStandardMaterial[];
}

export interface SharedModelAssets {
  tireGeo: THREE.CylinderGeometry;
  rimGeo: THREE.CylinderGeometry;
  hubGeo: THREE.CylinderGeometry;
  caliperGeo: THREE.BoxGeometry;
  spokeGeo: THREE.BoxGeometry;
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  darkTrimMat: THREE.MeshStandardMaterial;
  carbonMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
  coinGeo: THREE.CylinderGeometry;
  coinRimGeo: THREE.TorusGeometry;
  coinMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createSharedModelAssets(textures: GameTextureBundle): SharedModelAssets {
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18);
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.295, 14);
  rimGeo.rotateZ(Math.PI / 2);

  const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.31, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const spokeGeo = new THREE.BoxGeometry(0.305, 0.42, 0.055);
  const caliperGeo = new THREE.BoxGeometry(0.18, 0.14, 0.12);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.9,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.2,
    metalness: 0.9,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x14181f,
    roughness: 0.72,
    metalness: 0.22,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.42,
    metalness: 0.45,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f6,
    roughness: 0.12,
    metalness: 0.96,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff8e1,
    emissiveIntensity: 2.2,
    roughness: 0.1,
    metalness: 0.1,
  });

  // High-gloss dark tinted automotive glass (no transmission pass for mobile & software WebGL speed)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1624,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.58,
  });

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16);
  coinGeo.rotateX(Math.PI / 2);
  const coinRimGeo = new THREE.TorusGeometry(0.42, 0.065, 8, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    metalness: 0.88,
    roughness: 0.18,
  });

  return {
    tireGeo,
    rimGeo,
    hubGeo,
    caliperGeo,
    spokeGeo,
    tireMat,
    rimMat,
    darkTrimMat,
    carbonMat,
    chromeMat,
    headlightMat,
    glassMat,
    shadowMat,
    flameOuterMat,
    flameInnerMat,
    coinGeo,
    coinRimGeo,
    coinMat,
    dispose: () => {
      tireGeo.dispose();
      rimGeo.dispose();
      hubGeo.dispose();
      caliperGeo.dispose();
      spokeGeo.dispose();
      coinGeo.dispose();
      coinRimGeo.dispose();
      tireMat.dispose();
      rimMat.dispose();
      darkTrimMat.dispose();
      carbonMat.dispose();
      chromeMat.dispose();
      headlightMat.dispose();
      glassMat.dispose();
      shadowMat.dispose();
      flameOuterMat.dispose();
      flameInnerMat.dispose();
      coinMat.dispose();
    },
  };
}

function extrudeProfile(
  pts: Array<[number, number]>,
  width: number,
  bevel = 0.05,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.7,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -width / 2);
  // Rotate so shape +X maps to world -Z (car forward nose) and depth maps to world X
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

interface BodyProfile {
  lower: Array<[number, number]>;
  cabin: Array<[number, number]>;
  width: number;
  cabinWidth: number;
  roofY: number;
  roofLen: number;
  roofZ: number;
  hoodY: number;
  wingStyle: 'low' | 'gt' | 'swan' | 'fin' | 'ducktail' | 'rally' | 'formula' | 'none';
  quadExhaust: boolean;
  openWheel?: boolean;
  wheelScaleFront?: number;
  wheelScaleRear?: number;
  wheelXOverride?: number;
  wheelZFront?: number;
  wheelZRear?: number;
  fullLightbarFront?: boolean;
  rearLouvers?: boolean;
  electricVents?: boolean;
  noseShift?: number;
  tailShift?: number;
  headlightY?: number;
  hoodSlope?: number;
}

function getBodyProfile(style: CarBodyStyle): BodyProfile {
  switch (style) {
    case 'muscle':
      return {
        lower: [
          [-2.22, 0.24],
          [2.28, 0.22],
          [2.32, 0.52],
          [2.12, 0.72],
          [0.95, 0.78],
          [-1.35, 0.8],
          [-2.18, 0.74],
          [-2.26, 0.42],
        ],
        cabin: [
          [-1.32, 0.76],
          [0.86, 0.76],
          [0.24, 1.18],
          [-0.78, 1.16],
        ],
        width: 1.94,
        cabinWidth: 1.5,
        roofY: 1.2,
        roofLen: 0.94,
        roofZ: 0.26,
        hoodY: 0.79,
        wingStyle: 'low',
        quadExhaust: true,
      };
    case 'gt':
      return {
        lower: [
          [-2.24, 0.21],
          [2.28, 0.19],
          [2.34, 0.44],
          [1.96, 0.68],
          [0.92, 0.74],
          [-1.4, 0.78],
          [-2.22, 0.74],
          [-2.28, 0.38],
        ],
        cabin: [
          [-1.25, 0.72],
          [0.88, 0.72],
          [0.2, 1.12],
          [-0.65, 1.1],
        ],
        width: 1.96,
        cabinWidth: 1.44,
        roofY: 1.14,
        roofLen: 0.78,
        roofZ: 0.22,
        hoodY: 0.75,
        wingStyle: 'gt',
        quadExhaust: false,
      };
    case 'spyder':
      return {
        lower: [
          [-2.18, 0.2],
          [2.26, 0.18],
          [2.34, 0.42],
          [1.82, 0.66],
          [0.75, 0.72],
          [-1.32, 0.76],
          [-2.18, 0.68],
          [-2.24, 0.36],
        ],
        cabin: [
          [-0.96, 0.7],
          [0.92, 0.7],
          [0.28, 1.04],
          [-0.36, 1.02],
        ],
        width: 1.92,
        cabinWidth: 1.4,
        roofY: 1.06,
        roofLen: 0.58,
        roofZ: 0.04,
        hoodY: 0.72,
        wingStyle: 'low',
        quadExhaust: true,
      };
    case 'hyper':
      return {
        lower: [
          [-2.28, 0.18],
          [2.34, 0.16],
          [2.42, 0.36],
          [1.76, 0.62],
          [0.86, 0.7],
          [-1.28, 0.76],
          [-2.22, 0.7],
          [-2.32, 0.34],
        ],
        cabin: [
          [-1.28, 0.68],
          [1.04, 0.68],
          [0.24, 1.04],
          [-0.58, 1.02],
        ],
        width: 2.02,
        cabinWidth: 1.38,
        roofY: 1.06,
        roofLen: 0.74,
        roofZ: 0.16,
        hoodY: 0.7,
        wingStyle: 'swan',
        quadExhaust: true,
      };
    case 'proto':
      return {
        lower: [
          [-2.34, 0.17],
          [2.36, 0.15],
          [2.44, 0.36],
          [1.82, 0.64],
          [0.96, 0.68],
          [-1.42, 0.72],
          [-2.32, 0.66],
          [-2.38, 0.34],
        ],
        cabin: [
          [-1.36, 0.64],
          [1.1, 0.64],
          [0.34, 1.02],
          [-0.48, 1.0],
        ],
        width: 2.04,
        cabinWidth: 1.24,
        roofY: 1.04,
        roofLen: 0.74,
        roofZ: 0.06,
        hoodY: 0.7,
        wingStyle: 'fin',
        quadExhaust: false,
      };
    case 'rally':
      return {
        lower: [
          [-2.04, 0.28],
          [2.12, 0.26],
          [2.18, 0.56],
          [1.98, 0.78],
          [0.88, 0.84],
          [-1.58, 0.86],
          [-2.02, 0.8],
          [-2.08, 0.44],
        ],
        cabin: [
          [-1.52, 0.82],
          [0.82, 0.82],
          [0.34, 1.32],
          [-1.12, 1.3],
        ],
        width: 1.94,
        cabinWidth: 1.56,
        roofY: 1.335,
        roofLen: 1.32,
        roofZ: 0.36,
        hoodY: 0.865,
        wingStyle: 'rally',
        quadExhaust: false,
        wheelScaleFront: 1.08,
        wheelScaleRear: 1.08,
        noseShift: 0.08,
        tailShift: -0.14,
      };
    case 'retro':
      return {
        lower: [
          [-2.24, 0.2],
          [2.28, 0.18],
          [2.38, 0.34],
          [1.82, 0.62],
          [0.72, 0.72],
          [-1.5, 0.78],
          [-2.22, 0.76],
          [-2.28, 0.38],
        ],
        cabin: [
          [-1.18, 0.72],
          [0.98, 0.7],
          [0.14, 1.04],
          [-0.64, 1.04],
        ],
        width: 2.04,
        cabinWidth: 1.46,
        roofY: 1.06,
        roofLen: 0.74,
        roofZ: 0.22,
        hoodY: 0.71,
        wingStyle: 'gt',
        quadExhaust: true,
        rearLouvers: true,
        tailShift: 0.04,
        headlightY: 0.42,
      };
    case 'cyber':
      return {
        lower: [
          [-2.28, 0.19],
          [2.32, 0.17],
          [2.4, 0.4],
          [1.92, 0.68],
          [0.76, 0.78],
          [-1.72, 0.84],
          [-2.24, 0.74],
          [-2.32, 0.38],
        ],
        cabin: [
          [-1.62, 0.78],
          [1.06, 0.74],
          [0.08, 1.12],
          [-0.98, 1.08],
        ],
        width: 1.98,
        cabinWidth: 1.5,
        roofY: 1.13,
        roofLen: 1.04,
        roofZ: 0.4,
        hoodY: 0.78,
        wingStyle: 'ducktail',
        quadExhaust: false,
        fullLightbarFront: true,
        electricVents: true,
        noseShift: -0.04,
        tailShift: 0.07,
      };
    case 'formula':
      return {
        lower: [
          [-2.38, 0.16],
          [2.52, 0.14],
          [2.6, 0.26],
          [1.45, 0.48],
          [0.45, 0.62],
          [-1.45, 0.68],
          [-2.36, 0.56],
          [-2.42, 0.28],
        ],
        cabin: [
          [-0.92, 0.62],
          [0.32, 0.58],
          [-0.18, 0.96],
          [-0.78, 0.96],
        ],
        width: 0.96,
        cabinWidth: 0.62,
        roofY: 0.98,
        roofLen: 0.38,
        roofZ: 0.48,
        hoodY: 0.535,
        hoodSlope: -0.17,
        wingStyle: 'formula',
        quadExhaust: false,
        openWheel: true,
        wheelScaleFront: 1.04,
        wheelScaleRear: 1.16,
        wheelXOverride: 1.04,
        wheelZFront: -1.62,
        wheelZRear: 1.44,
      };
    case 'coupe':
    default:
      return {
        lower: [
          [-2.18, 0.22],
          [2.22, 0.2],
          [2.28, 0.45],
          [1.92, 0.68],
          [0.92, 0.74],
          [-1.36, 0.78],
          [-2.16, 0.72],
          [-2.22, 0.38],
        ],
        cabin: [
          [-1.24, 0.72],
          [0.86, 0.72],
          [0.18, 1.14],
          [-0.72, 1.11],
        ],
        width: 1.9,
        cabinWidth: 1.44,
        roofY: 1.155,
        roofLen: 0.82,
        roofZ: 0.25,
        hoodY: 0.75,
        wingStyle: 'low',
        quadExhaust: false,
      };
  }
}

function buildWheel(
  shared: SharedModelAssets,
  caliperMat: THREE.MeshStandardMaterial | null,
  scale = 1,
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(shared.tireGeo, shared.tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(shared.rimGeo, shared.darkTrimMat);
  wheel.add(rim);

  // 3 crossed metallic spokes (6-spoke sport alloy)
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(shared.spokeGeo, shared.rimMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wheel.add(spoke);
  }

  const hub = new THREE.Mesh(shared.hubGeo, shared.chromeMat);
  wheel.add(hub);

  if (caliperMat) {
    const cal = new THREE.Mesh(shared.caliperGeo, caliperMat);
    cal.position.set(0, 0.08, -0.14);
    wheel.add(cal);
  }

  if (scale !== 1) wheel.scale.setScalar(scale);
  return wheel;
}

export function buildSportsCar(
  spec: CarSpec,
  paintHex: string,
  shared: SharedModelAssets,
): SportsCarRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const ownGeos: THREE.BufferGeometry[] = [];
  const ownMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownMats.push(m);
    return m;
  };

  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paintHex),
      metalness: 0.62,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.accentColor),
      metalness: 0.45,
      roughness: 0.3,
    }),
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.caliperColor),
      metalness: 0.35,
      roughness: 0.35,
    }),
  );

  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff1e1e,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.1,
    }),
  );

  const profile = getBodyProfile(spec.bodyStyle);

  // 1. Sculpted lower chassis
  const lowerGeo = trackGeo(extrudeProfile(profile.lower, profile.width, 0.06));
  const lowerMesh = new THREE.Mesh(lowerGeo, paintMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  bodyPivot.add(lowerMesh);

  // 2. Front aerodynamic carbon splitter (or wide formula front wing)
  if (profile.openWheel) {
    const fWingMain = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.34, 0.055, 0.48)),
      shared.carbonMat,
    );
    fWingMain.position.set(0, 0.2, -2.42);
    fWingMain.castShadow = true;
    bodyPivot.add(fWingMain);

    const fWingFlap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.26, 0.045, 0.22)),
      paintMat,
    );
    fWingFlap.position.set(0, 0.27, -2.26);
    fWingFlap.rotation.x = -0.22;
    bodyPivot.add(fWingFlap);

    const fEpGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.26, 0.54));
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(fEpGeo, accentMat);
      ep.position.set(side * 1.16, 0.28, -2.4);
      bodyPivot.add(ep);
    }

    // Sculpted twin sidepods & floor tray
    const floor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.74, 0.05, 2.35)),
      shared.carbonMat,
    );
    floor.position.set(0, 0.16, 0.18);
    bodyPivot.add(floor);

    const podGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.36, 1.56));
    const podInGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.26, 0.08));
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, paintMat);
      pod.position.set(side * 0.66, 0.38, 0.22);
      pod.castShadow = true;
      bodyPivot.add(pod);
      const podIn = new THREE.Mesh(podInGeo, shared.darkTrimMat);
      podIn.position.set(side * 0.66, 0.4, -0.57);
      bodyPivot.add(podIn);
    }

    // Driver helmet + protective halo arc
    const helmet = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.19, 12, 10)),
      accentMat,
    );
    helmet.position.set(0, 0.78, 0.06);
    bodyPivot.add(helmet);

    const halo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.34, 0.036, 8, 18, Math.PI)),
      shared.carbonMat,
    );
    halo.rotation.x = Math.PI / 2 + 0.15;
    halo.rotation.z = Math.PI;
    halo.position.set(0, 0.86, 0.18);
    bodyPivot.add(halo);

    // Tall airbox camera T-pod
    const airbox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.22, 0.54)),
      paintMat,
    );
    airbox.position.set(0, 1.0, 0.52);
    bodyPivot.add(airbox);
    const tCam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.08)),
      shared.darkTrimMat,
    );
    tCam.position.set(0, 1.16, 0.52);
    bodyPivot.add(tCam);
  } else {
    const splitterGeo = trackGeo(new THREE.BoxGeometry(profile.width + 0.18, 0.06, 0.44));
    const splitter = new THREE.Mesh(splitterGeo, shared.carbonMat);
    splitter.position.set(0, 0.17, -2.24 + (profile.noseShift ?? 0));
    splitter.castShadow = true;
    bodyPivot.add(splitter);
  }

  // 3. Rear diffuser & lower valence
  const tailShift = profile.tailShift ?? 0;
  const diffW = profile.openWheel ? 1.18 : profile.width + 0.08;
  const diffGeo = trackGeo(new THREE.BoxGeometry(diffW, 0.18, 0.32));
  const diffuser = new THREE.Mesh(diffGeo, shared.carbonMat);
  diffuser.position.set(0, 0.24, 2.2 + tailShift);
  bodyPivot.add(diffuser);

  // Diffuser fins
  const finGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.16, 0.24));
  const finXs = profile.openWheel ? [-0.36, -0.12, 0.12, 0.36] : [-0.52, -0.18, 0.18, 0.52];
  for (const fx of finXs) {
    const fin = new THREE.Mesh(finGeo, shared.darkTrimMat);
    fin.position.set(fx, 0.21, 2.3 + tailShift);
    bodyPivot.add(fin);
  }

  // 4. Side skirts, aerodynamic intake accents & optional widebody fender flares
  if (!profile.openWheel) {
    const skirtGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.11, 2.15));
    const intakeGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.26, 0.68));
    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(skirtGeo, shared.carbonMat);
      skirt.position.set(side * (profile.width / 2 + 0.04), 0.2, 0);
      bodyPivot.add(skirt);

      const intake = new THREE.Mesh(intakeGeo, shared.darkTrimMat);
      intake.position.set(side * (profile.width / 2 + 0.03), 0.5, 0.52);
      bodyPivot.add(intake);
    }

    if (spec.widebody) {
      const flareGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.34, 0.86));
      for (const side of [-1, 1]) {
        for (const fz of [-1.42, 1.38]) {
          const flare = new THREE.Mesh(flareGeo, shared.carbonMat);
          flare.position.set(side * (profile.width / 2 + 0.08), 0.44, fz);
          bodyPivot.add(flare);
        }
      }
    }
  }

  // 5. Sculpted tinted greenhouse canopy
  const cabinGeo = trackGeo(extrudeProfile(profile.cabin, profile.cabinWidth, 0.05));
  const cabinMesh = new THREE.Mesh(cabinGeo, shared.glassMat);
  cabinMesh.castShadow = true;
  bodyPivot.add(cabinMesh);

  // Painted roof cap panel sitting flush on top of cabin
  const roofGeo = trackGeo(new THREE.BoxGeometry(profile.cabinWidth - 0.16, 0.045, profile.roofLen));
  const roof = new THREE.Mesh(roofGeo, paintMat);
  roof.position.set(0, profile.roofY, profile.roofZ);
  bodyPivot.add(roof);

  // Optional roof intake scoop (rally / GT3)
  if (spec.roofScoop) {
    const scoop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.38, 0.13, 0.46)),
      shared.carbonMat,
    );
    scoop.position.set(0, profile.roofY + 0.08, profile.roofZ - 0.12);
    bodyPivot.add(scoop);
  }

  // Optional interceptor patrol roof lightbar
  if (spec.lightbar) {
    const barBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.06, 0.07, 0.24)),
      shared.darkTrimMat,
    );
    barBase.position.set(0, profile.roofY + 0.05, profile.roofZ - 0.04);
    bodyPivot.add(barBase);
    const redLamp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.2)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xff2a2a,
          emissive: 0xef4444,
          emissiveIntensity: 2.6,
          roughness: 0.15,
        }),
      ),
    );
    redLamp.position.set(-0.28, profile.roofY + 0.1, profile.roofZ - 0.04);
    bodyPivot.add(redLamp);
    const blueLamp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.2)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x3b82f6,
          emissive: 0x2563eb,
          emissiveIntensity: 2.6,
          roughness: 0.15,
        }),
      ),
    );
    blueLamp.position.set(0.28, profile.roofY + 0.1, profile.roofZ - 0.04);
    bodyPivot.add(blueLamp);
  }

  // Optional classic retro rear engine louver slats
  if (profile.rearLouvers) {
    const slatGeo = trackGeo(new THREE.BoxGeometry(profile.cabinWidth - 0.14, 0.035, 0.12));
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(slatGeo, shared.darkTrimMat);
      slat.position.set(0, 0.94 - i * 0.045, 0.88 + i * 0.2);
      slat.rotation.x = 0.26;
      bodyPivot.add(slat);
    }
  }

  // 6. Racing stripe & hood vent accent (pitched down toward front nose to match beveled hood)
  const stripeStyle = spec.stripeStyle ?? 'single';
  const hoodSlope = profile.hoodSlope ?? -0.06;
  if (stripeStyle === 'single') {
    const stripeGeo = trackGeo(
      new THREE.BoxGeometry(profile.openWheel ? 0.18 : 0.28, 0.025, 1.08),
    );
    const hoodStripe = new THREE.Mesh(stripeGeo, accentMat);
    hoodStripe.position.set(0, profile.hoodY, -1.4);
    hoodStripe.rotation.x = hoodSlope;
    bodyPivot.add(hoodStripe);
  } else if (stripeStyle === 'twin') {
    const stripeGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.025, 1.12));
    for (const sx of [-0.15, 0.15]) {
      const hs = new THREE.Mesh(stripeGeo, accentMat);
      hs.position.set(sx, profile.hoodY, -1.4);
      hs.rotation.x = hoodSlope;
      bodyPivot.add(hs);
    }
  }

  if (!profile.openWheel) {
    const ventGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.036, 0.38));
    const hoodVent = new THREE.Mesh(ventGeo, shared.darkTrimMat);
    hoodVent.position.set(0, profile.hoodY + 0.008, -1.24);
    hoodVent.rotation.x = -0.05;
    bodyPivot.add(hoodVent);
  }

  // 7. Side mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.1, 0.14));
  const mirrorX = profile.openWheel ? 0.56 : profile.width / 2 + 0.06;
  const mirrorY = profile.openWheel ? 0.68 : 0.84;
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(side * mirrorX, mirrorY, -0.58);
    bodyPivot.add(mirror);
  }

  // 8. Front grille, LED headlights & optional rally quad light pod
  if (!profile.openWheel) {
    const noseShift = profile.noseShift ?? 0;
    const grilleGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.18, 0.08));
    const grille = new THREE.Mesh(grilleGeo, shared.darkTrimMat);
    grille.position.set(0, 0.34, -2.32 + noseShift);
    bodyPivot.add(grille);

    if (profile.fullLightbarFront) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(profile.width - 0.16, 0.075, 0.1)),
        shared.headlightMat,
      );
      bar.position.set(0, 0.48, -2.28 + noseShift);
      bodyPivot.add(bar);
    } else {
      const hlGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.12));
      const hlY = profile.headlightY ?? 0.52;
      for (const side of [-1, 1]) {
        const hl = new THREE.Mesh(hlGeo, shared.headlightMat);
        hl.position.set(side * (profile.width / 2 - 0.28), hlY, -2.26 + noseShift);
        hl.rotation.y = side * -0.18;
        bodyPivot.add(hl);
      }
    }

    if (spec.rallyLights) {
      const podBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.06, 0.12, 0.16)),
        shared.darkTrimMat,
      );
      podBar.position.set(0, 0.68, -2.14);
      bodyPivot.add(podBar);
      const lampGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.105, 0.1, 12));
      lampGeo.rotateX(Math.PI / 2);
      for (const lx of [-0.36, -0.12, 0.12, 0.36]) {
        const lamp = new THREE.Mesh(lampGeo, shared.headlightMat);
        lamp.position.set(lx, 0.72, -2.22);
        bodyPivot.add(lamp);
      }
    }
  }

  // 9. Rear taillight bar (glows brighter on brake)
  const tailW = profile.openWheel ? 0.54 : profile.width - 0.08;
  const tailBgGeo = trackGeo(new THREE.BoxGeometry(tailW, 0.17, 0.08));
  const tailBg = new THREE.Mesh(tailBgGeo, shared.darkTrimMat);
  tailBg.position.set(0, 0.54, (profile.openWheel ? 2.38 : 2.24) + tailShift);
  bodyPivot.add(tailBg);

  const tailBarGeo = trackGeo(new THREE.BoxGeometry(Math.max(0.28, tailW - 0.12), 0.085, 0.09));
  const tailBar = new THREE.Mesh(tailBarGeo, brakeLightMat);
  tailBar.position.set(0, 0.54, (profile.openWheel ? 2.4 : 2.26) + tailShift);
  bodyPivot.add(tailBar);

  // 10. Rear aerodynamic spoiler / wing (distinct per bodyStyle, downforce pitch)
  const wingStyle = spec.wingOverride ?? profile.wingStyle;
  if (wingStyle === 'low') {
    const blade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(profile.width + 0.02, 0.055, 0.24)),
      shared.carbonMat,
    );
    blade.position.set(0, 0.88, 2.1);
    blade.rotation.x = -0.14;
    blade.castShadow = true;
    bodyPivot.add(blade);
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.12, 0.16));
    for (const sx of [-0.55, 0.55]) {
      const s = new THREE.Mesh(strutGeo, shared.darkTrimMat);
      s.position.set(sx, 0.8, 2.08);
      bodyPivot.add(s);
    }
  } else if (wingStyle === 'ducktail') {
    const lip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(profile.width + 0.04, 0.14, 0.22)),
      paintMat,
    );
    lip.position.set(0, 0.86, 2.14);
    lip.rotation.x = -0.32;
    lip.castShadow = true;
    bodyPivot.add(lip);
  } else if (wingStyle === 'rally') {
    const topBlade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(profile.width - 0.16, 0.065, 0.34)),
      paintMat,
    );
    topBlade.position.set(0, 1.38, 1.9);
    topBlade.rotation.x = -0.18;
    topBlade.castShadow = true;
    bodyPivot.add(topBlade);
    const sideGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.56, 0.42));
    for (const sx of [-1, 1]) {
      const sp = new THREE.Mesh(sideGeo, shared.carbonMat);
      sp.position.set(sx * (profile.width / 2 - 0.16), 1.12, 1.88);
      bodyPivot.add(sp);
    }
  } else if (wingStyle === 'formula') {
    const fRear = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.56, 0.06, 0.38)),
      shared.carbonMat,
    );
    fRear.position.set(0, 1.06, 2.34);
    fRear.rotation.x = -0.2;
    fRear.castShadow = true;
    bodyPivot.add(fRear);
    const drs = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 0.045, 0.22)),
      paintMat,
    );
    drs.position.set(0, 1.18, 2.42);
    drs.rotation.x = -0.28;
    bodyPivot.add(drs);
    const epGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.56, 0.46));
    for (const sx of [-1, 1]) {
      const ep = new THREE.Mesh(epGeo, paintMat);
      ep.position.set(sx * 0.78, 0.94, 2.36);
      bodyPivot.add(ep);
    }
    const pylon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.07, 0.48, 0.22)),
      shared.darkTrimMat,
    );
    pylon.position.set(0, 0.82, 2.28);
    bodyPivot.add(pylon);
  } else if (wingStyle === 'gt' || wingStyle === 'swan') {
    const h = wingStyle === 'swan' ? 1.08 : 1.01;
    const blade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(profile.width + 0.24, 0.06, 0.32)),
      shared.carbonMat,
    );
    blade.position.set(0, h, 2.14);
    blade.rotation.x = -0.16;
    blade.castShadow = true;
    bodyPivot.add(blade);

    const endplateGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.22, 0.36));
    for (const sx of [-1, 1]) {
      const ep = new THREE.Mesh(endplateGeo, paintMat);
      ep.position.set(sx * (profile.width / 2 + 0.12), h - 0.02, 2.14);
      bodyPivot.add(ep);
    }
    const strutGeo = trackGeo(new THREE.BoxGeometry(0.06, h - 0.72, 0.16));
    for (const sx of [-0.52, 0.52]) {
      const s = new THREE.Mesh(strutGeo, shared.darkTrimMat);
      s.position.set(sx, 0.72 + (h - 0.72) / 2, 2.1);
      bodyPivot.add(s);
    }
  } else if (wingStyle === 'fin') {
    // Le Mans shark fin + wide rear wing
    const shark = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.34, 1.38)),
      accentMat,
    );
    shark.position.set(0, 0.92, 1.32);
    bodyPivot.add(shark);

    const blade = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(profile.width + 0.18, 0.065, 0.34)),
      shared.carbonMat,
    );
    blade.position.set(0, 1.06, 2.18);
    blade.rotation.x = -0.15;
    bodyPivot.add(blade);

    const endplateGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.32, 0.38));
    for (const sx of [-1, 1]) {
      const ep = new THREE.Mesh(endplateGeo, paintMat);
      ep.position.set(sx * (profile.width / 2 + 0.09), 0.96, 2.18);
      bodyPivot.add(ep);
    }
  }

  // 11. Exhaust pipes / electric thrusters & animated nitro flame cones
  const flames: THREE.Mesh[] = [];
  const pipeGeo = trackGeo(
    profile.electricVents
      ? new THREE.BoxGeometry(0.28, 0.1, 0.18)
      : new THREE.CylinderGeometry(0.065, 0.072, 0.24, 10).rotateX(Math.PI / 2),
  );
  const flameOuterGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.95, 10, 1, true));
  flameOuterGeo.rotateX(Math.PI / 2);
  flameOuterGeo.translate(0, 0, 0.47);
  const flameInnerGeo = trackGeo(new THREE.ConeGeometry(0.06, 0.62, 8, 1, true));
  flameInnerGeo.rotateX(Math.PI / 2);
  flameInnerGeo.translate(0, 0, 0.31);

  const exhaustXs = profile.openWheel
    ? [0]
    : profile.quadExhaust
      ? [-0.62, -0.44, 0.44, 0.62]
      : [-0.42, 0.42];
  const exhaustZ = (profile.openWheel ? 2.42 : 2.34) + tailShift;
  for (const ex of exhaustXs) {
    const pipe = new THREE.Mesh(pipeGeo, shared.chromeMat);
    pipe.position.set(ex, 0.28, exhaustZ);
    bodyPivot.add(pipe);

    const outer = new THREE.Mesh(flameOuterGeo, shared.flameOuterMat);
    outer.position.set(ex, 0.28, exhaustZ + 0.08);
    outer.visible = false;
    bodyPivot.add(outer);
    flames.push(outer);

    const inner = new THREE.Mesh(flameInnerGeo, shared.flameInnerMat);
    inner.position.set(ex, 0.28, exhaustZ + 0.08);
    inner.visible = false;
    bodyPivot.add(inner);
    flames.push(inner);
  }

  // 12. 4 multi-part wheels (front steer pivots + spin; open-wheel wishbones for formula)
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const wheelX = profile.wheelXOverride ?? profile.width / 2 + 0.01;
  const wzF = profile.wheelZFront ?? -1.42;
  const wzR = profile.wheelZRear ?? 1.38;
  const wsF = profile.wheelScaleFront ?? 1;
  const wsR = profile.wheelScaleRear ?? 1.05;
  const wheelPositions: Array<[number, number, boolean]> = [
    [-wheelX, wzF, true],
    [wheelX, wzF, true],
    [-wheelX, wzR, false],
    [wheelX, wzR, false],
  ];

  if (profile.openWheel) {
    const armGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.08));
    for (const side of [-1, 1]) {
      for (const az of [wzF, wzR]) {
        for (const ay of [0.28, 0.44]) {
          const arm = new THREE.Mesh(armGeo, shared.carbonMat);
          arm.position.set(side * 0.66, ay, az);
          bodyPivot.add(arm);
        }
      }
    }
  }

  for (const [wx, wz, isFront] of wheelPositions) {
    const scale = isFront ? wsF : wsR;
    const wheel = buildWheel(shared, null, scale);
    wheels.push(wheel);
    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, 0.36 * scale, wz);
      steerPivot.add(wheel);
      // Keep brake caliper stationary inside the steered hub while tire spins
      const cal = new THREE.Mesh(shared.caliperGeo, caliperMat);
      cal.position.set(0, 0.08, -0.14);
      steerPivot.add(cal);
      group.add(steerPivot);
      frontSteerPivots.push(steerPivot);
    } else {
      wheel.position.set(wx, 0.36 * scale, wz);
      group.add(wheel);
    }
  }

  // 13. Soft radial contact shadow flush on road
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(Math.max(profile.width, wheelX * 2) + 0.95, 5.4));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, shared.shadowMat);
  shadow.position.y = 0.03;
  group.add(shadow);

  return {
    group,
    bodyPivot,
    wheels,
    frontSteerPivots,
    flames,
    paintMat,
    brakeLightMat,
    dispose: () => {
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
    },
  };
}

export function buildTrafficVehicle(
  kind: TrafficKind,
  colorHex: string,
  shared: SharedModelAssets,
): TrafficRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const ownGeos: THREE.BufferGeometry[] = [];
  const ownMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownMats.push(m);
    return m;
  };

  const paintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      metalness: kind === 'truck' ? 0.25 : 0.42,
      roughness: kind === 'truck' ? 0.48 : 0.34,
    }),
  );
  const tailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xb91c1c,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    }),
  );

  let width = 1.92;
  let length = 4.4;
  let wheelScale = 0.96;
  let wheelZFront = -1.36;
  let wheelZRear = 1.36;

  if (kind === 'sedan') {
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.58, 4.35)), paintMat);
    body.position.y = 0.56;
    body.castShadow = true;
    group.add(body);
    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 0.52, 2.2)), paintMat);
    cabin.position.set(0, 1.08, 0.08);
    cabin.castShadow = true;
    group.add(cabin);
    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.36, 1.96)), shared.glassMat);
    glass.position.set(0, 1.08, 0.08);
    group.add(glass);
  } else if (kind === 'suv') {
    width = 2.02;
    length = 4.65;
    wheelScale = 1.1;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.68, 4.6)), paintMat);
    body.position.y = 0.66;
    body.castShadow = true;
    group.add(body);
    const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.84, 0.68, 2.95)), paintMat);
    cabin.position.set(0, 1.32, 0.36);
    cabin.castShadow = true;
    group.add(cabin);
    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.44, 2.7)), shared.glassMat);
    glass.position.set(0, 1.32, 0.36);
    group.add(glass);
    // Roof rails
    const railGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.07, 2.5));
    for (const rx of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(railGeo, shared.darkTrimMat);
      rail.position.set(rx, 1.7, 0.4);
      group.add(rail);
    }
  } else if (kind === 'van') {
    width = 2.08;
    length = 5.1;
    wheelScale = 1.04;
    wheelZFront = -1.6;
    wheelZRear = 1.56;
    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.06, 1.48, 5.05)), paintMat);
    hull.position.y = 1.06;
    hull.castShadow = true;
    group.add(hull);
    const windshield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.88, 0.56, 1.2)),
      shared.glassMat,
    );
    windshield.position.set(0, 1.4, -1.94);
    group.add(windshield);
  } else {
    // Cargo box truck
    width = 2.38;
    length = 7.2;
    wheelScale = 1.26;
    wheelZFront = -2.42;
    wheelZRear = 2.15;
    const cargoMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe8edf2,
        roughness: 0.55,
        metalness: 0.12,
      }),
    );
    const cargo = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 2.32, 5.1)), cargoMat);
    cargo.position.set(0, 1.78, 0.96);
    cargo.castShadow = true;
    group.add(cargo);
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.41, 0.34, 4.9)), paintMat);
    stripe.position.set(0, 1.72, 0.96);
    group.add(stripe);
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.76, 1.78)), paintMat);
    cab.position.set(0, 1.38, -2.56);
    cab.castShadow = true;
    group.add(cab);
    const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.02, 0.68, 0.2)), shared.glassMat);
    ws.position.set(0, 1.74, -3.4);
    group.add(ws);
  }

  // Bumpers
  const bumperGeo = trackGeo(new THREE.BoxGeometry(width + 0.06, 0.2, 0.2));
  const fBump = new THREE.Mesh(bumperGeo, shared.darkTrimMat);
  fBump.position.set(0, 0.34, -length / 2);
  group.add(fBump);
  const rBump = new THREE.Mesh(bumperGeo, shared.darkTrimMat);
  rBump.position.set(0, 0.34, length / 2);
  group.add(rBump);

  // Lights
  const lightGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.16, 0.08));
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(lightGeo, shared.headlightMat);
    hl.position.set(sx * (width / 2 - 0.3), 0.62, -length / 2 - 0.02);
    group.add(hl);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(sx * (width / 2 - 0.3), kind === 'truck' ? 0.8 : 0.66, length / 2 + 0.02);
    group.add(tl);
  }

  // 4 wheels
  const wy = 0.36 * wheelScale;
  for (const [wx, wz] of [
    [-width / 2, wheelZFront],
    [width / 2, wheelZFront],
    [-width / 2, wheelZRear],
    [width / 2, wheelZRear],
  ]) {
    const w = buildWheel(shared, null, wheelScale);
    w.position.set(wx, wy, wz);
    group.add(w);
    wheels.push(w);
  }

  const shadowGeo = trackGeo(new THREE.PlaneGeometry(width + 0.8, length + 0.8));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, shared.shadowMat);
  shadow.position.y = 0.03;
  group.add(shadow);

  return {
    group,
    wheels,
    halfWidth: width * 0.48,
    halfLength: length * 0.48,
    dispose: () => {
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
    },
  };
}

export function buildRoadObstacle(
  kind: 'barrier' | 'cones',
  textures: GameTextureBundle,
  shared: SharedModelAssets,
): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'barrier') {
    const boardMat = new THREE.MeshStandardMaterial({
      map: textures.hazardMap,
      roughness: 0.45,
      metalness: 0.1,
    });
    const topBoard = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.46, 0.16), boardMat);
    topBoard.position.y = 0.82;
    topBoard.castShadow = true;
    group.add(topBoard);

    const lowBoard = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.24, 0.12), boardMat);
    lowBoard.position.y = 0.36;
    group.add(lowBoard);

    const legGeo = new THREE.BoxGeometry(0.12, 1.05, 0.48);
    for (const lx of [-0.92, 0.92]) {
      const leg = new THREE.Mesh(legGeo, shared.darkTrimMat);
      leg.position.set(lx, 0.52, 0);
      leg.castShadow = true;
      group.add(leg);
    }

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    for (const bx of [-0.72, 0.72]) {
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 10), beaconMat);
      beacon.position.set(bx, 1.12, 0);
      group.add(beacon);
    }
  } else {
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.42,
      metalness: 0.05,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffffff,
      emissiveIntensity: 0.18,
      roughness: 0.3,
    });
    const coneOffsets: Array<[number, number]> = [
      [-0.78, 0.16],
      [0, -0.22],
      [0.78, 0.16],
    ];
    for (const [cx, cz] of coneOffsets) {
      const cGroup = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), shared.darkTrimMat);
      base.position.y = 0.03;
      cGroup.add(base);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 12), orangeMat);
      cone.position.y = 0.44;
      cone.castShadow = true;
      cGroup.add(cone);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.16, 12), whiteMat);
      band.position.y = 0.52;
      cGroup.add(band);
      cGroup.position.set(cx, 0, cz);
      group.add(cGroup);
    }
  }

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1), shared.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);
  return group;
}

export function buildGantry(
  bannerTex: THREE.CanvasTexture,
  withStartLights: boolean,
  shared: SharedModelAssets,
): StartGantryRig {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.72,
    roughness: 0.3,
  });
  const span = 18.8;
  const height = 7.4;

  // Twin side pillars + concrete footings
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.62, height, 0.62), steelMat);
    pillar.position.set(sx * (span / 2), height / 2, 0);
    pillar.castShadow = true;
    group.add(pillar);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.2), shared.darkTrimMat);
    base.position.set(sx * (span / 2), 0.45, 0);
    group.add(base);
  }

  // Overhead truss beam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 0.46, 0.56), shared.darkTrimMat);
  beam.position.set(0, height - 0.1, 0);
  group.add(beam);

  // Banner board (visible from both approaches)
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.35,
    metalness: 0.12,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(16.6, 2.35, 0.34), [
    shared.darkTrimMat,
    shared.darkTrimMat,
    shared.darkTrimMat,
    shared.darkTrimMat,
    bannerMat,
    bannerMat,
  ]);
  board.position.set(0, height - 1.35, 0);
  board.castShadow = true;
  group.add(board);

  const lights: THREE.MeshStandardMaterial[] = [];
  if (withStartLights) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.86, 0.38), shared.darkTrimMat);
    box.position.set(0, height - 2.95, 0.18);
    group.add(box);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.2,
      });
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), mat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(-1.35 + i * 0.9, height - 2.95, 0.38);
      group.add(lamp);
      lights.push(mat);
    }
  }

  return { group, lights };
}
