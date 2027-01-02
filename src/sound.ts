// All sound is shaped noise and low thuds, made on the spot. No recordings, no music.
import type { Fx } from './sim/world.ts';
export class Sound {
  private ac: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private brown!: AudioBuffer; private rumble!: GainNode; private fire!: GainNode; private wind!: GainNode; mute = false; volume = 0.7; private heard = new Map<string, number>(); private roar = 0; private burn = 0;
  start(): void {
    if (this.ac) { void this.ac.resume(); return; } try { this.ac = new AudioContext(); } catch { return; }
    const a = this.ac, n = a.sampleRate * 3; this.out = a.createGain(); const lim = a.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; this.out.connect(lim).connect(a.destination);
    this.noise = a.createBuffer(1, n, a.sampleRate); this.brown = a.createBuffer(1, n, a.sampleRate); const w = this.noise.getChannelData(0), b = this.brown.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; q = (q + 0.02 * w[i]) / 1.02; b[i] = q * 3.4; } for (let i = 0; i < 4000; i++) { const k = i / 4000; b[i] = b[i] * k + b[n - 4000 + i] * (1 - k); }
    const loop = (buf: AudioBuffer, type: BiquadFilterType, f: number, Q: number): GainNode => { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = Q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(); return g; };
    this.rumble = loop(this.brown, 'lowpass', 170, 0.4); this.fire = loop(this.noise, 'bandpass', 900, 0.5); this.wind = loop(this.brown, 'bandpass', 380, 0.6); this.wind.gain.value = 0.05; this.set();
  }
  set(): void { if (this.ac) this.out.gain.setTargetAtTime(this.mute ? 0 : this.volume, this.ac.currentTime, 0.05); }
  sleep(): void { void this.ac?.suspend(); } wake(): void { void this.ac?.resume(); }
  /** A burst of filtered noise that sweeps down, with an optional thud under it. */
  private burst(v: number, f0: number, f1: number, len: number, thud = 0, type: BiquadFilterType = 'lowpass', Q = 0.7, at = 0): void {
    const a = this.ac; if (!a || this.mute || v < 0.01) return; const t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = Q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + len + 0.05);
    if (thud) { const o = a.createOscillator(), h = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(thud, t); o.frequency.exponentialRampToValueAtTime(thud * 0.35, t + 0.3); h.gain.setValueAtTime(v * 0.9, t); h.gain.exponentialRampToValueAtTime(0.0008, t + 0.38); o.connect(h).connect(this.out); o.start(t); o.stop(t + 0.42); }
  }
  tap(): void { this.burst(0.09, 2200, 700, 0.045, 0, 'bandpass', 1.4); }
  tick(): void { const n = performance.now(); if (n - (this.heard.get('tick') ?? 0) < 45) return; this.heard.set('tick', n); this.burst(0.05, 900, 420, 0.05, 0, 'bandpass', 3); }
  loose(kind: string): void { this.burst(0.6, 700, 200, 0.16, 84); this.burst(0.42, 260, 900, kind === 'trebuchet' ? 1.1 : 0.35, 0, 'bandpass', 1.1, 0.12); for (let i = 0; i < 4; i++) this.burst(0.09, 480 + i * 60, 240, 0.11, 0, 'bandpass', 9, i * 0.13); }
  win(): void { for (let i = 0; i < 3; i++) { this.burst(0.5, 300, 80, 0.5, 74, 'lowpass', 0.7, i * 0.24); } for (let i = 0; i < 12; i++) this.burst(0.1, 1500 + Math.random() * 900, 800, 0.09, 0, 'bandpass', 2, 0.7 + Math.random() * 1.1); }
  /** Their catapult's arm coming down onto its catch. */ cocked(): void { for (let i = 0; i < 4; i++) this.burst(0.16, 520 - i * 40, 300, 0.07, 0, 'bandpass', 3, i * 0.13); this.burst(0.34, 260, 90, 0.16, 62, 'lowpass', 0.8, 0.56); }
  lose(): void { this.burst(0.4, 220, 50, 1, 52); }
  fx(f: Fx, far: number, rate: number): void {
    if (!this.ac) return; const k = Math.min(1, 45 / Math.max(20, far)), now = performance.now(), last = this.heard.get(f.kind) ?? 0, gap = { hit: 40, land: 55, shatter: 60, crack: 90, dust: 1e9, burn: 1e9, release: 100, snap: 30, splash: 100, knock: 70, thump: 60, trail: 1e9, wreck: 60 }[f.kind]; if (f.kind === 'burn') { this.burn = 1; return; } if (f.kind === 'land' || f.kind === 'shatter') this.roar = Math.min(1, this.roar + f.size * 0.05); if (now - last < gap) return; this.heard.set(f.kind, now); const p = rate;
    if (f.kind === 'hit') this.burst(Math.min(0.95, 0.4 + f.size * 0.24) * k, 2600 * p, 120 * p, 0.55 / p, 84 * p);
    else if (f.kind === 'land') this.burst(Math.min(0.6, 0.12 + f.size * 0.17) * k, 900 * p, 90 * p, 0.42 / p, f.size > 0.8 ? 62 * p : 0);
    else if (f.kind === 'shatter') this.burst(0.34 * k, 3200 * p, 500 * p, 0.35 / p, 0);
    else if (f.kind === 'crack') this.burst(0.2 * k, 1700 * p, 500 * p, 0.09 / p, 0, 'bandpass', 2);
    else if (f.kind === 'snap') { this.burst(0.7 * k, 3400, 600, 0.13, 150, 'bandpass', 1.2); this.burst(0.3 * k, 1500, 300, 0.3, 0, 'bandpass', 2, 0.05); }
    else if (f.kind === 'release') this.burst(0.3 * k, 1400, 380, 0.5, 0, 'bandpass', 1.4);
    else if (f.kind === 'knock') { this.burst(0.16 * k, 2900 * p, 1500 * p, 0.12 / p, 0, 'bandpass', 5); this.burst(0.3 * k, 600 * p, 160 * p, 0.14 / p, 110 * p); }
    else if (f.kind === 'thump') { this.burst((0.14 + f.size * 0.22) * k, 420 * p, 90 * p, 0.16 / p, 92 * p); this.burst(0.07 * k, 3400 * p, 2100 * p, 0.09 / p, 0, 'bandpass', 7, 0.02); }
    else if (f.kind === 'wreck') { this.burst(0.8 * k, 1500 * p, 160 * p, 0.5 / p, 96 * p); for (let i = 0; i < 5; i++) this.burst((0.34 - i * 0.05) * k, 2400 * p, 500 * p, 0.1 / p, 140 * p, 'bandpass', 1.6, (0.05 + i * 0.09 + Math.random() * 0.05) / p); }
    else if (f.kind === 'splash') this.burst(0.4 * k, 1800, 500, 0.7, 0, 'bandpass', 0.8);
  }
  update(dt: number, moving: number, wind: number): void { if (!this.ac) return; const t = this.ac.currentTime; this.roar = Math.max(0, this.roar - dt * 0.9); this.burn = Math.max(0, this.burn - dt * 2); this.rumble.gain.setTargetAtTime(Math.min(0.95, this.roar * 0.8 + Math.min(1, moving / 60) * 0.45), t, 0.12); this.fire.gain.setTargetAtTime(this.burn * 0.045 * (0.6 + Math.random() * 0.8), t, 0.05); this.wind.gain.setTargetAtTime(wind, t, 1); }
}
