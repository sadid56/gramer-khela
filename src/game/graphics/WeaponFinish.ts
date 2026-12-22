import * as T from 'three';
import type { WeaponId } from '@shared/weapons';

function surface(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas.getContext('2d')!;
}

// The overlay shares these maps across all weapon swaps.
export class WeaponFinish {
  private metal: T.CanvasTexture;
  private walnut: T.CanvasTexture;
  private lens: T.CanvasTexture;
  private labels = new Map<WeaponId, T.CanvasTexture>();
  constructor() {
    const ctx = surface(512);
    let seed = 91;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pixels = ctx.createImageData(512, 512);
    for (let y = 0; y < 512; y++) {
      const grain = random() * 22;
      for (let x = 0; x < 512; x++) {
        const edge = Math.min(x, y, 511 - x, 511 - y);
        const value = 155 + grain + random() * 57 + Math.max(0, 5 - edge) * 12;
        const i = (y * 512 + x) * 4;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
        pixels.data[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    for (let i = 0; i < 550; i++) {
      const x = random() * 512,
        y = random() * 512;
      ctx.strokeStyle = i % 3 ? '#ffffff55' : '#16141055';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 32, y + random() * 14 - 7);
      ctx.stroke();
    }
    this.metal = new T.CanvasTexture(ctx.canvas);
    const wood = surface(512);
    wood.fillStyle = '#d79450';
    wood.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1300; i++) {
      const y = random() * 512;
      wood.beginPath();
      for (let x = 0; x <= 512; x += 4)
        wood.lineTo(x, y + 9 * Math.sin(x * 0.022 + y * 0.04) + 3 * Math.sin(y * 0.07 + x * 0.04));
      wood.strokeStyle = random() > 0.5 ? '#401e0966' : '#ffc78455';
      wood.stroke();
    }
    this.walnut = new T.CanvasTexture(wood.canvas);
    this.walnut.colorSpace = T.SRGBColorSpace;
    const lens = surface(128);
    const sky = lens.createLinearGradient(0, 0, 48, 128);
    sky.addColorStop(0, '#030d21');
    sky.addColorStop(0.34, '#588ea3');
    sky.addColorStop(0.49, '#c1f7ff');
    sky.addColorStop(0.51, '#173341');
    sky.addColorStop(1, '#020611');
    lens.fillStyle = sky;
    lens.fillRect(0, 0, 128, 128);
    lens.strokeStyle = '#121e26';
    lens.lineWidth = 1.5;
    lens.beginPath();
    lens.moveTo(0, 64);
    lens.lineTo(128, 64);
    lens.moveTo(64, 0);
    lens.lineTo(64, 128);
    lens.stroke();
    this.lens = new T.CanvasTexture(lens.canvas);
    this.lens.colorSpace = T.SRGBColorSpace;
  }
  apply(root: T.Group, id: WeaponId) {
    root.traverse((child) => {
      if (!(child instanceof T.Mesh) || !(child.material instanceof T.MeshStandardMaterial)) return;
      const mat = root.children[0]?.userData.viewModel
        ? (child.material = child.material.clone())
        : child.material;
      if (mat.map) return;
      if (mat.name === 'optic') {
        mat.map = this.lens;
        mat.color.setHex(0xffffff);
        mat.metalness = 0.24;
      } else if (mat.name === 'walnut') {
        mat.map = this.walnut;
        mat.color.setHex(0xc29a77);
        mat.roughness = 0.53;
      } else {
        mat.map = this.metal;
        mat.roughnessMap = this.metal;
        mat.color.multiplyScalar(1.45);
      }
      mat.needsUpdate = true;
    });
    let label = this.labels.get(id);
    if (!label) {
      const ctx = surface(256);
      ctx.scale(1, 3.6);
      ctx.fillStyle = '#e5e2cd';
      ctx.font = 'bold 37px monospace';
      ctx.fillText({ rifle: 'MK-14', sniper: 'AWP-9', shotgun: 'M870' }[id], 8, 36);
      ctx.font = '18px monospace';
      ctx.fillText('GK   /   NO. 0471', 8, 62);
      ctx.fillStyle = '#ffc05b';
      ctx.fillRect(205, 10, 32, 7);
      label = new T.CanvasTexture(ctx.canvas);
      label.colorSpace = T.SRGBColorSpace;
      label.anisotropy = 4;
      this.labels.set(id, label);
    }
    const stamp = new T.Mesh(
      new T.PlaneGeometry(0.068, 0.019),
      new T.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false, opacity: 0.78 })
    );
    stamp.rotation.y = -Math.PI / 2;
    stamp.position.set(
      -(id === 'shotgun' ? 0.0383 : id === 'rifle' ? 0.0343 : 0.0323),
      -0.01,
      0.079
    );
    root.add(stamp);
  }
  dispose() {
    this.metal.dispose();
    this.walnut.dispose();
    this.lens.dispose();
    this.labels.forEach((t) => t.dispose());
  }
}

export function flashTexture() {
  const ctx = surface(256);
  ctx.translate(128, 128);
  ctx.globalCompositeOperation = 'lighter';
  function flame(length: number, width: number) {
    ctx.save();
    ctx.scale(length, width);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.18, '#fff5ae');
    g.addColorStop(0.45, '#ff92008c');
    g.addColorStop(1, '#ff430000');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  flame(109, 109);
  for (let i = 0; i < 7; i++) {
    ctx.rotate(1.31);
    flame(62 + i * 10, 5 + i * 1.4);
  }
  const texture = new T.CanvasTexture(ctx.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
