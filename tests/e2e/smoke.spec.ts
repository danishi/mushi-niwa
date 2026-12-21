import { expect, test } from '@playwright/test';
import { APP, ROOT, WIDE } from './app';

test('boots, unlocks audio by tap, shows title and opens garden', WIDE, async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(ROOT);
  await expect(page.getByTestId('boot-tap')).toBeVisible();
  // タップ領域は 56px 以上
  const box = await page.getByTestId('boot-tap').boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(56);
  await page.getByTestId('boot-tap').tap();
  await expect(page.getByTestId('title-hud')).toBeVisible();
  await expect(page.getByTestId('start-button')).toBeVisible();
  const gate = await page.getByTestId('settings-gate').boundingBox();
  expect(gate!.width).toBeGreaterThanOrEqual(56);
  expect(errors).toEqual([]);
});

test('shows the loading percentage while booting', async ({ page }) => {
  // 起動画面に 出た ％ を ぜんぶ 記録する（index.html の 先置きと React の 入れかわりを またいで）
  await page.addInitScript(() => {
    const seen: number[] = [];
    (window as unknown as { __percents: number[] }).__percents = seen;
    new MutationObserver(() => {
      const text = document.querySelector('.boot-percent')?.textContent;
      const n = text ? parseInt(text, 10) : NaN;
      if (!Number.isNaN(n) && seen.at(-1) !== n) seen.push(n);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  // いちばん 大きい ファイルだけ おくらせて、ダウンロードの とちゅうを 見える ように する
  await page.route(/assets\/r3f-.*\.js/, async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  await page.goto(ROOT);
  await expect(page.getByTestId('boot-tap')).toBeEnabled({ timeout: 40_000 });
  const seen = await page.evaluate(() => (window as unknown as { __percents: number[] }).__percents);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  // ダウンロードの とちゅう（〜50%）と、シェーダの 用意（65%〜）の 両方が 出る
  expect(seen.some((n) => n > 0 && n < 50)).toBe(true);
  expect(seen.some((n) => n >= 65 && n < 100)).toBe(true);
});

test('settings are guarded by a parental gate', async ({ page }) => {
  await page.goto(ROOT);
  await page.getByTestId('boot-tap').tap();
  const gate = page.getByTestId('settings-gate');
  // 短いタップでは開かない
  await gate.tap();
  await expect(page.getByTestId('gate-quiz')).toHaveCount(0);
  // 長押しでクイズが出る
  await gate.dispatchEvent('pointerdown', { pointerId: 1 });
  await page.waitForTimeout(2800);
  await gate.dispatchEvent('pointerup', { pointerId: 1 });
  await expect(page.getByTestId('gate-quiz')).toBeVisible();
  const kanji = (await page.locator('.gate-kanji').textContent())!.split('・');
  const digits = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  for (const k of kanji) await page.getByTestId(`gate-key-${digits.indexOf(k)}`).tap();
  await expect(page.getByTestId('settings-panel')).toBeVisible();
  await page.getByTestId('settings-close').tap();
  await expect(page.getByTestId('settings-panel')).toHaveCount(0);
});

test('reads aloud with the chibi-tts voice', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP);
  await page.getByTestId('boot-tap').tap();
  await expect(page.getByTestId('title-hud')).toBeVisible();
  await page.waitForFunction(() => '__mushi' in window);
  type Hook = { __mushi: { voice: () => { state: string; error: string; spoken: number }; settings: { getState: () => { set: (p: object) => void } } } };
  const voice = () => page.evaluate(() => (window as unknown as Hook).__mushi.voice());
  // 起動の あと 裏で モデル（public/voice/）を 読みこむ
  await expect.poll(async () => (await voice()).state, { timeout: 30000 }).toBe('ready');
  await page.evaluate(() => (window as unknown as Hook).__mushi.settings.getState().set({ speech: true }));
  await page.getByTestId('start-button').tap();
  // 「あそぼう」を 声で 鳴らした
  await expect.poll(async () => (await voice()).spoken).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('PWA manifest is linked', async ({ page }) => {
  await page.goto(ROOT);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toContain('manifest.webmanifest');
});

test('each mode plays its own music', async ({ page }) => {
  await page.goto(APP);
  await page.getByTestId('boot-tap').tap();
  await expect(page.getByTestId('title-hud')).toBeVisible();
  await page.waitForFunction(() => '__mushi' in window);
  const bgm = () => page.evaluate(() => (window as unknown as { __mushi: { bgm: () => string | null } }).__mushi.bgm());
  await expect.poll(bgm).toBe('title');
  await page.getByTestId('start-button').tap();
  await expect(page.getByTestId('garden-hud')).toBeVisible();
  await expect.poll(bgm).toBe('day');
  // ほかの モードへ 行くと 曲が かわる
  for (const screen of ['zukan', 'quiz', 'race', 'nest', 'garden'] as const) {
    await page.evaluate((s) => (window as unknown as { __mushi: { ui: { getState: () => { go: (s: string) => void } } } }).__mushi.ui.getState().go(s), screen);
    await expect.poll(bgm, { timeout: 30000 }).toBe(screen === 'garden' ? 'day' : screen);
  }
});
