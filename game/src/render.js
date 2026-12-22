// render.js — saltflat sunset scene, karts, items, HUD, minimap, standings.
import { TRACK_WIDTH, stormGateOpen, SAMPLES } from "./track.js";
import { ITEM_INFO } from "./items.js";
import { TOTAL_LAPS, gapAheadMeters, formatTime } from "./race.js";

const W = 1280, H = 720;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function seeded(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function drawSalt(ctx, cam) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#f7d9b0"); grad.addColorStop(0.45, "#f3e3c2"); grad.addColorStop(1, "#e8d3ac");
  ctx.fillStyle = grad; ctx.fillRect(-520, -380, W + 1040, H + 760);
  // Cracked salt polygons, fixed in world space.
  ctx.strokeStyle = "rgba(160,120,80,0.42)"; ctx.lineWidth = 2;
  const cell = 124;
  const x0 = Math.floor((cam.x - W * 0.78) / cell), x1 = Math.floor((cam.x + W * 0.78) / cell);
  const y0 = Math.floor((cam.y - H * 0.78) / cell), y1 = Math.floor((cam.y + H * 0.78) / cell);
  for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) {
    const cx = gx * cell + seeded(gx * 31 + gy) * 70, cy = gy * cell + seeded(gy * 57 + gx) * 70;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + seeded(gx + gy * 9 + k) * 0.5;
      const r = cell * (0.34 + seeded(k * 13 + gx - gy) * 0.16);
      const px = cx + Math.cos(a) * r - cam.x + W / 2, py = cy + Math.sin(a) * r * 0.82 - cam.y + H / 2;
      k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
  }
  // Salt crystals and pebbles scattered in world space.
  for (let i = 0; i < 130; i++) {
    const wx = seeded(i * 3 + 1) * 2600 - 100, wy = seeded(i * 7 + 2) * 1600 - 100;
    const x = wx - cam.x + W / 2, y = wy - cam.y + H / 2;
    if (x < -320 || x > W + 320 || y < -260 || y > H + 260) continue;
    const r = 3 + seeded(i * 11) * 7;
    ctx.fillStyle = i % 3 ? "rgba(255,252,244,0.85)" : "rgba(176,128,84,0.7)";
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.7); ctx.lineTo(x - r, y + r * 0.7); ctx.closePath(); ctx.fill();
  }
}

function ribbon(ctx, circuit, cam, width, style, offset = 0) {
  ctx.beginPath();
  const s = circuit.samples;
  for (let i = 0; i <= SAMPLES; i++) {
    const p = s[i % SAMPLES];
    const x = p.x + p.nx * (width / 2 + offset) - cam.x + W / 2;
    const y = p.y + p.ny * (width / 2 + offset) - cam.y + H / 2;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  for (let i = SAMPLES; i >= 0; i--) {
    const p = s[i % SAMPLES];
    ctx.lineTo(p.x - p.nx * (width / 2 - offset) - cam.x + W / 2, p.y - p.ny * (width / 2 - offset) - cam.y + H / 2);
  }
  ctx.closePath(); ctx.fillStyle = style; ctx.fill();
}

function drawTrack(ctx, race, cam) {
  const c = race.circuit;
  ribbon(ctx, c, cam, TRACK_WIDTH + 34, "#c94f43");
  ribbon(ctx, c, cam, TRACK_WIDTH + 20, "#f6ead2");
  ribbon(ctx, c, cam, TRACK_WIDTH, "#33364a");
  ribbon(ctx, c, cam, TRACK_WIDTH - 14, "#3d4059");
  // Red-white kerb ticks.
  for (let i = 0; i < SAMPLES; i += 9) {
    const p = c.samples[i];
    ctx.fillStyle = (i / 9) % 2 ? "#e63b2e" : "#fff7e8";
    for (const side of [-1, 1]) {
      const x = p.x + p.nx * side * (TRACK_WIDTH / 2 + 8) - cam.x + W / 2;
      const y = p.y + p.ny * side * (TRACK_WIDTH / 2 + 8) - cam.y + H / 2;
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle); ctx.fillRect(-13, -6, 26, 12); ctx.restore();
    }
  }
  // Centre dashes.
  ctx.fillStyle = "rgba(255,244,214,0.75)";
  for (let i = 0; i < SAMPLES; i += 14) {
    const p = c.samples[i];
    const x = p.x - cam.x + W / 2, y = p.y - cam.y + H / 2;
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle); ctx.fillRect(-11, -3, 22, 6); ctx.restore();
  }
  drawShortcut(ctx, race, cam);
  drawFinishLine(ctx, race, cam);
}

function drawShortcut(ctx, race, cam) {
  const s = race.circuit.shortcut;
  const open = stormGateOpen(race.karts[0].lap);
  const ax = s.ax - cam.x + W / 2, ay = s.ay - cam.y + H / 2;
  const bx = s.bx - cam.x + W / 2, by = s.by - cam.y + H / 2;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = open ? "#d9b77c" : "#b08a5e"; ctx.lineWidth = s.width + 16;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = open ? "#e9cf9a" : "#c4a06e"; ctx.lineWidth = s.width;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  // Cracks across the shortcut salt.
  ctx.strokeStyle = "rgba(120,80,45,0.65)"; ctx.lineWidth = 3;
  for (let i = 1; i < 9; i++) {
    const t = i / 9, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    const a = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 44, y - Math.sin(a) * 44);
    ctx.lineTo(x + (seeded(i * 7) - 0.5) * 30, y + (seeded(i * 11) - 0.5) * 30);
    ctx.lineTo(x + Math.cos(a) * 44, y + Math.sin(a) * 44);
    ctx.stroke();
  }
  // Gate posts + label at the entry.
  const a = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
  for (const side of [-1, 1]) {
    const x = ax + Math.cos(a) * side * (s.width / 2 + 8), y = ay + Math.sin(a) * side * (s.width / 2 + 8);
    ctx.fillStyle = open ? "#1faa59" : "#e63b2e";
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 15px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(open ? "›" : "×", x, y + 1);
  }
  ctx.font = "900 21px system-ui"; ctx.textAlign = "center";
  ctx.lineWidth = 5; ctx.strokeStyle = "rgba(40,20,10,0.75)";
  const label = open ? "SHORTCUT OPEN" : "STORM GATE CLOSED";
  ctx.strokeText(label, ax - 118, ay + 44); ctx.fillStyle = open ? "#b8ffd2" : "#ffd2c2"; ctx.fillText(label, ax - 118, ay + 44);
  if (!open) {
    // The sand-storm wall sealing the corridor.
    for (let i = 0; i < 46; i++) {
      const t = 0.06 + seeded(i * 3) * 0.88;
      const x = ax + (bx - ax) * t + (seeded(i * 5) - 0.5) * 90;
      const y = ay + (by - ay) * t + (seeded(i * 9) - 0.5) * 90;
      const r = 26 + seeded(i * 13) * 44;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, "rgba(214,150,84,0.75)"); g.addColorStop(1, "rgba(214,150,84,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawFinishLine(ctx, race, cam) {
  const p = race.circuit.samples[0];
  const x = p.x - cam.x + W / 2, y = p.y - cam.y + H / 2;
  ctx.save(); ctx.translate(x, y); ctx.rotate(p.angle);
  const rows = 8, cols = 3, cellW = TRACK_WIDTH / rows;
  for (let r = 0; r < rows; r++) for (let cix = 0; cix < cols; cix++) {
    ctx.fillStyle = (r + cix) % 2 ? "#15161f" : "#ffffff";
    ctx.fillRect(-16 + cix * 11, -TRACK_WIDTH / 2 + r * cellW, 11, cellW);
  }
  ctx.restore();
  ctx.font = "900 20px system-ui"; ctx.textAlign = "center";
  ctx.lineWidth = 5; ctx.strokeStyle = "rgba(20,16,40,0.8)";
  ctx.strokeText("FINISH", x, y - TRACK_WIDTH / 2 - 18);
  ctx.fillStyle = "#ffffff"; ctx.fillText("FINISH", x, y - TRACK_WIDTH / 2 - 18);
}

function drawItemBox(ctx, box, cam, time) {
  if (!box.active) return;
  const x = box.x - cam.x + W / 2, y = box.y - cam.y + H / 2 + Math.sin(time * 3 + box.bob) * 4;
  if (x < -50 || x > W + 50 || y < -50 || y > H + 50) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(time * 2 + box.bob) * 0.16);
  ctx.fillStyle = "rgba(20,16,40,0.35)"; ctx.beginPath(); ctx.ellipse(0, 24, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(-22, -22, 22, 22);
  g.addColorStop(0, "#7df3ff"); g.addColorStop(0.55, "#2e9bff"); g.addColorStop(1, "#7a4dff");
  rr(ctx, -23, -23, 46, 46, 9); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = "#ffffff"; ctx.stroke();
  ctx.fillStyle = "#ffffff"; ctx.font = "900 30px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", 0, 2);
  ctx.restore();
}

function drawAnchor(ctx, h, cam) {
  const x = h.x - cam.x + W / 2, y = h.y - cam.y + H / 2;
  if (x < -50 || x > W + 50 || y < -50 || y > H + 50) return;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = "rgba(230,59,46,0.28)"; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#e63b2e"; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = "#2b2e3d"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 16); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -25, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(20, -8); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 2, 19, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.restore();
}

function drawKart(ctx, kart, cam, time) {
  const x = kart.x - cam.x + W / 2, y = kart.y - cam.y + H / 2;
  if (x < -90 || x > W + 90 || y < -90 || y > H + 90) return;
  for (const p of kart.smoke) {
    ctx.fillStyle = "rgba(240,235,225," + (p.life * 0.75) + ")";
    ctx.beginPath(); ctx.arc(p.x - cam.x + W / 2, p.y - cam.y + H / 2, p.r + (0.55 - p.life) * 26, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = "rgba(30,18,40,0.4)"; ctx.beginPath(); ctx.ellipse(4, 14, 34, 13, 0, 0, Math.PI * 2); ctx.fill();
  if (kart.shield > 0) {
    ctx.strokeStyle = "rgba(201,184,255,0.9)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 46 + Math.sin(time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.rotate(kart.angle);
  if (kart.flames > 0 || kart.boost > 0) {
    for (const side of [-11, 11]) {
      const len = 34 + Math.sin(time * 40 + side) * 10;
      const g = ctx.createLinearGradient(-26, side, -26 - len, side);
      g.addColorStop(0, "#bffbff"); g.addColorStop(0.4, "#2e9bff"); g.addColorStop(1, "rgba(46,155,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-24, side - 7); ctx.lineTo(-24 - len, side); ctx.lineTo(-24, side + 7); ctx.closePath(); ctx.fill();
    }
  }
  // Wheels
  ctx.fillStyle = "#17181f";
  for (const [wx, wy] of [[16, -21], [16, 21], [-17, -22], [-17, 22]]) { rr(ctx, wx - 10, wy - 7, 20, 14, 5); ctx.fill(); }
  // Body
  const body = ctx.createLinearGradient(-26, 0, 30, 0);
  body.addColorStop(0, kart.color); body.addColorStop(1, kart.trim === "#ffffff" ? kart.color : kart.color);
  rr(ctx, -27, -19, 58, 38, 13); ctx.fillStyle = body; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(15,12,30,0.65)"; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, -12); ctx.lineTo(42, 0); ctx.lineTo(30, 12); ctx.closePath();
  ctx.fillStyle = kart.trim; ctx.fill(); ctx.stroke();
  rr(ctx, -27, -19, 15, 38, 7); ctx.fillStyle = kart.trim; ctx.fill();
  // Seat + driver helmet
  ctx.fillStyle = "#22242f"; rr(ctx, -14, -13, 24, 26, 8); ctx.fill();
  ctx.beginPath(); ctx.arc(-2, 0, 12.5, 0, Math.PI * 2); ctx.fillStyle = kart.suit; ctx.fill();
  ctx.beginPath(); ctx.arc(1, 0, 8.5, -1.15, 1.15); ctx.lineTo(1, 0); ctx.closePath();
  ctx.fillStyle = "#bfeaff"; ctx.fill();
  ctx.fillStyle = kart.trim; ctx.fillRect(-12, -3, 17, 6);
  ctx.restore();
  // Name plate
  ctx.font = "800 13px system-ui"; ctx.textAlign = "center";
  const label = kart.id === 0 ? "▼ YOU" : kart.name;
  const w = ctx.measureText(label).width + 14;
  rr(ctx, x - w / 2, y - 58, w, 20, 10);
  ctx.fillStyle = kart.id === 0 ? "#ff2e88" : "rgba(20,16,40,0.72)"; ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.textBaseline = "middle"; ctx.fillText(label, x, y - 47);
  if (kart.item) {
    ctx.beginPath(); ctx.arc(x + w / 2 + 4, y - 48, 11, 0, Math.PI * 2);
    ctx.fillStyle = ITEM_INFO[kart.item].color; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = "#fff"; ctx.stroke();
    ctx.fillStyle = "#14142a"; ctx.font = "900 12px system-ui";
    ctx.fillText(ITEM_INFO[kart.item].label[0], x + w / 2 + 4, y - 47);
  }
}

function drawMinimap(ctx, race) {
  const mx = 26, my = H - 196, mw = 252, mh = 168;
  rr(ctx, mx, my, mw, mh, 14); ctx.fillStyle = "rgba(18,14,38,0.78)"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.stroke();
  const sx = (x) => mx + 14 + (x / race.circuit.worldW) * (mw - 28);
  const sy = (y) => my + 12 + (y / race.circuit.worldH) * (mh - 24);
  ctx.beginPath();
  race.circuit.samples.forEach((p, i) => i === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.strokeStyle = "#f6ead2"; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = "#3d4059"; ctx.lineWidth = 4; ctx.stroke();
  const s = race.circuit.shortcut;
  ctx.beginPath(); ctx.moveTo(sx(s.ax), sy(s.ay)); ctx.lineTo(sx(s.bx), sy(s.by));
  ctx.strokeStyle = stormGateOpen(race.karts[0].lap) ? "#39e07a" : "#e63b2e"; ctx.lineWidth = 3.5; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
  for (const kart of race.karts) {
    ctx.beginPath(); ctx.arc(sx(kart.x), sy(kart.y), kart.id === 0 ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = kart.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
  }
  ctx.fillStyle = "#fff"; ctx.font = "800 12px system-ui"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.fillText("SALTFLAT CIRCUIT", mx + 14, my + 22);
}

function drawHud(ctx, race) {
  const player = race.karts[0];
  // Top bar: position, lap, item, timer — the stakes in one glance.
  rr(ctx, 22, 18, 700, 74, 16); ctx.fillStyle = "rgba(18,14,38,0.86)"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.stroke();
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.fillStyle = "#ffe14d"; ctx.font = "900 44px system-ui";
  ctx.fillText("POS " + player.place + "/8", 42, 56);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 34px system-ui";
  ctx.fillText("LAP " + Math.min(player.lap, TOTAL_LAPS) + "/" + TOTAL_LAPS, 268, 56);
  const item = player.item ? ITEM_INFO[player.item] : null;
  rr(ctx, 442, 30, 158, 50, 12);
  ctx.fillStyle = item ? item.color : "rgba(255,255,255,0.14)"; ctx.fill();
  ctx.fillStyle = item ? "#14142a" : "rgba(255,255,255,0.65)"; ctx.font = "900 24px system-ui"; ctx.textAlign = "center";
  ctx.fillText(item ? item.label : "NO ITEM", 521, 56);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 27px system-ui"; ctx.textAlign = "right";
  ctx.fillText(formatTime(race.time), 706, 56);
  // Gap-to-ahead bar.
  const gap = gapAheadMeters(race);
  rr(ctx, 22, 104, 430, 44, 12); ctx.fillStyle = "rgba(18,14,38,0.78)"; ctx.fill();
  ctx.textAlign = "left"; ctx.font = "800 19px system-ui"; ctx.fillStyle = "#ffffff";
  ctx.fillText(player.place === 1 ? "LEADING — FINISH FIRST" : "GAP TO P" + (player.place - 1) + ": " + gap + " m", 38, 127);
  const fill = player.place === 1 ? 1 : Math.max(0.04, 1 - gap / 180);
  rr(ctx, 288, 116, 148, 20, 10); ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
  rr(ctx, 288, 116, 148 * fill, 20, 10); ctx.fillStyle = player.place === 1 ? "#39e07a" : "#ffb020"; ctx.fill();
  // Storm gate state.
  const open = stormGateOpen(player.lap);
  rr(ctx, 466, 104, 256, 44, 12); ctx.fillStyle = open ? "rgba(16,92,52,0.88)" : "rgba(122,32,22,0.9)"; ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "900 19px system-ui"; ctx.textAlign = "center";
  ctx.fillText(open ? "SHORTCUT OPEN" : "STORM GATE CLOSED", 594, 127);
  // Speed + drift charge.
  rr(ctx, W - 322, H - 92, 294, 64, 14); ctx.fillStyle = "rgba(18,14,38,0.82)"; ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "900 27px system-ui"; ctx.textAlign = "right";
  ctx.fillText(Math.round(player.speed * 0.42) + " km/h", W - 44, H - 58);
  ctx.textAlign = "left"; ctx.font = "800 13px system-ui"; ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText(player.boost > 0 ? "BOOST!" : player.drifting ? "DRIFT CHARGE" : "DRIFT = BOOST", W - 304, H - 74);
  rr(ctx, W - 304, H - 62, 92, 14, 7); ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fill();
  const charge = player.boost > 0 ? 1 : player.driftCharge / 100;
  if (charge > 0) { rr(ctx, W - 304, H - 62, 92 * charge, 14, 7); ctx.fillStyle = "#2e9bff"; ctx.fill(); }
  // Position strip.
  const sx = W - 86, sy = 118;
  rr(ctx, sx - 8, sy - 12, 72, 8 * 46 + 22, 14); ctx.fillStyle = "rgba(18,14,38,0.78)"; ctx.fill();
  race.standings.forEach((kart, i) => {
    const y = sy + i * 46;
    ctx.beginPath(); ctx.arc(sx + 20, y + 12, 14, 0, Math.PI * 2);
    ctx.fillStyle = kart.color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = kart.id === 0 ? "#ffffff" : "rgba(255,255,255,0.4)"; ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.font = "900 17px system-ui"; ctx.textAlign = "left";
    ctx.fillText(String(i + 1), sx + 42, y + 13);
  });
  // Title ribbon.
  ctx.textAlign = "right"; ctx.font = "900 25px system-ui";
  ctx.lineWidth = 6; ctx.strokeStyle = "rgba(24,12,44,0.75)";
  ctx.strokeText("SALTFLAT KARTS", W - 28, 44);
  ctx.fillStyle = "#ffffff"; ctx.fillText("SALTFLAT KARTS", W - 28, 44);
  ctx.font = "800 15px system-ui"; ctx.fillStyle = "#ffe14d";
  ctx.strokeText("8 KARTS · 3 LAPS · ONE STORM", W - 28, 70);
  ctx.fillText("8 KARTS · 3 LAPS · ONE STORM", W - 28, 70);
  // Controls line.
  ctx.textAlign = "center"; ctx.font = "700 15px system-ui";
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(24,12,44,0.65)";
  const controls = "WASD drive · SHIFT drift for boost · E / click item · R restart · M mute";
  ctx.strokeText(controls, W / 2, H - 20); ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fillText(controls, W / 2, H - 20);
}

function drawOverlays(ctx, race) {
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (race.phase === "countdown") {
    const n = Math.ceil(race.countdown - 0.6);
    const text = race.countdown > 0.6 ? String(Math.max(1, n)) : "GO!";
    ctx.font = "900 104px system-ui"; ctx.lineWidth = 14; ctx.strokeStyle = "rgba(18,14,38,0.85)";
    ctx.strokeText(text, 318, 262);
    ctx.fillStyle = text === "GO!" ? "#39e07a" : "#ffe14d"; ctx.fillText(text, 318, 262);
    ctx.font = "900 27px system-ui"; ctx.lineWidth = 7;
    ctx.strokeText("8 KARTS ON THE GRID — FIRST ACROSS THE LINE WINS", W / 2, H - 118);
    ctx.fillStyle = "#ffffff"; ctx.fillText("8 KARTS ON THE GRID — FIRST ACROSS THE LINE WINS", W / 2, H - 118);
  } else if (race.banner && race.time < race.bannerUntil) {
    ctx.font = "900 52px system-ui";
    const bw = ctx.measureText(race.banner).width + 56;
    rr(ctx, W / 2 - bw / 2, 176, bw, 68, 18); ctx.fillStyle = "rgba(18,14,38,0.82)"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffe14d"; ctx.stroke();
    ctx.fillStyle = race.banner === "GO!" ? "#39e07a" : "#ffe14d"; ctx.fillText(race.banner, W / 2, 211);
  }
  if (race.message && race.time < race.messageUntil) {
    rr(ctx, W / 2 - 320, 168, 640, 46, 13); ctx.fillStyle = "rgba(122,32,22,0.92)"; ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "900 21px system-ui"; ctx.fillText(race.message, W / 2, 192);
  }
  if (race.phase === "finished") {
    const player = race.karts[0];
    rr(ctx, W / 2 - 330, 128, 660, 452, 22); ctx.fillStyle = "rgba(16,12,36,0.94)"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffe14d"; ctx.stroke();
    ctx.fillStyle = "#ffe14d"; ctx.font = "900 52px system-ui";
    ctx.fillText(player.place === 1 ? "YOU WIN!" : "FINISHED P" + player.place, W / 2, 182);
    ctx.fillStyle = "#ffffff"; ctx.font = "800 21px system-ui";
    ctx.fillText("TIME " + formatTime(player.finishTime) + "   ·   BEST LAP " + formatTime(player.bestLap || 0), W / 2, 228);
    race.standings.forEach((kart, i) => {
      const y = 272 + i * 36;
      ctx.beginPath(); ctx.arc(W / 2 - 250, y, 12, 0, Math.PI * 2); ctx.fillStyle = kart.color; ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = "left"; ctx.font = "800 21px system-ui"; ctx.fillStyle = kart.id === 0 ? "#ffe14d" : "#ffffff";
      ctx.fillText((i + 1) + ".  " + kart.name, W / 2 - 222, y);
      ctx.textAlign = "right";
      ctx.fillText(kart.finished ? formatTime(kart.finishTime) : "LAP " + Math.min(kart.lap, TOTAL_LAPS) + "/" + TOTAL_LAPS, W / 2 + 258, y);
      ctx.textAlign = "center";
    });
    ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "800 19px system-ui";
    ctx.fillText("Press R to race again", W / 2, 552);
  }
}

export function render(ctx, race, time) {
  const player = race.karts[0];
  const lookX = Math.cos(player.angle) * Math.min(120, player.speed * 0.22);
  const lookY = Math.sin(player.angle) * Math.min(90, player.speed * 0.16);
  const cam = { x: player.x + lookX, y: player.y + lookY };
  const scale = race.camScale || 1;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(scale, scale); ctx.translate(-W / 2, -H / 2);
  drawSalt(ctx, cam);
  drawTrack(ctx, race, cam);
  for (const box of race.boxes) drawItemBox(ctx, box, cam, time);
  for (const h of race.hazards) drawAnchor(ctx, h, cam);
  const order = race.karts.slice().sort((a, b) => a.y - b.y);
  for (const kart of order) drawKart(ctx, kart, cam, time);
  // Speed lines while boosting.
  if (player.boost > 0) {
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const y = seeded(i * 17 + Math.floor(time * 9)) * H;
      const x = seeded(i * 23 + Math.floor(time * 9)) * W;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(player.angle) * 90, y - Math.sin(player.angle) * 90); ctx.stroke();
    }
  }
  ctx.restore();
  drawMinimap(ctx, race);
  drawHud(ctx, race);
  drawOverlays(ctx, race);
}
