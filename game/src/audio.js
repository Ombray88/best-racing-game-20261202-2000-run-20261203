export function createAudio() {
  let ctx = null;
  let osc = null;
  let gain = null;
  let initialized = false;

  function ensure() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      osc = ctx.createOscillator();
      gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(55, ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      initialized = true;
    } catch (e) {
      // Audio not allowed or available
    }
  }

  return {
    ensure,
    engine(frac) {
      if (!initialized || !ctx || !osc || !gain) return;
      try {
        if (ctx.state === 'suspended') ctx.resume();
        const targetFreq = 55 + 150 * Math.max(0, Math.min(1, frac));
        const targetGain = frac > 0.01 ? 0.03 : 0;
        osc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.05);
        gain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.05);
      } catch (e) {}
    },
    beep(freq = 440, dur = 0.12) {
      if (!ctx) {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            ctx = new AudioCtx();
          }
        } catch (e) {
          return;
        }
      }
      if (!ctx) return;
      try {
        if (ctx.state === 'suspended') ctx.resume();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(freq, ctx.currentTime);
        g.gain.setValueAtTime(0.08, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + dur);
      } catch (e) {}
    },
    lap() {
      this.beep(600, 0.08);
      setTimeout(() => this.beep(900, 0.15), 100);
    }
  };
}
