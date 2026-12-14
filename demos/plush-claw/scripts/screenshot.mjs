import { chromium } from "playwright";
import path from "node:path";

const base = process.env.DEMO_URL ?? "http://127.0.0.1:5173/";
const out = path.resolve(import.meta.dirname, "../screenshot.png");
const launch = () => chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(base, { waitUntil: "networkidle" });
for (let i = 0; i < 80; i++) {
  const ok = await page.evaluate(() => window.__plushClaw?.().ready);
  if (ok) break;
  await page.waitForTimeout(100);
}
await page.evaluate(() => {
  const c = window.__plushClaw?.();
  c.setHeroCamera();
  c.insertCoin();
  c.setStick(0, 0.15);
});
await page.waitForTimeout(400);
await page.evaluate(() => window.__plushClaw?.().drop());
await page.waitForTimeout(3200);
await page.screenshot({ path: out, type: "png" });
await browser.close();
console.log("Wrote", out);