'use strict';
// =====================================================================
//  audio.js : tiny synthesized sound effects (Web Audio, no files)
// =====================================================================

const Sound = (() => {
  let ctx = null, master = null, noiseBuf = null;
  let muted = localStorage.getItem('chaiwala-muted') === '1';

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, o = {}) {
    if (!ctx || muted) return;
    const { type = 'sine', vol = 0.3, slide = 0, delay = 0, attack = 0.005 } = o;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noise(dur, o = {}) {
    if (!ctx || muted) return;
    const { vol = 0.2, freq = 1000, q = 1, type = 'bandpass', delay = 0, slideTo = null } = o;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  return {
    unlock: ensure,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem('chaiwala-muted', muted ? '1' : '0');
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    click()   { tone(660, 0.06, { type: 'triangle', vol: 0.12 }); },
    plop()    { tone(480, 0.14, { vol: 0.22, slide: 0.4 }); },
    pickup()  { tone(880, 0.06, { type: 'triangle', vol: 0.1 }); },
    give()    { tone(700, 0.08, { type: 'triangle', vol: 0.12 }); tone(1050, 0.1, { type: 'triangle', vol: 0.1, delay: 0.06 }); },
    pour()    { noise(0.55, { vol: 0.16, freq: 1100, q: 0.8, slideTo: 500 }); },
    bubble()  { tone(rand(170, 320), 0.08, { vol: 0.05, slide: 1.8 }); },
    coin()    { tone(1046, 0.1, { type: 'square', vol: 0.06 }); tone(1568, 0.28, { type: 'square', vol: 0.06, delay: 0.08 }); },
    bell()    { tone(1318, 0.5, { vol: 0.08 }); tone(1976, 0.35, { vol: 0.04, delay: 0.01 }); },
    wrong()   { tone(170, 0.25, { type: 'sawtooth', vol: 0.09, slide: 0.7 }); },
    angry()   { tone(320, 0.35, { type: 'sawtooth', vol: 0.08, slide: 0.45 }); },
    spill()   { noise(0.9, { vol: 0.28, freq: 2500, q: 0.5, type: 'highpass' }); tone(220, 0.4, { type: 'sawtooth', vol: 0.06, slide: 0.5 }); },
    trash()   { noise(0.25, { vol: 0.2, freq: 420, q: 1.2 }); },
    perfect() { tone(1318, 0.15, { vol: 0.1 }); tone(1760, 0.22, { vol: 0.08, delay: 0.07 }); },
    buy()     { [784, 988, 1175].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.14, delay: i * 0.07 })); },
    denied()  { tone(200, 0.18, { type: 'square', vol: 0.06 }); },
    dayStart(){ [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.12, delay: i * 0.1 })); },
    dayEnd()  { [784, 659, 523, 659, 784].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.11, delay: i * 0.12 })); },
  };
})();
