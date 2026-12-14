# Plush Claw

A vintage tabletop claw machine full of felt and knit plushies. Insert a brass coin, steer with **WASD / arrows** or the on-screen joystick, and tap **Drop**. Wins print a paper prize ticket in the tray.

## Run

```bash
cd demos/plush-claw
bun install && bun run dev
```

Open the URL Vite prints (default `http://127.0.0.1:5173/`).

## Build & capture

```bash
bun run build
bun run dev   # separate terminal
bun run capture
bun run screenshot
```

## Controls

| Input | Action |
|--------|--------|
| Coin slot (top right) | Start a turn |
| WASD / arrows | Move claw |
| Joystick | Move claw (touch) |
| Drop / Space | Lower claw (Release when carrying) |
| Refill plushies | Respawn pile if empty |
| Sound toggle | Mute Web Audio (off until first tap) |

Inspired by [@MengTo’s bookmark](https://x.com/MengTo/status/2130197612733338084) — claw-machine joy only, not a recreation.