import { TINE_COUNT } from "./notes";

export type TagId = "twinkle" | "clear" | "random" | "auto";

export type TagRect = {
  id: TagId;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
};

export type SceneLayout = {
  w: number;
  h: number;
  boxLeft: number;
  boxTop: number;
  boxW: number;
  boxH: number;
  stripH: number;
  cellW: number;
  cellH: number;
  inStripLeft: number;
  inStripTop: number;
  inStripWidth: number;
  combX: number;
  slotRightX: number;
  outX: number;
  outY: number;
  crankCx: number;
  crankCy: number;
  crankR: number;
  crankKnobR: number;
  tags: TagRect[];
  tuneCard: { x: number; y: number; w: number; h: number };
};

export function computeLayout(w: number, h: number): SceneLayout {
  const margin = Math.min(w, h) * 0.045;
  const boxH = h * 0.46;
  const boxW = boxH * 1.08;
  const boxLeft = w * 0.5 - boxW * 0.52;
  const boxTop = h * 0.5 - boxH * 0.5;

  const stripH = boxH * 0.36;
  const cellH = stripH / TINE_COUNT;
  const cellW = cellH * 1.12;

  const inStripTop = boxTop + boxH * 0.31;
  const combX = boxLeft + boxW * 0.34;
  const slotRightX = boxLeft + boxW * 0.58;
  const inStripLeft = combX - cellW * 0.6;
  const inStripWidth = Math.max(cellW * 10, w - margin - inStripLeft);
  const outX = boxLeft + boxW * 0.08;
  const outY = inStripTop + stripH * 0.5;

  const crankCx = boxLeft + boxW * 0.82;
  const crankCy = boxTop + boxH * 0.7;
  const crankR = boxH * 0.12;
  const crankKnobR = boxH * 0.055;

  const cardW = boxW * 0.42;
  const cardH = boxH * 0.22;
  const tuneCard = {
    x: boxLeft + boxW * 0.06,
    y: boxTop + boxH + margin * 0.55,
    w: cardW,
    h: cardH,
  };

  const tagW = cardW * 0.92;
  const tagH = 22;
  const tags: TagRect[] = [
    {
      id: "twinkle",
      label: "Twinkle strip",
      x: tuneCard.x + cardW * 0.04,
      y: tuneCard.y + cardH * 0.52,
      w: tagW * 0.48,
      h: tagH,
      rot: -2.2,
    },
    {
      id: "clear",
      label: "Clear strip",
      x: tuneCard.x + cardW * 0.5,
      y: tuneCard.y + cardH * 0.48,
      w: tagW * 0.44,
      h: tagH,
      rot: 1.8,
    },
    {
      id: "random",
      label: "Random melody",
      x: tuneCard.x + cardW * 0.04,
      y: tuneCard.y + cardH * 0.78,
      w: tagW * 0.52,
      h: tagH,
      rot: 1.2,
    },
    {
      id: "auto",
      label: "Auto crank · off",
      x: tuneCard.x + cardW * 0.5,
      y: tuneCard.y + cardH * 0.76,
      w: tagW * 0.46,
      h: tagH,
      rot: -1.6,
    },
  ];

  return {
    w,
    h,
    boxLeft,
    boxTop,
    boxW,
    boxH,
    stripH,
    cellW,
    cellH,
    inStripLeft,
    inStripTop,
    inStripWidth,
    combX,
    slotRightX,
    outX,
    outY,
    crankCx,
    crankCy,
    crankR,
    crankKnobR,
    tags,
    tuneCard,
  };
}

export function hitTag(tags: TagRect[], px: number, py: number): TagId | null {
  for (let i = tags.length - 1; i >= 0; i--) {
    const t = tags[i]!;
    const cx = t.x + t.w / 2;
    const cy = t.y + t.h / 2;
    const dx = px - cx;
    const dy = py - cy;
    if (Math.abs(dx) < t.w * 0.55 && Math.abs(dy) < t.h * 0.65) return t.id;
  }
  return null;
}