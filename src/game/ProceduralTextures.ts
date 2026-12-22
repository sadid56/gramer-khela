import * as THREE from 'three';

export class ProceduralTextures {
  public static createVillageGrass(): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = '#4a853c';
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 1400; i++) {
        const x = (i * 73) % size;
        const y = (i * 131) % size;
        ctx.fillStyle = i % 4 === 0 ? '#5c9c48' : i % 4 === 1 ? '#3e7331' : i % 4 === 2 ? '#6ca84f' : '#35662a';
        ctx.fillRect(x, y, 3, 10 + (i % 8));
      }

      for (let i = 0; i < 65; i++) {
        const x = (i * 197 + 23) % size;
        const y = (i * 251 + 41) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 130, 0.7)' : 'rgba(255, 250, 235, 0.65)';
        ctx.fillRect(x, y, 3, 3);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createPackedDirt(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = '#c49d6c';
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 900; i++) {
        const x = (i * 67) % size;
        const y = (i * 113) % size;
        ctx.fillStyle = i % 3 === 0 ? '#b38b59' : i % 3 === 1 ? '#d4b181' : '#9e7749';
        ctx.fillRect(x, y, 2 + (i % 4), 2 + (i % 3));
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createBrickPlaster(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = '#d9c3a5';
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 400; i++) {
        const x = (i * 59) % size;
        const y = (i * 89) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(155, 118, 82, 0.14)' : 'rgba(255, 246, 228, 0.18)';
        ctx.fillRect(x, y, 12, 8);
      }

      const brickH = 24;
      const brickW = 52;
      for (let row = 5; row < 11; row++) {
        const y = row * brickH;
        const offset = (row % 2) * (brickW / 2);
        for (let col = -1; col < 7; col++) {
          const x = col * brickW + offset;
          ctx.fillStyle = (row + col) % 3 === 0 ? '#a85a3e' : (row + col) % 3 === 1 ? '#b86848' : '#9c5138';
          ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createTinRoof(baseHex: string, ridgeHex: string): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);

      for (let x = 0; x < size; x += 16) {
        ctx.fillStyle = ridgeHex;
        ctx.fillRect(x, 0, 5, size);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.fillRect(x + 6, 0, 4, size);
      }

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createTreeBark(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(0, 0, size, size);
      for (let x = 0; x < size; x += 6) {
        ctx.fillStyle = x % 12 === 0 ? '#472d18' : '#6e492b';
        ctx.fillRect(x, 0, 3, size);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createContactShadow(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(12, 22, 10, 0.48)');
      grad.addColorStop(0.6, 'rgba(12, 22, 10, 0.2)');
      grad.addColorStop(1, 'rgba(12, 22, 10, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    return new THREE.CanvasTexture(canvas);
  }

  public static createSandstone(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#8d7158';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 650; i++) {
        const x = (i * 71) % size;
        const y = (i * 103) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 175, 0.16)' : 'rgba(65, 45, 30, 0.16)';
        ctx.fillRect(x, y, 8 + (i % 10), 4 + (i % 6));
      }
      ctx.strokeStyle = 'rgba(55, 38, 25, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);
      ctx.strokeRect(size / 2, 0, size / 2, size / 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createGlacierIce(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#3b647d';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 240; i++) {
        const x = (i * 83) % size;
        const y = (i * 127) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(180, 244, 255, 0.2)' : 'rgba(22, 52, 74, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 28, y + 8);
        ctx.lineTo(x + 12, y + 26);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createBrushedMetal(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1f1814';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 3) {
        ctx.fillStyle = y % 6 === 0 ? 'rgba(255, 180, 120, 0.05)' : 'rgba(0, 0, 0, 0.16)';
        ctx.fillRect(0, y, size, 2);
      }
      ctx.strokeStyle = 'rgba(255, 150, 60, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, size - 4, size - 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
