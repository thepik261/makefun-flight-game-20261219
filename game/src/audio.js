// Procedural WebAudio: engine hum, wind, ring chime, warnings. No audio files.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination); engine.start();
      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer; noise.loop = true;
      const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      noise.connect(windFilter).connect(windGain).connect(ctx.destination); noise.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when;
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    update(throttle, speed, flying) {
      if (!ctx) return;
      const on = flying && !muted;
      engine.frequency.value = 55 + throttle * 95;
      engineGain.gain.value = on ? 0.018 + throttle * 0.05 : 0;
      windGain.gain.value = on ? Math.min(0.05, speed / 3200) : 0;
    },
    ring(accuracy) { tone(880, 0.35); tone(1318, 0.45, 'sine', 0.1, 0.09); if (accuracy > 0.8) tone(1760, 0.5, 'sine', 0.09, 0.18); },
    miss() { tone(330, 0.25, 'triangle', 0.08); },
    warn() { tone(1175, 0.12, 'square', 0.035); },
    touchdown() { tone(90, 0.3, 'sine', 0.22); tone(523, 0.4, 'triangle', 0.08, 0.12); },
    crash() { tone(60, 0.7, 'sawtooth', 0.2); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, i * 0.14)); },
  };
}
