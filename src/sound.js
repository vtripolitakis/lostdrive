'use strict';

const gameSound = (() => {
  const button = document.querySelector('#sound');
  const crash = new Audio('assets/crash.wav');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let context;
  let engineBuffer;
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

  function stopCrash() {
    crash.pause();
    window.clearTimeout(speechTimer);
    reaction?.pause();
    reaction = undefined;
  }

  function playCrash(voice) {
    crash.currentTime = 0;
    crash.play().catch(() => {});
    // Leave room for the impact before the driver's reaction.
    reaction = voice;
    speechTimer = window.setTimeout(() => {
      voice.currentTime = 0;
      voice.play().catch(() => {});
    }, 650);
  }

  function syncEngine() {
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
