// ai.js — rival drivers: racing lines, shortcut judgement, item timing.
import { pointAt, stormGateOpen, SAMPLES } from "./track.js";

function angleGap(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Each rival holds its own lane, drifts the hairpins, and takes the cracked
// shortcut only while the storm gate stands open.
export function aiInput(kart, circuit, race, dt) {
  const player = race.karts[0];
  const behind = player.progress - kart.progress;
  const rubber = Math.max(-0.055, Math.min(0.075, behind / 2600));
  const look = 26 + kart.speed / 13;
  let target;
  const cut = circuit.shortcut;
  const nearCut = Math.abs(((kart.idx - cut.inIdx + SAMPLES * 1.5) % SAMPLES) - SAMPLES / 2) > SAMPLES / 2 - 90;
  const wantsCut = stormGateOpen(kart.lap) && kart.id % 3 !== 0;
  if (wantsCut && nearCut && kart.idx < cut.outIdx) {
    const t = Math.min(1, Math.max(0, (kart.idx - cut.inIdx + 90) / 150));
    target = { x: cut.ax + (cut.bx - cut.ax) * Math.min(1, t + 0.35), y: cut.ay + (cut.by - cut.ay) * Math.min(1, t + 0.35) };
  } else {
    const lane = Math.sin(race.time * 0.35 + kart.wobble) * 34 + kart.lane;
    target = pointAt(circuit, kart.idx + look, lane);
  }
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const gap = angleGap(desired, kart.angle);
  const steer = Math.max(-1, Math.min(1, gap * 2.4));
  const sharp = Math.abs(gap) > 0.62 && kart.speed > 265;
  kart.itemTimer = (kart.itemTimer || 2 + kart.id) - dt;
  let useItem = false;
  if (kart.item && kart.itemTimer <= 0) { useItem = true; kart.itemTimer = 3.5 + (kart.id % 4); }
  return {
    steer,
    throttle: kart.speed < 430 * kart.skill * (1 + rubber) && Math.abs(gap) < 1.25,
    brake: Math.abs(gap) > 1.05 && kart.speed > 300,
    drift: sharp && Math.abs(steer) > 0.45,
    useItem,
  };
}
