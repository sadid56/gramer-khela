import { AnimationController, type Gait } from './character/AnimationController';
import * as THREE from 'three';
import type { PlayerRole } from '@shared/protocol';
import type { WeaponId } from '@shared/weapons';
import { ModelRegistry } from '@/game/ModelRegistry';
import { buildGunModel } from '@/game/WeaponViewModel';

export class PlayerAvatar {
  public readonly group = new THREE.Group();
  private bodyMat: THREE.MeshStandardMaterial;
  private accentMat: THREE.MeshBasicMaterial;
  private visorMat: THREE.MeshBasicMaterial;
  private revealShell: THREE.Mesh;
  private revealMat: THREE.MeshBasicMaterial;
  private beaconRing: THREE.Mesh;
  private beaconMat: THREE.MeshBasicMaterial;
  private statusShell: THREE.Mesh;
  private statusMat: THREE.MeshBasicMaterial;
  private leftLeg: THREE.Mesh;
  private rightLeg: THREE.Mesh;
  private proceduralBody = new THREE.Group();
  private controller?: AnimationController;
  private customCharacter: THREE.Group | null = null;
  private disposed = false;
  private weaponMount = new THREE.Group();
  private heldGun: THREE.Group | null = null;
  private heldWeaponId: WeaponId | null = null;
  private walkPhase = 0;
  private currentRole: PlayerRole = 'hider';

  constructor(isDecoy = false) {
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: isDecoy ? 0x2c2018 : 0x261d17,
      roughness: 0.55,
      metalness: 0.4,
      transparent: true,
      opacity: isDecoy ? 0.58 : 1,
    });

    this.accentMat = new THREE.MeshBasicMaterial({
      color: isDecoy ? 0x52e5ff : 0xffa033,
      transparent: true,
      opacity: isDecoy ? 0.72 : 1,
    });

    this.visorMat = new THREE.MeshBasicMaterial({
      color: isDecoy ? 0x6ef0ff : 0xffc15e,
      transparent: true,
      opacity: isDecoy ? 0.85 : 1,
    });

    const legGeo = new THREE.BoxGeometry(0.2, 0.68, 0.22);
    this.leftLeg = new THREE.Mesh(legGeo, this.bodyMat);
    this.leftLeg.position.set(-0.15, 0.34, 0);
    this.proceduralBody.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, this.bodyMat);
    this.rightLeg.position.set(0.15, 0.34, 0);
    this.proceduralBody.add(this.rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.32), this.bodyMat);
    torso.position.set(0, 1.02, 0);
    this.proceduralBody.add(torso);

    const chestStrip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.34), this.accentMat);
    chestStrip.position.set(0, 1.12, 0);
    this.proceduralBody.add(chestStrip);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), this.bodyMat);
    head.position.set(0, 1.56, 0);
    this.proceduralBody.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.06), this.visorMat);
    visor.position.set(0, 1.58, -0.17);
    this.proceduralBody.add(visor);

    this.group.add(this.proceduralBody);

    void ModelRegistry.getInstance()
      .loadCharacterModel()
      .then((glb) => {
        if (!glb || this.disposed) return;
        this.proceduralBody.visible = false;
        this.customCharacter = glb;
        this.controller = new AnimationController(glb);
        this.group.add(glb);
      });

    this.revealMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    this.revealShell = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.96, 4, 8), this.revealMat);
    this.revealShell.position.set(0, 0.92, 0);
    this.revealShell.renderOrder = 999;
    this.revealShell.visible = false;
    this.group.add(this.revealShell);

    this.beaconMat = new THREE.MeshBasicMaterial({
      color: 0xff7b29,
      transparent: true,
      opacity: 0,
      depthTest: false,
    });
    this.beaconRing = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), this.beaconMat);
    this.beaconRing.position.set(0, 2.25, 0);
    this.beaconRing.renderOrder = 1000;
    this.beaconRing.visible = false;
    this.group.add(this.beaconRing);

    this.statusMat = new THREE.MeshBasicMaterial({
      color: 0x5be3ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.statusShell = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.9), this.statusMat);
    this.statusShell.position.set(0, 0.95, 0);
    this.statusShell.visible = false;
    this.group.add(this.statusShell);

    this.weaponMount.position.set(0.32, 1.05, -0.22);
    this.weaponMount.scale.setScalar(0.9);
    this.group.add(this.weaponMount);
  }

  public setWeapon(weaponId: WeaponId | null): void {
    if (this.heldWeaponId === weaponId) return;
    this.heldWeaponId = weaponId;

    if (this.heldGun) {
      this.heldGun.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      this.weaponMount.remove(this.heldGun);
      this.heldGun = null;
    }

    if (weaponId) {
      this.heldGun = buildGunModel(weaponId);
      this.weaponMount.add(this.heldGun);
    }
  }

  public setRole(role: PlayerRole): void {
    if (this.currentRole === role) return;
    this.currentRole = role;
    if (role === 'seeker') {
      this.bodyMat.color.setHex(0x1f0d0a);
      this.accentMat.color.setHex(0xff3d14);
      this.visorMat.color.setHex(0xff5522);
    } else if (role === 'fighter') {
      this.bodyMat.color.setHex(0x1c1c24);
      this.accentMat.color.setHex(0xff9d2e);
      this.visorMat.color.setHex(0xffb84d);
    } else {
      this.bodyMat.color.setHex(0x241d17);
      this.accentMat.color.setHex(0xffa73b);
      this.visorMat.color.setHex(0x5be3ff);
    }
  }

  public gesture(name: 'Interact' | '2H_Ranged_Shoot' | '2H_Ranged_Reload') {
    this.controller?.trigger(name);
  }

  public updateVisuals(
    dt: number,
    speed: number,
    cloakAlpha: number,
    revealIntensity: number,
    frozen: boolean,
    hasBomb: boolean,
    elapsed: number,
    grounded: boolean,
    gait: Gait
  ): void {
    if (!frozen && speed > 0.3) {
      this.walkPhase += dt * Math.min(14, speed * 1.6);
      const swing = Math.sin(this.walkPhase) * 0.42;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
    }

    const alpha = Math.max(0.08, Math.min(1, cloakAlpha));
    this.controller?.update(
      dt,
      speed,
      grounded,
      frozen,
      alpha,
      this.currentRole === 'seeker',
      !!this.heldWeaponId,
      gait
    );
    this.bodyMat.opacity = alpha;
    this.accentMat.opacity = alpha * 0.9;
    this.visorMat.opacity = Math.max(0.14, alpha);
    this.bodyMat.depthWrite = alpha > 0.5;

    if (frozen) {
      this.statusShell.visible = true;
      this.statusMat.color.setHex(0x5be3ff);
      this.statusMat.opacity = 0.42;
      this.statusShell.scale.set(1, 1, 1);
    } else if (hasBomb) {
      const pulse = 0.85 + 0.25 * Math.sin(elapsed * 14);
      this.statusShell.visible = true;
      this.statusMat.color.setHex(0xff3314);
      this.statusMat.opacity = 0.36;
      this.statusShell.scale.set(pulse, 1.02, pulse);
    } else {
      this.statusShell.visible = false;
    }

    if (revealIntensity > 0.01) {
      this.revealShell.visible = true;
      this.beaconRing.visible = true;
      this.revealMat.opacity = revealIntensity * 0.9;
      this.beaconMat.opacity = revealIntensity;
      this.beaconRing.rotation.y += dt * 4.5;
    } else {
      this.revealShell.visible = false;
      this.beaconRing.visible = false;
    }
  }

  public updateDecoyFlicker(dt: number, elapsed: number, remainingFrac: number): void {
    const flicker = 0.45 + 0.2 * Math.sin(elapsed * 24);
    const fade = Math.min(1, remainingFrac * 2.5);
    this.controller?.update(dt, 0, true, false, flicker * fade, false, false);
    this.bodyMat.opacity = flicker * fade;
    this.accentMat.opacity = 0.85 * fade;
    this.visorMat.opacity = 0.95 * fade;
    this.bodyMat.depthWrite = false;
  }

  public dispose(): void {
    this.disposed = true;
    this.controller?.dispose();
    this.setWeapon(null);
    if (this.customCharacter) {
      this.customCharacter.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh) obj.skeleton.dispose();
      });
      this.group.remove(this.customCharacter);
      this.customCharacter = null;
    }
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.bodyMat.dispose();
    this.accentMat.dispose();
    this.visorMat.dispose();
    this.revealMat.dispose();
    this.beaconMat.dispose();
    this.statusMat.dispose();
  }
}
