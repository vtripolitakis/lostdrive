'use strict';

const gameSound = (() => {
  const button = document.querySelector('#sound');
  const crash = new Audio('assets/crash.wav');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let context;
  let engineBuffer;
  let engineGain;
  let engine;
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
    if (!context) prepareEngine();
    if (context.state !== 'running') context.resume().catch(() => {});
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
    if (!enabled) crash.pause();
    syncEngine();
    try {
      localStorage.setItem('lost-drive-sound', enabled ? 'on' : 'off');
    } catch {
      // Keep the current preference until the page closes.
    }
  });

  return {
    setMode(nextMode) {
      mode = nextMode;
      syncEngine();
      if (enabled && mode === 'crashed') {
        crash.currentTime = 0;
        crash.play().catch(() => {});
      } else {
        crash.pause();
      }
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
