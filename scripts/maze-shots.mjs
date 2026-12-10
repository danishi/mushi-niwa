// ダンゴムシ コロコロめいろの 見た目を 撮る（開発用。先に `npm run build` と `npx vite preview --port 4173`）。
//   node scripts/maze-shots.mjs <outDir>
//   LEVEL=5 で めいろの 大きさ、GYRO=1 で ジャイロの まね（「まっすぐ」ボタンの 画面）、WIDE=1 で iPad 横、PHONE_WIDE=1 で スマホ 横、GARDEN=1 で にわの 入口も 撮る（GARDEN=only で にわだけ）
import fs from 'node:fs';
import path from 'node:path';
import { webkit, devices } from '@playwright/test';

const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const wide = !!process.env.WIDE;
const phoneWide = !!process.env.PHONE_WIDE;
const browser = await webkit.launch();
const ctx = await browser.newContext(
  wide
    ? { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1 }
    : phoneWide
      ? { viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { ...devices['iPhone 16'], deviceScaleFactor: 2 },
);
const page = await ctx.newPage();
if (process.env.GYRO) {
  // 45° ほど 手前に 立てて 持った まま（画面の 向きに あわせた β・γ）
  await page.addInitScript(() => {
    setInterval(() => {
      const land = window.innerWidth > window.innerHeight;
      const e = new Event('deviceorientation');
      Object.defineProperties(e, { alpha: { value: 0 }, beta: { value: land ? 0 : 40 }, gamma: { value: land ? -40 : 0 } });
      window.dispatchEvent(e);
    }, 50);
  });
}
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
await page.goto('http://localhost:4173/mushi-niwa/?e2e');
await page.waitForSelector('[data-testid=boot-tap]:not([disabled])', { timeout: 90000 });
await page.getByTestId('boot-tap').click({ force: true });
await page.getByTestId('start-button').click();
await page.waitForFunction(() => '__mushi' in window);
await page.waitForFunction(() => !document.querySelector('[data-testid=loading]'), null, { timeout: 60000 });
await page.waitForTimeout(2500);
let n = 0;
const snap = async (name) => {
  const f = path.join(out, `${String(n++).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path: f });
  console.log(f);
};
if (process.env.GARDEN) await snap('garden');
if (process.env.GARDEN === 'only') {
  await browser.close();
  process.exit(0);
}
const level = Number(process.env.LEVEL ?? 3);
await page.evaluate((level) => {
  const m = window.__mushi;
  m.maze.getState().setup(level);
  m.ui.getState().go('maze');
}, level);
await page.waitForFunction(() => !document.querySelector('[data-testid=loading]'), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await snap('ready');
await page.getByTestId('maze-start').click();
await page.waitForTimeout(2500);
await snap('play');
// 道に そって すこし ころがす（自動操縦は ストアの 外から 物理を すすめる）
await page.evaluate(() => {
  const m = window.__mushi;
  const run = m.mazeRun.current;
  const sol = run.maze.solution;
  const c = sol[Math.floor(sol.length / 2)];
  run.x = c.x + 0.5;
  run.y = c.y + 0.5;
  run.vx = 1.2;
  m.maze.getState().hint();
});
await page.waitForTimeout(800);
await snap('hint');
const hole = await page.evaluate(() => {
  const run = window.__mushi.mazeRun.current;
  const h = run.maze.hazards.find((x) => x.kind === 'puddle') ?? run.maze.hazards[0];
  if (!h) return false;
  run.x = h.x + 0.1;
  run.y = h.y;
  return h.kind;
});
if (hole) {
  await page.waitForTimeout(600);
  await snap(`fall-${hole}`);
  await page.waitForTimeout(2200);
}
await page.evaluate(() => {
  const run = window.__mushi.mazeRun.current;
  const g = run.maze.goal;
  run.x = g.x + 0.5;
  run.y = g.y + 0.5;
});
await page.waitForTimeout(1600);
await snap('goal');
await page.waitForTimeout(2600);
await snap('clear');
await browser.close();
