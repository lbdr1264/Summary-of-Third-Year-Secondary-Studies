// Web Audio API sound synthesizer — works 100% offline with zero audio assets
(function (global) {
  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'sine', delay = 0, volume = 0.12) {
    if (!enabled) return;
    const ac = getCtx();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + delay);
    gain.gain.setValueAtTime(0.001, ac.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(volume, ac.currentTime + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(ac.currentTime + delay);
    osc.stop(ac.currentTime + delay + duration + 0.02);
  }

  global.SoundFX = {
    setEnabled(val) {
      enabled = Boolean(val);
    },
    isEnabled() {
      return enabled;
    },
    correct() {
      playTone(523.25, 0.14, 'triangle', 0, 0.14);
      playTone(659.25, 0.16, 'triangle', 0.09, 0.14);
      playTone(783.99, 0.22, 'triangle', 0.18, 0.15);
    },
    partial() {
      playTone(440, 0.14, 'sine', 0, 0.12);
      playTone(554.37, 0.18, 'sine', 0.1, 0.12);
    },
    wrong() {
      playTone(260, 0.18, 'sawtooth', 0, 0.08);
      playTone(210, 0.24, 'sawtooth', 0.12, 0.08);
    },
    celebrate() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => playTone(n, 0.22, 'triangle', idx * 0.1, 0.15));
    }
  };
})(window);
