'use strict';

const canvas = document.querySelector('#view');
const ctx = canvas.getContext('2d', { alpha: false });
const exterior = document.createElement('canvas');
exterior.width = VIEW_WIDTH;
exterior.height = VIEW_HEIGHT;
const scene = exterior.getContext('2d', { alpha: false });
const toggleButton = document.querySelector('#toggle');
const trackSelect = document.querySelector('#track');
const trip = document.querySelector('#trip');
const clock = document.querySelector('#clock');
const raceMessage = document.querySelector('#race-message');
const START_COUNTDOWN = 3;

const baseTraffic = [
  { z: 29, direction: 1, speed: 10.5, paint: '#9e664d' },
  { z: 58, direction: -1, speed: 14.5, paint: '#ada791' },
  { z: 127, direction: 1, speed: 12, paint: '#688787' },
  { z: 195, direction: -1, speed: 11, paint: '#a88054' },
];
const inputs = { left: new Set(), right: new Set(), throttle: new Set(), brake: new Set() };
const maximumSpeed = [16, 25, 34, 43, 53];
const acceleration = [5.1, 4.2, 3.3, 2.4, 1.6];
let track = TRACKS[0];
let traffic;
let state;
let previousTime = performance.now();
let needsRender = true;
land.onload = () => { needsRender = true; };

function setMode(mode) {
  state.mode = mode;
  needsRender = true;
  toggleButton.textContent = {
    ready: 'Εκκίνηση', countdown: 'Παύση', running: 'Παύση', paused: 'Συνέχεια', finished: 'Ξανά', expired: 'Ξανά',
  }[mode];
  raceMessage.dataset.mode = mode;
}

function releaseAll() {
  Object.values(inputs).forEach(keys => keys.clear());
  document.querySelectorAll('[data-control]').forEach(button => button.setAttribute('aria-pressed', 'false'));
}

function reset() {
  const laneCenter = track.halfWidth / 2;
  traffic = baseTraffic.map(car => ({ ...car, z: car.z + ROUTE_START, lane: car.direction * laneCenter }));
  state = {
    z: ROUTE_START, lateral: laneCenter, steer: 0, speed: 0, rpm: 850, gear: 1,
    countdown: START_COUNTDOWN, remaining: track.timeLimit,
  };
  releaseAll();
  setMode('ready');
}

function beginCountdown() {
  previousTime = performance.now();
  setMode('countdown');
}

function isActive() {
  return state.mode === 'countdown' || state.mode === 'running';
}

function pauseRun() {
  advance(performance.now());
  if (!isActive()) return;
  state.pausedMode = state.mode;
  releaseAll();
  setMode('paused');
}

function toggleMode() {
  if (isActive()) {
    pauseRun();
  } else if (state.mode === 'paused') {
    previousTime = performance.now();
    setMode(state.pausedMode);
  } else {
    if (state.mode !== 'ready') reset();
    beginCountdown();
  }
}

function shift(change) {
  if (state.mode === 'finished' || state.mode === 'expired') return;
  state.gear = clamp(state.gear + change, 1, maximumSpeed.length);
  needsRender = true;
}

function update(dt) {
  const throttle = Number(inputs.throttle.size > 0);
  const braking = Number(inputs.brake.size > 0);
  const inputSteer = Number(inputs.right.size > 0) - Number(inputs.left.size > 0);
  const gear = state.gear - 1;
  const ratio = state.speed / maximumSpeed[gear];

  const drive = throttle * acceleration[gear] * Math.max(0, 1 - ratio ** 2);
  const resistance = .31 + .00052 * state.speed ** 2 + braking * 12.5;
  state.speed = clamp(state.speed + (drive - resistance) * dt, 0, maximumSpeed.at(-1));
  state.steer = lerp(state.steer, inputSteer, 1 - Math.exp(-dt * 9));
  state.z += state.speed * dt;
  const steeringAuthority = Math.min(7.5, state.speed * .34);
  const roadCurve = (slopeAt(track.bend, state.z + 1) - slopeAt(track.bend, state.z - 1)) * .5;
  const roadDrift = roadCurve * state.speed ** 2 * .12;
  const roadside = track.halfWidth + 1;
  state.lateral = clamp(state.lateral + (state.steer * steeringAuthority - roadDrift) * dt, -roadside, roadside);
  if (Math.abs(state.lateral) > track.halfWidth - .35) state.speed *= Math.exp(-dt * .48);
  state.rpm = lerp(state.rpm, clamp(850 + 5890 * ratio + 430 * throttle, 850, 7100), 1 - Math.exp(-dt * 11));

  for (const [index, car] of traffic.entries()) {
    car.z += car.speed * car.direction * dt;
    if (car.z < state.z - 65 || car.z > state.z + 580) {
      car.z = state.z + 171 + index * 62;
    }
    const distance = car.z - state.z;
    if (distance > .45 && distance < 3.5 && Math.abs(state.lateral - car.lane) < 1.33) {
      state.speed *= Math.exp(-dt * 4.5);
      state.lateral += (state.lateral > car.lane ? 1 : -1) * dt * 2.5;
      if (car.direction < 0 && distance < 1.2) car.z = state.z - 4.6;
    }
  }
}

function stopRun(mode) {
  state.speed = 0;
  state.rpm = 850;
  releaseAll();
  setMode(mode);
}

function advance(now) {
  let elapsed = Math.max(0, (now - previousTime) / 1000);
  previousTime = Math.max(previousTime, now);
  if (state.mode === 'countdown') {
    const waiting = Math.min(elapsed, state.countdown);
    state.countdown -= waiting;
    elapsed -= waiting;
    needsRender = true;
    if (state.countdown === 0) setMode('running');
  }
  if (state.mode !== 'running' || elapsed === 0) return;

  const available = Math.min(elapsed, state.remaining);
  // Keep the race clock on real time while capping the physics step after a stalled frame.
  const dt = Math.min(available, .05);
  const previousZ = state.z;
  update(dt);
  state.remaining -= available;
  needsRender = true;

  const finish = ROUTE_START + track.length;
  if (state.z >= finish) {
    // Charge only the part of the final step needed to reach the finish line.
    const fraction = (finish - previousZ) / (state.z - previousZ);
    state.remaining += dt * (1 - fraction);
    state.z = finish;
    stopRun('finished');
  } else if (state.remaining === 0) {
    stopRun('expired');
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function renderHud() {
  const distance = ((state.z - ROUTE_START) / 1000).toFixed(2);
  const reading = `${distance} / ${(track.length / 1000).toFixed(2)} km`;
  if (trip.textContent !== reading) trip.textContent = reading;
  const time = formatTime(Math.ceil(state.remaining));
  if (clock.textContent !== time) clock.textContent = time;
  clock.toggleAttribute('data-urgent', state.remaining <= 10);

  let message = '';
  if (state.mode === 'countdown') message = String(Math.ceil(state.countdown));
  if (state.mode === 'paused') message = 'Παύση';
  if (state.mode === 'expired') message = 'Ο χρόνος τελείωσε';
  if (state.mode === 'finished') {
    const centiseconds = Math.round((track.timeLimit - state.remaining) * 100);
    const time = formatTime(Math.floor(centiseconds / 100));
    message = `Τερμάτισες σε ${time},${String(centiseconds % 100).padStart(2, '0')}`;
  }
  if (raceMessage.textContent !== message) raceMessage.textContent = message;
}

function render() {
  drawRoad(scene, state, traffic, track);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(exterior, 0, 0, canvas.width, canvas.height);
  drawDashboard(ctx, state);
  renderHud();
}

function frame(now) {
  advance(now);
  if (needsRender) {
    render();
    needsRender = false;
  }
  requestAnimationFrame(frame);
}

const drivingKeys = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'throttle', KeyW: 'throttle', ArrowDown: 'brake', KeyS: 'brake',
};

document.addEventListener('keydown', event => {
  if (event.target === trackSelect) return;
  const control = drivingKeys[event.code];
  if (control) {
    event.preventDefault();
    if (state.mode === 'ready') beginCountdown();
    if (isActive()) inputs[control].add(event.code);
    return;
  }
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === 'Space' && !document.activeElement?.matches('button')) {
    event.preventDefault();
    toggleMode();
  }
  if (event.code === 'KeyQ') shift(-1);
  if (event.code === 'KeyE') shift(1);
  if (event.code === 'KeyR') reset();
});
document.addEventListener('keyup', event => {
  const control = drivingKeys[event.code];
  if (control) inputs[control].delete(event.code);
});

document.querySelectorAll('[data-control]').forEach(button => {
  const activeInputs = inputs[button.dataset.control];
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (state.mode === 'ready') beginCountdown();
    if (!isActive()) return;
    button.setPointerCapture(event.pointerId);
    activeInputs.add(event.pointerId);
    button.setAttribute('aria-pressed', 'true');
  });
  const releaseButton = event => {
    activeInputs.delete(event.pointerId);
    button.setAttribute('aria-pressed', String(activeInputs.size > 0));
  };
  button.addEventListener('pointerup', releaseButton);
  button.addEventListener('pointercancel', releaseButton);
  button.addEventListener('lostpointercapture', releaseButton);
  button.addEventListener('keydown', event => {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    if (state.mode === 'ready') beginCountdown();
    if (!isActive()) return;
    activeInputs.add(button);
    button.setAttribute('aria-pressed', 'true');
  });
  button.addEventListener('keyup', event => {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    activeInputs.delete(button);
    button.setAttribute('aria-pressed', 'false');
  });
  button.addEventListener('blur', () => {
    activeInputs.delete(button);
    button.setAttribute('aria-pressed', 'false');
  });
});
document.querySelectorAll('[data-shift]').forEach(button => {
  button.addEventListener('click', () => shift(Number(button.dataset.shift)));
});
toggleButton.addEventListener('click', () => { toggleMode(); toggleButton.blur(); });
document.querySelector('#restart').addEventListener('click', event => { reset(); event.currentTarget.blur(); });
TRACKS.forEach((entry, index) => trackSelect.add(new Option(entry.name, index)));
trackSelect.addEventListener('change', () => {
  track = TRACKS[Number(trackSelect.value)];
  reset();
});
window.addEventListener('blur', pauseRun);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseRun();
});

reset();
requestAnimationFrame(frame);
