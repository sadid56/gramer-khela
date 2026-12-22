import * as THREE from 'three';
import { getWeapon, type WeaponId } from '@shared/weapons';
import { ModelRegistry } from '@/game/ModelRegistry';
import type { SoundFx } from '@/game/SoundFx';

export function buildGunModel(weaponId: WeaponId): THREE.Group {
  const root = new THREE.Group();

  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x242830,
    roughness: 0.38,
    metalness: 0.72,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x2f333d,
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

    add(new THREE.BoxGeometry(0.044, 0.042, 0.075), gunmetal, 0, 0.076, -0.02);
    add(new THREE.BoxGeometry(0.007, 0.007, 0.007), accentAmber, 0, 0.078, -0.02);

    add(new THREE.BoxGeometry(0.036, 0.14, 0.062), polymer, 0, -0.1, -0.07, 0.18, 0, 0, 'mag');
    add(new THREE.BoxGeometry(0.022, 0.016, 0.045), steel, -0.042, 0.022, -0.04, 0, 0, 0, 'bolt');
    add(new THREE.BoxGeometry(0.04, 0.11, 0.05), polymer, 0, -0.085, 0.1, -0.26);
    add(new THREE.BoxGeometry(0.052, 0.09, 0.22), polymer, 0, -0.01, 0.25);

    add(new THREE.BoxGeometry(0.06, 0.008, 0.19), accentAmber, 0, 0.026, -0.27);
  } else if (weaponId === 'shotgun') {
    add(new THREE.BoxGeometry(0.076, 0.095, 0.3), gunmetal, 0, 0, 0.02);
    add(new THREE.CylinderGeometry(0.021, 0.021, 0.56, 12), steel, 0, 0.022, -0.36, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.017, 0.017, 0.48, 12), gunmetal, 0, -0.018, -0.32, Math.PI / 2);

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
    add(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 14), accentCyan, 0, 0.088, -0.23, Math.PI / 2);
    add(new THREE.BoxGeometry(0.016, 0.04, 0.018), steel, 0, 0.06, -0.01);
    add(new THREE.BoxGeometry(0.016, 0.04, 0.018), steel, 0, 0.06, -0.12);

    add(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8), steel, 0.046, 0.012, 0.06, 0, 0, Math.PI / 2, 'bolt');
    add(new THREE.BoxGeometry(0.034, 0.11, 0.07), polymer, 0, -0.09, -0.05, 0, 0, 0, 'mag');
    add(new THREE.BoxGeometry(0.04, 0.11, 0.05), polymer, 0, -0.085, 0.12, -0.25);
    add(new THREE.BoxGeometry(0.05, 0.095, 0.26), polymer, 0, -0.01, 0.28);

    add(new THREE.BoxGeometry(0.056, 0.008, 0.44), accentCyan, 0, 0.02, -0.34);
  }

  return root;
}

export class WeaponViewModel {
  public readonly overlayScene = new THREE.Scene();
  public readonly overlayCamera: THREE.PerspectiveCamera;
  public readonly root = new THREE.Group();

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
    this.overlayScene.add(hemi, key);

    this.root.position.copy(this.basePos);
    this.root.add(this.gunSlot);
    this.overlayCamera.add(this.root);

    this.flashMat = new THREE.MeshBasicMaterial({
      color: 0xffc66b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), this.flashMat);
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
    const localMuzzle = this.flashMesh.position
      .clone()
      .add(this.root.position)
      .applyQuaternion(mainCamera.quaternion)
      .add(mainCamera.position);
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
    this.bindAnimatedParts(this.gunMesh);
    this.gunSlot.add(this.gunMesh);

    const muzzleZ = weaponId === 'sniper' ? -0.9 : weaponId === 'shotgun' ? -0.66 : -0.65;
    this.flashMesh.position.set(0, 0.015, muzzleZ);
    this.flashLight.position.set(0, 0.04, muzzleZ);

    this.equipAnim = immediate ? 0 : 1;

    void ModelRegistry.getInstance()
      .loadWeaponModel(weaponId)
      .then((glb) => {
        if (!glb || this.currentWeapon !== weaponId) return;
        if (this.gunMesh) {
          this.disposeGroup(this.gunMesh);
          this.gunSlot.remove(this.gunMesh);
        }
        this.gunMesh = glb;
        this.magPart = null;
        this.boltPart = null;
        this.gunSlot.add(glb);
      });
  }

  public triggerRecoil(weaponId: WeaponId): void {
    const kick = weaponId === 'sniper' ? 0.13 : weaponId === 'shotgun' ? 0.11 : 0.05;
    const lift = weaponId === 'sniper' ? 0.22 : weaponId === 'shotgun' ? 0.18 : 0.08;
    this.recoilZ = Math.min(0.16, this.recoilZ + kick);
    this.recoilPitch = Math.min(0.28, this.recoilPitch + lift);
    this.flashTimer = 0.055;
    this.flashMat.color.setHex(weaponId === 'sniper' ? 0x5be3ff : 0xffc66b);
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
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      this.flashMesh.visible = true;
      this.flashMat.opacity = this.flashTimer / 0.055;
      this.flashLight.intensity = (this.flashTimer / 0.055) * 8;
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
    this.root.rotation.set(
      this.recoilPitch + reloadPitch - this.equipAnim * 0.25,
      0,
      reloadRoll
    );
  }

  public dispose(): void {
    if (this.gunMesh) this.disposeGroup(this.gunMesh);
    this.flashMesh.geometry.dispose();
    this.flashMat.dispose();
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
