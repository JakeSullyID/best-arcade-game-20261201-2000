// ABYSSAL HOOK — sound, synthesized live with WebAudio. No audio files
// are loaded, so the game stays a handful of static files and the
// references check has nothing to chase. Every effect is a short
// oscillator envelope; the context starts on the first user gesture.

export function createAudio() {
  const audio = {
    context: null,
    muted: false,
    master: null,
  };

  /** Create (or resume) the context. Call from a user gesture. */
  audio.unlock = function unlock() {
    if (audio.context) {
      if (audio.context.state === 'suspended') audio.context.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    audio.context = new Ctor();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.16;
    audio.master.connect(audio.context.destination);
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!audio.context || audio.muted) return;
    const now = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // A bright pluck that climbs with the combo.
  audio.catch = function catchSound(combo) {
    const base = 520 + Math.min(combo, 5) * 70;
    tone(base, 0.14, 'sine', 0.9, base * 1.6);
    tone(base * 2, 0.1, 'triangle', 0.35, base * 2.4);
  };

  // A low thud plus a noise-free drop for a mine.
  audio.mine = function mineSound() {
    tone(160, 0.35, 'sawtooth', 0.9, 40);
    tone(90, 0.4, 'square', 0.5, 30);
  };

  // A rising arpeggio when a wave clears.
  audio.wave = function waveSound() {
    [440, 554, 659, 880].forEach((freq, i) => {
      setTimeout(() => tone(freq, 0.16, 'triangle', 0.7), i * 70);
    });
  };

  // A soft plip when the hook drops.
  audio.drop = function dropSound() {
    tone(300, 0.09, 'sine', 0.4, 180);
  };

  // A short descending line for game over.
  audio.over = function overSound() {
    [392, 330, 262, 196].forEach((freq, i) => {
      setTimeout(() => tone(freq, 0.3, 'triangle', 0.7), i * 130);
    });
  };

  return audio;
}
