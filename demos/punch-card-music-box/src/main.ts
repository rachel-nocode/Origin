import "./style.css";
import { unlockAudio, playPluck, playPunchClick, playPatchRustle } from "./audio";
import { spawnChad, stepChads, type Chad } from "./chads";
import { BEAT_COLS, TINE_COUNT, rowLabel } from "./notes";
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
const punchSquash = new Map<string, number>();
const chads: Chad[] = [];

let scrollBeat = 0;
let lastIntBeat = -1;
let crankAngle = -0.6;
let crankVel = 0;
let gearAngle = 0;
let autoCrank = false;
let spaceHeld = false;
let audioReady = false;

let w = 0;
let h = 0;
let dpr = 1;

/** Layout (css pixels). */
let stripTop = 0;
let stripLeft = 0;
let stripWidth = 0;
let stripHeight = 0;
let cellW = 14;
let cellH = 12;
let combScreenX = 0;
const combBeatOffset = 0.35;

let boxLeft = 0;
let boxTop = 0;
let boxSize = 0;
let crankCx = 0;
let crankCy = 0;
let crankR = 48;

let draggingCrank = false;
let lastPointerAngle = 0;

const woodCanvas = document.createElement("canvas");
const woodCtx = woodCanvas.getContext("2d")!;

function resize(): void {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  boxSize = Math.min(w * 0.32, h * 0.55, 340);
  boxLeft = w * 0.04;
  boxTop = h * 0.5 - boxSize * 0.42;

  stripLeft = boxLeft + boxSize * 0.72;
  stripWidth = w - stripLeft - w * 0.06;
  stripHeight = Math.min(h * 0.28, 200);
  stripTop = h * 0.5 - stripHeight * 0.35;

  cellW = stripWidth / 28;
  cellH = stripHeight / TINE_COUNT;
  combScreenX = boxLeft + boxSize * 0.58;

  crankCx = boxLeft + boxSize * 0.22;
  crankCy = boxTop + boxSize * 0.62;
  crankR = boxSize * 0.16;

  if (woodCanvas.width !== Math.floor(w * dpr)) {
    buildWoodTexture();
  }
}

function buildWoodTexture(): void {
  woodCanvas.width = Math.floor(w * dpr);
  woodCanvas.height = Math.floor(h * dpr);
  woodCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = woodCtx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#5c4030");
  g.addColorStop(0.45, "#6b4a36");
  g.addColorStop(1, "#4d3426");
  woodCtx.fillStyle = g;
  woodCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 120; i++) {
    const y = Math.random() * h;
    woodCtx.strokeStyle = `rgba(30, 18, 10, ${0.04 + Math.random() * 0.06})`;
    woodCtx.lineWidth = 0.5 + Math.random() * 1.5;
    woodCtx.beginPath();
    woodCtx.moveTo(0, y);
    for (let x = 0; x <= w; x += 40) {
      woodCtx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
    }
    woodCtx.stroke();
  }
}

function ensureAudio(): void {
  if (audioReady) return;
  unlockAudio().then(() => {
    audioReady = true;
  });
}

function colAtPointer(px: number, py: number): { row: number; col: number } | null {
  if (px < stripLeft || px > stripLeft + stripWidth || py < stripTop || py > stripTop + stripHeight) {
    return null;
  }
  const relX = px - stripLeft;
  const relY = py - stripTop;
  const col = Math.floor((relX / cellW + scrollBeat) % BEAT_COLS);
  const row = Math.floor(relY / cellH);
  if (row < 0 || row >= TINE_COUNT || col < 0 || col >= BEAT_COLS) return null;
  return { row, col };
}

function toggleHole(row: number, col: number): void {
  ensureAudio();
  const key = `${row},${col}`;
  const punching = !holes[row][col];
  holes[row][col] = punching;
  punchSquash.set(key, 1);
  if (punching) {
    playPunchClick();
    const cx = stripLeft + ((col - scrollBeat + BEAT_COLS) % BEAT_COLS) * cellW + cellW * 0.5;
    const cy = stripTop + row * cellH + cellH * 0.5;
    if (cx >= stripLeft && cx <= stripLeft + stripWidth) {
      chads.push(spawnChad(cx, cy, reducedMotion));
    }
  } else {
    playPatchRustle();
  }
}

function triggerComb(): void {
  const beatIdx = ((Math.floor(scrollBeat + combBeatOffset) % BEAT_COLS) + BEAT_COLS) % BEAT_COLS;
  if (beatIdx === lastIntBeat) return;
  lastIntBeat = beatIdx;
  if (crankVel <= 0) return;
  for (let row = 0; row < TINE_COUNT; row++) {
    if (holes[row][beatIdx]) {
      tineVel[row] += 6.5;
      if (audioReady) playPluck(row, Math.min(1.2, 0.6 + crankVel * 0.15));
    }
  }
}

function drawDesk(): void {
  ctx.drawImage(woodCanvas, 0, 0, w, h);
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.1, w * 0.5, h * 0.5, w * 0.85);
  vignette.addColorStop(0, "rgba(255, 230, 200, 0.06)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.35)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function drawMusicBox(): void {
  const bx = boxLeft;
  const by = boxTop;
  const s = boxSize;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  const bodyGrad = ctx.createLinearGradient(bx, by, bx + s, by + s);
  bodyGrad.addColorStop(0, "#3d281c");
  bodyGrad.addColorStop(0.5, "#2a1a12");
  bodyGrad.addColorStop(1, "#1f120c");
  roundRect(bx, by, s * 0.68, s * 0.78, 6);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const brass = ctx.createLinearGradient(bx, by, bx + s, by);
  brass.addColorStop(0, "#a8844a");
  brass.addColorStop(0.35, "#f0d9a0");
  brass.addColorStop(0.55, "#c9a862");
  brass.addColorStop(1, "#7a5e30");
  roundRect(bx + s * 0.08, by + s * 0.08, s * 0.52, s * 0.14, 3);
  ctx.fillStyle = brass;
  ctx.fill();

  drawComb(bx + s * 0.12, by + s * 0.26, s * 0.46);

  ctx.fillStyle = "#1a100a";
  roundRect(bx + s * 0.06, by + s * 0.55, s * 0.58, s * 0.1, 2);
  ctx.fill();

  drawGear(bx + s * 0.48, by + s * 0.6, s * 0.09, gearAngle);
  drawGear(bx + s * 0.38, by + s * 0.6, s * 0.055, -gearAngle * 1.6);

  drawCrank();
  ctx.restore();
}

function drawComb(x: number, y: number, width: number): void {
  const tineW = width / (TINE_COUNT * 1.05);
  for (let i = 0; i < TINE_COUNT; i++) {
    const phase = tinePhase[i] ?? 0;
    const tx = x + i * tineW * 1.05;
    const len = boxSize * 0.22;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx + phase * 3, y + len);
    ctx.strokeStyle = "#d8dde2";
    ctx.lineWidth = Math.max(1.2, tineW * 0.35);
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.fillStyle = brassStroke();
  ctx.fillRect(x - 4, y - 6, width + 8, 8);
}

function brassStroke(): CanvasGradient {
  const g = ctx.createLinearGradient(0, boxTop, 0, boxTop + boxSize);
  g.addColorStop(0, "#e8cc88");
  g.addColorStop(1, "#8a6838");
  return g;
}

function drawGear(cx: number, cy: number, r: number, angle: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = "#9a8048";
  ctx.beginPath();
  const teeth = 10;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    ctx.lineTo(Math.cos(a0) * r * 1.15, Math.sin(a0) * r * 1.15);
    ctx.lineTo(Math.cos(a1) * r * 1.15, Math.sin(a1) * r * 1.15);
    ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3d2a18";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrank(): void {
  const arm = crankR * 1.35;
  const hx = crankCx + Math.cos(crankAngle) * arm;
  const hy = crankCy + Math.sin(crankAngle) * arm * 0.55;

  ctx.strokeStyle = "#6e5430";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(crankCx, crankCy);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  const knob = ctx.createRadialGradient(hx - 2, hy - 2, 1, hx, hy, 14);
  knob.addColorStop(0, "#f2dfa8");
  knob.addColorStop(0.6, "#b89252");
  knob.addColorStop(1, "#5c4020");
  ctx.fillStyle = knob;
  ctx.beginPath();
  ctx.arc(hx, hy, 12, 0, Math.PI * 2);
  ctx.fill();
}

function drawStrip(): void {
  const flutter = reducedMotion ? 0 : Math.sin(performance.now() * 0.002) * 0.6;

  ctx.save();
  ctx.translate(0, flutter);

  const paperGrad = ctx.createLinearGradient(stripLeft, stripTop, stripLeft, stripTop + stripHeight);
  paperGrad.addColorStop(0, "#faf3e4");
  paperGrad.addColorStop(0.5, "#f0e4cc");
  paperGrad.addColorStop(1, "#e2d2b4");

  deckledRect(stripLeft, stripTop, stripWidth, stripHeight);
  ctx.fillStyle = paperGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 70, 48, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  deckledRect(stripLeft, stripTop, stripWidth, stripHeight);
  ctx.clip();

  const startCol = Math.floor(scrollBeat) - 1;
  const visibleCols = Math.ceil(stripWidth / cellW) + 2;
  for (let vi = 0; vi < visibleCols; vi++) {
    const col = ((startCol + vi) % BEAT_COLS + BEAT_COLS) % BEAT_COLS;
    const x = stripLeft + vi * cellW - ((scrollBeat % 1) * cellW);
    if (x > stripLeft + stripWidth) break;

    ctx.strokeStyle = "rgba(120, 100, 72, 0.12)";
    ctx.beginPath();
    ctx.moveTo(x + cellW, stripTop);
    ctx.lineTo(x + cellW, stripTop + stripHeight);
    ctx.stroke();

    for (let row = 0; row < TINE_COUNT; row++) {
      const y = stripTop + row * cellH;
      const cx = x + cellW * 0.5;
      const cy = y + cellH * 0.5;
      const key = `${row},${col}`;
      const squash = punchSquash.get(key) ?? 0;

      if (row === 0 && vi % 8 === 0 && x >= stripLeft) {
        ctx.fillStyle = "rgba(80, 60, 40, 0.35)";
        ctx.font = "9px Courier Prime, monospace";
        ctx.fillText(rowLabel(row), stripLeft + 4, y + cellH - 2);
      }

      if (holes[row][col]) {
        const r = cellW * 0.28 * (1 + squash * 0.15);
        ctx.fillStyle = "#2a2218";
        ctx.beginPath();
        ctx.arc(cx, cy + squash * 2, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.15)";
        ctx.beginPath();
        ctx.ellipse(cx, cy + squash * 2 + r * 0.3, r * 0.9, r * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (squash > 0 && squash < 0.95) {
        ctx.fillStyle = "rgba(250, 243, 228, 0.9)";
        roundRect(cx - cellW * 0.22, cy - cellH * 0.2, cellW * 0.44, cellH * 0.4, 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(140, 120, 90, 0.5)";
        ctx.stroke();
      }

    }
  }

  ctx.strokeStyle = "rgba(180, 140, 80, 0.45)";
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(combScreenX, stripTop);
  ctx.lineTo(combScreenX, stripTop + stripHeight);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let row = 1; row < TINE_COUNT; row++) {
    const y = stripTop + row * cellH;
    ctx.strokeStyle = "rgba(120, 100, 72, 0.14)";
    ctx.beginPath();
    ctx.moveTo(stripLeft, y);
    ctx.lineTo(stripLeft + stripWidth, y);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawChads(): void {
  for (const c of chads) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = "#f5ebd8";
    ctx.strokeStyle = "rgba(60, 45, 30, 0.4)";
    ctx.lineWidth = 0.5;
    ctx.fillRect(-c.r, -c.r * 0.6, c.r * 2, c.r * 1.2);
    ctx.strokeRect(-c.r, -c.r * 0.6, c.r * 2, c.r * 1.2);
    ctx.restore();
  }
}

function roundRect(x: number, y: number, wd: number, ht: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + wd, y, x + wd, y + ht, r);
  ctx.arcTo(x + wd, y + ht, x, y + ht, r);
  ctx.arcTo(x, y + ht, x, y, r);
  ctx.arcTo(x, y, x + wd, y, r);
  ctx.closePath();
}

function deckledRect(x: number, y: number, wd: number, ht: number): void {
  ctx.beginPath();
  const step = 8;
  ctx.moveTo(x, y + 4);
  for (let i = 0; i < wd; i += step) {
    ctx.lineTo(x + i, y + (i % 16 === 0 ? 0 : 2));
  }
  ctx.lineTo(x + wd, y);
  ctx.lineTo(x + wd, y + ht - 3);
  for (let i = wd; i > 0; i -= step) {
    ctx.lineTo(x + i, y + ht - (i % 12 === 0 ? 0 : 2));
  }
  ctx.lineTo(x, y + ht);
  ctx.closePath();
}

function pointerAngle(px: number, py: number): number {
  return Math.atan2(py - crankCy, px - crankCx);
}

function crankFromPointer(px: number, py: number): void {
  const a = pointerAngle(px, py);
  let delta = a - lastPointerAngle;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  crankAngle += delta;
  crankVel = delta / 0.016;
  lastPointerAngle = a;
}

function update(dt: number): void {
  const targetVel =
    (autoCrank ? 2.8 : 0) +
    (spaceHeld && !reducedMotion ? 3.2 : 0) +
    (draggingCrank ? crankVel : 0);

  if (!draggingCrank && !spaceHeld && !autoCrank) {
    crankVel *= Math.pow(0.00008, dt);
  }

  const forwardVel = Math.max(0, targetVel);
  if (forwardVel > 0) {
    scrollBeat += forwardVel * dt * 1.4;
    if (scrollBeat >= BEAT_COLS) scrollBeat -= BEAT_COLS;
    if (scrollBeat < 0) scrollBeat += BEAT_COLS;
  }

  gearAngle += forwardVel * dt * 2.5;
  if (!draggingCrank && (autoCrank || spaceHeld)) {
    crankAngle += forwardVel * dt * 1.1;
  }

  triggerComb();

  for (let i = 0; i < TINE_COUNT; i++) {
    const spring = -tinePhase[i]! * 42 - tineVel[i]! * 5.5;
    tineVel[i]! += spring * dt;
    tinePhase[i]! += tineVel[i]! * dt;
    tineVel[i]! *= Math.pow(0.001, dt);
  }

  for (const [k, v] of punchSquash) {
    const nv = v - dt * 2.2;
    if (nv <= 0) punchSquash.delete(k);
    else punchSquash.set(k, nv);
  }

  stepChads(chads, dt, h - 20, reducedMotion);
}

let lastTime = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  drawDesk();
  drawMusicBox();
  drawStrip();
  drawChads();
  requestAnimationFrame(frame);
}

canvas.addEventListener("pointerdown", (e) => {
  ensureAudio();
  const px = e.clientX;
  const py = e.clientY;
  const dist = Math.hypot(px - crankCx, py - crankCy);
  if (dist < crankR * 2.2) {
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

document.querySelectorAll<HTMLButtonElement>(".tag").forEach((btn) => {
  btn.addEventListener("click", () => {
    ensureAudio();
    const action = btn.dataset.action;
    if (action === "twinkle") holes = copyGrid(twinkleHoles());
    if (action === "clear") holes = createEmptyGrid();
    if (action === "random") holes = copyGrid(randomMelody());
    if (action === "auto") {
      autoCrank = !autoCrank;
      btn.setAttribute("aria-pressed", String(autoCrank));
      btn.textContent = autoCrank ? "Auto crank · on" : "Auto crank · off";
    }
    lastIntBeat = -1;
  });
});

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(frame);