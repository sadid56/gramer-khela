import {
  GAME_CONFIG,
  type GameModeId,
  type ScoreEntry,
} from '@shared/protocol';
import type { Player } from '@/entities/Player';
import { GameMode, type ModeContext } from '@/modes/GameMode';

export class OverloadMode extends GameMode {
  public readonly id: GameModeId = 'overload';
  private bombExpiresAt = 0;

  public onRoundStart(ctx: ModeContext, now: number): void {
    const list = Array.from(ctx.players.values());
    const shuffledSpawns = [...ctx.map.spawns].sort(() => Math.random() - 0.5);

    list.forEach((p, i) => {
      p.resetForRound('fighter', shuffledSpawns[i % shuffledSpawns.length], now);
    });

    this.assignNextBomb(ctx, now + GAME_CONFIG.COUNTDOWN_SEC * 1000);
    ctx.emitFeed(
      'round_start',
      `ROUND ${ctx.roundNumber} [OVERLOAD] — Pass the Bomb Core before it explodes!`
    );
  }

  public override isFrozenInCountdown(): boolean {
    return false;
  }

  public onTick(ctx: ModeContext, now: number, timeLeftSec: number): void {
    const alive = Array.from(ctx.players.values()).filter((p) => p.role !== 'spectator');
    for (const p of alive) {
      p.survivedSec = (now - ctx.roundStartedAt) / 1000;
    }

    if (alive.length <= 1) {
      const champ = alive[0];
      ctx.finishRound(
        champ ? `${champ.name.toUpperCase()} WINS` : 'ROUND OVER',
        champ ? `${champ.name} survived the Overload!` : 'No survivors.'
      );
      return;
    }

    let carrier = this.bombCarrierId ? ctx.players.get(this.bombCarrierId) ?? null : null;
    if (!carrier || carrier.role === 'spectator') {
      this.assignNextBomb(ctx, now);
      carrier = this.bombCarrierId ? ctx.players.get(this.bombCarrierId) ?? null : null;
    }

    if (carrier) {
      this.bombTimerSec = Math.max(0, (this.bombExpiresAt - now) / 1000);
      if (now >= this.bombExpiresAt) {
        carrier.hasBomb = false;
        carrier.caught = true;
        carrier.role = 'spectator';
        carrier.deaths += 1;

        ctx.broadcast({
          type: 'tag_fx',
          actorId: carrier.id,
          targetId: carrier.id,
          origin: { ...carrier.pos },
          kind: 'explode',
        });
        ctx.emitFeed('bomb', `${carrier.name} EXPLODED!`);

        this.bombCarrierId = null;
        this.bombTimerSec = 0;

        const remaining = alive.filter((p) => p.id !== carrier!.id);
        if (remaining.length <= 1) {
          const champ = remaining[0];
          ctx.finishRound(
            champ ? `${champ.name.toUpperCase()} WINS` : 'DRAW',
            champ ? `${champ.name} is the last survivor!` : 'Everyone exploded!'
          );
          return;
        }
        this.assignNextBomb(ctx, now);
      }
    }

    if (timeLeftSec <= 0) {
      ctx.finishRound('TIME EXPIRED', `${alive.length} players survived the Overload!`);
    }
  }

  public onPrimaryAction(ctx: ModeContext, player: Player, now: number): void {
    if (!player.hasBomb || player.role === 'spectator') return;
    if (now - player.lastTagAt < GAME_CONFIG.TAG_COOLDOWN_MS) return;
    player.lastTagAt = now;

    let closest: Player | null = null;
    let closestDist = GAME_CONFIG.TAG_RANGE + 0.45;

    for (const target of ctx.players.values()) {
      if (target.id === player.id || target.role === 'spectator') continue;
      if (now < target.bombImmuneUntil) continue;
      const d = this.dist3D(player.pos, target.pos);
      if (d <= closestDist) {
        closestDist = d;
        closest = target;
      }
    }

    if (closest) {
      player.hasBomb = false;
      player.bombImmuneUntil = now + GAME_CONFIG.BOMB_PASS_LOCK_MS;
      player.catches += 1;
      closest.hasBomb = true;
      this.bombCarrierId = closest.id;
      this.bombExpiresAt = Math.max(this.bombExpiresAt, now + 3500);

      ctx.broadcast({
        type: 'tag_fx',
        actorId: player.id,
        targetId: closest.id,
        origin: { ...closest.pos },
        kind: 'bomb_pass',
      });
      ctx.emitFeed('bomb', `${player.name} passed the BOMB to ${closest.name}!`);
    }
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

  public buildScoreboard(ctx: ModeContext): ScoreEntry[] {
    return Array.from(ctx.players.values())
      .map((p) => ({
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
        score: Math.floor(p.survivedSec) * 6 + p.catches * 75 + (!p.caught ? 300 : 0),
      }))
      .sort((a, b) => b.score - a.score);
  }

  private assignNextBomb(ctx: ModeContext, baseTime: number): void {
    const alive = Array.from(ctx.players.values()).filter((p) => p.role !== 'spectator');
    for (const p of ctx.players.values()) p.hasBomb = false;
    if (alive.length === 0) return;

    const chosen = alive[Math.floor(Math.random() * alive.length)];
    chosen.hasBomb = true;
    this.bombCarrierId = chosen.id;
    this.bombExpiresAt = baseTime + GAME_CONFIG.BOMB_DURATION_SEC * 1000;
    this.bombTimerSec = GAME_CONFIG.BOMB_DURATION_SEC;
    ctx.emitFeed('bomb', `${chosen.name} holds the OVERLOAD CORE!`);
  }
}
