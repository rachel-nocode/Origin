// Records b-roll clips into broll/. Start `bun run dev` first.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const base = process.env.DEMO_URL ?? "http://localhost:5173/";
const root = path.resolve(import.meta.dirname, "..");
const brollDir = path.join(root, "broll");
const VIEW = { width: 1920, height: 1080 };
const launch = () => chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
fs.mkdirSync(brollDir, { recursive: true });

async function waitReady(page) {
  for (let i = 0; i < 80; i++) {
    const ok = await page.evaluate(() => window.__plushClaw?.().ready);
    if (ok) return;
    await page.waitForTimeout(100);
  }
  throw new Error("Plush Claw not ready");
}

async function record(name, run) {
  const browser = await launch();
  const page = await browser.newPage({ viewport: VIEW });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await waitReady(page);
  await page.waitForTimeout(400);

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
  await page.waitForTimeout(500);
  await cdp.send("Page.stopScreencast");
  await browser.close();

  const fps = Math.max(15, Math.min(60, Math.round((stamps.length - 1) / Math.max(0.001, stamps.at(-1) - stamps[0]))));
  execSync(
    `ffmpeg -y -framerate ${fps} -i "${frameDir}/f%05d.jpg" -t 15 -vf "scale=${VIEW.width}:${VIEW.height}" -c:v libx264 -pix_fmt yuv420p -crf 26 -preset veryfast -movflags +faststart "${path.join(brollDir, `${name}.mp4`)}"`,
    { stdio: "ignore" },
  );
  fs.rmSync(frameDir, { recursive: true });
}

for (const f of fs.readdirSync(brollDir)) {
  if (!f.startsWith(".")) fs.rmSync(path.join(brollDir, f));
}

await record("01-coin-insert", async (page) => {
  await page.click("#coin-slot");
  await page.waitForTimeout(2000);
});

await record("02-drop-squish-grab", async (page) => {
  await page.evaluate(() => {
    const c = window.__plushClaw?.();
    c.setHeroCamera();
    c.insertCoin();
    c.setStick(0, 0.2);
  });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const c = window.__plushClaw?.();
    c.setStick(0, 0);
    c.drop();
  });
  await page.waitForTimeout(5500);
});

await record("03-slip-miss", async (page) => {
  await page.evaluate(() => window.__plushClaw?.().insertCoin());
  await page.evaluate(async () => {
    await window.__plushClaw?.().forceMissScript();
  });
  await page.waitForTimeout(4500);
});

await record("04-win-ticket", async (page) => {
  await page.evaluate(() => window.__plushClaw?.().setHeroCamera());
  await page.evaluate(async () => {
    await window.__plushClaw?.().forceWinScript();
  });
  await page.waitForTimeout(9000);
});

await record("05-hero-wide", async (page) => {
  await page.evaluate(() => {
    const c = window.__plushClaw?.();
    c.setWideCamera();
    c.insertCoin();
    c.setStick(0.35, 0.15);
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__plushClaw?.().setStick(-0.25, 0.35));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__plushClaw?.().setStick(0, 0));
  await page.waitForTimeout(1500);
});

console.log("B-roll saved to", brollDir);