import { BEAT_COLS, TINE_COUNT, rowLabel } from "./notes";
import type { Chad } from "./chads";
import type { HoleGrid } from "./tunes";
import type { SceneLayout, TagRect } from "./layout";

export type DrawState = {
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

function paperGradient(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): CanvasGradient {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, "#fcf6ea");
  g.addColorStop(0.5, "#f0e4cc");
  g.addColorStop(1, "#e0d0b0");
  return g;
}

function fillPaperRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wd: number,
  ht: number,
): void {
  ctx.fillStyle = paperGradient(ctx, x, y, ht);
  ctx.fillRect(x, y, wd, ht);
  ctx.strokeStyle = "rgba(90, 70, 48, 0.22)";
  ctx.strokeRect(x + 0.5, y + 0.5, wd - 1, ht - 1);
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

function drawTakeUpSpool(ctx: CanvasRenderingContext2D, L: SceneLayout): void {
  const { stripH, stripExitX, spoolX, spoolY, spoolR, inStripTop } = L;
  const tailLeft = spoolX - spoolR * 0.35;
  fillPaperRect(ctx, tailLeft, inStripTop, stripExitX - tailLeft, stripH);

  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.beginPath();
  ctx.ellipse(spoolX + spoolR * 0.15, inStripTop + stripH + 5, spoolR * 1.05, stripH * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  castShadow(ctx, () => {
    const wood = ctx.createLinearGradient(spoolX - spoolR, spoolY, spoolX + spoolR, spoolY);
    wood.addColorStop(0, "#5a3c28");
    wood.addColorStop(0.5, "#7a5538");
    wood.addColorStop(1, "#3e2818");
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.arc(spoolX, spoolY, spoolR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a180f";
    ctx.beginPath();
    ctx.arc(spoolX, spoolY, spoolR * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }, 3, 5, 10);

  const shade = ctx.createLinearGradient(tailLeft, inStripTop, stripExitX, inStripTop);
  shade.addColorStop(0, "rgba(0,0,0,0.06)");
  shade.addColorStop(0.55, "rgba(255,255,255,0.04)");
  shade.addColorStop(1, "rgba(0,0,0,0.05)");
  ctx.fillStyle = shade;
  ctx.fillRect(tailLeft, inStripTop, stripExitX - tailLeft, stripH);
}

function drawProps(ctx: CanvasRenderingContext2D, L: SceneLayout): void {
  const bx = L.boxLeft + L.boxW * 0.92;
  const by = L.boxTop + L.boxH * 1.02;

  castShadow(ctx, () => {
    const brass = ctx.createLinearGradient(bx, by, bx + 36, by + 50);
    brass.addColorStop(0, "#f0dfa0");
    brass.addColorStop(0.5, "#b89250");
    brass.addColorStop(1, "#6e5428");
    ctx.fillStyle = brass;
    roundRectPath(ctx, bx, by, 34, 48, 4);
    ctx.fill();
    ctx.fillStyle = "#1a1008";
    ctx.beginPath();
    ctx.ellipse(bx + 17, by + 28, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2e8d0";
    ctx.fillRect(bx + 8, by + 4, 18, 10);
  });

  const px = L.boxLeft + L.boxW * 1.05;
  const py = L.boxTop + L.boxH * 0.92;
  castShadow(ctx, () => {
    ctx.strokeStyle = "#c4956a";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px, py + 55);
    ctx.lineTo(px + 62, py - 18);
    ctx.stroke();
    ctx.fillStyle = "#e8a89a";
    ctx.beginPath();
    ctx.moveTo(px + 62, py - 18);
    ctx.lineTo(px + 54, py - 8);
    ctx.lineTo(px + 68, py - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,240,220,0.35)";
    ctx.fillRect(px + 8, py + 40, 38, 5);
  }, 2, 4, 8);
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
  ctx.fillStyle = "rgba(0,0,0,1)";
  ctx.globalCompositeOperation = "destination-out";
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.clip();
  ctx.drawImage(desk.canvas, 0, 0, L.w * dpr, L.h * dpr, 0, 0, L.w, L.h);
  ctx.restore();

  ctx.strokeStyle = "rgba(45, 32, 20, 0.65)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 2; a += 0.3) {
    const jitter = 0.72 + Math.sin(a * 6) * 0.14;
    const rx = cx + Math.cos(a) * r * jitter;
    const ry = sy + Math.sin(a) * r * jitter * 0.88;
    if (a === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.beginPath();
  ctx.ellipse(cx, sy + r * 0.38, r * 1.15, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStripCells(
  ctx: CanvasRenderingContext2D,
  L: SceneLayout,
  st: DrawState,
  desk: DeskTexture,
  dpr: number,
): void {
  const flutter = st.reducedMotion ? 0 : Math.sin(st.now * 0.0022) * 0.7;
  const { inStripLeft, inStripTop, inStripWidth, stripH, cellW, cellH } = L;

  ctx.save();
  ctx.translate(0, flutter);
  ctx.beginPath();
  ctx.rect(inStripLeft, inStripTop, inStripWidth, stripH);
  ctx.clip();

  fillPaperRect(ctx, inStripLeft, inStripTop, inStripWidth, stripH);

  const labelW = cellW * 1.5;
  ctx.fillStyle = "rgba(235, 220, 195, 0.88)";
  ctx.fillRect(inStripLeft, inStripTop, labelW, stripH);

  ctx.font = '9px "Courier Prime", monospace';
  ctx.fillStyle = "rgba(70, 55, 35, 0.65)";
  ctx.textAlign = "left";
  for (let row = 0; row < TINE_COUNT; row++) {
    ctx.fillText(rowLabel(row), inStripLeft + 5, inStripTop + row * cellH + cellH * 0.74);
  }

  for (let row = 0; row < TINE_COUNT; row++) {
    const fade = st.rowHighlight.get(row) ?? 0;
    if (fade > 0) {
      ctx.fillStyle = `rgba(210, 170, 90, ${fade * 0.22})`;
      ctx.fillRect(inStripLeft + labelW, inStripTop + row * cellH, inStripWidth - labelW, cellH);
    }
  }

  const startCol = Math.floor(st.scrollBeat) - 1;
  const visibleCols = Math.ceil((inStripWidth - labelW) / cellW) + 3;

  for (let vi = 0; vi < visibleCols; vi++) {
    const col = ((startCol + vi) % BEAT_COLS + BEAT_COLS) % BEAT_COLS;
    const x = inStripLeft + labelW + vi * cellW - (st.scrollBeat % 1) * cellW;

    if (col % 4 === 0 && x >= inStripLeft + labelW - cellW) {
      ctx.fillStyle = "rgba(80, 60, 40, 0.42)";
      ctx.font = '8px "Courier Prime", monospace';
      ctx.fillText(String(col + 1), x + 3, inStripTop + 11);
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
        const r = Math.min(cellW, cellH) * 0.48 * (1 + squash * 0.1);
        drawHole(ctx, cx, cy, r, squash, desk, L, dpr);
      } else if (squash > 0 && squash < 0.95) {
        ctx.fillStyle = "rgba(252, 246, 234, 0.95)";
        roundRectPath(ctx, cx - cellW * 0.28, cy - cellH * 0.25, cellW * 0.56, cellH * 0.5, 2);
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

  ctx.fillStyle = "rgba(90, 55, 30, 0.75)";
  ctx.beginPath();
  ctx.moveTo(L.combX - 7, inStripTop - 10);
  ctx.lineTo(L.combX + 7, inStripTop - 10);
  ctx.lineTo(L.combX, inStripTop - 2);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'italic 10px "IBM Plex Serif", serif';
  ctx.fillText("now playing", L.combX - 26, inStripTop - 14);

  ctx.restore();
}

function drawGear(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number, brass = true): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, brass ? "#f0d890" : "#a08050");
  g.addColorStop(0.5, brass ? "#b89250" : "#6a5030");
  g.addColorStop(1, "#4a3420");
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
  ctx.restore();
}

function drawComb(ctx: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const x = L.combX - L.combWidth * 0.5;
  const y = L.combY;
  const width = L.combWidth;
  const tineW = width / (TINE_COUNT * 1.04);
  for (let i = 0; i < TINE_COUNT; i++) {
    const phase = st.tinePhase[i] ?? 0;
    const tx = x + i * tineW * 1.04 + tineW * 0.5;
    const tipY = L.inStripTop + L.stripH * 0.35;
    const grad = ctx.createLinearGradient(tx, y, tx + phase * 12, tipY);
    grad.addColorStop(0, "#f2f4f8");
    grad.addColorStop(0.45, "#b8bec8");
    grad.addColorStop(1, "#6a7078");
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(2, tineW * 0.48);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx + phase * 12, tipY);
    ctx.stroke();
  }
  const brass = ctx.createLinearGradient(x, y, x + width, y);
  brass.addColorStop(0, "#a88648");
  brass.addColorStop(0.4, "#f4e4b0");
  brass.addColorStop(1, "#7a5c28");
  ctx.fillStyle = brass;
  ctx.fillRect(x - 6, y - 10, width + 12, 12);
}

function drawOpenLid(ctx: CanvasRenderingContext2D, L: SceneLayout): void {
  const { boxLeft: bx, boxTop: by, boxW: bw, boxH: bh } = L;
  ctx.save();
  const hingeX = bx + bw * 0.08;
  const hingeY = by + bh * 0.22;
  ctx.translate(hingeX, hingeY);
  ctx.rotate(-0.45);
  ctx.translate(-hingeX, -hingeY);
  const lid = ctx.createLinearGradient(bx, by, bx, by + bh * 0.2);
  lid.addColorStop(0, "#6d4530");
  lid.addColorStop(1, "#3e2618");
  roundRectPath(ctx, bx + bw * 0.04, by + bh * 0.01, bw * 0.92, bh * 0.19, 5);
  ctx.fillStyle = lid;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.stroke();

  const cardX = bx + bw * 0.14;
  const cardY = by + bh * 0.04;
  roundRectPath(ctx, cardX, cardY, bw * 0.62, bh * 0.12, 3);
  ctx.fillStyle = "#faf3e6";
  ctx.fill();
  ctx.strokeStyle = "rgba(80,60,40,0.25)";
  ctx.stroke();
  ctx.fillStyle = "#2a2018";
  ctx.font = 'italic 15px "IBM Plex Serif", serif';
  ctx.fillText("Twinkle, Little Star", cardX + 14, cardY + bh * 0.075);

  const plate = ctx.createLinearGradient(bx + bw * 0.78, by, bx + bw * 0.9, by + bh * 0.08);
  plate.addColorStop(0, "#c9a85a");
  plate.addColorStop(0.5, "#f2e4b8");
  plate.addColorStop(1, "#8a6838");
  roundRectPath(ctx, bx + bw * 0.76, by + bh * 0.05, bw * 0.18, bh * 0.06, 2);
  ctx.fillStyle = plate;
  ctx.fill();
  ctx.font = '8px "Courier Prime", monospace';
  ctx.fillStyle = "rgba(40,30,18,0.8)";
  ctx.fillText("No. 7", bx + bw * 0.8, by + bh * 0.095);
  ctx.restore();
}

function drawMusicBoxShell(ctx: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { boxLeft: bx, boxTop: by, boxW: bw, boxH: bh, inStripTop, stripH, windowLeft, windowWidth } = L;

  castShadow(
    ctx,
    () => {
      const face = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      face.addColorStop(0, "#5c3824");
      face.addColorStop(0.35, "#4a2c1c");
      face.addColorStop(1, "#2a160e");
      roundRectPath(ctx, bx, by, bw, bh, 10);
      ctx.fillStyle = face;
      ctx.fill();
    },
    8,
    14,
    22,
  );

  ctx.fillStyle = "#3d2618";
  ctx.fillRect(bx, by, bw, inStripTop - by - 3);
  ctx.fillRect(bx, inStripTop + stripH + 3, bw, by + bh - (inStripTop + stripH) - 3);
  ctx.fillRect(windowLeft + windowWidth, inStripTop - 2, bx + bw - (windowLeft + windowWidth), stripH + 4);

  ctx.fillStyle = "rgba(12, 7, 4, 0.35)";
  ctx.fillRect(windowLeft, inStripTop - 1, windowWidth, stripH + 2);

  ctx.fillStyle = "#2a180f";
  ctx.fillRect(bx, inStripTop - 8, 10, stripH + 16);
  ctx.fillRect(bx + bw - 10, inStripTop - 8, 10, stripH + 16);

  drawStarWheel(ctx, bx + bw * 0.5, by + bh * 0.6, bh * 0.065, st.starAngle);
  drawGear(ctx, bx + bw * 0.64, by + bh * 0.66, bh * 0.052, st.gearAngle, true);
  drawGear(ctx, bx + bw * 0.58, by + bh * 0.68, bh * 0.034, -st.gearAngle * 1.7, false);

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

  ctx.strokeStyle = "rgba(255,220,170,0.1)";
  ctx.lineWidth = 2;
  roundRectPath(ctx, bx + 4, by + 4, bw - 8, bh - 8, 8);
  ctx.stroke();

  drawOpenLid(ctx, L);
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
  ctx.font = '10px "Courier Prime", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(t.label.toUpperCase(), 0, 1);
  ctx.restore();
}

function drawTuneCard(ctx: CanvasRenderingContext2D, L: SceneLayout, autoOn: boolean): void {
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
  ctx.textAlign = "left";
  ctx.fillText("Controls", c.x + 12, c.y + 22);
  ctx.font = '9px "Courier Prime", monospace';
  ctx.fillStyle = "rgba(70,55,35,0.55)";
  ctx.fillText("punch · crank · listen", c.x + 12, c.y + 38);
  for (const t of L.tags) {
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
  drawTakeUpSpool(ctx, L);
  drawStripCells(ctx, L, st, desk, dpr);
  drawMusicBoxShell(ctx, L, st);
  ctx.save();
  ctx.beginPath();
  ctx.rect(L.windowLeft, L.inStripTop, L.windowWidth, L.stripH);
  ctx.clip();
  ctx.fillStyle = "rgba(8, 5, 3, 0.2)";
  ctx.fillRect(L.windowLeft, L.inStripTop, L.windowWidth, L.stripH);
  drawComb(ctx, L, st);
  ctx.restore();
  drawProps(ctx, L);
  drawChads(ctx, st.chads);
  drawTuneCard(ctx, L, st.autoCrank);

  ctx.restore();
}