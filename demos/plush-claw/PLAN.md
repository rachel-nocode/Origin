# Plush Claw — PLAN

## Original idea

A vintage tabletop claw machine you could find in a toy shop window: cream enamel cabinet with chipped edges, brass coin slot, and a glass box full of handmade felt and knit plushies. Insert a brass token, steer the claw with keys or an on-screen joystick, drop, and watch the cord sway as weak springy prongs maybe—maybe not—lift a squishy prize into the chute. Wins tumble into the front tray with a soft bounce while a little paper ticket names your plush. Warm studio light, shallow focus, no arcade neon—pure tactile toy joy.

## Craft inspiration (inspiration only)

From [@MengTo bookmark 2130197612733338084](https://x.com/MengTo/status/2130197612733338084): the small delight of **claw machines** amid a larger scene—we take only that moment of drop, grip, swing, and prize, invented as our own soft-material cabinet.

## Tech stack

- Bun, Vite, TypeScript
- Three.js (cabinet, plush meshes, lighting, optional bokeh)
- Rapier 3D (plush rigid bodies, claw kinematics, grab joints)
- Web Audio API (whirr, thump, ticket printer—no samples)
- Playwright + ffmpeg for b-roll capture

## MVP scope (v1)

- Coin insert → one play; arrow/WASD + joystick + drop button (touch)
- Claw X/Z rail, cord descent with sway, three prongs close with fair-ish centered grab odds
- Six plush archetypes with fuzzy materials and squash wobble
- Prize chute + tray tumble + printed ticket with plush name
- Refill if empty; mute toggle; reduced motion; responsive layout
- `bun run build`; screenshot + 4–5 b-roll clips

## Out of scope

- Driving game, cyberpunk UI, multiplayer, real payments, full soft-body FEM

## How to run

```bash
cd demos/plush-claw
bun install && bun run dev
```

## Validation

- Hero screenshot (claw carrying plush) → `screenshot.png`
- B-roll: coin, drop/squish, miss, win+ticket, wide hero
- Impeccable audit; two polish passes from captures