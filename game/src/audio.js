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

  // A breath of filtered noise for the flip: the air changing sides.
  function whoosh(duration = 0.46, gain = 0.055) {
    const audio = ensure();
    if (!audio || muted) return;
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const frames = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, frames, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.9;
    const now = audio.currentTime;
    band.frequency.setValueAtTime(260, now);
    band.frequency.exponentialRampToValueAtTime(1500, now + duration * 0.35);
    band.frequency.exponentialRampToValueAtTime(220, now + duration);
    const amp = audio.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.05);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(band).connect(amp).connect(audio.destination);
    source.start(now);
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
      tone(420, 0.05, 'triangle', 0.025, -180, 0.01);
    },
    place() {
      tone(330, 0.08, 'triangle', 0.06, 60);
      tone(180, 0.06, 'sine', 0.035, -30, 0.01);
    },
    jump() {
      tone(300, 0.12, 'triangle', 0.045, 190);
    },
    land() {
      tone(110, 0.09, 'sine', 0.05, -40);
    },
    step() {
      tone(90 + Math.random() * 30, 0.045, 'sine', 0.018, -20);
    },
    pickup() {
      tone(660, 0.14, 'sine', 0.07, 240);
      tone(990, 0.18, 'sine', 0.05, 200, 0.07);
    },
    levelClear() {
      tone(523, 0.16, 'sine', 0.07);
      tone(659, 0.16, 'sine', 0.06, 0, 0.13);
      tone(784, 0.2, 'sine', 0.06, 0, 0.26);
      tone(1046, 0.42, 'sine', 0.05, 80, 0.4);
    },
    star() {
      tone(880, 0.1, 'triangle', 0.035, 240);
    },
    tick() {
      tone(1200, 0.035, 'square', 0.016, -120);
    },
    crumble() {
      whoosh(0.3, 0.032);
      tone(70, 0.25, 'sawtooth', 0.03, -18);
    },
    flip() {
      whoosh();
      tone(220, 0.32, 'sine', 0.06, 420);
      tone(110, 0.34, 'triangle', 0.045, -40, 0.02);
      tone(880, 0.16, 'sine', 0.03, -260, 0.2);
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
