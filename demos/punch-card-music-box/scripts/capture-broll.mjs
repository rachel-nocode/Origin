import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const base = process.env.DEMO_URL ?? "http://127.0.0.1:5173/";
const root = path.resolve(import.meta.dirname, "..");
const brollDir = path.join(root, "broll");
fs.mkdirSync(brollDir, { recursive: true });

const VIEW = { width: 1920, height: 1080 };

function toMp4(webm, mp4, maxSec = 12) {
  execSync(
    `ffmpeg -y -i "${webm}" -t ${maxSec} -vf "scale=1920:1080" -c:v libx264 -pix_fmt yuv420p -crf 27 -preset veryfast -movflags +faststart -an "${mp4}"`,
    { stdio: "ignore" },
  );
}

async function tagPoint(page, id) {
  return page.evaluate((tagId) => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const margin = Math.min(W, H) * 0.045;
    const boxH = H * 0.46;
    const boxW = boxH * 1.08;
    const boxLeft = W * 0.5 - boxW * 0.52;
    const boxTop = H * 0.5 - boxH * 0.5;
    const cardW = boxW * 0.42;
    const cardH = boxH * 0.3;
    const cx = boxLeft + boxW * 0.06;
    const cy = boxTop + boxH + margin * 0.45;
    const tagH = Math.max(44, 22);
    const row1 = cy + cardH * 0.48;
    const row2 = cy + cardH * 0.82;
    const spots = {
      twinkle: [cx + cardW * 0.28, row1],
      clear: [cx + cardW * 0.72, row1],
      random: [cx + cardW * 0.3, row2],
      auto: [cx + cardW * 0.72, row2],
    };
    return spots[tagId];
  }, id);
}

async function record(name, run) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: VIEW, recordVideo: { dir: brollDir, size: VIEW } });
  const page = await context.newPage();
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(350);
  await run(page);
  const video = page.video();
  const webm = path.join(brollDir, `${name}-raw.webm`);
  await page.close();
  if (video) await video.saveAs(webm);
  await context.close();
  await browser.close();
  const maxSec = name === "01-punch-chads" ? 14 : 12;
  toMp4(webm, path.join(brollDir, `${name}.mp4`), maxSec);
  fs.unlinkSync(webm);
}

for (const f of fs.readdirSync(brollDir)) {
  if (f.endsWith(".mp4") || f.endsWith(".webm")) fs.unlinkSync(path.join(brollDir, f));
}

await record("01-punch-chads", async (page) => {
  await page.click("canvas", { position: { x: 960, y: 540 } });
  const box = await page.locator("canvas").boundingBox();
  if (!box) return;
  for (let i = 0; i < 10; i++) {
    await page.mouse.click(box.x + box.width * 0.58 + i * 26, box.y + box.height * 0.41 + (i % 5) * 17);
    await page.waitForTimeout(180);
  }
  await page.waitForTimeout(2200);
});

await record("02-crank-play", async (page) => {
  await page.click("canvas", { position: { x: 960, y: 540 } });
  const [tx, ty] = await tagPoint(page, "twinkle");
  await page.mouse.click(tx, ty);
  await page.waitForTimeout(250);
  for (let f = 0; f < 45; f++) {
    await page.mouse.click(1310 + Math.cos(f * 0.4) * 48, 690 + Math.sin(f * 0.4) * 36);
    await page.waitForTimeout(90);
  }
});

await record("03-random-melody", async (page) => {
  await page.click("canvas", { position: { x: 960, y: 540 } });
  const r = await tagPoint(page, "random");
  await page.mouse.click(r[0], r[1]);
  const box = await page.locator("canvas").boundingBox();
  if (box) {
    for (let i = 0; i < 14; i++) {
      await page.mouse.click(box.x + box.width * 0.52 + (i % 7) * 32, box.y + box.height * 0.43 + (i % 5) * 16);
      await page.waitForTimeout(100);
    }
  }
  const a = await tagPoint(page, "auto");
  await page.mouse.click(a[0], a[1]);
  await page.waitForTimeout(4500);
});

await record("04-hero-wide", async (page) => {
  await page.click("canvas", { position: { x: 960, y: 540 } });
  const t = await tagPoint(page, "twinkle");
  await page.mouse.click(t[0], t[1]);
  const a = await tagPoint(page, "auto");
  await page.mouse.click(a[0], a[1]);
  await page.waitForTimeout(5500);
});

{
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: VIEW });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  await page.click("canvas", { position: { x: 960, y: 540 } });
  const t = await tagPoint(page, "twinkle");
  const a = await tagPoint(page, "auto");
  await page.mouse.click(t[0], t[1]);
  await page.mouse.click(a[0], a[1]);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(root, "screenshot.png") });
  await browser.close();
}

console.log("ok");