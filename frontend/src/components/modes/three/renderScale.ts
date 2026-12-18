/** Select resolution independently of the CSS viewport and the HTML controls over it. */
export class RenderScale {
  private factor = 1;
  private frameCount = 0;
  private sampleTime = 0;
  private fastSamples = 0;

  pixelRatio(width: number, height: number, dpr: number) {
    const ceiling = Math.min(dpr || 1, 2, Math.sqrt(3_200_000 / (width * height)));
    return ceiling * this.factor;
  }

  // Short frame drops are normal while a shader compiles. Only react to sustained load.
  sample(frameMs: number): boolean {
    if (frameMs > 600 || frameMs <= 0) return false;
    this.sampleTime += frameMs;
    this.frameCount++;
    if (this.sampleTime < 1600) return false;
    const fps = (this.frameCount * 1000) / this.sampleTime;
    this.frameCount = 0;
    this.sampleTime = 0;
    this.fastSamples = fps >= 54 ? this.fastSamples + 1 : 0;
    const previous = this.factor;
    if (fps < 32) this.factor = Math.max(0.66, this.factor * 0.84);
    else if (this.fastSamples >= 4) {
      this.factor = Math.min(1, this.factor + 0.08);
      this.fastSamples = 0;
    }
    return this.factor !== previous;
  }
}
