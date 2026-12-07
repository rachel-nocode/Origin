import { BEAT_COLS, TINE_COUNT, rowLabel } from "./notes";
import type { Chad } from "./chads";
import type { HoleGrid } from "./tunes";
import { columnX, crankKnobXY, type SceneLayout } from "./layout";

export type DrawState = {
  scrollBeat: number;
  crankAngle: number;
  tinePhase: number[];
  holes: HoleGrid;
  punchSquash: Map<string, number>;
  chads: Chad[];
  rowHighlight: Map<number, number>;
  tuneName: string;
  now: number;
  reducedMotion: boolean;
};

export type Backdrop = { canvas: HTMLCanvasElement };

const C = {
  ink: "#120d0b",
  walnutDark: "#2a170e",
  walnut: "#4a2a19",
  walnutLight: "#6e4128",
  velvet: "#173029",
  velvetDeep: "#0c1c18",
  brassDark: "#7a5a26",
  brass: "#c39a4c",
  brassLight: "#f1dc9c",
  steelDark: "#5b636d",
  steel: "#b9c1ca",
  steelLight: "#f4f7fa",
  paper: "#f3ead6",
  paperShade: "#e4d6b8",
  paperLine: "rgba(110, 86, 58, 0.16)",
  hole: "#140e0b",
  glow: "255, 196, 110",
};

const SERIF = '"Fraunces", "Iowan Old Style", Georgia, serif';
const MONO = '"DM Mono", ui-monospace, monospace';

/* ───────────── helpers ───────────── */

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function linear(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

function withShadow(c: CanvasRenderingContext2D, blur: number, ox: number, oy: number, alpha: number, draw: () => void): void {
  c.save();
  c.shadowColor = `rgba(0,0,0,${alpha})`;
  c.shadowBlur = blur;
  c.shadowOffsetX = ox;
  c.shadowOffsetY = oy;
  draw();
  c.restore();
}

function brassFill(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): CanvasGradient {
  return linear(c, x, y, x + w * 0.4, y + h, [
    [0, C.brassLight],
    [0.35, C.brass],
    [0.7, C.brassDark],
    [1, "#a37f3c"],
  ]);
}

function screw(c: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number): void {
  c.fillStyle = linear(c, x - r, y - r, x + r, y + r, [
    [0, C.brassLight],
    [1, C.brassDark],
  ]);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(40,24,8,0.7)";
  c.lineWidth = Math.max(1, r * 0.28);
  c.beginPath();
  c.moveTo(x + Math.cos(angle) * r * 0.75, y + Math.sin(angle) * r * 0.75);
  c.lineTo(x - Math.cos(angle) * r * 0.75, y - Math.sin(angle) * r * 0.75);
  c.stroke();
}

/** Seeded pseudo-random so wood grain is stable across resizes. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function woodGrain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, vertical = false): void {
  const r = rng(seed);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  const lines = Math.ceil((vertical ? w : h) / 3);
  for (let i = 0; i < lines; i++) {
    const p = r() * (vertical ? w : h);
    c.strokeStyle = r() > 0.5 ? `rgba(20,8,2,${0.08 + r() * 0.14})` : `rgba(255,200,150,${0.03 + r() * 0.05})`;
    c.lineWidth = 0.5 + r() * 1.3;
    const amp = 1 + r() * 3;
    const freq = 0.004 + r() * 0.01;
    const ph = r() * 10;
    c.beginPath();
    const len = vertical ? h : w;
    for (let t = 0; t <= len; t += 10) {
      const d = p + Math.sin(t * freq + ph) * amp;
      if (vertical) c.lineTo(x + d, y + t);
      else c.lineTo(x + t, y + d);
    }
    c.stroke();
  }
  c.restore();
}

/* ───────────── backdrop ───────────── */

export function buildBackdrop(L: SceneLayout, dpr: number): Backdrop {
  const { w, h } = L;
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  const c = canvas.getContext("2d")!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  c.fillStyle = C.ink;
  c.fillRect(0, 0, w, h);

  // Warm pool of lamp light centred on the box.
  const cx = L.boxLeft + L.boxW * 0.55;
  const cy = L.boxTop + L.boxH * 0.35;
  const spot = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
  spot.addColorStop(0, "rgba(120, 78, 46, 0.55)");
  spot.addColorStop(0.35, "rgba(70, 44, 28, 0.35)");
  spot.addColorStop(1, "rgba(0, 0, 0, 0)");
  c.fillStyle = spot;
  c.fillRect(0, 0, w, h);

  // Fine film grain.
  const n = document.createElement("canvas");
  n.width = n.height = 160;
  const nc = n.getContext("2d")!;
  const img = nc.createImageData(160, 160);
  const r = rng(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 14;
  }
  nc.putImageData(img, 0, 0);
  c.fillStyle = c.createPattern(n, "repeat")!;
  c.fillRect(0, 0, w, h);

  // Vignette.
  const vig = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.8);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.6)");
  c.fillStyle = vig;
  c.fillRect(0, 0, w, h);

  return { canvas };
}

/* ───────────── box ───────────── */

function drawLid(c: CanvasRenderingContext2D, L: SceneLayout, tuneName: string): void {
  const { boxLeft: x, boxTop: y, boxW: w, lidH } = L;
  const inset = w * 0.035;
  const top = y - lidH;

  const lidPath = () => {
    c.beginPath();
    c.moveTo(x + inset, top);
    c.lineTo(x + w - inset, top);
    c.lineTo(x + w, y);
    c.lineTo(x, y);
    c.closePath();
  };

  withShadow(c, 30, 0, -6, 0.45, () => {
    lidPath();
    c.fillStyle = C.walnut;
    c.fill();
  });
  lidPath();
  c.fillStyle = linear(c, 0, top, 0, y, [
    [0, "#3a2114"],
    [1, C.walnutLight],
  ]);
  c.fill();
  c.save();
  lidPath();
  c.clip();
  woodGrain(c, x, top, w, lidH, 11);
  c.restore();

  // Inset panel: brass-ruled paper label.
  const px = x + w * 0.2;
  const pw = w * 0.6;
  const py = top + lidH * 0.2;
  const ph = lidH * 0.56;
  withShadow(c, 8, 0, 3, 0.35, () => {
    rr(c, px, py, pw, ph, 3);
    c.fillStyle = C.paper;
    c.fill();
  });
  c.strokeStyle = C.brass;
  c.lineWidth = 1.5;
  rr(c, px + 5, py + 5, pw - 10, ph - 10, 2);
  c.stroke();

  c.fillStyle = "#2b1d14";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `italic 400 ${Math.round(ph * 0.3)}px ${SERIF}`;
  c.fillText(tuneName, px + pw / 2, py + ph * 0.44);
  c.font = `500 ${Math.round(ph * 0.12)}px ${MONO}`;
  c.fillStyle = "rgba(60, 42, 28, 0.6)";
  c.fillText("NO. 7  ·  FIFTEEN-NOTE COMB", px + pw / 2, py + ph * 0.76);

  // Hinges.
  for (const hx of [x + w * 0.14, x + w * 0.86]) {
    const hw = w * 0.08;
    rr(c, hx - hw / 2, y - 5, hw, 10, 2);
    c.fillStyle = brassFill(c, hx - hw / 2, y - 5, hw, 10);
    c.fill();
  }
}

function drawBoxBody(c: CanvasRenderingContext2D, L: SceneLayout): void {
  const { boxLeft: x, boxTop: y, boxW: w, boxH: h, frame: f } = L;
  const r = f * 0.7;

  // Ground shadow.
  withShadow(c, 60, 0, 28, 0.7, () => {
    rr(c, x, y, w, h, r);
    c.fillStyle = C.walnutDark;
    c.fill();
  });

  rr(c, x, y, w, h, r);
  c.fillStyle = linear(c, x, y, x + w, y + h, [
    [0, C.walnutLight],
    [0.5, C.walnut],
    [1, C.walnutDark],
  ]);
  c.fill();
  c.save();
  rr(c, x, y, w, h, r);
  c.clip();
  woodGrain(c, x, y, w, h, 23);
  c.restore();

  // Brass inlay line around the rim.
  c.strokeStyle = "rgba(214, 172, 96, 0.55)";
  c.lineWidth = 1;
  rr(c, x + f * 0.32, y + f * 0.32, w - f * 0.64, h - f * 0.64, r * 0.6);
  c.stroke();

  // Velvet well.
  const ix = x + f;
  const iy = y + f;
  const iw = w - f * 2;
  const ih = h - f * 2;
  rr(c, ix, iy, iw, ih, 3);
  c.fillStyle = linear(c, ix, iy, ix + iw * 0.3, iy + ih, [
    [0, "#21443a"],
    [1, C.velvetDeep],
  ]);
  c.fill();

  // Inner wall shadow so the well reads as recessed.
  c.save();
  rr(c, ix, iy, iw, ih, 3);
  c.clip();
  c.shadowColor = "rgba(0,0,0,0.85)";
  c.shadowBlur = f * 1.2;
  c.shadowOffsetY = f * 0.35;
  c.strokeStyle = "#000";
  c.lineWidth = f;
  rr(c, ix - f / 2, iy - f / 2, iw + f, ih + f, 3);
  c.stroke();
  c.restore();

  // Top highlight on the rim.
  c.strokeStyle = "rgba(255, 220, 180, 0.12)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + r, y + 0.5);
  c.lineTo(x + w - r, y + 0.5);
  c.stroke();
}

function drawMakersPlate(c: CanvasRenderingContext2D, L: SceneLayout): void {
  const x = L.boxLeft + L.frame + L.boxW * 0.06;
  const y = L.boxTop + L.frame + L.boxH * 0.07;
  const w = L.boxW * 0.3;
  const h = L.boxH * 0.13;
  withShadow(c, 6, 0, 3, 0.5, () => {
    rr(c, x, y, w, h, 3);
    c.fillStyle = brassFill(c, x, y, w, h);
    c.fill();
  });
  c.strokeStyle = "rgba(70, 48, 14, 0.5)";
  c.lineWidth = 1;
  rr(c, x + 4, y + 4, w - 8, h - 8, 2);
  c.stroke();
  c.fillStyle = "rgba(58, 38, 10, 0.85)";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `italic 500 ${Math.round(h * 0.3)}px ${SERIF}`;
  c.fillText("Origin & Co.", x + w / 2, y + h * 0.42);
  c.font = `500 ${Math.round(h * 0.15)}px ${MONO}`;
  c.fillText("PUNCH · CRANK · LISTEN", x + w / 2, y + h * 0.74);
  screw(c, x + 9, y + h / 2, 3, 0.4);
  screw(c, x + w - 9, y + h / 2, 3, 1.2);
}

/* ───────────── strip ───────────── */

function drawHole(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, pop: number): void {
  const rad = r * (1 + pop * 0.35);
  c.fillStyle = C.hole;
  c.beginPath();
  c.arc(cx, cy, rad, 0, Math.PI * 2);
  c.fill();
  // Torn fibre lip catching the light on the far edge.
  c.strokeStyle = "rgba(255, 250, 238, 0.9)";
  c.lineWidth = 1;
  c.beginPath();
  c.arc(cx, cy, rad + 0.6, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
  c.strokeStyle = "rgba(90, 64, 36, 0.35)";
  c.beginPath();
  c.arc(cx, cy, rad + 0.6, 1.1 * Math.PI, 1.9 * Math.PI);
  c.stroke();
  if (pop > 0) {
    c.strokeStyle = `rgba(${C.glow}, ${pop * 0.8})`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, rad + 4 + (1 - pop) * 8, 0, Math.PI * 2);
    c.stroke();
  }
}

function drawStrip(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { stripTop: y, stripH: h, stripLeft: x0, stripRight: x1, cellW, cellH, playX } = L;

  withShadow(c, 10, 0, 4, 0.45, () => {
    c.fillStyle = C.paper;
    c.fillRect(x0, y, x1 - x0, h);
  });
  c.fillStyle = linear(c, 0, y, 0, y + h, [
    [0, "#fbf4e4"],
    [0.5, C.paper],
    [1, C.paperShade],
  ]);
  c.fillRect(x0, y, x1 - x0, h);

  // Octave bands on the C rows.
  for (let row = 0; row < TINE_COUNT; row++) {
    if (rowLabel(row).startsWith("C")) {
      c.fillStyle = "rgba(184, 128, 64, 0.08)";
      c.fillRect(x0, y + row * cellH, x1 - x0, cellH);
    }
    const glow = st.rowHighlight.get(row) ?? 0;
    if (glow > 0) {
      const g = c.createLinearGradient(playX - cellW * 6, 0, playX + cellW * 2, 0);
      g.addColorStop(0, `rgba(${C.glow}, 0)`);
      g.addColorStop(1, `rgba(${C.glow}, ${glow * 0.35})`);
      c.fillStyle = g;
      c.fillRect(playX - cellW * 6, y + row * cellH, cellW * 8, cellH);
    }
  }

  // Row rules.
  c.strokeStyle = C.paperLine;
  c.lineWidth = 1;
  c.beginPath();
  for (let row = 1; row < TINE_COUNT; row++) {
    const ry = Math.round(y + row * cellH) + 0.5;
    c.moveTo(x0, ry);
    c.lineTo(x1, ry);
  }
  c.stroke();

  // Beat rules, bars stronger; then holes.
  const first = Math.floor(st.scrollBeat - (playX - x0) / cellW) - 1;
  const count = Math.ceil((x1 - x0) / cellW) + 2;
  for (let i = 0; i < count; i++) {
    const col = (((first + i) % BEAT_COLS) + BEAT_COLS) % BEAT_COLS;
    const cx = columnX(L, col, st.scrollBeat);
    const lx = cx - cellW / 2;
    if (lx < x0 - cellW || lx > x1) continue;
    const bar = col % 4 === 0;
    c.strokeStyle = bar ? "rgba(110, 76, 40, 0.32)" : C.paperLine;
    c.lineWidth = bar ? 1.2 : 1;
    c.beginPath();
    c.moveTo(Math.round(lx) + 0.5, y);
    c.lineTo(Math.round(lx) + 0.5, y + h);
    c.stroke();

    for (let row = 0; row < TINE_COUNT; row++) {
      const key = `${row},${col}`;
      const pop = st.punchSquash.get(key) ?? 0;
      if (st.holes[row]![col]) {
        drawHole(c, cx, y + row * cellH + cellH / 2, Math.min(cellW, cellH) * 0.36, pop);
      } else if (pop > 0) {
        // Patched: a little paper dot settling back in.
        c.fillStyle = `rgba(200, 176, 136, ${pop * 0.6})`;
        c.beginPath();
        c.arc(cx, y + row * cellH + cellH / 2, Math.min(cellW, cellH) * 0.3 * pop, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  // Played paper inside the box sits in shadow.
  c.fillStyle = "rgba(20, 12, 6, 0.16)";
  c.fillRect(x0, y, playX - x0, h);

  // Edge rules on the paper.
  c.strokeStyle = "rgba(140, 100, 60, 0.4)";
  c.beginPath();
  c.moveTo(x0, y + 0.5);
  c.lineTo(x1, y + 0.5);
  c.moveTo(x0, y + h - 0.5);
  c.lineTo(x1, y + h - 0.5);
  c.stroke();
}

/** Take-up roll: a paper cylinder seen side-on, with turned-wood flanges. */
function drawTakeUpRoll(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { rollCx: cx, rollR: r, stripTop: y, stripH: h, cellW } = L;
  const flange = h * 0.08;

  withShadow(c, 16, 4, 10, 0.55, () => {
    c.fillStyle = C.paperShade;
    c.fillRect(cx - r, y, r * 2, h);
  });
  c.fillStyle = linear(c, cx - r, 0, cx + r, 0, [
    [0, "#a89676"],
    [0.3, "#fbf4e4"],
    [0.55, C.paper],
    [1, "#8a785a"],
  ]);
  c.fillRect(cx - r, y, r * 2, h);

  // Wound-paper edges drift as the roll turns.
  const phase = ((st.scrollBeat * cellW) / r) % (Math.PI / 3);
  c.strokeStyle = "rgba(120, 96, 62, 0.35)";
  c.lineWidth = 1;
  for (let k = 0; k < 6; k++) {
    const a = phase + (k * Math.PI) / 3 - Math.PI / 2;
    if (Math.cos(a) <= 0) continue;
    const lx = cx + Math.sin(a) * r;
    c.beginPath();
    c.moveTo(lx, y + 2);
    c.lineTo(lx, y + h - 2);
    c.stroke();
  }

  for (const fy of [y - flange, y + h]) {
    withShadow(c, 8, 2, 4, 0.5, () => {
      rr(c, cx - r * 1.9, fy, r * 3.8, flange, flange * 0.4);
      c.fillStyle = linear(c, cx - r * 1.9, 0, cx + r * 1.9, 0, [
        [0, C.walnutDark],
        [0.35, C.walnutLight],
        [1, C.walnutDark],
      ]);
      c.fill();
    });
  }
  screw(c, cx, y - flange / 2, flange * 0.3, 0.8);
}

/* ───────────── mechanism ───────────── */

function drawComb(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { stripTop: y, stripH: h, cellH, playX, combRootX, boxW } = L;
  const span = playX - combRootX;
  // Bass tines (bottom rows) are longest: roots step left as pitch drops.
  const rootAt = (row: number) => combRootX + span * (0.42 - (row / (TINE_COUNT - 1)) * 0.3);
  const top = y - cellH * 0.6;
  const bot = y + h + cellH * 0.6;

  // Tine shadows on the paper.
  c.strokeStyle = "rgba(20, 10, 4, 0.28)";
  c.lineCap = "round";
  c.lineWidth = cellH * 0.5;
  c.beginPath();
  for (let row = 0; row < TINE_COUNT; row++) {
    const ty = y + row * cellH + cellH / 2 + cellH * 0.3;
    c.moveTo(rootAt(row) + 4, ty);
    c.lineTo(playX + 3, ty + (st.tinePhase[row] ?? 0) * cellH * 0.25);
  }
  c.stroke();

  // Tines.
  for (let row = 0; row < TINE_COUNT; row++) {
    const ty = y + row * cellH + cellH / 2;
    const root = rootAt(row);
    const bend = (st.tinePhase[row] ?? 0) * cellH * 0.28;
    const tw = cellH * 0.52;
    c.lineWidth = tw;
    c.lineCap = "round";
    c.strokeStyle = linear(c, 0, ty - tw / 2, 0, ty + tw / 2, [
      [0, C.steelLight],
      [0.45, C.steel],
      [1, C.steelDark],
    ]);
    c.beginPath();
    c.moveTo(root, ty);
    c.quadraticCurveTo(root + (playX - root) * 0.6, ty, playX, ty + bend);
    c.stroke();

    const glow = st.rowHighlight.get(row) ?? 0;
    if (glow > 0) {
      const g = c.createRadialGradient(playX, ty + bend, 0, playX, ty + bend, cellH * 1.6);
      g.addColorStop(0, `rgba(${C.glow}, ${glow * 0.9})`);
      g.addColorStop(1, `rgba(${C.glow}, 0)`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(playX, ty + bend, cellH * 1.6, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Root plate: steel bar whose right edge slants with the tine roots.
  const edge = (row: number) => rootAt(row) + cellH * 0.9;
  c.beginPath();
  c.moveTo(combRootX, top);
  c.lineTo(edge(0) + cellH * 0.4, top);
  c.lineTo(edge(TINE_COUNT - 1) - cellH * 0.4, bot);
  c.lineTo(combRootX, bot);
  c.closePath();
  withShadow(c, 14, 3, 8, 0.65, () => {
    c.fillStyle = linear(c, combRootX, top, combRootX + boxW * 0.22, bot, [
      [0, "#d9dee3"],
      [0.35, "#8d96a0"],
      [0.75, "#5d656e"],
      [1, "#3a4047"],
    ]);
    c.fill();
  });
  c.strokeStyle = "rgba(255,255,255,0.45)";
  c.lineWidth = 1;
  c.stroke();
  // Brushed-steel streaks.
  c.save();
  c.clip();
  c.strokeStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 18; i++) {
    const sy = top + ((bot - top) * (i + 0.5)) / 18;
    c.beginPath();
    c.moveTo(combRootX, sy);
    c.lineTo(edge(TINE_COUNT - 1), sy);
    c.stroke();
  }
  c.restore();

  const sx = combRootX + cellH * 1.1;
  for (const sy of [top + cellH * 0.9, y + h / 2, bot - cellH * 0.9]) screw(c, sx, sy, cellH * 0.32, sy * 0.1);
}

function drawRoller(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { stripTop: y, stripH: h, cellW, cellH, playX } = L;
  const cx = playX + cellW * 1.1;
  const r = cellW * 0.42;
  const top = y - cellH * 0.7;
  const bot = y + h + cellH * 0.7;
  withShadow(c, 10, 3, 6, 0.55, () => {
    c.fillStyle = C.brass;
    c.fillRect(cx - r, top, r * 2, bot - top);
  });
  c.fillStyle = linear(c, cx - r, 0, cx + r, 0, [
    [0, C.brassDark],
    [0.3, C.brassLight],
    [0.6, C.brass],
    [1, "#5a3f14"],
  ]);
  c.fillRect(cx - r, top, r * 2, bot - top);
  // Knurl ridges rolling with the paper.
  const phase = ((st.scrollBeat * cellW) / r) % (Math.PI / 4);
  c.strokeStyle = "rgba(60, 40, 10, 0.35)";
  c.lineWidth = 1;
  for (let k = 0; k < 8; k++) {
    const a = -phase + (k * Math.PI) / 4;
    if (Math.cos(a) <= 0) continue;
    const lx = cx + Math.sin(a) * r;
    c.beginPath();
    c.moveTo(lx, top + 2);
    c.lineTo(lx, bot - 2);
    c.stroke();
  }
  for (const by of [top, bot]) screw(c, cx, by, r * 0.75, st.scrollBeat * 0.6);
}

function drawGear(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, teeth: number, angle: number): void {
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);
  const tooth = r * 0.14;
  c.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    c.lineTo(Math.cos(a + step * 0.15) * (r + tooth), Math.sin(a + step * 0.15) * (r + tooth));
    c.lineTo(Math.cos(a + step * 0.45) * (r + tooth), Math.sin(a + step * 0.45) * (r + tooth));
    c.lineTo(Math.cos(a + step * 0.6) * r, Math.sin(a + step * 0.6) * r);
  }
  c.closePath();
  // Spokes cut out.
  const holes = teeth > 18 ? 5 : 4;
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2;
    c.moveTo(Math.cos(a) * r * 0.58 + r * 0.17, Math.sin(a) * r * 0.58);
    c.arc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.17, 0, Math.PI * 2, true);
  }
  c.restore();
  withShadow(c, 8, 2, 5, 0.6, () => {
    c.fillStyle = linear(c, cx - r, cy - r, cx + r, cy + r, [
      [0, C.brassLight],
      [0.5, C.brass],
      [1, C.brassDark],
    ]);
    c.fill("evenodd");
  });
  c.fillStyle = "#2a1c0c";
  c.beginPath();
  c.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
  c.fill();
}

/** Place an idler gear touching both A (radius ra) and B (radius rb). */
function idlerCentre(ax: number, ay: number, ra: number, bx: number, by: number, rb: number, ri: number): { x: number; y: number } {
  const d0 = ra + ri;
  const d1 = rb + ri;
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy);
  const a = (d0 * d0 - d1 * d1 + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, d0 * d0 - a * a));
  const mx = ax + (a * dx) / d;
  const my = ay + (a * dy) / d;
  const p1 = { x: mx + (hh * dy) / d, y: my - (hh * dx) / d };
  const p2 = { x: mx - (hh * dy) / d, y: my + (hh * dx) / d };
  // Keep the idler on the side away from the strip.
  return p1.y < p2.y ? p1 : p2;
}

function drawGearTrain(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const u = L.boxH;
  const rollerX = L.playX + L.cellW * 1.1;
  const small = { x: rollerX, y: L.stripTop - L.cellH * 0.7 - u * 0.055, r: u * 0.045 };
  const big = { x: L.crankCx, y: L.crankCy, r: u * 0.085 };
  const ri = u * 0.06;
  const mid = idlerCentre(big.x, big.y, big.r, small.x, small.y, small.r, ri);
  const turn = st.scrollBeat * 0.9;
  drawGear(c, small.x, small.y, small.r, 10, (turn * big.r) / small.r);
  drawGear(c, mid.x, mid.y, ri, 14, (-turn * big.r) / ri + 0.1);
  drawGear(c, big.x, big.y, big.r, 20, turn);
}

function drawCrank(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { crankCx: cx, crankCy: cy, crankKnobR: kr } = L;
  const k = crankKnobXY(L, st.crankAngle);
  withShadow(c, 10, 4, 8, 0.6, () => {
    c.strokeStyle = C.brass;
    c.lineWidth = kr * 0.7;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(k.x, k.y);
    c.stroke();
  });
  c.strokeStyle = linear(c, cx, cy, k.x, k.y, [
    [0, C.brassLight],
    [1, C.brass],
  ]);
  c.lineWidth = kr * 0.5;
  c.beginPath();
  c.moveTo(cx, cy);
  c.lineTo(k.x, k.y);
  c.stroke();
  screw(c, cx, cy, kr * 0.6, st.crankAngle);

  withShadow(c, 14, 5, 10, 0.65, () => {
    const g = c.createRadialGradient(k.x - kr * 0.35, k.y - kr * 0.4, kr * 0.1, k.x, k.y, kr);
    g.addColorStop(0, "#c8875a");
    g.addColorStop(0.5, "#7a3e22");
    g.addColorStop(1, "#2c140a");
    c.fillStyle = g;
    c.beginPath();
    c.arc(k.x, k.y, kr, 0, Math.PI * 2);
    c.fill();
  });
  c.fillStyle = "rgba(255, 230, 200, 0.35)";
  c.beginPath();
  c.ellipse(k.x - kr * 0.3, k.y - kr * 0.38, kr * 0.32, kr * 0.18, -0.6, 0, Math.PI * 2);
  c.fill();
}

function drawNoteGuide(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState): void {
  const { guideX: x, guideW: w, stripTop: y, stripH: h, cellH } = L;
  const top = y - cellH * 0.8;
  const bot = y + h + cellH * 0.8;
  withShadow(c, 10, 3, 6, 0.6, () => {
    rr(c, x, top, w, bot - top, 3);
    c.fillStyle = brassFill(c, x, top, w, bot - top);
    c.fill();
  });
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `500 ${Math.round(cellH * 0.58)}px ${MONO}`;
  for (let row = 0; row < TINE_COUNT; row++) {
    const ty = y + row * cellH + cellH / 2;
    const glow = st.rowHighlight.get(row) ?? 0;
    if (glow > 0) {
      c.fillStyle = `rgba(255, 240, 200, ${glow * 0.7})`;
      rr(c, x + 3, ty - cellH * 0.42, w - 6, cellH * 0.84, 2);
      c.fill();
    }
    c.fillStyle = glow > 0.2 ? "#2a1606" : "rgba(58, 38, 10, 0.8)";
    c.fillText(rowLabel(row), x + w / 2, ty + 0.5);
  }
  screw(c, x + w / 2, top + cellH * 0.42, cellH * 0.26, 0.3);
  screw(c, x + w / 2, bot - cellH * 0.42, cellH * 0.26, 1.4);
}

function drawPlayMarks(c: CanvasRenderingContext2D, L: SceneLayout): void {
  const { playX: x, stripTop: y, stripH: h, cellH } = L;
  c.fillStyle = C.brassLight;
  for (const [ty, dir] of [
    [y - cellH * 1.15, 1],
    [y + h + cellH * 1.15, -1],
  ] as const) {
    c.beginPath();
    c.moveTo(x - cellH * 0.32, ty);
    c.lineTo(x + cellH * 0.32, ty);
    c.lineTo(x, ty + dir * cellH * 0.42);
    c.closePath();
    c.fill();
  }
}

/** Pencilled note on the open runway: where to punch. */
function drawRunwayCaption(c: CanvasRenderingContext2D, L: SceneLayout): void {
  const x = L.punchMinX + L.cellW * 1.5;
  if (x > L.w - 200) return;
  const y = L.stripTop + L.stripH + L.cellH * 1.6;
  c.strokeStyle = "rgba(195, 154, 76, 0.5)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x, y - L.cellH * 0.6);
  c.lineTo(x, y + 4);
  c.lineTo(x + 18, y + 4);
  c.stroke();
  c.fillStyle = "rgba(243, 234, 214, 0.55)";
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.font = `400 12px ${MONO}`;
  c.fillText("PUNCH ANYWHERE ON THE STRIP", x + 26, y + 4);
}

function drawChads(c: CanvasRenderingContext2D, chads: Chad[]): void {
  for (const ch of chads) {
    c.save();
    c.translate(ch.x, ch.y);
    c.rotate(ch.rot);
    c.globalAlpha = Math.min(1, ch.life * 2);
    c.fillStyle = "#fbf3e2";
    c.beginPath();
    c.ellipse(0, 0, ch.r, ch.r * 0.7, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(120, 90, 50, 0.45)";
    c.lineWidth = 0.7;
    c.stroke();
    c.restore();
  }
}

/* ───────────── scene ───────────── */

export function paintScene(c: CanvasRenderingContext2D, L: SceneLayout, st: DrawState, backdrop: Backdrop): void {
  c.drawImage(backdrop.canvas, 0, 0, L.w, L.h);
  drawLid(c, L, st.tuneName);
  drawBoxBody(c, L);
  drawMakersPlate(c, L);
  drawGearTrain(c, L, st);
  drawStrip(c, L, st);
  drawPlayMarks(c, L);
  drawComb(c, L, st);
  drawRoller(c, L, st);
  drawNoteGuide(c, L, st);
  drawTakeUpRoll(c, L, st);
  drawCrank(c, L, st);
  drawRunwayCaption(c, L);
  drawChads(c, st.chads);
}
