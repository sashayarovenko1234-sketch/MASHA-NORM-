// The sea and air share a stereo noise bed but swell at different rates.
function soundscape(audio: AudioContext) {
  const master = audio.createGain();
  master.gain.value = 0;
  master.connect(audio.destination);

  const noise = audio.createBuffer(2, audio.sampleRate * 5, audio.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = noise.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const sea = audio.createBufferSource();
  sea.buffer = noise;
  sea.loop = true;

  function swell(param: AudioParam, period: number, depth: number) {
    const wave = audio.createOscillator();
    wave.frequency.value = 1 / period;
    const range = audio.createGain();
    range.gain.value = depth;
    wave.connect(range).connect(param);
    wave.start();
  }

  const surf = audio.createBiquadFilter();
  surf.type = "lowpass";
  surf.frequency.value = 820;
  swell(surf.frequency, 7.5, 460);
  swell(surf.frequency, 4.7, 160);
  const wash = audio.createGain();
  wash.gain.value = 0.19;
  swell(wash.gain, 7.5, 0.058);
  sea.connect(surf).connect(wash).connect(master);

  const wind = audio.createBiquadFilter();
  wind.type = "bandpass";
  wind.frequency.value = 390;
  wind.Q.value = 1.8;
  swell(wind.frequency, 19, 170);
  const gust = audio.createGain();
  gust.gain.value = 0.14;
  swell(gust.gain, 12.8, 0.078);
  sea.connect(wind).connect(gust).connect(master);
  sea.start();

  // A low ship horn and a quieter harbour echo. Only the low harmonics
  // are audible at this distance, so a small mono buffer is sufficient.
  const calls = audio.createBuffer(1, 32 * 8000, 8000);
  const samples = calls.getChannelData(0);
  function horn(start: number, pitch: number, duration: number) {
    for (let i = 0; i < (duration + 3) * calls.sampleRate; i++) {
      const t = i / calls.sampleRate;
      const phase = 2 * Math.PI * (pitch * t - 0.4 * (1 - Math.exp(-7 * t)));
      const tone =
        Math.sin(phase) +
        0.48 * Math.sin(phase * 2.003) +
        0.21 * Math.sin(phase * 3.01) +
        0.32 * Math.sin(phase * 1.49);
      const envelope =
        (1 - Math.exp(-9 * t)) * Math.exp(-4 * Math.max(0, t - duration));
      const sample = 0.041 * tone * envelope;
      const index = start * calls.sampleRate + i;
      samples[index] += sample;
      samples[index + 2960] += sample * 0.18;
    }
  }
  horn(11, 104, 1.85);
  horn(15, 103, 1.2);
  const ship = audio.createBufferSource();
  ship.buffer = calls;
  ship.loop = true;
  const pan = audio.createStereoPanner();
  pan.pan.value = -0.24;
  ship.connect(pan).connect(master);
  ship.start();
  return master.gain;
}

export function createTourAudio() {
  let audio: AudioContext | undefined;
  let volume: AudioParam | undefined;
  let timer: number | undefined;
  let disposed = false;

  return {
    async play() {
      if (disposed) return;
      window.clearTimeout(timer);
      audio ??= new AudioContext();
      volume ??= soundscape(audio);
      volume.setTargetAtTime(1, audio.currentTime, 0.16);
      await audio.resume();
    },
    pause() {
      if (!audio || disposed) return;
      volume?.setTargetAtTime(0, audio.currentTime, 0.012);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void audio?.suspend(), 85);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      window.clearTimeout(timer);
      if (audio) void audio.close();
    },
  };
}
