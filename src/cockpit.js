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

function drawDashboard(ctx, state) {
  const dark = gradient(ctx, 343, 560, [[0, '#6d5e50'], [.08, '#49423a'], [.31, '#382f29'], [1, '#201e1b']]);
  polygon(ctx, '#141717', [[0, 0], [62, 0], [28, 116], [14, 276], [58, 346], [91, 359], [0, 440]]);
  polygon(ctx, '#343631', [[0, 0], [35, 0], [23, 71], [12, 168], [5, 284], [36, 342], [69, 357], [0, 384]]);
  polygon(ctx, '#1b1e1e', [[960, 0], [938, 0], [944, 162], [935, 305], [904, 354], [960, 409]]);
  polygon(ctx, '#373a33', [[960, 64], [947, 184], [947, 307], [925, 352], [960, 368]]);
  polygon(ctx, '#262725', [[0, 0], [960, 0], [960, 10], [670, 16], [286, 12], [0, 22]]);
  line(ctx, '#686354', 1, 62, 20, 267, 13);
  line(ctx, '#5f5e54', 1, 648, 14, 929, 12);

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

  label(ctx, 'VELA', 50, 453, '#f3dbb3', 22, 'left', 800);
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

  drawWheel(ctx, state.steer);
  const edge = gradient(ctx, 508, 540, [[0, '#10111000'], [1, '#1011107f']]);
  ctx.fillStyle = edge;
  ctx.fillRect(0, 508, 960, 32);
}
