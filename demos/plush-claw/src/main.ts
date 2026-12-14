import "./style.css";
import { PlushClawGame } from "./game";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const game = new PlushClawGame(canvas);

let ready = false;
void game.init().then(() => {
  ready = true;
  loop();
});

let last = performance.now();
function loop(now = performance.now()) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (ready) game.tick(dt);
  requestAnimationFrame(loop);
}

// Keyboard
window.addEventListener("keydown", (e) => {
  game.keys.add(e.key);
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    game.audio.unlock();
    game.drop();
  }
});
window.addEventListener("keyup", (e) => game.keys.delete(e.key));

// Coin
const coinSlot = document.getElementById("coin-slot")!;
const coinActivate = () => {
  game.audio.unlock();
  game.insertCoin();
};
coinSlot.addEventListener("click", coinActivate);
coinSlot.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    coinActivate();
  }
});

// Drop
document.getElementById("drop-btn")!.addEventListener("click", () => {
  game.audio.unlock();
  game.drop();
});

// Mute
const muteBtn = document.getElementById("mute-btn") as HTMLButtonElement;
muteBtn.addEventListener("click", () => {
  game.audio.unlock();
  game.audio.setMuted(!game.audio.muted);
  const m = game.audio.muted;
  muteBtn.setAttribute("aria-pressed", String(m));
  muteBtn.textContent = m ? "Sound off" : "Sound on";
});

// Refill
document.getElementById("refill-btn")!.addEventListener("click", () => {
  game.audio.unlock();
  game.refillPlushies();
});

// Joystick
const stickBase = document.getElementById("stick-base")!;
const stickKnob = document.getElementById("stick-knob")!;
let dragging = false;
const updateStick = (cx: number, cy: number) => {
  const r = stickBase.getBoundingClientRect();
  const max = r.width * 0.32;
  let dx = cx - (r.left + r.width / 2);
  let dy = cy - (r.top + r.height / 2);
  const len = Math.hypot(dx, dy) || 1;
  if (len > max) {
    dx = (dx / len) * max;
    dy = (dy / len) * max;
  }
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  game.setStick(dx / max, dy / max);
};
stickBase.addEventListener("pointerdown", (e) => {
  dragging = true;
  game.audio.unlock();
  stickBase.setPointerCapture(e.pointerId);
  updateStick(e.clientX, e.clientY);
});
stickBase.addEventListener("pointermove", (e) => {
  if (dragging) updateStick(e.clientX, e.clientY);
});
const endStick = () => {
  dragging = false;
  stickKnob.style.transform = "";
  game.setStick(0, 0);
};
stickBase.addEventListener("pointerup", endStick);
stickBase.addEventListener("pointercancel", endStick);

// Filming API
window.__plushClaw = () => ({
  insertCoin: () => game.insertCoin(),
  drop: () => game.drop(),
  setStick: (x, y) => game.setStick(x, y),
  refill: () => game.refillPlushies(),
  setHeroCamera: () => game.setHeroCamera(),
  setWideCamera: () => game.setWideCamera(),
  forceWinScript: () => void game.forceWinScript(),
  forceMissScript: () => void game.forceMissScript(),
  debugInfo: () => ({
    sceneChildren: game.scene.children.length,
    plushes: game.plushes.length,
    sampleY: game.plushes[0]?.body.translation().y ?? null,
    claw: { x: game.clawX, z: game.clawZ, y: game.clawY },
  }),
  get ready() {
    return ready;
  },
});