// items.js — item boxes, comeback table, GUST / ANCHOR / MIRROR effects.
import { pointAt } from "./track.js";
import { spinKart } from "./karts.js";

export const ITEM_INFO = {
  gust: { label: "GUST", color: "#22c7ff", blurb: "straight-line boost" },
  anchor: { label: "ANCHOR", color: "#ffb020", blurb: "drop it — one spin" },
  mirror: { label: "MIRROR", color: "#c9b8ff", blurb: "shield, blocks one hit" },
};

// Boxes sit on the racing line in threes, so the pack fights over them.
const BOX_SPOTS = [70, 150, 235, 330, 415, 505, 585, 620];
export function makeItemBoxes(circuit) {
  const boxes = [];
  for (const idx of BOX_SPOTS) for (const lane of [-46, 0, 46]) {
    const p = pointAt(circuit, idx, lane);
    boxes.push({ x: p.x, y: p.y, idx, lane, active: true, respawn: 0, bob: (idx + lane) / 40 });
  }
  return boxes;
}

// Comeback table: leaders draw defence, the tail draws speed and traps.
export function drawItem(place, rand = Math.random) {
  const r = rand();
  if (place <= 2) return r < 0.55 ? "mirror" : r < 0.85 ? "anchor" : "gust";
  if (place <= 5) return r < 0.42 ? "gust" : r < 0.75 ? "anchor" : "mirror";
  return r < 0.62 ? "gust" : r < 0.88 ? "anchor" : "mirror";
}

export function updateBoxes(boxes, karts, dt, onPickup) {
  for (const box of boxes) {
    if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; continue; }
    for (const kart of karts) {
      if (kart.item || kart.finished) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        box.active = false; box.respawn = 6;
        kart.item = drawItem(kart.place);
        if (onPickup) onPickup(kart, box);
        break;
      }
    }
  }
}

export function useItem(kart, hazards) {
  if (!kart.item) return null;
  const item = kart.item; kart.item = null;
  if (item === "gust") kart.boost = Math.max(kart.boost, 1.15);
  else if (item === "mirror") kart.shield = 9;
  else if (item === "anchor") {
    hazards.push({
      x: kart.x - Math.cos(kart.angle) * 52, y: kart.y - Math.sin(kart.angle) * 52,
      owner: kart.id, age: 0, life: 26,
    });
  }
  return item;
}

export function updateHazards(hazards, karts, dt, onHit) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i]; h.age += dt;
    if (h.age > h.life) { hazards.splice(i, 1); continue; }
    for (const kart of karts) {
      if (kart.finished || (kart.id === h.owner && h.age < 1.2)) continue;
      if (Math.hypot(kart.x - h.x, kart.y - h.y) < 36) {
        const result = spinKart(kart);
        hazards.splice(i, 1);
        if (onHit) onHit(kart, result);
        break;
      }
    }
  }
}
