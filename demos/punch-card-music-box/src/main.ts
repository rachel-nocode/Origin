import "./style.css";
import { unlockAudio, playPluck, playPunchClick, playPatchRustle } from "./audio";
import { spawnChad, stepChads } from "./chads";
import { buildBackdrop, paintScene } from "./draw";
import { BEAT_COLS, TINE_COUNT } from "./notes";
import { columnX, computeLayout, crankKnobXY, type SceneLayout } from "./layout";
import { copyGrid, createEmptyGrid, randomMelody, twinkleHoles, type HoleGrid } from "./tunes";

type Preset = "twinkle" | "random" | "clear";

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const ctx = canvas.getContext("2d")!;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TUNE_NAMES: Record<Preset, string> = {
  twinkle: "Twinkle, Little Star",
  random: "A Wandering Air",
  clear: "Your Tune",
};

let holes: HoleGrid = twinkleHoles();
let preset: Preset | null = "twinkle";
let tuneName = TUNE_NAMES.twinkle;

const tinePhase: number[] = Array(TINE_COUNT).fill(0);
const tineVel: number[] = Array(TINE_COUNT).fill(0);
const rowHighlight = new Map<number, number>();
const punchSquash = new Map<string, number>();
const chads: ReturnType<typeof spawnChad>[] = [];

let scrollBeat = 0;
let lastBeat = -1;
let crankAngle = -Math.PI / 2;
let crankVel = 0;
let autoCrank = false;
let spaceHeld = false;
let audioReady = false;
let draggingCrank = false;
let lastPointerAngle = 0;
let lastMove = 0;

let L: SceneLayout = computeLayout(800, 600);
let backdrop = buildBackdrop(L, 1);

function ensureAudio(): void {
  if (audioReady) return;
  unlockAudio().then(() => {
    audioReady = true;
  });
}

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  L = computeLayout(w, h);
  backdrop = buildBackdrop(L, dpr);
}

/* ── strip ── */

function cellAt(px: number, py: number): { row: number; col: number } | null {
  if (px < L.punchMinX || py < L.stripTop || py >= L.stripTop + L.stripH) return null;
  if (px >= L.guideX && px <= L.guideX + L.guideW) return null;
  const row = Math.floor((py - L.stripTop) / L.cellH);
  const col = Math.round((px - L.playX) / L.cellW + scrollBeat);
  return { row, col: ((col % BEAT_COLS) + BEAT_COLS) % BEAT_COLS };
}

function toggleHole(row: number, col: number): void {
  const punching = !holes[row]![col];
  holes[row]![col] = punching;
  punchSquash.set(`${row},${col}`, 1);
  setTune(null);
  if (punching) {
    playPunchClick();
    const cx = columnX(L, col, scrollBeat);
    chads.push(spawnChad(cx, L.stripTop + row * L.cellH + L.cellH / 2, reducedMotion));
  } else {
    playPatchRustle();
  }
}

/** A column sounds as its centre crosses the play line (scrollBeat reaches it). */
function triggerComb(): void {
  const beat = ((Math.floor(scrollBeat) % BEAT_COLS) + BEAT_COLS) % BEAT_COLS;
  if (beat === lastBeat) return;
  lastBeat = beat;
  for (let row = 0; row < TINE_COUNT; row++) {
    if (!holes[row]![beat]) continue;
    tineVel[row]! += 14;
    rowHighlight.set(row, 1);
    if (audioReady) playPluck(row, Math.min(1.25, 0.65 + Math.abs(crankVel) * 0.12));
  }
}

/* ── controls ── */

const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-action]")];

function setTune(p: Preset | null): void {
  preset = p;
  tuneName = p ? TUNE_NAMES[p] : TUNE_NAMES.clear;
  for (const b of buttons) {
    if (b.dataset.action !== "auto") b.setAttribute("aria-current", String(b.dataset.action === preset));
  }
}

function runAction(action: string): void {
  ensureAudio();
  if (action === "auto") {
    autoCrank = !autoCrank;
    buttons.find((b) => b.dataset.action === "auto")?.setAttribute("aria-pressed", String(autoCrank));
    return;
  }
  const p = action as Preset;
  holes = copyGrid(p === "twinkle" ? twinkleHoles() : p === "random" ? randomMelody() : createEmptyGrid());
  setTune(p);
  lastBeat = Math.floor(scrollBeat) % BEAT_COLS;
}

for (const b of buttons) b.addEventListener("click", () => runAction(b.dataset.action!));

/* ── crank ── */

function pointerOnCrank(px: number, py: number): boolean {
  const k = crankKnobXY(L, crankAngle);
  if (Math.hypot(px - k.x, py - k.y) < L.crankKnobR * 1.8) return true;
  return Math.hypot(px - L.crankCx, py - L.crankCy) < L.crankArm * 1.15;
}

function pointerAngle(px: number, py: number): number {
  return Math.atan2(py - L.crankCy, px - L.crankCx);
}

function crankFromPointer(px: number, py: number, dt: number): void {
  const a = pointerAngle(px, py);
  let delta = a - lastPointerAngle;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  crankAngle += delta;
  crankVel = delta / Math.max(dt, 0.008);
  lastPointerAngle = a;
}

/* ── loop ── */

function update(dt: number): void {
  const driven = (autoCrank ? 2.6 : 0) + (spaceHeld ? 3 : 0);
  if (!draggingCrank) {
    crankVel = driven > 0 ? driven : crankVel * Math.pow(0.02, dt);
    if (driven > 0) crankAngle += driven * dt * 1.05;
  } else if (performance.now() - lastMove > 60) {
    // Holding the knob still stops the paper.
    crankVel *= Math.pow(0.0001, dt);
  }

  // Only a forward crank feeds paper and plays notes.
  const forward = Math.max(0, crankVel);
  if (forward > 0.02) {
    scrollBeat = (scrollBeat + forward * dt * 1.35) % BEAT_COLS;
    triggerComb();
  } else {
    lastBeat = Math.floor(scrollBeat) % BEAT_COLS;
  }

  for (let i = 0; i < TINE_COUNT; i++) {
    tineVel[i]! += (-tinePhase[i]! * 58 - tineVel[i]! * 6.5) * dt;
    tinePhase[i]! += tineVel[i]! * dt;
    tineVel[i]! *= Math.pow(0.001, dt);
  }

  for (const map of [rowHighlight, punchSquash]) {
    const rate = map === rowHighlight ? 1.8 : 2.6;
    for (const [k, v] of map) {
      const nv = v - dt * rate;
      if (nv <= 0) map.delete(k as never);
      else map.set(k as never, nv);
    }
  }

  stepChads(chads, dt, L.h + 20, reducedMotion);
}

let lastTime = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  paintScene(
    ctx,
    L,
    { scrollBeat, crankAngle, tinePhase, holes, punchSquash, chads, rowHighlight, tuneName, now, reducedMotion },
    backdrop,
  );
  requestAnimationFrame(frame);
}

/* ── input ── */

canvas.addEventListener("pointerdown", (e) => {
  ensureAudio();
  if (pointerOnCrank(e.clientX, e.clientY)) {
    draggingCrank = true;
    lastPointerAngle = pointerAngle(e.clientX, e.clientY);
    lastMove = performance.now();
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  const cell = cellAt(e.clientX, e.clientY);
  if (cell) toggleHole(cell.row, cell.col);
});

canvas.addEventListener("pointermove", (e) => {
  if (draggingCrank) {
    const t = performance.now();
    crankFromPointer(e.clientX, e.clientY, (t - lastMove) / 1000);
    lastMove = t;
    return;
  }
  const over = pointerOnCrank(e.clientX, e.clientY) ? "grab" : cellAt(e.clientX, e.clientY) ? "crosshair" : "default";
  canvas.style.cursor = over;
});

for (const type of ["pointerup", "pointercancel"] as const) {
  canvas.addEventListener(type, () => {
    draggingCrank = false;
  });
}

window.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || (e.target as HTMLElement).tagName === "BUTTON") return;
  e.preventDefault();
  ensureAudio();
  spaceHeld = true;
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") spaceHeld = false;
});

/** Exposed for the capture scripts so they can find the crank and strip. */
(window as unknown as { __musicBox: () => SceneLayout & { crankAngle: number } }).__musicBox = () => ({
  ...L,
  crankAngle,
});

window.addEventListener("resize", resize);
resize();
setTune("twinkle");
document.fonts?.ready.then(resize);
requestAnimationFrame(frame);
