'use strict';

const canvas = document.querySelector('#view');
const ctx = canvas.getContext('2d', { alpha: false });
const exterior = document.createElement('canvas');
exterior.width = VIEW_WIDTH;
exterior.height = VIEW_HEIGHT;
const scene = exterior.getContext('2d', { alpha: false });
const cockpitFrame = document.querySelector('.frame');
const toggleButton = document.querySelector('#toggle');
const trackSelect = document.querySelector('#track');
const trip = document.querySelector('#trip');
const clock = document.querySelector('#clock');
const raceMessage = document.querySelector('#race-message');
const finishCelebration = document.querySelector('.finish-celebration');
const START_COUNTDOWN = 3;
const crashLines = [
  { text: 'Χίλιοι διαόλοι σου μπήκαν μπρε!', audio: new Audio('samples/sample2.mp3') },
  { text: 'Κερατωμένε κερατά, μ’ άμπωξες το κατακαυκαλίδι κι ήντα θα κάμω δα;', audio: new Audio('samples/sample1.mp3') },
  { text: 'Σιωκουζουλάθηκες μπρε;;;', audio: new Audio('samples/sample3.mp3') },
];

const baseTraffic = [
  { z: 29, direction: 1, speed: 10.5, paint: '#e2d6bb', pickup: true, oliveHarvester: true },
  { z: 58, direction: -1, speed: 14.5, paint: '#537972', pickup: true },
  { z: 127, direction: 1, speed: 12, paint: '#688787', bus: false },
  { z: 195, direction: -1, speed: 11, paint: '#a88054', bus: true },
  { z: 88, direction: 1, speed: 11.4, paint: '#a76a54', pickup: true },
  { z: 255, direction: 1, speed: 13.5, van: true },
  { z: 320, direction: -1, speed: 10, van: true },
];
const inputs = { left: new Set(), right: new Set(), throttle: new Set(), brake: new Set(), horn: new Set() };
const controlButtons = new Map();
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
  if (mode === 'crashed' && !state.flyingSheep) state.crashLine = crashLines[Math.floor(Math.random() * crashLines.length)];
  needsRender = true;
  toggleButton.textContent = {
    ready: 'Εκκίνηση', countdown: 'Παύση', running: 'Παύση', paused: 'Συνέχεια',
    finished: 'Ξανά', expired: 'Ξανά', crashed: 'Ξανά', 'sheep-impact': 'Ξανά',
  }[mode];
  toggleButton.disabled = mode === 'sheep-impact';
  raceMessage.dataset.mode = mode;
  cockpitFrame.toggleAttribute('data-crashed', mode === 'crashed');
  cockpitFrame.toggleAttribute('data-finished', mode === 'finished');
  gameSound.setMode(mode, state.crashLine?.audio);
}

function makeFinishConfetti() {
  const colors = ['#ffca4f', '#ff7a61', '#f35c9b', '#5ccee6', '#a586ed', '#fff3d4'];
  for (let i = 0; i < 36; i++) {
    const piece = document.createElement('span');
    const spread = (i / 35 - .5) * 88;
    piece.className = 'finish-confetti';
    piece.style.setProperty('--color', colors[i % colors.length]);
    piece.style.setProperty('--burst-left', `${50 + spread * .58}%`);
    piece.style.setProperty('--burst-top', `${7 + Math.random() * 16}%`);
    piece.style.setProperty('--fall-left', `${50 + spread}%`);
    piece.style.setProperty('--spin', `${spread * 15}deg`);
    piece.style.setProperty('--duration', `${1.3 + Math.random() * .7}s`);
    piece.style.setProperty('--delay', `${.65 + Math.random() * .15}s`);
    finishCelebration.append(piece);
  }
}

function releaseAll() {
  Object.values(inputs).forEach(keys => keys.clear());
  gameSound.setHorn(false);
  controlButtons.forEach(button => button.setAttribute('aria-pressed', 'false'));
}

function reset() {
  const laneCenter = track.halfWidth / 2;
  const bollards = new Set();
  for (const [start, end] of track.bollards) {
    for (let m = start; m < end; m += 6) bollards.add(ROUTE_START + m);
  }
  traffic = baseTraffic.map(car => ({ ...car, z: car.z + ROUTE_START, lane: car.direction * track.halfWidth * .56 }));
  state = {
    z: ROUTE_START, lateral: laneCenter, steer: 0, speed: 0, rpm: 850, gear: 1,
    countdown: START_COUNTDOWN, remaining: track.timeLimit, swing: 0, swingSpeed: 0,
    nextCrossing: ROUTE_START + 95 + Math.random() * 135, sheep: null, flyingSheep: null,
    bollards, flyingBollards: [],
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
  releaseAll();
  if (!isActive()) return;
  state.pausedMode = state.mode;
  setMode('paused');
}

function toggleMode() {
  if (state.mode === 'sheep-impact') return;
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
  if (state.mode === 'finished' || state.mode === 'expired' || state.mode === 'crashed' || state.mode === 'sheep-impact') return;
  state.gear = clamp(state.gear + change, 1, maximumSpeed.length);
  needsRender = true;
}

function overlapTimes(from, to, clearance) {
  const movement = to - from;
  if (movement === 0) return Math.abs(from) <= clearance ? [0, 1] : [1, 0];
  const first = (-clearance - from) / movement;
  const second = (clearance - from) / movement;
  return [Math.max(0, Math.min(first, second)), Math.min(1, Math.max(first, second))];
}

function updateSheep(previousZ, previousLateral, dt) {
  const duration = 2.45;
  if (!state.sheep && state.z >= state.nextCrossing && state.speed > 5) {
    // Vary the crossing time relative to the driver, leaving a gap in traffic.
    const z = state.z + Math.max(28, state.speed * (1.4 + Math.random() * 1.15));
    if (z > ROUTE_START + track.length - 35) return;
    const metres = z - ROUTE_START;
    const blocked = track.bollards.some(([a, b]) => metres >= a - 4 && metres <= b + 4)
      || traffic.some(car => {
        const arrival = (z - car.z) / (car.speed * car.direction);
        return arrival > -.4 && arrival < duration + .4;
      });
    if (blocked) {
      state.nextCrossing = state.z + 24;
      return;
    }
    const direction = Math.random() < .5 ? -1 : 1;
    state.sheep = { z, direction, lane: -direction * (track.halfWidth + 1.65), elapsed: 0, stride: 0 };
    state.nextCrossing = z + 260 + Math.random() * 240;
  }
  const sheep = state.sheep;
  if (!sheep) return;
  if (state.z > sheep.z + 40) {
    state.sheep = null;
    return;
  }
  const previousLane = sheep.lane;
  sheep.elapsed += dt;
  const t = Math.min(1, sheep.elapsed / duration);
  const shoulder = track.halfWidth + 1.65;
  const travelled = 2 * shoulder * t * (.4 + .6 * t);
  sheep.lane = sheep.direction * (travelled - shoulder);
  sheep.stride = t < 1 ? travelled * 4.5 : 0;
  // Both the sheep and the bumper can move through the contact area in one frame.
  const [enter, leave] = overlapTimes(sheep.z - previousZ - 1, sheep.z - state.z - 1, 1.6);
  const [sideEnter, sideLeave] = overlapTimes(previousLane - previousLateral, sheep.lane - state.lateral, 1.55);
  const contact = Math.max(enter, sideEnter);
  if (contact <= Math.min(leave, sideLeave)) {
    return { time: contact, lane: lerp(previousLane, sheep.lane, contact) };
  }
}

function updateBollards(previousZ, previousLateral, dt, impact) {
  const flying = state.flyingBollards;
  for (let i = flying.length - 1; i >= 0; i--) {
    const post = flying[i];
    post.age += dt;
    if (post.age >= 2 * post.lift / 9.81) flying.splice(i, 1);
  }

  // Sweep the body from just behind the driver to the front bumper.
  const [enter, leave] = overlapTimes(previousLateral, state.lateral, .94);
  if (enter > leave) return;
  for (const z of state.bollards) {
    if (z > state.z + 2.6) break;
    if (z < previousZ - .6) continue;
    const [start, end] = overlapTimes(z - previousZ - 1, z - state.z - 1, 1.6);
    const hit = Math.max(start, enter);
    if (hit > Math.min(end, leave) || hit >= impact) continue;
    state.bollards.delete(z);
    const offset = lerp(previousLateral, state.lateral, hit);
    const side = Math.abs(offset) > .15 ? -Math.sign(offset) : (Math.random() < .5 ? -1 : 1);
    flying.push({
      z, age: dt * (1 - hit), forward: state.speed * 1.1 + 3,
      lift: 4.7 + state.speed * .055 + Math.random() * .8,
      sideways: side * (3.4 + Math.random() * 2), spin: side * (12 + Math.random() * 7),
    });
    gameSound.bonk();
  }
}

function update(dt) {
  const previousZ = state.z;
  const previousLateral = state.lateral;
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
  const lean = clamp(state.steer * state.speed * .01 + roadDrift * .06, -.32, .32);
  state.swingSpeed += ((lean - state.swing) * 55 - state.swingSpeed * 5) * dt;
  state.swing += state.swingSpeed * dt;
  const roadside = track.halfWidth + 1;
  state.lateral = clamp(state.lateral + (state.steer * steeringAuthority - roadDrift) * dt, -roadside, roadside);
  if (Math.abs(state.lateral) > track.halfWidth - .35) state.speed *= Math.exp(-dt * .48);
  state.rpm = lerp(state.rpm, clamp(850 + 5890 * ratio + 430 * throttle, 850, 7100), 1 - Math.exp(-dt * 11));

  const rail = track.halfWidth + .4;
  let impact = Infinity;
  if (state.lateral >= rail) {
    impact = previousLateral < rail ? (rail - previousLateral) / (state.lateral - previousLateral) : 0;
  }
  for (const [index, car] of traffic.entries()) {
    const previousDistance = car.z - previousZ;
    car.z += car.speed * car.direction * dt;
    const distance = car.z - state.z;
    // Test both axes over the frame, before recycling distant traffic.
    const [longStart, longEnd] = overlapTimes(previousDistance, distance, car.bus ? 5.8 : car.van ? 4.1 : 3.1);
    const [sideStart, sideEnd] = overlapTimes(car.lane - previousLateral, car.lane - state.lateral, car.bus ? 1.65 : car.van ? 1.55 : 1.4);
    const contact = Math.max(longStart, sideStart);
    if (contact <= Math.min(longEnd, sideEnd)) impact = Math.min(impact, contact);
    if (car.z < state.z - 65 || car.z > state.z + 580) {
      car.z = state.z + 171 + index * 62;
      // Alternate saloons and coaches offscreen without changing the vans or pickups.
      if (!car.pickup && !car.van) car.bus = !car.bus;
    }
  }
  const contact = updateSheep(previousZ, previousLateral, dt);
  const sheepHit = contact && contact.time < impact ? contact : null;
  updateBollards(previousZ, previousLateral, dt, sheepHit?.time ?? impact);
  return { impact, sheepHit };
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
  if (state.mode === 'sheep-impact') {
    const sheep = state.flyingSheep;
    sheep.age = Math.min(SHEEP_FLIGHT_DURATION, sheep.age + elapsed);
    needsRender = true;
    if (sheep.age === SHEEP_FLIGHT_DURATION) setMode('crashed');
    return;
  }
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
  const previousLateral = state.lateral;
  const { impact, sheepHit } = update(dt);
  state.remaining -= available;
  needsRender = true;

  const finish = ROUTE_START + track.length;
  const finishTime = state.z >= finish ? (finish - previousZ) / (state.z - previousZ) : Infinity;
  const collision = sheepHit?.time ?? impact;
  const fraction = Math.min(collision, finishTime);
  if (fraction <= 1) {
    // Charge only the part of the final step before contact or the finish line.
    state.remaining += dt * (1 - fraction);
    state.lateral = lerp(previousLateral, state.lateral, fraction);
    state.z = collision <= finishTime ? lerp(previousZ, state.z, fraction) : finish;
    if (finishTime < collision) {
      stopRun('finished');
    } else if (sheepHit) {
      state.flyingSheep = {
        ...state.sheep, stride: 0, lane: sheepHit.lane, age: 0, forward: 5 + .15 * state.speed,
        // Keep the launch visible above the dashboard even at bumper distance.
        z: Math.max(state.sheep.z, state.z + 4),
      };
      state.sheep = null;
      stopRun('sheep-impact');
      gameSound.bleat();
    } else {
      stopRun('crashed');
    }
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
  if (state.mode === 'sheep-impact') message = 'Μπεεεεεε!';
  if (state.mode === 'countdown') message = String(Math.ceil(state.countdown));
  if (state.mode === 'paused') message = 'Παύση';
  if (state.mode === 'expired') message = 'Ο χρόνος τελείωσε';
  if (state.mode === 'crashed') message = state.flyingSheep ? 'Έχασες! Χτύπησες ένα πρόβατο.' : `«${state.crashLine.text}»`;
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
  drawMirror(ctx, state, traffic, track);
  gameSound.setRpm(state.rpm);
  gameSound.updateTraffic(state, traffic);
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
  KeyH: 'horn',
};

function pressControl(control, source) {
  if (state.mode === 'ready' && control !== 'horn') beginCountdown();
  if (!isActive() && state.mode !== 'ready') return;
  inputs[control].add(source);
  controlButtons.get(control).setAttribute('aria-pressed', 'true');
  if (control === 'horn') gameSound.setHorn(true);
}

function releaseControl(control, source) {
  if (!inputs[control].delete(source) || inputs[control].size) return;
  controlButtons.get(control).setAttribute('aria-pressed', 'false');
  if (control === 'horn') gameSound.setHorn(false);
}

function enableControls() {
  document.addEventListener('keydown', event => {
    if (event.target === trackSelect || event.altKey || event.ctrlKey || event.metaKey) return;
    const control = drivingKeys[event.code];
    if (control) {
      event.preventDefault();
      if (!event.repeat) pressControl(control, event.code);
      return;
    }
    if (event.repeat) return;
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
    if (control) releaseControl(control, event.code);
  });

  document.querySelectorAll('[data-control]').forEach(button => {
    const control = button.dataset.control;
    controlButtons.set(control, button);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      pressControl(control, event.pointerId);
      if (inputs[control].has(event.pointerId)) button.setPointerCapture(event.pointerId);
    });
    const releaseButton = event => releaseControl(control, event.pointerId);
    button.addEventListener('pointerup', releaseButton);
    button.addEventListener('pointercancel', releaseButton);
    button.addEventListener('lostpointercapture', releaseButton);
    button.addEventListener('keydown', event => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      if (!event.repeat) pressControl(control, button);
    });
    button.addEventListener('keyup', event => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      releaseControl(control, button);
    });
    button.addEventListener('blur', () => releaseControl(control, button));
  });
  document.querySelectorAll('[data-shift]').forEach(button => {
    button.addEventListener('click', () => shift(Number(button.dataset.shift)));
  });
  toggleButton.addEventListener('click', () => { toggleMode(); toggleButton.blur(); });
  document.querySelector('#restart').addEventListener('click', event => { reset(); event.currentTarget.blur(); });
  trackSelect.addEventListener('change', () => {
    track = TRACKS[Number(trackSelect.value)];
    reset();
  });
  window.addEventListener('blur', pauseRun);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseRun();
  });
  requestAnimationFrame(frame);
}

function showWelcome() {
  const main = document.querySelector('main');
  const dialog = document.querySelector('#welcome');
  const key = 'lost-drive-voak-disclaimer-v2';

  function unlock() {
    main.inert = false;
    enableControls();
  }

  let accepted = false;
  try {
    accepted = localStorage.getItem(key) === 'accepted';
  } catch {
    // When storage is unavailable, ask again on the next visit.
  }
  if (accepted) return unlock();

  document.querySelector('#accept').addEventListener('click', () => {
    try {
      localStorage.setItem(key, 'accepted');
    } catch {
      // Acceptance still applies to this page.
    }
    dialog.close();
    unlock();
    toggleButton.focus({ preventScroll: true });
  }, { once: true });

  document.querySelector('#decline').addEventListener('click', () => {
    dialog.close();
    main.hidden = true;
    const farewell = document.querySelector('#farewell');
    farewell.hidden = false;
    farewell.querySelector('h2').focus();
  });
  dialog.addEventListener('cancel', event => event.preventDefault());
  dialog.showModal();
}

TRACKS.forEach((entry, index) => trackSelect.add(new Option(entry.name, index)));
makeFinishConfetti();
reset();
render();
showWelcome();
