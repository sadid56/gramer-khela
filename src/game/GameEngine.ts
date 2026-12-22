import { movementClip, type Gait } from './character/AnimationController';
import { StepCadence } from './audio/FootstepSystem';
import { QualityManager } from './graphics/QualityManager';
import * as THREE from 'three';
import { ArenaPhysics } from '@shared/physics';
import {
  GAME_CONFIG,
  type DecoySnapshot,
  type FeedEvent,
  type GameModeId,
  type MapId,
  type PlayerRole,
  type PlayerSnapshot,
  type RoomPhase,
  type RoomStateSnapshot,
  type ScoreEntry,
  type ServerMessage,
  type Vec3,
} from '@shared/protocol';
import { getWeapon, WEAPON_LIST, type WeaponId } from '@shared/weapons';
import { ArenaBuilder } from '@/game/ArenaBuilder';
import { NetClient, type ConnectionStatus } from '@/game/NetClient';
import { PhysicsWorld } from '@/game/PhysicsWorld';
import { PlayerAvatar } from '@/game/PlayerMesh';
import { PostProcessor } from '@/game/PostProcessor';
import { SoundFx } from '@/game/SoundFx';
import { VfxManager } from '@/game/VfxManager';
import { WeaponViewModel } from '@/game/WeaponViewModel';

export interface HudSnapshot {
  connectionStatus: ConnectionStatus;
  roomCode: string | null;
  playerId: string | null;
  hostId: string | null;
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
  role: PlayerRole;
  pointerLocked: boolean;
  bloomEnabled: boolean;
  quality: string;
  muted: boolean;
  cloaked: boolean;
  cloakAlpha: number;
  frozen: boolean;
  hasBomb: boolean;
  hp: number;
  maxHp: number;
  weaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  adsActive: boolean;
  sniperScoped: boolean;
  respawning: boolean;
  respawnSecLeft: number;
  hitMarker: boolean;
  eliminatedBy: { killerName: string; weaponName: string } | null;
  kills: number;
  dashActive: boolean;
  scanCooldownMs: number;
  scanCooldownMaxMs: number;
  dashCooldownMs: number;
  dashCooldownMaxMs: number;
  decoyCooldownMs: number;
  decoyCooldownMaxMs: number;
  hidersAlive: number;
  hidersTotal: number;
  targetInActionRange: boolean;
  spectatingName: string | null;
  players: PlayerSnapshot[];
  feed: FeedEvent[];
  roundEnd: {
    winnerTitle: string;
    reason: string;
    scoreboard: ScoreEntry[];
  } | null;
  errorMessage: string | null;
}

interface RemotePlayerState {
  avatar: PlayerAvatar;
  targetPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  targetYaw: number;
  currentYaw: number;
  reloading: boolean;
  steps: StepCadence;
  gait: Gait;
  grounded: boolean;
  speed: number;
  cloakAlpha: number;
  frozen: boolean;
  hasBomb: boolean;
  respawning: boolean;
  weaponId: WeaponId;
  role: PlayerRole;
}

interface DecoyEntity {
  avatar: PlayerAvatar;
  createdAt: number;
  expiresAt: number;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena: ArenaBuilder;
  private vfx: VfxManager;
  private sfx: SoundFx;
  private net: NetClient;
  private weaponView: WeaponViewModel;
  private postProcessor: PostProcessor;
  private physicsWorld: PhysicsWorld;
  private lastGrenadeAt = 0;
  private localSteps = new StepCadence();
  private headBobPhase = 0;
  private landDip = 0;
  private wasLocalGrounded = true;
  private quality: QualityManager;
  private hitMarkerUntil = 0;
  private eliminatedBy: { killerName: string; weaponName: string; respawnAt: number } | null = null;

  private rafId: number | null = null;
  private hudTimerId: number | null = null;
  private lastFrameTime = 0;
  private elapsed = 0;
  private previewAngle = 0.61;
  private previewPaused = false;

  public setPreviewPaused(paused: boolean) {
    this.previewPaused = paused;
  }
  private lastInputSendAt = 0;
  private inputSeq = 0;

  private connectionStatus: ConnectionStatus = 'disconnected';
  private roomCode: string | null = null;
  private playerId: string | null = null;
  private hostId: string | null = null;
  private latestState: RoomStateSnapshot | null = null;
  private feed: FeedEvent[] = [];
  private roundEnd: HudSnapshot['roundEnd'] = null;
  private errorMessage: string | null = null;
  private lastPhase: RoomPhase = 'lobby';
  private wasBlackout = false;
  private pendingQuickStart: { mode: GameModeId; mapId: MapId; botCount: number } | null = null;

  private localPos: Vec3 = { x: 0, y: 0, z: 12 };
  private localVx = 0;
  private localVy = 0;
  private localVz = 0;
  private localYaw = 0;
  private localPitch = 0;
  private localGrounded = true;
  private localDashUntil = 0;
  private localDashDirX = 0;
  private localDashDirZ = -1;
  private localRole: PlayerRole = 'hider';
  private localFrozen = false;
  private localHasBomb = false;
  private localRespawning = false;
  private localWeaponId: WeaponId = 'rifle';
  private localReloading = false;

  private keys = new Set<string>();
  private pointerLocked = false;
  private primaryHeld = false;
  private adsHeld = false;
  private lastAutoFireAt = 0;
  private spectatorIndex = 0;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private virtualJumpQueued = false;
  private readonly isTouchDevice: boolean;

  private remotePlayers = new Map<string, RemotePlayerState>();
  private decoys = new Map<string, DecoyEntity>();
  private revealUntil = new Map<string, number>();

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private hudDirty = true;

  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handleMouseDownBound: (e: MouseEvent) => void;
  private handleMouseUpBound: (e: MouseEvent) => void;
  private handleWheelBound: (e: WheelEvent) => void;
  private handlePointerLockChangeBound: () => void;
  private handleContextMenuBound: (e: MouseEvent) => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || window.matchMedia?.('(pointer: coarse)').matches);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.quality = new QualityManager(this.isTouchDevice);
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setPixelRatio(
      this.quality.pixelRatio(
        container.clientWidth,
        container.clientHeight,
        window.devicePixelRatio
      )
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      76,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.05,
      140
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.arena = new ArenaBuilder(this.scene, 'sector_09', this.isTouchDevice);
    this.arena.setHighQuality(this.quality.shadows, this.quality.shadowSize, this.quality.density);
    this.vfx = new VfxManager(this.scene);
    this.sfx = new SoundFx();
    this.weaponView = new WeaponViewModel(
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      this.sfx
    );
    this.postProcessor = new PostProcessor(
      this.renderer,
      this.scene,
      this.camera,
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.postProcessor.setEnabled(!this.isTouchDevice);
    this.physicsWorld = new PhysicsWorld(this.scene, (boomPos) => {
      this.vfx.spawnPulseScan(boomPos, 10);
      this.vfx.spawnBurst(boomPos, 0xff5a1f, 28, 9.5);
      this.sfx.playExplode(boomPos);
    });
    this.physicsWorld.loadMap(this.arena.getMap());

    this.net = new NetClient({
      onStatusChange: (status) => {
        this.connectionStatus = status;
        this.hudDirty = true;
      },
      onMessage: (msg) => this.handleServerMessage(msg),
    });

    this.handleResizeBound = () => this.onResize();
    this.handleKeyDownBound = (e) => this.onKeyDown(e);
    this.handleKeyUpBound = (e) => this.onKeyUp(e);
    this.handleMouseMoveBound = (e) => this.onMouseMove(e);
    this.handleMouseDownBound = (e) => this.onMouseDown(e);
    this.handleMouseUpBound = (e) => this.onMouseUp(e);
    this.handleWheelBound = (e) => this.onWheel(e);
    this.handlePointerLockChangeBound = () => this.onPointerLockChange();
    this.handleContextMenuBound = (e) => e.preventDefault();

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('mousemove', this.handleMouseMoveBound);
    window.addEventListener('mouseup', this.handleMouseUpBound);
    window.addEventListener('wheel', this.handleWheelBound, { passive: true });
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDownBound);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenuBound);
    document.addEventListener('pointerlockchange', this.handlePointerLockChangeBound);

    this.net.connect();
    this.startLoop();
  }

  public createRoom(name: string): void {
    this.errorMessage = null;
    this.net.send({ type: 'create_room', name });
    this.hudDirty = true;
  }

  public joinRoom(code: string, name: string): void {
    this.errorMessage = null;
    this.net.send({ type: 'join_room', code, name });
    this.hudDirty = true;
  }

  public configureRoom(opts: { mode?: GameModeId; mapId?: MapId; botCount?: number }): void {
    if (opts.mapId) {
      this.arena.loadMap(opts.mapId);
      this.physicsWorld.loadMap(this.arena.getMap());
    }
    this.net.send({ type: 'configure_room', ...opts });
    this.hudDirty = true;
  }

  public previewMap(mapId: MapId): void {
    this.arena.loadMap(mapId);
    this.physicsWorld.loadMap(this.arena.getMap());
  }

  public toggleBloom(): void {
    this.postProcessor.toggle();
    this.hudDirty = true;
  }

  public toggleQuality(): void {
    this.quality.cycle();
    this.applyQuality();
  }

  private applyQuality() {
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.renderer.shadowMap.needsUpdate = true;
    this.onResize();
    this.arena.setHighQuality(this.quality.shadows, this.quality.shadowSize, this.quality.density);
    this.hudDirty = true;
  }

  public toggleMute(): void {
    this.sfx.toggleMute();
    this.hudDirty = true;
  }

  public startRound(): void {
    this.errorMessage = null;
    this.net.send({ type: 'start_round' });
    this.hudDirty = true;
  }

  public quickPlaySolo(name: string, mode: GameModeId, mapId: MapId, botCount: number): void {
    this.errorMessage = null;
    this.arena.loadMap(mapId);
    this.physicsWorld.loadMap(this.arena.getMap());
    if (this.roomCode) {
      this.net.send({ type: 'configure_room', mode, mapId, botCount });
      this.net.send({ type: 'start_round' });
      return;
    }
    this.pendingQuickStart = { mode, mapId, botCount };
    this.net.send({ type: 'create_room', name });
    this.hudDirty = true;
  }

  public returnToLobby(): void {
    this.exitPointerLock();
    this.net.send({ type: 'return_lobby' });
    this.hudDirty = true;
  }

  public leaveRoom(): void {
    this.net.send({ type: 'leave_room' });
    this.exitPointerLock();
    this.roomCode = null;
    this.playerId = null;
    this.hostId = null;
    this.latestState = null;
    this.roundEnd = null;
    this.feed = [];
    this.clearEntities();
    this.hudDirty = true;
  }

  public requestPointerLock(): void {
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  public setVirtualMove(x: number, y: number, sprint: boolean): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
    this.virtualSprint = sprint;
  }

  public addLookDelta(dx: number, dy: number): void {
    const fovScale = Math.max(0.28, this.camera.fov / 76);
    const sensitivity = 0.0085 * fovScale;
    this.localYaw -= dx * sensitivity;
    this.localPitch -= dy * sensitivity;
    this.localPitch = Math.max(-1.42, Math.min(1.42, this.localPitch));
  }

  public triggerJump(): void {
    this.virtualJumpQueued = true;
  }

  public setPrimaryHeld(held: boolean): void {
    this.primaryHeld = held;
    if (held) {
      this.lastAutoFireAt = performance.now();
      this.triggerPrimaryAction();
    }
  }

  public toggleAds(): void {
    if (this.latestState?.mode !== 'shooter') return;
    this.adsHeld = !this.adsHeld;
    this.hudDirty = true;
  }

  public triggerSecondary(): void {
    this.triggerSecondaryAction();
  }

  public triggerUtility(): void {
    this.triggerUtilityAction();
  }

  public triggerReload(): void {
    if (this.latestState?.mode !== 'shooter') return;
    this.net.send({ type: 'reload_weapon' });
  }

  public triggerGrenade(): void {
    if (this.latestState?.phase !== 'playing' || this.localRole === 'spectator') return;
    this.throwPhysicsGrenade();
  }

  public switchWeapon(weaponId: WeaponId): void {
    if (this.latestState?.mode !== 'shooter') return;
    this.selectWeapon(weaponId);
  }

  private startLoop(): void {
    this.lastFrameTime = performance.now();

    const frame = (now: number) => {
      this.rafId = requestAnimationFrame(frame);
      const delta = (now - this.lastFrameTime) / 1000;
      const phase = this.latestState?.phase ?? 'lobby';
      if (document.hidden) {
        this.lastFrameTime = now;
        return;
      }
      if ((phase === 'lobby' || phase === 'round_end') && delta < 0.032) return;
      const dt = Math.min(0.05, Math.max(0.001, delta));
      this.lastFrameTime = now;
      this.elapsed += dt;
      if (this.quality.sample(delta, phase === 'playing')) this.applyQuality();

      try {
        this.update(dt, now);
      } catch (err) {
        console.error('[GameEngine] update error:', err);
      }
      if (this.weaponView.isVisible()) {
        this.weaponView.overlayScene.environment = this.scene.environment;
        this.weaponView.overlayScene.environmentIntensity = 0.6;
        this.postProcessor.render(this.weaponView.overlayScene, this.weaponView.overlayCamera);
      } else {
        this.postProcessor.render();
      }
    };
    this.rafId = requestAnimationFrame(frame);

    this.hudTimerId = window.setInterval(() => {
      if (this.hudDirty || (this.latestState && this.latestState.phase !== 'lobby')) {
        this.hudDirty = false;
        this.onHudUpdate(this.buildHudSnapshot());
      }
    }, 100);
  }

  private update(dt: number, nowMs: number): void {
    const phase = this.latestState?.phase ?? 'lobby';
    const blackout = this.latestState?.blackout ?? false;
    const blindfolded =
      phase === 'playing' && this.latestState?.mode === 'kana_machi' && this.localRole === 'seeker';

    this.arena.update(dt, blackout, blindfolded, this.elapsed);
    this.postProcessor.setBlackoutIntensity(blackout);
    this.physicsWorld.update(dt);
    this.vfx.update(dt);
    this.updateRemotePlayers(dt, nowMs);
    this.updateDecoys(dt, nowMs);

    const showGun =
      phase === 'playing' &&
      this.latestState?.mode === 'shooter' &&
      this.localRole === 'fighter' &&
      !this.localRespawning;
    this.weaponView.setVisible(showGun);

    const canControl = this.pointerLocked || this.isTouchDevice;
    const adsNow = showGun && this.adsHeld && canControl && !this.localReloading;
    const isSprintingNow =
      !adsNow &&
      this.localGrounded &&
      Math.hypot(this.localVx, this.localVz) > GAME_CONFIG.WALK_SPEED + 1.2;
    const targetFov = !adsNow
      ? isSprintingNow
        ? 81
        : 76
      : this.localWeaponId === 'sniper'
        ? 22
        : this.localWeaponId === 'rifle'
          ? 52
          : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 14);
      this.camera.updateProjectionMatrix();
    }

    if (showGun) {
      const horizSpeed = Math.hypot(this.localVx, this.localVz);
      this.weaponView.update(dt, horizSpeed, this.localGrounded, this.localReloading, adsNow);

      if (this.primaryHeld && canControl) {
        const spec = getWeapon(this.localWeaponId);
        if (spec.automatic && nowMs - this.lastAutoFireAt >= spec.fireRateMs) {
          this.lastAutoFireAt = nowMs;
          this.net.send({ type: 'primary_action' });
        }
      }
    }

    if (!this.latestState || phase === 'lobby' || phase === 'round_end') {
      // Keep the view continuous when the player pauses or leaves the lobby.
      if (!this.previewPaused) this.previewAngle += dt * 0.024;
      const angle = this.previewAngle;
      const radius = 21;
      this.camera.position.set(Math.cos(angle) * radius, 8.2, Math.sin(angle) * radius);
      this.camera.lookAt(0, 1.5, 0);
      return;
    }

    if (this.localRole === 'spectator') {
      this.updateSpectatorCamera(dt);
      return;
    }

    const lockedInPlace =
      this.localFrozen ||
      this.localRespawning ||
      (phase === 'countdown' &&
        this.localRole === 'seeker' &&
        this.latestState.mode !== 'overload' &&
        this.latestState.mode !== 'shooter');

    const previous = this.localPos;
    const prevVy = this.localVy;
    this.updateLocalPhysics(dt, nowMs, lockedInPlace);

    if (!this.wasLocalGrounded && this.localGrounded && prevVy < -3.0) {
      const impact = Math.min(1.6, Math.abs(prevVy) / 10);
      this.landDip = Math.min(0.24, impact * 0.16);
      this.sfx.playLand(impact);
    }
    this.wasLocalGrounded = this.localGrounded;
    this.landDip += (0 - this.landDip) * Math.min(1, dt * 12);

    const travel = Math.hypot(this.localPos.x - previous.x, this.localPos.z - previous.z);
    const horizSpd = travel / dt;
    let headBobY = 0;
    let headRoll = 0;
    if (this.localGrounded && !lockedInPlace && horizSpd > 0.8 && !adsNow) {
      this.headBobPhase += dt * Math.min(13, horizSpd * 1.35);
      const amp = horizSpd > 7.5 ? 0.055 : 0.032;
      headBobY = Math.sin(this.headBobPhase * 2) * amp;
      headRoll = Math.cos(this.headBobPhase) * 0.008;
    }

    this.camera.position.set(
      this.localPos.x,
      this.localPos.y + GAME_CONFIG.EYE_HEIGHT + headBobY - this.landDip,
      this.localPos.z
    );
    this.camera.rotation.y = this.localYaw;
    this.camera.rotation.x = this.localPitch;
    this.camera.rotation.z = headRoll;

    this.sfx.updateListener(this.localPos, this.localYaw);
    const walking =
      this.localGrounded && !lockedInPlace && horizSpd > 1.2 && nowMs >= this.localDashUntil;
    if (this.localSteps.advance(travel, horizSpd > 7.5, nowMs, walking)) {
      this.sfx.playFootstep(this.arena.getMap().id, this.localPos, horizSpd > 7.5);
    }

    if (nowMs - this.lastInputSendAt >= GAME_CONFIG.TICK_MS) {
      this.lastInputSendAt = nowMs;
      const moving =
        Math.hypot(this.virtualMoveX, this.virtualMoveY) > 0.12 ||
        this.keys.has('KeyW') ||
        this.keys.has('KeyS') ||
        this.keys.has('KeyA') ||
        this.keys.has('KeyD') ||
        this.keys.has('ArrowUp') ||
        this.keys.has('ArrowDown') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight');
      const sprinting =
        moving && (this.virtualSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));

      this.net.send({
        type: 'input',
        seq: ++this.inputSeq,
        pos: { ...this.localPos },
        yaw: this.localYaw,
        pitch: this.localPitch,
        vx: this.localVx,
        vy: this.localVy,
        vz: this.localVz,
        grounded: this.localGrounded,
        moving: !lockedInPlace && moving,
        sprinting: !lockedInPlace && sprinting,
      });
    }
  }

  private updateLocalPhysics(dt: number, nowMs: number, frozen: boolean): void {
    const blackout = this.latestState?.blackout ?? false;

    let forwardInput = 0;
    let strafeInput = 0;
    if (!frozen) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafeInput += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafeInput -= 1;
      forwardInput += this.virtualMoveY;
      strafeInput += this.virtualMoveX;
    }

    const sinY = Math.sin(this.localYaw);
    const cosY = Math.cos(this.localYaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    let wishX = fwdX * forwardInput + rightX * strafeInput;
    let wishZ = fwdZ * forwardInput + rightZ * strafeInput;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    const isDashing = !frozen && nowMs < this.localDashUntil;
    if (isDashing) {
      this.localVx = this.localDashDirX * GAME_CONFIG.DASH_SPEED;
      this.localVz = this.localDashDirZ * GAME_CONFIG.DASH_SPEED;
    } else {
      const sprinting =
        this.virtualSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      let maxSpeed = sprinting ? GAME_CONFIG.SPRINT_SPEED : GAME_CONFIG.WALK_SPEED;
      if (this.localRole === 'seeker') {
        maxSpeed *= blackout ? GAME_CONFIG.BLACKOUT_SEEKER_BONUS : GAME_CONFIG.SEEKER_SPEED_BONUS;
      } else if (this.localHasBomb) {
        maxSpeed *= GAME_CONFIG.BOMB_CARRIER_BONUS;
      }

      const targetVx = wishX * maxSpeed;
      const targetVz = wishZ * maxSpeed;
      const accel = this.localGrounded ? 15 : 5;
      const blend = Math.min(1, accel * dt);
      this.localVx += (targetVx - this.localVx) * blend;
      this.localVz += (targetVz - this.localVz) * blend;
    }

    if (!frozen && this.localGrounded && (this.keys.has('Space') || this.virtualJumpQueued)) {
      this.localVy = GAME_CONFIG.JUMP_VELOCITY;
      this.localGrounded = false;
      this.sfx.playJump();
    }
    this.virtualJumpQueued = false;

    this.localVy -= GAME_CONFIG.GRAVITY * dt;

    const nextPos: Vec3 = {
      x: this.localPos.x + this.localVx * dt,
      y: this.localPos.y + this.localVy * dt,
      z: this.localPos.z + this.localVz * dt,
    };

    const resolved = ArenaPhysics.resolvePlayerCollision(
      this.arena.getMap(),
      nextPos,
      this.localVy
    );
    this.localPos = resolved.pos;
    this.localVy = resolved.vy;
    this.localGrounded = resolved.grounded;
  }

  private updateSpectatorCamera(dt: number): void {
    const targets = this.getAliveSpectatorTargets();
    if (targets.length === 0) {
      const angle = this.elapsed * 0.25;
      this.camera.position.set(Math.cos(angle) * 18, 9, Math.sin(angle) * 18);
      this.camera.lookAt(0, 1.5, 0);
      return;
    }

    const idx = ((this.spectatorIndex % targets.length) + targets.length) % targets.length;
    const target = targets[idx];
    const remote = this.remotePlayers.get(target.id);
    const focusPos = remote
      ? remote.currentPos
      : new THREE.Vector3(target.pos.x, target.pos.y, target.pos.z);

    const yaw = remote ? remote.currentYaw : target.yaw;
    const desired = new THREE.Vector3(
      focusPos.x + Math.sin(yaw) * 4.4,
      focusPos.y + 3.1,
      focusPos.z + Math.cos(yaw) * 4.4
    );

    this.camera.position.lerp(desired, Math.min(1, dt * 6));
    this.camera.lookAt(focusPos.x, focusPos.y + 1.35, focusPos.z);
  }

  private getAliveSpectatorTargets(): PlayerSnapshot[] {
    if (!this.latestState) return [];
    return this.latestState.players.filter((p) => p.id !== this.playerId && p.role !== 'spectator');
  }

  private updateRemotePlayers(dt: number, nowMs: number): void {
    const interp = Math.min(1, dt * 14);
    for (const [id, rp] of this.remotePlayers.entries()) {
      rp.avatar.group.visible = !rp.respawning;
      const beforeX = rp.currentPos.x,
        beforeZ = rp.currentPos.z;
      rp.currentPos.lerp(rp.targetPos, interp);
      const travel = Math.hypot(rp.currentPos.x - beforeX, rp.currentPos.z - beforeZ);
      const walking =
        this.latestState?.phase === 'playing' &&
        rp.grounded &&
        !rp.frozen &&
        !rp.respawning &&
        rp.speed > 1.2 &&
        rp.speed < 16 &&
        rp.cloakAlpha > 0.5;
      if (rp.steps.advance(travel, rp.speed > 7.5, nowMs, walking)) {
        this.sfx.playFootstep(this.arena.getMap().id, rp.currentPos, rp.speed > 7.5, true);
      }
      rp.currentYaw = lerpAngle(rp.currentYaw, rp.targetYaw, interp);

      rp.avatar.group.position.copy(rp.currentPos);
      rp.avatar.group.rotation.y = rp.currentYaw;

      const revealEnd = this.revealUntil.get(id) ?? 0;
      const revealLeft = Math.max(0, revealEnd - nowMs);
      const revealIntensity = revealLeft > 0 ? Math.min(1, revealLeft / 250) : 0;

      rp.avatar.setRole(rp.role);
      rp.avatar.setWeapon(this.latestState?.mode === 'shooter' ? rp.weaponId : null);
      rp.avatar.updateVisuals(
        dt,
        rp.speed,
        rp.cloakAlpha,
        revealIntensity,
        rp.frozen,
        rp.hasBomb,
        this.elapsed,
        rp.grounded,
        rp.gait
      );
    }
  }

  private updateDecoys(dt: number, nowMs: number): void {
    for (const [id, dec] of this.decoys.entries()) {
      const total = Math.max(1, dec.expiresAt - dec.createdAt);
      const remaining = Math.max(0, dec.expiresAt - nowMs);
      if (remaining <= 0) {
        this.scene.remove(dec.avatar.group);
        dec.avatar.dispose();
        this.decoys.delete(id);
        continue;
      }
      dec.avatar.updateDecoyFlicker(dt, this.elapsed, remaining / total);
    }
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'room_joined': {
        this.roomCode = msg.roomCode;
        this.playerId = msg.playerId;
        this.hostId = msg.hostId;
        this.errorMessage = null;
        this.roundEnd = null;
        if (this.pendingQuickStart) {
          const qs = this.pendingQuickStart;
          this.pendingQuickStart = null;
          this.net.send({
            type: 'configure_room',
            mode: qs.mode,
            mapId: qs.mapId,
            botCount: qs.botCount,
          });
          this.net.send({ type: 'start_round' });
        }
        this.hudDirty = true;
        break;
      }
      case 'error':
        this.errorMessage = msg.message;
        this.hudDirty = true;
        break;
      case 'state':
        this.applyStateSnapshot(msg);
        break;
      case 'pulse_scan_fx': {
        this.vfx.spawnPulseScan(msg.origin, msg.radius);
        this.sfx.playPulseScan(msg.seekerId === this.playerId ? undefined : msg.origin);
        const expiresAt = performance.now() + msg.revealDurationMs;
        for (const rid of msg.revealedIds) {
          this.revealUntil.set(rid, expiresAt);
        }
        break;
      }
      case 'dash_fx':
        this.vfx.spawnBurst(msg.origin, 0x5be3ff, 12, 6);
        if (msg.playerId === this.playerId) {
          this.sfx.playDash();
          this.localDashDirX = msg.dirX;
          this.localDashDirZ = msg.dirZ;
          this.localDashUntil = performance.now() + GAME_CONFIG.DASH_DURATION_MS;
        }
        break;
      case 'decoy_fx':
        this.upsertDecoy(msg.decoy);
        this.vfx.spawnBurst(msg.decoy.pos, 0x6ef0ff, 10, 3.8);
        if (msg.decoy.ownerId === this.playerId) this.sfx.playDecoy();
        break;
      case 'sound_ripple_fx':
        if (msg.playerId !== this.playerId) {
          this.vfx.spawnSoundRipple(msg.origin, msg.intensity);
        }
        break;
      case 'tag_fx':
        if (msg.kind !== 'explode') this.remotePlayers.get(msg.actorId)?.avatar.gesture('Interact');
        if (msg.kind === 'freeze') {
          this.vfx.spawnBurst(msg.origin, 0x5be3ff, 20, 6.5);
          this.sfx.playFreeze(msg.origin);
        } else if (msg.kind === 'rescue') {
          this.vfx.spawnBurst(msg.origin, 0x46e387, 18, 6.0);
          this.sfx.playRescue(msg.origin);
        } else if (msg.kind === 'explode') {
          this.vfx.spawnBurst(msg.origin, 0xff3314, 34, 11);
          this.vfx.spawnPulseScan(msg.origin, 12);
          this.sfx.playExplode(msg.origin);
        } else {
          this.vfx.spawnBurst(msg.origin, 0xff5a1f, 20, 7.5);
          this.sfx.playCatch(msg.origin);
        }
        break;
      case 'shoot_fx': {
        const spec = getWeapon(msg.weaponId);
        const isLocal = msg.shooterId === this.playerId;
        const origin = isLocal
          ? this.weaponView.getMuzzleWorldPosition(this.camera)
          : {
              x: msg.from.x,
              y: msg.from.y - 0.16,
              z: msg.from.z,
            };
        const bulletSpeed =
          msg.weaponId === 'sniper' ? 210 : msg.weaponId === 'shotgun' ? 115 : 145;
        let anyHit = false;
        for (const h of msg.hits) {
          this.vfx.spawnBulletTracer(
            origin,
            h.to,
            h.hitPlayerId ? 0xff4518 : spec.tracerColor,
            h.hitPlayerId !== null,
            bulletSpeed
          );
          this.physicsWorld.applyImpulseAt(h.to, 3.2, 5.5);
          if (h.hitPlayerId) {
            anyHit = true;
            if (msg.killed) this.vfx.spawnBurst(h.to, 0xff3314, 18, 6.5);
          }
        }
        if (isLocal) {
          this.weaponView.triggerRecoil(msg.weaponId);
          this.sfx.playShoot(msg.weaponId);
          if (anyHit) {
            this.sfx.playHit();
            this.hitMarkerUntil = performance.now() + 180;
            this.hudDirty = true;
          }
        } else {
          this.remotePlayers.get(msg.shooterId)?.avatar.gesture('2H_Ranged_Shoot');
          this.sfx.playShoot(msg.weaponId, msg.from);
          if (msg.killed && msg.killedId === this.playerId) {
            this.eliminatedBy = {
              killerName: msg.shooterName,
              weaponName: spec.name,
              respawnAt: performance.now() + GAME_CONFIG.RESPAWN_DELAY_MS,
            };
            this.hudDirty = true;
          }
        }
        break;
      }
      case 'feed':
        this.feed = [msg.event, ...this.feed].slice(0, 2);
        this.hudDirty = true;
        break;
      case 'round_end':
        this.roundEnd = {
          winnerTitle: msg.winnerTitle,
          reason: msg.reason,
          scoreboard: msg.scoreboard,
        };
        this.exitPointerLock();
        this.hudDirty = true;
        break;
    }
  }

  private applyStateSnapshot(state: RoomStateSnapshot): void {
    const prevPhase = this.lastPhase;
    this.latestState = state;
    this.hostId = state.hostId;
    this.lastPhase = state.phase;

    if (this.arena.getMap().id !== state.mapId) {
      this.arena.loadMap(state.mapId);
      this.physicsWorld.loadMap(this.arena.getMap());
    }
    if (state.phase === 'playing') {
      this.sfx.setAmbient(state.mapId);
    } else if (state.phase === 'lobby') {
      this.sfx.stopAmbient();
    }

    if (state.blackout && !this.wasBlackout) {
      this.sfx.playBlackout();
    }
    this.wasBlackout = state.blackout;

    if (state.phase === 'countdown' && prevPhase !== 'countdown') {
      this.roundEnd = null;
      this.hudDirty = true;
    }

    const activeIds = new Set<string>();

    for (const p of state.players) {
      if (p.id === this.playerId) {
        const roleChanged = p.role !== this.localRole;
        const respawnFinished = this.localRespawning && !p.respawning;
        if (respawnFinished) this.eliminatedBy = null;
        this.localRole = p.role;
        this.localFrozen = p.frozen;
        this.localHasBomb = p.hasBomb;
        this.localRespawning = p.respawning;
        this.localReloading = p.reloading;
        if (p.weaponId !== this.localWeaponId) {
          this.localWeaponId = p.weaponId;
          this.weaponView.setWeapon(p.weaponId);
        }

        const distErr = Math.hypot(
          p.pos.x - this.localPos.x,
          p.pos.y - this.localPos.y,
          p.pos.z - this.localPos.z
        );
        const enteredRound =
          (state.phase === 'countdown' && prevPhase !== 'countdown') ||
          (state.phase === 'playing' && prevPhase === 'lobby');
        if (enteredRound || roleChanged || respawnFinished || distErr > 4.2) {
          this.localSteps.reset();
          this.localPos = { ...p.pos };
          this.localVx = 0;
          this.localVy = 0;
          this.localVz = 0;
          if (enteredRound) {
            this.localYaw = p.yaw;
            this.localPitch = 0;
          }
        }
        continue;
      }

      if (p.role === 'spectator') {
        const existing = this.remotePlayers.get(p.id);
        if (existing) {
          this.scene.remove(existing.avatar.group);
          existing.avatar.dispose();
          this.remotePlayers.delete(p.id);
        }
        continue;
      }

      activeIds.add(p.id);
      let rp = this.remotePlayers.get(p.id);
      if (!rp) {
        const avatar = new PlayerAvatar(false);
        avatar.setRole(p.role);
        avatar.group.position.set(p.pos.x, p.pos.y, p.pos.z);
        avatar.group.rotation.y = p.yaw;
        this.scene.add(avatar.group);
        rp = {
          avatar,
          targetPos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z),
          currentPos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z),
          targetYaw: p.yaw,
          currentYaw: p.yaw,
          reloading: p.reloading,
          steps: new StepCadence(),
          gait: movementClip(p.vx, p.vz, p.yaw),
          grounded: p.grounded,
          speed: 0,
          cloakAlpha: p.cloakAlpha,
          frozen: p.frozen,
          hasBomb: p.hasBomb,
          respawning: p.respawning,
          weaponId: p.weaponId,
          role: p.role,
        };
        this.remotePlayers.set(p.id, rp);
      } else {
        rp.targetPos.set(p.pos.x, p.pos.y, p.pos.z);
        if (rp.respawning !== p.respawning || rp.currentPos.distanceToSquared(rp.targetPos) > 25) {
          rp.steps.reset();
          rp.currentPos.copy(rp.targetPos);
          rp.currentYaw = p.yaw;
        }
        rp.targetYaw = p.yaw;
        if (p.reloading && !rp.reloading) rp.avatar.gesture('2H_Ranged_Reload');
        rp.reloading = p.reloading;
        rp.grounded = p.grounded;
        rp.speed = Math.hypot(p.vx, p.vz);
        rp.gait = movementClip(p.vx, p.vz, p.yaw);
        rp.cloakAlpha = p.cloakAlpha;
        rp.frozen = p.frozen;
        rp.hasBomb = p.hasBomb;
        rp.respawning = p.respawning;
        rp.weaponId = p.weaponId;
        rp.role = p.role;
      }
    }

    for (const [id, rp] of this.remotePlayers.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rp.avatar.group);
        rp.avatar.dispose();
        this.remotePlayers.delete(id);
      }
    }

    const activeDecoyIds = new Set<string>();
    for (const d of state.decoys) {
      activeDecoyIds.add(d.id);
      this.upsertDecoy(d);
    }
    for (const [id, ent] of this.decoys.entries()) {
      if (!activeDecoyIds.has(id)) {
        this.scene.remove(ent.avatar.group);
        ent.avatar.dispose();
        this.decoys.delete(id);
      }
    }
  }

  private upsertDecoy(decoy: DecoySnapshot): void {
    if (this.decoys.has(decoy.id)) return;
    const avatar = new PlayerAvatar(true);
    avatar.group.position.set(decoy.pos.x, decoy.pos.y, decoy.pos.z);
    avatar.group.rotation.y = decoy.yaw;
    this.scene.add(avatar.group);
    const nowPerf = performance.now();
    const lifetime = Math.max(200, decoy.expiresAt - Date.now());
    this.decoys.set(decoy.id, {
      avatar,
      createdAt: nowPerf,
      expiresAt: nowPerf + lifetime,
    });
  }

  private triggerPrimaryAction(): void {
    if (!this.latestState || this.latestState.phase !== 'playing') return;
    if (this.localRole === 'spectator') {
      this.spectatorIndex += 1;
      this.hudDirty = true;
      return;
    }
    this.net.send({ type: 'primary_action' });
  }

  private triggerSecondaryAction(): void {
    if (!this.latestState || this.latestState.phase !== 'playing') return;
    if (this.localRole === 'spectator') {
      this.spectatorIndex -= 1;
      this.hudDirty = true;
      return;
    }

    const sinY = Math.sin(this.localYaw);
    const cosY = Math.cos(this.localYaw);
    let dirX = -sinY;
    let dirZ = -cosY;

    let fwd = this.virtualMoveY;
    let str = this.virtualMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) str += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) str -= 1;
    if (fwd !== 0 || str !== 0) {
      dirX = -sinY * fwd + cosY * str;
      dirZ = -cosY * fwd - sinY * str;
    }

    this.net.send({ type: 'secondary_action', dirX, dirZ });
  }

  private triggerUtilityAction(): void {
    if (!this.latestState || this.latestState.phase !== 'playing') return;
    if (this.localRole === 'spectator') return;
    this.net.send({ type: 'utility_action' });
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);
    if (e.repeat) return;

    if (e.code === 'KeyE') {
      if (this.latestState?.mode === 'shooter') this.triggerUtilityAction();
      else this.triggerPrimaryAction();
    } else if (e.code === 'KeyQ') {
      this.triggerSecondaryAction();
    } else if (e.code === 'KeyR' && this.latestState?.mode === 'shooter') {
      this.net.send({ type: 'reload_weapon' });
    } else if (e.code === 'Digit1' && this.latestState?.mode === 'shooter') {
      this.selectWeapon('rifle');
    } else if (e.code === 'Digit2' && this.latestState?.mode === 'shooter') {
      this.selectWeapon('shotgun');
    } else if (e.code === 'Digit3' && this.latestState?.mode === 'shooter') {
      this.selectWeapon('sniper');
    } else if (e.code === 'KeyB') {
      this.toggleBloom();
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (
      e.code === 'KeyG' &&
      this.latestState?.phase === 'playing' &&
      this.localRole !== 'spectator'
    ) {
      this.throwPhysicsGrenade();
    } else if (this.localRole === 'spectator' && e.code === 'ArrowRight') {
      this.spectatorIndex += 1;
      this.hudDirty = true;
    } else if (this.localRole === 'spectator' && e.code === 'ArrowLeft') {
      this.spectatorIndex -= 1;
      this.hudDirty = true;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private onMouseMove(e: MouseEvent): void {
    if (!this.pointerLocked) return;
    const fovScale = Math.max(0.28, this.camera.fov / 76);
    const sensitivity = 0.0022 * fovScale;
    this.localYaw -= e.movementX * sensitivity;
    this.localPitch -= e.movementY * sensitivity;
    this.localPitch = Math.max(-1.42, Math.min(1.42, this.localPitch));
  }

  private onMouseDown(e: MouseEvent): void {
    const phase = this.latestState?.phase ?? 'lobby';
    if (phase !== 'playing' && phase !== 'countdown') return;

    if (this.localRole === 'spectator') {
      if (e.button === 0) this.triggerPrimaryAction();
      else if (e.button === 2) this.triggerSecondaryAction();
      return;
    }

    if (this.isTouchDevice) return;

    if (!this.pointerLocked) {
      this.requestPointerLock();
      return;
    }

    if (e.button === 0) {
      this.primaryHeld = true;
      this.lastAutoFireAt = performance.now();
      this.triggerPrimaryAction();
    } else if (e.button === 2) {
      if (this.latestState?.mode === 'shooter') {
        this.adsHeld = !this.adsHeld;
        this.hudDirty = true;
      } else {
        this.triggerSecondaryAction();
      }
    }
  }

  private onMouseUp(e: MouseEvent): void {
    if (e.button === 0) this.primaryHeld = false;
  }

  private onWheel(e: WheelEvent): void {
    if (this.latestState?.mode !== 'shooter' || !this.pointerLocked) return;
    const idx = WEAPON_LIST.findIndex((w) => w.id === this.localWeaponId);
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = WEAPON_LIST[(idx + dir + WEAPON_LIST.length) % WEAPON_LIST.length];
    this.selectWeapon(next.id);
  }

  private selectWeapon(weaponId: WeaponId): void {
    if (this.localWeaponId === weaponId) return;
    this.localWeaponId = weaponId;
    this.adsHeld = false;
    this.weaponView.setWeapon(weaponId);
    this.net.send({ type: 'switch_weapon', weaponId });
    this.hudDirty = true;
  }

  private onPointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (this.isTouchDevice) return;

    if (!this.pointerLocked) {
      this.primaryHeld = false;
      this.adsHeld = false;
    }
    this.hudDirty = true;
  }

  private throwPhysicsGrenade(): void {
    const now = performance.now();
    if (now - this.lastGrenadeAt < 2200) return;
    this.lastGrenadeAt = now;
    const cosPitch = Math.cos(this.localPitch);
    const dir = {
      x: -Math.sin(this.localYaw) * cosPitch,
      y: Math.sin(this.localPitch),
      z: -Math.cos(this.localYaw) * cosPitch,
    };
    this.physicsWorld.throwGrenade(
      {
        x: this.localPos.x,
        y: this.localPos.y + GAME_CONFIG.EYE_HEIGHT - 0.12,
        z: this.localPos.z,
      },
      dir
    );
    this.sfx.playDash();
  }

  private onResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.weaponView.resize(w / h);
    const ratio = this.quality.pixelRatio(w, h, window.devicePixelRatio);
    this.renderer.setDrawingBufferSize(w, h, ratio);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    this.postProcessor.resize(w, h, ratio);
  }

  private buildHudSnapshot(): HudSnapshot {
    const state = this.latestState;
    const me = state?.players.find((p) => p.id === this.playerId) ?? null;
    const blackout = state?.blackout ?? false;
    const mode = state?.mode ?? 'hide_seek';

    const hidersAlive =
      state?.players.filter((p) => p.role === 'hider' && !p.caught && !p.frozen).length ?? 0;
    const hidersTotal = state?.players.filter((p) => p.role !== 'seeker').length ?? 0;

    let targetInActionRange = false;
    if (state?.phase === 'playing') {
      for (const p of state.players) {
        if (p.id === this.playerId || p.role === 'spectator') continue;
        const d = Math.hypot(
          p.pos.x - this.localPos.x,
          p.pos.y - this.localPos.y,
          p.pos.z - this.localPos.z
        );
        if (
          this.localRole === 'seeker' &&
          p.role === 'hider' &&
          !p.frozen &&
          d <= GAME_CONFIG.TAG_RANGE
        ) {
          targetInActionRange = true;
          break;
        }
        if (mode === 'overload' && this.localHasBomb && d <= GAME_CONFIG.TAG_RANGE) {
          targetInActionRange = true;
          break;
        }
        if (
          mode === 'borof_pani' &&
          this.localRole === 'hider' &&
          !this.localFrozen &&
          p.frozen &&
          d <= GAME_CONFIG.RESCUE_RANGE
        ) {
          targetInActionRange = true;
          break;
        }
      }
    }

    let spectatingName: string | null = null;
    if (this.localRole === 'spectator') {
      const targets = this.getAliveSpectatorTargets();
      if (targets.length > 0) {
        const idx = ((this.spectatorIndex % targets.length) + targets.length) % targets.length;
        spectatingName = `${targets[idx].name} (${targets[idx].role.toUpperCase()})`;
      }
    }

    return {
      connectionStatus: this.connectionStatus,
      roomCode: this.roomCode,
      playerId: this.playerId,
      hostId: this.hostId,
      mode,
      mapId: state?.mapId ?? 'sector_09',
      botCount: state?.botCount ?? 0,
      phase: state?.phase ?? 'lobby',
      roundNumber: state?.roundNumber ?? 0,
      timeLeftSec: state?.timeLeftSec ?? GAME_CONFIG.ROUND_DURATION_SEC,
      countdownSec: state?.countdownSec ?? 0,
      blackout,
      bombTimerSec: state?.bombTimerSec ?? 0,
      bombCarrierId: state?.bombCarrierId ?? null,
      role: this.localRole,
      pointerLocked: this.pointerLocked,
      bloomEnabled: this.postProcessor.isEnabled(),
      quality: this.quality.name,
      muted: this.sfx.isMuted(),
      cloaked: me?.cloaked ?? false,
      cloakAlpha: me?.cloakAlpha ?? 1,
      frozen: this.localFrozen,
      hasBomb: this.localHasBomb,
      hp: me?.hp ?? GAME_CONFIG.MAX_HP,
      maxHp: me?.maxHp ?? GAME_CONFIG.MAX_HP,
      weaponId: me?.weaponId ?? this.localWeaponId,
      ammo: me?.ammo ?? getWeapon(this.localWeaponId).magSize,
      maxAmmo: me?.maxAmmo ?? getWeapon(this.localWeaponId).magSize,
      reloading: me?.reloading ?? false,
      adsActive: this.adsHeld && (this.pointerLocked || this.isTouchDevice) && !this.localReloading,
      sniperScoped: this.weaponView.isVisible() && this.weaponView.isSniperScoped(),
      respawning: this.localRespawning,
      respawnSecLeft: this.eliminatedBy
        ? Math.max(0, (this.eliminatedBy.respawnAt - performance.now()) / 1000)
        : 0,
      hitMarker: performance.now() < this.hitMarkerUntil,
      eliminatedBy:
        this.localRespawning && this.eliminatedBy
          ? {
              killerName: this.eliminatedBy.killerName,
              weaponName: this.eliminatedBy.weaponName,
            }
          : null,
      kills: me?.kills ?? 0,
      dashActive: performance.now() < this.localDashUntil,
      scanCooldownMs: me?.scanCooldownMs ?? 0,
      scanCooldownMaxMs: blackout
        ? GAME_CONFIG.PULSE_SCAN_BLACKOUT_COOLDOWN_MS
        : GAME_CONFIG.PULSE_SCAN_COOLDOWN_MS,
      dashCooldownMs: me?.dashCooldownMs ?? 0,
      dashCooldownMaxMs: GAME_CONFIG.DASH_COOLDOWN_MS,
      decoyCooldownMs: me?.decoyCooldownMs ?? 0,
      decoyCooldownMaxMs: GAME_CONFIG.DECOY_COOLDOWN_MS,
      hidersAlive,
      hidersTotal,
      targetInActionRange,
      spectatingName,
      players: state?.players ?? [],
      feed: this.feed,
      roundEnd: this.roundEnd,
      errorMessage: this.errorMessage,
    };
  }

  private clearEntities(): void {
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.avatar.group);
      rp.avatar.dispose();
    }
    this.remotePlayers.clear();

    for (const dec of this.decoys.values()) {
      this.scene.remove(dec.avatar.group);
      dec.avatar.dispose();
    }
    this.decoys.clear();
    this.revealUntil.clear();
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.hudTimerId !== null) clearInterval(this.hudTimerId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('mousemove', this.handleMouseMoveBound);
    window.removeEventListener('mouseup', this.handleMouseUpBound);
    window.removeEventListener('wheel', this.handleWheelBound);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDownBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenuBound);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChangeBound);

    this.exitPointerLock();
    this.sfx.dispose();
    this.net.disconnect();
    this.clearEntities();
    this.weaponView.dispose();
    this.physicsWorld.dispose();
    this.postProcessor.dispose();
    this.arena.dispose();
    this.vfx.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
