// main.js — boot, game loop, posed screenshot scenes, restart.
import { createRace, stepRace, TOTAL_LAPS } from "./race.js";
import { render } from "./render.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { pointAt, SAMPLES } from "./track.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const audio = createAudio();
let race = createRace();
let lastCount = 4;

function placeKart(kart, idx, lane, lap, extra = {}) {
  const p = pointAt(race.circuit, idx, lane);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle + (extra.angle || 0);
  kart.idx = ((idx % SAMPLES) + SAMPLES) % SAMPLES;
  kart.lap = lap; kart.progress = (lap - 1) * SAMPLES + kart.idx;
  kart.vx = Math.cos(kart.angle) * (extra.speed || 0);
  kart.vy = Math.sin(kart.angle) * (extra.speed || 0);
  kart.speed = extra.speed || 0;
  Object.assign(kart, extra.props || {});
}

// Posed scenes for screenshots: real game state, staged mid-action.
function stageShot(name) {
  race.phase = "racing"; race.countdown = 0;
  const k = race.karts;
  if (name === "grid") {
    race.phase = "countdown"; race.countdown = 0.45; race.time = 0; race.camScale = 0.76;
    race.standings = race.karts.slice().sort((a, b) => b.progress - a.progress);
    race.standings.forEach((kart, i) => { kart.place = i + 1; });
    return;
  }
  if (name === "cover") {
    // Mid-pack drift through the east sweeper, lap 2, storm gate closed.
    race.time = 74.6; race.camScale = 0.94;
    placeKart(k[1], 248, -38, 2, { speed: 390 });
    placeKart(k[3], 238, 42, 2, { speed: 385 });
    placeKart(k[0], 219, -8, 2, { speed: 408, angle: 0.34, props: { drifting: true, driftDir: 1, driftCharge: 82, boost: 0.8, item: "gust" } });
    placeKart(k[2], 214, 50, 2, { speed: 378, props: { item: "anchor" } });
    placeKart(k[4], 205, -54, 2, { speed: 372 });
    placeKart(k[5], 192, 24, 2, { speed: 360 });
    placeKart(k[6], 180, -32, 2, { speed: 352 });
    placeKart(k[7], 168, 46, 2, { speed: 344 });
    const anchorAt = pointAt(race.circuit, 260, -18);
    race.hazards.push({ x: anchorAt.x, y: anchorAt.y, owner: 2, age: 2, life: 26 });
  } else if (name === "shortcut") {
    // Player cuts the cracked salt while the gate stands open, lap 1.
    race.time = 41.2;
    const s = race.circuit.shortcut;
    const px = s.ax + (s.bx - s.ax) * 0.42, py = s.ay + (s.by - s.ay) * 0.42;
    const ang = Math.atan2(s.by - s.ay, s.bx - s.ax);
    Object.assign(k[0], { x: px, y: py, angle: ang, lap: 1, item: "gust", boost: 0.9, speed: 452 });
    k[0].vx = Math.cos(ang) * 452; k[0].vy = Math.sin(ang) * 452;
    k[0].idx = s.inIdx + 26; k[0].progress = k[0].idx;
    placeKart(k[1], s.inIdx + 58, -30, 1, { speed: 388 });
    placeKart(k[2], s.inIdx - 8, 36, 1, { speed: 380, props: { item: "anchor" } });
    placeKart(k[3], s.inIdx - 26, -44, 1, { speed: 371 });
    placeKart(k[4], s.inIdx - 44, 18, 1, { speed: 363 });
    placeKart(k[5], s.inIdx - 62, -20, 1, { speed: 355 });
    placeKart(k[6], s.inIdx - 80, 40, 1, { speed: 348 });
    placeKart(k[7], s.inIdx - 98, -38, 1, { speed: 340 });
    race.camScale = 0.92;
    race.hazards.push({ x: s.ax + (s.bx - s.ax) * 0.72, y: s.ay + (s.by - s.ay) * 0.72, owner: 2, age: 2, life: 26 });
  } else if (name === "final") {
    // Final lap, player leading into the finish straight.
    race.time = 128.4; race.camScale = 0.86;
    placeKart(k[0], SAMPLES - 70, -8, TOTAL_LAPS, { speed: 424, props: { item: "mirror", shield: 6, boost: 0.7 } });
    placeKart(k[1], SAMPLES - 96, 38, TOTAL_LAPS, { speed: 402, props: { item: "gust" } });
    placeKart(k[3], SAMPLES - 112, -44, TOTAL_LAPS, { speed: 396 });
    placeKart(k[2], SAMPLES - 134, 20, TOTAL_LAPS, { speed: 388 });
    placeKart(k[4], SAMPLES - 154, -26, TOTAL_LAPS, { speed: 380 });
    placeKart(k[5], SAMPLES - 174, 46, TOTAL_LAPS, { speed: 372 });
    placeKart(k[6], SAMPLES - 196, -40, TOTAL_LAPS, { speed: 364 });
    placeKart(k[7], SAMPLES - 218, 14, TOTAL_LAPS, { speed: 356 });
  }
  race.standings = race.karts.slice().sort((a, b) => b.progress - a.progress);
  race.standings.forEach((kart, i) => { kart.place = i + 1; });
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - prev) / 1000);
  prev = now;
  const controls = input.read();
  if (controls.restart) { race = createRace(); lastCount = 4; }
  if (controls.mute) audio.toggleMute();
  if (controls.throttle || controls.useItem) audio.unlock();
  if (race.phase === "countdown") {
    const n = Math.ceil(race.countdown - 0.6);
    if (n !== lastCount && n >= 0) { audio.count(n === 0); lastCount = n; }
  }
  if (!shot) {
    stepRace(race, controls, dt, {
      onPickup(kart) { if (kart.id === 0) audio.pickup(); },
      onItem(kart) { if (kart.id === 0) audio.use(); },
      onHit(kart) { if (kart.id === 0) audio.hit(); },
    });
  } else {
    // Posed scenes still breathe: smoke, bobbing boxes, flame flicker.
    race.time += dt * 0.12;
    for (const kart of race.karts) {
      kart.smoke = kart.smoke.filter((p) => (p.life -= dt) > 0);
      if (kart.drifting && Math.random() < 0.8) {
        kart.smoke.push({ x: kart.x - Math.cos(kart.angle) * 24, y: kart.y - Math.sin(kart.angle) * 24, r: 8 + Math.random() * 8, life: 0.55 });
      }
    }
  }
  audio.engine(race.karts[0].speed / 590, race.karts[0].boost > 0);
  render(ctx, race, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
