import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export class PostProcessor {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private aa = new FXAAPass();
  private output = new OutputPass();
  private enabled = true;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(1);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
      0.38,
      0.32,
      0.74
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.output);
    this.composer.addPass(this.aa);
    this.resize(width, height);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  public setBlackoutIntensity(blackout: boolean): void {
    this.bloomPass.strength = blackout ? 0.42 : 0.16;
  }

  public resize(width: number, height: number, ratio = this.renderer.getPixelRatio()) {
    // Size the composer in physical pixels once, including when quality changes.
    this.composer.setSize(Math.floor(width * ratio), Math.floor(height * ratio));
    this.bloomPass.setSize(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2)));
  }

  public render(overlayScene?: THREE.Scene, overlayCamera?: THREE.Camera): void {
    if (this.enabled) {
      try {
        this.composer.render();
      } catch {
        this.enabled = false;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (overlayScene && overlayCamera) {
      const prevAutoClear = this.renderer.autoClear;
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(overlayScene, overlayCamera);
      this.renderer.autoClear = prevAutoClear;
    }
  }

  public dispose(): void {
    this.output.dispose();
    this.aa.dispose();
    this.bloomPass.dispose();
    this.composer.dispose();
  }
}
