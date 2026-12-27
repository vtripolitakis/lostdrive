'use strict';

const VIEW_WIDTH = 480;
const VIEW_HEIGHT = 270;
const ROUTE_START = 27;
const FOCAL_LENGTH = 224;
const CAMERA_HEIGHT = 1.42;
const SEA_HORIZON_OFFSET = 23;
const SHEEP_FLIGHT_DURATION = 1;

const land = new Image();
land.src = document.querySelector('#view').dataset.coast || 'assets/cretan-coast.png';

function slopeAt(fn, z) {
  return (fn(z + 1) - fn(z - 1)) * .5;
}

function drawScenery(ctx, heading, horizon, tint) {
  ctx.fillStyle = '#18404e';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (land.complete && land.naturalWidth) {
    ctx.imageSmoothingEnabled = false;
    const parallax = clamp(heading * 27, -25, 25);
    ctx.drawImage(land, -52 - parallax, horizon - 145, 584, 329);
  } else {
    ctx.fillStyle = gradient(ctx, 0, horizon, [[0, '#527d81'], [1, '#ebba98']]);
    ctx.fillRect(0, 0, VIEW_WIDTH, horizon);
    polygon(ctx, '#605e59', [[0, 42], [64, 69], [141, horizon], [0, horizon + 38]]);
  }
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
}

function strip(ctx, color, near, far, left, right, leftDrop = 0, rightDrop = 0, overlap = 0) {
  polygon(ctx, color, [
    [near.x + left * near.scale, near.y + leftDrop * near.scale],
    [near.x + right * near.scale, near.y + rightDrop * near.scale],
    [far.x + right * far.scale, far.y + rightDrop * far.scale - overlap],
    [far.x + left * far.scale, far.y + leftDrop * far.scale - overlap],
  ]);
}

function coastProfile(point, right, seaHorizon) {
  const { x, y, z, scale } = point;
  const bankX = x + (right + 1.5) * scale;
  const waterY = Math.max(y + 4 * scale, seaHorizon + 8 * scale);
  const height = waterY - y;
  const ridge = Math.sin(z * .063) + .55 * Math.cos(z * .171);
  const crag = Math.sin(z * .357) * Math.cos(z * .11);
  const lip = (2.1 + .6 * ridge + .38 * crag) * scale;
  const foot = bankX + lip + height * (.65 + .22 * ridge + .09 * crag);
  return {
    shoulder: [bankX - 1.8 * scale, y],
    grass: [bankX + lip, y + (.12 + .05 * ridge) * height],
    rock: [bankX + lip + height * (.16 + .12 * crag), y + (.4 + .11 * ridge) * height],
    ledge: [foot - (.24 + .11 * crag) * height, y + (.7 + .13 * crag) * height],
    shore: [foot, waterY],
  };
}

function drawCoastalBank(ctx, points, right, seaHorizon) {
  let far = coastProfile(points.at(-1), right, seaHorizon);
  for (let index = points.length - 2; index >= 0; index--) {
    const near = coastProfile(points[index], right, seaHorizon);
    const section = Math.round(points[index + 1].z / 3);
    const light = Math.sin(section * .51) + .6 * Math.sin(section * 2.34);
    const shade = light > .6 ? '#bf9478' : light > -.4 ? '#967e72' : '#736866';
    const ledge = light > .25 ? '#e5b389' : '#b79479';

    polygon(ctx, '#78685e', [near.shoulder, near.shore, far.shore, far.shoulder]);
    polygon(ctx, shade, [near.grass, near.shore, far.shore, far.grass]);
    polygon(ctx, ledge, [near.rock, near.ledge, far.shore, far.ledge]);
    polygon(ctx, light > 0 ? '#746e53' : '#5d6046', [near.grass, near.rock, far.ledge, far.grass]);
    polygon(ctx, '#7b805c', [near.shoulder, near.grass, far.grass, far.shoulder]);
    if (light > .3) {
      ctx.fillStyle = '#ebc19c';
      ctx.fillRect(near.shore[0] - 1, near.shore[1] - .8, 1 + light * 2, .8);
    }
    far = near;
  }
}

function drawTree(ctx, x, y, scale, variant) {
  const width = (variant ? .95 : 1.2) * scale;
  const height = (variant ? 5.9 : 4.8) * scale;
  ctx.fillStyle = '#3e332a';
  ctx.fillRect(x - width * .09, y - height * .38, Math.max(.7, width * .18), height * .38);
  polygon(ctx, '#2b3e31', [
    [x, y - height], [x + width * .25, y - height * .85],
    [x + width * .41, y - height * .57], [x + width * .37, y - height * .24],
    [x + width * .16, y - height * .12], [x - width * .37, y - height * .21],
    [x - width * .46, y - height * .46], [x - width * .3, y - height * .79],
  ]);
  polygon(ctx, '#65704a', [
    [x, y - height * .97], [x - width * .15, y - height * .55],
    [x - width * .07, y - height * .23], [x - width * .32, y - height * .4],
    [x - width * .22, y - height * .76],
  ]);
}

function drawRock(ctx, x, y, scale, variant) {
  const w = (variant ? 2.6 : 4.4) * scale;
  const h = (variant ? .9 : 2.3) * scale;
  polygon(ctx, '#776f60', [[x - w * .6, y], [x - w * .34, y - h * .79], [x + w * .08, y - h], [x + w * .43, y - h * .79], [x + w * .54, y - h * .07]]);
  polygon(ctx, '#b8a78d', [[x - w * .6, y], [x - w * .34, y - h * .79], [x + w * .08, y - h], [x + w * .43, y - h * .79], [x - w * .04, y - h * .79], [x + w * .08, y - h * .49], [x - w * .27, y - h * .41]]);
}

function drawChevrons(ctx, x, y, scale, direction) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  ctx.fillStyle = '#555149';
  ctx.fillRect(-.99, -1.65, .09, 1.65);
  ctx.fillRect(.9, -1.65, .09, 1.65);
  ctx.fillStyle = '#292c2b';
  ctx.fillRect(-1.3, -1.83, 2.6, .77);
  for (const center of [-.78, 0, .78]) {
    const n = .24 * direction;
    polygon(ctx, '#f4d395', [
      [center - n, -1.73], [center + .05 * direction, -1.73], [center + n, -1.45],
      [center + .05 * direction, -1.16], [center - n, -1.16], [center - .05 * direction, -1.45],
    ]);
  }
  ctx.restore();
}

function drawBollard(ctx, { x, y, scale }, airborne = false) {
  const width = Math.max(.8, .115 * scale);
  if (!airborne) {
    ctx.fillStyle = '#352f294d';
    ctx.fillRect(x - width, y - .035 * scale, width * 3.2, .07 * scale);
  }
  ctx.fillStyle = '#ac3d17';
  ctx.fillRect(x - width, y - .065 * scale, width * 2, .075 * scale);
  ctx.fillStyle = '#ff6418';
  ctx.fillRect(x - width / 2, y - .88 * scale, width, .82 * scale);
  if (scale < 5) return;
  ctx.fillStyle = '#ffac50';
  ctx.fillRect(x - width / 2, y - .88 * scale, width * .28, .81 * scale);
  ctx.fillStyle = '#fff6db';
  for (const height of [.78, .59, .4]) {
    ctx.fillRect(x - width / 2, y - height * scale, width, .085 * scale);
  }
}

function drawFlyingBollards(ctx, state, project, direction) {
  for (const post of state.flyingBollards) {
    const t = post.age;
    // Drag slows the lightweight tube, letting the car overtake it mid-flight.
    const z = post.z + post.forward * (1 - Math.exp(-.8 * t)) / .8;
    if (direction * (z - state.z) < .9) continue;
    const { x, y, scale } = project(z);
    const height = t * (post.lift - 4.905 * t);
    const centre = x + post.sideways * t * scale;
    ctx.fillStyle = '#352f2944';
    ctx.fillRect(centre - .18 * scale, y, .36 * scale, .045 * scale);
    ctx.save();
    ctx.translate(centre, y - (height + .44) * scale);
    ctx.rotate(post.spin * t);
    drawBollard(ctx, { x: 0, y: .44 * scale, scale }, true);
    ctx.restore();
  }
}

function drawShrine(ctx, x, y, scale, copper) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale / 100, scale / 100);
  const roof = copper ? '#468079' : '#c15632';
  const shadow = copper ? '#254a4c' : '#753b29';
  const stone = copper ? '#dcc7a5' : '#ffe4b2';
  const dark = '#453328';

  // Stepped limestone plinth and the shaded side of the masonry.
  ctx.fillStyle = '#33271c52';
  ctx.fillRect(-48, -5, 120, 10);
  ctx.fillStyle = '#94785e';
  ctx.fillRect(-46, -15, 92, 15);
  ctx.fillRect(-31, -95, 62, 85);
  ctx.fillStyle = stone;
  ctx.fillRect(-46, -15, 75, 12);
  ctx.fillRect(-31, -92, 47, 76);
  for (let row = 0; row < 4; row++) {
    const top = -88 + row * 18;
    line(ctx, '#b89973', 2, -31, top, 16, top);
    const joint = row % 2 ? -17 : 1;
    line(ctx, '#b89973', 2, joint, top, joint, top + 18);
  }
  ctx.fillStyle = '#ab8764';
  ctx.fillRect(-44, -173, 90, 81);
  ctx.fillStyle = stone;
  ctx.fillRect(-44, -173, 72, 81);
  ctx.fillRect(-51, -102, 102, 10);
  ctx.fillStyle = shadow;
  ctx.fillRect(-51, -94, 102, 5);

  // Recessed arch with an icon and a lit oil lamp.
  roundRect(ctx, -35, -164, 54, 72, 26, '#b88d5b');
  roundRect(ctx, -30, -159, 44, 66, 21, dark);
  ctx.fillStyle = dark;
  ctx.fillRect(-30, -129, 44, 27);
  roundRect(ctx, -20, -151, 24, 29, 4, '#dfad52');
  roundRect(ctx, -15, -146, 14, 14, 7, '#8a4c2b');
  ctx.fillStyle = '#9b3824';
  ctx.fillRect(-17, -131, 18, 8);
  roundRect(ctx, -6, -117, 13, 14, 5, '#eb541e');
  roundRect(ctx, -3, -122, 7, 11, 3, '#ffe37b');

  // A low gable with an overhanging tiled roof and iron cross.
  polygon(ctx, stone, [[-44, -171], [-8, -203], [28, -171]]);
  polygon(ctx, shadow, [[-8, -210], [13, -210], [55, -171], [34, -171]]);
  polygon(ctx, roof, [[-57, -172], [-8, -214], [41, -172], [32, -165], [-8, -198], [-48, -165]]);
  line(ctx, '#ffd79c', 3, -56, -172, -8, -213);
  line(ctx, dark, 6, -8, -211, -8, -249);
  line(ctx, dark, 6, -23, -236, 7, -236);
  ctx.restore();
}

function drawSheep(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const wool = '#fff3d4';
  const face = '#302925';
  roundRect(ctx, -32, -19, 64, 94, 23, '#d4bea0', face);
  roundRect(ctx, -36, -12, 72, 65, 20, wool);
  for (const side of [-1, 1]) {
    polygon(ctx, face, [[side * 12, -9], [side * 40, -13], [side * 34, 1], [side * 14, 6]]);
  }
  ctx.fillStyle = '#e9a32d';
  ctx.fillRect(29, -3, 7, 9);
  roundRect(ctx, -18, -14, 36, 44, 16, face);
  for (const offset of [-16, 0, 16]) {
    roundRect(ctx, offset - 12, offset === 0 ? -31 : -25, 24, 21, 10, wool);
  }
  for (const eye of [-9, 9]) {
    roundRect(ctx, eye - 4, 0, 8, 8, 4, '#fffaf0');
    ctx.fillStyle = '#181717';
    ctx.fillRect(eye - 2, 2, 4, 5);
  }
  roundRect(ctx, -10, 15, 20, 10, 5, '#ab7b67');
  ctx.restore();
}

function drawCrossingSheep(ctx, p, sheep, halfWidth) {
  const { direction, lane, stride, height, tilt } = sheep;
  const step = Math.sin(stride);
  const jump = height === undefined ? Math.max(0, 1 - ((lane - halfWidth - .84) / .8) ** 2) : 0;
  ctx.save();
  ctx.translate(p.x + lane * p.scale, p.y);
  ctx.scale(direction * p.scale / 100, p.scale / 100);
  roundRect(ctx, -66, -4, 137, 10, 5, '#251e1a60');
  ctx.translate(0, -(height ?? 0) * 100 - jump * 48 - 5 * Math.abs(step));
  if (tilt) {
    ctx.translate(0, -55);
    ctx.rotate(tilt);
    ctx.translate(0, 55);
  }
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) {
      const hip = side * 33 + depth * 6;
      const phase = side * depth;
      const hoof = hip + 18 * phase * step;
      const lift = (stride ? Math.max(0, phase * Math.cos(stride)) * 14 : 0) + jump * 12;
      line(ctx, depth < 0 ? '#554942' : '#312827', 9, hip, -39, hoof, -4 - lift);
      line(ctx, '#251f20', 7, hoof - 4, -4 - lift, hoof + 7, -4 - lift);
    }
  }
  roundRect(ctx, -63, -87, 118, 63, 31, '#d4bea0');
  for (const x of [-50, -26, 0, 26]) {
    roundRect(ctx, x - 17, -96 + (x === -50 ? 10 : 0), 46, 63, 22, '#fff3d4');
  }
  roundRect(ctx, -74, -70, 19, 23, 9, '#fff3d4');
  ctx.translate(51, -74 + 3 * step);
  ctx.rotate(-.25);
  roundRect(ctx, -16, -24, 40, 50, 17, '#302925');
  polygon(ctx, '#302925', [[-10, -13], [-41, -19], [-32, -5], [-12, 0]]);
  roundRect(ctx, -30, -10, 8, 11, 2, '#efa935');
  roundRect(ctx, -22, -32, 43, 16, 8, '#fff3d4');
  roundRect(ctx, 3, -9, 12, 12, 6, '#fffaf0');
  roundRect(ctx, 8, -7, 6, 8, 3, '#181717');
  roundRect(ctx, 7, 12, 19, 11, 5, '#b78672');
  ctx.restore();
}

function drawOliveHarvester(ctx, x, tilt) {
  ctx.save();
  ctx.translate(x, -91);
  ctx.rotate(tilt);
  const red = '#d92421';
  const metal = '#242325';
  line(ctx, '#742525', 10, 0, 0, 0, -117);
  line(ctx, red, 6, 0, 0, 0, -117);
  line(ctx, '#ff997c', 2, -2, -12, -2, -110);
  line(ctx, metal, 9, -27, -122, 27, -122);
  roundRect(ctx, -10, -132, 20, 22, 4, red, metal);
  for (const hub of [-27, 27]) {
    ctx.save();
    ctx.translate(hub, -122);
    for (let i = 0; i < 10; i++) {
      ctx.rotate(Math.PI / 5);
      line(ctx, red, 4, 0, -8, 0, -26);
      line(ctx, metal, 6, 0, 0, 0, -12);
    }
    roundRect(ctx, -8, -8, 16, 16, 8, metal);
    roundRect(ctx, -3, -3, 6, 6, 3, red);
    ctx.restore();
  }
  ctx.restore();
}

function drawCargo(ctx, car, facingDriver) {
  if (car.oliveHarvester) {
    drawOliveHarvester(ctx, -28, -.24);
    drawOliveHarvester(ctx, 44, .18);
  } else if (facingDriver) {
    drawSheep(ctx, -75, -164, -.38);
    drawSheep(ctx, 73, -161, .38);
  } else {
    drawSheep(ctx, -40, -151, -.15);
    drawSheep(ctx, 31, -138, .13);
  }
}

function drawPickup(ctx, car, facingDriver) {
  ctx.scale(.01, .01);
  if (facingDriver) drawCargo(ctx, car, facingDriver);
  ctx.fillStyle = '#242421';
  ctx.fillRect(-94, -53, 31, 53);
  ctx.fillRect(63, -53, 31, 53);
  ctx.fillRect(-109, -123, 218, 13);
  polygon(ctx, car.paint, [[-98, -32], [-98, -95], [-83, -106], [-69, -166],
    [69, -166], [83, -106], [98, -95], [98, -32]]);
  polygon(ctx, '#2b4142', [[-74, -111], [-63, -157], [63, -157], [74, -111]]);
  polygon(ctx, '#829796', [[-62, -155], [23, -155], [-25, -136], [-67, -135]]);
  line(ctx, '#fbe2b8', 4, -68, -165, 68, -165);
  if (facingDriver) {
    ctx.fillStyle = '#292e2c';
    ctx.fillRect(-88, -85, 176, 38);
    ctx.fillStyle = '#fff0bd';
    ctx.fillRect(-85, -81, 37, 22);
    ctx.fillRect(48, -81, 37, 22);
    for (const y of [-76, -67, -58]) line(ctx, '#969188', 3, -40, y, 40, y);
  } else {
    // Keep the cargo between the cab rack and the tailgate.
    ctx.fillStyle = '#31322b';
    ctx.fillRect(-86, -150, 172, 8);
    for (const x of [-86, 78]) ctx.fillRect(x, -150, 8, 57);
    ctx.fillRect(-96, -104, 192, 22);
    drawCargo(ctx, car, facingDriver);
    ctx.fillStyle = car.paint;
    ctx.fillRect(-98, -91, 196, 55);
    line(ctx, '#ffe4bd', 4, -96, -90, 96, -90);
    line(ctx, '#242624', 4, -14, -85, 14, -85);
    ctx.fillStyle = '#bc3d29';
    ctx.fillRect(-96, -86, 21, 43);
    ctx.fillRect(75, -86, 21, 43);
    line(ctx, '#6d665c', 3, -71, -44, 71, -44);
    drawCreteSticker(ctx, 0, -65, .78);
  }
  ctx.fillStyle = '#353630';
  ctx.fillRect(-99, -42, 198, 16);
  ctx.fillStyle = '#f6dfb4';
  ctx.fillRect(-23, -42, 46, 12);
}

function drawCoach(ctx, facingDriver) {
  ctx.scale(.01, .01);
  const cream = '#fff0cc';
  const green = '#156257';
  const trim = '#163335';
  ctx.fillStyle = '#222526';
  ctx.fillRect(-111, -54, 35, 54);
  ctx.fillRect(76, -54, 35, 54);
  roundRect(ctx, -85, -335, 170, 29, 10, '#c6bda8');
  roundRect(ctx, -124, -325, 248, 297, 24, cream, trim);
  roundRect(ctx, -124, -95, 248, 76, 11, green);
  roundRect(ctx, -117, -313, 234, 183, 19, '#1d2729');
  const base = facingDriver ? -139 : -175;
  roundRect(ctx, -109, -259, 218, base + 259, 9, '#35565c');
  polygon(ctx, '#799694', [[-99, -257], [65, -257], [-72, base - 18], [-108, base - 18], [-108, -248]]);
  polygon(ctx, '#b4c5b866', [[72, -257], [103, -257], [-14, base - 18], [-45, base - 18]]);
  label(ctx, 'ΚΤΕΛ', 0, -285, '#ffc45a', 44, 'center', 900);
  if (facingDriver) {
    for (const side of [-1, 1]) {
      line(ctx, trim, 8, side * 108, -260, side * 141, -250);
      roundRect(ctx, side * 140 - 10, -254, 20, 52, 7, trim);
      line(ctx, '#222e30', 5, side * 94, -140, side * 22, -166);
    }
    roundRect(ctx, 50, -203, 30, 35, 14, '#213437');
    roundRect(ctx, 36, -174, 60, 34, 15, '#213437');
    line(ctx, trim, 5, 0, -260, 0, -137);
  } else {
    label(ctx, 'ΚΡΗΤΗΣ', 0, -151, cream, 25, 'center', 700);
  }
  polygon(ctx, green, [[-124, -120], [0, -94], [124, -120], [124, -81], [-124, -81]]);
  line(ctx, '#f4ab45', 6, -124, -109, 0, -84);
  line(ctx, '#f4ab45', 6, 0, -84, 124, -109);
  for (const side of [-1, 1]) {
    const x = side * 91;
    roundRect(ctx, x - 26, -76, 52, 30, 6, trim);
    roundRect(ctx, x - 21, -71, 42, 18, 5, facingDriver ? '#fff7b9' : '#f14229');
    roundRect(ctx, x - 11, -320, 22, 7, 3, '#ef9d37');
  }
  for (let y = -68; y < -45; y += 9) line(ctx, trim, 5, -50, y, 50, y);
  roundRect(ctx, -121, -40, 242, 19, 6, '#303938');
  ctx.fillStyle = cream;
  ctx.fillRect(-25, -39, 50, 14);
}

function drawTransferVan(ctx, facingDriver) {
  ctx.scale(.01, .01);
  const body = '#202429';
  const trim = '#81c2bb';
  ctx.fillStyle = '#191c1d';
  ctx.fillRect(-99, -54, 27, 54);
  ctx.fillRect(72, -54, 27, 54);
  polygon(ctx, body, [[-106, -37], [-107, -147], [-91, -170], [-80, -198],
    [-54, -218], [54, -218], [80, -198], [91, -170], [107, -147], [106, -37]]);
  line(ctx, '#626d70', 4, -54, -215, 54, -215);
  polygon(ctx, '#29494f', [[-78, -190], [-57, -205], [57, -205], [78, -190], [89, -132], [-89, -132]]);
  polygon(ctx, '#7dadae66', [[-62, -201], [46, -201], [-7, -137], [-80, -137]]);
  for (const side of [-1, 1]) {
    line(ctx, body, 7, side * 88, -157, side * 114, -153);
    roundRect(ctx, side * 116 - 10, -162, 20, 23, 5, body);
  }
  roundRect(ctx, -105, -49, 210, 23, 5, '#373f43');
  roundRect(ctx, -21, -47, 42, 12, 3, '#e2dac6');
  if (facingDriver) {
    polygon(ctx, '#30393d', [[-98, -116], [98, -116], [72, -63], [-72, -63]]);
    line(ctx, trim, 3, -54, -90, 54, -90);
    for (const side of [-1, 1]) {
      polygon(ctx, '#eef3c9', [[side * 99, -113], [side * 62, -105], [side * 74, -90], [side * 99, -97]]);
      line(ctx, '#101618', 4, side * 67, -102, side * 83, -95);
    }
  } else {
    line(ctx, '#15191d', 4, 0, -202, 0, -50);
    for (const side of [-1, 1]) {
      const x = side * 91;
      roundRect(ctx, x - 8, -122, 16, 66, 5, '#da494b');
      line(ctx, '#ffc0a4', 4, x - 6, -72, x + 6, -72);
      line(ctx, trim, 5, side * 78, -113, side * 24, -104);
    }
    label(ctx, 'TRANSFER', 0, -82, '#e1f0e9', 18, 'center', 700);
  }
}

function drawTrafficCar(ctx, x, y, scale, car, facingDriver) {
  if (scale < .52) return;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  ctx.fillStyle = '#211e1d70';
  ctx.fillRect(-1.05, -.13, 2.1, .2);
  if (car.pickup || car.bus || car.van) {
    if (car.bus) drawCoach(ctx, facingDriver);
    else if (car.van) drawTransferVan(ctx, facingDriver);
    else drawPickup(ctx, car, facingDriver);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#232525';
  ctx.fillRect(-.88, -.34, .27, .33);
  ctx.fillRect(.61, -.34, .27, .33);
  polygon(ctx, car.paint, [[-.91, -.2], [-.91, -.57], [-.69, -.77], [-.46, -1.22], [.5, -1.22], [.74, -.79], [.91, -.59], [.91, -.2]]);
  polygon(ctx, '#425557', [[-.57, -.78], [-.39, -1.12], [.42, -1.12], [.59, -.78]]);
  line(ctx, '#f8dad679', .05, -.43, -1.09, .39, -1.09);
  ctx.fillStyle = facingDriver ? '#ffeead' : '#ff6850';
  ctx.fillRect(-.83, -.57, .33, .13);
  ctx.fillRect(.5, -.57, .33, .13);
  ctx.fillStyle = '#30302c';
  ctx.fillRect(-.88, -.3, 1.76, .12);
  ctx.restore();
}

function drawRoad(ctx, state, traffic, track, rearView = false) {
  const { bend, elevation, halfWidth, length, tint } = track;
  const direction = rearView ? -1 : 1;
  const heading = slopeAt(bend, state.z);
  const roadSlope = slopeAt(elevation, state.z);
  const horizon = 94 + direction * roadSlope * 124;
  const originX = bend(state.z) + state.lateral;
  const originY = elevation(state.z);

  function project(z) {
    const distance = z - state.z;
    const scale = direction * FOCAL_LENGTH / distance;
    return {
      z, scale,
      x: VIEW_WIDTH / 2 + (bend(z) - originX - heading * distance) * scale,
      y: horizon + (CAMERA_HEIGHT + originY - elevation(z)) * scale,
    };
  }

  drawScenery(ctx, heading, horizon, tint);
  const spans = [];
  let previous = project(state.z + direction * .9);
  // The cliff can remain visible beside a bend even when the road disappears behind a crest.
  const coast = [previous];
  let crest = previous.y;
  const firstSection = Math.floor(direction * state.z / 3) + 1;
  const range = rearView ? 120 : 410;
  for (let section = firstSection; section * 3 < direction * state.z + range; section++) {
    const z = direction * section * 3;
    if (Math.abs(z - state.z) < 1) continue;
    const next = project(z);
    coast.push(next);
    if (next.y < crest) {
      // Clip the first visible part of a descent against the preceding hill crest.
      const amount = previous.y > crest ? (previous.y - crest) / (previous.y - next.y) : 0;
      const near = amount > 0 ? {
        z: lerp(previous.z, next.z, amount),
        scale: lerp(previous.scale, next.scale, amount),
        x: lerp(previous.x, next.x, amount),
        y: crest,
      } : previous;
      spans.push({ near, far: next });
      crest = next.y;
    }
    previous = next;
  }

  const left = -halfWidth;
  const right = halfWidth;
  const finish = ROUTE_START + length;
  drawCoastalBank(ctx, coast, right, horizon + SEA_HORIZON_OFFSET);
  for (let index = spans.length - 1; index >= 0; index--) {
    const { near, far } = spans[index];
    const section = Math.floor((Math.max(near.z, far.z) - .1) / 3);
    const stripe = section % 2;
    strip(ctx, stripe ? '#827d60' : '#868064', near, far, -70, left, -10, 0, .8);
    strip(ctx, stripe ? '#ac997c' : '#a79577', near, far, left - 2.7, right + 1.9, -.15, .16, .8);
    strip(ctx, stripe ? '#77736c' : '#74716b', near, far, left, right, 0, 0, .8);
    strip(ctx, '#bcb29c', near, far, left + .13, left + .22);
    strip(ctx, '#beb5a0', near, far, right - .22, right - .13);
    const metres = far.z - ROUTE_START;
    const midpoint = (near.z + far.z) / 2 - ROUTE_START;
    if (track.bollards.some(([start, end]) => midpoint >= start && midpoint < end)) {
      strip(ctx, '#f4dfb6', near, far, -.23, -.13);
      strip(ctx, '#f4dfb6', near, far, .13, .23);
    } else if (section % 4 < 2) {
      strip(ctx, '#e9cfa2', near, far, -.065, .065);
    }
    if (state.bollards.has(far.z)) drawBollard(ctx, far);

    for (let row = 0; !rearView && row < 2; row++) {
      const from = Math.max(near.z, finish - 2 + row);
      const to = Math.min(far.z, finish - 1 + row);
      if (from >= to) continue;
      const nearEdge = project(from);
      const farEdge = project(to);
      for (let column = 0; column < 10; column++) {
        const color = (row + column) % 2 ? '#343332' : '#f5e4c5';
        strip(ctx, color, nearEdge, farEdge, lerp(left, right, column / 10), lerp(left, right, (column + 1) / 10));
      }
    }

    const shrineSide = track.shrines[metres];
    if (shrineSide) {
      const x = far.x + shrineSide * (halfWidth + 1.45) * far.scale;
      drawShrine(ctx, x, far.y + shrineSide * .1 * far.scale, far.scale, metres % 2 === 0);
    }

    const nearRail = near.x + (right + .84) * near.scale;
    const farRail = far.x + (right + .84) * far.scale;
    polygon(ctx, stripe ? '#797467' : '#817b6a', [
      [nearRail, near.y + near.scale * .15],
      [nearRail, near.y - near.scale * .36],
      [farRail, far.y - far.scale * .36],
      [farRail, far.y + far.scale * .15],
    ]);
    if (section % 9 === 0) {
      ctx.fillStyle = '#e0b374';
      ctx.fillRect(farRail - far.scale * .07, far.y - far.scale * .31, far.scale * .14, Math.max(.55, far.scale * .1));
    }

    if (section % 9 === 0) drawRock(ctx, far.x - (7 + section % 7) * far.scale, far.y - .85 * far.scale, far.scale, section % 2);
    if (section % 10 === 3 || section % 17 === 7) drawTree(ctx, far.x - (8 + section % 8) * far.scale, far.y - .85 * far.scale, far.scale, section % 2);
    if (!rearView && section % 55 === 8) drawChevrons(ctx, far.x + (right + 1.42) * far.scale, far.y + far.scale * .12, far.scale, Math.sign(slopeAt(bend, far.z + 12) - slopeAt(bend, far.z)) || -1);
    const sheep = state.sheep;
    if (sheep && direction * (sheep.z - near.z) >= 0 && direction * (sheep.z - far.z) < 0) {
      drawCrossingSheep(ctx, project(sheep.z), sheep, halfWidth);
    }
    for (const car of traffic) {
      if (direction * (car.z - near.z) < 0 || direction * (car.z - far.z) >= 0) continue;
      const p = project(car.z);
      drawTrafficCar(ctx, p.x + car.lane * p.scale, p.y, p.scale, car, car.direction !== direction);
    }
  }
  drawFlyingBollards(ctx, state, project, direction);
  if (!rearView && state.flyingSheep) {
    const sheep = state.flyingSheep;
    const t = sheep.age;
    const height = 4.905 * t * (SHEEP_FLIGHT_DURATION - t);
    const tilt = 2 * Math.PI * t / SHEEP_FLIGHT_DURATION;
    const lane = sheep.lane + sheep.direction * 2 * t;
    drawCrossingSheep(ctx, project(sheep.z + sheep.forward * t), { ...sheep, lane, height, tilt }, halfWidth);
  }
}
