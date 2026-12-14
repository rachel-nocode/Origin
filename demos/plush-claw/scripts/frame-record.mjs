/** Deterministic 30fps capture via canvas stepFrame + ffmpeg. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const launch = () => chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

export async function recordSession({ url, clips }) {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(url, { waitUntil: "load", timeout: 120_000 });
  await page.waitForFunction(() => window.__plushClaw?.().ready, undefined, { timeout: 120_000 });
  await page.evaluate(() => window.__plushClaw?.().beginFilm());

  for (const clip of clips) {
    const frameDir = fs.mkdtempSync(path.join(path.dirname(clip.outPath), `.frames-${clip.name}-`));
    await clip.setup(page);
    for (let f = 0; f < clip.frames; f++) {
      if (clip.perFrame) await clip.perFrame(page, f);
      await page.evaluate(() => window.__plushClaw?.().stepFrame());
      const data = await page.evaluate(() => document.getElementById("stage").toDataURL("image/jpeg", 0.92));
      fs.writeFileSync(
        path.join(frameDir, `f${String(f + 1).padStart(5, "0")}.jpg`),
        Buffer.from(data.split(",")[1], "base64"),
      );
    }
    execSync(
      `ffmpeg -y -framerate ${clip.fps ?? 30} -i "${frameDir}/f%05d.jpg" -vf "scale=1920:1080" -c:v libx264 -pix_fmt yuv420p -crf 22 -preset medium -movflags +faststart "${clip.outPath}"`,
      { stdio: "ignore" },
    );
    fs.rmSync(frameDir, { recursive: true });
    console.log("Wrote", clip.outPath);
  }

  await page.evaluate(() => window.__plushClaw?.().endFilm());
  await browser.close();
}

/** @deprecated single clip */
export async function recordClip(opts) {
  await recordSession({
    url: opts.url,
    clips: [{ name: "one", ...opts, outPath: opts.outPath }],
  });
}