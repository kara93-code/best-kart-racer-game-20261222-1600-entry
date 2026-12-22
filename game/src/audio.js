// audio.js — synthesized engine, pickup, boost and spin sounds (no files).
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = "sawtooth"; engine.frequency.value = 70;
      const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 620;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch { return false; }
  }
  function blip(freq, dur, type = "square", vol = 0.08, slide = 0) {
    if (muted || !ensure()) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    engine(speedRatio, boosting) {
      if (!ctx || muted) return;
      engine.frequency.value = 62 + speedRatio * 175 + (boosting ? 46 : 0);
      engineGain.gain.value = 0.016 + speedRatio * 0.03;
    },
    pickup() { blip(880, 0.12, "square", 0.07, 440); },
    use() { blip(520, 0.18, "sawtooth", 0.06, 700); },
    hit() { blip(300, 0.4, "triangle", 0.1, -210); },
    count(final) { blip(final ? 1046 : 659, final ? 0.4 : 0.16, "square", 0.09); },
    lap() { blip(784, 0.14, "square", 0.08); setTimeout(() => blip(1175, 0.2, "square", 0.08), 130); },
  };
}
