import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { MapDefinition } from '@shared/maps/index';
import type { Vec3 } from '@shared/protocol';

interface DynamicProp {
  body: RAPIER.RigidBody;
  mesh: THREE.Mesh;
}

interface PhysicsGrenade {
  body: RAPIER.RigidBody;
  mesh: THREE.Mesh;
  age: number;
  fuseSec: number;
}

export class PhysicsWorld {
  private static rapierInitPromise: Promise<void> | null = null;
  private static physics: typeof RAPIER;
  private static rapierReady = false;

  private scene: THREE.Scene;
  private group = new THREE.Group();
  private world: RAPIER.World | null = null;
  private disposed = false;
  private failed = false;
  private pendingMap: MapDefinition | null = null;
  private accumulator = 0;

  private props: DynamicProp[] = [];
  private grenades: PhysicsGrenade[] = [];
  private crateGeo = new THREE.BoxGeometry(0.82, 0.82, 0.82);
  private crateMat = new THREE.MeshStandardMaterial({
    color: 0x6b5344,
    roughness: 0.6,
    metalness: 0.3,
  });
  private grenadeGeo = new THREE.SphereGeometry(0.16, 12, 12);
  private grenadeMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a });
  private onGrenadeExplode?: (pos: Vec3) => void;

  constructor(scene: THREE.Scene, onGrenadeExplode?: (pos: Vec3) => void) {
    this.scene = scene;
    this.onGrenadeExplode = onGrenadeExplode;
    this.scene.add(this.group);
    void this.ensureInit();
  }

  private async ensureInit(): Promise<void> {
    try {
      if (!PhysicsWorld.rapierReady) {
        if (!PhysicsWorld.rapierInitPromise) {
          PhysicsWorld.rapierInitPromise = import('@dimforge/rapier3d-compat').then(
            async ({ default: engine }) => {
              await engine.init();
              PhysicsWorld.physics = engine;
              PhysicsWorld.rapierReady = true;
            }
          );
        }
        await PhysicsWorld.rapierInitPromise;
      }
      if (this.disposed) return;
      if (this.pendingMap) {
        const map = this.pendingMap;
        this.pendingMap = null;
        this.loadMap(map);
      }
    } catch {
      this.failed = true;
    }
  }

  public loadMap(map: MapDefinition): void {
    if (this.disposed || this.failed) return;
    if (!PhysicsWorld.rapierReady) {
      this.pendingMap = map;
      return;
    }

    try {
      this.clearWorld();
      this.world = new PhysicsWorld.physics.World({ x: 0, y: -18.5, z: 0 });

      const floorDesc = PhysicsWorld.physics.ColliderDesc.cuboid(map.halfSize, 0.5, map.halfSize)
        .setTranslation(0, -0.5, 0)
        .setRestitution(0.45);
      this.world.createCollider(floorDesc);

      for (const b of map.boxes) {
        const hx = (b.maxX - b.minX) / 2;
        const hy = (b.maxY - b.minY) / 2;
        const hz = (b.maxZ - b.minZ) / 2;
        const cx = (b.minX + b.maxX) / 2;
        const cy = (b.minY + b.maxY) / 2;
        const cz = (b.minZ + b.maxZ) / 2;

        const col = PhysicsWorld.physics.ColliderDesc.cuboid(hx, hy, hz)
          .setTranslation(cx, cy, cz)
          .setRestitution(0.5);
        this.world.createCollider(col);
      }

      this.spawnArenaCrates(map);
    } catch {
      this.failed = true;
      this.clearWorld();
    }
  }

  public throwGrenade(origin: Vec3, dir: Vec3): void {
    if (!this.world || this.disposed || this.failed) return;

    try {
      const bodyDesc = PhysicsWorld.physics.RigidBodyDesc.dynamic()
        .setTranslation(origin.x + dir.x * 0.7, origin.y + dir.y * 0.7, origin.z + dir.z * 0.7)
        .setLinvel(dir.x * 16, dir.y * 16 + 4.2, dir.z * 16)
        .setAngularDamping(0.6);
      const body = this.world.createRigidBody(bodyDesc);

      const colDesc = PhysicsWorld.physics.ColliderDesc.ball(0.16)
        .setRestitution(0.68)
        .setFriction(0.4)
        .setDensity(1.5);
      this.world.createCollider(colDesc, body);

      const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
      mesh.position.set(origin.x, origin.y, origin.z);
      this.group.add(mesh);

      this.grenades.push({ body, mesh, age: 0, fuseSec: 1.75 });
    } catch {
      this.failed = true;
    }
  }

  public applyImpulseAt(point: Vec3, radius: number, strength: number): void {
    if (!this.world || this.disposed || this.failed) return;
    try {
      for (const prop of this.props) {
        const t = prop.body.translation();
        const dx = t.x - point.x;
        const dy = t.y - point.y;
        const dz = t.z - point.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > radius || dist < 0.001) continue;

        const falloff = 1 - dist / radius;
        prop.body.applyImpulse(
          {
            x: (dx / dist) * strength * falloff,
            y: (0.4 + Math.abs(dy / dist)) * strength * falloff,
            z: (dz / dist) * strength * falloff,
          },
          true
        );
      }
    } catch {
      this.failed = true;
    }
  }

  public update(dt: number): void {
    if (!this.world || this.disposed || this.failed) return;

    try {
      const fixedDt = 1 / 60;
      // Keep trajectories consistent at 30 and 60 FPS without an unbounded catch-up loop.
      this.accumulator = Math.min(fixedDt * 3, this.accumulator + dt);
      while (this.accumulator >= fixedDt) {
        this.accumulator -= fixedDt;
        this.world.timestep = fixedDt;
        this.world.step();
      }

      for (const prop of this.props) {
        const t = prop.body.translation();
        const r = prop.body.rotation();
        prop.mesh.position.set(t.x, t.y, t.z);
        prop.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      }

      for (let i = this.grenades.length - 1; i >= 0; i--) {
        const g = this.grenades[i];
        g.age += dt;
        const t = g.body.translation();
        g.mesh.position.set(t.x, t.y, t.z);

        if (g.age >= g.fuseSec) {
          const boomPos = { x: t.x, y: t.y, z: t.z };
          this.applyImpulseAt(boomPos, 8.5, 16);
          this.onGrenadeExplode?.(boomPos);
          this.group.remove(g.mesh);
          this.world.removeRigidBody(g.body);
          this.grenades.splice(i, 1);
        }
      }
    } catch {
      this.failed = true;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearWorld();
    this.scene.remove(this.group);
    this.crateGeo.dispose();
    this.crateMat.dispose();
    this.grenadeGeo.dispose();
    this.grenadeMat.dispose();
  }

  private spawnArenaCrates(map: MapDefinition): void {
    if (!this.world) return;
    const spots: [number, number, number][] = [
      [-8, 0.5, -2],
      [8, 0.5, 2],
      [-3, 0.5, -14],
      [3, 0.5, 14],
      [0, 0.5, 6],
      [-13, 0.5, 6],
    ];

    for (const [x, y, z] of spots) {
      if (Math.abs(x) >= map.halfSize - 2 || Math.abs(z) >= map.halfSize - 2) continue;
      const bodyDesc = PhysicsWorld.physics.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setLinearDamping(0.35)
        .setAngularDamping(0.4);
      const body = this.world.createRigidBody(bodyDesc);
      const colDesc = PhysicsWorld.physics.ColliderDesc.cuboid(0.41, 0.41, 0.41)
        .setRestitution(0.3)
        .setFriction(0.65)
        .setDensity(1.2);
      this.world.createCollider(colDesc, body);

      const mesh = new THREE.Mesh(this.crateGeo, this.crateMat);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      this.props.push({ body, mesh });
    }
  }

  private clearWorld(): void {
    for (const p of this.props) this.group.remove(p.mesh);
    for (const g of this.grenades) this.group.remove(g.mesh);
    this.props = [];
    this.grenades = [];
    if (this.world) {
      try {
        this.world.free();
      } catch {
        // already freed
      }
      this.world = null;
    }
  }
}
