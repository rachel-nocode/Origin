import { chromium } from "playwright";
import path from "node:path";

const url = process.env.DEMO_URL ?? "http://127.0.0.1:5173/";
const out = process.env.OUT ?? path.resolve(import.meta.dirname, "..", "screenshot.png");
const width = Number(process.env.W ?? 1920);
const height = Number(process.env.H ?? 1080);

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR ?? 2) });
await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.click('[data-action="twinkle"]');
await page.click('[data-action="auto"]');
await page.waitForTimeout(Number(process.env.WAIT ?? 2600));
await page.screenshot({ path: out });
await browser.close();
