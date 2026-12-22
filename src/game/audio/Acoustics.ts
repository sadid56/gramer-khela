import type { MapId } from '@shared/protocol';

// A short diffuse tail for enclosed spaces. The direct signal keeps directional cues.
export class Acoustics {
  private wet: GainNode;
  constructor(ctx: AudioContext, dry: GainNode, output: AudioNode) {
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 0.85), ctx.sampleRate);
    for (let i = 0; i < 2; i++) {
      const samples = impulse.getChannelData(i);
      for (let n = Math.floor(0.018 * ctx.sampleRate); n < samples.length; n++) {
        samples[n] = (Math.random() * 2 - 1) * (1 - n / samples.length) ** 4;
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    dry.connect(reverb).connect(this.wet).connect(output);
  }
  setMap(id: MapId | null) {
    const volume =
      id === 'blackout_core' ? 0.22 : id === 'courtyard' ? 0.1 : id === 'labyrinth' ? 0.12 : 0;
    this.wet.gain.setTargetAtTime(volume, this.wet.context.currentTime, 0.12);
  }
}
