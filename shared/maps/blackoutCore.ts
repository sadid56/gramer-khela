import { SECTOR_09_MAP } from '@shared/maps/sector09';
import type { MapDefinition } from '@shared/maps/types';

export const BLACKOUT_CORE_MAP: MapDefinition = {
  ...SECTOR_09_MAP,
  id: 'blackout_core',
  name: 'Blackout Core',
  theme: {
    outdoor: false,
    decor: 'reactor',
    floorStyle: 'tile',
    background: 0x0c0806,
    fogColor: 0x110a06,
    fogDensity: 0.022,
    floorPrimary: '#120e0b',
    floorSecondary: '#18120e',
    gridColor: 'rgba(255, 138, 36, 0.24)',
    wallColor: 0x1a130f,
    pillarColor: 0x221914,
    blockColor: 0x261b14,
    platformColor: 0x1f1611,
    stripPrimary: 0xff9d2e,
    stripSecondary: 0xff6b1a,
    hemiSky: 0xffb46b,
    hemiGround: 0x1a0e08,
    hemiIntensity: 0.9,
    dirColor: 0xff9d47,
    dirIntensity: 0.8,
    pointColor: 0xff8c2b,
  },
};
