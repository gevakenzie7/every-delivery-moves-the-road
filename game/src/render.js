// Rendering: system-dense frame. Map, character, route, landmarks,
// task, counters and the moved roads all read in one screenshot.
'use strict';

function drawWorld(ctx, state, player, vex, vehicles, walkers, landmarks, deliveries, roads, cam, mouse) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawDistricts(ctx, cam);
  drawRoads(ctx, roads, cam, state);
  drawRoute(ctx, state, player, landmarks, deliveries, cam);
  drawLandmarks(ctx, landmarks, state, deliveries, cam);
  for (const v of vehicles) {
    if (player.vehicle !== v) drawVehicle(ctx, v, cam, false);
  }
  for (const w of walkers) drawWalker(ctx, w, cam);
  drawCourier(ctx, vex.x - cam.x, vex.y - cam.y, vex.angle, '#c1121f', 'VEX', vex.carrying, state.time);
  if (player.onFoot) {
    drawCourier(ctx, player.x - cam.x, player.y - cam.y, player.angle, '#ffb703', 'YOU', state.carrying, player.walkPhase);
  } else {
    drawVehicle(ctx, player.vehicle, cam, true);
    drawNameTag(ctx, player.x - cam.x, player.y - cam.y - 46, 'YOU', '#ffb703');
  }
  drawHud(ctx, state, player, vex, landmarks, deliveries);
  drawMinimap(ctx, state, player, vex, landmarks, deliveries);
  if (state.bigMap) drawBigMap(ctx, state, player, vex, landmarks, deliveries);
  if (state.finished) drawFinishBanner(ctx, state);
}

function drawDistricts(ctx, cam) {
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      const d = DISTRICTS[row * DISTRICT_COLS + col];
      const x = col * DISTRICT_W - cam.x;
      const y = row * DISTRICT_H - cam.y;
      if (x + DISTRICT_W < 0 || y + DISTRICT_H < 0 || x > VIEW_W || y > VIEW_H) continue;
      ctx.fillStyle = d.ground;
      ctx.fillRect(x, y, DISTRICT_W, DISTRICT_H);
      ctx.fillStyle = d.block;
      const rand = seededRandom(1000 + row * 4 + col);
      for (let i = 0; i < 26; i++) {
        const bx = x + 40 + rand() * (DISTRICT_W - 160);
        const by = y + 40 + rand() * (DISTRICT_H - 160);
        const bw = 46 + rand() * 70;
        const bh = 36 + rand() * 56;
        ctx.fillStyle = d.block;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = 'rgba(255,244,200,0.75)';
        for (let wy = by + 8; wy < by + bh - 8; wy += 16) {
          for (let wx = bx + 8; wx < bx + bw - 8; wx += 18) {
            if (rand() > 0.45) ctx.fillRect(wx, wy, 8, 9);
          }
        }
      }
      ctx.fillStyle = d.block;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(d.name.toUpperCase(), x + 26, y + 44);
    }
  }
}

function drawRoads(ctx, roads, cam, state) {
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 34;
  ctx.beginPath();
  for (const x of roads.vertical) { ctx.moveTo(x - cam.x, -cam.y); ctx.lineTo(x - cam.x, WORLD_H - cam.y); }
  for (const y of roads.horizontal) { ctx.moveTo(-cam.x, y - cam.y); ctx.lineTo(WORLD_W - cam.x, y - cam.y); }
  ctx.stroke();
  ctx.strokeStyle = '#f8f4e3';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 22]);
  ctx.beginPath();
  for (const x of roads.vertical) { ctx.moveTo(x - cam.x, -cam.y); ctx.lineTo(x - cam.x, WORLD_H - cam.y); }
  for (const y of roads.horizontal) { ctx.moveTo(-cam.x, y - cam.y); ctx.lineTo(WORLD_W - cam.x, y - cam.y); }
  ctx.stroke();
  ctx.setLineDash([]);
  // Moved road segments: thick amber slab with arrows, impossible to miss.
  for (const s of roads.shifted) {
    ctx.strokeStyle = s.byYou ? '#ffb703' : '#ef476f';
    ctx.lineWidth = 40;
    ctx.beginPath();
    if (s.vertical) {
      ctx.moveTo(s.at + s.shift - cam.x, Math.max(0, -cam.y));
      ctx.lineTo(s.at + s.shift - cam.x, Math.min(VIEW_H, WORLD_H - cam.y));
    } else {
      ctx.moveTo(Math.max(0, -cam.x), s.at + s.shift - cam.y);
      ctx.lineTo(Math.min(VIEW_W, WORLD_W - cam.x), s.at + s.shift - cam.y);
    }
    ctx.stroke();
    ctx.fillStyle = '#17251c';
    ctx.font = 'bold 17px sans-serif';
    const label = 'ROAD MOVED ' + Math.abs(s.shift) + 'm';
    if (s.vertical) ctx.fillText(label, s.at + s.shift - cam.x - 70, 330);
    else ctx.fillText(label, 660, s.at + s.shift - cam.y - 26);
  }
}

function drawRoute(ctx, state, player, landmarks, deliveries, cam) {
  const job = deliveries[state.jobIndex % deliveries.length];
  const target = state.carrying ? landmarks[job.to] : landmarks[job.from];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.setLineDash([4, 16]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(player.x - cam.x, player.y - cam.y);
  const midX = (player.x + target.x) / 2 - cam.x;
  ctx.lineTo(midX, player.y - cam.y);
  ctx.lineTo(midX, target.y - cam.y);
  ctx.lineTo(target.x - cam.x, target.y - cam.y);
  ctx.stroke();
  ctx.setLineDash([]);
  if (state.waypoint) {
    ctx.strokeStyle = '#06d6a0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(state.waypoint.x - cam.x, state.waypoint.y - cam.y, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
  const pulse = 30 + Math.sin(state.time * 5) * 7;
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(target.x - cam.x, target.y - cam.y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  drawNameTag(ctx, target.x - cam.x, target.y - cam.y - 64,
    (state.carrying ? 'DELIVER: ' : 'PICK UP: ') + target.name, '#ffb703');
}

function drawLandmarks(ctx, landmarks, state, deliveries, cam) {
  const job = deliveries[state.jobIndex % deliveries.length];
  for (const lm of landmarks) {
    const x = lm.x - cam.x;
    const y = lm.y - cam.y;
    if (x < -160 || y < -120 || x > VIEW_W + 160 || y > VIEW_H + 120) continue;
    const d = DISTRICTS[lm.district];
    ctx.fillStyle = '#f4f1de';
    ctx.fillRect(x - 30, y - 34, 60, 52);
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.moveTo(x - 38, y - 34);
    ctx.lineTo(x, y - 66 - lm.kind * 8);
    ctx.lineTo(x + 38, y - 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#17251c';
    ctx.fillRect(x - 8, y - 16, 16, 34);
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    const w = ctx.measureText(lm.name).width + 14;
    ctx.fillRect(x - w / 2, y + 22, w, 22);
    ctx.fillStyle = '#17251c';
    ctx.fillText(lm.name, x, y + 38);
    ctx.textAlign = 'left';
    if (lm.id === job.from || lm.id === job.to) {
      ctx.fillStyle = '#ffb703';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('!', x - 4, y - 78 - lm.kind * 8);
    }
  }
}

function drawVehicle(ctx, v, cam, isPlayer) {
  const x = v.x - cam.x;
  const y = v.y - cam.y;
  if (x < -120 || y < -120 || x > VIEW_W + 120 || y > VIEW_H + 120) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(v.angle);
  ctx.fillStyle = '#17251c';
  const L = v.type.len;
  const W = v.type.wid;
  ctx.fillRect(-L / 2 + 4, -W / 2 - 5, 16, 8);
  ctx.fillRect(-L / 2 + 4, W / 2 - 3, 16, 8);
  ctx.fillRect(L / 2 - 20, -W / 2 - 5, 16, 8);
  ctx.fillRect(L / 2 - 20, W / 2 - 3, 16, 8);
  ctx.fillStyle = v.type.color;
  ctx.fillRect(-L / 2, -W / 2, L, W);
  ctx.fillStyle = '#dff6fb';
  ctx.fillRect(L / 8, -W / 2 + 4, L / 4, W - 8);
  ctx.fillStyle = '#17251c';
  ctx.fillRect(-L / 2 + 4, -W / 2 + 4, L / 5, W - 8);
  ctx.restore();
  if (!isPlayer) drawNameTag(ctx, x, y - 34, v.type.name + ' [E]', '#ffffff');
}

function drawCourier(ctx, x, y, angle, color, name, carrying, phase) {
  const bob = Math.sin(phase * 2) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 22, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#17251c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x + Math.sin(phase) * 13, y + 24);
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x - Math.sin(phase) * 13, y + 24);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - 6 + bob, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x + Math.cos(angle) * 5, y - 24 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(x - 12, y - 38 + bob, 24, 8);
  if (carrying) {
    ctx.fillStyle = '#b08968';
    ctx.fillRect(x + 12, y - 18 + bob, 24, 20);
    ctx.strokeStyle = '#7f5539';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 12, y - 18 + bob, 24, 20);
  }
  drawNameTag(ctx, x, y - 58, name, color);
}

function drawWalker(ctx, w, cam) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  if (x < -40 || y < -40 || x > VIEW_W + 40 || y > VIEW_H + 40) return;
  ctx.fillStyle = 'hsl(' + w.hue + ',55%,45%)';
  ctx.beginPath();
  ctx.arc(x, y + Math.sin(w.phase) * 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x, y - 13 + Math.sin(w.phase) * 2, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawNameTag(ctx, x, y, text, color) {
  ctx.font = 'bold 16px sans-serif';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = '#17251c';
  ctx.fillRect(x - w / 2, y - 20, w, 26);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y - 1);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,23,16,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
}

function drawHud(ctx, state, player, vex, landmarks, deliveries) {
  const job = deliveries[state.jobIndex % deliveries.length];
  const target = state.carrying ? landmarks[job.to] : landmarks[job.from];
  const dist = Math.round(Math.hypot(target.x - player.x, target.y - player.y));
  const district = DISTRICTS[districtAt(player.x, player.y)].name;
  const hh = String(Math.floor(state.clock / 60) % 24).padStart(2, '0');
  const mm = String(Math.floor(state.clock % 60)).padStart(2, '0');

  panel(ctx, 14, 12, 560, 118);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('EVERY DELIVERY MOVES THE ROAD', 30, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('UNDER THE RIVAL COURIER', 30, 70);
  ctx.font = '16px sans-serif';
  ctx.fillText('12 districts x 36 landmarks x 48 deliveries, 6 vehicles', 30, 96);
  ctx.fillText('First to 24 deliveries takes the city', 30, 118);

  panel(ctx, 590, 12, 330, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('YOU ' + state.doneByYou + '  :  ' + state.doneByVex + ' VEX', 608, 44);
  ctx.font = '16px sans-serif';
  ctx.fillText('Coins ' + state.coins + '   Roads moved ' + state.roadsMoved, 608, 72);
  ctx.fillText(hh + ':' + mm + '   ' + district, 608, 96);
  const bar = player.onFoot ? player.stamina : player.vehicle.fuel;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(player.onFoot ? 'Stamina' : 'Fuel', 608, 118);
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(680, 106, 220, 13);
  ctx.fillStyle = bar > 25 ? '#06d6a0' : '#ef476f';
  ctx.fillRect(680, 106, 220 * Math.max(0, bar) / 100, 13);

  panel(ctx, 14, VIEW_H - 168, 620, 154);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('TASK ' + (state.doneByYou + state.doneByVex + 1) + ' OF 48: ' +
    (state.carrying ? 'DELIVER' : 'PICK UP') + ' ' + job.parcel.toUpperCase(), 30, VIEW_H - 136);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px sans-serif';
  ctx.fillText(landmarks[job.from].name + '  ->  ' + landmarks[job.to].name, 30, VIEW_H - 110);
  ctx.fillText('Target ' + dist + 'm away   Pay ' + job.pay + ' coins   ' +
    (player.onFoot ? 'On foot' : 'Driving ' + player.vehicle.type.name) +
    '   Speed ' + Math.abs(Math.round(player.speed)), 30, VIEW_H - 84);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#d9ed92';
  ctx.fillText('WASD move/drive   E enter vehicle   Shift sprint/boost   Click waypoint   M map', 30, VIEW_H - 58);
  ctx.fillStyle = '#ffffff';
  if (state.messageTimer > 0) ctx.fillText(state.message, 30, VIEW_H - 30);

  panel(ctx, VIEW_W - 386, VIEW_H - 168, 372, 154);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('DELIVERY LOG', VIEW_W - 368, VIEW_H - 140);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px sans-serif';
  state.log.forEach(function (line, i) {
    ctx.fillText(line.slice(0, 46), VIEW_W - 368, VIEW_H - 114 + i * 22);
  });
}

function drawMinimap(ctx, state, player, vex, landmarks, deliveries) {
  const w = 324;
  const h = 243;
  const x0 = VIEW_W - w - 14;
  const y0 = 12;
  panel(ctx, x0 - 6, y0 - 6, w + 12, h + 34);
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      ctx.fillStyle = DISTRICTS[row * DISTRICT_COLS + col].ground;
      ctx.fillRect(x0 + col * DISTRICT_W * sx, y0 + row * DISTRICT_H * sy,
        DISTRICT_W * sx, DISTRICT_H * sy);
    }
  }
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 2;
  for (const x of roads.vertical) {
    ctx.beginPath(); ctx.moveTo(x0 + x * sx, y0); ctx.lineTo(x0 + x * sx, y0 + h); ctx.stroke();
  }
  for (const y of roads.horizontal) {
    ctx.beginPath(); ctx.moveTo(x0, y0 + y * sy); ctx.lineTo(x0 + w, y0 + y * sy); ctx.stroke();
  }
  const job = deliveries[state.jobIndex % deliveries.length];
  const target = state.carrying ? landmarks[job.to] : landmarks[job.from];
  ctx.strokeStyle = '#ffffff';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(x0 + player.x * sx, y0 + player.y * sy);
  ctx.lineTo(x0 + target.x * sx, y0 + target.y * sy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  for (const lm of landmarks) ctx.fillRect(x0 + lm.x * sx - 2, y0 + lm.y * sy - 2, 4, 4);
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(x0 + target.x * sx, y0 + target.y * sy, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c1121f';
  ctx.beginPath(); ctx.arc(x0 + vex.x * sx, y0 + vex.y * sy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x0 + player.x * sx, y0 + player.y * sy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#17251c';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('MAP: 12 districts, 36 landmarks, route, VEX', x0, y0 + h + 22);
}

function drawBigMap(ctx, state, player, vex, landmarks, deliveries) {
  ctx.fillStyle = '#0d1710';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillRect(90, 60, VIEW_W - 180, VIEW_H - 120);
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 4;
  ctx.strokeRect(90, 60, VIEW_W - 180, VIEW_H - 120);
  const x0 = 130;
  const y0 = 120;
  const w = VIEW_W - 260;
  const h = VIEW_H - 230;
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  for (let row = 0; row < DISTRICT_ROWS; row++) {
    for (let col = 0; col < DISTRICT_COLS; col++) {
      const d = DISTRICTS[row * DISTRICT_COLS + col];
      ctx.fillStyle = d.ground;
      ctx.fillRect(x0 + col * DISTRICT_W * sx, y0 + row * DISTRICT_H * sy,
        DISTRICT_W * sx, DISTRICT_H * sy);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(d.name, x0 + col * DISTRICT_W * sx + 8, y0 + row * DISTRICT_H * sy + 22);
    }
  }
  const job = deliveries[state.jobIndex % deliveries.length];
  const target = state.carrying ? landmarks[job.to] : landmarks[job.from];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(x0 + player.x * sx, y0 + player.y * sy);
  ctx.lineTo(x0 + target.x * sx, y0 + target.y * sy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '12px sans-serif';
  for (const lm of landmarks) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + lm.x * sx, y0 + lm.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(lm.name.split(' ').slice(-2).join(' '), x0 + lm.x * sx + 6, y0 + lm.y * sy + 4);
  }
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(x0 + target.x * sx, y0 + target.y * sy, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c1121f';
  ctx.beginPath(); ctx.arc(x0 + vex.x * sx, y0 + vex.y * sy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('VEX', x0 + vex.x * sx + 12, y0 + vex.y * sy + 5);
  ctx.beginPath(); ctx.arc(x0 + player.x * sx, y0 + player.y * sy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17251c';
  ctx.fillText('YOU', x0 + player.x * sx + 12, y0 + player.y * sy + 5);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('THE WHOLE CITY: 12 DISTRICTS, 36 LANDMARKS, 48 DELIVERIES', x0, 102);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px sans-serif';
  ctx.fillText('Route to ' + target.name + '. Every finished delivery moves a road under the other courier. M to close.', x0, y0 + h + 34);
}

function drawFinishBanner(ctx, state) {
  panel(ctx, VIEW_W / 2 - 360, VIEW_H / 2 - 90, 720, 180);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.doneByYou > state.doneByVex ? 'YOU TAKE THE CITY' : 'VEX TAKES THE CITY',
    VIEW_W / 2, VIEW_H / 2 - 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px sans-serif';
  ctx.fillText(state.doneByYou + ' deliveries to ' + state.doneByVex +
    ', ' + state.coins + ' coins, ' + state.roadsMoved + ' roads moved',
    VIEW_W / 2, VIEW_H / 2 + 34);
  ctx.textAlign = 'left';
}
