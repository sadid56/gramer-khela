import * as THREE from 'three';
import { getMap, type ArenaRamp, type MapDefinition } from '@shared/maps/index';
import type { MapId } from '@shared/protocol';
import { ModelRegistry } from '@/game/ModelRegistry';
import { ProceduralTextures } from '@/game/ProceduralTextures';

export class ArenaBuilder {
  private scene: THREE.Scene;
  private group = new THREE.Group();
  private lightGroup = new THREE.Group();
  private fog: THREE.FogExp2;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private coreLight: THREE.PointLight;
  private accentLights: THREE.PointLight[] = [];
  private emissiveStripMats: THREE.MeshBasicMaterial[] = [];
  private coreRingMat: THREE.MeshBasicMaterial | null = null;
  private animatedProps: THREE.Object3D[] = [];
  private ambientPoints: THREE.Points | null = null;
  private highQuality = true;
  private currentMap: MapDefinition;
  private blackoutBlend = 0;
  private baseFogColor = new THREE.Color();
  private baseStripColor = new THREE.Color();

  constructor(scene: THREE.Scene, initialMapId: MapId = 'sector_09') {
    this.scene = scene;
    this.currentMap = getMap(initialMapId);
    this.fog = new THREE.FogExp2(this.currentMap.theme.fogColor, this.currentMap.theme.fogDensity);
    this.scene.fog = this.fog;

    this.hemiLight = new THREE.HemisphereLight(0xfff8e8, 0x4d6b3b, 1.55);
    this.dirLight = new THREE.DirectionalLight(0xffe4b0, 1.75);
    this.dirLight.position.set(24, 38, 18);
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 110;
    const d = 34;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0008;
    this.coreLight = new THREE.PointLight(0xffc86b, 22, 36, 1.4);
    this.coreLight.position.set(0, 5.2, 0);

    this.scene.add(this.hemiLight, this.dirLight, this.coreLight, this.lightGroup, this.group);
    this.buildCurrentMap();
  }

  public setHighQuality(enabled: boolean): void {
    this.highQuality = enabled;
    this.dirLight.castShadow = enabled;
    if (this.ambientPoints) this.ambientPoints.visible = enabled;
  }

  public getMap(): MapDefinition {
    return this.currentMap;
  }

  public loadMap(mapId: MapId): void {
    if (this.currentMap.id === mapId) return;
    this.clearCurrentMap();
    this.currentMap = getMap(mapId);
    this.buildCurrentMap();
  }

  public update(dt: number, blackout: boolean, blindfolded: boolean, elapsed: number): void {
    const theme = this.currentMap.theme;

    for (let i = 0; i < this.animatedProps.length; i++) {
      const obj = this.animatedProps[i];
      if (obj.userData.driftCloud) {
        obj.position.x += dt * 0.65;
        if (obj.position.x > 64) obj.position.x = -64;
      } else {
        obj.rotation.y += dt * (i % 2 === 0 ? 0.65 : -0.5);
        if (obj.userData.bobBaseY !== undefined) {
          obj.position.y = (obj.userData.bobBaseY as number) + Math.sin(elapsed * 2 + i) * 0.22;
        }
      }
    }

    if (this.ambientPoints && this.ambientPoints.visible) {
      this.ambientPoints.rotation.y += dt * 0.03;
      this.ambientPoints.position.y = Math.sin(elapsed * 0.6) * 0.4;
    }

    if (blindfolded) {
      this.fog.density = 0.24;
      this.fog.color.setHex(0x040303);
      this.hemiLight.intensity = 0.08;
      this.dirLight.intensity = 0.05;
      this.coreLight.intensity = 3;
      for (const pt of this.accentLights) pt.intensity = 1.5;
      return;
    }

    const target = blackout ? 1 : 0;
    this.blackoutBlend += (target - this.blackoutBlend) * Math.min(1, dt * 2.5);
    const b = this.blackoutBlend;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);

    this.fog.density = theme.fogDensity + b * 0.036;
    this.fog.color.setRGB(
      this.baseFogColor.r * (1 - b) + 0.045 * b,
      this.baseFogColor.g * (1 - b) + 0.01 * b,
      this.baseFogColor.b * (1 - b) + 0.01 * b
    );

    this.hemiLight.intensity = theme.hemiIntensity * (1 - b * 0.8);
    this.dirLight.intensity = theme.dirIntensity * (1 - b * 0.84);
    this.coreLight.intensity = (theme.outdoor ? 18 : 34) * (1 - b * 0.35) + b * pulse * 18;

    for (const pt of this.accentLights) {
      pt.intensity = 16 * (1 - b * 0.65) + b * pulse * 6;
    }

    const r = this.baseStripColor.r * (1 - b) + 1.0 * b;
    const g = this.baseStripColor.g * (1 - b) + (0.18 + pulse * 0.16) * b;
    const bl = this.baseStripColor.b * (1 - b) + 0.06 * b;
    for (const mat of this.emissiveStripMats) {
      mat.color.setRGB(r, g, bl);
    }
    this.coreRingMat?.color.setRGB(r, g, bl);
  }

  public dispose(): void {
    this.clearCurrentMap();
  }

  private clearCurrentMap(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.group.clear();
    this.lightGroup.clear();
    this.accentLights = [];
    this.emissiveStripMats = [];
    this.animatedProps = [];
    this.ambientPoints = null;
    this.coreRingMat = null;
  }

  private buildCurrentMap(): void {
    const map = this.currentMap;
    const theme = map.theme;

    this.scene.background = new THREE.Color(theme.background);
    this.baseFogColor.setHex(theme.fogColor);
    this.baseStripColor.setHex(theme.stripPrimary);
    this.fog.color.setHex(theme.fogColor);
    this.fog.density = theme.fogDensity;

    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.dirLight.color.setHex(theme.dirColor);
    this.dirLight.intensity = theme.dirIntensity;
    this.coreLight.color.setHex(theme.pointColor);

    for (const [lx, ly, lz] of map.lightPoints) {
      const pt = new THREE.PointLight(theme.pointColor, 16, 28, 1.5);
      pt.position.set(lx, ly, lz);
      this.lightGroup.add(pt);
      this.accentLights.push(pt);
    }

    this.coreRingMat = new THREE.MeshBasicMaterial({
      color: theme.stripPrimary,
      transparent: true,
      opacity: 0.88,
    });

    this.buildFloorAndSky(map);
    this.buildBoxes(map);
    this.buildRamps(map);
    this.buildGroundMarkings(map);
    this.buildSignatureDecor(map);
    this.buildAmbientParticles(map);
    this.applyShadowFlags();
    this.setHighQuality(this.highQuality);
  }

  private buildAmbientParticles(map: MapDefinition): void {
    const count = 120;
    const positions = new Float32Array(count * 3);
    const span = map.halfSize * 1.9;
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * span;
      positions[i * 3 + 1] = 0.8 + Math.random() * 8.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * span;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const color =
      map.theme.decor === 'citadel'
        ? 0xd6f8ff
        : map.theme.decor === 'reactor'
          ? 0xff9d3b
          : 0xfff0b8;
    const mat = new THREE.PointsMaterial({
      color,
      size: map.theme.decor === 'citadel' ? 0.18 : 0.14,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.ambientPoints = pts;
    this.group.add(pts);
  }

  private applyShadowFlags(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const isGround = obj.rotation.x < -1.4;
        obj.receiveShadow = true;
        obj.castShadow = !isGround && !(obj.material instanceof THREE.MeshBasicMaterial);
      }
    });
  }

  private createStripMat(colorHex: number): THREE.MeshBasicMaterial {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    this.emissiveStripMats.push(mat);
    return mat;
  }

  private createTileFloorTexture(map: MapDefinition): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = map.theme.floorPrimary;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = map.theme.floorSecondary;
      ctx.fillRect(4, 4, size / 2 - 8, size / 2 - 8);
      ctx.fillRect(size / 2 + 4, size / 2 + 4, size / 2 - 8, size / 2 - 8);
      ctx.strokeStyle = map.theme.gridColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createSkyTexture(top: string, horizon: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, top);
      grad.addColorStop(0.45, '#72bce0');
      grad.addColorStop(0.62, horizon);
      grad.addColorStop(1, horizon);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildFloorAndSky(map: MapDefinition): void {
    const isVillage = map.theme.decor === 'village';
    const floorTex = isVillage
      ? ProceduralTextures.createVillageGrass()
      : this.createTileFloorTexture(map);

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: isVillage ? 0.92 : 0.72,
      metalness: isVillage ? 0.04 : 0.22,
    });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(map.halfSize * 2, map.halfSize * 2),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);

    if (!map.theme.outdoor) {
      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(map.halfSize * 2, map.halfSize * 2),
        new THREE.MeshStandardMaterial({ color: map.theme.background, roughness: 0.95 })
      );
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = map.wallHeight;
      this.group.add(ceiling);

      const beamMat = new THREE.MeshStandardMaterial({ color: map.theme.wallColor, roughness: 0.7, metalness: 0.4 });
      const stripMat = this.createStripMat(map.theme.stripPrimary);
      for (let z = -20; z <= 20; z += 10) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(map.halfSize * 2, 0.45, 0.7), beamMat);
        beam.position.set(0, map.wallHeight - 0.22, z);
        this.group.add(beam);

        const bar = new THREE.Mesh(new THREE.BoxGeometry(map.halfSize * 1.6, 0.08, 0.14), stripMat);
        bar.position.set(0, map.wallHeight - 0.5, z);
        this.group.add(bar);
      }
      return;
    }

    if (isVillage) {
      const outerMeadow = new THREE.Mesh(
        new THREE.PlaneGeometry(200, 200),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 })
      );
      outerMeadow.rotation.x = -Math.PI / 2;
      outerMeadow.position.y = -0.08;
      this.group.add(outerMeadow);

      const dirtTex = ProceduralTextures.createPackedDirt();
      const dirtCenter = new THREE.Mesh(
        new THREE.CircleGeometry(12.2, 40),
        new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.92 })
      );
      dirtCenter.rotation.x = -Math.PI / 2;
      dirtCenter.position.y = 0.015;
      this.group.add(dirtCenter);
    }

    if (map.theme.skyTop && map.theme.skyHorizon) {
      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(120, 24, 16),
        new THREE.MeshBasicMaterial({
          map: this.createSkyTexture(map.theme.skyTop, map.theme.skyHorizon),
          side: THREE.BackSide,
          fog: false,
        })
      );
      this.group.add(skyDome);
    }

    const sunColor =
      map.theme.decor === 'citadel'
        ? 0xb8f3ff
        : map.theme.decor === 'bazaar'
          ? 0xffe6a3
          : 0xfff3c4;
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: sunColor, fog: false })
    );
    sun.position.set(38, 36, -48);
    this.group.add(sun);
  }

  private buildBoxes(map: MapDefinition): void {
    const isVillage = map.theme.decor === 'village';
    const surfaceTex = isVillage
      ? ProceduralTextures.createBrickPlaster()
      : map.theme.decor === 'bazaar'
        ? ProceduralTextures.createSandstone()
        : map.theme.decor === 'citadel'
          ? ProceduralTextures.createGlacierIce()
          : ProceduralTextures.createBrushedMetal();
    const redTinTex = isVillage ? ProceduralTextures.createTinRoof('#b34934', '#cc5c45') : null;
    const tealTinTex = isVillage ? ProceduralTextures.createTinRoof('#347485', '#448da0') : null;
    const dirtTex = isVillage ? ProceduralTextures.createPackedDirt() : null;

    const wallMat = new THREE.MeshStandardMaterial({
      color: isVillage ? 0xffffff : map.theme.wallColor,
      map: surfaceTex,
      bumpMap: surfaceTex,
      bumpScale: 0.04,
      roughness: map.theme.decor === 'citadel' ? 0.35 : 0.82,
      metalness: map.theme.decor === 'reactor' ? 0.45 : map.theme.decor === 'citadel' ? 0.25 : 0.08,
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      color: isVillage ? 0xebd7bc : map.theme.pillarColor,
      map: surfaceTex,
      bumpMap: surfaceTex,
      bumpScale: 0.04,
      roughness: map.theme.decor === 'citadel' ? 0.3 : 0.72,
      metalness: map.theme.decor === 'reactor' ? 0.48 : map.theme.decor === 'citadel' ? 0.28 : 0.12,
    });
    const blockMat = new THREE.MeshStandardMaterial({
      color: isVillage ? 0xf2e3cc : map.theme.blockColor,
      map: surfaceTex,
      bumpMap: surfaceTex,
      bumpScale: 0.03,
      roughness: map.theme.decor === 'citadel' ? 0.32 : 0.78,
      metalness: map.theme.decor === 'reactor' ? 0.42 : 0.1,
    });
    const platMat = new THREE.MeshStandardMaterial({
      color: isVillage ? 0xd9be98 : map.theme.platformColor,
      map: dirtTex ?? surfaceTex,
      roughness: 0.8,
      metalness: 0.12,
    });
    const roofRedMat = new THREE.MeshStandardMaterial({
      map: redTinTex ?? undefined,
      bumpMap: redTinTex ?? undefined,
      bumpScale: 0.06,
      roughness: 0.52,
      metalness: 0.35,
    });
    const roofTealMat = new THREE.MeshStandardMaterial({
      map: tealTinTex ?? undefined,
      bumpMap: tealTinTex ?? undefined,
      bumpScale: 0.06,
      roughness: 0.52,
      metalness: 0.35,
    });
    const woodCapMat = new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.85 });

    const primaryStrip = this.createStripMat(map.theme.stripPrimary);
    const secondaryStrip = this.createStripMat(map.theme.stripSecondary);

    for (const b of map.boxes) {
      const w = b.maxX - b.minX;
      const h =
        b.kind === 'wall' && map.theme.outdoor
          ? isVillage
            ? 2.8
            : 5.6
          : b.maxY - b.minY;
      const d = b.maxZ - b.minZ;
      const cx = (b.minX + b.maxX) / 2;
      const cy = b.minY + h / 2;
      const cz = (b.minZ + b.maxZ) / 2;

      const mat =
        b.kind === 'wall'
          ? wallMat
          : b.kind === 'pillar'
            ? pillarMat
            : b.kind === 'platform'
              ? platMat
              : blockMat;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(cx, cy, cz);
      this.group.add(mesh);

      if (isVillage) {
        if (b.kind === 'wall') {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16), roofRedMat);
          cap.position.set(cx, h + 0.08, cz);
          this.group.add(cap);
        } else if (b.kind === 'pillar') {
          const roof = new THREE.Mesh(
            new THREE.ConeGeometry(Math.max(w, d) * 0.94, 1.55, 4),
            b.accent === 'orange' ? roofRedMat : roofTealMat
          );
          roof.rotation.y = Math.PI / 4;
          roof.position.set(cx, b.maxY + 0.78, cz);
          this.group.add(roof);
        } else if (b.kind === 'alcove') {
          const tinRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.16, d + 0.45), roofTealMat);
          tinRoof.position.set(cx, b.maxY + 0.09, cz);
          this.group.add(tinRoof);
        } else if (b.kind === 'block') {
          const coping = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.1, d + 0.08), woodCapMat);
          coping.position.set(cx, b.maxY + 0.055, cz);
          this.group.add(coping);
        }
        continue;
      }

      const trimMat = b.accent === 'orange' ? secondaryStrip : primaryStrip;

      if (b.kind === 'wall') {
        const isNS = w > d;
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(isNS ? w : w + 0.08, 0.14, isNS ? d + 0.08 : d),
          trimMat
        );
        trim.position.set(cx, map.theme.outdoor ? h + 0.08 : 3.8, cz);
        this.group.add(trim);
      } else if (b.kind === 'pillar') {
        for (const ringY of [0.35, h * 0.55, h - 0.35]) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08), trimMat);
          band.position.set(cx, b.minY + ringY, cz);
          this.group.add(band);
        }
      } else {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), trimMat);
        cap.position.set(cx, b.maxY + 0.045, cz);
        this.group.add(cap);
      }
    }
  }

  private buildRamps(map: MapDefinition): void {
    const isVillage = map.theme.decor === 'village';
    const rampMat = new THREE.MeshStandardMaterial({
      color: isVillage ? 0x9c6e44 : map.theme.blockColor,
      roughness: 0.78,
      metalness: 0.15,
    });
    const railMat = isVillage
      ? new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 })
      : this.createStripMat(map.theme.stripPrimary);

    for (const r of map.ramps) {
      this.addRampMesh(r, rampMat, railMat);
    }
  }

  private addRampMesh(r: ArenaRamp, rampMat: THREE.Material, railMat: THREE.Material): void {
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const h = r.highY - r.lowY;
    const run = r.axis === 'z' ? d : w;
    const slopeLen = Math.hypot(run, h);
    const angle = Math.atan2(h, run);

    const cx = (r.minX + r.maxX) / 2;
    const cy = (r.lowY + r.highY) / 2;
    const cz = (r.minZ + r.maxZ) / 2;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(r.axis === 'z' ? w : slopeLen, 0.22, r.axis === 'z' ? slopeLen : d),
      rampMat
    );
    deck.position.set(cx, cy - 0.11, cz);
    if (r.axis === 'z') {
      deck.rotation.x = r.direction === 1 ? -angle : angle;
    } else {
      deck.rotation.z = r.direction === 1 ? angle : -angle;
    }
    this.group.add(deck);

    const sideOffsets = r.axis === 'z' ? [-w / 2 + 0.1, w / 2 - 0.1] : [-d / 2 + 0.1, d / 2 - 0.1];
    for (const off of sideOffsets) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(r.axis === 'z' ? 0.12 : slopeLen, 0.1, r.axis === 'z' ? slopeLen : 0.12),
        railMat
      );
      if (r.axis === 'z') {
        rail.position.set(cx + off, cy + 0.06, cz);
        rail.rotation.x = r.direction === 1 ? -angle : angle;
      } else {
        rail.position.set(cx, cy + 0.06, cz + off);
        rail.rotation.z = r.direction === 1 ? angle : -angle;
      }
      this.group.add(rail);
    }
  }

  private buildGroundMarkings(map: MapDefinition): void {
    if (map.theme.decor === 'village') {
      const chalkMat = new THREE.MeshBasicMaterial({
        color: 0xf7f0df,
        transparent: true,
        opacity: 0.78,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.86, 40), chalkMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.032;
      this.group.add(ring);

      const dirtTex = ProceduralTextures.createPackedDirt();
      const pathMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.94 });
      const paths: [number, number, number, number][] = [
        [0, -18, 2.8, 13],
        [0, 18, 2.8, 13],
        [-18, 0, 11, 2.8],
        [18, 0, 11, 2.8],
      ];
      for (const [x, z, w, d] of paths) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat);
        p.rotation.x = -Math.PI / 2;
        p.position.set(x, 0.012, z);
        this.group.add(p);
      }
      return;
    }

    if (!this.coreRingMat) return;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.05, 48), this.coreRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    this.group.add(ring);

    const stripMat = this.createStripMat(map.theme.stripSecondary);
    const lanes: [number, number, number, number][] = [
      [0, -14, 0.24, 12],
      [0, 14, 0.24, 12],
      [-11, 0, 10, 0.24],
      [11, 0, 10, 0.24],
    ];
    for (const [x, z, w, d] of lanes) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), stripMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(x, 0.022, z);
      this.group.add(strip);
    }
  }

  private buildSignatureDecor(map: MapDefinition): void {
    if (map.theme.decor === 'village') {
      this.buildVillageDecor();
    } else if (map.theme.decor === 'reactor') {
      const ringMat1 = new THREE.MeshBasicMaterial({ color: 0xffaa3b });
      const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xff6e24 });
      const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.12, 10, 40), ringMat1);
      outerTorus.position.set(0, 5.4, 0);
      outerTorus.rotation.x = Math.PI / 3;
      this.group.add(outerTorus);
      this.animatedProps.push(outerTorus);

      const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.1, 10, 32), ringMat2);
      innerTorus.position.set(0, 5.4, 0);
      innerTorus.rotation.z = Math.PI / 4;
      this.group.add(innerTorus);
      this.animatedProps.push(innerTorus);
    } else if (map.theme.decor === 'bazaar') {
      const waterMat = new THREE.MeshBasicMaterial({
        color: 0x2ec4b6,
        transparent: true,
        opacity: 0.72,
      });
      const pool = new THREE.Mesh(new THREE.RingGeometry(1.7, 4.0, 32), waterMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 1.56;
      this.group.add(pool);

      const canopyColors = [0xe76f51, 0x2a9d8f, 0xf4a261, 0x2a9d8f];
      const stallCenters: [number, number][] = [
        [-12.25, -13.25],
        [12.25, -13.25],
        [-12.25, 13.25],
        [12.25, 13.25],
      ];
      stallCenters.forEach(([sx, sz], i) => {
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(6.4, 0.18, 4.4),
          new THREE.MeshStandardMaterial({ color: canopyColors[i], roughness: 0.8 })
        );
        canopy.position.set(sx, 3.48, sz);
        canopy.rotation.z = sx < 0 ? -0.14 : 0.14;
        this.group.add(canopy);
      });

      const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      const lanternSpots: [number, number, number][] = [
        [-8, 5.2, -8],
        [8, 5.2, -8],
        [-8, 5.2, 8],
        [8, 5.2, 8],
      ];
      for (const [lx, ly, lz] of lanternSpots) {
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), lanternMat);
        globe.position.set(lx, ly, lz);
        globe.userData.bobBaseY = ly;
        this.group.add(globe);
        this.animatedProps.push(globe);
      }
    } else if (map.theme.decor === 'citadel') {
      const crystalMat = new THREE.MeshBasicMaterial({
        color: 0x62ecff,
        transparent: true,
        opacity: 0.85,
      });
      const crystalSpots: [number, number, number, number][] = [
        [0, 6.2, 0, 1.3],
        [-12.5, 7.6, -12.5, 0.75],
        [12.5, 7.6, -12.5, 0.75],
        [-12.5, 7.6, 12.5, 0.75],
        [12.5, 7.6, 12.5, 0.75],
      ];
      for (const [cx, cy, cz, scale] of crystalSpots) {
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(scale, 0), crystalMat);
        crystal.position.set(cx, cy, cz);
        crystal.userData.bobBaseY = cy;
        this.group.add(crystal);
        this.animatedProps.push(crystal);
      }

      const spireMat = new THREE.MeshStandardMaterial({ color: 0x244257, roughness: 0.45, metalness: 0.35 });
      const spires: [number, number, number][] = [
        [-38, 22, -32],
        [38, 26, -30],
        [-36, 20, 34],
        [36, 24, 32],
      ];
      for (const [sx, sh, sz] of spires) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(7, sh, 5), spireMat);
        cone.position.set(sx, sh / 2 - 2, sz);
        this.group.add(cone);
      }
    }
  }

  private buildVillageDecor(): void {
    const barkTex = ProceduralTextures.createTreeBark();
    const shadowTex = ProceduralTextures.createContactShadow();
    const brickTex = ProceduralTextures.createBrickPlaster();
    const redTinTex = ProceduralTextures.createTinRoof('#b34934', '#cc5c45');

    const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
    const leafDeep = new THREE.MeshStandardMaterial({ color: 0x2a6630, roughness: 0.85 });
    const leafMid = new THREE.MeshStandardMaterial({ color: 0x3f8a3e, roughness: 0.85 });
    const leafSun = new THREE.MeshStandardMaterial({ color: 0x5ca64b, roughness: 0.82 });
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xd9a74a, roughness: 0.92 });
    const hutWallMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 });
    const tinRoofMat = new THREE.MeshStandardMaterial({
      map: redTinTex,
      bumpMap: redTinTex,
      bumpScale: 0.06,
      roughness: 0.5,
      metalness: 0.35,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    const addShadow = (x: number, z: number, radius: number) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), shadowMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.025, z);
      this.group.add(s);
    };

    const treePositions: [number, number, number][] = [
      [-34, 0, -24],
      [-36, 0, 8],
      [-33, 0, 28],
      [34, 0, -26],
      [36, 0, 6],
      [34, 0, 27],
      [-18, 0, -35],
      [18, 0, -35],
      [-18, 0, 35],
      [18, 0, 35],
    ];
    const treeFallbackGroup = new THREE.Group();
    treePositions.forEach(([tx, ty, tz], i) => {
      const trunkH = 5.6 + (i % 3) * 1.4;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, trunkH, 8), trunkMat);
      trunk.position.set(tx, ty + trunkH / 2, tz);
      treeFallbackGroup.add(trunk);

      const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.9 + (i % 2) * 0.5, 1), leafDeep);
      c1.position.set(tx, ty + trunkH + 1.0, tz);
      treeFallbackGroup.add(c1);

      const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), leafMid);
      c2.position.set(tx + 1.5, ty + trunkH + 0.5, tz - 0.9);
      treeFallbackGroup.add(c2);

      const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), leafSun);
      c3.position.set(tx - 1.3, ty + trunkH + 1.8, tz + 0.7);
      treeFallbackGroup.add(c3);

      addShadow(tx, tz, 4.2);
    });
    this.group.add(treeFallbackGroup);

    const mapIdAtBuild = this.currentMap.id;
    void ModelRegistry.getInstance()
      .loadPropModel('tree')
      .then((glb) => {
        if (!glb || this.currentMap.id !== mapIdAtBuild) return;
        treeFallbackGroup.visible = false;
        treePositions.forEach(([tx, ty, tz], i) => {
          const clone = glb.clone(true);
          clone.position.set(tx, ty, tz);
          clone.rotation.y = i * 1.1;
          this.group.add(clone);
        });
      });

    const hutFallbackGroup = new THREE.Group();
    const hutSpots: [number, number, number][] = [
      [-37, 0, -10],
      [37, 0, -10],
      [0, 0, -37],
      [0, 0, 37],
    ];
    for (const [hx, hy, hz] of hutSpots) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 6.2), hutWallMat);
      body.position.set(hx, hy + 2.1, hz);
      hutFallbackGroup.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(6.9, 2.8, 4), tinRoofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(hx, hy + 5.55, hz);
      hutFallbackGroup.add(roof);

      addShadow(hx, hz, 6.5);
    }
    this.group.add(hutFallbackGroup);

    void ModelRegistry.getInstance()
      .loadPropModel('hut')
      .then((glb) => {
        if (!glb || this.currentMap.id !== mapIdAtBuild) return;
        hutFallbackGroup.visible = false;
        for (const [hx, hy, hz] of hutSpots) {
          const clone = glb.clone(true);
          clone.position.set(hx, hy, hz);
          clone.rotation.y = Math.atan2(-hx, -hz);
          this.group.add(clone);
        }
      });

    const haySpots: [number, number][] = [
      [-14.5, -24],
      [14.5, 24],
      [-25, 13],
      [25, -13],
    ];
    for (const [hx, hz] of haySpots) {
      const stack = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 10), hayMat);
      stack.position.set(hx, 1.1, hz);
      this.group.add(stack);
      addShadow(hx, hz, 2.1);
    }

    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 32),
      new THREE.MeshBasicMaterial({ color: 0x2ca6c4, transparent: true, opacity: 0.85 })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(42, 0.02, 22);
    this.group.add(pond);

    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      fog: false,
    });
    const cloudSpots: [number, number, number][] = [
      [-34, 24, -26],
      [12, 28, -36],
      [-8, 26, 24],
      [34, 27, 14],
    ];
    for (const [cx, cy, cz] of cloudSpots) {
      const cloud = new THREE.Group();
      const p1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), cloudMat);
      p1.scale.set(2.2, 0.65, 1.1);
      const p2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), cloudMat);
      p2.position.set(2.4, 0.5, 0.4);
      p2.scale.set(1.6, 0.7, 1.0);
      const p3 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 1), cloudMat);
      p3.position.set(-2.2, 0.3, -0.3);
      p3.scale.set(1.5, 0.65, 1.0);
      cloud.add(p1, p2, p3);
      cloud.position.set(cx, cy, cz);
      cloud.userData.driftCloud = true;
      this.group.add(cloud);
      this.animatedProps.push(cloud);
    }
  }
}
