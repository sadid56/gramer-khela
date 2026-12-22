import {
  GAME_CONFIG,
  type GameModeId,
  type ScoreEntry,
} from '@shared/protocol';
import type { Player } from '@/entities/Player';
import { GameMode, type ModeContext } from '@/modes/GameMode';

export class HideSeekMode extends GameMode {
  public readonly id: GameModeId = 'hide_seek';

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
      `ROUND ${ctx.roundNumber} [HIDE & SEEK] — ${seeker.name} is the SEEKER!`
    );
  }

  public onTick(ctx: ModeContext, now: number, timeLeftSec: number): void {
    let aliveHiders = 0;
    let aliveSeekers = 0;

    for (const p of ctx.players.values()) {
      if (p.role === 'seeker') {
        aliveSeekers++;
        p.cloaked = false;
        p.cloakAlpha = 1;
      } else if (p.role === 'hider') {
        aliveHiders++;
        p.survivedSec = (now - ctx.roundStartedAt) / 1000;

        const isDashing = now < p.dashUntil;
        const speedSq = p.vx * p.vx + p.vz * p.vz;
        const isStill = !p.moving && speedSq < 0.08 && p.grounded && !isDashing;

        if (!isStill) {
          p.stillSince = now;
          p.cloaked = false;
          p.cloakAlpha = Math.min(1, p.cloakAlpha + 0.18);
        } else if (now - p.stillSince >= GAME_CONFIG.CLOAK_STILL_DELAY_MS) {
          p.cloaked = true;
          p.cloakAlpha = Math.max(GAME_CONFIG.CLOAK_MIN_ALPHA, p.cloakAlpha - 0.1);
        }
      }
    }

    if (aliveSeekers === 0) {
      ctx.finishRound('HIDERS WIN', 'Seeker left the arena.');
    } else if (aliveHiders === 0) {
      ctx.finishRound('SEEKER VICTORY', 'All Hiders were caught!');
    } else if (timeLeftSec <= 0) {
      ctx.finishRound(
        'HIDERS SURVIVED',
        `${aliveHiders} Hider${aliveHiders > 1 ? 's' : ''} survived the Blackout!`
      );
    }
  }

  public onPrimaryAction(ctx: ModeContext, player: Player, now: number): void {
    if (player.role === 'seeker') {
      if (now - player.lastTagAt < GAME_CONFIG.TAG_COOLDOWN_MS) return;
      player.lastTagAt = now;

      let closest: Player | null = null;
      let closestDist = GAME_CONFIG.TAG_RANGE + 0.35;

      for (const target of ctx.players.values()) {
        if (target.role !== 'hider' || target.caught) continue;
        const d = this.dist3D(player.pos, target.pos);
        if (d <= closestDist) {
          closestDist = d;
          closest = target;
        }
      }

      if (closest) {
        closest.caught = true;
        closest.role = 'spectator';
        closest.cloaked = false;
        closest.cloakAlpha = 1;
        player.catches += 1;

        ctx.broadcast({
          type: 'tag_fx',
          actorId: player.id,
          targetId: closest.id,
          origin: { ...closest.pos },
          kind: 'catch',
        });
        ctx.emitFeed('catch', `${player.name} caught ${closest.name}!`);
      }
    } else if (player.role === 'hider' && !player.caught) {
      if (now - player.lastDecoyAt < GAME_CONFIG.DECOY_COOLDOWN_MS) return;
      player.lastDecoyAt = now;

      const decoy = {
        id: ctx.makeId('dec'),
        ownerId: player.id,
        pos: { ...player.pos },
        yaw: player.yaw,
        createdAt: now,
        expiresAt: now + GAME_CONFIG.DECOY_DURATION_MS,
      };
      ctx.decoys.push(decoy);
      ctx.broadcast({ type: 'decoy_fx', decoy });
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
      const timeLeftSec = Math.max(0, (ctx.phaseEndsAt - now) / 1000);
      const blackout = timeLeftSec <= GAME_CONFIG.BLACKOUT_THRESHOLD_SEC;
      const cd = blackout
        ? GAME_CONFIG.PULSE_SCAN_BLACKOUT_COOLDOWN_MS
        : GAME_CONFIG.PULSE_SCAN_COOLDOWN_MS;
      if (now - player.lastScanAt < cd) return;
      player.lastScanAt = now;

      const revealedIds: string[] = [];
      for (const target of ctx.players.values()) {
        if (target.role !== 'hider' || target.caught) continue;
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
      ctx.emitFeed(
        'scan',
        `${player.name} fired PULSE SCAN (${revealedIds.length} detected)`
      );
    } else if (player.role === 'hider') {
      this.triggerDash(ctx, player, now, dirX, dirZ);
    }
  }

  public buildScoreboard(ctx: ModeContext): ScoreEntry[] {
    return Array.from(ctx.players.values())
      .map((p) => {
        const score =
          p.initialRoundRole === 'seeker'
            ? p.catches * 250
            : Math.floor(p.survivedSec) * 5 + (!p.caught ? 250 : 0);
        return {
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          role: p.initialRoundRole,
          caught: p.caught,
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
