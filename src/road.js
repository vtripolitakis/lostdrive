'use strict';

const VIEW_WIDTH = 480;
const VIEW_HEIGHT = 270;
const ROUTE_START = 27;
const FOCAL_LENGTH = 224;
const CAMERA_HEIGHT = 1.42;
const SEA_HORIZON_OFFSET = 23;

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

function drawTrafficCar(ctx, x, y, scale, car) {
  if (scale < .52) return;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  ctx.fillStyle = '#211e1d70';
  ctx.fillRect(-1.05, -.13, 2.1, .2);
  ctx.fillStyle = '#232525';
  ctx.fillRect(-.88, -.34, .27, .33);
  ctx.fillRect(.61, -.34, .27, .33);
  polygon(ctx, car.paint, [[-.91, -.2], [-.91, -.57], [-.69, -.77], [-.46, -1.22], [.5, -1.22], [.74, -.79], [.91, -.59], [.91, -.2]]);
  polygon(ctx, '#425557', [[-.57, -.78], [-.39, -1.12], [.42, -1.12], [.59, -.78]]);
  line(ctx, '#f8dad679', .05, -.43, -1.09, .39, -1.09);
  ctx.fillStyle = car.direction < 0 ? '#ffeead' : '#ff6850';
  ctx.fillRect(-.83, -.57, .33, .13);
  ctx.fillRect(.5, -.57, .33, .13);
  ctx.fillStyle = '#30302c';
  ctx.fillRect(-.88, -.3, 1.76, .12);
  ctx.restore();
}

function drawRoad(ctx, state, traffic, track) {
  const { bend, elevation, halfWidth, length, tint } = track;
  const heading = slopeAt(bend, state.z);
  const roadSlope = slopeAt(elevation, state.z);
  const horizon = 94 + roadSlope * 124;
  const originX = bend(state.z) + state.lateral;
  const originY = elevation(state.z);

  function project(z) {
    const distance = z - state.z;
    const scale = FOCAL_LENGTH / distance;
    return {
      z, scale,
      x: VIEW_WIDTH / 2 + (bend(z) - originX - heading * distance) * scale,
      y: horizon + (CAMERA_HEIGHT + originY - elevation(z)) * scale,
    };
  }

  drawScenery(ctx, heading, horizon, tint);
  const spans = [];
  let previous = project(state.z + .9);
  // The cliff can remain visible beside a bend even when the road disappears behind a crest.
  const coast = [previous];
  let crest = previous.y;
  for (let z = (Math.floor(state.z / 3) + 1) * 3; z < state.z + 410; z += 3) {
    if (z - state.z < 1) continue;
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
    const section = Math.floor((far.z - .1) / 3);
    const stripe = section % 2;
    strip(ctx, stripe ? '#827d60' : '#868064', near, far, -70, left, -10, 0, .8);
    strip(ctx, stripe ? '#ac997c' : '#a79577', near, far, left - 2.7, right + 1.9, -.15, .16, .8);
    strip(ctx, stripe ? '#77736c' : '#74716b', near, far, left, right, 0, 0, .8);
    strip(ctx, '#bcb29c', near, far, left + .13, left + .22);
    strip(ctx, '#beb5a0', near, far, right - .22, right - .13);
    if (section % 4 < 2) strip(ctx, '#e9cfa2', near, far, -.065, .065);

    for (let row = 0; row < 2; row++) {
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
    if (section % 55 === 8) drawChevrons(ctx, far.x + (right + 1.42) * far.scale, far.y + far.scale * .12, far.scale, Math.sign(slopeAt(bend, far.z + 12) - slopeAt(bend, far.z)) || -1);
    for (const car of traffic) {
      if (car.z < near.z || car.z >= far.z) continue;
      const p = project(car.z);
      drawTrafficCar(ctx, p.x + car.lane * p.scale, p.y, p.scale, car);
    }
  }
}
