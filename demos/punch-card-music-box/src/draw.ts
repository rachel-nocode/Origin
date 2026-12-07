import { BEAT_COLS, TINE_COUNT, rowLabel } from "./notes";
import type { Chad } from "./chads";
import type { HoleGrid } from "./tunes";
import type { SceneLayout, TagRect } from "./layout";

type DrawState = {
  scrollBeat: number;
  gearAngle: number;
  starAngle: number;
  crankAngle: number;
  tinePhase: number[];
  tineVel: number[];
  holes: HoleGrid;
  punchSquash: Map<string, number>;
  chads: Chad[];
  rowHighlight: Map<number, number>;
  lastBeatIdx: number;
  autoCrank: boolean;
  now: number;
  reducedMotion: boolean;
};

export type DeskTexture = { canvas: HTMLCanvasElement };

export function buildDeskTexture(w: number, h: number, dpr: number): DeskTexture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  const c = canvas.getContext("2d")!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const base = c.createLinearGradient(0, 0, w, h * 0.8);
  base.addColorStop(0, "#6a4a36");
  base.addColorStop(0.35, "#5a3d2c");
  base.addColorStop(1, "#3e2a1e");
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    const y = Math.random() * h;
    c.strokeStyle = `rgba(22, 12, 6, ${0.03 + Math.random() * 0.05})`;
    c.lineWidth = 0.6 + Math.random() * 1.4;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= w; x += 36) {
      c.lineTo(x, y + Math.sin(x * 0.018 + i * 0.7) * 2.8);
    }
    c.stroke();
  }
  return { canvas };
}

function roundRectPath(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  wd: number,
  ht: number,
  r: number,
): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + wd, y, x + wd, y + ht, r);
  c.arcTo(x + wd, y + ht, x, y + ht, r);
  c.arcTo(x, y + ht, x, y, r);
  c.arcTo(x, y, x + wd, y, r);
  c.closePath();
}

function deckledPath(c: CanvasRenderingContext2D, x: number, y: number, wd: number, ht: number): void {
  const step = 7;
  c.beginPath();
  c.moveTo(x, y + 3);
  for (let i = 0; i < wd; i += step) c.lineTo(x + i, y + (i % 14 === 0 ? 0 : 1.5));
  c.lineTo(x + wd, y + 1);
  c.lineTo(x + wd, y + ht - 2);
  for (let i = wd; i > 0; i -= step) c.lineTo(x + i, y + ht - (i % 11 === 0 ? 0 : 1.5));
  c.lineTo(x, y + ht);
  c.closePath();
}

function drawLampLight(ctx: CanvasRenderingContext2D, L: SceneLayout): void {
  const lamp = ctx.createRadialGradient(
    L.w * 0.28,
    L.h * 0.12,
    L.w * 0.02,
    L.w * 0.5,
    L.h * 0.55,
    L.w * 0.72,
  );
  lamp.addColorStop(0, "rgba(255, 214, 160, 0.22)");
  lamp.addColorStop(0.45, "rgba(255, 200, 140, 0.08)");
  lamp.addColorStop(1, "rgba(10, 6, 4, 0.55)");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, L.w, L.h);
}

function castShadow(
  ctx: CanvasRenderingContext2D,
  draw: () => void,
  ox = 4,
  oy = 6,
  blur = 12,
): void {
  ctx.save();
  ctx.shadowColor = "rgba(12, 8, 4, 0.45)";
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = ox;
  ctx.shadowOffsetY = oy;
  draw();
  ctx.restore();
  draw();
}

function drawProps(ctx: CanvasRenderingContext2D, L: SceneLayout): void {
  const bx = L.boxLeft + L.boxW;
  const by = L.boxTop + L.boxH * 0.85;

  castShadow(ctx, () => {
    ctx.fillStyle = "#8b7355";
    roundRectPath(ctx, bx + L.boxW * 0.06, by, L.boxW * 0.22, L.boxH * 0.08, 3);
    ctx.fill();
  });
  ctx.fillStyle = "#f0e6d0";
  ctx.beginPath();
  ctx.ellipse(bx + L.boxW * 0.17, by + L.boxH * 0.04, L.boxW * 0.09, L.boxH * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();

  castShadow(ctx, () => {
    ctx.fillStyle = "#c4a574";
    ctx.fillRect(bx + L.boxW * 0.32, by - L.boxH * 0.02, L.boxW * 0.04, L.boxH * 0.14);
    ctx.fillStyle = "#e8c04a";
    roundRectPath(ctx, bx + L.boxW * 0.28, by + L.boxH * 0.11, L.boxW * 0.12, L.boxH * 0.05, 2);
    ctx.fill();
  });

  const px = L.boxLeft - L.boxW * 0.14;
  const py = L.boxTop + L.boxH * 0.55;
  castShadow(ctx, () => {
    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px, py + 40);
    ctx.lineTo(px + 55, py - 30);
    ctx.stroke();
    ctx.fillStyle = "#e8a89a";
    ctx.beginPath();
    ctx.moveTo(px + 55, py - 30);
    ctx.lineTo(px + 48, py - 18);
    ctx.lineTo(px + 62, py - 22);
    ctx.closePath();
    ctx.fill();
  });

  castShadow(ctx, () => {
    ctx.fillStyle = "#8b6a48";
    roundRectPath(ctx, px + 4, py + 48, 22, 14, 3);
    ctx.fill();
    ctx.strokeStyle = "rgba(40, 28, 16, 0.35)";
    ctx.stroke();
  }, 3, 5, 10);
}

function fillPaperRibbon(
  ctx: CanvasRenderingContext2D,
  centerline: { x: number; y: number }[],
  halfW: number,
): void {
  const left: { x: number; y: number }[] = [];
  const right: { x: number; y: number }[] = [];
  for (let i = 0; i < centerline.length; i++) {
    const p = centerline[i]!;
    const prev = centerline[i - 1] ?? p;
    const next = centerline[i + 1] ?? p;
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = (-ty / len) * halfW;
    const ny = (tx / len) * halfW;
    left.push({ x: p.x + nx, y: p.y + ny });
    right.push({ x: p.x - nx, y: p.y - ny });
  }
  ctx.beginPath();
  ctx.moveTo(left[0]!.x, left[0]!.y);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i]!.x, left[i]!.y);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i]!.x, right[i]!.y);
  ctx.closePath();
  ctx.fill();
}

function drawOutPaper(ctx: CanvasRenderingContext2D, L: SceneLayout, scroll: number, now: number): void {
  const halfW = L.stripH * 0.34;
  const exitLen = L.boxW * 0.085;
  const curlR = Math.min(L.stripH * 0.42, L.boxW * 0.07);
  const drift = Math.sin(scroll * 0.08 + now * 0.001) * 0.6;
  const mouthX = L.boxLeft + L.boxW * 0.075;

  const centerline: { x: number; y: number }[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (t <= 0.55) {
      const u = t / 0.55;
      centerline.push({
        x: L.outX - u * exitLen + drift * u,
        y: L.outY + u * 1.2,
      });
    } else {
      const u = (t - 0.55) / 0.45;
      const ang = u * Math.PI * 0.48;
      const baseX = L.outX - exitLen;
      const baseY = L.outY + 1.2;
      centerline.push({
        x: baseX - curlR * Math.sin(ang) + drift,
        y: baseY + curlR * (1 - Math.cos(ang)) * 0.38,
      });
    }
  }

  const drawRibbon = () => {
    const grad = ctx.createLinearGradient(L.outX, L.outY - halfW, L.outX - exitLen - curlR, L.outY + curlR);
    grad.addColorStop(0, "#fcf6ea");
    grad.addColorStop(0.55, "#efe2c8");
    grad.addColorStop(1, "#dcc8a4");
    ctx.fillStyle = grad;
    fillPaperRibbon(ctx, centerline, halfW);
    ctx.strokeStyle = "rgba(90, 70, 48, 0.22)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, L.outY - L.stripH * 1.1, mouthX, L.stripH * 2.2);
  ctx.clip();
  castShadow(ctx, drawRibbon, 2, 4, 8);
  ctx.restore();
}

function drawGear(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number, brass = true): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  if (brass) {
    g.addColorStop(0, "#f0d890");
    g.addColorStop(0.5, "#b89250");
    g.addColorStop(1, "#6e5428");
  } else {
    g.addColorStop(0, "#a08050");
    g.addColorStop(1, "#4a3420");
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  const teeth = 12;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.32) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    ctx.lineTo(Math.cos(a0) * r * 1.2, Math.sin(a0) * r * 1.2);
    ctx.lineTo(Math.cos(a1) * r * 1.2, Math.sin(a1) * r * 1.2);
    ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(20,12,6,0.35)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStarWheel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const cyl = ctx.createLinearGradient(-r * 1.4, 0, r * 1.4, 0);
  cyl.addColorStop(0, "#7a6030");
  cyl.addColorStop(0.25, "#f2e0a8");
  cyl.addColorStop(0.55, "#c9a85a");
  cyl.addColorStop(1, "#5c4520");
  ctx.fillStyle = cyl;
  roundRectPath(ctx, -r * 1.35, -r * 0.55, r * 2.7, r * 1.1, r * 0.25);
  ctx.fill();
  ctx.fillStyle = "#d4b060";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = i % 2 === 0 ? r * 0.75 : r * 0.4;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr * 0.55;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawComb(
  ctx: CanvasRenderingContext2D,
  L: SceneLayout,
  st: DrawState,
  x: number,
  y: number,
  width: number,
): void {
  const tineW = width / (TINE_COUNT * 1.04);
  for (let i = 0; i < TINE_COUNT; i++) {
    const phase = st.tinePhase[i] ?? 0;
    const tx = x + i * tineW * 1.04;
    const len = L.boxH * 0.2;
    const grad = ctx.createLinearGradient(tx, y, tx + phase * 10, y + len);
    grad.addColorStop(0, "#f2f4f8");
    grad.addColorStop(0.45, "#b8bec8");
    grad.addColorStop(1, "#6a7078");
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.6, tineW * 0.42);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx + phase * 11, y + len);
    ctx.stroke();
  }
  const brass = ctx.createLinearGradient(x, y, x + width, y);
  brass.addColorStop(0, "#a88648");
  brass.addColorStop(0.4, "#f4e4b0");
  brass.addColorStop(1, "#7a5c28");
  ctx.fillStyle = brass;
  ctx.fillRect(x - 5, y - 8, width + 10, 10);
}

function drawMusicBox(ctx: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { boxLeft: bx, boxTop: by, boxW: bw, boxH: bh } = L;

  castShadow(
    ctx,
    () => {
      const side = ctx.createLinearGradient(bx + bw, by, bx + bw + bw * 0.08, by);
      side.addColorStop(0, "#2a180f");
      side.addColorStop(1, "#1a0e08");
      ctx.fillStyle = side;
      ctx.fillRect(bx + bw * 0.94, by + bh * 0.06, bw * 0.08, bh * 0.82);

      const face = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      face.addColorStop(0, "#5c3824");
      face.addColorStop(0.35, "#4a2c1c");
      face.addColorStop(0.7, "#3a2216");
      face.addColorStop(1, "#2a160e");
      roundRectPath(ctx, bx, by, bw, bh, 10);
      ctx.fillStyle = face;
      ctx.fill();

      ctx.strokeStyle = "rgba(255,220,170,0.12)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, bx + 4, by + 4, bw - 8, bh - 8, 8);
      ctx.stroke();

      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.lineWidth = 3;
      roundRectPath(ctx, bx, by, bw, bh, 10);
      ctx.stroke();
    },
    8,
    14,
    22,
  );

  const lid = ctx.createLinearGradient(bx, by, bx, by + bh * 0.2);
  lid.addColorStop(0, "#6d4530");
  lid.addColorStop(1, "#3e2618");
  roundRectPath(ctx, bx + bw * 0.05, by + bh * 0.04, bw * 0.9, bh * 0.16, 5);
  ctx.fillStyle = lid;
  ctx.fill();

  drawComb(ctx, L, st, bx + bw * 0.14, by + bh * 0.28, bw * 0.38);

  const slotY = L.inStripTop;
  ctx.fillStyle = "#120a06";
  roundRectPath(ctx, bx + bw * 0.02, slotY - 3, bw * 0.07, L.stripH + 6, 2);
  ctx.fill();
  roundRectPath(ctx, bx + bw * 0.52, slotY - 3, bw * 0.1, L.stripH + 6, 2);
  ctx.fill();

  drawStarWheel(ctx, bx + bw * 0.48, by + bh * 0.56, bh * 0.07, st.starAngle);
  drawGear(ctx, bx + bw * 0.62, by + bh * 0.62, bh * 0.055, st.gearAngle, true);
  drawGear(ctx, bx + bw * 0.56, by + bh * 0.64, bh * 0.035, -st.gearAngle * 1.7, false);

  const arm = L.crankR * 1.65;
  const hx = L.crankCx + Math.cos(st.crankAngle) * arm;
  const hy = L.crankCy + Math.sin(st.crankAngle) * arm * 0.62;

  ctx.strokeStyle = "#8a6838";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(L.crankCx, L.crankCy);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  castShadow(
    ctx,
    () => {
      const knob = ctx.createRadialGradient(hx - 3, hy - 4, 2, hx, hy, L.crankKnobR);
      knob.addColorStop(0, "#e8c890");
      knob.addColorStop(0.45, "#9a6838");
      knob.addColorStop(1, "#3e2810");
      ctx.fillStyle = knob;
      ctx.beginPath();
      ctx.arc(hx, hy, L.crankKnobR, 0, Math.PI * 2);
      ctx.fill();
    },
    2,
    4,
    8,
  );
  ctx.fillStyle = "rgba(255,240,200,0.15)";
  ctx.beginPath();
  ctx.arc(hx - L.crankKnobR * 0.25, hy - L.crankKnobR * 0.3, L.crankKnobR * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawHole(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  squash: number,
  desk: DeskTexture,
  L: SceneLayout,
  dpr: number,
): void {
  const sy = cy + squash * 2.5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(desk.canvas, 0, 0, L.w * dpr, L.h * dpr, 0, 0, L.w, L.h);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(cx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = "rgba(55, 40, 25, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 2; a += 0.35) {
    const jitter = 0.75 + Math.sin(a * 5) * 0.12;
    const rx = cx + Math.cos(a) * r * jitter;
    const ry = sy + Math.sin(a) * r * jitter * 0.85;
    if (a === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.beginPath();
  ctx.ellipse(cx, sy + r * 0.35, r * 1.1, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawInputStrip(
  ctx: CanvasRenderingContext2D,
  L: SceneLayout,
  st: DrawState,
  desk: DeskTexture,
  dpr: number,
): void {
  const flutter = st.reducedMotion ? 0 : Math.sin(st.now * 0.0022) * 0.8;
  const { inStripLeft, inStripTop, inStripWidth, stripH, cellW, cellH } = L;

  ctx.save();
  ctx.translate(0, flutter);

  const paperGrad = ctx.createLinearGradient(inStripLeft, inStripTop, inStripLeft, inStripTop + stripH);
  paperGrad.addColorStop(0, "#fcf6ea");
  paperGrad.addColorStop(0.5, "#f0e4cc");
  paperGrad.addColorStop(1, "#e0d0b0");
  deckledPath(ctx, inStripLeft, inStripTop, inStripWidth, stripH);
  ctx.fillStyle = paperGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 70, 48, 0.4)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  deckledPath(ctx, inStripLeft, inStripTop, inStripWidth, stripH);
  ctx.clip();

  const labelW = cellW * 1.45;
  ctx.fillStyle = "rgba(235, 220, 195, 0.85)";
  ctx.fillRect(inStripLeft, inStripTop, labelW, stripH);

  ctx.font = '9px "Courier Prime", monospace';
  ctx.fillStyle = "rgba(70, 55, 35, 0.65)";
  for (let row = 0; row < TINE_COUNT; row++) {
    const y = inStripTop + row * cellH + cellH * 0.72;
    ctx.fillText(rowLabel(row), inStripLeft + 4, y);
  }

  const beatIdx = ((Math.floor(st.scrollBeat + 0.35) % BEAT_COLS) + BEAT_COLS) % BEAT_COLS;
  for (let row = 0; row < TINE_COUNT; row++) {
    const fade = st.rowHighlight.get(row) ?? 0;
    if (fade > 0) {
      ctx.fillStyle = `rgba(210, 170, 90, ${fade * 0.22})`;
      ctx.fillRect(inStripLeft + labelW, inStripTop + row * cellH, inStripWidth - labelW, cellH);
    }
  }

  const startCol = Math.floor(st.scrollBeat) - 1;
  const visibleCols = Math.ceil((inStripWidth - labelW) / cellW) + 2;
  for (let vi = 0; vi < visibleCols; vi++) {
    const col = ((startCol + vi) % BEAT_COLS + BEAT_COLS) % BEAT_COLS;
    const x = inStripLeft + labelW + vi * cellW - (st.scrollBeat % 1) * cellW;

    if (col % 4 === 0 && x >= inStripLeft + labelW) {
      ctx.fillStyle = "rgba(80, 60, 40, 0.4)";
      ctx.font = '8px "Courier Prime", monospace';
      ctx.fillText(String(col + 1), x + 2, inStripTop + 10);
    }

    ctx.strokeStyle = "rgba(120, 100, 72, 0.14)";
    ctx.beginPath();
    ctx.moveTo(x + cellW, inStripTop);
    ctx.lineTo(x + cellW, inStripTop + stripH);
    ctx.stroke();

    for (let row = 0; row < TINE_COUNT; row++) {
      const y = inStripTop + row * cellH;
      const cx = x + cellW * 0.5;
      const cy = y + cellH * 0.5;
      const key = `${row},${col}`;
      const squash = st.punchSquash.get(key) ?? 0;

      if (st.holes[row][col]) {
        const r = cellW * 0.3 * (1 + squash * 0.2);
        drawHole(ctx, cx, cy, r, squash, desk, L, dpr);
      } else if (squash > 0 && squash < 0.95) {
        ctx.fillStyle = "rgba(252, 246, 234, 0.95)";
        roundRectPath(ctx, cx - cellW * 0.24, cy - cellH * 0.22, cellW * 0.48, cellH * 0.44, 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(140, 120, 90, 0.55)";
        ctx.stroke();
      }
    }
  }

  for (let row = 1; row < TINE_COUNT; row++) {
    const y = inStripTop + row * cellH;
    ctx.strokeStyle = "rgba(120, 100, 72, 0.16)";
    ctx.beginPath();
    ctx.moveTo(inStripLeft, y);
    ctx.lineTo(inStripLeft + inStripWidth, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(160, 120, 70, 0.55)";
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(L.combX, inStripTop);
  ctx.lineTo(L.combX, inStripTop + stripH);
  ctx.stroke();
  ctx.setLineDash([]);

  if (beatIdx >= 0) {
    ctx.fillStyle = "rgba(90, 55, 30, 0.75)";
    ctx.beginPath();
    ctx.moveTo(L.combX - 7, inStripTop - 10);
    ctx.lineTo(L.combX + 7, inStripTop - 10);
    ctx.lineTo(L.combX, inStripTop - 2);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'italic 10px "IBM Plex Serif", serif';
    ctx.fillText("now playing", L.combX - 26, inStripTop - 14);
  }

  ctx.restore();
  ctx.restore();
}

function drawChads(ctx: CanvasRenderingContext2D, chads: Chad[]): void {
  for (const c of chads) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = "#f8edd6";
    ctx.strokeStyle = "rgba(50, 38, 25, 0.5)";
    ctx.lineWidth = 0.6;
    const ww = c.r * 2.2;
    const hh = c.r * 1.35;
    ctx.fillRect(-ww / 2, -hh / 2, ww, hh);
    ctx.strokeRect(-ww / 2, -hh / 2, ww, hh);
    ctx.restore();
  }
}

function drawTag(ctx: CanvasRenderingContext2D, t: TagRect, pressed: boolean): void {
  ctx.save();
  ctx.translate(t.x + t.w / 2, t.y + t.h / 2);
  ctx.rotate((t.rot * Math.PI) / 180);
  const grad = ctx.createLinearGradient(0, -t.h / 2, 0, t.h / 2);
  grad.addColorStop(0, pressed ? "#e0d0b4" : "#faf5ea");
  grad.addColorStop(1, pressed ? "#cbb896" : "#e8dcc8");
  ctx.fillStyle = grad;
  roundRectPath(ctx, -t.w / 2, -t.h / 2, t.w, t.h, 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 70, 48, 0.45)";
  ctx.stroke();
  ctx.fillStyle = "#2a2218";
  ctx.font = '11px "Courier Prime", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(t.label.toUpperCase(), 0, 1);
  ctx.restore();
}

function drawTuneCard(ctx: CanvasRenderingContext2D, L: SceneLayout, tags: TagRect[], autoOn: boolean): void {
  const c = L.tuneCard;
  castShadow(ctx, () => {
    const g = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
    g.addColorStop(0, "#faf4e6");
    g.addColorStop(1, "#e6d6bc");
    roundRectPath(ctx, c.x, c.y, c.w, c.h, 4);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(80,60,40,0.3)";
    ctx.stroke();
  });

  ctx.fillStyle = "rgba(42, 34, 24, 0.85)";
  ctx.font = 'italic 13px "IBM Plex Serif", serif';
  ctx.fillText("Twinkle, Little Star", c.x + 12, c.y + 22);
  ctx.font = '9px "Courier Prime", monospace';
  ctx.fillStyle = "rgba(70,55,35,0.55)";
  ctx.fillText("punch · crank · listen", c.x + 12, c.y + 38);

  for (const t of tags) {
    const pressed = t.id === "auto" && autoOn;
    const label = t.id === "auto" ? (autoOn ? "Auto crank · on" : "Auto crank · off") : t.label;
    drawTag(ctx, { ...t, label }, pressed);
  }
}

export function paintScene(
  ctx: CanvasRenderingContext2D,
  L: SceneLayout,
  st: DrawState,
  desk: DeskTexture,
  dpr: number,
  breath: number,
): void {
  ctx.save();
  const scale = 1 + breath;
  ctx.translate(L.w / 2, L.h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-L.w / 2, -L.h / 2);

  ctx.drawImage(desk.canvas, 0, 0, L.w, L.h);
  drawLampLight(ctx, L);
  drawProps(ctx, L);
  drawInputStrip(ctx, L, st, desk, dpr);
  drawMusicBox(ctx, L, st);
  drawOutPaper(ctx, L, st.scrollBeat, st.now);
  drawChads(ctx, st.chads);
  drawTuneCard(ctx, L, L.tags, st.autoCrank);

  ctx.restore();
}