// input.js — keyboard and mouse driving controls.
export function createInput(canvas) {
  const keys = new Set();
  const state = { steer: 0, throttle: false, brake: false, drift: false, useItem: false, restart: false, mute: false };
  let mouseSteer = 0, mouseDown = false;
  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
    if (e.key.toLowerCase() === "r") state.restart = true;
    if (e.key.toLowerCase() === "m") state.mute = true;
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouseSteer = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.4));
  });
  canvas.addEventListener("pointerdown", () => { mouseDown = true; state.useItem = true; });
  addEventListener("pointerup", () => { mouseDown = false; });
  return {
    read() {
      const left = keys.has("a") || keys.has("arrowleft");
      const right = keys.has("d") || keys.has("arrowright");
      state.steer = (right ? 1 : 0) - (left ? 1 : 0);
      if (state.steer === 0 && mouseDown) state.steer = mouseSteer;
      state.throttle = keys.has("w") || keys.has("arrowup") || mouseDown;
      state.brake = keys.has("s") || keys.has("arrowdown");
      state.drift = keys.has("shift") || keys.has(" ");
      if (keys.has("e")) state.useItem = true;
      const out = { ...state };
      state.useItem = false; state.restart = false; state.mute = false;
      return out;
    },
  };
}
