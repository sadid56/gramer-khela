import type { MapDefinition } from '@shared/maps/types';

const HALF = 24;
const WALL_H = 9;

export const LABYRINTH_MAP: MapDefinition = {
  id: 'labyrinth',
  name: 'Frost Citadel',
  halfSize: HALF,
  wallHeight: WALL_H,
  theme: {
    outdoor: true,
    decor: 'citadel',
    background: 0x183044,
    skyTop: '#0d2b45',
    skyHorizon: '#7ec8e3',
    fogColor: 0x2a526e,
    fogDensity: 0.011,
    floorPrimary: '#2a4557',
    floorSecondary: '#335266',
    gridColor: 'rgba(120, 236, 255, 0.34)',
    wallColor: 0x345266,
    pillarColor: 0x456b82,
    blockColor: 0x3d6075,
    platformColor: 0x325063,
    stripPrimary: 0x62ecff,
    stripSecondary: 0x46f0b4,
    hemiSky: 0xc2f0ff,
    hemiGround: 0x223b4d,
    hemiIntensity: 1.55,
    dirColor: 0xd9f5ff,
    dirIntensity: 1.4,
    pointColor: 0x5be3ff,
  },
  boxes: [
    { id: 'wall-n', minX: -HALF, maxX: HALF, minY: 0, maxY: WALL_H, minZ: -HALF - 1, maxZ: -HALF, kind: 'wall', accent: 'amber' },
    { id: 'wall-s', minX: -HALF, maxX: HALF, minY: 0, maxY: WALL_H, minZ: HALF, maxZ: HALF + 1, kind: 'wall', accent: 'amber' },
    { id: 'wall-w', minX: -HALF - 1, maxX: -HALF, minY: 0, maxY: WALL_H, minZ: -HALF, maxZ: HALF, kind: 'wall', accent: 'amber' },
    { id: 'wall-e', minX: HALF, maxX: HALF + 1, minY: 0, maxY: WALL_H, minZ: -HALF, maxZ: HALF, kind: 'wall', accent: 'amber' },

    { id: 'p-1', minX: -14, maxX: -11, minY: 0, maxY: 6.5, minZ: -14, maxZ: -11, kind: 'pillar', accent: 'amber' },
    { id: 'p-2', minX: 11, maxX: 14, minY: 0, maxY: 6.5, minZ: -14, maxZ: -11, kind: 'pillar', accent: 'amber' },
    { id: 'p-3', minX: -14, maxX: -11, minY: 0, maxY: 6.5, minZ: 11, maxZ: 14, kind: 'pillar', accent: 'amber' },
    { id: 'p-4', minX: 11, maxX: 14, minY: 0, maxY: 6.5, minZ: 11, maxZ: 14, kind: 'pillar', accent: 'amber' },

    { id: 'maze-w', minX: -17, maxX: -15.5, minY: 0, maxY: 4.0, minZ: -7.5, maxZ: 7.5, kind: 'alcove', accent: 'orange' },
    { id: 'maze-e', minX: 15.5, maxX: 17, minY: 0, maxY: 4.0, minZ: -7.5, maxZ: 7.5, kind: 'alcove', accent: 'orange' },
    { id: 'maze-n', minX: -7.5, maxX: 7.5, minY: 0, maxY: 4.0, minZ: -17, maxZ: -15.5, kind: 'alcove', accent: 'orange' },
    { id: 'maze-s', minX: -7.5, maxX: 7.5, minY: 0, maxY: 4.0, minZ: 15.5, maxZ: 17, kind: 'alcove', accent: 'orange' },

    { id: 'bridge-center', minX: -5.5, maxX: 5.5, minY: 0, maxY: 2.6, minZ: -5.5, maxZ: 5.5, kind: 'platform', accent: 'orange' },
    { id: 'inner-nw', minX: -9.5, maxX: -7.5, minY: 0, maxY: 3.0, minZ: -9.5, maxZ: -7.5, kind: 'block', accent: 'amber' },
    { id: 'inner-ne', minX: 7.5, maxX: 9.5, minY: 0, maxY: 3.0, minZ: -9.5, maxZ: -7.5, kind: 'block', accent: 'amber' },
    { id: 'inner-sw', minX: -9.5, maxX: -7.5, minY: 0, maxY: 3.0, minZ: 7.5, maxZ: 9.5, kind: 'block', accent: 'amber' },
    { id: 'inner-se', minX: 7.5, maxX: 9.5, minY: 0, maxY: 3.0, minZ: 7.5, maxZ: 9.5, kind: 'block', accent: 'amber' },
  ],
  ramps: [
    { id: 'ramp-c-n', minX: -2.2, maxX: 2.2, minZ: -11.5, maxZ: -5.5, lowY: 0, highY: 2.6, axis: 'z', direction: 1 },
    { id: 'ramp-c-s', minX: -2.2, maxX: 2.2, minZ: 5.5, maxZ: 11.5, lowY: 0, highY: 2.6, axis: 'z', direction: -1 },
  ],
  seekerSpawn: { x: 0, y: 2.65, z: 0 },
  spawns: [
    { x: -20.5, y: 0, z: -20.5 },
    { x: 20.5, y: 0, z: -20.5 },
    { x: -20.5, y: 0, z: 20.5 },
    { x: 20.5, y: 0, z: 20.5 },
    { x: -20.5, y: 0, z: 0 },
    { x: 20.5, y: 0, z: 0 },
    { x: 0, y: 0, z: -20.5 },
    { x: 0, y: 0, z: 20.5 },
  ],
  lightPoints: [
    [-16, 5.2, -16],
    [16, 5.2, -16],
    [-16, 5.2, 16],
    [16, 5.2, 16],
  ],
};
