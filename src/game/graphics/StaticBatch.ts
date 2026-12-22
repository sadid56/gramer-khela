import { Group, Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Only direct, opaque siblings can share a transform. Moving weapon parts and
// animated scenery must retain their own local coordinate systems.
export function batchStatic(group: Group, animated: readonly object[] = []) {
  const batches = new Map<string, Mesh[]>();
  for (const mesh of group.children) {
    if (
      !(mesh instanceof Mesh) ||
      mesh.userData.part ||
      animated.includes(mesh) ||
      Array.isArray(mesh.material) ||
      mesh.material.transparent ||
      'isInstancedMesh' in mesh
    )
      continue;
    const key = [
      mesh.material.uuid,
      mesh.castShadow,
      mesh.receiveShadow,
      !!mesh.geometry.index,
      ...Object.keys(mesh.geometry.attributes).sort(),
    ].join('/');
    const bucket = batches.get(key) ?? [];
    bucket.push(mesh);
    batches.set(key, bucket);
  }
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const pieces = meshes.map((mesh) => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    const geometry = mergeGeometries(pieces);
    pieces.forEach((piece) => piece.dispose());
    if (!geometry) continue;
    const first = meshes[0];
    const merged = new Mesh(geometry, first.material);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    group.remove(...meshes);
    group.add(merged);
  }
}
