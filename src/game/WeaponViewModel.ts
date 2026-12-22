import { WeaponFinish, flashTexture } from './graphics/WeaponFinish';
import { batchStatic } from './graphics/StaticBatch';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { getWeapon, type WeaponId } from '@shared/weapons';
import { ModelRegistry } from '@/game/ModelRegistry';
import type { SoundFx } from '@/game/SoundFx';

export function buildGunModel(weaponId: WeaponId): THREE.Group {
  const root = new THREE.Group();

  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x353b41,
    roughness: 0.38,
    metalness: 0.72,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: weaponId === 'shotgun' ? 0x78462a : weaponId === 'sniper' ? 0x59604a : 0x393e42,
    roughness: 0.72,
    metalness: 0.25,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x5c6473,
    roughness: 0.3,
    metalness: 0.85,
  });
  const accentAmber = new THREE.MeshBasicMaterial({ color: 0xffaa3b });
  const accentCyan = new THREE.MeshBasicMaterial({ color: 0x5be3ff });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    part?: 'mag' | 'bolt'
  ) => {
    if (geo instanceof THREE.BoxGeometry) {
      const { width, height, depth } = geo.parameters;
      geo = new RoundedBoxGeometry(width, height, depth, 1, 0.003);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (part) {
      m.userData.part = part;
      m.userData.baseX = x;
      m.userData.baseY = y;
      m.userData.baseZ = z;
    }
    root.add(m);
    return m;
  };

  if (weaponId === 'rifle') {
    add(new THREE.BoxGeometry(0.068, 0.088, 0.34), gunmetal, 0, 0, 0);
    add(new THREE.BoxGeometry(0.056, 0.064, 0.24), polymer, 0, 0.005, -0.28);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12), steel, 0, 0.012, -0.48, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.02, 0.017, 0.055, 8), gunmetal, 0, 0.012, -0.61, Math.PI / 2);
    add(new THREE.BoxGeometry(0.032, 0.012, 0.44), steel, 0, 0.05, -0.09);

    for (let i = 0; i < 13; i++)
      add(new THREE.BoxGeometry(0.038, 0.006, 0.009), gunmetal, 0, 0.058, 0.108 - i * 0.019);
    add(new THREE.SphereGeometry(0.0025, 8, 6), accentAmber, 0, 0.103, 0.047);

    add(new THREE.BoxGeometry(0.036, 0.14, 0.062), polymer, 0, -0.1, -0.07, 0.18, 0, 0, 'mag');
    add(new THREE.BoxGeometry(0.022, 0.016, 0.045), steel, -0.042, 0.022, -0.04, 0, 0, 0, 'bolt');
    add(new THREE.BoxGeometry(0.04, 0.11, 0.05), polymer, 0, -0.085, 0.1, -0.26);
    add(new THREE.BoxGeometry(0.052, 0.09, 0.22), polymer, 0, -0.01, 0.25);

    add(new THREE.BoxGeometry(0.06, 0.008, 0.19), polymer, 0, 0.026, -0.27);
  } else if (weaponId === 'shotgun') {
    add(new THREE.BoxGeometry(0.076, 0.095, 0.3), gunmetal, 0, 0, 0.02);
    add(new THREE.CylinderGeometry(0.021, 0.021, 0.56, 12), steel, 0, 0.022, -0.36, Math.PI / 2);
    add(
      new THREE.CylinderGeometry(0.017, 0.017, 0.48, 12),
      gunmetal,
      0,
      -0.018,
      -0.32,
      Math.PI / 2
    );

    add(new THREE.BoxGeometry(0.068, 0.058, 0.22), polymer, 0, -0.022, -0.28, 0, 0, 0, 'bolt');
    add(new THREE.BoxGeometry(0.03, 0.022, 0.06), accentAmber, 0, -0.055, -0.04, 0, 0, 0, 'mag');

    add(new THREE.BoxGeometry(0.046, 0.11, 0.055), polymer, 0, -0.08, 0.14, -0.38);
    add(new THREE.BoxGeometry(0.058, 0.1, 0.24), polymer, 0, -0.02, 0.28);
    add(new THREE.BoxGeometry(0.016, 0.022, 0.016), accentAmber, 0, 0.052, -0.62);
  } else {
    add(new THREE.BoxGeometry(0.064, 0.086, 0.36), gunmetal, 0, 0, 0);
    add(new THREE.BoxGeometry(0.052, 0.056, 0.26), polymer, 0, -0.005, -0.28);
    add(new THREE.CylinderGeometry(0.014, 0.016, 0.54, 12), steel, 0, 0.012, -0.58, Math.PI / 2);
    add(new THREE.BoxGeometry(0.046, 0.032, 0.075), gunmetal, 0, 0.012, -0.86);

    add(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 14), gunmetal, 0, 0.088, -0.06, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.028, 0.022, 0.06, 14), steel, 0, 0.088, -0.2, Math.PI / 2);
    add(
      new THREE.CylinderGeometry(0.024, 0.024, 0.012, 14),
      accentCyan,
      0,
      0.088,
      -0.23,
      Math.PI / 2
    );
    add(new THREE.BoxGeometry(0.016, 0.04, 0.018), steel, 0, 0.06, -0.01);
    add(new THREE.BoxGeometry(0.016, 0.04, 0.018), steel, 0, 0.06, -0.12);

    add(
      new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8),
      steel,
      0.046,
      0.012,
      0.06,
      0,
      0,
      Math.PI / 2,
      'bolt'
    );
    add(new THREE.BoxGeometry(0.034, 0.11, 0.07), polymer, 0, -0.09, -0.05, 0, 0, 0, 'mag');
    add(new THREE.BoxGeometry(0.04, 0.11, 0.05), polymer, 0, -0.085, 0.12, -0.25);
    add(new THREE.BoxGeometry(0.05, 0.095, 0.26), polymer, 0, -0.01, 0.28);

    add(new THREE.BoxGeometry(0.056, 0.008, 0.44), gunmetal, 0, 0.02, -0.34);
  }

  const rubber = new THREE.MeshStandardMaterial({ color: 0x101315, roughness: 0.83 });
  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number
  ) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const ring = (r: number, d: number, y: number, z: number, mat: THREE.Material) =>
    add(new THREE.CylinderGeometry(r, r, d, 24), mat, 0, y, z, Math.PI / 2);
  const shotgun = weaponId === 'shotgun';
  const sniper = weaponId === 'sniper';
  const width = shotgun ? 0.038 : sniper ? 0.032 : 0.034;
  for (const sign of [-1, 1]) {
    for (const z of [-0.113, 0.028, 0.128]) {
      add(
        new THREE.CylinderGeometry(0.005, 0.005, 0.004, 10),
        steel,
        sign * width,
        0.006,
        z,
        0,
        0,
        Math.PI / 2
      );
      box(0.002, 0.0015, 0.006, rubber, sign * (width + 0.002), 0.006, z);
    }
    box(0.004, 0.022, 0.105, rubber, sign * width, 0.024, -0.038);
    box(0.005, 0.012, 0.071, steel, sign * width, 0.024, -0.051);
    if (!shotgun)
      for (let i = 0; i < 7; i++)
        box(
          0.004,
          0.015,
          0.018,
          rubber,
          sign * (sniper ? 0.026 : 0.028),
          0.008,
          -0.194 - i * 0.029
        );
  }
  const end = shotgun ? 0.4 : sniper ? 0.41 : 0.36;
  box(0.06, 0.1, 0.02, rubber, 0, -0.012, end);
  box(0.056, 0.021, 0.14, polymer, 0, 0.037, end - 0.091);
  box(0.018, 0.009, 0.087, gunmetal, 0, -0.083, 0.046);
  box(0.018, 0.047, 0.008, gunmetal, 0, -0.061, 0.005);
  box(0.009, 0.027, 0.009, steel, 0, -0.055, 0.046).rotation.x = -0.28;
  if (sniper) {
    for (const z of [-0.125, -0.005, 0.05, 0.066]) ring(0.027, 0.013, 0.088, z, rubber);
    ring(0.024, 0.018, 0.088, 0.074, gunmetal);
    const glass = new THREE.MeshStandardMaterial({
      color: 0x173c4c,
      roughness: 0.09,
      metalness: 0.7,
    });
    ring(0.02, 0.003, 0.088, 0.085, glass);
    for (let i = 0; i < 3; i++)
      add(
        new THREE.CylinderGeometry(0.015, 0.015, 0.005, 20),
        i === 1 ? steel : rubber,
        0,
        0.113 + i * 0.005,
        -0.062
      );
    for (let i = 0; i < 3; i++) box(0.048, 0.013, 0.009, rubber, 0, 0.012, -0.84 - 0.018 * i);
  } else if (shotgun) {
    box(0.009, 0.008, 0.49, gunmetal, 0, 0.046, -0.373);
    for (let i = 0; i < 14; i++) box(0.015, 0.004, 0.009, steel, 0, 0.051, -0.15 - i * 0.032);
    ring(0.023, 0.016, 0.022, -0.616, gunmetal);
    for (const x of [-0.018, 0.018]) box(0.008, 0.016, 0.026, rubber, x, 0.054, 0.095);
  } else {
    for (let i = 0; i < 5; i++) ring(0.021, 0.009, 0.012, -0.435 - i * 0.017, gunmetal);
    ring(0.024, 0.024, 0.012, -0.41, steel);
    box(0.012, 0.043, 0.014, gunmetal, 0, 0.049, -0.412);
    box(0.004, 0.012, 0.005, accentAmber, 0, 0.076, -0.412);
    for (const x of [-0.024, 0.024])
      add(
        new THREE.CylinderGeometry(0.011, 0.011, 0.009, 16),
        rubber,
        x,
        0.076,
        -0.022,
        0,
        0,
        Math.PI / 2
      );
  }
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd99741,
    metalness: 0.68,
    roughness: 0.32,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x596270,
    roughness: 0.43,
    metalness: 0.58,
  });
  if (shotgun) polymer.name = 'walnut';
  const dial = (x: number, y: number, z: number, r: number) => {
    for (const [radius, depth, offset, mat] of [
      [r, 0.007, 0, rubber],
      [r * 0.85, 0.006, -0.005, darkSteel],
      [r * 0.61, 0.006, -0.006, gunmetal],
    ] as const)
      add(
        new THREE.CylinderGeometry(radius, radius, depth, 24),
        mat,
        x + offset,
        y,
        z,
        0,
        0,
        Math.PI / 2
      );
    box(0.001, 0.002, r, rubber, x - 0.009, y, z).rotation.x = 0.6;
  };
  // Contoured upper housing, selector, pins and rear plate.
  const top = shotgun ? 0.047 : 0.043;
  for (const sign of [-1, 1]) {
    box(0.009, 0.021, 0.29, darkSteel, sign * (width - 0.004), top - 0.008, 0.015).rotation.z =
      sign * 0.45;
    box(0.005, 0.008, 0.252, polymer, sign * width, -0.029, 0.02);
    for (let i = 0; i < 5; i++)
      box(0.003, 0.015, 0.004, rubber, sign * width, 0.021, 0.045 + i * 0.011).rotation.x = -0.31;
  }
  dial(-width - 0.002, 0.017, 0.119, 0.012);
  box(0.008, 0.008, 0.026, steel, -width - 0.006, 0.013, 0.13).rotation.x = 0.35;
  box(0.004, 0.004, 0.006, brass, -width - 0.002, 0.034, 0.119);
  box(width * 1.85, 0.08, 0.019, darkSteel, 0, -0.003, 0.171);
  box(width * 1.58, 0.069, 0.022, rubber, 0, -0.003, 0.177);
  if (shotgun) {
    const shell = new THREE.MeshStandardMaterial({ color: 0x91331e, roughness: 0.52 });
    box(0.012, 0.062, 0.142, rubber, -0.04, -0.006, -0.044);
    for (let i = 0; i < 5; i++) {
      const z = -0.1 + i * 0.028;
      add(new THREE.CylinderGeometry(0.011, 0.011, 0.064, 16), shell, -0.054, -0.008, z);
      add(new THREE.CylinderGeometry(0.0116, 0.0116, 0.015, 16), brass, -0.054, 0.026, z);
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 12), steel, -0.054, 0.034, z);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.021, 16), rubber, -0.054, -0.006, z);
    }
    box(0.039, 0.008, 0.242, darkSteel, 0, 0.047, 0.009);
    for (let i = 0; i < 11; i++) box(0.037, 0.003, 0.006, rubber, 0, 0.051, 0.078 - i * 0.014);
  } else if (sniper) {
    ring(0.032, 0.031, 0.088, 0.062, gunmetal);
    ring(0.029, 0.009, 0.088, 0.082, rubber);
    ring(0.026, 0.004, 0.088, 0.087, steel);
    const lensMat = new THREE.MeshStandardMaterial({ metalness: 0.25, roughness: 0.12 });
    lensMat.name = 'optic';
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.023, 48), lensMat);
    lens.position.set(0, 0.088, 0.09);
    root.add(lens);
    for (let i = 0; i < 36; i++) {
      const t = (i * Math.PI) / 18;
      box(
        0.0025,
        0.003,
        0.023,
        rubber,
        0.032 * Math.sin(t),
        0.088 + 0.032 * Math.cos(t),
        0.061
      ).rotation.z = -t;
    }
    dial(-0.026, 0.088, -0.067, 0.018);
    for (const z of [-0.121, -0.006]) {
      box(0.064, 0.009, 0.033, darkSteel, 0, 0.055, z);
      for (const sign of [-1, 1]) box(0.009, 0.038, 0.025, gunmetal, 0.025 * sign, 0.073, z);
    }
    for (let i = 0; i < 5; i++) ring(0.018, 0.022, 0.012, -0.51 - i * 0.055, gunmetal);
    box(0.064, 0.013, 0.31, polymer, 0, -0.032, -0.27);
  } else {
    // Raised reflex sight with a hood, adjustment dial and locking plate.
    box(0.068, 0.012, 0.078, gunmetal, 0, 0.068, 0.054);
    box(0.055, 0.012, 0.059, steel, 0, 0.076, 0.054);
    for (const sign of [-1, 1]) {
      box(0.008, 0.044, 0.033, gunmetal, 0.028 * sign, 0.099, 0.047);
      box(0.009, 0.02, 0.033, gunmetal, 0.022 * sign, 0.124, 0.047).rotation.z = sign * 0.78;
    }
    box(0.037, 0.008, 0.033, gunmetal, 0, 0.13, 0.047);
    dial(-0.033, 0.078, 0.061, 0.013);
    box(0.004, 0.024, 0.081, darkSteel, -0.036, 0.016, -0.006);
    for (let i = 0; i < 6; i++) box(0.005, 0.015, 0.004, rubber, -0.037, 0.016, -0.034 + i * 0.01);
    for (let i = 0; i < 4; i++) box(0.064, 0.007, 0.024, darkSteel, 0, 0.036, -0.192 - i * 0.05);
    box(0.045, 0.018, 0.059, gunmetal, 0, 0.052, 0.145);
    box(0.039, 0.006, 0.048, steel, 0, 0.062, 0.144);
    for (const x of [-0.011, 0.011])
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.002, 10), rubber, x, 0.066, 0.143);
  }
  batchStatic(root);
  root.userData.viewModel = true;
  return root;
}

export class WeaponViewModel {
  public readonly overlayScene = new THREE.Scene();
  public readonly overlayCamera: THREE.PerspectiveCamera;
  public readonly root = new THREE.Group();

  private finish = new WeaponFinish();
  private gunSlot = new THREE.Group();
  private flashMesh: THREE.Mesh;
  private flashMat: THREE.MeshBasicMaterial;
  private flashLight: THREE.PointLight;
  private currentWeapon: WeaponId = 'rifle';
  private gunMesh: THREE.Group | null = null;
  private magPart: THREE.Mesh | null = null;
  private boltPart: THREE.Mesh | null = null;
  private sfx: SoundFx;

  private recoilZ = 0;
  private recoilPitch = 0;
  private flashTimer = 0;
  private equipAnim = 0;
  private bobPhase = 0;

  private wasReloading = false;
  private reloadElapsed = 0;
  private reloadStage = 0;
  private adsBlend = 0;

  private readonly basePos = new THREE.Vector3(0.24, -0.22, -0.46);
  private readonly adsPos = new THREE.Vector3(0, -0.135, -0.34);

  constructor(aspect: number, sfx: SoundFx) {
    this.sfx = sfx;
    this.overlayCamera = new THREE.PerspectiveCamera(72, aspect, 0.02, 10);
    this.overlayScene.add(this.overlayCamera);

    const hemi = new THREE.HemisphereLight(0xffe4c4, 0x3a2d28, 1.6);
    const key = new THREE.DirectionalLight(0xffd7a8, 1.5);
    key.position.set(1.5, 2.5, 2);
    const rim = new THREE.DirectionalLight(0xbddaff, 2.1);
    rim.position.set(-3, 2, -2);
    this.overlayScene.add(hemi, key, rim);

    this.root.position.copy(this.basePos);
    this.root.add(this.gunSlot);
    this.overlayCamera.add(this.root);

    this.flashMat = new THREE.MeshBasicMaterial({
      map: flashTexture(),
      toneMapped: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), this.flashMat);
    this.flashMesh.position.set(0, 0.015, -0.68);
    this.flashMesh.visible = false;
    this.gunSlot.add(this.flashMesh);

    this.flashLight = new THREE.PointLight(0xffa033, 0, 6, 2);
    this.flashLight.position.set(0, 0.04, -0.7);
    this.gunSlot.add(this.flashLight);

    this.setWeapon('rifle', true);
    this.root.visible = false;
  }

  public resize(aspect: number): void {
    this.overlayCamera.aspect = aspect;
    this.overlayCamera.updateProjectionMatrix();
  }

  public isVisible(): boolean {
    return this.root.visible;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public getMuzzleWorldPosition(mainCamera: THREE.Camera): { x: number; y: number; z: number } {
    // Match the overlay projection even when the world camera is zoomed.
    this.overlayCamera.updateMatrixWorld(true);
    mainCamera.updateMatrixWorld();
    const localMuzzle = this.flashMesh.getWorldPosition(new THREE.Vector3());
    const depth = -localMuzzle.z;
    localMuzzle.project(this.overlayCamera);
    localMuzzle.z = 0;
    localMuzzle.unproject(mainCamera).sub(mainCamera.position);
    const forward = mainCamera.getWorldDirection(new THREE.Vector3());
    localMuzzle.multiplyScalar(depth / localMuzzle.dot(forward)).add(mainCamera.position);
    return { x: localMuzzle.x, y: localMuzzle.y, z: localMuzzle.z };
  }

  public setWeapon(weaponId: WeaponId, immediate = false): void {
    if (this.gunMesh && this.currentWeapon === weaponId) return;
    this.currentWeapon = weaponId;
    this.wasReloading = false;
    this.reloadElapsed = 0;
    this.reloadStage = 0;

    if (this.gunMesh) {
      this.disposeGroup(this.gunMesh);
      this.gunSlot.remove(this.gunMesh);
    }

    this.gunMesh = buildGunModel(weaponId);
    this.finish.apply(this.gunMesh, weaponId);
    this.bindAnimatedParts(this.gunMesh);
    this.gunSlot.add(this.gunMesh);

    const muzzleZ = weaponId === 'sniper' ? -0.9 : weaponId === 'shotgun' ? -0.66 : -0.65;
    this.flashMesh.position.set(0, 0.015, muzzleZ);
    this.flashLight.position.set(0, 0.04, muzzleZ);

    this.equipAnim = immediate ? 0 : 1;

    void ModelRegistry.getInstance()
      .loadWeaponModel(weaponId)
      .then((glb) => {
        if (!glb || !this.gunMesh || this.currentWeapon !== weaponId) return;
        if (this.gunMesh) {
          this.disposeGroup(this.gunMesh);
          this.gunSlot.remove(this.gunMesh);
        }
        this.gunMesh = glb;
        if (glb.children[0]?.userData.viewModel) this.finish.apply(glb, weaponId);
        this.bindAnimatedParts(glb);
        this.gunSlot.add(glb);
      });
  }

  public triggerRecoil(weaponId: WeaponId): void {
    const kick = weaponId === 'sniper' ? 0.13 : weaponId === 'shotgun' ? 0.11 : 0.05;
    const lift = weaponId === 'sniper' ? 0.22 : weaponId === 'shotgun' ? 0.18 : 0.08;
    this.recoilZ = Math.min(0.16, this.recoilZ + kick);
    this.recoilPitch = Math.min(0.28, this.recoilPitch + lift);
    this.flashTimer = 0.075;
    this.flashMat.color.setHex(0xfff9e5);
    this.flashMesh.rotation.z = Math.random() * Math.PI;
    this.flashMesh.scale.setScalar(weaponId === 'shotgun' ? 1.5 : 1.0);
  }

  public isSniperScoped(): boolean {
    return this.currentWeapon === 'sniper' && this.adsBlend > 0.55;
  }

  public update(
    dt: number,
    moveSpeed: number,
    grounded: boolean,
    reloading: boolean,
    adsActive = false
  ): void {
    if (!this.root.visible) return;

    const targetAds = adsActive && !reloading ? 1 : 0;
    this.adsBlend += (targetAds - this.adsBlend) * Math.min(1, dt * 14);
    this.gunSlot.visible = !this.isSniperScoped();

    const decay = Math.min(1, dt * 15);
    this.recoilZ += (0 - this.recoilZ) * decay;
    this.recoilPitch += (0 - this.recoilPitch) * decay;
    this.equipAnim = Math.max(0, this.equipAnim - dt * 5.5);

    if (this.flashTimer > 0) {
      this.flashMesh.visible = true;
      this.flashMat.opacity = this.flashTimer / 0.075;
      this.flashLight.intensity = (this.flashTimer / 0.075) * 1.6;
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    } else {
      this.flashMesh.visible = false;
      this.flashLight.intensity = 0;
    }

    let bobX = 0;
    let bobY = 0;
    if (grounded && moveSpeed > 0.4) {
      const bobScale = 1 - this.adsBlend * 0.82;
      this.bobPhase += dt * Math.min(14, moveSpeed * 1.45);
      bobX = Math.cos(this.bobPhase) * 0.01 * bobScale;
      bobY = Math.abs(Math.sin(this.bobPhase)) * 0.012 * bobScale;
    }

    let reloadOffsetX = 0;
    let reloadOffsetY = 0;
    let reloadPitch = 0;
    let reloadRoll = 0;

    if (reloading) {
      const durationSec = getWeapon(this.currentWeapon).reloadMs / 1000;
      if (!this.wasReloading) {
        this.wasReloading = true;
        this.reloadElapsed = 0;
        this.reloadStage = 0;
        this.sfx.playMagOut();
      }
      this.reloadElapsed += dt;
      const t = Math.min(1, this.reloadElapsed / durationSec);

      if (t >= 0.48 && this.reloadStage < 1) {
        this.reloadStage = 1;
        this.sfx.playMagIn();
      }
      if (t >= 0.68 && this.reloadStage < 2) {
        this.reloadStage = 2;
        this.sfx.playBoltRack();
      }

      if (t < 0.22) {
        const p = t / 0.22;
        reloadRoll = p * 0.48;
        reloadPitch = p * 0.2;
        reloadOffsetX = -p * 0.04;
        reloadOffsetY = -p * 0.03;
        this.animateMag(-p * 0.28);
        this.animateBolt(0);
      } else if (t < 0.56) {
        const p = (t - 0.22) / 0.34;
        reloadRoll = 0.48;
        reloadPitch = 0.2 - Math.sin(p * Math.PI) * 0.06;
        reloadOffsetX = -0.04;
        reloadOffsetY = -0.03 + (p > 0.78 ? (p - 0.78) * 0.14 : 0);
        this.animateMag(p < 0.35 ? -0.32 : -(1 - (p - 0.35) / 0.65) * 0.28);
        this.animateBolt(0);
      } else if (t < 0.84) {
        const p = (t - 0.56) / 0.28;
        const rack = Math.sin(p * Math.PI);
        reloadRoll = 0.48 * (1 - p * 0.6);
        reloadPitch = 0.14 - rack * 0.08;
        reloadOffsetX = -0.04 * (1 - p);
        reloadOffsetY = -0.02 * (1 - p);
        this.animateMag(0);
        this.animateBolt(rack * 0.09);
      } else {
        const p = (t - 0.84) / 0.16;
        reloadRoll = 0.19 * (1 - p);
        reloadPitch = 0.14 * (1 - p);
        this.animateMag(0);
        this.animateBolt(0);
      }
    } else {
      if (this.wasReloading) {
        this.wasReloading = false;
        this.reloadElapsed = 0;
        this.reloadStage = 0;
        this.animateMag(0);
        this.animateBolt(0);
      }
    }

    const equipDrop = -this.equipAnim * 0.16;
    const bx = this.basePos.x + (this.adsPos.x - this.basePos.x) * this.adsBlend;
    const by = this.basePos.y + (this.adsPos.y - this.basePos.y) * this.adsBlend;
    const bz = this.basePos.z + (this.adsPos.z - this.basePos.z) * this.adsBlend;
    this.root.position.set(
      bx + bobX + reloadOffsetX,
      by - bobY + reloadOffsetY + equipDrop,
      bz + this.recoilZ
    );
    this.root.rotation.set(this.recoilPitch + reloadPitch - this.equipAnim * 0.25, 0, reloadRoll);
  }

  public dispose(): void {
    if (this.gunMesh) this.disposeGroup(this.gunMesh);
    this.gunMesh = null;
    this.flashMesh.geometry.dispose();
    this.flashMat.map?.dispose();
    this.flashMat.dispose();
    this.finish.dispose();
  }

  private bindAnimatedParts(group: THREE.Group): void {
    this.magPart = null;
    this.boltPart = null;
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.userData.part === 'mag') this.magPart = obj;
        else if (obj.userData.part === 'bolt') this.boltPart = obj;
      }
    });
  }

  private animateMag(offsetY: number): void {
    if (!this.magPart) return;
    const baseY = (this.magPart.userData.baseY as number) ?? -0.1;
    this.magPart.position.y = baseY + offsetY;
    this.magPart.visible = offsetY > -0.3;
  }

  private animateBolt(pullBackZ: number): void {
    if (!this.boltPart) return;
    const baseZ = (this.boltPart.userData.baseZ as number) ?? 0;
    this.boltPart.position.z = baseZ + pullBackZ;
  }

  private disposeGroup(group: THREE.Group): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
