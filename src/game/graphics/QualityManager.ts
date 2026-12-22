const levels = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as const;
export class QualityManager {
  private index = 0;
  private level: number;
  private automatic: number;
  private touch: boolean;
  private frames = 0;
  private seconds = 0;
  private fastWindows = 0;
  private scale = 1;

  constructor(touch: boolean) {
    this.touch = touch;
    this.automatic = this.level = touch ? 0 : 2;
  }
  get name() {
    return this.index ? levels[this.level] : 'AUTO · ' + levels[this.level];
  }
  get shadows() {
    return this.level > 0;
  }
  get shadowSize() {
    return (this.touch ? [512, 512, 1024, 2048] : [512, 1024, 2048, 4096])[this.level];
  }
  get density() {
    return [0.12, 0.4, 0.75, 1][this.level];
  }
  pixelRatio(width: number, height: number, deviceRatio: number) {
    const ratio = Math.min(deviceRatio, [1, 1.15, 1.5, 2][this.level]);
    const budget = this.touch ? [650000, 900000, 1300000, 2000000][this.level] : 4500000;
    return (
      Math.min(ratio, Math.sqrt(budget / Math.max(1, width * height))) *
      (this.index ? 1 : this.scale)
    );
  }
  cycle() {
    this.index = (this.index + 1) % 5;
    this.level = this.index ? this.index - 1 : this.automatic;
    this.frames = this.seconds = this.fastWindows = 0;
  }
  sample(dt: number, playing: boolean) {
    if (this.index) return false;
    if (!playing || dt > 0.5) {
      this.frames = this.seconds = this.fastWindows = 0;
      return false;
    }
    this.frames++;
    this.seconds += dt;
    if (this.seconds < 3) return false;
    const fps = this.frames / this.seconds;
    this.frames = this.seconds = 0;
    const previous = this.level,
      oldScale = this.scale;
    this.fastWindows = fps > 55 ? this.fastWindows + 1 : 0;
    if (fps < 38) {
      if (this.level > 0) this.level--;
      else this.scale = Math.max(0.7, this.scale - 0.15);
    } else if (this.fastWindows >= 3) {
      this.fastWindows = 0;
      if (this.scale < 1) this.scale = Math.min(1, this.scale + 0.15);
      else if (this.level < (this.touch ? 1 : 2)) this.level++;
    }
    this.automatic = this.level;
    return previous !== this.level || oldScale !== this.scale;
  }
}
