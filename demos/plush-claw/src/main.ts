import "./style.css";
import { PlushClawGame } from "./game";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const game = new PlushClawGame(canvas);

let ready = false;
let filmCapture = false;

void game.init().then(() => {
  ready = true;
  if (new URLSearchParams(location.search).has("film")) game.setFilmMode(true);
  loop();
});

let last = performance.now();
function loop(now = performance.now()) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (ready && !filmCapture) game.tick(dt);
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  game.keys.add(e.key);
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    game.audio.unlock();
    game.drop();
  }
});
window.addEventListener("keyup", (e) => game.keys.delete(e.key));

const coinSlot = document.getElementById("coin-slot")!;
const coinActivate = () => {
  game.audio.unlock();
  game.insertCoin();
};
coinSlot.addEventListener("click", coinActivate);

document.getElementById("drop-btn")!.addEventListener("click", () => {
  game.audio.unlock();
  game.drop();
});

const muteBtn = document.getElementById("mute-btn") as HTMLButtonElement;
muteBtn.addEventListener("click", () => {
  game.audio.unlock();
  game.audio.setMuted(!game.audio.muted);
  const m = game.audio.muted;
  muteBtn.setAttribute("aria-pressed", String(m));
  muteBtn.textContent = m ? "Muted" : "Sound";
});

document.getElementById("refill-btn")!.addEventListener("click", () => {
  game.audio.unlock();
  game.refillPlushies();
});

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

const DT = 1 / 30;

window.__plushClaw = () => ({
  insertCoin: () => game.insertCoin(),
  drop: () => game.drop(),
  setStick: (x, y) => game.setStick(x, y),
  refill: () => game.refillPlushies(),
  setHeroCamera: () => game.setHeroCamera(),
  setWideCamera: () => game.setWideCamera(),
  setOrbitCamera: (a: number) => game.setOrbitCamera(a),
  resetCamera: () => game.resetCamera(),
  forceWinScript: () => game.forceWinScript(),
  forceMissScript: () => game.forceMissScript(),
  setFilmGrab: (on: boolean) => {
    game.filmAlwaysGrab = on;
  },
  beginFilm: () => {
    filmCapture = true;
    game.setFilmMode(true);
  },
  endFilm: () => {
    filmCapture = false;
    game.setFilmMode(false);
  },
  stepFrame: () => game.stepFrame(DT),
  frameDt: DT,
  get ready() {
    return ready;
  },
});