// むしレースの 見た目を 撮る（開発用。先に `npm run build` と `npx vite preview --port 4173`）。
//   node scripts/race-shots.mjs <outDir>
//   VENUE=forest で 会場、FIELD=species:kabutomushi,visitor:oniyanma,... で 4 ひき、STEPS=3.2,4,... で 撮る 間の 秒数、WIDE=1 で iPad 横
import fs from 'node:fs';
import path from 'node:path';
import { webkit, devices } from '@playwright/test';

const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const wide = !!process.env.WIDE;
const browser = await webkit.launch();
const ctx = await browser.newContext(wide ? { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1 } : { ...devices['iPhone 16'], deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
await page.goto('http://localhost:4173/mushi-niwa/?e2e');
await page.waitForSelector('[data-testid=boot-tap]:not([disabled])', { timeout: 90000 });
await page.getByTestId('boot-tap').click({ force: true });
await page.getByTestId('start-button').click();
await page.waitForFunction(() => '__mushi' in window);
await page.waitForTimeout(1500);
const field = (process.env.FIELD ?? 'species:kabutomushi,visitor:oniyanma,visitor:tonosama,visitor:katatsumuri').split(',').map((s) => {
  const [kind, id] = s.split(':');
  return { kind, id };
});
await page.evaluate(([field, venue]) => {
  if (venue) window.__forceVenue = venue;
  const m = window.__mushi;
  m.race.getState().setup([], field);
  m.ui.getState().go('race');
}, [field, process.env.VENUE]);
await page.waitForFunction(() => !document.querySelector('[data-testid=loading]'), null, { timeout: 60000 });
await page.waitForTimeout(2500);
let n = 0;
const snap = async (name) => {
  const f = path.join(out, `${String(n++).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path: f });
  console.log(f);
};
await snap('pick');
await page.evaluate(() => {
  const r = window.__mushi.race.getState();
  r.choose(0);
  r.start();
});
const steps = (process.env.STEPS ?? '3.2,4,4,4,4,4,4').split(',').map(Number);
for (const s of steps) {
  await page.evaluate((s) => {
    const r = window.__mushi.race;
    for (let t = 0; t < s && !r.getState().state?.done; t += 0.05) r.getState().step(0.05);
  }, s);
  await page.waitForTimeout(1800);
  const d = await page.evaluate(() => {
    const s = window.__mushi.race.getState().state;
    return s ? s.runners.map((r) => r.d.toFixed(1)).join(',') + ' ' + s.runners[0].terrain : '';
  });
  await snap(`t${n}-${d.replace(/[ ,]/g, '_')}`);
}
await browser.close();
