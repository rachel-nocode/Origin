import { BEAT_COLS, pitchToRow } from "./notes";

export type HoleGrid = boolean[][];

export function createEmptyGrid(): HoleGrid {
  return Array.from({ length: 15 }, () => Array(BEAT_COLS).fill(false));
}

/** Twinkle Twinkle Little Star — public domain, in C major. */
export function twinkleHoles(): HoleGrid {
  const g = createEmptyGrid();
  const melody: { beat: number; pitch: string }[] = [
    { beat: 0, pitch: "C4" },
    { beat: 2, pitch: "C4" },
    { beat: 4, pitch: "G4" },
    { beat: 6, pitch: "G4" },
    { beat: 8, pitch: "A4" },
    { beat: 10, pitch: "A4" },
    { beat: 12, pitch: "G4" },
    { beat: 16, pitch: "F4" },
    { beat: 18, pitch: "F4" },
    { beat: 20, pitch: "E4" },
    { beat: 22, pitch: "E4" },
    { beat: 24, pitch: "D4" },
    { beat: 26, pitch: "D4" },
    { beat: 28, pitch: "C4" },
    { beat: 32, pitch: "G4" },
    { beat: 34, pitch: "G4" },
    { beat: 36, pitch: "F4" },
    { beat: 38, pitch: "F4" },
    { beat: 40, pitch: "E4" },
    { beat: 42, pitch: "E4" },
    { beat: 44, pitch: "D4" },
    { beat: 48, pitch: "G4" },
    { beat: 50, pitch: "G4" },
    { beat: 52, pitch: "F4" },
    { beat: 54, pitch: "F4" },
    { beat: 56, pitch: "E4" },
    { beat: 58, pitch: "E4" },
    { beat: 60, pitch: "D4" },
    { beat: 64, pitch: "C4" },
    { beat: 66, pitch: "C4" },
    { beat: 68, pitch: "G4" },
    { beat: 70, pitch: "G4" },
    { beat: 72, pitch: "A4" },
    { beat: 74, pitch: "A4" },
    { beat: 76, pitch: "G4" },
  ];

  for (const { beat, pitch } of melody) {
    const col = beat % BEAT_COLS;
    const row = pitchToRow(pitch);
    g[row][col] = true;
  }
  return g;
}

export function randomMelody(seed = Date.now()): HoleGrid {
  const g = createEmptyGrid();
  let s = seed >>> 0;
  const rnd = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
  let row = 10;
  for (let col = 0; col < BEAT_COLS; col += 2) {
    if (rnd() < 0.55) {
      const step = Math.floor(rnd() * 5) - 2;
      row = Math.max(8, Math.min(14, row + step));
      g[row][col] = true;
    }
  }
  return g;
}

export function copyGrid(src: HoleGrid): HoleGrid {
  return src.map((row) => row.slice());
}