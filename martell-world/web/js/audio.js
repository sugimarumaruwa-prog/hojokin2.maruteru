// 音は全部その場で合成(素材なし)
export class Sound {
  start() {
    if (this.x) { this.x.resume(); return; } const x = this.x = new (window.AudioContext || window.webkitAudioContext)(); const m = this.m = x.createGain(); m.gain.value = .7; const c = x.createDynamicsCompressor(); m.connect(c).connect(x.destination);
    const nb = this.nb = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = x.createBufferSource(); s.buffer = nb; s.loop = true; const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = x.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(m); s.start(); return { b, g }; };
    this.water = loop('lowpass', 500, .6); this.wind = loop('bandpass', 700, .5); this.skid = loop('bandpass', 2400, 3); this.town = loop('bandpass', 420, .7);
    const o = [x.createOscillator(), x.createOscillator()], f = x.createBiquadFilter(), g = x.createGain(); o[0].type = 'sawtooth'; o[1].type = 'square'; f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0; o.forEach(k => { k.connect(f); k.start(); }); f.connect(g).connect(m); this.eng = { o, f, g };
    this.djg = x.createGain(); this.djg.gain.value = 0; this.djf = x.createBiquadFilter(); this.djf.type = 'lowpass'; this.djf.frequency.value = 18000; this.djg.connect(this.djf).connect(m); this.step = 0; this.nx = x.currentTime + .1;
  }
  mute(v) { this.off = v; if (this.m) this.m.gain.setTargetAtTime(v ? 0 : .7, this.x.currentTime, .05); }
  env(g, t, a, d, v) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); }
  tone(t, f, d, v, type, dst, f2) { const x = this.x, o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * .6); this.env(g, t, .004, d, v); o.connect(g).connect(dst); o.start(t); o.stop(t + d + .1); }
  noise(t, d, v, type, f, dst, f2) { const x = this.x, s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.nb; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); this.env(g, t, .003, d, v); s.connect(b).connect(g).connect(dst); s.start(t, Math.random()); s.stop(t + d + .1); }
  // 124BPM。4小節で和音が回る
  tick(live) {
    if (!this.x || this.x.state !== 'running') return 0; const S = 60 / 120 / 4, D = this.djg, CH = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], hz = n => 440 * 2 ** ((n - 69) / 12);
    while (this.nx < this.x.currentTime + .12) { const s = this.step, t = this.nx, b = s % 16, c = CH[Math.floor(s / 16) % 4]; if (live) { if (b % 4 === 0) { this.tone(t, 128, .26, .72, 'sine', D, 44); this.bt = t; } if (b === 0) c.forEach((n, i) => { this.pad(t, hz(n), S * 17, .05, D); if (i > 1) this.pad(t, hz(n + 12) * 1.003, S * 17, .022, D); }); if (b % 4 === 2) this.noise(t, .09, .22, 'highpass', 8000, D); if (b % 8 === 4) this.noise(t, .16, .4, 'bandpass', 1800, D); if (b % 2) this.noise(t, .03, .08, 'highpass', 9500, D); if ([0, 3, 6, 8, 11, 14].includes(b)) this.tone(t, hz(c[0] - 24), .24, .42, 'triangle', D); if ([2, 5, 10, 13].includes(b)) c.forEach(n => this.tone(t, hz(n), .30, .05, 'triangle', D)); const mel = [76, 0, 79, 0, 81, 0, 79, 76, 0, 74, 0, 76, 0, 0, 72, 0][b]; if (mel && Math.floor(s / 64) % 2) this.tone(t, hz(mel), .3, .13, 'triangle', D); }
      else if (b % 8 === 0 && Math.random() < .55) { const P = [57, 60, 62, 64, 67, 69, 72]; this.tone(t, hz(P[Math.random() * 7 | 0]), 1.6, .05, 'triangle', this.m); }
      this.step++; this.nx += S; }
    return live && this.bt ? Math.max(0, 1 - (this.x.currentTime - this.bt) * 5) : 0;
  }
  pad(t, f, d, v, dst) { const x = this.x, o = x.createOscillator(), q = x.createBiquadFilter(), g = x.createGain(); o.type = 'sawtooth'; o.frequency.value = f; q.type = 'lowpass'; q.frequency.setValueAtTime(420, t); q.frequency.linearRampToValueAtTime(1500, t + d * .5); q.frequency.linearRampToValueAtTime(420, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d); o.connect(q).connect(g).connect(dst); o.start(t); o.stop(t + d + .05); }
  drive(o) { if (!this.x) return; const t = this.x.currentTime, s = (p, v, k = .08) => p.setTargetAtTime(v, t, k); s(this.eng.o[0].frequency, o.f); s(this.eng.o[1].frequency, o.f * .5); s(this.eng.f.frequency, o.cut); s(this.eng.g.gain, o.v); s(this.water.g.gain, o.water); s(this.wind.g.gain, o.wind); s(this.skid.g.gain, o.skid); s(this.town.g.gain, o.town); s(this.djg.gain, o.dj, .2); s(this.djf.frequency, 500 + 17000 * Math.min(1, o.dj * 1.5), .2); }
  bang(d) { if (!this.x) return; const t = this.x.currentTime + d / 340, v = Math.min(.8, 60 / (d + 40)); this.noise(t, 1.1, v, 'lowpass', 420, this.m, 60); this.noise(t + .35, .7, v * .18, 'highpass', 5000, this.m); }
  chime(ok = 1) { if (!this.x) return; const t = this.x.currentTime; (ok ? [72, 76, 79, 84] : [60, 58]).forEach((n, i) => this.tone(t + i * .08, 440 * 2 ** ((n - 69) / 12), .5, .13, 'triangle', this.m)); }
  hit(v) { if (this.x) this.noise(this.x.currentTime, .22, Math.min(.6, v), 'lowpass', 300, this.m, 80); }
  shutter() { if (this.x) { const t = this.x.currentTime; this.noise(t, .04, .4, 'highpass', 3000, this.m); this.noise(t + .09, .05, .3, 'highpass', 2200, this.m); } }
  horn() { if (this.x) { const t = this.x.currentTime; for (const f of [185, 233]) { const o = this.x.createOscillator(), g = this.x.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .08); g.gain.setValueAtTime(.09, t + .9); g.gain.linearRampToValueAtTime(0, t + 1.2); o.connect(g).connect(this.m); o.start(t); o.stop(t + 1.3); } } }
}
