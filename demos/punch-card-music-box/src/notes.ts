export const TINE_COUNT = 15;
export const BEAT_COLS = 80;
export const BEAT_COLS_LOOP = BEAT_COLS;

/** Row 0 = highest (C6), row 14 = lowest (C4). */
const NOTE_NAMES = [
  "C6",
  "B5",
  "A5",
  "G5",
  "F5",
  "E5",
  "D5",
  "C5",
  "B4",
  "A4",
  "G4",
  "F4",
  "E4",
  "D4",
  "C4",
] as const;

const A4 = 440;

function midiToHz(midi: number): number {
  return A4 * Math.pow(2, (midi - 69) / 12);
}

const MIDI_BY_NAME: Record<string, number> = {
  C4: 60,
  D4: 62,
  E4: 64,
  F4: 65,
  G4: 67,
  A4: 69,
  B4: 71,
  C5: 72,
  D5: 74,
  E5: 76,
  F5: 77,
  G5: 79,
  A5: 81,
  B5: 83,
  C6: 84,
};

export const ROW_MIDI = NOTE_NAMES.map((n) => MIDI_BY_NAME[n] ?? 60);

export function rowToHz(row: number): number {
  return midiToHz(ROW_MIDI[row] ?? 60);
}

export function rowLabel(row: number): string {
  return NOTE_NAMES[row] ?? "C";
}

/** Pitch name to row (e.g. C4 -> 14). */
export function pitchToRow(pitch: string): number {
  const idx = NOTE_NAMES.indexOf(pitch as (typeof NOTE_NAMES)[number]);
  return idx >= 0 ? idx : 14;
}

export { NOTE_NAMES };