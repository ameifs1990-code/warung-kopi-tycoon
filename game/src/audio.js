// Sounds, made with the Web Audio API only: no audio files, no network. The context is
// created on the first user gesture, so the game stays silent until it is played.

export function createSounds() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, startAt, duration, type, volume) {
    const audio = ensure();
    if (!audio || muted) return;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, audio.currentTime + startAt);
    gain.gain.linearRampToValueAtTime(volume, audio.currentTime + startAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + startAt + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(audio.currentTime + startAt);
    oscillator.stop(audio.currentTime + startAt + duration + 0.05);
  }

  return {
    /** Two bright notes when a coin lands in the till. */
    coin() {
      tone(1320, 0, 0.12, 'sine', 0.12);
      tone(1760, 0.07, 0.18, 'sine', 0.12);
    },
    /** A low wooden knock when a building goes up. */
    build() {
      tone(180, 0, 0.14, 'triangle', 0.2);
      tone(120, 0.08, 0.2, 'triangle', 0.2);
    },
    /** A dull buzz when something cannot be done. */
    error() {
      tone(140, 0, 0.18, 'square', 0.06);
    },
    /** A little rising arpeggio when the day closes. */
    dayEnd() {
      tone(523, 0, 0.14, 'sine', 0.12);
      tone(659, 0.12, 0.14, 'sine', 0.12);
      tone(784, 0.24, 0.22, 'sine', 0.12);
    },
    setMuted(value) {
      muted = value;
    },
  };
}
