import type { WebSocket } from 'ws';
import { getWeapon, type WeaponId } from '@shared/weapons';
import {
  GAME_CONFIG,
  type PlayerRole,
  type PlayerSnapshot,
  type Vec3,
} from '@shared/protocol';

export class Player {
  public readonly id: string;
  public readonly name: string;
  public readonly ws: WebSocket | null;
  public readonly isBot: boolean;

  public role: PlayerRole = 'hider';
  public initialRoundRole: PlayerRole = 'hider';
  public pos: Vec3;
  public yaw = 0;
  public pitch = 0;
  public vx = 0;
  public vy = 0;
  public vz = 0;
  public grounded = true;
  public wasGrounded = true;
  public moving = false;
  public sprinting = false;

  public stillSince: number;
  public cloaked = false;
  public cloakAlpha = 1;
  public frozen = false;
  public hasBomb = false;

  public hp: number = GAME_CONFIG.MAX_HP;
  public weaponId: WeaponId = 'rifle';
  public ammo: number = getWeapon('rifle').magSize;
  public reloadEndsAt = 0;
  public respawnAt = 0;

  public dashUntil = 0;
  public lastDashAt = 0;
  public lastScanAt = 0;
  public lastDecoyAt = 0;
  public lastTagAt = 0;
  public lastShootAt = 0;
  public lastTauntAt = 0;
  public lastRippleAt = 0;
  public bombImmuneUntil = 0;

  public caught = false;
  public catches = 0;
  public kills = 0;
  public deaths = 0;
  public rescues = 0;
  public bonusPoints = 0;
  public survivedSec = 0;

  public botGoal: Vec3 | null = null;
  public botNextDecisionAt = 0;

  constructor(id: string, name: string, ws: WebSocket | null, spawn: Vec3, isBot = false) {
    this.id = id;
    this.name = name;
    this.ws = ws;
    this.isBot = isBot;
    this.pos = { ...spawn };
    this.stillSince = Date.now();
  }

  public resetForRound(role: PlayerRole, spawn: Vec3, now: number): void {
    this.role = role;
    this.initialRoundRole = role;
    this.pos = { ...spawn };
    this.yaw = role === 'seeker' ? 0 : Math.atan2(spawn.x, spawn.z);
    this.pitch = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = true;
    this.wasGrounded = true;
    this.moving = false;
    this.sprinting = false;
    this.stillSince = now;
    this.cloaked = false;
    this.cloakAlpha = 1;
    this.frozen = false;
    this.hasBomb = false;
    this.hp = GAME_CONFIG.MAX_HP;
    this.weaponId = 'rifle';
    this.ammo = getWeapon('rifle').magSize;
    this.reloadEndsAt = 0;
    this.respawnAt = 0;
    this.dashUntil = 0;
    this.lastDashAt = 0;
    this.lastScanAt = 0;
    this.lastDecoyAt = 0;
    this.lastTagAt = 0;
    this.lastShootAt = 0;
    this.lastTauntAt = 0;
    this.lastRippleAt = 0;
    this.bombImmuneUntil = 0;
    this.caught = false;
    this.catches = 0;
    this.kills = 0;
    this.deaths = 0;
    this.rescues = 0;
    this.bonusPoints = 0;
    this.survivedSec = 0;
    this.botGoal = null;
    this.botNextDecisionAt = 0;
  }

  public resetForLobby(): void {
    this.role = 'hider';
    this.caught = false;
    this.frozen = false;
    this.hasBomb = false;
    this.cloaked = false;
    this.cloakAlpha = 1;
    this.hp = GAME_CONFIG.MAX_HP;
    this.weaponId = 'rifle';
    this.ammo = getWeapon('rifle').magSize;
    this.reloadEndsAt = 0;
    this.respawnAt = 0;
  }

  public switchWeapon(weaponId: WeaponId): void {
    if (this.weaponId === weaponId) return;
    this.weaponId = weaponId;
    this.ammo = getWeapon(weaponId).magSize;
    this.reloadEndsAt = 0;
  }

  public startReload(now: number): void {
    const spec = getWeapon(this.weaponId);
    if (this.reloadEndsAt > now || this.ammo >= spec.magSize) return;
    this.reloadEndsAt = now + spec.reloadMs;
  }

  public tickReload(now: number): void {
    if (this.reloadEndsAt > 0 && now >= this.reloadEndsAt) {
      this.reloadEndsAt = 0;
      this.ammo = getWeapon(this.weaponId).magSize;
    }
  }

  public isReloading(now: number): boolean {
    return this.reloadEndsAt > now;
  }

  public isRespawning(now: number): boolean {
    return this.respawnAt > now;
  }

  public toSnapshot(now: number, blackout: boolean): PlayerSnapshot {
    const scanCd = blackout
      ? GAME_CONFIG.PULSE_SCAN_BLACKOUT_COOLDOWN_MS
      : GAME_CONFIG.PULSE_SCAN_COOLDOWN_MS;

    return {
      id: this.id,
      name: this.name,
      isBot: this.isBot,
      role: this.role,
      pos: { x: this.pos.x, y: this.pos.y, z: this.pos.z },
      yaw: this.yaw,
      pitch: this.pitch,
      vx: this.vx,
      vy: this.vy,
      vz: this.vz,
      grounded: this.grounded,
      cloaked: this.cloaked,
      cloakAlpha: this.cloakAlpha,
      dashActive: now < this.dashUntil,
      sprinting: this.sprinting,
      frozen: this.frozen,
      hasBomb: this.hasBomb,
      hp: this.hp,
      maxHp: GAME_CONFIG.MAX_HP,
      weaponId: this.weaponId,
      ammo: this.ammo,
      maxAmmo: getWeapon(this.weaponId).magSize,
      reloading: this.isReloading(now),
      respawning: this.isRespawning(now),
      caught: this.caught,
      catches: this.catches,
      kills: this.kills,
      deaths: this.deaths,
      rescues: this.rescues,
      survivedSec: Math.floor(this.survivedSec),
      scanCooldownMs: Math.max(0, scanCd - (now - this.lastScanAt)),
      dashCooldownMs: Math.max(0, GAME_CONFIG.DASH_COOLDOWN_MS - (now - this.lastDashAt)),
      decoyCooldownMs: Math.max(0, GAME_CONFIG.DECOY_COOLDOWN_MS - (now - this.lastDecoyAt)),
      shootCooldownMs: Math.max(0, getWeapon(this.weaponId).fireRateMs - (now - this.lastShootAt)),
    };
  }
}
