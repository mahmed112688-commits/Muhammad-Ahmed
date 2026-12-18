import * as THREE from 'three';

const MAX_PARTICLES = 220;

export class ParticlePool {
  readonly points: THREE.Points;
  private readonly positions = new Float32Array(MAX_PARTICLES * 3);
  private readonly colors = new Float32Array(MAX_PARTICLES * 3);
  private readonly velX = new Float32Array(MAX_PARTICLES);
  private readonly velY = new Float32Array(MAX_PARTICLES);
  private readonly velZ = new Float32Array(MAX_PARTICLES);
  private readonly life = new Float32Array(MAX_PARTICLES);
  private readonly maxLife = new Float32Array(MAX_PARTICLES);
  private readonly baseR = new Float32Array(MAX_PARTICLES);
  private readonly baseG = new Float32Array(MAX_PARTICLES);
  private readonly baseB = new Float32Array(MAX_PARTICLES);
  private readonly gravity = new Float32Array(MAX_PARTICLES);
  private cursor = 0;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;

  constructor(glowTexture: THREE.Texture) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.positions[i * 3 + 1] = -9999;
    }
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.colAttr = new THREE.BufferAttribute(this.colors, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('color', this.colAttr);

    const mat = new THREE.PointsMaterial({
      size: 0.72,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
  }

  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    duration: number,
    grav = 0,
  ): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.velX[i] = vx;
    this.velY[i] = vy;
    this.velZ[i] = vz;
    this.life[i] = duration;
    this.maxLife[i] = duration;
    this.baseR[i] = r;
    this.baseG[i] = g;
    this.baseB[i] = b;
    this.gravity[i] = grav;
    this.colors[i * 3] = r;
    this.colors[i * 3 + 1] = g;
    this.colors[i * 3 + 2] = b;
  }

  burstSparks(x: number, y: number, z: number, count = 24): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 13;
      this.emit(
        x,
        y,
        z,
        Math.cos(a) * spd,
        2.5 + Math.random() * 7.5,
        Math.sin(a) * spd,
        1.0,
        0.55 + Math.random() * 0.4,
        0.1,
        0.28 + Math.random() * 0.26,
        18,
      );
    }
  }

  burstCoin(x: number, y: number, z: number): void {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const spd = 2.5 + Math.random() * 4.5;
      this.emit(
        x,
        y,
        z,
        Math.cos(a) * spd,
        1.8 + Math.random() * 4.0,
        Math.sin(a) * spd,
        1.0,
        0.86,
        0.2,
        0.34 + Math.random() * 0.16,
        4,
      );
    }
  }

  burstConfetti(x: number, y: number, z: number): void {
    const palette: Array<[number, number, number]> = [
      [1, 0.25, 0.25],
      [1, 0.85, 0.15],
      [0.2, 0.85, 1],
      [0.3, 1, 0.5],
      [1, 1, 1],
    ];
    for (let i = 0; i < 55; i++) {
      const c = palette[i % palette.length];
      this.emit(
        x + (Math.random() - 0.5) * 14,
        y + 1 + Math.random() * 5,
        z + (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 9,
        4 + Math.random() * 9,
        (Math.random() - 0.5) * 8,
        c[0],
        c[1],
        c[2],
        1.1 + Math.random() * 0.9,
        6,
      );
    }
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const rem = this.life[i];
      if (rem <= 0) continue;
      dirty = true;
      const next = rem - dt;
      this.life[i] = next;
      if (next <= 0) {
        this.positions[i * 3 + 1] = -9999;
        this.colors[i * 3] = 0;
        this.colors[i * 3 + 1] = 0;
        this.colors[i * 3 + 2] = 0;
        continue;
      }
      this.velY[i] -= this.gravity[i] * dt;
      this.positions[i * 3] += this.velX[i] * dt;
      this.positions[i * 3 + 1] += this.velY[i] * dt;
      this.positions[i * 3 + 2] += this.velZ[i] * dt;
      const fade = next / this.maxLife[i];
      this.colors[i * 3] = this.baseR[i] * fade;
      this.colors[i * 3 + 1] = this.baseG[i] * fade;
      this.colors[i * 3 + 2] = this.baseB[i] * fade;
    }
    if (dirty) {
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
    }
  }

  clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.life[i] = 0;
      this.positions[i * 3 + 1] = -9999;
      this.colors[i * 3] = 0;
      this.colors[i * 3 + 1] = 0;
      this.colors[i * 3 + 2] = 0;
    }
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
