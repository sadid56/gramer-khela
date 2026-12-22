import * as T from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import type { MapDecorKind } from '@shared/maps/types';

const surfaces = {
  village: 'brick_wall_001',
  reactor: 'rusty_metal_02',
  bazaar: 'sandstone_blocks_05',
  citadel: 'snow_02',
};

export class SurfaceLibrary {
  private maps = new Map<string, Promise<T.Texture>>();
  private owned = new Set<T.Texture>();
  private sky?: T.DataTexture;
  private loader = new T.TextureLoader();
  private generation = 0;

  apply(material: T.MeshStandardMaterial, name: MapDecorKind | 'grass' | 'soil', repeat: number) {
    const asset =
      name === 'grass' ? 'aerial_grass_rock' : name === 'soil' ? 'brown_mud_03' : surfaces[name];
    for (const fallback of [material.map, material.bumpMap]) if (fallback) this.owned.add(fallback);
    const generation = this.generation;
    for (const channel of ['Diffuse', 'nor_gl', 'Rough'] as const) {
      const key = asset + channel;
      const assign = (source: T.Texture) => {
        if (generation !== this.generation) return;
        // UV transforms live on the texture, while clones share a single GPU source.
        const texture = source.repeat.x === repeat ? source : source.clone();
        texture.repeat.setScalar(repeat);
        this.owned.add(texture);
        if (channel === 'Diffuse') material.map = texture;
        else if (channel === 'nor_gl') {
          material.normalMap = texture;
          material.bumpMap = null;
          material.normalScale.setScalar(name === 'grass' ? 0.55 : 0.8);
        } else material.roughnessMap = texture;
        material.needsUpdate = true;
      };
      let request = this.maps.get(key);
      if (!request) {
        request = this.loader
          .loadAsync('/textures/' + asset + '_' + channel + '.jpg')
          .then((texture) => {
            if (generation !== this.generation) {
              texture.dispose();
              return texture;
            }
            this.owned.add(texture);
            texture.wrapS = texture.wrapT = T.RepeatWrapping;
            texture.repeat.setScalar(repeat);
            texture.anisotropy = 4;
            if (channel === 'Diffuse') texture.colorSpace = T.SRGBColorSpace;
            return texture;
          });
        this.maps.set(key, request);
      }
      void request.then(assign, () => {
        /* Keep the procedural material if offline. */
      });
    }
  }

  illuminate(scene: T.Scene, decor: MapDecorKind) {
    const generation = this.generation;
    new HDRLoader().load('/textures/kloofendal_48d_partly_cloudy_puresky_hdri.hdr', (sky) => {
      if (this.generation !== generation) {
        sky.dispose();
        return;
      }
      this.sky = sky;
      sky.mapping = T.EquirectangularReflectionMapping;
      scene.environment = sky;
      scene.environmentIntensity = decor === 'citadel' ? 0.48 : 0.32;
      scene.background = sky;
      scene.backgroundIntensity = decor === 'citadel' ? 0.45 : 0.86;
    });
  }

  clear(scene: T.Scene) {
    this.generation++;
    scene.environment = null;
    scene.background = null;
    this.sky?.dispose();
    this.sky = undefined;
    this.owned.forEach((t) => t.dispose());
    this.owned.clear();
    this.maps.clear();
  }
}
