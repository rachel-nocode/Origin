import { BEAT_COLS, TINE_COUNT } from "./notes";

/**
 * Top-down scene geometry. The paper strip runs left←right:
 * it is punched on the open runway (right), passes the note guide,
 * runs under the comb inside the box, then winds onto the take-up roll (left).
 */
export type SceneLayout = {
  w: number;
  h: number;
  /** Box outer rect and frame thickness. */
  boxLeft: number;
  boxTop: number;
  boxW: number;
  boxH: number;
  frame: number;
  /** Open lid, drawn as a trapezoid leaning back from the box's top edge. */
  lidH: number;
  /** Paper strip. */
  stripTop: number;
  stripH: number;
  stripLeft: number;
  stripRight: number;
  cellW: number;
  cellH: number;
  /** x where tine tips meet the paper; a column sounds as it crosses this line. */
  playX: number;
  /** Comb root plate (left) — tine roots step along a slant. */
  combRootX: number;
  /** Note-name guide just outside the right wall. */
  guideX: number;
  guideW: number;
  /** Punching is allowed right of this x (and never on the guide plate). */
  punchMinX: number;
  /** Take-up roll (cylinder seen side-on). */
  rollCx: number;
  rollR: number;
  /** Crank hub, arm length and knob radius. */
  crankCx: number;
  crankCy: number;
  crankArm: number;
  crankKnobR: number;
};

export function computeLayout(w: number, h: number): SceneLayout {
  const portrait = h > w;
  const boxH = portrait ? Math.min(h * 0.4, w * 0.6) : Math.min(h * 0.5, w * 0.36);
  const boxW = boxH * 1.22;
  const lidH = boxH * 0.3;
  const boxLeft = portrait ? boxH * 0.33 : Math.max(w * 0.25, boxH * 0.45);
  const boxTop = h * (portrait ? 0.5 : 0.55) - boxH * 0.5 + lidH * 0.2;
  const frame = boxH * 0.055;

  const stripH = boxH * 0.46;
  const stripTop = boxTop + boxH * 0.42;
  const cellH = stripH / TINE_COUNT;

  const rollR = stripH * 0.16;
  const rollCx = boxLeft - boxH * 0.2;
  const stripLeft = rollCx;
  const stripRight = w + 4;

  // Keep the visible run of paper shorter than one loop so no column appears twice.
  const cellW = Math.min(cellH * 1.2, (stripRight - stripLeft) / (BEAT_COLS - 4));

  const playX = boxLeft + boxW * 0.66;
  const combRootX = boxLeft + frame + boxW * 0.05;
  const guideX = boxLeft + boxW - frame * 0.4;
  const guideW = cellH * 2.6;

  const crankCx = boxLeft + boxW * 0.82;
  const crankCy = boxTop + boxH * 0.22;
  const crankArm = boxH * 0.13;
  const crankKnobR = boxH * 0.042;

  return {
    w,
    h,
    boxLeft,
    boxTop,
    boxW,
    boxH,
    frame,
    lidH,
    stripTop,
    stripH,
    stripLeft,
    stripRight,
    cellW,
    cellH,
    playX,
    combRootX,
    guideX,
    guideW,
    // Phones have little open runway, so the paper between roller and guide is punchable too.
    punchMinX: portrait ? playX + cellW * 1.8 : guideX + guideW,
    rollCx,
    rollR,
    crankCx,
    crankCy,
    crankArm,
    crankKnobR,
  };
}

/** Screen x of a column's centre, wrapped so the play line sits inside the visible run. */
export function columnX(L: SceneLayout, col: number, scrollBeat: number): number {
  const colsLeft = Math.ceil((L.playX - L.stripLeft) / L.cellW) + 1;
  let off = (((col - scrollBeat) % BEAT_COLS) + BEAT_COLS) % BEAT_COLS;
  if (off > BEAT_COLS - colsLeft) off -= BEAT_COLS;
  return L.playX + off * L.cellW;
}

export function crankKnobXY(L: SceneLayout, angle: number): { x: number; y: number } {
  return { x: L.crankCx + Math.cos(angle) * L.crankArm, y: L.crankCy + Math.sin(angle) * L.crankArm };
}
