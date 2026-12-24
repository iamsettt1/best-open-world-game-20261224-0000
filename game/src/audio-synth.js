// audio-synth.js — gentle WebAudio music box + chimes. Silent until the first
// user input (browser policy), toggle with the 0 key. No audio files.
export function makeAudio() {
  let ctx = null, master = null, muted = false, nextNote = 0, step = 0;
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
  const MELODY = [4, 5, 7, 5, 4, 2, 4, 1, 2, 4, 5, 4, 2, 1, 0, 2];
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      nextNote = ctx.currentTime + 0.1;
      return true;
    } catch { return false; }
  }
  function pluck(freq, when, vol = 0.5, dur = 1.4) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    const o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type = 'triangle'; o2.frequency.value = freq * 2;
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    g2.gain.setValueAtTime(vol * 0.22, when);
    g2.gain.exponentialRampToValueAtTime(0.0001, when + dur * 0.5);
    o.connect(g).connect(master);
    o2.connect(g2).connect(master);
    o.start(when); o.stop(when + dur + 0.05);
    o2.start(when); o2.stop(when + dur);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.16; return muted; },
    get muted() { return muted; },
    update() {
      if (!ctx || muted) return;
      while (nextNote < ctx.currentTime + 0.35) {
        const idx = MELODY[step % MELODY.length];
        pluck(SCALE[idx], nextNote, 0.34, 1.8);
        if (step % 4 === 0) pluck(SCALE[idx] / 2, nextNote, 0.22, 2.6);
        nextNote += 0.46;
        step++;
      }
    },
    thunder() { // synthesized storm rumble: filtered noise, slow swell + decay
      if (!ctx || muted) return;
      const now = ctx.currentTime + 0.25 + Math.random() * 0.5;
      const dur = 2.6;
      const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) { // brown-ish noise
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = ctx.createBufferSource(); src.buffer = buf;
      const filt = ctx.createBiquadFilter(); filt.type = 'lowpass';
      filt.frequency.setValueAtTime(420, now);
      filt.frequency.exponentialRampToValueAtTime(70, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(1.15, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filt).connect(g).connect(master);
      src.start(now); src.stop(now + dur + 0.1);
    },
    chime(kind = 'pickup') {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      const notes = kind === 'shrine' ? [523, 659, 784, 1047] : kind === 'talk' ? [440, 554] : [784, 1047];
      notes.forEach((f, i) => pluck(f, now + i * 0.11, 0.4, 1.6));
    },
  };
}
