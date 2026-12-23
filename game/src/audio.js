// Generated WebAudio: engine hum, pickup chime, boost whoosh, spin thud,
// countdown beeps and a little sunset synth loop. No audio files, no network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.musicTimer = 0;
    this.note = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = "square";
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  engineAt(speedFrac, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 55 + speedFrac * 165 + (drifting ? 22 : 0);
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(360 + speedFrac * 1500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.055 + speedFrac * 0.05 : 0, t, 0.12);
  }

  tone(freq, dur, type = "sine", vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.14, from = 900, to = 2400) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }

  pickup() { this.tone(880, 0.1, "triangle", 0.16); this.tone(1318, 0.16, "triangle", 0.16, null, 0.07); }
  roulette() { this.tone(660 + Math.random() * 440, 0.05, "square", 0.05); }
  itemReady() { this.tone(1046, 0.12, "triangle", 0.18); this.tone(1568, 0.2, "triangle", 0.14, null, 0.08); }
  boost() { this.noise(0.55, 0.2, 500, 3400); this.tone(220, 0.5, "sawtooth", 0.07, 660); }
  driftCharge(level) { this.tone(520 + level * 260, 0.14, "triangle", 0.12); }
  spin() { this.tone(700, 0.5, "square", 0.1, 140); this.noise(0.3, 0.1, 1600, 300); }
  bump() { this.tone(120, 0.16, "sine", 0.24, 60); this.noise(0.12, 0.12, 400, 160); }
  shieldPop() { this.tone(1568, 0.25, "sine", 0.16, 784); }
  orbLaunch() { this.tone(392, 0.3, "triangle", 0.14, 1174); }
  countBeep(final) { this.tone(final ? 1046 : 523, final ? 0.55 : 0.22, "square", 0.14); }
  lap() { this.tone(784, 0.14, "triangle", 0.16); this.tone(1046, 0.22, "triangle", 0.16, null, 0.11); }
  finish(win) {
    const notes = win ? [523, 659, 784, 1046, 1318] : [392, 466, 523, 659];
    notes.forEach((f, i) => this.tone(f, 0.34, "triangle", 0.17, null, i * 0.14));
  }

  // A lazy four-chord synth loop under the race, one pluck per beat.
  music(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.42;
    const chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 294]];
    const chord = chords[Math.floor(this.note / 4) % 4];
    const f = chord[this.note % 3] * (this.note % 8 >= 6 ? 2 : 1);
    this.tone(f, 0.38, "triangle", 0.045);
    if (this.note % 4 === 0) this.tone(chord[0] / 2, 0.8, "sine", 0.07);
    this.note++;
  }
}
