// World data for the road-shifting courier open world.
// 12 districts in a 4x3 grid, 36 named landmarks (3 per district),
// 48 chained deliveries, 6 drivable vehicles, one rival courier.
'use strict';

const WORLD_W = 4800;
const WORLD_H = 3600;
const DISTRICT_COLS = 4;
const DISTRICT_ROWS = 3;
const DISTRICT_W = WORLD_W / DISTRICT_COLS;
const DISTRICT_H = WORLD_H / DISTRICT_ROWS;

const DISTRICTS = [
  { name: 'Harborlight', ground: '#3f7d5a', block: '#35694c', accent: '#f2c14e' },
  { name: 'Old Market', ground: '#8a7a4a', block: '#75653c', accent: '#e4572e' },
  { name: 'Pine Heights', ground: '#2e6b46', block: '#265a3a', accent: '#a7d46f' },
  { name: 'Glassworks', ground: '#5d7d8a', block: '#4d6a76', accent: '#9fd8e8' },
  { name: 'Riverside', ground: '#4a8a7d', block: '#3d7568', accent: '#ffd166' },
  { name: 'Lantern Row', ground: '#7d5a6b', block: '#694b5a', accent: '#ffb4a2' },
  { name: 'Foundry Flats', ground: '#8a5a44', block: '#754b38', accent: '#f4a261' },
  { name: 'Botanic Quarter', ground: '#4f8a4a', block: '#42753e', accent: '#d9ed92' },
  { name: 'Station Yards', ground: '#6b6f7d', block: '#595d69', accent: '#e9c46a' },
  { name: 'Cliffside', ground: '#7d8a5a', block: '#69754c', accent: '#fefae0' },
  { name: 'Night Bazaar', ground: '#5a4a7d', block: '#4b3e69', accent: '#f72585' },
  { name: 'Summit Farms', ground: '#6b9a44', block: '#5a8239', accent: '#ffe66d' },
];

// Three landmarks per district: a tall one, a civic one, a food one.
const LANDMARK_KINDS = [
  ['Lighthouse', 'Clock Tower', 'Water Tower', 'Glass Spire'],
  ['Guild Hall', 'Post Office', 'Train Depot', 'Library'],
  ['Noodle Cart', 'Bakery', 'Tea House', 'Fish Stall'],
];

function seededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildLandmarks() {
  const rand = seededRandom(20261224);
  const landmarks = [];
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      const d = row * DISTRICT_COLS + col;
      for (let k = 0; k < 3; k++) {
        const x = col * DISTRICT_W + 240 + rand() * (DISTRICT_W - 480);
        const y = row * DISTRICT_H + 220 + rand() * (DISTRICT_H - 440);
        landmarks.push({
          id: landmarks.length,
          district: d,
          kind: k,
          name: DISTRICTS[d].name + ' ' + LANDMARK_KINDS[k][d % 4],
          x: Math.round(x),
          y: Math.round(y),
        });
      }
    }
  }
  return landmarks;
}

// The delivery chain: 48 jobs, each pickup and drop-off in different
// districts so every job crosses the world on foot or by vehicle.
function buildDeliveries(landmarks) {
  const rand = seededRandom(48151623);
  const jobs = [];
  for (let i = 0; i < 48; i++) {
    let from = Math.floor(rand() * landmarks.length);
    let to = Math.floor(rand() * landmarks.length);
    while (landmarks[to].district === landmarks[from].district) {
      to = Math.floor(rand() * landmarks.length);
    }
    const dist = Math.hypot(landmarks[to].x - landmarks[from].x,
      landmarks[to].y - landmarks[from].y);
    jobs.push({
      id: i + 1,
      from: from,
      to: to,
      pay: 12 + Math.round(dist / 90),
      parcel: ['brass gears', 'hot soup', 'wedding cake', 'live eels',
        'glass lenses', 'love letters', 'clock springs', 'seed sacks'][i % 8],
    });
  }
  return jobs;
}

const VEHICLE_TYPES = [
  { name: 'Cargo Trike', speed: 330, color: '#e4572e', len: 44, wid: 26 },
  { name: 'Harbor Scooter', speed: 430, color: '#2a9d8f', len: 40, wid: 20 },
  { name: 'Market Van', speed: 390, color: '#e9c46a', len: 62, wid: 30 },
  { name: 'Foundry Truck', speed: 350, color: '#9b5de5', len: 72, wid: 34 },
  { name: 'Summit Buggy', speed: 480, color: '#f15bb5', len: 48, wid: 28 },
  { name: 'Night Taxi', speed: 520, color: '#fee440', len: 56, wid: 28 },
];

function buildVehicles(landmarks) {
  const spots = [1, 7, 13, 20, 28, 34];
  return spots.map(function (lm, i) {
    return {
      id: i,
      type: VEHICLE_TYPES[i],
      x: landmarks[lm].x + 90,
      y: landmarks[lm].y + 60,
      angle: i * 1.1,
      fuel: 100,
    };
  });
}

// Roads run on the district borders plus one cross road per district.
// A "shifted road" is the core mechanic: finishing a delivery slides
// one road segment sideways, and the rival courier's route, which is
// glued to the roads, slides with it, away from the next pickup.
function buildRoads() {
  const vertical = [];
  const horizontal = [];
  for (let c = 0; c <= DISTRICT_COLS; c++) vertical.push(c * DISTRICT_W);
  for (let r = 0; r <= DISTRICT_ROWS; r++) horizontal.push(r * DISTRICT_H);
  return { vertical: vertical, horizontal: horizontal, shifted: [] };
}

function districtAt(x, y) {
  const col = Math.min(DISTRICT_COLS - 1, Math.max(0, Math.floor(x / DISTRICT_W)));
  const row = Math.min(DISTRICT_ROWS - 1, Math.max(0, Math.floor(y / DISTRICT_H)));
  return row * DISTRICT_COLS + col;
}
