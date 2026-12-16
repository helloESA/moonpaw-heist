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

  // Continuous museum theft alarm: bronze bell strikes with inharmonic
  // partials + echo, a two-tone klaxon, and a low warning pulse, looping
  // until stopTheftAlarm() — it runs for the whole lockdown countdown.
  let alarmNodes = null;
  function bellStrike(t0, gainNode) {
    // Real bells ring inharmonic partials: hum, prime, tierce, quint, nominal.
    [[196, 0.5, 2.6], [392, 0.42, 2.2], [466, 0.2, 1.4], [587, 0.24, 1.6],
     [784, 0.3, 1.8], [1175, 0.1, 0.7], [1568, 0.05, 0.35]].forEach(([f, v, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(v * 0.16, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(gainNode); o.start(t0); o.stop(t0 + d + 0.05);
    });
    noise(0.05, 0.05, 2400); // clapper strike transient
  }
  function startTheftAlarm() {
    ensure();
    if (!ctx || alarmNodes) return;
    const bus = ctx.createGain(); bus.gain.value = 0;
    bus.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.4);
    // Hall echo: feedback delay so bells ring around the museum.
    const echo = ctx.createDelay(1); echo.delayTime.value = 0.31;
    const fb = ctx.createGain(); fb.gain.value = 0.34;
    const wet = ctx.createGain(); wet.gain.value = 0.4;
    bus.connect(master); bus.connect(echo); echo.connect(fb); fb.connect(echo);
    echo.connect(wet); wet.connect(master);
    // Two-tone klaxon under the bells.
    const klaxon = ctx.createOscillator(), kGain = ctx.createGain();
    const kFilter = ctx.createBiquadFilter();
    klaxon.type = "square"; kFilter.type = "bandpass";
    kFilter.frequency.value = 900; kFilter.Q.value = 2.2;
    kGain.gain.value = 0.016;
    klaxon.connect(kFilter); kFilter.connect(kGain); kGain.connect(bus);
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    lfo.type = "square"; lfo.frequency.value = 0.85; lfoGain.gain.value = 130;
    klaxon.frequency.value = 830;
    lfo.connect(lfoGain); lfoGain.connect(klaxon.frequency);
    klaxon.start(); lfo.start();
    // Low warning pulse.
    const pulse = ctx.createOscillator(), pGain = ctx.createGain(), pLfo = ctx.createOscillator(), pLfoG = ctx.createGain();
    pulse.type = "sine"; pulse.frequency.value = 98; pGain.gain.value = 0.0;
    pLfo.type = "sine"; pLfo.frequency.value = 0.85; pLfoG.gain.value = 0.035;
    pLfo.connect(pLfoG); pLfoG.connect(pGain.gain);
    pulse.connect(pGain); pGain.connect(bus); pulse.start(); pLfo.start();
    // Bell strikes every 1.18s, alternating pitch like a swinging bell.
    let strike = 0;
    bellStrike(ctx.currentTime + 0.02, bus);
    const timer = setInterval(() => {
      if (!ctx) return;
      strike++;
      bellStrike(ctx.currentTime + 0.02, bus);
      if (strike % 2 === 0) bellStrike(ctx.currentTime + 0.59, bus);
    }, 1180);
    alarmNodes = { bus, klaxon, lfo, pulse, pLfo, timer };
  }
  function stopTheftAlarm() {
    if (!alarmNodes) return;
    const a = alarmNodes; alarmNodes = null;
    clearInterval(a.timer);
    if (ctx) {
      a.bus.gain.cancelScheduledValues(ctx.currentTime);
      a.bus.gain.setValueAtTime(a.bus.gain.value, ctx.currentTime);
      a.bus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.45);
      setTimeout(() => { try { a.klaxon.stop(); a.lfo.stop(); a.pulse.stop(); a.pLfo.stop(); a.bus.disconnect(); } catch (e) {} }, 550);
    }
  }
  return {
    ensure,
    startTheftAlarm, stopTheftAlarm,
    alarmOn: () => !!alarmNodes,
    paw: sneak => noise(0.07, sneak ? 0.012 : 0.045, 500),
    guardStep: dist => noise(0.09, Math.max(0, 0.11 - dist * 0.011), 380),
    pebble: () => { tone(1900, 0.09, "triangle", 0.1, 900); tone(1250, 0.12, "triangle", 0.08, 700, 0.09); },
    suspicious: () => tone(620, 0.16, "square", 0.045, 880),
    spotted: () => { tone(880, 0.22, "sawtooth", 0.09, 1320); tone(1320, 0.3, "sawtooth", 0.07, 880, 0.14); },
    alarm: () => { for (let i = 0; i < 3; i++) tone(740, 0.24, "square", 0.06, 988, i * 0.27); },
    tick: () => tone(1568, 0.06, "square", 0.05),
    laser: () => tone(1560, 0.18, "sawtooth", 0.06, 420),
    loot: () => { tone(1318, 0.14, "sine", 0.1); tone(1760, 0.2, "sine", 0.09, null, 0.08); },
    gem: () => [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.34, "sine", 0.1, null, i * 0.09)),
    eclipse: () => tone(196, 1.6, "sine", 0.12, 98),
    win: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.4, "triangle", 0.11, null, i * 0.12)),
    bark: dist => { const v = Math.max(0.02, 0.13 - dist * 0.012); tone(320, 0.11, "square", v, 180); tone(320, 0.11, "square", v, 180, 0.16); },
  };
})();
