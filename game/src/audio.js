// Every sound in Flipside Isles is made with oscillators at run time: no audio file, no network. A
// short blip for breaking and placing, a rising pair for a core, a sweeping pair for the flip itself,
// a falling tone for a fall and a little arpeggio for the finish.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      ctx = new AudioCtor();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gain = 0.08, slide = 0, delay = 0) {
    const audio = ensure();
    if (!audio || muted) return;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp).connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  return {
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    dig() {
      tone(150, 0.09, 'square', 0.05, -50);
    },
    place() {
      tone(330, 0.08, 'triangle', 0.06, 60);
    },
    pickup() {
      tone(660, 0.14, 'sine', 0.07, 240);
      tone(990, 0.18, 'sine', 0.05, 200, 0.07);
    },
    flip() {
      tone(220, 0.32, 'sine', 0.07, 420);
      tone(110, 0.34, 'triangle', 0.05, -40, 0.02);
    },
    hurt() {
      tone(180, 0.3, 'sawtooth', 0.06, -110);
    },
    win() {
      tone(523, 0.16, 'sine', 0.07);
      tone(659, 0.16, 'sine', 0.06, 0, 0.13);
      tone(784, 0.3, 'sine', 0.06, 0, 0.26);
    },
    deny() {
      tone(120, 0.1, 'square', 0.04, -20);
    },
  };
}
