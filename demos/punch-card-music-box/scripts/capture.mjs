import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const base = "http://127.0.0.1:5173/";
const root = path.resolve(import.meta.dirname, "..");
const brollDir = path.join(root, "broll");
fs.mkdirSync(brollDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1680, height: 940 },
  recordVideo: { dir: brollDir, size: { width: 1920, height: 1080 } },
  deviceScaleFactor: 1,
});
const page = await context.newPage();

await page.goto(base, { waitUntil: "networkidle" });
await page.click("canvas", { position: { x: 200, y: 500 } });

async function punchStrip() {
  const box = await page.locator("canvas").boundingBox();
  if (!box) return;
  for (let i = 0; i < 8; i++) {
    await page.mouse.click(box.x + box.width * 0.55 + i * 18, box.y + box.height * 0.52);
    await page.waitForTimeout(180);
  }
}

await punchStrip();
await page.screenshot({ path: path.join(root, "screenshot.png") });

await page.click('[data-action="auto"]');
await page.waitForTimeout(6000);
await context.close();
const video = page.video();
const rawPunch = path.join(brollDir, "01-punch-raw.webm");
if (video) await video.saveAs(rawPunch);

const context2 = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: brollDir, size: { width: 1920, height: 1080 } },
});
const page2 = await context2.newPage();
await page2.goto(base, { waitUntil: "networkidle" });
await page2.click("canvas", { position: { x: 150, y: 500 } });
await page2.click('[data-action="twinkle"]');
await page2.click('[data-action="auto"]');
await page2.waitForTimeout(12000);
await context2.close();
const v2 = page2.video();
const rawCrank = path.join(brollDir, "02-crank-raw.webm");
if (v2) await v2.saveAs(rawCrank);

const context3 = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: brollDir, size: { width: 1920, height: 1080 } },
});
const page3 = await context3.newPage();
await page3.goto(base, { waitUntil: "networkidle" });
await page3.click("canvas", { position: { x: 150, y: 500 } });
await page3.click('[data-action="random"]');
await page3.click('[data-action="auto"]');
await page3.waitForTimeout(10000);
await context3.close();
const v3 = page3.video();
const rawRandom = path.join(brollDir, "03-random-raw.webm");
if (v3) await v3.saveAs(rawRandom);

await browser.close();
console.log("screenshot and raw webm saved");