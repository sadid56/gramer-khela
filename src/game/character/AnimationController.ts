import * as T from 'three';
export type Gait =
  'Walking_A' | 'Walking_Backwards' | 'Running_A' | 'Running_Strafe_Left' | 'Running_Strafe_Right';

export function movementClip(vx: number, vz: number, yaw: number): Gait {
  const forward = -vx * Math.sin(yaw) - vz * Math.cos(yaw);
  const right = vx * Math.cos(yaw) - vz * Math.sin(yaw);
  if (Math.abs(right) > Math.abs(forward) * 1.12)
    return right > 0 ? 'Running_Strafe_Right' : 'Running_Strafe_Left';
  if (forward < 0) return 'Walking_Backwards';
  return Math.hypot(vx, vz) > 6 ? 'Running_A' : 'Walking_A';
}

export class AnimationController {
  private mixer: T.AnimationMixer;
  private action?: T.AnimationAction;
  private gesture?: T.AnimationAction;
  private clips: T.AnimationClip[];
  private materials: T.MeshStandardMaterial[] = [];
  constructor(model: T.Group) {
    this.mixer = new T.AnimationMixer(model);
    this.clips = model.animations;
    model.rotation.y = Math.PI;
    model.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial) {
        obj.material = obj.material.clone();
        obj.material.transparent = true;
        this.materials.push(obj.material);
      }
    });
  }
  trigger(name: 'Interact' | '2H_Ranged_Shoot' | '2H_Ranged_Reload') {
    const clip = this.clips.find((c) => c.name === name);
    if (!clip) return;
    this.gesture?.stop();
    this.gesture = this.mixer.clipAction(clip).reset().setLoop(T.LoopOnce, 1).play();
    this.gesture.clampWhenFinished = true;
    this.action?.fadeOut(0.06);
    this.action = undefined;
  }
  update(
    dt: number,
    speed: number,
    grounded: boolean,
    frozen: boolean,
    alpha: number,
    seeker: boolean,
    armed: boolean,
    gait: Gait = 'Walking_A'
  ) {
    const name = !grounded ? 'Jump_Idle' : speed > 0.4 ? gait : armed ? '2H_Ranged_Aiming' : 'Idle';
    const clip =
      this.clips.find((c) => c.name === name) ?? this.clips.find((c) => c.name === 'Walking_A');
    if (clip && !frozen && !this.gesture?.isRunning() && clip !== this.action?.getClip()) {
      this.action?.fadeOut(0.16);
      this.action = this.mixer.clipAction(clip).reset().fadeIn(0.16).play();
      if (this.gesture) {
        this.gesture.fadeOut(0.16);
        this.gesture = undefined;
      }
    }
    if (!frozen) {
      if (this.action && grounded && speed > 0.4)
        this.action.timeScale = T.MathUtils.clamp(speed / (speed > 6 ? 8 : 4), 0.8, 1.35);
      this.mixer.update(dt);
    }
    for (const mat of this.materials) {
      mat.opacity = alpha;
      mat.depthWrite = alpha > 0.5;
      mat.emissive.setHex(seeker ? 0x661104 : 0);
      mat.color.setHex(frozen ? 0x80dcff : 0xffffff);
    }
  }
  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.materials.forEach((m) => m.dispose());
  }
}
