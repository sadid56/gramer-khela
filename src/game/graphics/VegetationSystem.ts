import { onDirt } from '../assets/Terrain';
import * as T from 'three';
import type { MapDefinition } from '@shared/maps/types';

export function meadow(map: MapDefinition, time: { value: number }, touch = false) {
  const geometry = new T.BufferGeometry();
  const positions: number[] = [],
    colors: number[] = [];
  let seed = 53;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const color = new T.Color();
  for (let i = 0; i < (touch ? 7500 : 17000); i++) {
    const x = (random() * 2 - 1) * map.halfSize,
      z = (random() * 2 - 1) * map.halfSize;
    if (
      onDirt(x, z) ||
      map.boxes.some((b) => b.minY === 0 && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)
    )
      continue;
    const size = (0.06 + random() * 0.15) * (0.8 + 0.35 * Math.sin(x * 1.1 + Math.sin(z)));
    color.setHSL(0.18 + random() * 0.08, 0.48, 0.23 + random() * 0.22);
    for (let j = 0; j < 4; j++) {
      const a = random() * Math.PI * 2,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const px = x + dx * 0.065,
        pz = z + dz * 0.065;
      positions.push(
        px - dz * 0.016,
        0,
        pz + dx * 0.016,
        px + dz * 0.016,
        0,
        pz - dx * 0.016,
        px + dx * 0.05,
        size,
        pz + dz * 0.05
      );
      for (const l of [0.33, 0.33, 1.25]) colors.push(color.r * l, color.g * l, color.b * l);
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 1 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = time;
    shader.vertexShader =
      'uniform float windTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 transformed.x += position.y * (0.21*sin(windTime*2.3+position.z+position.x*.7)+0.13*sin(windTime*3.5+position.z*2.1));`
      );
  };
  const mesh = new T.Mesh(geometry, mat);
  mesh.receiveShadow = true;
  return mesh;
}
