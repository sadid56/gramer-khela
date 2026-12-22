import * as THREE from 'three';
import type { Vec3 } from '@shared/protocol';

interface PulseRing {
  mesh: THREE.Mesh;
  wallMesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  wallMat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxRadius: number;
}

interface SoundRipple {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  velX: number;
  velY: number;
  velZ: number;
  age: number;
  duration: number;
}

interface BulletProjectile {
  group: THREE.Group;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  totalDist: number;
  traveled: number;
  speed: number;
  hitPlayer: boolean;
}

interface ImpactMark {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
}

const MAX_PARTICLES = 90;
const MAX_IMPACTS = 24;

export class VfxManager {
  private group = new THREE.Group();
  private pulseRings: PulseRing[] = [];
  private ripples: SoundRipple[] = [];
  private particles: BurstParticle[] = [];
  private bullets: BulletProjectile[] = [];
  private impactMarks: ImpactMark[] = [];

  private ringGeo = new THREE.RingGeometry(0.86, 1.0, 40);
  private cylinderGeo = new THREE.CylinderGeometry(1, 1, 2.4, 32, 1, true);
  private rippleGeo = new THREE.RingGeometry(0.72, 1.0, 20);
  private particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private bulletCoreGeo = new THREE.CylinderGeometry(0.012, 0.001, 1, 8);
  private bulletGlowGeo = new THREE.CylinderGeometry(0.035, 0.002, 1, 8, 1, true);
  private impactGeo = new THREE.SphereGeometry(0.075, 5, 5);

  private bulletCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff6d4, toneMapped: false });
  private impactMat = new THREE.MeshBasicMaterial({
    color: 0xff7b24,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private sharedColorMats = new Map<number, THREE.MeshBasicMaterial>();

  constructor(scene: THREE.Scene) {
    this.bulletCoreGeo.rotateX(Math.PI / 2).translate(0, 0, -0.5);
    this.bulletGlowGeo.rotateX(Math.PI / 2).translate(0, 0, -0.5);
    scene.add(this.group);
  }

  private getColorMat(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.sharedColorMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.sharedColorMats.set(colorHex, mat);
    }
    return mat;
  }

  public spawnPulseScan(origin: Vec3, radius: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff6e1a,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, origin.y + 0.15, origin.z);
    this.group.add(mesh);

    const wallMat = new THREE.MeshBasicMaterial({
      color: 0xff8c33,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wallMesh = new THREE.Mesh(this.cylinderGeo, wallMat);
    wallMesh.position.set(origin.x, origin.y + 1.2, origin.z);
    this.group.add(wallMesh);

    this.pulseRings.push({
      mesh,
      wallMesh,
      mat,
      wallMat,
      age: 0,
      duration: 0.72,
      maxRadius: radius,
    });
  }

  public spawnSoundRipple(origin: Vec3, intensity = 1): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.rippleGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, origin.y + 0.08, origin.z);
    mesh.scale.setScalar(0.35);
    this.group.add(mesh);

    this.ripples.push({
      mesh,
      mat,
      age: 0,
      duration: 0.65,
      maxScale: 2.3 * intensity,
    });
  }

  public spawnBulletTracer(
    from: Vec3,
    to: Vec3,
    colorHex = 0xffc66b,
    hitPlayer = false,
    speed = 135
  ): void {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const totalDist = Math.hypot(dx, dy, dz);
    if (totalDist < 0.05) return;

    const bulletGroup = new THREE.Group();
    const core = new THREE.Mesh(this.bulletCoreGeo, this.bulletCoreMat);
    const hue = colorHex ^ 0x1000000;
    let halo = this.sharedColorMats.get(hue);
    if (!halo) {
      halo = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      this.sharedColorMats.set(hue, halo);
    }
    const glow = new THREE.Mesh(this.bulletGlowGeo, halo);
    bulletGroup.scale.z = 0.001;
    bulletGroup.add(core, glow);

    bulletGroup.position.set(from.x, from.y, from.z);
    bulletGroup.lookAt(to.x, to.y, to.z);
    this.group.add(bulletGroup);

    this.bullets.push({
      group: bulletGroup,
      startX: from.x,
      startY: from.y,
      startZ: from.z,
      endX: to.x,
      endY: to.y,
      endZ: to.z,
      dirX: dx / totalDist,
      dirY: dy / totalDist,
      dirZ: dz / totalDist,
      totalDist,
      traveled: 0,
      speed: Math.min(speed, totalDist / 0.065),
      hitPlayer,
    });
  }

  public spawnBurst(origin: Vec3, colorHex: number, count = 12, speed = 5.5): void {
    const mat = this.getColorMat(colorHex);
    const allowed = Math.min(count, Math.max(0, MAX_PARTICLES - this.particles.length));

    for (let i = 0; i < allowed; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(origin.x, origin.y + 0.9, origin.z);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);

      this.group.add(mesh);
      this.particles.push({
        mesh,
        velX: Math.cos(angle) * spd,
        velY: 1.2 + Math.random() * 3.6,
        velZ: Math.sin(angle) * spd,
        age: 0,
        duration: 0.36 + Math.random() * 0.18,
      });
    }
  }

  private spawnImpactMark(x: number, y: number, z: number, hitPlayer: boolean): void {
    const mat = this.getColorMat(hitPlayer ? 0xff4518 : 0xffaa44);
    const sparkCount = Math.min(
      hitPlayer ? 6 : 4,
      Math.max(0, MAX_PARTICLES - this.particles.length)
    );

    for (let i = 0; i < sparkCount; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.userData.spark = true;
      mesh.scale.set(0.1, 0.1, 1);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        velX: (Math.random() - 0.5) * 6,
        velY: 0.8 + Math.random() * 3.0,
        velZ: (Math.random() - 0.5) * 6,
        age: 0,
        duration: 0.22 + Math.random() * 0.12,
      });
    }

    if (!hitPlayer) {
      if (this.impactMarks.length >= MAX_IMPACTS) {
        const oldest = this.impactMarks.shift();
        if (oldest) this.group.remove(oldest.mesh);
      }
      const mesh = new THREE.Mesh(this.impactGeo, this.impactMat);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      this.impactMarks.push({ mesh, age: 0, duration: 0.115 });
    }
  }

  public update(dt: number): void {
    for (let i = this.pulseRings.length - 1; i >= 0; i--) {
      const p = this.pulseRings[i];
      p.age += dt;
      const t = p.age / p.duration;
      if (t >= 1) {
        this.group.remove(p.mesh, p.wallMesh);
        p.mat.dispose();
        p.wallMat.dispose();
        this.pulseRings.splice(i, 1);
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 2);
      const r = Math.max(0.5, ease * p.maxRadius);
      p.mesh.scale.setScalar(r);
      p.wallMesh.scale.set(r, 1, r);
      p.mat.opacity = (1 - t) * 0.9;
      p.wallMat.opacity = (1 - t) * 0.25;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      const t = r.age / r.duration;
      if (t >= 1) {
        this.group.remove(r.mesh);
        r.mat.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      r.mesh.scale.setScalar(0.35 + t * r.maxScale);
      r.mat.opacity = (1 - t) * 0.75;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      const t = pt.age / pt.duration;
      if (t >= 1) {
        this.group.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.velY -= 9.8 * dt;
      pt.mesh.position.x += pt.velX * dt;
      pt.mesh.position.y += pt.velY * dt;
      pt.mesh.position.z += pt.velZ * dt;
      const s = Math.max(0.05, 1 - t);
      if (pt.mesh.userData.spark) {
        const pos = pt.mesh.position;
        pt.mesh.lookAt(pos.x + pt.velX, pos.y + pt.velY, pos.z + pt.velZ);
        pt.mesh.scale.set(0.12 * s, 0.12 * s, 1.25 * s);
      } else pt.mesh.scale.setScalar(s);
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];

      if (b.traveled >= b.totalDist) {
        this.group.remove(b.group);
        this.bullets.splice(i, 1);
        continue;
      }
      // Keep the final streak visible through one render, even on slower phones.
      b.traveled = Math.min(b.totalDist, b.traveled + b.speed * dt);
      b.group.scale.z = Math.min(b.traveled, b.speed * 0.037);
      if (b.traveled >= b.totalDist)
        this.spawnImpactMark(
          b.endX - b.dirX * 0.025,
          b.endY - b.dirY * 0.025,
          b.endZ - b.dirZ * 0.025,
          b.hitPlayer
        );
      b.group.position.set(
        b.startX + b.dirX * b.traveled,
        b.startY + b.dirY * b.traveled,
        b.startZ + b.dirZ * b.traveled
      );
    }

    for (let i = this.impactMarks.length - 1; i >= 0; i--) {
      const m = this.impactMarks[i];
      m.age += dt;
      const t = m.age / m.duration;
      if (t >= 1) {
        this.group.remove(m.mesh);
        this.impactMarks.splice(i, 1);
        continue;
      }
      m.mesh.scale.setScalar(Math.max(0.05, 1 - t));
    }
  }

  public dispose(): void {
    for (const p of this.pulseRings) {
      p.mat.dispose();
      p.wallMat.dispose();
    }
    for (const r of this.ripples) r.mat.dispose();
    for (const mat of this.sharedColorMats.values()) mat.dispose();
    this.bulletCoreMat.dispose();
    this.impactMat.dispose();
    this.ringGeo.dispose();
    this.cylinderGeo.dispose();
    this.rippleGeo.dispose();
    this.particleGeo.dispose();
    this.bulletCoreGeo.dispose();
    this.bulletGlowGeo.dispose();
    this.impactGeo.dispose();
  }
}
