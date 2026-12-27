'use strict';

const gameSound = (() => {
  const button = document.querySelector('#sound');
  const crash = new Audio('assets/crash.wav');
  const sheep = new Audio('assets/bleat.wav');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let context;
  let engineBuffer;
  let trafficBuffer;
  const passingCars = new Map();
  let bonkBuffer;
  const bonks = new Set();
  let engineGain;
  let engine;
  let horn;
  let speechTimer;
  let reaction;
  let revs = 0;
  let mode = 'ready';
  let enabled = true;
  try {
    enabled = localStorage.getItem('lost-drive-sound') !== 'off';
  } catch {
    // The control remains usable when the browser blocks storage.
  }

  function prepareEngine() {
    context = new AudioEngine();
    const bytes = Uint8Array.from(atob(ENGINE_PCM), char => char.charCodeAt(0));
    const pcm = new DataView(bytes.buffer);
    engineBuffer = context.createBuffer(1, bytes.length / 2, 24000);
    const samples = engineBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) {
      samples[index] = pcm.getInt16(index * 2, true) / 32768;
    }
    engineGain = context.createGain();
    engineGain.connect(context.destination);
  }

  function makeTrafficBuffer() {
    // Mix the engine with a band of tire noise so both shift pitch together.
    const motor = engineBuffer.getChannelData(0);
    const buffer = context.createBuffer(1, motor.length, 24000);
    const samples = buffer.getChannelData(0);
    let low = 0;
    let high = 0;
    for (let i = 0; i < samples.length; i++) {
      const noise = Math.random() * 2 - 1;
      high += .2 * (noise - high);
      low += .055 * (noise - low);
      samples[i] = .068 * Math.tanh(24 * motor[i]) + .17 * (high - low);
    }
    return buffer;
  }

  function startPassingCar() {
    trafficBuffer ??= makeTrafficBuffer();
    const source = context.createBufferSource();
    source.buffer = trafficBuffer;
    source.loop = true;
    const gain = context.createGain();
    gain.gain.value = 0;
    const pan = context.createStereoPanner();
    source.connect(gain);
    gain.connect(pan);
    pan.connect(context.destination);
    source.start();
    return { source, gain, pan };
  }

  function stopPassingCar(car, sound) {
    sound.gain.gain.setTargetAtTime(0, context.currentTime, .008);
    sound.source.stop(context.currentTime + .05);
    passingCars.delete(car);
  }

  function updateTraffic(player, traffic) {
    if (!engine || mode !== 'running') return;
    const now = context.currentTime;
    for (const car of traffic) {
      const ahead = car.z - player.z;
      const side = car.lane - player.lateral;
      const distance = Math.hypot(ahead, side);
      let sound = passingCars.get(car);
      if (distance >= 36) {
        if (sound) stopPassingCar(car, sound);
        continue;
      }

      // Project both velocities onto the line of sight. The sign flips as we pass.
      const direction = ahead / Math.max(distance, 1);
      const speed = car.speed * car.direction;
      const doppler = (343 + player.speed * direction) / (343 + speed * direction);
      const pitch = (car.bus ? 1.45 : car.van ? 1.9 : car.pickup ? 2.15 : 2.85) * doppler ** 1.8;
      const intensity = clamp(Math.abs(player.speed - speed) / 35, 0, 1);
      const volume = (.18 + 1.2 * intensity) * (1 - distance / 36) / (1 + (distance / 7) ** 2);
      if (!sound) {
        sound = startPassingCar();
        sound.source.playbackRate.value = pitch;
        passingCars.set(car, sound);
      }
      sound.source.playbackRate.setTargetAtTime(pitch, now, .018);
      sound.pan.pan.setTargetAtTime(side / Math.max(distance, 1), now, .018);
      sound.gain.gain.setTargetAtTime(volume, now, .025);
    }
  }

  function resumeAudio() {
    if (!context) prepareEngine();
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  function setHorn(pressed) {
    if (!pressed) {
      if (!horn) return;
      const { gain, tones, start } = horn;
      const release = enabled ? Math.max(context.currentTime, start + .075) : context.currentTime;
      gain.gain.setTargetAtTime(0, release, .012);
      for (const tone of tones) tone.stop(release + .06);
      horn = undefined;
      return;
    }
    if (horn || !enabled || !AudioEngine) return;
    resumeAudio();
    const start = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.setTargetAtTime(.17, start, .006);
    gain.connect(context.destination);
    // Two horn tones with a short pitch rise on attack.
    const wave = context.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1, .7, .55, .28, .18, .1, .06]));
    const tones = [405, 508].map(frequency => {
      const tone = context.createOscillator();
      tone.setPeriodicWave(wave);
      tone.frequency.setValueAtTime(frequency * .94, start);
      tone.frequency.setTargetAtTime(frequency, start, .012);
      tone.connect(gain);
      tone.start(start);
      return tone;
    });
    horn = { gain, tones, start };
  }

  function makeBonkBuffer() {
    // A hollow plastic knock followed by a springy downward pitch bend.
    const rate = 24000;
    const buffer = context.createBuffer(1, rate * .22, rate);
    const samples = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      phase += 2 * Math.PI * (95 + 370 * Math.exp(-42 * t)) / rate;
      const thud = Math.sin(phase) + .4 * Math.sin(phase * 2.45);
      const tap = Math.sin(2 * Math.PI * 920 * t) * Math.exp(-120 * t);
      samples[i] = Math.min(1, t * 800) * (.22 * thud * Math.exp(-24 * t) + .09 * tap);
    }
    return buffer;
  }

  function bonk() {
    if (!enabled || mode !== 'running' || !context) return;
    bonkBuffer ??= makeBonkBuffer();
    const source = context.createBufferSource();
    source.buffer = bonkBuffer;
    source.playbackRate.value = .87 + Math.random() * .28;
    source.connect(context.destination);
    bonks.add(source);
    source.onended = () => bonks.delete(source);
    source.start();
  }

  function stopCrash() {
    crash.pause();
    window.clearTimeout(speechTimer);
    reaction?.pause();
    reaction = undefined;
  }

  function playCrash(voice) {
    crash.currentTime = 0;
    crash.play().catch(() => {});
    if (!voice) return;
    // Leave room for the impact before the driver's reaction.
    reaction = voice;
    speechTimer = window.setTimeout(() => {
      voice.currentTime = 0;
      voice.play().catch(() => {});
    }, 650);
  }

  function syncEngine() {
    if (!enabled || mode !== 'running') {
      if (!enabled || mode !== 'sheep-impact') sheep.pause();
      for (const [car, sound] of passingCars) stopPassingCar(car, sound);
      for (const source of bonks) source.stop();
      bonks.clear();
    }
    const active = mode === 'countdown' || mode === 'running';
    if (!enabled || !active) {
      if (engine) {
        engine.stop();
        engine.disconnect();
        engine = undefined;
      }
      return;
    }
    if (!AudioEngine) return;
    resumeAudio();
    if (engine) return;

    // Let the audio renderer loop the samples without restarting a media element.
    engine = context.createBufferSource();
    engine.buffer = engineBuffer;
    engine.loop = true;
    engine.playbackRate.value = .76 + revs * 1.08;
    engineGain.gain.cancelScheduledValues(context.currentTime);
    engineGain.gain.setValueAtTime(.35 + revs * .15, context.currentTime);
    engine.connect(engineGain);
    engine.start();
  }

  function updateButton() {
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? 'Ήχος ✓' : 'Ήχος ×';
  }

  updateButton();
  button.addEventListener('click', () => {
    enabled = !enabled;
    updateButton();
    if (!enabled) {
      setHorn(false);
      stopCrash();
    }
    syncEngine();
    try {
      localStorage.setItem('lost-drive-sound', enabled ? 'on' : 'off');
    } catch {
      // Keep the current preference until the page closes.
    }
  });

  return {
    setHorn,
    bonk,
    bleat() {
      if (!enabled || mode !== 'sheep-impact') return;
      sheep.currentTime = 0;
      sheep.play().catch(() => {});
    },
    updateTraffic,
    setMode(nextMode, voice) {
      mode = nextMode;
      syncEngine();
      stopCrash();
      if (enabled && mode === 'crashed') playCrash(voice);
    },
    setRpm(rpm) {
      const next = clamp((rpm - 850) / (7100 - 850), 0, 1);
      if (next === revs) return;
      revs = next;
      if (engine) {
        engine.playbackRate.setTargetAtTime(.76 + revs * 1.08, context.currentTime, .02);
        engineGain.gain.setTargetAtTime(.35 + revs * .15, context.currentTime, .02);
      }
    },
  };
})();
