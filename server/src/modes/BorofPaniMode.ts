import {
  GAME_CONFIG,
  type GameModeId,
  type ScoreEntry,
} from '@shared/protocol';
import type { Player } from '@/entities/Player';
import { GameMode, type ModeContext } from '@/modes/GameMode';

export class BorofPaniMode extends GameMode {
  public readonly id: GameModeId = 'borof_pani';

  public onRoundStart(ctx: ModeContext, now: number): void {
    const list = Array.from(ctx.players.values());
    const seeker = this.pickRotatingSeeker(ctx, list);
    const shuffledSpawns = [...ctx.map.spawns].sort(() => Math.random() - 0.5);
    let idx = 0;

    for (const p of list) {
      const isSeeker = p.id === seeker.id;
      const spawn = isSeeker
        ? ctx.map.seekerSpawn
        : shuffledSpawns[idx++ % shuffledSpawns.length];
      p.resetForRound(isSeeker ? 'seeker' : 'hider', spawn, now);
    }

    ctx.emitFeed(
      'round_start',
      `ROUND ${ctx.roundNumber} [BOROF-PANI] — ${seeker.name} freezes Runners! Touch frozen allies to rescue!`
    );
  }

  public onTick(ctx: ModeContext, now: number, timeLeftSec: number): void {
    let freeRunners = 0;
    let totalRunners = 0;
    let seekers = 0;

    for (const p of ctx.players.values()) {
      if (p.role === 'seeker') {
        seekers++;
      } else if (p.role === 'hider') {
        totalRunners++;
        if (!p.frozen) {
          freeRunners++;
          p.survivedSec = (now - ctx.roundStartedAt) / 1000;
        }
      }
    }

    if (seekers === 0) {
      ctx.finishRound('RUNNERS WIN', 'Seeker left the arena.');
    } else if (totalRunners > 0 && freeRunners === 0) {
      ctx.finishRound('BOROF! SEEKER WINS', 'Every Runner was frozen solid!');
    } else if (timeLeftSec <= 0) {
      ctx.finishRound(
        'PANI! RUNNERS WIN',
        `${freeRunners} Runner${freeRunners > 1 ? 's' : ''} stayed unfrozen!`
      );
    }
  }

  public onPrimaryAction(ctx: ModeContext, player: Player, now: number): void {
    if (now - player.lastTagAt < GAME_CONFIG.TAG_COOLDOWN_MS) return;
    player.lastTagAt = now;

    if (player.role === 'seeker') {
      let closest: Player | null = null;
      let closestDist = GAME_CONFIG.TAG_RANGE + 0.35;

      for (const target of ctx.players.values()) {
        if (target.role !== 'hider' || target.frozen) continue;
        const d = this.dist3D(player.pos, target.pos);
        if (d <= closestDist) {
          closestDist = d;
          closest = target;
        }
      }

      if (closest) {
        closest.frozen = true;
        closest.vx = 0;
        closest.vz = 0;
        player.catches += 1;

        ctx.broadcast({
          type: 'tag_fx',
          actorId: player.id,
          targetId: closest.id,
          origin: { ...closest.pos },
          kind: 'freeze',
        });
        ctx.emitFeed('freeze', `${player.name} froze ${closest.name} (BOROF)!`);
      }
    } else if (player.role === 'hider' && !player.frozen) {
      let closest: Player | null = null;
      let closestDist: number = GAME_CONFIG.RESCUE_RANGE;

      for (const ally of ctx.players.values()) {
        if (ally.id === player.id || ally.role !== 'hider' || !ally.frozen) continue;
        const d = this.dist3D(player.pos, ally.pos);
        if (d <= closestDist) {
          closestDist = d;
          closest = ally;
        }
      }

      if (closest) {
        closest.frozen = false;
        player.rescues += 1;

        ctx.broadcast({
          type: 'tag_fx',
          actorId: player.id,
          targetId: closest.id,
          origin: { ...closest.pos },
          kind: 'rescue',
        });
        ctx.emitFeed('rescue', `${player.name} unfroze ${closest.name} (PANI)!`);
      }
    }
  }

  public onSecondaryAction(
    ctx: ModeContext,
    player: Player,
    now: number,
    dirX?: number,
    dirZ?: number
  ): void {
    if (player.role === 'seeker') {
      const cd = GAME_CONFIG.PULSE_SCAN_COOLDOWN_MS;
      if (now - player.lastScanAt < cd) return;
      player.lastScanAt = now;

      const revealedIds: string[] = [];
      for (const target of ctx.players.values()) {
        if (target.role !== 'hider' || target.frozen) continue;
        if (this.dist3D(player.pos, target.pos) <= GAME_CONFIG.PULSE_SCAN_RADIUS) {
          revealedIds.push(target.id);
        }
      }

      ctx.broadcast({
        type: 'pulse_scan_fx',
        seekerId: player.id,
        origin: { ...player.pos },
        radius: GAME_CONFIG.PULSE_SCAN_RADIUS,
        revealDurationMs: GAME_CONFIG.PULSE_SCAN_REVEAL_MS,
        revealedIds,
        serverTime: now,
      });
    } else {
      this.triggerDash(ctx, player, now, dirX, dirZ);
    }
  }

  public buildScoreboard(ctx: ModeContext): ScoreEntry[] {
    return Array.from(ctx.players.values())
      .map((p) => {
        const score =
          p.initialRoundRole === 'seeker'
            ? p.catches * 180
            : Math.floor(p.survivedSec) * 4 + p.rescues * 160 + (!p.frozen ? 200 : 0);
        return {
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          role: p.initialRoundRole,
          caught: p.frozen,
          catches: p.catches,
          kills: p.kills,
          deaths: p.deaths,
          rescues: p.rescues,
          survivedSec: Math.floor(p.survivedSec),
          score,
        };
      })
      .sort((a, b) => b.score - a.score);
  }
}
