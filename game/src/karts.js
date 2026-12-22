// karts.js — kart bodies, arcade physics, drift charge and boost.
export const RACERS = [
  { name: "YOU", color: "#ff2e88", trim: "#ffe14d", suit: "#7a103f" },
  { name: "PICO", color: "#22c7ff", trim: "#ffffff", suit: "#0b4a63" },
  { name: "JUNO", color: "#ffb020", trim: "#3a2400", suit: "#7a4a00" },
  { name: "MIRA", color: "#39e07a", trim: "#06351a", suit: "#0d5c30" },
  { name: "OTTO", color: "#9b6bff", trim: "#ffffff", suit: "#3d1f7a" },
  { name: "SABLE", color: "#f4f1e6", trim: "#22242c", suit: "#555a66" },
  { name: "RUE", color: "#ff6a3d", trim: "#fff3e0", suit: "#7a2c10" },
  { name: "NIX", color: "#2ee6c8", trim: "#063b33", suit: "#0b5c4f" },
];

export function makeKart(i, x, y, angle) {
  return {
    id: i, name: RACERS[i].name, color: RACERS[i].color, trim: RACERS[i].trim, suit: RACERS[i].suit,
    x, y, angle, vx: 0, vy: 0, speed: 0,
    idx: 0, lap: 1, progress: 0, finished: false, finishTime: 0,
    item: null, shield: 0, boost: 0, spin: 0, spinDir: 1,
    drifting: false, driftCharge: 0, driftDir: 0, offTrack: false,
    lane: 0, skill: 0.92 + ((i * 37) % 10) / 90, wobble: i * 1.7,
    smoke: [], flames: 0, place: i + 1, bestLap: 0, lapStart: 0,
  };
}

const MAX_SPEED = 430;
const BOOST_SPEED = 590;

export function driveKart(kart, input, dt, surface) {
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += kart.spinDir * (Math.PI * 2 / 0.9) * dt; // exactly one full turn
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    kart.speed = Math.hypot(kart.vx, kart.vy);
    return;
  }
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const forward = kart.vx * fx + kart.vy * fy;
  const steer = input.steer || 0;
  const wantDrift = input.drift && Math.abs(steer) > 0.1 && forward > 190;
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!input.drift || forward < 120) {
      if (kart.driftCharge > 34) kart.boost = Math.max(kart.boost, 0.45 + kart.driftCharge / 130);
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(100, kart.driftCharge + dt * 62);
      kart.angle += kart.driftDir * 2.05 * dt * (0.55 + Math.abs(steer) * 0.6);
      if (Math.random() < 0.75) kart.smoke.push({ x: kart.x - fx * 22, y: kart.y - fy * 22, r: 7 + Math.random() * 8, life: 0.55 });
    }
  } else if (steer !== 0) {
    const gripTurn = 2.35 * Math.min(1, Math.abs(forward) / 240 + 0.25);
    kart.angle += steer * gripTurn * dt * (forward < -10 ? -1 : 1);
  }
  const cap = (kart.boost > 0 ? BOOST_SPEED : MAX_SPEED) * (surface === "salt" ? 0.52 : 1);
  if (kart.boost > 0) { kart.boost -= dt; kart.flames = 1; } else kart.flames = Math.max(0, kart.flames - dt * 5);
  let accel = 0;
  if (input.throttle) accel += 355;
  if (input.brake) accel += forward > 30 ? -520 : -190;
  if (kart.boost > 0) accel += 620;
  kart.vx += Math.cos(kart.angle) * accel * dt;
  kart.vy += Math.sin(kart.angle) * accel * dt;
  // Lateral grip: kill sideways slide, less while drifting so the kart steps out.
  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  const fwd = kart.vx * nfx + kart.vy * nfy;
  const lat = -kart.vx * nfy + kart.vy * nfx;
  const keepLat = Math.pow(kart.drifting ? 0.16 : 0.0009, dt);
  const drag = Math.pow(surface === "salt" ? 0.32 : 0.72, dt);
  const cappedFwd = Math.max(-150, Math.min(cap, fwd));
  kart.vx = (nfx * cappedFwd - nfy * lat * keepLat) * drag;
  kart.vy = (nfy * cappedFwd + nfx * lat * keepLat) * drag;
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.speed = Math.hypot(kart.vx, kart.vy);
  kart.smoke = kart.smoke.filter((p) => (p.life -= dt) > 0);
}

export function spinKart(kart) {
  if (kart.shield > 0) { kart.shield = 0; return "blocked"; }
  if (kart.spin <= 0) { kart.spin = 0.9; kart.spinDir = kart.id % 2 ? 1 : -1; kart.drifting = false; kart.driftCharge = 0; }
  return "spun";
}

export function bumpKarts(karts) {
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 44) {
      const push = (44 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) { a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55; b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55; }
    }
  }
}
