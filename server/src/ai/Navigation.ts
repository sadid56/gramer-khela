import { ArenaPhysics } from '@shared/physics';
import { GAME_CONFIG, type Vec3 } from '@shared/protocol';
import type { MapDefinition } from '@shared/maps/index';

const clearance = GAME_CONFIG.PLAYER_RADIUS + 0.04;
const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const graphs = new WeakMap<MapDefinition, Navigation>();

// Each arena's walkable cells and ramp connections are shared by every room.
export class Navigation {
  private map: MapDefinition;
  private decks = new Set<string>();
  private nodes: Vec3[] = [];
  private links: number[][] = [];

  static forMap(map: MapDefinition) {
    let graph = graphs.get(map);
    if (!graph) {
      graph = new Navigation(map);
      graphs.set(map, graph);
    }
    return graph;
  }

  private constructor(map: MapDefinition) {
    this.map = map;
    for (const b of map.boxes) {
      if (
        b.kind === 'platform' &&
        map.ramps.some(
          (r) =>
            r.highY === b.maxY &&
            r.minX <= b.maxX &&
            r.maxX >= b.minX &&
            r.minZ <= b.maxZ &&
            r.maxZ >= b.minZ
        )
      )
        this.decks.add(b.id);
    }
    const side = map.halfSize * 2;
    const grid = new Map<number, number>();
    for (let row = 0; row < side; row++)
      for (let col = 0; col < side; col++) {
        const x = col - map.halfSize + 0.5,
          z = row - map.halfSize + 0.5;
        const y = this.height(x, z);
        if (y === null) continue;
        const p = { x, y, z },
          i = this.nodes.length;
        this.nodes.push(p);
        this.links.push([]);
        const cell = row * side + col;
        grid.set(cell, i);
        for (const neighbor of [col > 0 ? cell - 1 : -1, cell - side]) {
          const j = grid.get(neighbor);
          if (j === undefined || !this.clear(p, this.nodes[j])) continue;
          this.links[i].push(j);
          this.links[j].push(i);
        }
      }
  }

  private height(x: number, z: number) {
    if (Math.max(Math.abs(x), Math.abs(z)) > this.map.halfSize - GAME_CONFIG.PLAYER_RADIUS)
      return null;
    let y = ArenaPhysics.sampleRampHeight(this.map, x, z) ?? 0;
    for (const box of this.map.boxes) {
      if (
        box.kind === 'wall' ||
        x < box.minX - clearance ||
        x > box.maxX + clearance ||
        z < box.minZ - clearance ||
        z > box.maxZ + clearance
      )
        continue;
      if (!this.decks.has(box.id)) return null;
      y = Math.max(y, box.maxY);
    }
    return y;
  }

  clear(a: Vec3, b: Vec3) {
    const steps = Math.max(1, Math.ceil(distance(a, b) / 0.2));
    let last = this.height(a.x, a.z) ?? a.y;
    if (last > a.y + 0.55) last = a.y;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const y = this.height(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      if (y === null || Math.abs(y - last) > 0.36) return false;
      last = y;
    }
    return true;
  }

  // A breadth-first search also gives a reachable fallback for a target
  // jumping above cover or standing near a blocked edge.
  route(start: Vec3, goal: Vec3) {
    let first = -1,
      nearest = 3;
    for (let i = 0; i < this.nodes.length; i++) {
      const p = this.nodes[i],
        d = distance(p, start) + Math.abs(p.y - start.y);
      if (d < nearest && this.clear(start, p)) {
        first = i;
        nearest = d;
      }
    }
    if (first < 0) return [];
    const parent = new Int32Array(this.nodes.length).fill(-1);
    const queue = [first];
    parent[first] = first;
    let best = first,
      bestDistance = Infinity;
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head],
        p = this.nodes[i];
      const d = (p.x - goal.x) ** 2 + (p.z - goal.z) ** 2 + (p.y - goal.y) ** 2;
      if (d < bestDistance) {
        best = i;
        bestDistance = d;
      }
      if (d < 0.5) break;
      for (const j of this.links[i]) {
        if (parent[j] !== -1) continue;
        parent[j] = i;
        queue.push(j);
      }
    }
    const path = [this.nodes[best]];
    while (best !== first) {
      best = parent[best];
      path.push(this.nodes[best]);
    }
    // Reversed, so the next waypoint is at the end.
    return path;
  }
}
