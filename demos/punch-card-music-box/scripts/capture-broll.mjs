// Records the b-roll clips into broll/ and refreshes screenshot.png.
// Start `bun run dev` first. Set CHROME to a Chromium path if Playwright's own is missing.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const base = process.env.DEMO_URL ?? "http://127.0.0.1:5173/";
const root = path.resolve(import.meta.dirname, "..");
const brollDir = path.join(root, "broll");
const VIEW = { width: 1920, height: 1080 };
const launch = () => chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
fs.mkdirSync(brollDir, { recursive: true });

const layout = (page) => page.evaluate(() => window.__musicBox());

async function punch(page, cells) {
  const L = await layout(page);
  for (const [i, row] of cells) {
    await page.mouse.click(L.punchMinX + L.cellW * (2 + i), L.stripTop + L.cellH * (row + 0.5));
    await page.waitForTimeout(160);
  }
}

async function crank(page, turns, step = 0.22) {
  const L = await layout(page);
  const at = (a) => [L.crankCx + Math.cos(a) * L.crankArm, L.crankCy + Math.sin(a) * L.crankArm];
  await page.mouse.move(...at(L.crankAngle));
  await page.mouse.down();
  const frames = Math.round((turns * Math.PI * 2) / step);
  for (let f = 1; f <= frames; f++) {
    await page.mouse.move(...at(L.crankAngle + f * step));
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

/** Records via the CDP screencast (no Playwright ffmpeg needed), then encodes with system ffmpeg. */
async function record(name, run) {
  const browser = await launch();
  const page = await browser.newPage({ viewport: VIEW });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);

  const frameDir = fs.mkdtempSync(path.join(brollDir, `.${name}-`));
  const cdp = await page.context().newCDPSession(page);
  const stamps = [];
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    stamps.push(metadata.timestamp);
    fs.writeFileSync(path.join(frameDir, `f${String(stamps.length).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: VIEW.width, maxHeight: VIEW.height });
  await run(page);
  await cdp.send("Page.stopScreencast");
  await browser.close();

  const fps = Math.max(10, Math.round((stamps.length - 1) / (stamps.at(-1) - stamps[0])));
  execSync(
    `ffmpeg -y -framerate ${fps} -i "${frameDir}/f%05d.jpg" -t 12 -vf "scale=${VIEW.width}:${VIEW.height}" -c:v libx264 -pix_fmt yuv420p -crf 24 -preset veryfast -movflags +faststart "${path.join(brollDir, `${name}.mp4`)}"`,
    { stdio: "ignore" },
  );
  fs.rmSync(frameDir, { recursive: true });
}

for (const f of fs.readdirSync(brollDir)) fs.rmSync(path.join(brollDir, f), { recursive: true });

await record("01-punch-chads", async (page) => {
  await page.click('[data-action="clear"]');
  await punch(page, [[0, 14], [2, 12], [4, 10], [6, 9], [8, 7], [10, 9], [12, 10], [14, 12], [16, 14]]);
  await page.waitForTimeout(1500);
});

await record("02-crank-play", async (page) => {
  await crank(page, 4);
  await page.waitForTimeout(1200);
});

await record("03-random-melody", async (page) => {
  await page.click('[data-action="random"]');
  await page.click('[data-action="auto"]');
  await page.waitForTimeout(7000);
});

await record("04-hero-wide", async (page) => {
  await page.click('[data-action="auto"]');
  await page.waitForTimeout(8000);
});

{
  const browser = await launch();
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 2 });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.click('[data-action="twinkle"]');
  await page.click('[data-action="auto"]');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(root, "screenshot.png") });
  await browser.close();
}

console.log("ok");
