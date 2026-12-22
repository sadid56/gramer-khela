import { ArenaPhysics } from '@shared/physics';
import { GAME_CONFIG, type Vec3 } from '@shared/protocol';
import type { Player } from '@/entities/Player';
import type { GameMode, ModeContext } from '@/modes/GameMode';

export class BotController {
  public updateBots(ctx: ModeContext, mode: GameMode, now: number, dt: number): void {
    for (const bot of ctx.players.values()) {
      if (!bot.isBot) continue;
      if (bot.role === 'spectator' || bot.frozen || bot.isRespawning(now)) {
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
    const target = this.findNearest(ctx, bot, (p) => p.role === 'fighter' && !p.isRespawning(now));
    if (target) {
      const dx = target.pos.x - bot.pos.x;
      const dy = target.pos.y - bot.pos.y;
      const dz = target.pos.z - bot.pos.z;
      const dist = Math.hypot(dx, dz);

      const aimJitter = (Math.random() - 0.5) * 0.34;
      const pitchJitter = (Math.random() - 0.5) * 0.16;
      bot.yaw = Math.atan2(-dx, -dz) + aimJitter;
      bot.pitch = Math.max(-0.6, Math.min(0.6, Math.atan2(dy, Math.max(0.5, dist)) + pitchJitter));

      if (dist < 24 && now - bot.lastShootAt >= 1450) {
        mode.onPrimaryAction(ctx, bot, now);
      }

      if (dist > 13) {
        this.moveToward(ctx, bot, target.pos, GAME_CONFIG.WALK_SPEED * 0.72, dt);
      } else {
        const strafeX = bot.pos.x + Math.cos(bot.yaw) * 4;
        const strafeZ = bot.pos.z - Math.sin(bot.yaw) * 4;
        this.moveToward(ctx, bot, { x: strafeX, y: bot.pos.y, z: strafeZ }, GAME_CONFIG.WALK_SPEED * 0.58, dt);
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
      if (carrier && this.dist2D(bot.pos, carrier.pos) < 16) {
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
    const target = this.findNearest(
      ctx,
      bot,
      (p) => p.role === 'hider' && !p.caught && !p.frozen
    );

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
      const frozenAlly = this.findNearest(
        ctx,
        bot,
        (p) => p.role === 'hider' && p.frozen
      );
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
    if (seeker && this.dist2D(bot.pos, seeker.pos) < 13) {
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
    if (!bot.botGoal || now >= bot.botNextDecisionAt || this.dist2D(bot.pos, bot.botGoal) < 1.8) {
      bot.botGoal = ctx.randomSpawn();
      bot.botNextDecisionAt = now + 3500 + Math.random() * 3000;
    }
    this.moveToward(ctx, bot, bot.botGoal, speed, dt);
  }

  private fleeFrom(ctx: ModeContext, bot: Player, threat: Vec3, speed: number, dt: number): void {
    const dx = bot.pos.x - threat.x;
    const dz = bot.pos.z - threat.z;
    const len = Math.hypot(dx, dz) || 1;
    const goal: Vec3 = {
      x: bot.pos.x + (dx / len) * 10,
      y: bot.pos.y,
      z: bot.pos.z + (dz / len) * 10,
    };
    this.moveToward(ctx, bot, goal, speed, dt);
  }

  private moveToward(ctx: ModeContext, bot: Player, goal: Vec3, speed: number, dt: number): void {
    const dx = goal.x - bot.pos.x;
    const dz = goal.z - bot.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.2) {
      bot.vx = 0;
      bot.vz = 0;
      bot.moving = false;
      bot.sprinting = false;
      return;
    }

    const nx = dx / dist;
    const nz = dz / dist;
    bot.vx = nx * speed;
    bot.vz = nz * speed;
    bot.vy -= GAME_CONFIG.GRAVITY * dt;
    bot.yaw = Math.atan2(-nx, -nz);
    bot.moving = true;
    bot.sprinting = speed > GAME_CONFIG.WALK_SPEED + 0.5;

    const nextPos: Vec3 = {
      x: bot.pos.x + bot.vx * dt,
      y: bot.pos.y + bot.vy * dt,
      z: bot.pos.z + bot.vz * dt,
    };
    const resolved = ArenaPhysics.resolvePlayerCollision(ctx.map, nextPos, bot.vy);
    bot.pos = resolved.pos;
    bot.vy = resolved.vy;
    bot.grounded = resolved.grounded;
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
      const d = this.dist2D(self.pos, p.pos);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private dist2D(a: Vec3, b: Vec3): number {
    return Math.hypot(a.x - b.x, a.z - b.z);
  }
}
