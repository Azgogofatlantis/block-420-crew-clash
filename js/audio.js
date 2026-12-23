/* Procedural Web Audio API SFX Engine for Block 420 Crew Clash */
(function () {
  const STORAGE_KEY = 'b420_clash_muted';
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch (_) {}

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gainVal = 0.14, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainVal, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gainVal = 0.12, delay = 0, filterFreq = 1800) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const bufSize = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(filterFreq, t0);
    const g = c.createGain();
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(c.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  window.ClashAudio = {
    unlock() {
      ensureCtx();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem(STORAGE_KEY, muted ? '1' : '0'); } catch (_) {}
      if (!muted) {
        ensureCtx();
        tone(520, 0.09, 'triangle', 0.1);
      }
      return muted;
    },
    select() {
      tone(480, 0.06, 'triangle', 0.08, 0, 620);
    },
    packRip() {
      noise(0.24, 0.18, 0, 2200);
      tone(190, 0.16, 'sawtooth', 0.11, 0.04, 520);
      tone(523.25, 0.2, 'triangle', 0.12, 0.16);
      tone(659.25, 0.22, 'triangle', 0.12, 0.24);
      tone(783.99, 0.3, 'triangle', 0.13, 0.32);
    },
    cardFlip(i = 0) {
      tone(340 + i * 48, 0.09, 'sine', 0.09, 0, 520 + i * 48);
    },
    clashHit() {
      noise(0.11, 0.16, 0, 900);
      tone(150, 0.14, 'square', 0.13, 0, 58);
      tone(310, 0.08, 'triangle', 0.1, 0.02, 180);
    },
    bigHit() {
      noise(0.16, 0.22, 0, 680);
      tone(120, 0.22, 'sawtooth', 0.16, 0, 42);
      tone(440, 0.14, 'triangle', 0.12, 0.03, 220);
    },
    synergy() {
      tone(523.25, 0.14, 'triangle', 0.11, 0);
      tone(659.25, 0.16, 'triangle', 0.11, 0.06);
      tone(783.99, 0.22, 'triangle', 0.12, 0.12);
    },
    shield() {
      tone(620, 0.14, 'sine', 0.1, 0, 920);
      tone(920, 0.16, 'sine', 0.08, 0.07, 1140);
    },
    buddy() {
      tone(420, 0.08, 'triangle', 0.1, 0, 640);
      tone(640, 0.1, 'triangle', 0.1, 0.07, 840);
    },
    weaken() {
      tone(420, 0.18, 'sawtooth', 0.09, 0, 190);
    },
    mythic() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => tone(n, 0.26, 'triangle', 0.11, idx * 0.055));
    },
    bossHit() {
      noise(0.13, 0.17, 0, 520);
      tone(110, 0.2, 'sawtooth', 0.15, 0, 48);
    },
    bossKO() {
      noise(0.26, 0.2, 0, 700);
      tone(261.63, 0.18, 'triangle', 0.13, 0.06);
      tone(329.63, 0.18, 'triangle', 0.13, 0.15);
      tone(392.0, 0.22, 'triangle', 0.14, 0.24);
      tone(523.25, 0.36, 'triangle', 0.15, 0.34);
    },
    victory() {
      const fanfare = [392, 523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((n, idx) => tone(n, 0.3, 'triangle', 0.13, idx * 0.09));
    },
    defeat() {
      const sad = [329.63, 293.66, 261.63, 196];
      sad.forEach((n, idx) => tone(n, 0.28, 'sawtooth', 0.09, idx * 0.12));
    }
  };
})();
