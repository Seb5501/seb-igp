// ============================================================
// Tiny synth SFX (WebAudio). Started from a click.
// ============================================================
const AU = {
  ctx: null, master: null, vol: .45, on: true, last: {}, noise: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * .5, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    } catch (e) { this.ctx = null; }
  },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  ok(key, gap) { if (!this.ctx || !this.on || this.vol <= 0) return false; const t = this.ctx.currentTime; if (this.last[key] && t - this.last[key] < gap) return false; this.last[key] = t; return true; },
  nz(dur, freq, q, gain, type = 'bandpass', when = 0) {
    const c = this.ctx, t = c.currentTime + when, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * .3); s.stop(t + dur + .02);
  },
  tone(freq, dur, gain, type = 'square', slide = 0, when = 0) {
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .02);
  },
  shot(type, brand) {
    if (!this.ok('shot', type === 'smg' ? .045 : .03)) return;
    const p = { pistol: [1800, .09, .5], smg: [2200, .06, .35], ar: [1500, .08, .45], shotgun: [800, .2, .8], sniper: [900, .28, .9], launcher: [400, .3, .7] }[type];
    this.nz(p[1], p[0], 1.2, p[2] * .5);
    this.tone(type === 'sniper' ? 160 : type === 'shotgun' ? 110 : 220, p[1] * .9, .12, 'square', .4);
    if (brand === 'aetherion') this.tone(900, .08, .04, 'sine', 1.8);
    if (brand === 'blastwerk') this.tone(300, .12, .06, 'sawtooth', .5);
  },
  alarm() { if (!this.ok('alarm', .9)) return; this.tone(880, .22, .045, 'square', 0, 0); this.tone(620, .22, .045, 'square', 0, .3); },
  clank() { if (!this.ok('clank', .1)) return; this.nz(.2, 500, 1, .35, 'lowpass'); this.tone(130, .22, .14, 'sawtooth', .6); },
  boom(big = 1) { if (!this.ok('boom', .05)) return; this.nz(.35 * big, 300, .7, .55 * Math.min(big, 1.5), 'lowpass'); this.tone(90, .3 * big, .25, 'sine', .35); },
  hit() { if (!this.ok('hit', .04)) return; this.nz(.04, 3000, 2, .08); },
  crit() { if (!this.ok('crit', .06)) return; this.tone(1400, .06, .06, 'square', 1.4); },
  coin() { if (!this.ok('coin', .035)) return; this.tone(1320, .05, .05, 'square'); this.tone(1760, .07, .05, 'square', 1, .04); },
  hurt() { if (!this.ok('hurt', .12)) return; this.tone(160, .18, .2, 'sawtooth', .5); },
  shield() { if (!this.ok('shld', .5)) return; this.tone(420, .25, .12, 'triangle', 2); },
  open() { if (!this.ok('open', .1)) return; this.nz(.12, 900, 1, .25); this.tone(330, .1, .1, 'square', 1.5); this.tone(660, .15, .08, 'square', 1.5, .08); },
  loot(r) { if (!this.ok('loot', .08)) return; const f = [520, 600, 700, 820, 980, 440][r]; this.tone(f, .12, .07, 'triangle', 1.5); this.tone(f * 1.5, .2, .06, 'triangle', 1.2, .08); if (r >= 4) this.tone(f * 2, .4, .07, 'triangle', 1, .18); },
  reload() { if (!this.ok('rld', .1)) return; this.nz(.05, 2500, 3, .12); this.nz(.06, 1800, 3, .1, 'bandpass', .12); },
  click() { if (!this.ok('clk', .04)) return; this.tone(900, .03, .05, 'square'); },
  install() { if (!this.ok('inst', .05)) return; this.nz(.06, 1200, 4, .2); this.tone(240, .08, .1, 'square', 1.8, .05); },
  dash() { if (!this.ok('dash', .1)) return; this.nz(.15, 700, .8, .07, 'highpass'); },
  fit() { if (!this.ok('fit', .1)) return; this.nz(.05, 1400, 4, .15); [784, 988, 1318].forEach((f, i) => this.tone(f, .14, .06, 'triangle', 1.02, .04 + i * .055)); this.tone(1568, .3, .035, 'sine', 1, .2); },
  setBonus() { if (!this.ok('setb', .3)) return; [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, .18, .07, 'square', 1, .1 + i * .07)); this.tone(1046, .6, .05, 'triangle', 1.01, .45); this.nz(.4, 4000, .6, .06, 'highpass', .45); },
  synergy() { if (!this.ok('syn', .4)) return; [659, 880, 1175, 1568].forEach((f, i) => this.tone(f, .22, .06, 'triangle', 1.01, i * .06)); [1318, 1760].forEach((f, i) => this.tone(f, .5, .035, 'sine', 1, .26 + i * .08)); this.nz(.2, 3000, 6, .05, 'highpass'); },
  lvl() { if (!this.ok('lvl', .3)) return; [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .15, .06, 'square', 1, i * .07)); },
  boss() { if (!this.ok('boss', 1)) return; this.tone(60, 1.2, .3, 'sawtooth', .8); this.tone(90, 1.2, .2, 'sawtooth', .7, .1); },
  portal() { if (!this.ok('portal', .5)) return; this.tone(200, .8, .12, 'sine', 4); this.tone(300, .8, .08, 'triangle', 3, .1); },
};
