import type { MapId } from '@shared/protocol';
import { BLACKOUT_CORE_MAP } from '@shared/maps/blackoutCore';
import { COURTYARD_MAP } from '@shared/maps/courtyard';
import { LABYRINTH_MAP } from '@shared/maps/labyrinth';
import { SECTOR_09_MAP } from '@shared/maps/sector09';
import type { MapDefinition } from '@shared/maps/types';

export type { ArenaBox, ArenaBoxKind, ArenaRamp, MapDefinition, MapTheme } from '@shared/maps/types';

export const MAPS: Record<MapId, MapDefinition> = {
  sector_09: SECTOR_09_MAP,
  blackout_core: BLACKOUT_CORE_MAP,
  courtyard: COURTYARD_MAP,
  labyrinth: LABYRINTH_MAP,
};

export function getMap(id: MapId): MapDefinition {
  return MAPS[id] ?? SECTOR_09_MAP;
}
