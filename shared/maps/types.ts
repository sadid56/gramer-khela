import type { MapId, Vec3 } from '@shared/protocol';

export type ArenaBoxKind = 'wall' | 'pillar' | 'block' | 'platform' | 'alcove';
export type MapDecorKind = 'village' | 'reactor' | 'bazaar' | 'citadel';

export interface ArenaBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: ArenaBoxKind;
  accent?: 'amber' | 'orange' | 'crimson';
}

export interface ArenaRamp {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  lowY: number;
  highY: number;
  axis: 'x' | 'z';
  direction: 1 | -1;
}

export interface MapTheme {
  outdoor: boolean;
  decor: MapDecorKind;
  floorStyle?: 'grass' | 'tile';
  background: number;
  skyTop?: string;
  skyHorizon?: string;
  fogColor: number;
  fogDensity: number;
  floorPrimary: string;
  floorSecondary: string;
  gridColor: string;
  wallColor: number;
  pillarColor: number;
  blockColor: number;
  platformColor: number;
  stripPrimary: number;
  stripSecondary: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  dirColor: number;
  dirIntensity: number;
  pointColor: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  halfSize: number;
  wallHeight: number;
  theme: MapTheme;
  boxes: ArenaBox[];
  ramps: ArenaRamp[];
  seekerSpawn: Vec3;
  spawns: Vec3[];
  lightPoints: [number, number, number][];
}
