import { Navigation } from './Navigation';
import { ArenaPhysics } from '@shared/physics';
import { GAME_CONFIG, type Vec3 } from '@shared/protocol';
import type { Player } from '@/entities/Player';
import type { GameMode, ModeContext } from '@/modes/GameMode';

export class BotController {
  private routes = new WeakMap<Player, { goal: Vec3; path: Vec3[]; graph: Navigation }>();
  private targets = new WeakMap<Player, Player>();
  private fleeing = new WeakSet<Player>();
  private threatened(bot: Player, threat: Player | null, radius: number) {
    // Leave a buffer so the bot doesn't turn back as soon as it crosses the trigger.
    if (threat && this.dist2D(bot.pos, threat.pos) < radius + (this.fleeing.has(bot) ? 4 : 0)) {
      this.fleeing.add(bot);
      bot.botGoal = null;
      return true;
    }
    this.fleeing.delete(bot);
    return false;
  }
  private strafe = new WeakMap<Player, number>();

  private visible(ctx: ModeContext, bot: Player, target: Player) {
    const origin = { ...bot.pos, y: bot.pos.y + GAME_CONFIG.EYE_HEIGHT };
    const dx = target.pos.x - origin.x,
      dy = target.pos.y + 1.15 - origin.y,
      dz = target.pos.z - origin.z;
    const length = Math.hypot(dx, dy, dz);
    return (
      length < 0.01 ||
      ArenaPhysics.raycastShot(
        ctx.map,
        origin,
        { x: dx / length, y: dy / length, z: dz / length },
        length,
        []
      ).distance >=
        length - 0.01
    );
  }

  public updateBots(ctx: ModeContext, mode: GameMode, now: number, dt: number): void {
    for (const bot of ctx.players.values()) {
      if (!bot.isBot) continue;
      if (bot.role === 'spectator' || bot.frozen || bot.isRespawning(now)) {
        this.routes.delete(bot);
        this.targets.delete(bot);
        bot.sprinting = false;
        bot.vx = 0;
        bot.vz = 0;
        bot.moving = false;
        continue;
      }
      this.updateSingleBot(ctx, mode, bot, now, dt);
    }
  }

  private updateSingleBot(
    ctx: ModeContext,
    mode: GameMode,
    bot: Player,
    now: number,
    dt: number
  ): void {
    const modeId = mode.id;

    if (modeId === 'shooter') {
      this.runShooterAI(ctx, mode, bot, now, dt);
      return;
    }

    if (modeId === 'overload') {
      this.runOverloadAI(ctx, mode, bot, now, dt);
      return;
    }

    if (bot.role === 'seeker') {
      this.runSeekerAI(ctx, mode, bot, now, dt);
    } else {
      this.runRunnerAI(ctx, mode, bot, now, dt);
    }
  }

  private runShooterAI(
    ctx: ModeContext,
    mode: GameMode,
    bot: Player,
    now: number,
    dt: number
  ): void {
    const enemy = (p: Player) => p.role === 'fighter' && !p.isRespawning(now);
    const target =
      this.findNearest(ctx, bot, (p) => enemy(p) && this.visible(ctx, bot, p)) ??
      this.findNearest(ctx, bot, enemy);
    if (target) {
      const distance = this.dist2D(bot.pos, target.pos);
      const visible = this.visible(ctx, bot, target);
      const facing = bot.yaw;
      if (!visible || distance > 13 || !Navigation.forMap(ctx.map).clear(bot.pos, target.pos)) {
        this.moveToward(ctx, bot, target.pos, GAME_CONFIG.WALK_SPEED * 0.72, dt);
      } else {
        // Sidestep only into clear space, keeping the aim independent of the feet.
        const angle = Math.atan2(bot.pos.x - target.pos.x, bot.pos.z - target.pos.z);
        const graph = Navigation.forMap(ctx.map);
        let sign = this.strafe.get(bot) ?? 1;
        const side = () => ({
          x: bot.pos.x + Math.cos(angle) * sign * 1.25,
          y: bot.pos.y,
          z: bot.pos.z - Math.sin(angle) * sign * 1.25,
        });
        if (!graph.clear(bot.pos, side())) sign = -sign;
        this.strafe.set(bot, sign);
        const destination = side();
        this.moveToward(
          ctx,
          bot,
          graph.clear(bot.pos, destination) ? destination : bot.pos,
          GAME_CONFIG.WALK_SPEED * 0.58,
          dt
        );
      }
      if (visible && this.visible(ctx, bot, target)) {
        bot.yaw = facing;
        const dx = target.pos.x - bot.pos.x,
          dz = target.pos.z - bot.pos.z;
        const yaw = Math.atan2(-dx, -dz) + Math.sin(now * 0.004 + bot.id.length) * 0.105;
        const error = Math.atan2(Math.sin(yaw - bot.yaw), Math.cos(yaw - bot.yaw));
        bot.yaw += Math.max(-dt * 7, Math.min(dt * 7, error));
        const pitch = Math.atan2(target.pos.y - bot.pos.y - 0.35, Math.max(0.5, distance));
        bot.pitch += (pitch - bot.pitch) * Math.min(1, dt * 10);
        if (distance < 24 && Math.abs(error) < 0.18 && now - bot.lastShootAt >= 1450)
          mode.onPrimaryAction(ctx, bot, now);
      }
      return;
    }

    this.patrol(ctx, bot, now, dt, GAME_CONFIG.WALK_SPEED * 0.68);
  }

  private runOverloadAI(
    ctx: ModeContext,
    mode: GameMode,
    bot: Player,
    now: number,
    dt: number
  ): void {
    if (bot.hasBomb) {
      const target = this.findNearest(
        ctx,
        bot,
        (p) => p.role !== 'spectator' && now >= p.bombImmuneUntil
      );
      if (target) {
        const dist = this.dist2D(bot.pos, target.pos);
        this.moveToward(ctx, bot, target.pos, GAME_CONFIG.SPRINT_SPEED * 0.72, dt);
        if (dist <= GAME_CONFIG.TAG_RANGE) {
          mode.onPrimaryAction(ctx, bot, now);
        }
        return;
      }
    } else {
      const carrier = this.findNearest(ctx, bot, (p) => p.hasBomb);
      if (this.threatened(bot, carrier, 16) && carrier) {
        this.fleeFrom(ctx, bot, carrier.pos, GAME_CONFIG.SPRINT_SPEED * 0.68, dt);
        return;
      }
    }

    this.patrol(ctx, bot, now, dt, GAME_CONFIG.WALK_SPEED * 0.85);
  }

  private runSeekerAI(
    ctx: ModeContext,
    mode: GameMode,
    bot: Player,
    now: number,
    dt: number
  ): void {
    const target = this.findNearest(ctx, bot, (p) => p.role === 'hider' && !p.caught && !p.frozen);

    if (now - bot.lastScanAt > GAME_CONFIG.PULSE_SCAN_COOLDOWN_MS + 1500) {
      mode.onSecondaryAction(ctx, bot, now);
    }

    if (target) {
      const dist = this.dist2D(bot.pos, target.pos);
      this.moveToward(ctx, bot, target.pos, GAME_CONFIG.SPRINT_SPEED * 0.68, dt);
      if (dist <= GAME_CONFIG.TAG_RANGE) {
        mode.onPrimaryAction(ctx, bot, now);
      }
      return;
    }

    this.patrol(ctx, bot, now, dt, GAME_CONFIG.WALK_SPEED * 0.85);
  }

  private runRunnerAI(
    ctx: ModeContext,
    mode: GameMode,
    bot: Player,
    now: number,
    dt: number
  ): void {
    if (mode.id === 'borof_pani') {
      const frozenAlly = this.findNearest(ctx, bot, (p) => p.role === 'hider' && p.frozen);
      if (frozenAlly) {
        const dist = this.dist2D(bot.pos, frozenAlly.pos);
        this.moveToward(ctx, bot, frozenAlly.pos, GAME_CONFIG.SPRINT_SPEED * 0.85, dt);
        if (dist <= GAME_CONFIG.RESCUE_RANGE) {
          mode.onPrimaryAction(ctx, bot, now);
        }
        return;
      }
    }

    const seeker = this.findNearest(ctx, bot, (p) => p.role === 'seeker');
    if (this.threatened(bot, seeker, 13) && seeker) {
      this.fleeFrom(ctx, bot, seeker.pos, GAME_CONFIG.SPRINT_SPEED * 0.68, dt);
      return;
    }

    if (mode.id === 'hide_seek' && bot.botGoal && this.dist2D(bot.pos, bot.botGoal) < 1.5) {
      bot.vx = 0;
      bot.vz = 0;
      bot.moving = false;
      bot.sprinting = false;
      return;
    }

    this.patrol(ctx, bot, now, dt, GAME_CONFIG.WALK_SPEED * 0.78);
  }

  private patrol(ctx: ModeContext, bot: Player, now: number, dt: number, speed: number): void {
    if (
      !bot.botGoal ||
      (now >= bot.botNextDecisionAt && !bot.moving) ||
      this.dist2D(bot.pos, bot.botGoal) < 1.8
    ) {
      bot.botGoal = ctx.randomSpawn();
      bot.botNextDecisionAt = now + 3500 + Math.random() * 3000;
    }
    this.moveToward(ctx, bot, bot.botGoal, speed, dt);
  }

  private fleeFrom(ctx: ModeContext, bot: Player, threat: Vec3, speed: number, dt: number): void {
    const away = Math.atan2(bot.pos.z - threat.z, bot.pos.x - threat.x);
    const graph = Navigation.forMap(ctx.map);
    let best = bot.pos,
      score = -Infinity;
    for (const turn of [0, 0.52, -0.52, 1.05, -1.05, 1.57, -1.57, 2.1, -2.1, Math.PI]) {
      const dx = Math.cos(away + turn),
        dz = Math.sin(away + turn);
      for (const length of [5, 2.5, 1]) {
        const candidate = { x: bot.pos.x + dx * length, y: bot.pos.y, z: bot.pos.z + dz * length };
        if (!graph.clear(bot.pos, candidate)) continue;
        const value =
          this.dist2D(candidate, threat) + length * 0.35 + (bot.vx * dx + bot.vz * dz) * 0.16;
        if (value > score) {
          score = value;
          best = candidate;
        }
        break;
      }
    }
    this.moveToward(ctx, bot, best, speed, dt);
  }

  private waypoint(ctx: ModeContext, bot: Player, goal: Vec3) {
    const graph = Navigation.forMap(ctx.map);
    if (graph.clear(bot.pos, goal)) {
      this.routes.delete(bot);
      return goal;
    }
    let route = this.routes.get(bot);
    if (
      !route ||
      route.graph !== graph ||
      this.dist2D(route.goal, goal) > 1.5 ||
      Math.abs(route.goal.y - goal.y) > 1
    ) {
      route = { goal: { ...goal }, path: graph.route(bot.pos, goal), graph };
      this.routes.set(bot, route);
    }
    const path = route.path;
    while (path.length && this.dist2D(bot.pos, path[path.length - 1]) < 0.04) path.pop();
    // Skip grid corners whenever the swept path fits the player's radius.
    for (let i = Math.max(0, path.length - 9); i < path.length; i++) {
      if (graph.clear(bot.pos, path[i])) {
        path.length = i + 1;
        return path[i];
      }
    }
    if (path.length) this.routes.delete(bot);
    return bot.pos;
  }

  private moveToward(ctx: ModeContext, bot: Player, goal: Vec3, speed: number, dt: number): void {
    if (dt <= 0) return;
    const next = this.waypoint(ctx, bot, goal);
    const dx = next.x - bot.pos.x,
      dz = next.z - bot.pos.z,
      dist = Math.hypot(dx, dz);
    const fraction = dist < 0.04 ? 0 : Math.min(1, (speed * dt) / dist);
    bot.vy -= GAME_CONFIG.GRAVITY * dt;
    const resolved = ArenaPhysics.resolvePlayerCollision(
      ctx.map,
      {
        x: bot.pos.x + dx * fraction,
        y: bot.pos.y + bot.vy * dt,
        z: bot.pos.z + dz * fraction,
      },
      bot.vy
    );
    bot.vx = (resolved.pos.x - bot.pos.x) / dt;
    bot.vz = (resolved.pos.z - bot.pos.z) / dt;
    bot.pos = resolved.pos;
    bot.vy = resolved.vy;
    bot.grounded = resolved.grounded;
    const actual = Math.hypot(bot.vx, bot.vz);
    bot.moving = actual > 0.1;
    bot.sprinting = actual > GAME_CONFIG.WALK_SPEED + 0.5;
    if (bot.moving) bot.yaw = Math.atan2(-bot.vx, -bot.vz);
    else if (fraction > 0) this.routes.delete(bot);
  }

  private findNearest(
    ctx: ModeContext,
    self: Player,
    predicate: (p: Player) => boolean
  ): Player | null {
    let best: Player | null = null;
    let bestDist = Infinity;
    for (const p of ctx.players.values()) {
      if (p.id === self.id || !predicate(p)) continue;
      // A slight preference for the current target avoids alternating every tick.
      const d = this.dist2D(self.pos, p.pos) * (this.targets.get(self) === p ? 0.84 : 1);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (best) this.targets.set(self, best);
    return best;
  }

  private dist2D(a: Vec3, b: Vec3): number {
    return Math.hypot(a.x - b.x, a.z - b.z);
  }
}
