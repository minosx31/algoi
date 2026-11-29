import { chromium } from "playwright";
import { spawn } from "node:child_process";

const PORT = 4180;
const out = process.argv[2] ?? "screenshots";
const ids = ["bubble-sort", "dijkstra", "trapping-rain-water", "edit-distance", "n-queens", "avl", "kmp", "lru-cache"];
const viewports = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } };
const server = spawn("bunx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const base = `http://localhost:${PORT}/`;

try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(base).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const browser = await chromium.launch();
  for (const scheme of ["light", "dark"] as const)
  for (const [vp, viewport] of Object.entries(viewports)) {
    const name = `${scheme}-${vp}`;
    const page = await browser.newPage({ viewport, colorScheme: scheme });
    for (const id of ids) {
      await page.goto(`${base}#/${id}`);
      await page.waitForSelector("h1");
      for (let k = 0; k < 6; k++) await page.getByRole("button", { name: "Next step" }).click();
      await page.waitForTimeout(700);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 0) console.log(`FAIL ${name} ${id}: page scrolls sideways by ${overflow}px`);
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("main *, .sidebar *")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1) && !el.closest("[data-scroll], .code, .tabs, .grid-scroll, .ops-log, .string-view");
          })
          .map((el) => `${el.tagName.toLowerCase()}.${el.className}`),
      );
      if (clipped.length) console.log(`FAIL ${name} ${id}: offscreen ${[...new Set(clipped)].slice(0, 5).join(", ")}`);
      await page.screenshot({ path: `${out}/${name}-${id}.png`, fullPage: vp !== "desktop" });
    }
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
