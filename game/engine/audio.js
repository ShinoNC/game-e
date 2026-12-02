// engine/audio.js — 100% synthesized WebAudio: generative pentatonic pluck
// music (electronic guzheng feel) + throw/whip/sling/slap/combo sfx.
// No audio files, no network. Starts on first user gesture; silent in shots.
//
// Bus levels follow the house spec in dBFS at the master output:
// music −19 dB, sfx −11 dB, through a master compressor whose ceiling
// keeps true peak at or under −3 dBFS. Boss telegraphs duck the music
// bus −4 dB so the warning cue always cuts through.

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const BASE = 220; // A3
const MASTER_GAIN = 0.9;
const MUSIC_BASE = 0.125; // × master 0.9 ≈ −19 dBFS
const SFX_BASE = 0.31;    // × master 0.9 ≈ −11 dBFS

export class MusicEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.step = 0;
    this.nextNoteAt = 0;
    this.intensity = 0.4;
    this.fever = false;
    this.enabled = true;
    this._visBound = false;
    // player volume (0..1) + mute — session only, set from the pause
    // screen slider / mute button; master gain = MASTER_GAIN × volume
    this.volume = 1;
    this.muted = false;
  }

  // First-gesture unlock: build the context once, then resume it on
  // every later gesture (browsers suspend idle contexts; a resume on
  // pointer/key is always allowed).
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) { this.ensure(); return; }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.muted ? 0 : MASTER_GAIN * this.volume;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : MASTER_GAIN * this.volume;
    return this.muted;
  }

  ensure() {
    if (this.ctx || !this.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // master chain: gain → compressor (true-peak ceiling −3 dBFS) → out
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -9;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 12;
      this.comp.attack.value = 0.003;
      this.comp.release.value = 0.25;
      this.comp.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_GAIN * this.volume;
      this.master.connect(this.comp);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = MUSIC_BASE;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = SFX_BASE;
      this.sfxGain.connect(this.master);
      this.nextNoteAt = this.ctx.currentTime + 0.1;
      // hidden tab: suspend cleanly so no notes pile up; on return the
      // scheduler re-anchors to the live clock instead of catching up
      if (!this._visBound) {
        this._visBound = true;
        document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (document.hidden) this.ctx.suspend().catch(() => {});
          else {
            this.ctx.resume().catch(() => {});
            this.nextNoteAt = this.ctx.currentTime + 0.1;
          }
        });
      }
    } catch { this.ctx = null; }
  }

  // Duck the music bus under a warning cue, then ease it back.
  duck(db = -4, seconds = 0.7) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this.musicGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(MUSIC_BASE * Math.pow(10, db / 20), t + 0.05);
    g.linearRampToValueAtTime(MUSIC_BASE, t + seconds);
  }

  // ±5% pitch variation so repeated one-shots never sound stamped out.
  // Music plucks pass vary=false: the pentatonic walk stays in tune.
  _vary(freq) { return freq * (1 + (Math.random() * 0.1 - 0.05)); }

  _pluck(freq, at, dur, gain, dest, vary = false) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(vary ? this._vary(freq) : freq, at);
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g); g.connect(dest);
    osc.start(at); osc.stop(at + dur + 0.02);
  }

  _noise(at, dur, gain, freq, q = 1) {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = this._vary(freq); f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(at);
  }

  update(rng) {
    if (!this.ctx) return;
    const spb = this.fever ? 0.21 : 0.27;
    while (this.nextNoteAt < this.ctx.currentTime + 0.18) {
      const at = this.nextNoteAt;
      const step = this.step++;
      // bass pluck every 4 steps, melody sparse pentatonic walk
      if (step % 4 === 0) this._pluck(BASE / 2, at, 0.5, 0.20, this.musicGain);
      if (rng.next() < 0.55 + this.intensity * 0.3) {
        const idx = Math.min(PENTA.length - 1, Math.max(0, 4 + Math.round(Math.sin(step * 0.35) * 3) + rng.int(-1, 1)));
        const freq = BASE * Math.pow(2, PENTA[idx] / 12);
        this._pluck(freq, at, 0.42, 0.16, this.musicGain);
      }
      if (this.fever && step % 2 === 0) this._pluck(BASE * 2, at, 0.2, 0.07, this.musicGain);
      this.nextNoteAt += spb;
    }
  }

  throwNoodle() { if (this.ctx) this._noise(this.ctx.currentTime, 0.14, 0.25, 900, 2); }
  snag() { if (this.ctx) { const t = this.ctx.currentTime; this._pluck(660, t, 0.18, 0.3, this.sfxGain); this._pluck(990, t + 0.05, 0.22, 0.22, this.sfxGain); } }
  whip() { if (this.ctx) this._noise(this.ctx.currentTime, 0.2, 0.4, 1600, 1.2); }
  sling() { if (this.ctx) { const t = this.ctx.currentTime; this._noise(t, 0.24, 0.35, 700, 1); this._pluck(440, t, 0.3, 0.2, this.sfxGain, true); } }
  slap() { if (this.ctx) this._noise(this.ctx.currentTime, 0.1, 0.5, 420, 0.8); }
  splash() { if (this.ctx) this._noise(this.ctx.currentTime, 0.4, 0.4, 520, 0.6); }
  dash() { if (this.ctx) this._noise(this.ctx.currentTime, 0.16, 0.22, 2400, 1.4); }
  combo(chain) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 523 * Math.pow(2, Math.min(chain, 12) / 12);
    this._pluck(base, t, 0.25, 0.3, this.sfxGain);
    this._pluck(base * 1.5, t + 0.06, 0.3, 0.24, this.sfxGain);
  }
  perfect() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._pluck(1174, t, 0.3, 0.32, this.sfxGain);
    this._pluck(1568, t + 0.05, 0.38, 0.26, this.sfxGain);
  }
  // Tension rope: a short rising tick while a spirit strains the strand
  // (freq climbs 300→920Hz with the gauge), a bright ding when the AGED
  // window opens, and a snap + bite when the rope breaks past 100%.
  tensionTick(frac) {
    if (!this.ctx) return;
    this._pluck(300 + frac * 620, this.ctx.currentTime, 0.09, 0.10 + frac * 0.10, this.sfxGain);
  }
  aged() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._pluck(880, t, 0.22, 0.3, this.sfxGain);
    this._pluck(1318, t + 0.05, 0.3, 0.26, this.sfxGain);
    this._noise(t, 0.18, 0.25, 1800, 1.6);
  }
  snapBreak() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.16, 0.5, 2400, 2.2);
    this._pluck(196, t + 0.04, 0.3, 0.4, this.sfxGain, true);
  }
  // STYLE rank-up: a quick pentatonic climb, higher for higher ranks
  rankUp(rankIdx = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 392 * Math.pow(2, rankIdx / 6);
    [0, 4, 7, 12].forEach((s, i) => this._pluck(base * Math.pow(2, s / 12), t + i * 0.06, 0.35, 0.28, this.sfxGain));
  }
  // KO pitch ladder: each chain step rings one pentatonic note higher
  koNote(chain) {
    if (!this.ctx) return;
    const idx = Math.min(PENTA.length - 1, Math.max(0, chain - 1));
    this._pluck(BASE * 2 * Math.pow(2, PENTA[idx] / 12), this.ctx.currentTime, 0.22, 0.16, this.sfxGain);
  }
  hurt() { if (this.ctx) { const t = this.ctx.currentTime; this._pluck(160, t, 0.35, 0.45, this.sfxGain, true); this._noise(t, 0.2, 0.3, 300, 0.7); } }
  bossHit() { if (this.ctx) this._noise(this.ctx.currentTime, 0.12, 0.45, 260, 0.9); }
  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 4, 7, 12, 16].forEach((s, i) => this._pluck(330 * Math.pow(2, s / 12), t + i * 0.11, 0.5, 0.3, this.sfxGain));
  }
  gameOver() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [12, 7, 4, 0].forEach((s, i) => this._pluck(220 * Math.pow(2, s / 12), t + i * 0.16, 0.6, 0.3, this.sfxGain));
  }
}
