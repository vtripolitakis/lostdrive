'use strict';

const DIAL_INK = '#f4ddaf';
const startAngle = Math.PI * .76;
const sweepAngle = Math.PI * 1.48;

function arc(ctx, x, y, radius, from, to, ink, width) {
  ctx.beginPath();
  ctx.arc(x, y, radius, from, to);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.stroke();
}

function dial(ctx, { x, y, radius, units, max, interval, subdivisions, value, redZone }) {
  const rim = gradient(ctx, y - radius, y + radius, [[0, '#726e62'], [.45, '#252623'], [1, '#433a35']]);
  arc(ctx, x, y, radius + 3, 0, Math.PI * 2, '#0f1010', 5);
  arc(ctx, x, y, radius, 0, Math.PI * 2, rim, 3);
  ctx.beginPath();
  ctx.arc(x, y, radius - 1.5, 0, Math.PI * 2);
  ctx.fillStyle = gradient(ctx, y - radius, y + radius, [[0, '#191c1b'], [1, '#101212']]);
  ctx.fill();

  if (redZone) {
    const redStart = startAngle + sweepAngle * redZone / max;
    arc(ctx, x, y, radius - 7, redStart, startAngle + sweepAngle, '#b7513b', 3);
  }
  for (let i = 0; i <= subdivisions; i++) {
    const angle = startAngle + sweepAngle * i / subdivisions;
    const major = i % interval === 0;
    const inner = radius - (major ? 14 : 10);
    const outer = radius - 5;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    line(ctx, major ? DIAL_INK : '#a5997a', major ? 1.6 : 1,
      x + inner * cos, y + inner * sin, x + outer * cos, y + outer * sin);
    if (major) label(ctx, String(Math.round(max * i / subdivisions)), x + (radius - 23) * cos, y + (radius - 23) * sin, DIAL_INK, 10, 'center');
  }

  label(ctx, units, x, y + 23, '#beab86', 9, 'center');
  const angle = startAngle + sweepAngle * clamp(value / max, 0, 1);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  polygon(ctx, '#fd9864', [
    [x + c * (radius - 11), y + s * (radius - 11)],
    [x - s * 2.2 - c * 6, y + c * 2.2 - s * 6],
    [x + s * 2.2 - c * 6, y - c * 2.2 - s * 6],
  ]);
  ctx.beginPath();
  ctx.arc(x, y, 4.7, 0, Math.PI * 2);
  ctx.fillStyle = '#aaa18a';
  ctx.fill();
  arc(ctx, x, y, 4.7, 0, Math.PI * 2, '#292a25', 2);
}

function vents(ctx, x, y, width, height) {
  roundRect(ctx, x, y, width, height, 5, '#141616', '#5e564c');
  for (let i = 1; i <= 5; i++) {
    const row = y + i * height / 6;
    line(ctx, '#373933', 3, x + 7, row, x + width - 7, row);
    line(ctx, '#222521', 1, x + 8, row + 2, x + width - 8, row + 2);
  }
  roundRect(ctx, x + width * .54, y + height * .37, 12, 14, 2, '#a29980', '#201f1d');
  line(ctx, '#413e36', 1, x + width * .54 + 4, y + height * .37 + 3, x + width * .54 + 4, y + height * .37 + 11);
}

function drawWheel(ctx, steering) {
  ctx.save();
  ctx.translate(445, 536);
  ctx.scale(.88, .88);
  ctx.rotate(steering * .6);
  arc(ctx, 0, 0, 102, 0, Math.PI * 2, '#100f0e', 27);
  arc(ctx, 0, 0, 102, 0, Math.PI * 2, '#2d2822', 21);
  arc(ctx, 0, 0, 105, Math.PI * .95, Math.PI * 2.04, '#5b4b3b', 5);
  arc(ctx, 0, 0, 96, Math.PI * 1.02, Math.PI * 1.97, '#85705a', 1.4);
  arc(ctx, 0, 0, 101, Math.PI * 1.42, Math.PI * 1.58, '#ad6141', 17);
  arc(ctx, 0, 0, 105, Math.PI * 1.42, Math.PI * 1.58, '#cf8057', 3);
  polygon(ctx, '#3f3930', [[-99, -25], [-38, -20], [-17, -34], [18, -34], [42, -20], [99, -25], [97, -4], [41, 12], [13, 30], [-16, 29], [-41, 13], [-96, -4]]);
  line(ctx, '#a28c6d', 1, -92, -21, -41, -15);
  line(ctx, '#a28c6d', 1, 42, -15, 92, -21);
  roundRect(ctx, -36, -28, 72, 47, 10, '#232421', '#726654');
  ctx.restore();
}

function drawCross(ctx, swing) {
  ctx.save();
  ctx.translate(480, 80);
  ctx.rotate(swing);
  line(ctx, '#37281b', 2, -6, 0, 0, 30);
  line(ctx, '#37281b', 2, 6, 0, 0, 30);
  for (const y of [26, 30, 34]) {
    roundRect(ctx, -2.7, y - 2, 5.4, 4, 2, '#c39248', '#5e3921');
  }
  ctx.translate(0, 36);
  const gold = gradient(ctx, 0, 29, [[0, '#fff3b7'], [.48, '#edb350'], [1, '#bf7836']]);
  polygon(ctx, gold, [[-3, 0], [3, 0], [3, 8], [10, 8], [10, 14], [3, 14],
    [3, 29], [-3, 29], [-3, 14], [-10, 14], [-10, 8], [-3, 8]]);
  ctx.strokeStyle = '#613d25';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  line(ctx, '#fff2b0', 1.5, -1, 2, -1, 27);
  line(ctx, '#fff2b0', 1.5, -8, 10, 8, 10);
  ctx.restore();
}

function drawSariki(ctx, swing) {
  const thread = '#151418';
  const hem = x => 22 + 6 * Math.sin((x - 40) * Math.PI / 450) ** 2;
  const band = [[40, 0], [940, 0]];
  for (let x = 940; x >= 40; x -= 15) band.push([x, hem(x)]);
  polygon(ctx, gradient(ctx, 0, 27, [[0, '#131317'], [.55, '#2e2c30'], [1, thread]]), band);

  // The embroidered hem stays fixed while the knotted fringe swings with the car.
  for (let x = 40; x < 940; x += 15) {
    const top = hem(x);
    const next = hem(x + 15);
    const center = x + 7.5;
    const knot = (top + next) / 2 + 11;
    const length = x % 30 === 10 ? 16 : 11;
    const tip = center - Math.sin(swing * .7) * length;
    line(ctx, '#514c50', 1, x, top - 4, x + 15, next - 13);
    line(ctx, '#514c50', 1, x, top - 13, x + 15, next - 4);
    line(ctx, thread, 2.3, x, top - 2, center, knot);
    line(ctx, thread, 2.3, x + 15, next - 2, center, knot);
    line(ctx, thread, 1.7, x, top + 6, x + 15, next + 6);
    line(ctx, thread, 2, center, knot, tip, knot + length);
    roundRect(ctx, center - 2.5, knot - 2, 5, 5, 2, thread);
    const y = knot + length;
    polygon(ctx, thread, [[tip, y - 6], [tip + 3.5, y], [tip + 3, y + 4],
      [tip, y + 7], [tip - 3, y + 4], [tip - 3.5, y]]);
    line(ctx, '#4b4547', 1, tip - 1.5, y, tip - 1, y + 3);
  }
}

// Traced from the supplied outline, using the same scale on both axes.
const CRETE_OUTLINE = [
  [-50.6, 0.7], [-50.4, -4.1], [-50.1, -4.9], [-48.5, -5.2], [-48.9, -6.1], [-50.3, -6.7],
  [-50, -8.4], [-48.9, -8.8], [-49.8, -10], [-49.7, -11.3], [-48.9, -11.9], [-48.7, -14.5],
  [-48.1, -15], [-47.4, -14.8], [-46.9, -13.5], [-46.8, -10.9], [-46.5, -9.9], [-44.9, -9.7],
  [-43.9, -9.3], [-43.6, -11.7], [-44.4, -12.6], [-44.3, -15.9], [-43.5, -17.4], [-42.4, -17.7],
  [-41.1, -17.2], [-40.9, -11.3], [-38.3, -11.1], [-37.9, -10.5], [-35.7, -10.5], [-34.2, -10.2],
  [-32.1, -10.2], [-31, -11.7], [-31.9, -12.1], [-31.9, -13], [-31.1, -13.6], [-29.4, -13.6],
  [-26.8, -12.9], [-25.9, -11.2], [-26.1, -8.9], [-27.9, -8.9], [-30, -9.3], [-31.3, -9.1],
  [-31.1, -8.6], [-29.3, -8.5], [-28.3, -7.8], [-25.9, -7.3], [-25.6, -8.2], [-23.7, -7.1],
  [-23.2, -5.4], [-23.6, -3.6], [-23, -3], [-20.7, -3], [-16.3, -3.4], [-13.9, -4.2],
  [-13.3, -4.9], [-10.2, -6], [-7.5, -6.3], [-5.4, -5.7], [-3.4, -5.4], [-1.1, -5.7],
  [-0.4, -5.1], [0.6, -5.3], [1.7, -6.5], [2.5, -5.7], [4.2, -5.4], [4, -3.2],
  [4.4, -2.7], [7.8, -2.7], [9.1, -2.4], [17, -2.4], [17.4, -0.4], [19.8, -0.6],
  [21.6, -1.9], [23.4, -2.3], [24.3, -2.8], [29.7, -2.7], [30.1, -2.3], [29.1, -0.6],
  [29.4, 2.3], [28.7, 2.9], [27.5, 3.4], [27.6, 3.9], [28.9, 5.4], [29, 6.6],
  [30.2, 7], [32.1, 6.8], [32.6, 5.2], [34.3, 4], [35.7, 3.9], [36.2, 3.4],
  [38.5, 3.3], [39.1, 2.1], [41.5, 2.3], [42.3, 3.2], [44.8, 3.3], [45.3, 1.1],
  [47.5, -0.5], [48, -1.6], [49.5, -1.3], [49.8, -0.8], [49.4, -0.2], [48.1, 0.2],
  [48.3, 3.2], [50.2, 3.1], [50.5, 3.7], [50.2, 5.1], [48.5, 5.1], [48.4, 7.6],
  [47.3, 10.3], [46.5, 11.1], [43.5, 12], [42.6, 12.5], [41.7, 12.1], [41.3, 11.1],
  [40.6, 12.2], [38.9, 11.7], [38.3, 11], [35.5, 11.1], [32.8, 11.6], [32.3, 12.6],
  [30.8, 12.2], [27.3, 12], [25.8, 12.2], [23.5, 12], [22.9, 12.8], [18.9, 12.9],
  [16.9, 12.1], [15.2, 12.7], [13.2, 12.8], [12.3, 13.7], [8.2, 14.1], [6.9, 15],
  [2.6, 15.3], [1.7, 15.6], [0.7, 15.3], [-1.2, 15.3], [-2.7, 14.8], [-4.3, 14.8],
  [-4.8, 15.8], [-7.4, 15.7], [-7.5, 13.4], [-6.1, 11.9], [-7, 10.9], [-7.1, 9.4],
  [-7.7, 8.3], [-13.3, 8.3], [-13.8, 7.7], [-14, 6.6], [-15.1, 6], [-18, 5.5],
  [-19.4, 5.1], [-19.7, 4], [-20.2, 4.4], [-22.1, 4.4], [-22.6, 4.7], [-24.4, 4.6],
  [-26, 3.8], [-27.1, 4.1], [-28.9, 3.8], [-30.4, 4.1], [-32.1, 3.9], [-34.1, 2.4],
  [-38.2, 2.4], [-38.6, 1.8], [-42.2, 2.4], [-43.7, 2.5], [-44.9, 2.2], [-46.8, 2.5],
  [-48.2, 2.1], [-48.4, 0.9],
];

function drawCreteSticker(ctx) {
  ctx.save();
  ctx.translate(877, 450);
  ctx.rotate(-.035);
  roundRect(ctx, -60, -22, 122, 48, 14, '#171512a0');
  roundRect(ctx, -61, -24, 122, 48, 14, '#f5e1b5');
  roundRect(ctx, -58, -21, 116, 42, 11, '#1d5062');
  ctx.fillStyle = '#40d764';
  ctx.beginPath();
  ctx.arc(-6, -10, 7, 0, Math.PI * 2);
  ctx.fill();
  polygon(ctx, '#fff0cc', CRETE_OUTLINE);
  label(ctx, 'ΚΡΗΤΗ', 26, -11, '#fff0cc', 14, 'center', 800);
  ctx.restore();
}

function drawMirror(ctx, state, traffic, track) {
  roundRect(ctx, 469, 7, 22, 23, 5, '#181919', '#49463f');
  roundRect(ctx, 369, 21, 222, 64, 13, '#171818', '#5b5347');
  roundRect(ctx, 373, 24, 214, 57, 10, '#343534', '#0d0f0f');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(377, 28, 206, 49, 7);
  ctx.clip();
  ctx.save();
  ctx.translate(480, 50);
  ctx.scale(.45, .45);
  ctx.translate(-VIEW_WIDTH / 2, -94);
  drawRoad(ctx, state, traffic, track, true);
  ctx.restore();
  ctx.fillStyle = '#12384140';
  ctx.fillRect(377, 28, 206, 49);
  polygon(ctx, '#edf9ff25', [[408, 28], [432, 28], [399, 77], [375, 77]]);
  polygon(ctx, '#edf9ff1a', [[438, 28], [444, 28], [411, 77], [405, 77]]);
  ctx.restore();
  drawCross(ctx, state.swing);
}

function drawDashboard(ctx, state) {
  const dark = gradient(ctx, 343, 560, [[0, '#6d5e50'], [.08, '#49423a'], [.31, '#382f29'], [1, '#201e1b']]);
  polygon(ctx, '#141717', [[0, 0], [62, 0], [28, 116], [14, 276], [58, 346], [91, 359], [0, 440]]);
  polygon(ctx, '#343631', [[0, 0], [35, 0], [23, 71], [12, 168], [5, 284], [36, 342], [69, 357], [0, 384]]);
  polygon(ctx, '#1b1e1e', [[960, 0], [938, 0], [944, 162], [935, 305], [904, 354], [960, 409]]);
  polygon(ctx, '#373a33', [[960, 64], [947, 184], [947, 307], [925, 352], [960, 368]]);
  polygon(ctx, '#262725', [[0, 0], [960, 0], [960, 10], [670, 16], [286, 12], [0, 22]]);
  drawSariki(ctx, state.swing);

  polygon(ctx, '#663f34', [[48, 350], [146, 337], [231, 329], [645, 328], [774, 338], [916, 351], [916, 371], [48, 367]]);
  line(ctx, '#a97b65', 1, 150, 337, 231, 329);
  line(ctx, '#a97b65', 1, 645, 328, 774, 338);
  polygon(ctx, '#161918', [[0, 346], [117, 351], [253, 346], [290, 330], [583, 328], [631, 343], [850, 351], [960, 343], [960, 540], [0, 540]]);
  polygon(ctx, dark, [[0, 363], [97, 363], [253, 356], [295, 340], [578, 339], [628, 354], [853, 362], [960, 355], [960, 540], [0, 540]]);
  line(ctx, '#b89772', 1.4, 6, 365, 250, 356);
  line(ctx, '#a78c72', 1.2, 632, 354, 852, 362);
  line(ctx, '#a78c72', 1.2, 852, 362, 952, 355);
  polygon(ctx, '#201e1b', [[0, 486], [234, 478], [270, 520], [687, 520], [723, 486], [960, 476], [960, 540], [0, 540]]);
  line(ctx, '#584a3d', 2, 12, 484, 228, 478);
  line(ctx, '#59493b', 2, 725, 487, 951, 477);

  polygon(ctx, '#171816', [[277, 367], [307, 351], [573, 351], [604, 367], [625, 476], [597, 494], [291, 494], [260, 475]]);
  polygon(ctx, '#0d0f0f', [[287, 376], [310, 361], [570, 361], [595, 375], [612, 466], [597, 482], [292, 482], [272, 466]]);
  line(ctx, '#827466', 1.2, 308, 351, 571, 351);
  line(ctx, '#5b4d40', 1.2, 277, 370, 261, 475);
  line(ctx, '#434039', 1.2, 604, 370, 624, 476);

  vents(ctx, 45, 385, 111, 40);
  vents(ctx, 649, 379, 114, 39);
  vents(ctx, 781, 380, 125, 38);

  label(ctx, 'MADA', 50, 453, '#f3dbb3', 22, 'left', 800);
  label(ctx, '82 GT', 52, 473, '#de976d', 10, 'left', 700);
  dial(ctx, { x: 364, y: 424, radius: 51, units: 'km/h', max: 200, subdivisions: 25, interval: 5, value: state.speed * 3.6 });
  dial(ctx, { x: 520, y: 424, radius: 51, units: '×1000 rpm', max: 8, subdivisions: 24, interval: 6, value: state.rpm / 1000, redZone: 6.4 });

  roundRect(ctx, 423, 391, 38, 51, 4, '#211b15', '#6c543d');
  label(ctx, 'GEAR', 442, 400, '#cf9970', 7, 'center');
  label(ctx, String(state.gear), 442, 421, '#ffb17a', 29, 'center');
  roundRect(ctx, 424, 448, 35, 4, 1, state.rpm > 6350 ? '#ffa675' : '#553728');

  roundRect(ctx, 660, 431, 145, 39, 4, '#171916', '#716251');
  roundRect(ctx, 670, 440, 87, 18, 2, '#292115', '#433725');
  label(ctx, 'FUEL', 677, 449, '#d6a874', 8);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i < 5 ? '#d38c57' : '#5c432c';
    ctx.fillRect(706 + i * 6, 446, 4, 6);
  }
  arc(ctx, 783, 451, 9, 0, Math.PI * 2, '#8a7b65', 2);
  arc(ctx, 783, 451, 5, 0, Math.PI * 2, '#39372f', 6);

  drawCreteSticker(ctx);
  drawWheel(ctx, state.steer);
  const edge = gradient(ctx, 508, 540, [[0, '#10111000'], [1, '#1011107f']]);
  ctx.fillStyle = edge;
  ctx.fillRect(0, 508, 960, 32);
}
