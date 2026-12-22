import { onDirt } from '../assets/Terrain';
import { ArenaPhysics } from '@shared/physics';
import type { MapDefinition } from '@shared/maps/types';
import type { Vec3 } from '@shared/protocol';

const counts = { grass: 3, dirt: 2, hard: 3, snow: 5, metal: 3 };
type Surface = keyof typeof counts;

export function surfaceAt(map: MapDefinition, pos: Vec3): Surface {
  switch (map.theme.decor) {
    case 'reactor':
      return 'metal';
    case 'citadel':
      return 'snow';
    case 'bazaar':
      return 'hard';
    default:
      return pos.y > 0.15 ? 'hard' : onDirt(pos.x, pos.z) ? 'dirt' : 'grass';
  }
}

export const samples = Object.entries(counts).flatMap(([surface, n]) =>
  Array.from({ length: n }, (_, i) => 'default_' + surface + '_footstep.' + (i + 1))
);
export class FootstepSystem {
  private previous = new Map<Surface, number>();
  pick(surface: Surface) {
    const last = this.previous.get(surface) ?? 0;
    const i = (last + 1 + Math.floor(Math.random() * (counts[surface] - 1))) % counts[surface];
    this.previous.set(surface, i);
    return 'default_' + surface + '_footstep.' + (i + 1);
  }
}

export function obstructed(map: MapDefinition, listener: Vec3, source: Vec3) {
  const origin = { ...listener, y: listener.y + 1.5 };
  const x = source.x - origin.x,
    y = source.y + 0.25 - origin.y,
    z = source.z - origin.z;
  const length = Math.hypot(x, y, z);
  return (
    length > 0.1 &&
    ArenaPhysics.raycastShot(
      map,
      origin,
      { x: x / length, y: y / length, z: z / length },
      length,
      []
    ).distance <
      length - 0.05
  );
}

// Measure resolved travel, not input velocity. Keep the distance remainder so
// cadence stays consistent even if the frame rate fluctuates.
export class StepCadence {
  private distance = 0;
  private nextAt = 0;
  reset() {
    this.distance = 0;
    this.nextAt = 0;
  }
  advance(travel: number, sprint: boolean, nowMs: number, walking: boolean) {
    if (!walking || travel > 1.2) {
      this.distance = 0;
      return false;
    }
    this.distance += travel;
    const stride = sprint ? 2.5 : 2.1;
    if (this.distance < stride || nowMs < this.nextAt) return false;
    this.distance %= stride;
    this.nextAt = nowMs + 220;
    return true;
  }
}
