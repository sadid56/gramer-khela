import { ArenaPhysics } from '@shared/physics';
import {
  GAME_CONFIG,
  type GameModeId,
  type ScoreEntry,
} from '@shared/protocol';
import { getWeapon } from '@shared/weapons';
import type { Player } from '@/entities/Player';
import { GameMode, type ModeContext } from '@/modes/GameMode';

export class ShooterMode extends GameMode {
  public readonly id: GameModeId = 'shooter';

  public onRoundStart(ctx: ModeContext, now: number): void {
    const list = Array.from(ctx.players.values());
    const shuffledSpawns = [...ctx.map.spawns].sort(() => Math.random() - 0.5);

    list.forEach((p, i) => {
      p.resetForRound('fighter', shuffledSpawns[i % shuffledSpawns.length], now);
      if (p.isBot) {
        const botWeapons = ['rifle', 'shotgun'] as const;
        p.switchWeapon(botWeapons[i % botWeapons.length]);
      }
    });

    ctx.emitFeed(
      'round_start',
      `ROUND ${ctx.roundNumber} [CYBER BLASTER] — 1: Rifle · 2: Shotgun · 3: Sniper · First to ${GAME_CONFIG.SHOOTER_WIN_KILLS} kills!`
    );
  }

  public override isFrozenInCountdown(): boolean {
    return false;
  }

  public onTick(ctx: ModeContext, now: number, timeLeftSec: number): void {
    let leader: Player | null = null;

    for (const p of ctx.players.values()) {
      p.tickReload(now);

      if (p.respawnAt > 0 && now >= p.respawnAt) {
        p.respawnAt = 0;
        p.hp = GAME_CONFIG.MAX_HP;
        p.ammo = getWeapon(p.weaponId).magSize;
        p.reloadEndsAt = 0;
        p.pos = ctx.randomSpawn();
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
      }

      if (!leader || p.kills > leader.kills) {
        leader = p;
      }
    }

    if (leader && leader.kills >= GAME_CONFIG.SHOOTER_WIN_KILLS) {
      ctx.finishRound(
        `${leader.name.toUpperCase()} WINS`,
        `${leader.name} reached ${leader.kills} eliminations!`
      );
    } else if (timeLeftSec <= 0) {
      ctx.finishRound(
        leader ? `${leader.name.toUpperCase()} WINS` : 'TIME EXPIRED',
        leader
          ? `${leader.name} led with ${leader.kills} kills!`
          : 'Round ended in a draw.'
      );
    }
  }

  public onPrimaryAction(ctx: ModeContext, player: Player, now: number): void {
    if (player.role !== 'fighter' || player.isRespawning(now)) return;
    player.tickReload(now);
    if (player.isReloading(now)) return;

    const spec = getWeapon(player.weaponId);
    if (now - player.lastShootAt < spec.fireRateMs) return;

    if (player.ammo <= 0) {
      player.startReload(now);
      return;
    }

    player.lastShootAt = now;
    player.ammo = Math.max(0, player.ammo - 1);
    if (player.ammo === 0) {
      player.startReload(now);
    }

    const origin = {
      x: player.pos.x,
      y: player.pos.y + GAME_CONFIG.EYE_HEIGHT,
      z: player.pos.z,
    };

    const cosPitch = Math.cos(player.pitch);
    const baseDir = {
      x: -Math.sin(player.yaw) * cosPitch,
      y: Math.sin(player.pitch),
      z: -Math.cos(player.yaw) * cosPitch,
    };

    const targets = Array.from(ctx.players.values())
      .filter((p) => p.id !== player.id && p.role === 'fighter' && !p.isRespawning(now))
      .map((p) => ({ id: p.id, pos: p.pos }));

    const hits: { to: { x: number; y: number; z: number }; hitPlayerId: string | null }[] = [];
    const damageByVictim = new Map<string, number>();

    for (let i = 0; i < spec.pellets; i++) {
      const rx = (Math.random() - 0.5) * 2 * spec.spread;
      const ry = (Math.random() - 0.5) * 2 * spec.spread;
      const rz = (Math.random() - 0.5) * 2 * spec.spread;
      const dx = baseDir.x + rx;
      const dy = baseDir.y + ry;
      const dz = baseDir.z + rz;
      const len = Math.hypot(dx, dy, dz) || 1;

      const hit = ArenaPhysics.raycastShot(
        ctx.map,
        origin,
        { x: dx / len, y: dy / len, z: dz / len },
        spec.range,
        targets
      );

      hits.push({ to: hit.point, hitPlayerId: hit.playerId });
      if (hit.playerId) {
        const dmg = player.isBot ? Math.round(spec.damage * 0.52) : spec.damage;
        damageByVictim.set(hit.playerId, (damageByVictim.get(hit.playerId) ?? 0) + dmg);
      }
    }

    let killed = false;
    let killedId: string | null = null;
    let killedName: string | null = null;
    for (const [victimId, totalDmg] of damageByVictim.entries()) {
      const victim = ctx.players.get(victimId);
      if (!victim || victim.isRespawning(now)) continue;
      victim.hp = Math.max(0, victim.hp - totalDmg);
      if (victim.hp <= 0) {
        killed = true;
        killedId = victim.id;
        killedName = victim.name;
        victim.deaths += 1;
        victim.respawnAt = now + GAME_CONFIG.RESPAWN_DELAY_MS;
        player.kills += 1;
        ctx.emitFeed('kill', `${player.name} [${spec.name}] eliminated ${victim.name}!`);
      }
    }

    ctx.broadcast({
      type: 'shoot_fx',
      shooterId: player.id,
      shooterName: player.name,
      weaponId: spec.id,
      from: origin,
      hits,
      killed,
      killedId,
      killedName,
    });
  }

  public onSecondaryAction(
    ctx: ModeContext,
    player: Player,
    now: number,
    dirX?: number,
    dirZ?: number
  ): void {
    this.triggerDash(ctx, player, now, dirX, dirZ);
  }

  public override onUtilityAction(ctx: ModeContext, player: Player, now: number): void {
    if (player.isRespawning(now)) return;
    if (now - player.lastScanAt < GAME_CONFIG.PULSE_SCAN_COOLDOWN_MS) return;
    player.lastScanAt = now;

    const revealedIds = Array.from(ctx.players.values())
      .filter((p) => p.id !== player.id && p.role === 'fighter' && !p.isRespawning(now))
      .map((p) => p.id);

    ctx.broadcast({
      type: 'pulse_scan_fx',
      seekerId: player.id,
      origin: { ...player.pos },
      radius: GAME_CONFIG.PULSE_SCAN_RADIUS,
      revealDurationMs: 600,
      revealedIds,
      serverTime: now,
    });
  }

  public buildScoreboard(ctx: ModeContext): ScoreEntry[] {
    return Array.from(ctx.players.values())
      .map((p) => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        role: p.initialRoundRole,
        caught: false,
        catches: p.catches,
        kills: p.kills,
        deaths: p.deaths,
        rescues: p.rescues,
        survivedSec: Math.floor(p.survivedSec),
        score: p.kills * 150 - p.deaths * 25,
      }))
      .sort((a, b) => b.score - a.score);
  }
}
