import type { WeaponId } from '@shared/weapons';

export type GameModeId =
  | 'hide_seek'
  | 'overload'
  | 'borof_pani'
  | 'kana_machi'
  | 'shooter';

export type MapId = 'sector_09' | 'blackout_core' | 'courtyard' | 'labyrinth';

export type PlayerRole = 'seeker' | 'hider' | 'fighter' | 'spectator';

export type RoomPhase = 'lobby' | 'countdown' | 'playing' | 'round_end';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ModeMeta {
  id: GameModeId;
  name: string;
  subtitle: string;
  minTotalPlayers: number;
}

export interface MapMeta {
  id: MapId;
  name: string;
  subtitle: string;
}

export const MODE_LIST: readonly ModeMeta[] = [
  { id: 'hide_seek', name: 'Hide & Seek', subtitle: 'Lukochuri · Cloak, Decoy & Pulse Scan', minTotalPlayers: 2 },
  { id: 'overload', name: 'Overload', subtitle: 'Hot-Potato Bomb · Tag to Pass', minTotalPlayers: 2 },
  { id: 'borof_pani', name: 'Borof-Pani', subtitle: 'Freeze Tag · Rescue Frozen Allies', minTotalPlayers: 2 },
  { id: 'kana_machi', name: 'Kana-Machi', subtitle: 'Blindfolded Sonar Hunt', minTotalPlayers: 2 },
  { id: 'shooter', name: 'Cyber Blaster', subtitle: 'FFA Arena Shooter · Solo or Squad', minTotalPlayers: 2 },
] as const;

export const MAP_LIST: readonly MapMeta[] = [
  { id: 'sector_09', name: 'Gramer Math', subtitle: 'Village Field · Trees, Tin Roofs & Courtyard' },
  { id: 'blackout_core', name: 'Blackout Core', subtitle: 'Dark Cyber Arena · Neon Amber Reactor' },
  { id: 'courtyard', name: 'Golden Bazaar', subtitle: 'Sunlit Courtyard · Awnings & Fountain' },
  { id: 'labyrinth', name: 'Frost Citadel', subtitle: 'Ice Pillars · Crystal Atrium' },
] as const;

export const GAME_CONFIG = {
  TICK_RATE: 20,
  TICK_MS: 50,
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 6,
  MAX_BOTS: 4,
  COUNTDOWN_SEC: 3,
  ROUND_DURATION_SEC: 90,
  BLACKOUT_THRESHOLD_SEC: 30,
  ROUND_END_HOLD_SEC: 7,

  PLAYER_RADIUS: 0.42,
  PLAYER_HEIGHT: 1.78,
  EYE_HEIGHT: 1.56,

  WALK_SPEED: 6.4,
  SPRINT_SPEED: 9.4,
  SEEKER_SPEED_BONUS: 1.08,
  BLACKOUT_SEEKER_BONUS: 1.18,
  BOMB_CARRIER_BONUS: 1.22,
  JUMP_VELOCITY: 7.4,
  GRAVITY: 21.0,

  TAG_RANGE: 2.8,
  RESCUE_RANGE: 3.0,
  TAG_COOLDOWN_MS: 500,

  BOMB_DURATION_SEC: 15,
  BOMB_PASS_LOCK_MS: 800,

  PULSE_SCAN_COOLDOWN_MS: 7000,
  PULSE_SCAN_BLACKOUT_COOLDOWN_MS: 4500,
  PULSE_SCAN_REVEAL_MS: 700,
  PULSE_SCAN_RADIUS: 42,

  DASH_COOLDOWN_MS: 4800,
  DASH_DURATION_MS: 220,
  DASH_SPEED: 20.5,

  DECOY_COOLDOWN_MS: 10000,
  DECOY_DURATION_MS: 6500,

  TAUNT_COOLDOWN_MS: 4000,

  SHOOT_COOLDOWN_MS: 340,
  SHOOT_DAMAGE: 50,
  SHOOT_RANGE: 58,
  MAX_HP: 100,
  RESPAWN_DELAY_MS: 2400,
  SHOOTER_WIN_KILLS: 10,

  CLOAK_STILL_DELAY_MS: 650,
  CLOAK_MIN_ALPHA: 0.12,
} as const;

export interface PlayerSnapshot {
  id: string;
  name: string;
  isBot: boolean;
  role: PlayerRole;
  pos: Vec3;
  yaw: number;
  pitch: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  cloaked: boolean;
  cloakAlpha: number;
  dashActive: boolean;
  sprinting: boolean;
  frozen: boolean;
  hasBomb: boolean;
  hp: number;
  maxHp: number;
  weaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  respawning: boolean;
  caught: boolean;
  catches: number;
  kills: number;
  deaths: number;
  rescues: number;
  survivedSec: number;
  scanCooldownMs: number;
  dashCooldownMs: number;
  decoyCooldownMs: number;
  shootCooldownMs: number;
}

export interface DecoySnapshot {
  id: string;
  ownerId: string;
  pos: Vec3;
  yaw: number;
  createdAt: number;
  expiresAt: number;
}

export type FeedEventType =
  | 'catch'
  | 'scan'
  | 'dash'
  | 'decoy'
  | 'blackout'
  | 'join'
  | 'leave'
  | 'round_start'
  | 'round_end'
  | 'bomb'
  | 'freeze'
  | 'rescue'
  | 'kill';

export interface FeedEvent {
  id: string;
  type: FeedEventType;
  message: string;
  timestamp: number;
}

export interface ScoreEntry {
  id: string;
  name: string;
  isBot: boolean;
  role: PlayerRole;
  caught: boolean;
  catches: number;
  kills: number;
  deaths: number;
  rescues: number;
  survivedSec: number;
  score: number;
}

export interface RoomStateSnapshot {
  type: 'state';
  serverTime: number;
  roomCode: string;
  hostId: string;
  mode: GameModeId;
  mapId: MapId;
  botCount: number;
  phase: RoomPhase;
  roundNumber: number;
  timeLeftSec: number;
  countdownSec: number;
  blackout: boolean;
  bombTimerSec: number;
  bombCarrierId: string | null;
  players: PlayerSnapshot[];
  decoys: DecoySnapshot[];
}

export type ClientMessage =
  | { type: 'create_room'; name: string }
  | { type: 'join_room'; code: string; name: string }
  | { type: 'configure_room'; mode?: GameModeId; mapId?: MapId; botCount?: number }
  | { type: 'start_round' }
  | { type: 'return_lobby' }
  | { type: 'leave_room' }
  | {
      type: 'input';
      seq: number;
      pos: Vec3;
      yaw: number;
      pitch: number;
      vx: number;
      vy: number;
      vz: number;
      grounded: boolean;
      moving: boolean;
      sprinting: boolean;
    }
  | { type: 'primary_action' }
  | { type: 'secondary_action'; dirX?: number; dirZ?: number }
  | { type: 'utility_action' }
  | { type: 'switch_weapon'; weaponId: WeaponId }
  | { type: 'reload_weapon' };

export type ServerMessage =
  | { type: 'room_joined'; roomCode: string; playerId: string; hostId: string }
  | { type: 'error'; message: string }
  | RoomStateSnapshot
  | {
      type: 'pulse_scan_fx';
      seekerId: string;
      origin: Vec3;
      radius: number;
      revealDurationMs: number;
      revealedIds: string[];
      serverTime: number;
    }
  | {
      type: 'dash_fx';
      playerId: string;
      origin: Vec3;
      dirX: number;
      dirZ: number;
    }
  | {
      type: 'decoy_fx';
      decoy: DecoySnapshot;
    }
  | {
      type: 'sound_ripple_fx';
      playerId: string;
      origin: Vec3;
      intensity: number;
    }
  | {
      type: 'tag_fx';
      actorId: string;
      targetId: string;
      origin: Vec3;
      kind: 'catch' | 'freeze' | 'rescue' | 'bomb_pass' | 'explode';
    }
  | {
      type: 'shoot_fx';
      shooterId: string;
      shooterName: string;
      weaponId: WeaponId;
      from: Vec3;
      hits: { to: Vec3; hitPlayerId: string | null }[];
      killed: boolean;
      killedId: string | null;
      killedName: string | null;
    }
  | {
      type: 'feed';
      event: FeedEvent;
    }
  | {
      type: 'round_end';
      winnerTitle: string;
      reason: string;
      scoreboard: ScoreEntry[];
    };
