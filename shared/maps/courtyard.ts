import type { MapDefinition } from '@shared/maps/types';

const HALF = 26;
const WALL_H = 10;

export const COURTYARD_MAP: MapDefinition = {
  id: 'courtyard',
  name: 'Golden Bazaar',
  halfSize: HALF,
  wallHeight: WALL_H,
  theme: {
    outdoor: true,
    decor: 'bazaar',
    background: 0x2b4563,
    skyTop: '#1d4e89',
    skyHorizon: '#f5cfa0',
    fogColor: 0x5c7288,
    fogDensity: 0.008,
    floorPrimary: '#635244',
    floorSecondary: '#736050',
    gridColor: 'rgba(255, 214, 145, 0.3)',
    wallColor: 0x7c6554,
    pillarColor: 0x8f745f,
    blockColor: 0x876a55,
    platformColor: 0x6f5a4a,
    stripPrimary: 0xffc857,
    stripSecondary: 0x2ec4b6,
    hemiSky: 0xfff0d4,
    hemiGround: 0x5c4738,
    hemiIntensity: 1.65,
    dirColor: 0xffe4b5,
    dirIntensity: 1.55,
    pointColor: 0xffbe55,
  },
  boxes: [
    { id: 'wall-n', minX: -HALF, maxX: HALF, minY: 0, maxY: WALL_H, minZ: -HALF - 1, maxZ: -HALF, kind: 'wall', accent: 'amber' },
    { id: 'wall-s', minX: -HALF, maxX: HALF, minY: 0, maxY: WALL_H, minZ: HALF, maxZ: HALF + 1, kind: 'wall', accent: 'amber' },
    { id: 'wall-w', minX: -HALF - 1, maxX: -HALF, minY: 0, maxY: WALL_H, minZ: -HALF, maxZ: HALF, kind: 'wall', accent: 'amber' },
    { id: 'wall-e', minX: HALF, maxX: HALF + 1, minY: 0, maxY: WALL_H, minZ: -HALF, maxZ: HALF, kind: 'wall', accent: 'amber' },

    { id: 'monument-base', minX: -4.2, maxX: 4.2, minY: 0, maxY: 1.5, minZ: -4.2, maxZ: 4.2, kind: 'platform', accent: 'orange' },
    { id: 'monument-spire', minX: -1.6, maxX: 1.6, minY: 1.5, maxY: 6.5, minZ: -1.6, maxZ: 1.6, kind: 'pillar', accent: 'amber' },

    { id: 'stall-nw', minX: -15.0, maxX: -9.5, minY: 0, maxY: 3.2, minZ: -15.0, maxZ: -11.5, kind: 'block', accent: 'amber' },
    { id: 'stall-ne', minX: 9.5, maxX: 15.0, minY: 0, maxY: 3.2, minZ: -15.0, maxZ: -11.5, kind: 'block', accent: 'amber' },
    { id: 'stall-sw', minX: -15.0, maxX: -9.5, minY: 0, maxY: 3.2, minZ: 11.5, maxZ: 15.0, kind: 'block', accent: 'amber' },
    { id: 'stall-se', minX: 9.5, maxX: 15.0, minY: 0, maxY: 3.2, minZ: 11.5, maxZ: 15.0, kind: 'block', accent: 'amber' },

    { id: 'deck-n', minX: -7.5, maxX: 7.5, minY: 0, maxY: 2.8, minZ: -23.5, maxZ: -17.5, kind: 'platform', accent: 'orange' },
    { id: 'deck-s', minX: -7.5, maxX: 7.5, minY: 0, maxY: 2.8, minZ: 17.5, maxZ: 23.5, kind: 'platform', accent: 'orange' },

    { id: 'cover-w1', minX: -20.5, maxX: -18.5, minY: 0, maxY: 2.5, minZ: -6.0, maxZ: -1.5, kind: 'block', accent: 'amber' },
    { id: 'cover-w2', minX: -20.5, maxX: -18.5, minY: 0, maxY: 2.5, minZ: 1.5, maxZ: 6.0, kind: 'block', accent: 'amber' },
    { id: 'cover-e1', minX: 18.5, maxX: 20.5, minY: 0, maxY: 2.5, minZ: -6.0, maxZ: -1.5, kind: 'block', accent: 'amber' },
    { id: 'cover-e2', minX: 18.5, maxX: 20.5, minY: 0, maxY: 2.5, minZ: 1.5, maxZ: 6.0, kind: 'block', accent: 'amber' },
  ],
  ramps: [
    { id: 'ramp-n-w', minX: -13.5, maxX: -7.5, minZ: -22.0, maxZ: -18.5, lowY: 0, highY: 2.8, axis: 'x', direction: 1 },
    { id: 'ramp-n-e', minX: 7.5, maxX: 13.5, minZ: -22.0, maxZ: -18.5, lowY: 0, highY: 2.8, axis: 'x', direction: -1 },
    { id: 'ramp-s-w', minX: -13.5, maxX: -7.5, minZ: 18.5, maxZ: 22.0, lowY: 0, highY: 2.8, axis: 'x', direction: 1 },
    { id: 'ramp-s-e', minX: 7.5, maxX: 13.5, minZ: 18.5, maxZ: 22.0, lowY: 0, highY: 2.8, axis: 'x', direction: -1 },
  ],
  seekerSpawn: { x: 0, y: 0, z: 7.5 },
  spawns: [
    { x: 0, y: 2.85, z: -20.5 },
    { x: 0, y: 2.85, z: 20.5 },
    { x: -22.5, y: 0, z: 0 },
    { x: 22.5, y: 0, z: 0 },
    { x: -21.5, y: 0, z: -21.5 },
    { x: 21.5, y: 0, z: -21.5 },
    { x: -21.5, y: 0, z: 21.5 },
    { x: 21.5, y: 0, z: 21.5 },
  ],
  lightPoints: [
    [0, 6.0, -19],
    [0, 6.0, 19],
    [-18, 5.5, 0],
    [18, 5.5, 0],
  ],
};
