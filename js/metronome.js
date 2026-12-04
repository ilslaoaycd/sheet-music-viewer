// Web Audio metronome with a lookahead scheduler (no drift, no audio files).
export class Metronome extends EventTarget {
  bpm = 100;
  beats = 4;
  accent = true;
  volume = 0.7;
  running = false;
  #ctx = null;
  #timer = 0;
  #next = 0;
  #beat = 0;
  #taps = [];

  #ensure() {
    if (!this.#ctx) this.#ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.#ctx.state === 'suspended') this.#ctx.resume();
    return this.#ctx;
  }

  start() {
    if (this.running) return;
    const ctx = this.#ensure();
    this.running = true;
    this.#beat = 0;
    this.#next = ctx.currentTime + 0.06;
    this.#timer = setInterval(() => this.#schedule(), 25);
    this.#schedule();
    this.dispatchEvent(new Event('state'));
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.#timer);
    this.dispatchEvent(new Event('state'));
  }

  toggle() { this.running ? this.stop() : this.start(); }

  /** Tap tempo: returns the new BPM once there are at least two taps. */
  tap() {
    const now = performance.now();
    if (this.#taps.length && now - this.#taps[this.#taps.length - 1] > 2000) this.#taps = [];
    this.#taps.push(now);
    if (this.#taps.length > 5) this.#taps.shift();
    if (this.#taps.length < 2) return null;
    const gaps = this.#taps.slice(1).map((t, i) => t - this.#taps[i]);
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    return Math.round(Math.min(300, Math.max(20, 60000 / avg)));
  }

  #schedule() {
    const ctx = this.#ctx;
    while (this.#next < ctx.currentTime + 0.12) {
      const beat = this.#beat % Math.max(1, this.beats);
      const strong = this.accent && beat === 0 && this.beats > 1;
      this.#click(this.#next, strong);
      const delay = Math.max(0, (this.#next - ctx.currentTime) * 1000);
      setTimeout(() => this.running && this.dispatchEvent(new CustomEvent('beat', { detail: { beat, strong } })), delay);
      this.#next += 60 / this.bpm;
      this.#beat++;
    }
  }

  #click(t, strong) {
    const ctx = this.#ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = strong ? 1760 : 1175;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, this.volume), t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }
}
