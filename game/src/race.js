// race.js — grid, countdown, laps, positions, gap-to-ahead, finish order.
import { buildCircuit, pointAt, nearestIndex, shortcutDistance, stormGateOpen, SAMPLES, TRACK_WIDTH } from "./track.js";
import { makeKart, driveKart, bumpKarts } from "./karts.js";
import { makeItemBoxes, updateBoxes, updateHazards, useItem } from "./items.js";
import { aiInput } from "./ai.js";

export const TOTAL_LAPS = 3;

export function createRace() {
  const circuit = buildCircuit();
  const karts = [];
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 2), col = i % 2;
    const idx = SAMPLES - 14 - row * 11;
    const p = pointAt(circuit, idx, col === 0 ? -42 : 42);
    const kart = makeKart(i, p.x, p.y, p.angle);
    kart.idx = idx; kart.progress = idx - SAMPLES; kart.lane = col === 0 ? -30 : 30;
    karts.push(kart);
  }
  return {
    circuit, karts, boxes: makeItemBoxes(circuit), hazards: [],
    phase: "countdown", countdown: 3.6, time: 0, banner: "", bannerUntil: 0,
    message: "", messageUntil: 0, standings: karts.slice(), playerDone: false,
  };
}

function updateProgress(race, kart) {
  const near = nearestIndex(race.circuit, kart.x, kart.y, kart.idx);
  let idx = near.idx, dist = near.dist;
  const cut = shortcutDistance(race.circuit, kart.x, kart.y);
  const inCut = cut.dist < race.circuit.shortcut.width / 2 && stormGateOpen(kart.lap);
  if (inCut) {
    const span = (race.circuit.shortcut.outIdx - race.circuit.shortcut.inIdx + SAMPLES) % SAMPLES;
    idx = (race.circuit.shortcut.inIdx + Math.round(cut.t * span)) % SAMPLES;
    dist = cut.dist;
  }
  const prev = kart.idx;
  if (prev > SAMPLES - 90 && idx < 90 && kart.progress > -SAMPLES / 2) {
    kart.lap += 1;
    if (kart.lapStart > 0) {
      const lapTime = race.time - kart.lapStart;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
    }
    kart.lapStart = race.time;
    if (kart.id === 0 && kart.lap <= TOTAL_LAPS) {
      race.banner = kart.lap === TOTAL_LAPS ? "FINAL LAP" : "LAP " + kart.lap + " / " + TOTAL_LAPS;
      race.bannerUntil = race.time + 2.2;
    }
  } else if (prev < 90 && idx > SAMPLES - 90 && kart.lap > 1) {
    kart.lap -= 1;
  }
  kart.idx = idx;
  kart.progress = (kart.lap - 1) * SAMPLES + idx;
  kart.offTrack = dist > TRACK_WIDTH / 2 && !inCut;
  kart.inShortcut = inCut;
  if (!kart.finished && kart.lap > TOTAL_LAPS) {
    kart.finished = true; kart.finishTime = race.time;
    if (kart.id === 0) { race.playerDone = true; race.phase = "finished"; }
  }
}

// The closed storm wall is solid: karts bounce off the sand sheet.
function stormWall(race, kart) {
  if (stormGateOpen(kart.lap)) return;
  const cut = shortcutDistance(race.circuit, kart.x, kart.y);
  if (cut.dist < race.circuit.shortcut.width / 2 && cut.t > 0.04 && cut.t < 0.96) {
    const s = race.circuit.shortcut;
    const side = Math.sign((kart.x - cut.px) * (s.by - s.ay) - (kart.y - cut.py) * (s.bx - s.ax)) || 1;
    const nx = -(s.by - s.ay), ny = (s.bx - s.ax);
    const len = Math.hypot(nx, ny);
    kart.x = cut.px + (nx / len) * side * (race.circuit.shortcut.width / 2 + 4);
    kart.y = cut.py + (ny / len) * side * (race.circuit.shortcut.width / 2 + 4);
    kart.vx *= 0.35; kart.vy *= 0.35;
    if (kart.id === 0) { race.message = "STORM GATE CLOSED — HAIRPIN THIS LAP"; race.messageUntil = race.time + 1.6; }
  }
}

export function stepRace(race, playerInput, dt, hooks = {}) {
  if (race.phase === "countdown") {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.phase = "racing"; race.banner = "GO!"; race.bannerUntil = race.time + 1.1; }
    return;
  }
  if (race.phase === "finished") {
    // Rivals cruise home so the standings settle behind the player.
    for (const kart of race.karts) if (!kart.finished) {
      const input = aiInput(kart, race.circuit, race, dt);
      driveKart(kart, input, dt, kart.offTrack ? "salt" : "road");
      updateProgress(race, kart);
    }
    sortStandings(race);
    return;
  }
  race.time += dt;
  for (const kart of race.karts) {
    if (kart.finished) continue;
    const input = kart.id === 0 ? playerInput : aiInput(kart, race.circuit, race, dt);
    if (input.useItem) { const used = useItem(kart, race.hazards); if (used && hooks.onItem) hooks.onItem(kart, used); }
    if (kart.shield > 0) kart.shield -= dt;
    driveKart(kart, input, dt, kart.offTrack ? "salt" : "road");
    stormWall(race, kart);
    updateProgress(race, kart);
  }
  bumpKarts(race.karts);
  updateBoxes(race.boxes, race.karts, dt, hooks.onPickup);
  updateHazards(race.hazards, race.karts, dt, hooks.onHit);
  sortStandings(race);
}

function sortStandings(race) {
  race.standings = race.karts.slice().sort((a, b) =>
    (b.finished - a.finished) || (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  race.standings.forEach((kart, i) => { kart.place = i + 1; });
}

export function gapAheadMeters(race) {
  const player = race.karts[0];
  if (player.place <= 1) return 0;
  const ahead = race.standings[player.place - 2];
  const samples = Math.max(0, ahead.progress - player.progress);
  return Math.round(samples * (race.circuit.length / SAMPLES) / 9);
}

export function formatTime(sec) {
  if (!sec && sec !== 0) return "--:--.-";
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ":" + s.toFixed(1).padStart(4, "0");
}
