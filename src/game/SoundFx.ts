import { Acoustics } from './audio/Acoustics';
import { FootstepSystem, samples, surfaceAt, obstructed } from './audio/FootstepSystem';
import { getMap } from '@shared/maps/index';
import type { MapId, Vec3 } from '@shared/protocol';
import type { WeaponId } from '@shared/weapons';

const AMBIENT_FILE: Record<MapId, string> = {
  sector_09: 'ambient_village',
  blackout_core: 'ambient_cyber',
  courtyard: 'ambient_bazaar',
  labyrinth: 'ambient_frost',
};

export class SoundFx {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private acoustics?: Acoustics;
  private gust?: OscillatorNode;
  private stepBus?: GainNode;
  private footsteps = new FootstepSystem();
  private listenerPos: Vec3 = { x: 0, y: 0, z: 0 };
  private muted = false;
  private ambientMap: MapId | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private birdTimer: number | null = null;
  private customBuffers = new Map<string, AudioBuffer | null>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.9;
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 5;
      this.masterGain.connect(compressor).connect(this.ctx.destination);
      this.stepBus = this.ctx.createGain();
      this.stepBus.gain.value = this.masterGain.gain.value;
      this.stepBus.connect(compressor);
      this.acoustics = new Acoustics(this.ctx, this.masterGain, compressor);
      for (const key of ['rifle', 'shotgun', 'sniper', 'mag_in', 'mag_out', 'bolt_rack'])
        void this.preloadCustom(key);
      for (const sample of samples) void this.preloadCustom(sample);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.stepBus?.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  public updateListener(pos: Vec3, yaw: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.listenerPos = pos;
    const listener = ctx.listener;
    const now = ctx.currentTime;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);

    if (listener.positionX) {
      listener.positionX.setValueAtTime(pos.x, now);
      listener.positionY.setValueAtTime(pos.y + 1.5, now);
      listener.positionZ.setValueAtTime(pos.z, now);
      listener.forwardX.setValueAtTime(fwdX, now);
      listener.forwardY.setValueAtTime(0, now);
      listener.forwardZ.setValueAtTime(fwdZ, now);
      listener.upX.setValueAtTime(0, now);
      listener.upY.setValueAtTime(1, now);
      listener.upZ.setValueAtTime(0, now);
    }
  }

  public setAmbient(mapId: MapId): void {
    if (this.ambientMap === mapId && this.ambientSource) return;
    this.stopAmbient();
    this.ambientMap = mapId;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    this.acoustics?.setMap(mapId);
    const customName = AMBIENT_FILE[mapId];
    const customBuf = this.customBuffers.get(customName);
    if (customBuf) {
      this.startAmbientBuffer(ctx, customBuf, 0.14);
      return;
    }

    this.preloadCustom(customName).then((loaded) => {
      if (loaded && this.ambientMap === mapId && this.ctx) {
        this.stopAmbient();
        this.ambientMap = mapId;
        this.acoustics?.setMap(mapId);
        this.startAmbientBuffer(this.ctx, loaded, 0.14);
      }
    });

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mapId === 'blackout_core' ? 'lowpass' : 'bandpass';
    filter.frequency.value = mapId === 'blackout_core' ? 130 : mapId === 'labyrinth' ? 720 : 440;
    this.gust = ctx.createOscillator();
    this.gust.frequency.value = mapId === 'blackout_core' ? 0.32 : 0.09;
    const depth = ctx.createGain();
    depth.gain.value = filter.frequency.value * 0.32;
    this.gust.connect(depth).connect(filter.frequency);
    this.gust.start();
    filter.Q.value = mapId === 'labyrinth' ? 2.2 : 0.85;

    const gain = ctx.createGain();
    gain.gain.value = mapId === 'blackout_core' ? 0.032 : 0.022;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.ambientSource = src;
    this.ambientGain = gain;

    if (mapId === 'sector_09') {
      this.birdTimer = window.setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        if (Math.random() < 0.4) this.playBirdChirp();
      }, 4200);
    }
  }

  public stopAmbient(): void {
    this.gust?.stop();
    this.gust?.disconnect();
    this.gust = undefined;
    this.acoustics?.setMap(null);
    this.ambientMap = null;
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // stopped
      }
      this.ambientSource.disconnect();
      this.ambientSource = null;
    }
    if (this.ambientGain) {
      this.ambientGain.disconnect();
      this.ambientGain = null;
    }
    if (this.birdTimer !== null) {
      clearInterval(this.birdTimer);
      this.birdTimer = null;
    }
  }

  public playFootstep(mapId: MapId, pos: Vec3, sprinting: boolean, remote = false): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || !this.stepBus || this.muted) return;
    const distance = remote
      ? Math.hypot(
          pos.x - this.listenerPos.x,
          pos.y - this.listenerPos.y,
          pos.z - this.listenerPos.z
        )
      : 0;
    if (distance >= 22) return;
    const surface = surfaceAt(getMap(mapId), pos);
    const override = surface === 'grass' ? 'footstep_grass' : 'footstep_stone';
    if (!this.customBuffers.has(override)) void this.preloadCustom(override);
    const custom = this.customBuffers.get(override);
    const buffer = custom ?? this.customBuffers.get(this.footsteps.pick(surface));
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 1.035 + Math.random() * 0.05;
    const trim = { grass: 1, dirt: 0.62, hard: 0.24, snow: 0.22, metal: 0.2 };
    const level =
      (custom ? 0.32 : trim[surface]) *
      (sprinting ? 0.68 : 0.5) *
      (remote ? 0.53 * (1 - distance / 22) : 1);
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const duration = Math.min(sprinting ? 0.19 : 0.215, buffer.duration / src.playbackRate.value);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.004);
    gain.gain.setValueAtTime(level, now + duration * 0.46);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    src.connect(gain).connect(this.createDestination(ctx, remote ? pos : undefined, this.stepBus));
    src.start(now);
    src.stop(now + duration);
  }

  public playJump(): void {
    if (this.tryPlayCustom('jump', undefined, 0.45)) return;
    this.noiseBurst(320, 0.9, 0.09, 0.065);
  }

  public playLand(intensity = 1): void {
    if (this.tryPlayCustom('land', undefined, Math.min(0.8, 0.4 * intensity))) return;
    this.noiseBurst(190, 0.7, 0.11, Math.min(0.16, 0.09 * intensity));
    this.tone('sine', 95, 38, 0.1, Math.min(0.16, 0.09 * intensity));
  }

  public playShoot(weaponId: WeaponId = 'rifle', origin?: Vec3): void {
    if (this.tryPlayCustom(weaponId, origin, origin ? 0.82 : 1.15)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;

    const dest = this.createDestination(ctx, origin);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    const nGain = ctx.createGain();

    if (weaponId === 'shotgun') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1350, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.24);
      nGain.gain.setValueAtTime(0.36, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      this.toneTo(ctx, dest, 'sine', 135, 34, 0.22, 0.3);
    } else if (weaponId === 'sniper') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1750, now);
      filter.Q.value = 0.75;
      nGain.gain.setValueAtTime(0.34, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      this.toneTo(ctx, dest, 'sine', 165, 42, 0.25, 0.26);
    } else {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450, now);
      filter.Q.value = 0.65;
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      this.toneTo(ctx, dest, 'sine', 180, 56, 0.09, 0.18);
    }

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(now);
    noise.stop(now + 0.29);
    // Short mechanical transient and a low, decaying reflection.
    const tail = ctx.createBufferSource();
    tail.buffer = this.noiseBuffer;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = weaponId === 'sniper' ? 850 : 560;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.001, now);
    envelope.gain.linearRampToValueAtTime(weaponId === 'rifle' ? 0.12 : 0.26, now + 0.028);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + (weaponId === 'rifle' ? 0.145 : 0.285));
    tail.connect(low).connect(envelope).connect(dest);
    tail.start(now, 0.31);
    tail.stop(now + 0.29);
    this.noiseBurst(3700, 1.1, 0.042, 0.12, origin);
  }

  public playMagOut(): void {
    if (this.tryPlayCustom('mag_out', undefined, 0.95)) return;
    this.noiseBurst(1600, 2.2, 0.055, 0.09);
  }

  public playMagIn(): void {
    if (this.tryPlayCustom('mag_in', undefined, 0.96)) return;
    this.noiseBurst(950, 1.4, 0.07, 0.13);
    this.tone('sine', 150, 75, 0.06, 0.1);
  }

  public playBoltRack(): void {
    if (this.tryPlayCustom('bolt_rack', undefined, 0.94)) return;
    this.noiseBurst(2200, 2.8, 0.045, 0.09);
    setTimeout(() => this.noiseBurst(2600, 3.0, 0.055, 0.11), 80);
  }

  public playHit(): void {
    if (this.tryPlayCustom('hit', undefined, 0.75)) return;
    this.noiseBurst(2800, 3.2, 0.04, 0.14);
  }

  public playDash(): void {
    if (this.tryPlayCustom('dash', undefined, 0.65)) return;
    this.noiseBurst(680, 0.7, 0.16, 0.14);
  }

  public playDecoy(): void {
    if (this.tryPlayCustom('decoy', undefined, 0.65)) return;
    this.tone('triangle', 520, 780, 0.2, 0.1);
  }

  public playPulseScan(origin?: Vec3): void {
    if (this.tryPlayCustom('scan', origin, 0.7)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.toneTo(ctx, this.createDestination(ctx, origin), 'sine', 240, 920, 0.42, 0.14);
  }

  public playCatch(origin?: Vec3): void {
    if (this.tryPlayCustom('catch', origin, 0.8)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.toneTo(ctx, this.createDestination(ctx, origin), 'sine', 160, 48, 0.28, 0.22);
  }

  public playFreeze(origin?: Vec3): void {
    if (this.tryPlayCustom('freeze', origin, 0.75)) return;
    this.noiseBurst(3200, 1.8, 0.2, 0.14, origin);
  }

  public playRescue(origin?: Vec3): void {
    if (this.tryPlayCustom('rescue', origin, 0.75)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.toneTo(ctx, this.createDestination(ctx, origin), 'triangle', 440, 880, 0.24, 0.14);
  }

  public playExplode(origin?: Vec3): void {
    if (this.tryPlayCustom('explode', origin, 0.9)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const dest = this.createDestination(ctx, origin);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 0.55);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(now);
    noise.stop(now + 0.62);

    this.toneTo(ctx, dest, 'sine', 95, 26, 0.5, 0.28);
  }

  public playBlackout(): void {
    if (this.tryPlayCustom('blackout', undefined, 0.75)) return;
    this.tone('sawtooth', 150, 85, 0.25, 0.12);
  }

  public dispose(): void {
    this.stopAmbient();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private startAmbientBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number): void {
    if (!this.masterGain) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.ambientSource = src;
    this.ambientGain = gain;
  }

  private noiseBurst(
    freq: number,
    q: number,
    duration: number,
    volume: number,
    origin?: Vec3
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const dest = this.createDestination(ctx, origin);
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playBirdChirp(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const base = 2200 + Math.random() * 850;
    this.toneTo(ctx, this.masterGain, 'sine', base, base + 620, 0.08, 0.024);
    setTimeout(() => {
      if (this.ctx && this.masterGain) {
        this.toneTo(this.ctx, this.masterGain, 'sine', base + 180, base - 280, 0.09, 0.02);
      }
    }, 105);
  }

  private createDestination(ctx: AudioContext, origin?: Vec3, output = this.masterGain): AudioNode {
    if (!origin || !output) return output ?? ctx.destination;
    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 5;
    panner.maxDistance = 65;
    panner.rolloffFactor = 1.25;
    panner.positionX.setValueAtTime(origin.x, ctx.currentTime);
    panner.positionY.setValueAtTime(
      origin.y + (output === this.stepBus ? 0.12 : 1.2),
      ctx.currentTime
    );
    panner.positionZ.setValueAtTime(origin.z, ctx.currentTime);
    if (this.ambientMap && obstructed(getMap(this.ambientMap), this.listenerPos, origin)) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 720;
      const gain = ctx.createGain();
      gain.gain.value = 0.48;
      panner.connect(filter).connect(gain).connect(output);
    } else panner.connect(output);
    return panner;
  }

  private preloadCustom(name: string): Promise<AudioBuffer | null> {
    if (this.customBuffers.has(name)) {
      return Promise.resolve(this.customBuffers.get(name) ?? null);
    }
    this.customBuffers.set(name, null);
    return fetch('/sfx/' + name + (name.startsWith('default_') ? '.ogg' : '.mp3'))
      .then((res) =>
        res.ok && !res.headers.get('content-type')?.includes('text/html') ? res.arrayBuffer() : null
      )
      .then(async (data) => {
        if (
          data ||
          !['rifle', 'shotgun', 'sniper', 'mag_in', 'mag_out', 'bolt_rack'].includes(name)
        )
          return data;
        const res = await fetch('/sfx/' + name + '.wav');
        return res.ok ? res.arrayBuffer() : null;
      })
      .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((decoded) => {
        if (decoded) this.customBuffers.set(name, decoded);
        return decoded;
      })
      .catch(() => null);
  }

  private tryPlayCustom(name: string, origin?: Vec3, volume = 0.8): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (this.customBuffers.has(name)) {
      const buf = this.customBuffers.get(name);
      if (!buf) return false;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      if (['rifle', 'shotgun', 'sniper'].includes(name))
        src.playbackRate.value = 0.975 + Math.random() * 0.05;
      else if (['mag_in', 'mag_out', 'bolt_rack'].includes(name)) src.playbackRate.value = 1.1;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(this.createDestination(ctx, origin));
      src.start();
      return true;
    }
    void this.preloadCustom(name);
    return false;
  }

  private tone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.toneTo(ctx, this.masterGain, type, startFreq, endFreq, duration, volume);
  }

  private toneTo(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number
  ): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}
