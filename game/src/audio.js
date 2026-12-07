// All sound is synthesised with the Web Audio API — no audio files, no network.
// A kick is a falling sine thump, the whistle a warbling square wave, the crowd
// a swell of filtered noise, the goal horn a little major chord. The context is
// created on the first user gesture, as browsers require, and M toggles mute.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      const len = ctx.sampleRate * 1.5;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      return true;
    } catch {
      return false;
    }
  }

  function tone({ freq, freqEnd, type = 'sine', dur = 0.15, vol = 0.3, at = 0, slide = null }) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    if (slide) osc.frequency.linearRampToValueAtTime(slide, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.5, vol = 0.3, freq = 800, q = 0.7, at = 0, swell = 0 }) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.05 + swell);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
    },
    kick(power = 0.5) {
      tone({ freq: 160, freqEnd: 55, dur: 0.12, vol: 0.25 + 0.35 * power });
      noise({ dur: 0.06, vol: 0.12, freq: 500 });
    },
    pass() {
      tone({ freq: 220, freqEnd: 140, dur: 0.08, vol: 0.16 });
    },
    bounce() {
      tone({ freq: 120, freqEnd: 70, dur: 0.07, vol: 0.12 });
    },
    whistle(long = false) {
      const blows = long ? [0, 0.22, 0.44] : [0];
      for (const at of blows) {
        tone({ freq: 2350, type: 'square', dur: 0.18, vol: 0.1, at, slide: 2500 });
      }
    },
    /** The crowd roars: noise swells, then settles into applause. */
    cheer(big = true) {
      noise({ dur: big ? 2.6 : 1.2, vol: big ? 0.5 : 0.28, freq: 900, q: 0.5, swell: 0.35 });
      noise({ dur: 1.4, vol: 0.2, freq: 2400, q: 1.2, at: 0.25 });
    },
    /** A short air-horn chord for a goal. */
    horn() {
      for (const freq of [220, 277, 330]) {
        tone({ freq, type: 'sawtooth', dur: 0.7, vol: 0.12 });
        tone({ freq: freq * 2, type: 'square', dur: 0.5, vol: 0.04 });
      }
    },
    click() {
      tone({ freq: 880, dur: 0.05, vol: 0.12 });
    },
    tackle() {
      noise({ dur: 0.12, vol: 0.2, freq: 300 });
    },
  };
}
