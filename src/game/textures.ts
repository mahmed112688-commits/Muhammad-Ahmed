import * as THREE from 'three';

export interface GameTextureBundle {
  roadMap: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  buildingMaps: THREE.CanvasTexture[];
  buildingEmissives: THREE.CanvasTexture[];
  startBanner: THREE.CanvasTexture;
  finishBanner: THREE.CanvasTexture;
  signBanners: THREE.CanvasTexture[];
  hazardMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  turntableMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createSkyTexture(top: string, mid: string, horizon: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(32, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, top);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(0.5, horizon);
  grad.addColorStop(0.62, horizon);
  grad.addColorStop(1.0, top);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoadTextures(maxAniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const w = 512;
  const h = 1024;
  const [cColor, ctx] = makeCanvas(w, h);
  const [cRough, rCtx] = makeCanvas(w, h);
  const rand = seededRand(4207);

  // Rich charcoal-slate asphalt base
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#c8c8c8'; // ~0.78 roughness
  rCtx.fillRect(0, 0, w, h);

  // Subtle aggregate mineral speckles
  for (let i = 0; i < 28000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 32 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
    if ((i & 3) === 0) {
      const rv = 175 + Math.floor(rand() * 65);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  // Slight darker shoulder margins (0..0.05 and 0.95..1.0)
  ctx.fillStyle = 'rgba(18, 21, 26, 0.42)';
  ctx.fillRect(0, 0, w * 0.048, h);
  ctx.fillRect(w * 0.952, 0, w * 0.048, h);

  // Subtle worn longitudinal tire tracks across the 4 racing lanes
  const laneFractions = [0.1625, 0.3875, 0.6125, 0.8375];
  for (const lf of laneFractions) {
    const lx = lf * w;
    for (const offset of [-22, 22]) {
      const grad = ctx.createLinearGradient(lx + offset - 14, 0, lx + offset + 14, 0);
      grad.addColorStop(0, 'rgba(18, 20, 24, 0)');
      grad.addColorStop(0.5, 'rgba(18, 20, 24, 0.34)');
      grad.addColorStop(1, 'rgba(18, 20, 24, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(lx + offset - 14, 0, 28, h);

      // Slightly smoother (glossier) tire-polished tracks
      rCtx.fillStyle = 'rgba(135, 135, 135, 0.25)';
      rCtx.fillRect(lx + offset - 10, 0, 20, h);
    }
  }

  // Crisp solid white outer lane edge lines
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(w * 0.048, 0, 8, h);
  ctx.fillRect(w * 0.952 - 8, 0, 8, h);
  // Subtle amber inner accent stripe inside shoulder
  ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.fillRect(w * 0.032, 0, 4, h);
  ctx.fillRect(w * 0.968 - 4, 0, 4, h);

  // 3 dashed lane dividers between the 4 lanes
  const dividers = [0.275, 0.5, 0.725];
  for (let d = 0; d < dividers.length; d++) {
    const dx = dividers[d] * w;
    const isCenter = d === 1;
    ctx.fillStyle = isCenter ? '#fbbf24' : '#e2e8f0';
    for (let y = 24; y < h; y += 128) {
      if (isCenter) {
        ctx.fillRect(dx - 6, y, 4, 72);
        ctx.fillRect(dx + 2, y, 4, 72);
      } else {
        ctx.fillRect(dx - 3, y, 6, 66);
      }
      rCtx.fillStyle = '#909090';
      rCtx.fillRect(dx - 4, y, 8, 68);
    }
  }

  const colorTex = new THREE.CanvasTexture(cColor);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.ClampToEdgeWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.anisotropy = maxAniso;

  const roughTex = new THREE.CanvasTexture(cRough);
  roughTex.wrapS = THREE.ClampToEdgeWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.anisotropy = maxAniso;

  return [colorTex, roughTex];
}

function createCurbTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 256);
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? '#dc2626' : '#f1f5f9';
    ctx.fillRect(0, y, 64, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, y, 8, 64);
    ctx.fillRect(56, y, 8, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const rand = seededRand(9911);
  // Neutral bright mottled texture (tinted by vertexColors)
  ctx.fillStyle = '#e8ece6';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 195 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgb(${v - 4},${v + 2},${v - 8})`;
    ctx.fillRect(x, y, 3, 5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBuildingFacade(
  seed: number,
  wallColor: string,
  glassDark: string,
  glassLight: string,
  litWarm: string,
  cols: number,
  rows: number,
  maxAniso: number,
): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const w = 256;
  const h = 512;
  const [cCol, ctx] = makeCanvas(w, h);
  const [cEm, eCtx] = makeCanvas(w, h);
  const rand = seededRand(seed);

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Subtle vertical architectural fins
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < cols; i++) {
    ctx.fillRect((i * w) / cols, 0, 3, h);
  }

  const padX = Math.max(4, Math.floor(w / cols) * 0.2);
  const padY = Math.max(5, Math.floor(h / rows) * 0.24);
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    const floorLitBias = rand() < 0.3 ? 0.55 : 0.16;
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + padX * 0.5;
      const wy = r * cellH + padY * 0.5;
      const ww = cellW - padX;
      const wh = cellH - padY;

      // Sky reflection gradient on pane
      const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      g.addColorStop(0, glassLight);
      g.addColorStop(1, glassDark);
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, ww, wh);

      // Randomly lit windows (especially rich on Sunset track)
      if (rand() < floorLitBias && r > 0 && r < rows - 1) {
        const bright = 0.55 + rand() * 0.45;
        ctx.fillStyle = litWarm;
        ctx.globalAlpha = bright * 0.55;
        ctx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        ctx.globalAlpha = 1;

        eCtx.fillStyle = litWarm;
        eCtx.globalAlpha = bright;
        eCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        eCtx.globalAlpha = 1;
      }
    }
    // Horizontal floor slab shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, (r + 1) * cellH - 2, w, 2);
  }

  // Dark ground-floor lobby strip
  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, h - cellH * 1.4, w, cellH * 1.4);

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const em = new THREE.CanvasTexture(cEm);
  em.colorSpace = THREE.SRGBColorSpace;
  em.wrapS = THREE.RepeatWrapping;
  em.wrapT = THREE.RepeatWrapping;
  em.anisotropy = maxAniso;

  return [map, em];
}

function createBannerTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  checkered: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 256);

  // Diagonal motorsport stripe motif
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = -120; x < 1200; x += 110) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x - 16, 256);
    ctx.lineTo(x - 64, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Top & bottom trim bars
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 238, 1024, 18);

  if (checkered) {
    const sq = 28;
    for (let side = 0; side < 2; side++) {
      const startX = side === 0 ? 18 : 1024 - 18 - sq * 4;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
          ctx.fillRect(startX + c * sq, 30 + r * sq, sq, sq);
        }
      }
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 94px "Chakra Petch", "Segoe UI", sans-serif';
  ctx.fillText(title, 512, subtitle ? 112 : 132);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    ctx.font = '700 34px "Inter", sans-serif';
    ctx.fillText(subtitle, 512, 188);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createHazardTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#f97316';
  for (let x = -128; x < 384; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x - 16, 128);
    ctx.lineTo(x - 48, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRadialGlow(
  inner: string,
  mid: string,
  outer: string,
  size = 128,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTurntableTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const cx = 256;
  const cy = 256;
  const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 256);
  g.addColorStop(0, '#2a3444');
  g.addColorStop(0.65, '#171e2b');
  g.addColorStop(0.92, '#0f1520');
  g.addColorStop(1, '#334155');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Brushed concentric rings
  const rings = [110, 165, 208, 224, 240];
  rings.forEach((rad, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.strokeStyle =
      i === 3 ? 'rgba(245, 158, 11, 0.72)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = i === 3 ? 4 : 2;
    ctx.stroke();
  });

  // Radial precision tick marks
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 2;
  for (let a = 0; a < 36; a++) {
    const rad = (a * Math.PI * 2) / 36;
    const inner = a % 3 === 0 ? 196 : 202;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * 212, cy + Math.sin(rad) * 212);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWaterTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const rand = seededRand(7721);
  ctx.fillStyle = '#0e8fb0';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 10 + rand() * 26;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(186,242,255,0.22)' : 'rgba(6,88,116,0.22)';
    ctx.fillRect(x, y, w, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 28);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createGameTextures(maxAniso: number): GameTextureBundle {
  const [roadMap, roadRoughness] = createRoadTextures(maxAniso);
  const curbMap = createCurbTexture(maxAniso);
  const grassMap = createGrassTexture(maxAniso);

  const f0 = createBuildingFacade(101, '#475569', '#1e3a5f', '#7dd3fc', '#fde68a', 6, 14, maxAniso);
  const f1 = createBuildingFacade(202, '#64748b', '#1e293b', '#93c5fd', '#fed7aa', 8, 18, maxAniso);
  const f2 = createBuildingFacade(303, '#b8a99a', '#26384d', '#6fa3c7', '#fef08a', 5, 12, maxAniso);
  const f3 = createBuildingFacade(404, '#334155', '#0f2942', '#38bdf8', '#fde047', 10, 20, maxAniso);

  const startBanner = createBannerTexture(
    'TURBO RACING 3D',
    'GRAND HIGHWAY SERIES',
    '#0f172a',
    '#f59e0b',
    true,
    maxAniso,
  );
  const finishBanner = createBannerTexture(
    'FINISH',
    'CHECKERED LINE',
    '#0f172a',
    '#ef4444',
    true,
    maxAniso,
  );
  const signBanners = [
    createBannerTexture('SKYLINE DISTRICT', 'EXPRESSWAY NORTH', '#0c4a6e', '#38bdf8', false, maxAniso),
    createBannerTexture('TURBO ZONE', 'FULL THROTTLE AHEAD', '#1e1b4b', '#f59e0b', false, maxAniso),
    createBannerTexture('FINAL SPRINT', 'APPROACHING FINISH', '#450a0a', '#fbbf24', false, maxAniso),
  ];

  const hazardMap = createHazardTexture(maxAniso);
  const contactShadow = createRadialGlow(
    'rgba(0,0,0,0.68)',
    'rgba(0,0,0,0.34)',
    'rgba(0,0,0,0)',
    128,
  );
  const sunGlow = createRadialGlow(
    'rgba(255,252,235,1)',
    'rgba(255,228,168,0.45)',
    'rgba(255,200,120,0)',
    128,
  );
  const particleGlow = createRadialGlow(
    'rgba(255,255,255,1)',
    'rgba(255,255,255,0.45)',
    'rgba(255,255,255,0)',
    64,
  );
  const turntableMap = createTurntableTexture(maxAniso);
  const waterMap = createWaterTexture(maxAniso);

  const all: THREE.Texture[] = [
    roadMap,
    roadRoughness,
    curbMap,
    grassMap,
    f0[0],
    f0[1],
    f1[0],
    f1[1],
    f2[0],
    f2[1],
    f3[0],
    f3[1],
    startBanner,
    finishBanner,
    ...signBanners,
    hazardMap,
    contactShadow,
    sunGlow,
    particleGlow,
    turntableMap,
    waterMap,
  ];

  return {
    roadMap,
    roadRoughness,
    curbMap,
    grassMap,
    buildingMaps: [f0[0], f1[0], f2[0], f3[0]],
    buildingEmissives: [f0[1], f1[1], f2[1], f3[1]],
    startBanner,
    finishBanner,
    signBanners,
    hazardMap,
    contactShadow,
    sunGlow,
    particleGlow,
    turntableMap,
    waterMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
