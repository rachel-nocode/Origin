import fs from "node:fs";
import path from "node:path";
import { recordSession } from "./frame-record.mjs";

const url = process.env.DEMO_URL ?? "http://127.0.0.1:4173/index.html";
const root = path.resolve(import.meta.dirname, "..");
const brollDir = path.join(root, "broll");
fs.mkdirSync(brollDir, { recursive: true });
for (const f of fs.readdirSync(brollDir)) {
  if (!f.startsWith(".")) fs.rmSync(path.join(brollDir, f));
}

const ev = (page, fn) => page.evaluate(fn);

await recordSession({
  url,
  clips: [
    {
      name: "01",
      outPath: path.join(brollDir, "01-coin-insert.mp4"),
      frames: 210,
      setup: (page) => ev(page, () => window.__plushClaw?.().resetCamera()),
      perFrame: (page, f) => (f === 45 ? ev(page, () => window.__plushClaw?.().insertCoin()) : Promise.resolve()),
    },
    {
      name: "02",
      outPath: path.join(brollDir, "02-drop-squish-grab.mp4"),
      frames: 300,
      setup: (page) =>
        ev(page, () => {
          const c = window.__plushClaw?.();
          c.resetCamera();
          c.setFilmGrab(true);
          c.refill();
          c.insertCoin();
          c.setStick(0, 0.22);
        }),
      perFrame: (page, f) => {
        if (f === 70) return ev(page, () => window.__plushClaw?.().setStick(0, 0));
        if (f === 85) return ev(page, () => window.__plushClaw?.().drop());
        return Promise.resolve();
      },
    },
    {
      name: "03",
      outPath: path.join(brollDir, "03-slip-miss.mp4"),
      frames: 270,
      setup: (page) =>
        ev(page, () => {
          const c = window.__plushClaw?.();
          c.resetCamera();
          c.setFilmGrab(false);
          c.refill();
          c.forceMissScript();
        }),
      perFrame: () => Promise.resolve(),
    },
    {
      name: "04",
      outPath: path.join(brollDir, "04-win-ticket.mp4"),
      frames: 360,
      setup: (page) =>
        ev(page, () => {
          const c = window.__plushClaw?.();
          c.setHeroCamera();
          c.refill();
          c.forceWinScript();
        }),
      perFrame: () => Promise.resolve(),
    },
    {
      name: "05",
      outPath: path.join(brollDir, "05-hero-wide.mp4"),
      frames: 300,
      setup: (page) =>
        ev(page, () => {
          const c = window.__plushClaw?.();
          c.setOrbitCamera(0.55);
          c.insertCoin();
        }),
      perFrame: (page, f) => page.evaluate((fr) => window.__plushClaw?.().setOrbitCamera(0.55 + fr * 0.0075), f),
    },
  ],
});

console.log("B-roll saved to", brollDir);