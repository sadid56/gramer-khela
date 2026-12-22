import type { MapDefinition } from '@shared/maps/index';
import type {
  DecoySnapshot,
  FeedEventType,
  GameModeId,
  ScoreEntry,
  ServerMessage,
  Vec3,
} from '@shared/protocol';
import type { Player } from '@/entities/Player';

export interface ModeContext {
  readonly map: MapDefinition;
  readonly players: Map<string, Player>;
  readonly decoys: DecoySnapshot[];
  readonly roundNumber: number;
  readonly roundStartedAt: number;
  readonly phaseEndsAt: number;
  readonly lastSeekerId: string | null;
  setLastSeekerId(id: string | null): void;
  broadcast(msg: ServerMessage): void;
  emitFeed(type: FeedEventType, message: string): void;
  finishRound(winnerTitle: string, reason: string): void;
  makeId(prefix: string): string;
  randomSpawn(): Vec3;
}

export abstract class GameMode {
  public abstract readonly id: GameModeId;
  public readonly usesCountdown: boolean = true;
  public bombTimerSec = 0;
  public bombCarrierId: string | null = null;

  public abstract onRoundStart(ctx: ModeContext, now: number): void;
  public abstract onTick(ctx: ModeContext, now: number, timeLeftSec: number, blackout: boolean): void;
  public abstract onPrimaryAction(ctx: ModeContext, player: Player, now: number): void;
  public abstract onSecondaryAction(
    ctx: ModeContext,
    player: Player,
    now: number,
    dirX?: number,
    dirZ?: number
  ): void;

  public onUtilityAction(_ctx: ModeContext, _player: Player, _now: number): void {}

  public isFrozenInCountdown(player: Player): boolean {
    return player.role === 'seeker';
  }

  public abstract buildScoreboard(ctx: ModeContext): ScoreEntry[];

  protected dist3D(a: Vec3, b: Vec3): number {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }

  protected pickRotatingSeeker(ctx: ModeContext, list: Player[]): Player {
    const candidates =
      list.length > 1 && ctx.lastSeekerId
        ? list.filter((p) => p.id !== ctx.lastSeekerId)
        : list;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    ctx.setLastSeekerId(picked.id);
    return picked;
  }

  protected triggerDash(
    ctx: ModeContext,
    player: Player,
    now: number,
    dirX = 0,
    dirZ = -1
  ): void {
    if (player.frozen || player.caught || player.isRespawning(now)) return;
    if (now - player.lastDashAt < 4800) return;

    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;

    player.lastDashAt = now;
    player.dashUntil = now + 220;
    player.cloaked = false;
    player.cloakAlpha = 1;
    player.stillSince = now;

    ctx.broadcast({
      type: 'dash_fx',
      playerId: player.id,
      origin: { ...player.pos },
      dirX: nx,
      dirZ: nz,
    });
  }
}
