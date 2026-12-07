# Punch Card Music Box — PLAN

## Original idea

A warm desk scene with a walnut-and-brass music box you program by punching holes in a cream paper strip. Each tap punches through the paper—chad flies, strip dimples, soft tick—feeding the strip past a steel comb cranked by hand (or auto). Holes trigger tine plucks with bell-like Web Audio tones and visible spring wobble. The experience is editorial and tactile: wood grain, deckled paper, ink-stamped controls—not a clone of any bookmarked synth UI, but our own “physical program → real sound” instrument.

## Craft inspiration (inspiration only)

From [@mgeorgi bookmark 2129887745568833617](https://x.com/i/status/2129887745568833617): every control should feel like it produces **real** output—sound and motion tied to touch. We borrow that conviction, not the layout or visuals.

## Tech stack

- Bun, Vite, TypeScript
- Canvas 2D for desk, mechanism, strip, chads, and tines
- Web Audio API: detuned inharmonic partials, ADSR, generated impulse reverb

## MVP scope (v1)

- 15-tine C-major comb; cream strip grid (15 pitch rows × looping beat columns)
- Tap punch / re-tap patch with animation, chad physics, punch SFX
- Crank: drag on handle, spacebar, auto-crank toggle; speed → tempo; backward = no play
- Pluck on hole crossing comb; tine wobble; music-box synthesis + light reverb
- Preload Twinkle Twinkle; Clear strip; Random melody (tag-styled buttons)
- Responsive desktop/mobile; `prefers-reduced-motion`; audio after first gesture
- `bun install && bun run dev`; `bun run build` passes
- `screenshot.png` (1600px+); 3–4 b-roll clips in `broll/`

## Out of scope

- Multi-strip save/load, MIDI export, multiplayer, 3D PBR, backend

## How to run

```bash
cd demos/punch-card-music-box
bun install && bun run dev
```

## Validation

- Screenshot of running app mid-tune with holes punched → `demos/punch-card-music-box/screenshot.png`
- B-roll: punch + chads, crank + play + tines, random melody
- Impeccable audit before PR; two self-review polish passes from screenshots
## Redesign (v2)

The first pass read as a flat brown square. v2 rebuilds the scene as a believable top-down object:

- Walnut box with brass inlay, open lid with a framed tune label, and a green velvet well.
- A real-looking comb: steel tines run along the strip, roots stepped on a slanted plate, tips meeting one play line, bass tines longest.
- Brass feed roller, meshed gear train driven by the crank, and a note-name guide plate where the strip enters.
- The take-up roll is a paper cylinder seen side-on, not a disc.
- Controls moved to real HTML buttons (keyboard and screen-reader friendly).
- Type: Fraunces (display) + DM Mono (labels).
