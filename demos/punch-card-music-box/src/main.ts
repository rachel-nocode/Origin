import "./style.css";
import { unlockAudio, playPluck, playPunchClick, playPatchRustle } from "./audio";
import { spawnChad, stepChads } from "./chads";
import { buildDeskTexture, paintScene } from "./draw";
import { BEAT_COLS, TINE_COUNT } from "./notes";
import { computeLayout, hitTag, type SceneLayout, type TagId } from "./layout";
import {
  copyGrid,
  createEmptyGrid,
  randomMelody,
  twinkleHoles,
  type HoleGrid,
} from "./tunes";

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const ctx = canvas.getContext("2d")!;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let holes: HoleGrid = twinkleHoles();
const tinePhase: number[] = Array(TINE_COUNT).fill(0);
const tineVel: number[] = Array(TINE_COUNT).fill(0);
const rowHighlight = new Map<number, number>();
const punchSquash = new Map<string, number>();
const chads: ReturnType<typeof spawnChad>[] = [];

let scrollBeat = 0;
let lastIntBeat = -1;
let crankAngle = -0.5;
let crankVel = 0;
let gearAngle = 0;
let starAngle = 0;
let autoCrank = false;
let spaceHeld = false;
let audioReady = false;

let dpr = 1;
let L: SceneLayout = computeLayout(800, 600);
let desk = buildDeskTexture(800, 600, 1);

let draggingCrank = false;
let lastPointerAngle = 0;

const combBeatOffset = 0.35;

function ensureAudio(): void {
  if (audioReady) return;
  unlockAudio().then(() => {
    audioReady = true;
  });
}

function resize(): void {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  L = computeLayout(w, h);
  desk = buildDeskTexture(w, h, dpr);
}

function colAtPointer(px: number, py: number): { row: number; col: number } | null {
  const labelW = L.cellW * 1.45;
  const x0 = L.inStripLeft + labelW;
  if (px < x0 || px > L.inStripLeft + L.inStripWidth) return null;
  if (py < L.inStripTop || py > L.inStripTop + L.stripH) return null;
  const col = Math.floor(((px - x0) / L.cellW + scrollBeat) % BEAT_COLS);
  const row = Math.floor((py - L.inStripTop) / L.cellH);
  if (row < 0 || row >= TINE_COUNT) return null;
  return { row, col: ((col % BEAT_COLS) + BEAT_COLS) % BEAT_COLS };
}

function holeScreenXY(row: number, col: number): { cx: number; cy: number } | null {
  const labelW = L.cellW * 1.45;
  const beatOff = ((col - scrollBeat) % BEAT_COLS + BEAT_COLS) % BEAT_COLS;
  const cx = L.inStripLeft + labelW + beatOff * L.cellW + L.cellW * 0.5;
  const cy = L.inStripTop + row * L.cellH + L.cellH * 0.5;
  if (cx < L.inStripLeft + labelW || cx > L.inStripLeft + L.inStripWidth) return null;
  return { cx, cy };
}

function toggleHole(row: number, col: number): void {
  ensureAudio();
  const key = `${row},${col}`;
  const punching = !holes[row][col];
  holes[row][col] = punching;
  punchSquash.set(key, 1);
  if (punching) {
    playPunchClick();
    const pos = holeScreenXY(row, col);
    if (pos) chads.push(spawnChad(pos.cx, pos.cy, reducedMotion));
  } else {
    playPatchRustle();
  }
}

function triggerComb(): void {
  const beatIdx = ((Math.floor(scrollBeat + combBeatOffset) % BEAT_COLS) + BEAT_COLS) % BEAT_COLS;
  if (beatIdx === lastIntBeat) return;
  lastIntBeat = beatIdx;
  const forward = crankVel > 0.05 || autoCrank || spaceHeld;
  if (!forward) return;
  for (let row = 0; row < TINE_COUNT; row++) {
    if (holes[row][beatIdx]) {
      tineVel[row] += 14;
      rowHighlight.set(row, 1);
      if (audioReady) playPluck(row, Math.min(1.25, 0.65 + Math.abs(crankVel) * 0.12));
    }
  }
}

function runTagAction(id: TagId): void {
  ensureAudio();
  if (id === "twinkle") holes = copyGrid(twinkleHoles());
  if (id === "clear") holes = createEmptyGrid();
  if (id === "random") holes = copyGrid(randomMelody());
  if (id === "auto") autoCrank = !autoCrank;
  lastIntBeat = -1;
  updateTagLabels();
}

function updateTagLabels(): void {
  for (const t of L.tags) {
    if (t.id === "auto") t.label = autoCrank ? "Auto crank · on" : "Auto crank · off";
  }
}

function pointerOnCrank(px: number, py: number): boolean {
  const arm = L.crankR * 1.65;
  const hx = L.crankCx + Math.cos(crankAngle) * arm;
  const hy = L.crankCy + Math.sin(crankAngle) * arm * 0.62;
  if (Math.hypot(px - hx, py - hy) < L.crankKnobR * 1.35) return true;
  if (Math.hypot(px - L.crankCx, py - L.crankCy) < L.crankR * 1.1) return true;
  const lineDist = Math.hypot(px - L.crankCx, py - L.crankCy);
  return lineDist < L.crankR * 2.5;
}

function pointerAngle(px: number, py: number): number {
  return Math.atan2(py - L.crankCy, px - L.crankCx);
}

function crankFromPointer(px: number, py: number): void {
  const a = pointerAngle(px, py);
  let delta = a - lastPointerAngle;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  crankAngle += delta;
  crankVel = delta / 0.014;
  lastPointerAngle = a;
}

function update(dt: number): void {
  const targetVel =
    (autoCrank ? 2.6 : 0) +
    (spaceHeld && !reducedMotion ? 3 : 0) +
    (draggingCrank ? crankVel : 0);

  if (!draggingCrank && !spaceHeld && !autoCrank) {
    crankVel *= Math.pow(0.00008, dt);
  }

  const forwardVel = Math.max(0, targetVel);
  if (forwardVel > 0) {
    scrollBeat += forwardVel * dt * 1.35;
    if (scrollBeat >= BEAT_COLS) scrollBeat -= BEAT_COLS;
  }

  gearAngle += forwardVel * dt * 3.2;
  starAngle += forwardVel * dt * 2.4;
  if (!draggingCrank && (autoCrank || spaceHeld)) {
    crankAngle += forwardVel * dt * 1.05;
  }

  triggerComb();

  for (let i = 0; i < TINE_COUNT; i++) {
    const spring = -tinePhase[i]! * 58 - tineVel[i]! * 6.5;
    tineVel[i]! += spring * dt;
    tinePhase[i]! += tineVel[i]! * dt;
    tineVel[i]! *= Math.pow(0.001, dt);
  }

  for (const [row, v] of rowHighlight) {
    const nv = v - dt * 1.8;
    if (nv <= 0) rowHighlight.delete(row);
    else rowHighlight.set(row, nv);
  }

  for (const [k, v] of punchSquash) {
    const nv = v - dt * 2.4;
    if (nv <= 0) punchSquash.delete(k);
    else punchSquash.set(k, nv);
  }

  stepChads(chads, dt, L.h - 8, reducedMotion);
}

let lastTime = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);

  const breath = reducedMotion ? 0 : Math.sin(now * 0.00035) * 0.004;

  paintScene(
    ctx,
    L,
    {
      scrollBeat,
      gearAngle,
      starAngle,
      crankAngle,
      tinePhase,
      tineVel,
      holes,
      punchSquash,
      chads,
      rowHighlight,
      lastBeatIdx: lastIntBeat,
      autoCrank,
      now,
      reducedMotion,
    },
    desk,
    dpr,
    breath,
  );

  requestAnimationFrame(frame);
}

canvas.addEventListener("pointerdown", (e) => {
  ensureAudio();
  const px = e.clientX;
  const py = e.clientY;

  const tag = hitTag(L.tags, px, py);
  if (tag) {
    runTagAction(tag);
    return;
  }

  if (pointerOnCrank(px, py)) {
    draggingCrank = true;
    lastPointerAngle = pointerAngle(px, py);
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  const cell = colAtPointer(px, py);
  if (cell) toggleHole(cell.row, cell.col);
});

canvas.addEventListener("pointermove", (e) => {
  if (!draggingCrank) return;
  crankFromPointer(e.clientX, e.clientY);
});

canvas.addEventListener("pointerup", () => {
  draggingCrank = false;
});
canvas.addEventListener("pointercancel", () => {
  draggingCrank = false;
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    ensureAudio();
    spaceHeld = true;
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") spaceHeld = false;
});

window.addEventListener("resize", resize);
resize();
updateTagLabels();
requestAnimationFrame(frame);