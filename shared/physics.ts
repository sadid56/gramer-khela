import { GAME_CONFIG, type Vec3 } from '@shared/protocol';
import type { ArenaBox, MapDefinition } from '@shared/maps/types';

export interface CollisionResult {
  pos: Vec3;
  vy: number;
  grounded: boolean;
}

export interface RaycastHit {
  distance: number;
  point: Vec3;
  playerId: string | null;
}

export interface RaycastTarget {
  id: string;
  pos: Vec3;
}

export class ArenaPhysics {
  public static sampleRampHeight(map: MapDefinition, x: number, z: number): number | null {
    for (const r of map.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t =
          r.axis === 'z'
            ? (z - r.minZ) / (r.maxZ - r.minZ)
            : (x - r.minX) / (r.maxX - r.minX);
        const frac = r.direction === 1 ? t : 1 - t;
        return r.lowY + Math.max(0, Math.min(1, frac)) * (r.highY - r.lowY);
      }
    }
    return null;
  }

  public static resolvePlayerCollision(
    map: MapDefinition,
    pos: Vec3,
    vy: number,
    radius: number = GAME_CONFIG.PLAYER_RADIUS,
    height: number = GAME_CONFIG.PLAYER_HEIGHT
  ): CollisionResult {
    let x = pos.x;
    let y = pos.y;
    let z = pos.z;
    let nextVy = vy;
    let grounded = false;

    const limit = map.halfSize - radius;
    x = Math.max(-limit, Math.min(limit, x));
    z = Math.max(-limit, Math.min(limit, z));

    let floorY = 0;
    const rampY = this.sampleRampHeight(map, x, z);
    if (rampY !== null && y >= rampY - 0.65) {
      floorY = Math.max(floorY, rampY);
    }

    for (const b of map.boxes) {
      if (b.kind === 'wall') continue;

      const closestX = Math.max(b.minX, Math.min(x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      if (y >= b.maxY - 0.55 && nextVy <= 0.5) {
        floorY = Math.max(floorY, b.maxY);
        continue;
      }

      if (y + height <= b.minY) continue;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const overlap = radius - dist;
        x += (dx / dist) * overlap;
        z += (dz / dist) * overlap;
      } else {
        const penLeft = Math.abs(x - b.minX);
        const penRight = Math.abs(b.maxX - x);
        const penFront = Math.abs(z - b.minZ);
        const penBack = Math.abs(b.maxZ - z);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) x = b.minX - radius;
        else if (minPen === penRight) x = b.maxX + radius;
        else if (minPen === penFront) z = b.minZ - radius;
        else z = b.maxZ + radius;
      }
    }

    const rampAfter = this.sampleRampHeight(map, x, z);
    if (rampAfter !== null && y >= rampAfter - 0.65) {
      floorY = Math.max(floorY, rampAfter);
    }

    if (y <= floorY) {
      y = floorY;
      if (nextVy < 0) nextVy = 0;
      grounded = true;
    }

    x = Math.max(-limit, Math.min(limit, x));
    z = Math.max(-limit, Math.min(limit, z));

    return { pos: { x, y, z }, vy: nextVy, grounded };
  }

  public static raycastShot(
    map: MapDefinition,
    origin: Vec3,
    dir: Vec3,
    maxDist: number,
    targets: RaycastTarget[]
  ): RaycastHit {
    let bestDist = maxDist;
    let hitPlayerId: string | null = null;

    for (const b of map.boxes) {
      const t = this.rayIntersectsAABB(origin, dir, b);
      if (t !== null && t < bestDist) {
        bestDist = t;
      }
    }

    if (dir.y < -1e-5) {
      const tFloor = -origin.y / dir.y;
      if (tFloor > 0 && tFloor < bestDist) {
        bestDist = tFloor;
      }
    }

    const hitRadius = 0.62;
    for (const target of targets) {
      const box: ArenaBox = {
        id: target.id,
        minX: target.pos.x - hitRadius,
        maxX: target.pos.x + hitRadius,
        minY: target.pos.y,
        maxY: target.pos.y + GAME_CONFIG.PLAYER_HEIGHT,
        minZ: target.pos.z - hitRadius,
        maxZ: target.pos.z + hitRadius,
        kind: 'block',
      };
      const t = this.rayIntersectsAABB(origin, dir, box);
      if (t !== null && t < bestDist) {
        bestDist = t;
        hitPlayerId = target.id;
      }
    }

    return {
      distance: bestDist,
      point: {
        x: origin.x + dir.x * bestDist,
        y: origin.y + dir.y * bestDist,
        z: origin.z + dir.z * bestDist,
      },
      playerId: hitPlayerId,
    };
  }

  private static rayIntersectsAABB(origin: Vec3, dir: Vec3, b: ArenaBox): number | null {
    let tmin = 0;
    let tmax = Infinity;

    const axes: [number, number, number, number][] = [
      [origin.x, dir.x, b.minX, b.maxX],
      [origin.y, dir.y, b.minY, b.maxY],
      [origin.z, dir.z, b.minZ, b.maxZ],
    ];

    for (const [o, d, minB, maxB] of axes) {
      if (Math.abs(d) < 1e-8) {
        if (o < minB || o > maxB) return null;
      } else {
        let t1 = (minB - o) / d;
        let t2 = (maxB - o) / d;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }

    return tmin >= 0 ? tmin : null;
  }
}
