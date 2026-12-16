// audio.js — procedural WebAudio: soft paws, guard footsteps, alarms, loot chimes.
"use strict";
const MoonpawAudio = (() => {
  let ctx = null, master = null;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    } catch (e) { ctx = null; }
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, freq, delay) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, (dur * ctx.sampleRate) | 0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq || 700;
    const g = ctx.createGain(); g.gain.value = vol || 0.1;
    src.connect(f); f.connect(g); g.connect(master); src.start(t0);
  }
  return {
    ensure,
    paw: sneak => noise(0.07, sneak ? 0.012 : 0.045, 500),
    guardStep: dist => noise(0.09, Math.max(0, 0.11 - dist * 0.011), 380),
    pebble: () => { tone(1900, 0.09, "triangle", 0.1, 900); tone(1250, 0.12, "triangle", 0.08, 700, 0.09); },
    suspicious: () => tone(620, 0.16, "square", 0.045, 880),
    spotted: () => { tone(880, 0.22, "sawtooth", 0.09, 1320); tone(1320, 0.3, "sawtooth", 0.07, 880, 0.14); },
    alarm: () => { for (let i = 0; i < 3; i++) tone(740, 0.24, "square", 0.06, 988, i * 0.27); },
    // Museum theft alarm: bronze bell strikes under a rising siren wail.
    theftAlarm: () => {
      for (let i = 0; i < 6; i++) {
        tone(587, 0.7, "triangle", 0.16, null, i * 0.55);
        tone(880, 0.5, "sine", 0.07, null, i * 0.55);
        tone(1175, 0.32, "sine", 0.04, null, i * 0.55);
      }
      for (let i = 0; i < 3; i++) {
        tone(660, 0.5, "sawtooth", 0.035, 990, i * 1.1);
        tone(990, 0.5, "sawtooth", 0.035, 660, i * 1.1 + 0.55);
      }
    },
    tick: () => tone(1568, 0.06, "square", 0.05),
    laser: () => tone(1560, 0.18, "sawtooth", 0.06, 420),
    loot: () => { tone(1318, 0.14, "sine", 0.1); tone(1760, 0.2, "sine", 0.09, null, 0.08); },
    gem: () => [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.34, "sine", 0.1, null, i * 0.09)),
    eclipse: () => tone(196, 1.6, "sine", 0.12, 98),
    win: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.4, "triangle", 0.11, null, i * 0.12)),
    bark: dist => { const v = Math.max(0.02, 0.13 - dist * 0.012); tone(320, 0.11, "square", v, 180); tone(320, 0.11, "square", v, 180, 0.16); },
  };
})();
