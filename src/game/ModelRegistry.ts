import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { WeaponId } from '@shared/weapons';

export type PropModelId = 'tree' | 'hut' | 'hay';

const WEAPON_PATHS: Record<WeaponId, string> = {
  rifle: '/models/weapons/rifle.glb',
  shotgun: '/models/weapons/shotgun.glb',
  sniper: '/models/weapons/sniper.glb',
};

const PROP_PATHS: Record<PropModelId, { url: string; height: number }> = {
  tree: { url: '/models/props/tree.glb', height: 8.5 },
  hut: { url: '/models/props/hut.glb', height: 6.2 },
  hay: { url: '/models/props/hay.glb', height: 2.2 },
};

export class ModelRegistry {
  private static instance: ModelRegistry | null = null;
  private loader = new GLTFLoader();
  private cache = new Map<string, THREE.Group | null>();
  private inFlight = new Map<string, Promise<THREE.Group | null>>();

  public static getInstance(): ModelRegistry {
    if (!this.instance) {
      this.instance = new ModelRegistry();
    }
    return this.instance;
  }

  public async loadWeaponModel(weaponId: WeaponId): Promise<THREE.Group | null> {
    return this.loadGlb(WEAPON_PATHS[weaponId], 0.72, false);
  }

  public async loadCharacterModel(): Promise<THREE.Group | null> {
    return this.loadGlb('/models/character.glb', 1.78, true);
  }

  public async loadPropModel(propId: PropModelId): Promise<THREE.Group | null> {
    const spec = PROP_PATHS[propId];
    return this.loadGlb(spec.url, spec.height, true);
  }

  public async loadGlb(
    url: string,
    targetSize = 0.72,
    alignGround = false
  ): Promise<THREE.Group | null> {
    if (this.cache.has(url)) {
      const cached = this.cache.get(url);
      return cached ? (clone(cached) as THREE.Group) : null;
    }

    const existing = this.inFlight.get(url);
    if (existing) {
      const resolved = await existing;
      return resolved ? (clone(resolved) as THREE.Group) : null;
    }

    const task = this.fetchAndNormalize(url, targetSize, alignGround);
    this.inFlight.set(url, task);
    const result = await task;
    this.inFlight.delete(url);
    this.cache.set(url, result);
    return result ? (clone(result) as THREE.Group) : null;
  }

  private async fetchAndNormalize(
    url: string,
    targetSize: number,
    alignGround: boolean
  ): Promise<THREE.Group | null> {
    try {
      const head = await fetch(url, { method: 'HEAD' });
      const contentType = head.headers.get('content-type') ?? '';
      if (!head.ok || contentType.includes('text/html')) {
        return null;
      }

      const gltf = await this.loader.loadAsync(url);
      const root = new THREE.Group();
      const model = gltf.scene;
      root.animations = gltf.animations;
      // Authored in camera space with reload pivots and muzzle offsets intact.
      if (!alignGround && model.userData.viewModel) {
        root.add(model);
        return root;
      }
      const box = new THREE.Box3().setFromObject(model, true);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const refDim = alignGround
        ? Math.max(size.y, 0.001)
        : Math.max(size.x, size.y, size.z, 0.001);
      const scale = targetSize / refDim;
      model.scale.setScalar(scale);

      if (alignGround) {
        model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      } else {
        model.position.copy(center).multiplyScalar(-scale);
      }

      model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      root.add(model);
      return root;
    } catch {
      return null;
    }
  }
}
