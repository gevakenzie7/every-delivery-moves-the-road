// Every Delivery Moves the Road Under the Rival Courier:
// 12 districts x 36 landmarks x 48 deliveries, 6 vehicles, 1 rival.
// You and rival courier Vex race the same delivery chain across an
// open world you cross on foot or by vehicle. Each delivery YOU
// finish slides one road segment sideways under Vex, dragging his
// road-glued route away from the next pickup. Each delivery VEX
// finishes slides a road under you instead. First to 24 deliveries
// (or richest when the 48-job chain ends) takes the city.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VIEW_W = 1280;
const VIEW_H = 720;

const landmarks = buildLandmarks();
const deliveries = buildDeliveries(landmarks);
const roads = buildRoads();

const state = {
  time: 0,
  clock: 8 * 60, // minutes, starts 08:00
  coins: 40,
  doneByYou: 0,
  doneByVex: 0,
  jobIndex: 0,
  carrying: false,
  message: 'Pick up the parcel at the glowing landmark.',
  messageTimer: 6,
  log: ['Shift started in Harborlight.', 'Vex took the same chain. Beat him to 24.'],
  bigMap: false,
  finished: false,
  roadsMoved: 0,
  waypoint: null,
};

const player = {
  x: landmarks[0].x + 40, y: landmarks[0].y + 120,
  angle: -Math.PI / 2, speed: 0, onFoot: true, vehicle: null,
  stamina: 100, walkPhase: 0,
};

const vex = {
  x: landmarks[35].x - 60, y: landmarks[35].y - 80,
  angle: Math.PI, speed: 300, carrying: false, jobIndex: 0,
  dragTimer: 0, name: 'VEX',
};

const vehicles = buildVehicles(landmarks);
const walkers = [];
(function seedWalkers() {
  const rand = seededRandom(777);
  for (let i = 0; i < 60; i++) {
    walkers.push({
      x: rand() * WORLD_W, y: rand() * WORLD_H,
      angle: rand() * Math.PI * 2, speed: 35 + rand() * 45,
      hue: Math.floor(rand() * 360), phase: rand() * 6,
    });
  }
})();

const keys = {};
let mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false };

window.addEventListener('keydown', function (e) {
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'm') state.bigMap = !state.bigMap;
  if (e.key.toLowerCase() === 'e') toggleVehicle();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }
});
window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', function (e) {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * VIEW_W / r.width;
  mouse.y = (e.clientY - r.top) * VIEW_H / r.height;
});
canvas.addEventListener('mousedown', function () {
  mouse.down = true;
  const cam = camera();
  state.waypoint = { x: cam.x + mouse.x, y: cam.y + mouse.y };
  say('Waypoint set. The dotted route redraws itself.');
});
window.addEventListener('mouseup', function () { mouse.down = false; });

function say(text) {
  state.message = text;
  state.messageTimer = 5;
}

function logLine(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 5);
}

function camera() {
  return {
    x: Math.min(WORLD_W - VIEW_W, Math.max(0, player.x - VIEW_W / 2)),
    y: Math.min(WORLD_H - VIEW_H, Math.max(0, player.y - VIEW_H / 2)),
  };
}

function currentTarget() {
  const job = deliveries[state.jobIndex % deliveries.length];
  return state.carrying ? landmarks[job.to] : landmarks[job.from];
}

function toggleVehicle() {
  if (!player.onFoot) {
    player.vehicle.x = player.x;
    player.vehicle.y = player.y;
    player.vehicle = null;
    player.onFoot = true;
    say('On foot. E near a vehicle to drive it.');
    return;
  }
  let best = null;
  let bestDist = 90;
  for (const v of vehicles) {
    const d = Math.hypot(v.x - player.x, v.y - player.y);
    if (d < bestDist) { bestDist = d; best = v; }
  }
  if (best) {
    player.vehicle = best;
    player.onFoot = false;
    player.x = best.x;
    player.y = best.y;
    player.angle = best.angle;
    say('Driving the ' + best.type.name + '. WASD to drive, E to step out.');
  }
}

// The signature move: slide the road nearest to a courier sideways.
// The rival route is glued to roads, so the slide drags him with it.
function moveRoadUnder(courier, byYou) {
  const vertical = Math.abs(Math.sin(courier.angle)) > 0.5;
  const lines = vertical ? roads.vertical : roads.horizontal;
  let nearest = lines[0];
  for (const line of lines) {
    const pos = vertical ? courier.x : courier.y;
    if (Math.abs(line - pos) < Math.abs(nearest - pos)) nearest = line;
  }
  const shift = (state.roadsMoved % 2 === 0 ? 1 : -1) * 260;
  roads.shifted.push({
    vertical: vertical, at: nearest, shift: shift,
    born: state.time, byYou: byYou,
  });
  if (roads.shifted.length > 14) roads.shifted.shift();
  if (vertical) courier.x += shift; else courier.y += shift;
  courier.x = Math.min(WORLD_W - 60, Math.max(60, courier.x));
  courier.y = Math.min(WORLD_H - 60, Math.max(60, courier.y));
  state.roadsMoved++;
  return shift;
}

function finishYourDelivery(job) {
  state.doneByYou++;
  state.coins += job.pay;
  state.carrying = false;
  state.jobIndex++;
  const shift = moveRoadUnder(vex, true);
  vex.dragTimer = 2.5;
  logLine('You delivered ' + job.parcel + ' (+' + job.pay + ' coins).');
  logLine('Road slid ' + Math.abs(shift) + 'm under Vex. His route broke.');
  say('Delivered! The road just moved ' + Math.abs(shift) +
    'm under Vex. Next pickup is glowing.');
  checkWin();
}

function finishVexDelivery(job) {
  state.doneByVex++;
  vex.carrying = false;
  vex.jobIndex++;
  const shift = moveRoadUnder(player, false);
  logLine('Vex delivered first. A road slid ' + Math.abs(shift) + 'm under YOU.');
  say('Vex scored. The road moved under you. Keep driving.');
  checkWin();
}

function checkWin() {
  if (state.doneByYou >= 24 || state.doneByVex >= 24 ||
      state.doneByYou + state.doneByVex >= 48) {
    state.finished = true;
    say(state.doneByYou > state.doneByVex
      ? 'You take the city, ' + state.doneByYou + ' to ' + state.doneByVex + '.'
      : 'Vex takes the city, ' + state.doneByVex + ' to ' + state.doneByYou + '.');
  }
}

function updatePlayer(dt) {
  const up = keys['w'] || keys['arrowup'];
  const down = keys['s'] || keys['arrowdown'];
  const left = keys['a'] || keys['arrowleft'];
  const right = keys['d'] || keys['arrowright'];
  const boost = keys['shift'];
  if (player.onFoot) {
    let dx = (right ? 1 : 0) - (left ? 1 : 0);
    let dy = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(dx, dy) || 1;
    const sprint = boost && player.stamina > 2;
    const speed = sprint ? 320 : 205;
    if (dx || dy) {
      player.angle = Math.atan2(dy, dx);
      player.x += dx / len * speed * dt;
      player.y += dy / len * speed * dt;
      player.walkPhase += dt * (sprint ? 13 : 9);
      player.speed = speed;
      if (sprint) player.stamina = Math.max(0, player.stamina - 22 * dt);
    } else {
      player.speed = 0;
    }
    if (!sprint) player.stamina = Math.min(100, player.stamina + 14 * dt);
  } else {
    const v = player.vehicle;
    const top = v.type.speed * (boost && v.fuel > 1 ? 1.45 : 1);
    if (up) player.speed = Math.min(top, player.speed + 420 * dt);
    else if (down) player.speed = Math.max(-170, player.speed - 460 * dt);
    else player.speed *= Math.pow(0.35, dt);
    if (left) player.angle -= 2.4 * dt * Math.sign(player.speed || 1);
    if (right) player.angle += 2.4 * dt * Math.sign(player.speed || 1);
    player.x += Math.cos(player.angle) * player.speed * dt;
    player.y += Math.sin(player.angle) * player.speed * dt;
    v.x = player.x; v.y = player.y; v.angle = player.angle;
    if (Math.abs(player.speed) > 30) {
      v.fuel = Math.max(0, v.fuel - dt * (boost ? 2.4 : 0.9));
    }
    if (v.fuel <= 0) { player.speed *= Math.pow(0.2, dt); say('Tank empty. Step out with E and find fuel.'); }
  }
  player.x = Math.min(WORLD_W - 30, Math.max(30, player.x));
  player.y = Math.min(WORLD_H - 30, Math.max(30, player.y));
}

function updateVex(dt) {
  if (vex.dragTimer > 0) { vex.dragTimer -= dt; return; }
  const job = deliveries[vex.jobIndex % deliveries.length];
  const target = vex.carrying ? landmarks[job.to] : landmarks[job.from];
  const dx = target.x - vex.x;
  const dy = target.y - vex.y;
  const dist = Math.hypot(dx, dy);
  vex.angle = Math.atan2(dy, dx);
  const speed = 305 + Math.min(90, state.doneByYou * 6);
  vex.speed = speed;
  if (dist > 46) {
    vex.x += dx / dist * speed * dt;
    vex.y += dy / dist * speed * dt;
  } else if (!vex.carrying) {
    vex.carrying = true;
  } else {
    finishVexDelivery(job);
  }
}

function updateJobs() {
  const job = deliveries[state.jobIndex % deliveries.length];
  const target = currentTarget();
  const dist = Math.hypot(target.x - player.x, target.y - player.y);
  if (dist < 58) {
    if (!state.carrying) {
      state.carrying = true;
      logLine('Picked up ' + job.parcel + ' at ' + landmarks[job.from].name + '.');
      say('Carrying ' + job.parcel + '. Deliver to ' + landmarks[job.to].name + '.');
    } else {
      finishYourDelivery(job);
    }
  }
}

function updateWalkers(dt) {
  for (const w of walkers) {
    w.x += Math.cos(w.angle) * w.speed * dt;
    w.y += Math.sin(w.angle) * w.speed * dt;
    w.phase += dt * 8;
    if (w.x < 40 || w.x > WORLD_W - 40) w.angle = Math.PI - w.angle;
    if (w.y < 40 || w.y > WORLD_H - 40) w.angle = -w.angle;
    w.x = Math.min(WORLD_W - 30, Math.max(30, w.x));
    w.y = Math.min(WORLD_H - 30, Math.max(30, w.y));
  }
}

let lastStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastStamp) / 1000);
  lastStamp = now;
  if (!state.finished) {
    state.time += dt;
    state.clock += dt * 2;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    updatePlayer(dt);
    updateVex(dt);
    updateJobs();
    updateWalkers(dt);
  }
  drawWorld(ctx, state, player, vex, vehicles, walkers, landmarks, deliveries, roads, camera(), mouse);
  requestAnimationFrame(frame);
}

// Deterministic staged states for screenshots: ?shot=1..4
(function stageShot() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (!shot) return;
  const job = deliveries[3];
  state.jobIndex = 3;
  state.doneByYou = 7;
  state.doneByVex = 5;
  state.coins = 286;
  state.roadsMoved = 12;
  state.clock = 10 * 60 + 24;
  if (shot === '1') {
    player.x = landmarks[job.from].x - 430;
    player.y = landmarks[job.from].y + 60;
    vex.x = player.x - 330; vex.y = player.y - 170; vex.angle = 0.6; vex.carrying = true;
    state.waypoint = { x: landmarks[job.to].x, y: landmarks[job.to].y };
    say('Race Vex to the parcel: pick up ' + job.parcel + ' at ' + landmarks[job.from].name + '.');
  } else if (shot === '2') {
    state.carrying = true;
    player.vehicle = vehicles[5];
    player.onFoot = false;
    player.x = (landmarks[job.from].x + landmarks[job.to].x) / 2;
    player.y = (landmarks[job.from].y + landmarks[job.to].y) / 2;
    player.angle = Math.atan2(landmarks[job.to].y - player.y, landmarks[job.to].x - player.x);
    player.speed = 512;
    vehicles[5].x = player.x; vehicles[5].y = player.y; vehicles[5].angle = player.angle;
    vex.x = player.x - 460; vex.y = player.y - 150; vex.carrying = true; vex.dragTimer = 2;
    roads.shifted.push({ vertical: true, at: vex.x - 130, shift: 260, born: 0, byYou: true });
    say('Road slid 260m under Vex. His route broke. Deliver the ' + job.parcel + '.');
    logLine('Road slid 260m under Vex. His route broke.');
  } else if (shot === '3') {
    state.bigMap = true;
    state.carrying = true;
    player.x = WORLD_W * 0.42; player.y = WORLD_H * 0.55;
    vex.x = WORLD_W * 0.68; vex.y = WORLD_H * 0.3;
    state.waypoint = { x: landmarks[job.to].x, y: landmarks[job.to].y };
    say('12 districts, 36 landmarks. Click sets a waypoint, M closes the map.');
  } else if (shot === '4') {
    state.doneByYou = 23; state.doneByVex = 19; state.coins = 914;
    state.carrying = true;
    player.vehicle = vehicles[4];
    player.onFoot = false;
    player.x = landmarks[job.to].x - 430;
    player.y = landmarks[job.to].y + 40;
    player.angle = Math.atan2(landmarks[job.to].y - player.y, landmarks[job.to].x - player.x);
    player.speed = 468;
    vehicles[4].x = player.x; vehicles[4].y = player.y; vehicles[4].angle = player.angle;
    vex.x = player.x - 360; vex.y = player.y - 180; vex.carrying = true;
    say('Match point: one more delivery takes the city 24 to 19.');
  }
})();

requestAnimationFrame(frame);
