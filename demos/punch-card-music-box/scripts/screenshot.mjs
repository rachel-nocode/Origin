import { chromium } from "playwright";
import path from "node:path";

const page_url = "http://127.0.0.1:5173/";
const root = path.resolve(import.meta.dirname, "..");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 940 } });
await page.goto(page_url, { waitUntil: "networkidle" });
await page.click("canvas", { position: { x: 180, y: 520 } });
await page.click('[data-action="twinkle"]');
await page.click('[data-action="auto"]');
await page.waitForTimeout(2400);
await page.screenshot({ path: path.join(root, "screenshot.png") });
await browser.close();