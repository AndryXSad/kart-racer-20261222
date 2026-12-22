// Procedural sound: a two-stroke putter for the engine, marimba plinks for
// pickups, a whoosh for boost and a little fanfare at the flag. Everything
// is synthesised with WebAudio; the game ships no audio files.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.engine = null;
    this.muted = false;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  // Browsers only allow audio after a gesture, so this runs on first input.
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  // speedPercent 0..1.15; the putter climbs and roughens with boost.
  setEngine(speedPercent, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + speedPercent * 168;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedPercent * 0.05 : 0.015, t, 0.1);
  }

  tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, from = 400, to = 2400) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  pickup() { this.tone(880, 0.12, 'triangle', 0.25); this.tone(1318, 0.18, 'triangle', 0.25, null, 0.08); }
  boost() { this.noise(0.7, 0.28, 300, 3200); this.tone(220, 0.6, 'sawtooth', 0.1, 660); }
  spin() { this.tone(720, 0.55, 'square', 0.14, 140); this.noise(0.4, 0.12, 1800, 300); }
  bump() { this.tone(120, 0.16, 'sine', 0.3, 60); this.noise(0.12, 0.14, 500, 160); }
  shieldPop() { this.tone(1560, 0.22, 'sine', 0.22, 520); }
  countdown(final) { this.tone(final ? 1046 : 523, final ? 0.5 : 0.22, 'square', 0.16); }
  lapBell() { this.tone(1174, 0.3, 'triangle', 0.24); this.tone(1568, 0.4, 'triangle', 0.2, null, 0.1); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.34, 'triangle', 0.26, null, i * 0.14));
  }

  // A lazy island marimba loop under the race: pentatonic, unhurried.
  tickMusic(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.42;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 587.33];
    const bass = [130.81, 174.61, 196, 146.83];
    const i = this.noteIndex++;
    if (i % 2 === 0) this.tone(scale[(i / 2) % scale.length], 0.3, 'triangle', 0.07);
    if (i % 8 === 0) this.tone(bass[(i / 8) % bass.length], 0.9, 'sine', 0.1);
  }
}
