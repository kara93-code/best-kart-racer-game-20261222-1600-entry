// track.js — the saltflat circuit: spline, shortcut corridor, storm gate.
export const TRACK_WIDTH = 168;
export const SAMPLES = 720;

const CONTROL = [
  [360, 1060], [720, 1170], [1120, 1080], [1460, 1190], [1860, 1060],
  [2080, 780], [1880, 540], [2080, 300], [1720, 170], [1320, 330],
  [960, 200], [600, 340], [340, 620], [540, 860],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildCircuit() {
  const pts = [];
  const per = Math.floor(SAMPLES / CONTROL.length);
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  while (pts.length < SAMPLES) pts.push(pts[pts.length - 1].slice());
  const samples = pts.slice(0, SAMPLES).map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % SAMPLES];
    const [px, py] = pts[(i - 1 + SAMPLES) % SAMPLES];
    let tx = nx - px, ty = ny - py;
    const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
    return { x, y, tx, ty, nx: -ty, ny: tx, angle: Math.atan2(ty, tx) };
  });
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = samples[i], b = samples[(i + 1) % SAMPLES];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const nearestTo = (x, y) => {
    let best = 0, bd = 1e18;
    samples.forEach((s, i) => { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  };
  // The cracked-salt shortcut cuts the north-east hairpin.
  const cutIn = nearestTo(1905, 520);
  const cutOut = nearestTo(1660, 215);
  const shortcut = {
    inIdx: cutIn, outIdx: cutOut,
    ax: samples[cutIn].x, ay: samples[cutIn].y,
    bx: samples[cutOut].x, by: samples[cutOut].y,
    width: 118,
  };
  return { samples, length, shortcut, worldW: 2420, worldH: 1420 };
}

export function pointAt(circuit, idx, lane = 0) {
  const s = circuit.samples[((Math.round(idx) % SAMPLES) + SAMPLES) % SAMPLES];
  return { x: s.x + s.nx * lane, y: s.y + s.ny * lane, angle: s.angle, sample: s };
}

// Distance from a point to the shortcut corridor segment, plus 0..1 along it.
export function shortcutDistance(circuit, x, y) {
  const s = circuit.shortcut;
  const dx = s.bx - s.ax, dy = s.by - s.ay;
  const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy)));
  const px = s.ax + dx * t, py = s.ay + dy * t;
  return { dist: Math.hypot(x - px, y - py), t, px, py };
}

// The storm wall seals the shortcut on even laps, opens it on odd laps.
export function stormGateOpen(lap) { return lap % 2 === 1; }

export function nearestIndex(circuit, x, y, hint) {
  let best = hint, bd = 1e18;
  for (let o = -46; o <= 46; o++) {
    const i = ((hint + o) % SAMPLES + SAMPLES) % SAMPLES;
    const s = circuit.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bd) };
}
