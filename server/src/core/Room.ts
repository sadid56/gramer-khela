import crypto from 'node:crypto';
import { WebSocket } from 'ws';
import { getMap, type MapDefinition } from '@shared/maps/index';
import { ArenaPhysics } from '@shared/physics';
import {
  GAME_CONFIG,
  type ClientMessage,
  type DecoySnapshot,
  type FeedEvent,
  type FeedEventType,
  type GameModeId,
  type MapId,
  type RoomPhase,
  type RoomStateSnapshot,
  type ServerMessage,
  type Vec3,
} from '@shared/protocol';
import { BotController } from '@/ai/BotController';
import { Logger } from '@/core/Logger';
import { Player } from '@/entities/Player';
import type { GameMode, ModeContext } from '@/modes/GameMode';
import { createGameMode } from '@/modes/ModeFactory';

const BOT_NAMES = ['Bot-Kazi', 'Bot-Rafi', 'Bot-Nila', 'Bot-Zara'];

export class Room {
  public readonly code: string;
  public hostId: string;
  public modeId: GameModeId = 'hide_seek';
  public mapId: MapId = 'sector_09';
  public botCount = 0;
  public phase: RoomPhase = 'lobby';
  public roundNumber = 0;

  private map: MapDefinition;
  private mode: GameMode;
  private botController = new BotController();
  private players = new Map<string, Player>();
  private decoys: DecoySnapshot[] = [];
  private phaseEndsAt = 0;
  private roundStartedAt = 0;
  private blackoutAnnounced = false;
  private lastSeekerId: string | null = null;
  private tickHandle: NodeJS.Timeout | null = null;
  private onEmpty: (code: string) => void;

  constructor(code: string, host: Player, onEmpty: (code: string) => void) {
    this.code = code;
    this.hostId = host.id;
    this.map = getMap(this.mapId);
    this.mode = createGameMode(this.modeId);
    this.onEmpty = onEmpty;
    this.players.set(host.id, host);
    this.startLoop();
  }

  public getHumanCount(): number {
    let count = 0;
    for (const p of this.players.values()) {
      if (!p.isBot) count++;
    }
    return count;
  }

  public isFull(): boolean {
    return this.getHumanCount() >= GAME_CONFIG.MAX_PLAYERS;
  }

  public addPlayer(player: Player): void {
    if (this.phase === 'playing' || this.phase === 'countdown') {
      player.role = 'spectator';
      player.caught = true;
    }
    this.players.set(player.id, player);
    Logger.room(this.code, `${player.name} joined (${this.getHumanCount()} humans)`);
    this.emitFeed('join', `${player.name} joined room ${this.code}.`);
  }

  public removePlayer(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    this.players.delete(playerId);
    Logger.room(this.code, `${player.name} left (${this.getHumanCount()} humans)`);
    this.emitFeed('leave', `${player.name} left the room.`);

    if (this.getHumanCount() === 0) {
      this.stopLoop();
      this.onEmpty(this.code);
      return;
    }

    if (this.hostId === playerId) {
      for (const p of this.players.values()) {
        if (!p.isBot) {
          this.hostId = p.id;
          break;
        }
      }
    }
  }

  public configure(playerId: string, mode?: GameModeId, mapId?: MapId, botCount?: number): void {
    if (this.hostId !== playerId || this.phase !== 'lobby') return;
    if (mode) {
      this.modeId = mode;
      this.mode = createGameMode(mode);
    }
    if (mapId) {
      this.mapId = mapId;
      this.map = getMap(mapId);
    }
    if (typeof botCount === 'number') {
      this.botCount = Math.max(0, Math.min(GAME_CONFIG.MAX_BOTS, Math.floor(botCount)));
    }
    Logger.room(
      this.code,
      `Config → mode=${this.modeId} map=${this.mapId} bots=${this.botCount}`
    );
  }

  public handlePlayerMessage(playerId: string, msg: ClientMessage): void {
    const player = this.players.get(playerId);
    if (!player) return;

    switch (msg.type) {
      case 'configure_room':
        this.configure(playerId, msg.mode, msg.mapId, msg.botCount);
        break;
      case 'start_round':
        this.tryStartRound(player);
        break;
      case 'return_lobby':
        if (this.hostId === playerId) this.resetToLobby();
        break;
      case 'input':
        this.handleInput(player, msg);
        break;
      case 'primary_action':
        if (this.phase === 'playing') {
          this.mode.onPrimaryAction(this.createContext(), player, Date.now());
        }
        break;
      case 'secondary_action':
        if (this.phase === 'playing') {
          this.mode.onSecondaryAction(
            this.createContext(),
            player,
            Date.now(),
            msg.dirX,
            msg.dirZ
          );
        }
        break;
      case 'utility_action':
        if (this.phase === 'playing') {
          this.mode.onUtilityAction(this.createContext(), player, Date.now());
        }
        break;
      case 'switch_weapon':
        if (this.modeId === 'shooter') {
          player.switchWeapon(msg.weaponId);
        }
        break;
      case 'reload_weapon':
        if (this.modeId === 'shooter' && this.phase === 'playing') {
          player.startReload(Date.now());
        }
        break;
    }
  }

  public sendTo(ws: WebSocket | null, msg: ServerMessage): void {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  public broadcast(msg: ServerMessage): void {
    const payload = JSON.stringify(msg);
    for (const p of this.players.values()) {
      if (p.ws && p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(payload);
      }
    }
  }

  public emitFeed(type: FeedEventType, message: string): void {
    const event: FeedEvent = {
      id: this.makeId('ev'),
      type,
      message,
      timestamp: Date.now(),
    };
    if (type === 'round_start' || type === 'round_end' || type === 'blackout') {
      Logger.round(this.code, message);
    } else if (type !== 'join' && type !== 'leave') {
      Logger.event(this.code, message);
    }
    this.broadcast({ type: 'feed', event });
  }

  private tryStartRound(requester: Player): void {
    if (this.hostId !== requester.id) {
      this.sendTo(requester.ws, { type: 'error', message: 'Only the host can start the round.' });
      return;
    }
    if (this.phase !== 'lobby' && this.phase !== 'round_end') return;

    this.clearBots();
    const humanCount = this.getHumanCount();
    const effectiveBots =
      humanCount === 1 && this.botCount === 0 ? 2 : this.botCount;
    const totalCount = humanCount + effectiveBots;

    if (totalCount < GAME_CONFIG.MIN_PLAYERS) {
      this.sendTo(requester.ws, {
        type: 'error',
        message: 'Add bots or invite another player to start.',
      });
      return;
    }

    for (let i = 0; i < effectiveBots; i++) {
      const botId = this.makeId('bot');
      const spawn = this.map.spawns[i % this.map.spawns.length];
      const bot = new Player(botId, BOT_NAMES[i % BOT_NAMES.length], null, spawn, true);
      this.players.set(botId, bot);
    }

    const now = Date.now();
    this.roundNumber += 1;
    this.mode = createGameMode(this.modeId);
    this.decoys = [];
    this.blackoutAnnounced = false;
    this.phase = 'countdown';
    this.phaseEndsAt = now + GAME_CONFIG.COUNTDOWN_SEC * 1000;
    this.roundStartedAt = this.phaseEndsAt;

    this.mode.onRoundStart(this.createContext(), now);
  }

  private resetToLobby(): void {
    this.clearBots();
    this.phase = 'lobby';
    this.decoys = [];
    for (const p of this.players.values()) {
      p.resetForLobby();
    }
  }

  private clearBots(): void {
    for (const [id, p] of this.players.entries()) {
      if (p.isBot) this.players.delete(id);
    }
  }

  private handleInput(
    player: Player,
    msg: Extract<ClientMessage, { type: 'input' }>
  ): void {
    const now = Date.now();
    if (
      player.role === 'spectator' ||
      player.frozen ||
      player.isRespawning(now) ||
      (this.phase === 'countdown' && this.mode.isFrozenInCountdown(player))
    ) {
      player.yaw = msg.yaw;
      player.pitch = Math.max(-1.45, Math.min(1.45, msg.pitch));
      return;
    }

    const maxStep = now < player.dashUntil ? 4.5 : 2.6;
    const dx = msg.pos.x - player.pos.x;
    const dy = msg.pos.y - player.pos.y;
    const dz = msg.pos.z - player.pos.z;
    const stepDist = Math.hypot(dx, dy, dz);

    let targetPos = msg.pos;
    if (stepDist > maxStep) {
      const scale = maxStep / stepDist;
      targetPos = {
        x: player.pos.x + dx * scale,
        y: player.pos.y + dy * scale,
        z: player.pos.z + dz * scale,
      };
    }

    const resolved = ArenaPhysics.resolvePlayerCollision(this.map, targetPos, msg.vy);
    const justLanded = !player.wasGrounded && resolved.grounded && player.vy < -3.5;

    player.wasGrounded = resolved.grounded;
    player.pos = resolved.pos;
    player.yaw = msg.yaw;
    player.pitch = Math.max(-1.45, Math.min(1.45, msg.pitch));
    player.vx = msg.vx;
    player.vy = resolved.vy;
    player.vz = msg.vz;
    player.grounded = resolved.grounded;
    player.moving = msg.moving;
    player.sprinting = msg.sprinting;

    if (this.phase === 'playing' && player.role !== 'seeker') {
      const horizSpeed = Math.hypot(player.vx, player.vz);
      const isKana = this.modeId === 'kana_machi';
      const minRippleSpeed = isKana ? 3.5 : 7.2;
      if (justLanded && now - player.lastRippleAt > 250) {
        player.lastRippleAt = now;
        this.broadcast({
          type: 'sound_ripple_fx',
          playerId: player.id,
          origin: { ...player.pos },
          intensity: isKana ? 1.8 : 1.3,
        });
      } else if (
        (player.sprinting || isKana) &&
        player.grounded &&
        horizSpeed > minRippleSpeed &&
        now - player.lastRippleAt > (isKana ? 320 : 420)
      ) {
        player.lastRippleAt = now;
        this.broadcast({
          type: 'sound_ripple_fx',
          playerId: player.id,
          origin: { ...player.pos },
          intensity: isKana ? 1.4 : 0.9,
        });
      }
    }
  }

  private finishRound(winnerTitle: string, reason: string): void {
    if (this.phase === 'round_end') return;
    const now = Date.now();
    this.phase = 'round_end';
    this.phaseEndsAt = now + GAME_CONFIG.ROUND_END_HOLD_SEC * 1000;
    this.decoys = [];

    const scoreboard = this.mode.buildScoreboard(this.createContext());
    this.emitFeed('round_end', reason);
    this.broadcast({
      type: 'round_end',
      winnerTitle,
      reason,
      scoreboard,
    });
  }

  private startLoop(): void {
    if (this.tickHandle) return;
    this.tickHandle = setInterval(() => this.tick(), GAME_CONFIG.TICK_MS);
  }

  private stopLoop(): void {
    if (this.tickHandle) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
  }

  private tick(): void {
    const now = Date.now();
    if (this.getHumanCount() === 0) {
      this.stopLoop();
      this.onEmpty(this.code);
      return;
    }

    if (this.decoys.length > 0) {
      this.decoys = this.decoys.filter((d) => d.expiresAt > now);
    }

    let timeLeftSec: number = GAME_CONFIG.ROUND_DURATION_SEC;
    let countdownSec = 0;
    let blackout = false;

    if (this.phase === 'countdown') {
      const remaining = this.phaseEndsAt - now;
      if (remaining <= 0) {
        this.phase = 'playing';
        this.roundStartedAt = now;
        this.phaseEndsAt = now + GAME_CONFIG.ROUND_DURATION_SEC * 1000;
      } else {
        countdownSec = Math.ceil(remaining / 1000);
      }
    } else if (this.phase === 'playing') {
      const remaining = this.phaseEndsAt - now;
      timeLeftSec = Math.max(0, remaining / 1000);
      blackout =
        this.modeId === 'hide_seek' &&
        timeLeftSec <= GAME_CONFIG.BLACKOUT_THRESHOLD_SEC;

      if (blackout && !this.blackoutAnnounced) {
        this.blackoutAnnounced = true;
        this.emitFeed('blackout', 'BLACKOUT OVERDRIVE! 30s left — Seeker boosted!');
      }

      const ctx = this.createContext();
      this.botController.updateBots(ctx, this.mode, now, GAME_CONFIG.TICK_MS / 1000);
      this.mode.onTick(ctx, now, timeLeftSec, blackout);
    } else if (this.phase === 'round_end') {
      timeLeftSec = 0;
      if (now >= this.phaseEndsAt) {
        this.resetToLobby();
      }
    }

    const state: RoomStateSnapshot = {
      type: 'state',
      serverTime: now,
      roomCode: this.code,
      hostId: this.hostId,
      mode: this.modeId,
      mapId: this.mapId,
      botCount: this.botCount,
      phase: this.phase,
      roundNumber: this.roundNumber,
      timeLeftSec: Math.round(timeLeftSec * 10) / 10,
      countdownSec,
      blackout,
      bombTimerSec: Math.round(this.mode.bombTimerSec * 10) / 10,
      bombCarrierId: this.mode.bombCarrierId,
      players: Array.from(this.players.values()).map((p) => p.toSnapshot(now, blackout)),
      decoys: this.decoys.map((d) => ({ ...d })),
    };

    this.broadcast(state);
  }

  private createContext(): ModeContext {
    return {
      map: this.map,
      players: this.players,
      decoys: this.decoys,
      roundNumber: this.roundNumber,
      roundStartedAt: this.roundStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      lastSeekerId: this.lastSeekerId,
      setLastSeekerId: (id) => {
        this.lastSeekerId = id;
      },
      broadcast: (msg) => this.broadcast(msg),
      emitFeed: (type, message) => this.emitFeed(type, message),
      finishRound: (title, reason) => this.finishRound(title, reason),
      makeId: (prefix) => this.makeId(prefix),
      randomSpawn: () => this.randomSpawn(),
    };
  }

  private randomSpawn(): Vec3 {
    const s = this.map.spawns[Math.floor(Math.random() * this.map.spawns.length)];
    return { ...s };
  }

  private makeId(prefix: string): string {
    return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
  }
}
