import { chromium } from "playwright";
import path from "node:path";
import { recordClip } from "./frame-record.mjs";

const url = process.env.DEMO_URL ?? "http://localhost:5173/?film=1";
const out = path.resolve(import.meta.dirname, "../screenshot.png");

// Step to hero grab moment then save PNG
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : {},
);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(url, { waitUntil: "networkidle" });
for (let i = 0; i < 120; i++) {
  if (await page.evaluate(() => window.__plushClaw?.().ready)) break;
  await page.waitForTimeout(50);
}
await page.evaluate(() => window.__plushClaw?.().beginFilm());
await page.evaluate(() => {
  const c = window.__plushClaw?.();
  c.resetCamera();
  c.setFilmGrab(true);
  c.insertCoin();
  c.setStick(0, 0.1);
});
for (let f = 0; f < 130; f++) {
  if (f === 55) await page.evaluate(() => window.__plushClaw?.().setStick(0, 0));
  if (f === 65) await page.evaluate(() => window.__plushClaw?.().drop());
  await page.evaluate(() => window.__plushClaw?.().stepFrame());
}
const png = await page.screenshot({ path: out, type: "png" });
await browser.close();
void png;
console.log("Wrote", out);