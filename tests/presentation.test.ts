import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { batchStatic } from '../src/game/graphics/StaticBatch';
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { getMap } from '@shared/maps/index';
import { FootstepSystem, obstructed, samples, surfaceAt } from '../src/game/audio/FootstepSystem';
import { QualityManager } from '../src/game/graphics/QualityManager';

const village = getMap('sector_09');
const pos = (x: number, z: number, y = 0) => ({ x, y, z });

test('footsteps follow the courtyard, paths, meadow and elevated platforms', () => {
  assert.equal(surfaceAt(village, pos(0, 0)), 'dirt');
  assert.equal(surfaceAt(village, pos(0, 19)), 'dirt');
  assert.equal(surfaceAt(village, pos(14, 16)), 'grass');
  assert.equal(surfaceAt(village, pos(20, 0, 3)), 'hard');
  assert.equal(surfaceAt(getMap('blackout_core'), pos(0, 0)), 'metal');
  assert.equal(surfaceAt(getMap('labyrinth'), pos(0, 0)), 'snow');
  assert.equal(surfaceAt(getMap('courtyard'), pos(0, 0)), 'hard');
});

test('all samples exist and adjacent steps vary', () => {
  const steps = new FootstepSystem();
  for (const name of samples) assert.ok(existsSync('public/sfx/' + name + '.ogg'));
  for (const surface of ['dirt', 'snow', 'metal', 'grass', 'hard'] as const) {
    let last = '';
    for (let i = 0; i < 100; i++) {
      const next = steps.pick(surface);
      assert.notEqual(next, last);
      assert.ok(samples.includes(next));
      last = next;
    }
  }
});

test('a pillar blocks sound, an open path does not', () => {
  assert.equal(obstructed(village, pos(0, 0), pos(7, 7)), true);
  assert.equal(obstructed(village, pos(0, 0), pos(3, 0)), false);
});

test('quality selection cycles through manual presets and back to auto', () => {
  const quality = new QualityManager(true);
  assert.equal(quality.name, 'AUTO · LOW');
  for (const name of ['LOW', 'MEDIUM', 'HIGH', 'ULTRA']) {
    quality.cycle();
    assert.equal(quality.name, name);
  }
  quality.cycle();
  assert.ok(quality.name.startsWith('AUTO'));
});

test('automatic quality ignores lobby frames and waits for sustained headroom', () => {
  const q = new QualityManager(true);
  for (let i = 0; i < 900; i++) q.sample(1 / 60, false);
  assert.equal(q.name, 'AUTO · LOW');
  for (let i = 0; i < 360; i++) q.sample(1 / 60, true);
  assert.equal(q.name, 'AUTO · LOW');
  for (let i = 0; i < 205; i++) q.sample(1 / 60, true);
  assert.equal(q.name, 'AUTO · MEDIUM');
  for (let i = 0; i < 120; i++) q.sample(1 / 25, true);
  assert.equal(q.name, 'AUTO · LOW');
  for (let i = 0; i < 400; i++) q.sample(1 / 25, true);
  assert.equal(q.pixelRatio(844, 390, 3), 0.7);
  q.cycle();
  assert.equal(q.pixelRatio(844, 390, 3), 1);
});

test('mobile drawing buffers stay within budget across rotations and presets', () => {
  const q = new QualityManager(true);
  for (const budget of [650000, 900000, 1300000, 2000000]) {
    q.cycle();
    const scale = q.pixelRatio(1920, 1080, 3);
    assert.ok(scale ** 2 * 1920 * 1080 <= budget + 1);
    assert.equal(scale, q.pixelRatio(1080, 1920, 3));
  }
});

test('static batching preserves bounds and moving parts', () => {
  const group = new Group();
  const material = new MeshBasicMaterial();
  const box = new BoxGeometry();
  const parts = [0, 2, 4, 6].map((x) => {
    const mesh = new Mesh(box, material);
    mesh.position.x = x;
    group.add(mesh);
    return mesh;
  });
  parts[1].rotation.z = Math.PI / 4;
  parts[2].userData.part = 'bolt';
  const before = new Box3().setFromObject(group);
  batchStatic(group, [parts[3]]);
  const after = new Box3().setFromObject(group);
  assert.equal(group.children.length, 3);
  assert.equal(parts[2].parent, group);
  assert.equal(parts[3].parent, group);
  assert.ok(before.min.distanceTo(after.min) < 1e-6);
  assert.ok(before.max.distanceTo(after.max) < 1e-6);
});

test('steps respect actual travel, stops, landings and cadence limits', async () => {
  const { StepCadence } = await import('../src/game/audio/FootstepSystem');
  const steps = new StepCadence();
  for (let i = 0; i < 10; i++) assert.equal(steps.advance(0, false, i * 50, true), false);
  assert.equal(steps.advance(1.1, false, 500, true), false);
  assert.equal(steps.advance(0, false, 550, false), false);
  assert.equal(steps.advance(1.1, false, 600, true), false);
  assert.equal(steps.advance(1.1, false, 700, true), true);
  assert.equal(steps.advance(1.1, false, 750, true), false);
  assert.equal(steps.advance(1.1, false, 800, true), false);
  assert.equal(steps.advance(0.1, false, 930, true), true);
  assert.equal(steps.advance(10, false, 1300, true), false);
});

test('sideways and reverse animations follow facing direction', async () => {
  const { movementClip } = await import('../src/game/character/AnimationController');
  assert.equal(movementClip(4, 0, 0), 'Running_Strafe_Right');
  assert.equal(movementClip(4, 0, Math.PI), 'Running_Strafe_Left');
  assert.equal(movementClip(0, 3, 0), 'Walking_Backwards');
  assert.equal(movementClip(-7, 0, Math.PI / 2), 'Running_A');
});
