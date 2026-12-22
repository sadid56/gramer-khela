import {
  GAME_CONFIG,
  type GameModeId,
  type ScoreEntry,
} from '@shared/protocol';
import type { Player } from '@/entities/Player';
import { GameMode, type ModeContext } from '@/modes/GameMode';

export class KanaMachiMode extends GameMode {
  public readonly id: GameModeId = 'kana_machi';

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
      `ROUND ${ctx.roundNumber} [KANA-MACHI] — ${seeker.name} is BLINDFOLDED! Track sound ripples!`
    );
  }

  public onTick(ctx: ModeContext, now: number, timeLeftSec: number): void {
    let aliveHiders = 0;
    let aliveSeekers = 0;

    for (const p of ctx.players.values()) {
      if (p.role === 'seeker') {
        aliveSeekers++;
      } else if (p.role === 'hider') {
        aliveHiders++;
        p.survivedSec = (now - ctx.roundStartedAt) / 1000;
      }
    }

    if (aliveSeekers === 0) {
      ctx.finishRound('RUNNERS WIN', 'Kana-Machi left the arena.');
    } else if (aliveHiders === 0) {
      ctx.finishRound('KANA-MACHI WINS', 'All Runners caught in the dark!');
    } else if (timeLeftSec <= 0) {
      ctx.finishRound(
        'RUNNERS SURVIVED',
        `${aliveHiders} Runner${aliveHiders > 1 ? 's' : ''} outsmarted Kana-Machi!`
      );
    }
  }

  public onPrimaryAction(ctx: ModeContext, player: Player, now: number): void {
    if (player.role === 'seeker') {
      if (now - player.lastTagAt < GAME_CONFIG.TAG_COOLDOWN_MS) return;
      player.lastTagAt = now;

      let closest: Player | null = null;
      let closestDist = GAME_CONFIG.TAG_RANGE + 0.5;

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
        player.catches += 1;

        ctx.broadcast({
          type: 'tag_fx',
          actorId: player.id,
          targetId: closest.id,
          origin: { ...closest.pos },
          kind: 'catch',
        });
        ctx.emitFeed('catch', `${player.name} caught ${closest.name} in the dark!`);
      }
    } else if (player.role === 'hider') {
      if (now - player.lastTauntAt < GAME_CONFIG.TAUNT_COOLDOWN_MS) return;
      player.lastTauntAt = now;
      player.bonusPoints += 60;

      ctx.broadcast({
        type: 'sound_ripple_fx',
        playerId: player.id,
        origin: { ...player.pos },
        intensity: 2.6,
      });
      ctx.emitFeed('scan', `${player.name} clapped! (+60 bonus)`);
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
      const cd = GAME_CONFIG.PULSE_SCAN_BLACKOUT_COOLDOWN_MS;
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
        revealDurationMs: 550,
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
            ? p.catches * 280
            : Math.floor(p.survivedSec) * 5 + p.bonusPoints + (!p.caught ? 200 : 0);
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
