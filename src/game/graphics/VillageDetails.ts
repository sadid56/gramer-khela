import * as T from 'three';
import type { MapDefinition } from '@shared/maps/types';

// A single mesh for the fronds. Each leaflet follows a curved rib, drooping at the tip.
export function palmGrove(time: { value: number }, touch = false) {
  const positions: number[] = [],
    colors: number[] = [];
  const group = new T.Group();
  const matrix = new T.Object3D();
  const count = touch ? 26 : 54;
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.14, 0.32, 1, 8),
    new T.MeshStandardMaterial({ color: 0x786449 }),
    count
  );
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996,
      r =
        (33 + 9 * Math.abs(Math.sin(i * 3.6))) /
        Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const x = r * Math.cos(angle),
      z = r * Math.sin(angle),
      h = 7 + 5 * Math.sin(i * 81) ** 2;
    matrix.position.set(x, h / 2 - 0.12, z);
    matrix.scale.set(1, h, 1);
    matrix.updateMatrix();
    trunks.setMatrixAt(i, matrix.matrix);
    for (let j = 0; j < (touch ? 9 : 13); j++) {
      const dir = i + j * 2.4,
        c = Math.cos(dir),
        s = Math.sin(dir);
      const color = new T.Color().setHSL(0.21 + 0.02 * Math.sin(i), 0.52, 0.18 + j * 0.014);
      function point(t: number, side: number) {
        const reach = t * (4 - j * 0.14),
          width = Math.sin(t * Math.PI) * side;
        positions.push(
          x + c * reach - s * width,
          h - 0.2 + t * (2 + j * 0.29) - t * t * 4 - Math.abs(width) * 0.6,
          z + s * reach + c * width
        );
        colors.push(color.r, color.g, color.b);
      }
      for (let k = 0; k < 17; k++) {
        const t = k / 17;
        for (const side of [-0.68, 0.68]) {
          point(t, 0);
          point(t + 0.07, 0);
          point(t + 0.114, side);
          point(t, 0.0);
          point(t + 0.114, side);
          point(t + 0.084, side);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader =
      'uniform float time;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 transformed.x+=.075*sin(time*1.5+position.z+position.x*.4);`
      );
  };
  group.add(trunks, new T.Mesh(geometry, mat));
  return group;
}

export function villageWindows(map: MapDefinition) {
  const transforms: T.Matrix4[] = [],
    colors: T.Color[] = [];
  const frame = new T.Object3D(),
    part = new T.Object3D();
  function timber(x: number, y: number, w: number, h: number, d: number, color: number) {
    part.position.set(x, y, d / 2);
    part.scale.set(w, h, d);
    part.updateMatrix();
    transforms.push(new T.Matrix4().multiplyMatrices(frame.matrix, part.matrix));
    colors.push(new T.Color(color));
  }
  for (const box of map.boxes.filter((b) => b.kind === 'pillar')) {
    for (let i = 0; i < 4; i++) {
      frame.rotation.y = (i * Math.PI) / 2;
      frame.position.set((box.minX + box.maxX) / 2, box.maxY - 1.55, (box.minZ + box.maxZ) / 2);
      frame.translateZ((i % 2 ? box.maxX - box.minX : box.maxZ - box.minZ) / 2 + 0.005);
      frame.updateMatrix();
      timber(0, 0, 1.16, 1.45, 0.03, 0x231911);
      for (const x of [-0.59, 0.59, 0]) timber(x, 0, 0.07, 1.5, 0.09, 0x604129);
      for (const y of [-0.73, 0.73]) timber(0, y, 1.4, 0.11, 0.18, 0x956544);
      for (let k = -2; k <= 2; k++) timber(0, k * 0.25, 1.11, 0.035, 0.065, 0x483626);
    }
  }
  const windows = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.87 }),
    transforms.length
  );
  transforms.forEach((m, i) => {
    windows.setMatrixAt(i, m);
    windows.setColorAt(i, colors[i]);
  });
  return windows;
}
