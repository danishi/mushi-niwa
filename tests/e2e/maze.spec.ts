import { expect, test, type Page } from '@playwright/test';
import { APP, WIDE } from './app';

/* ダンゴムシ コロコロめいろ */

type Run = { x: number; y: number; vx: number; vy: number; phase: string; falls: number; maze: { goal: { x: number; y: number }; start: { x: number; y: number }; hazards: Array<{ kind: string; x: number; y: number }> } };
type Vec = { x: number; y: number; z: number; project: (c: unknown) => void };
type Obj = { userData: Record<string, unknown>; getWorldPosition: (v: Vec) => Vec };
type W = Window & {
  __mushi: {
    ui: { getState: () => { go: (s: string) => void } };
    settings: { getState: () => { mazeLevel: number; set: (p: Record<string, unknown>) => void } };
    progress: { getState: () => { stickers: string[] } };
    maze: { getState: () => { level: number; phase: string; setup: (level?: number) => void } };
    mazeRun: { current: Run | null };
    tilt: () => { x: number; y: number };
    bgm: () => string | null;
  };
  __r3f: {
    scene: { traverse: (f: (o: Obj) => void) => void };
    camera: { position: Vec };
    size: { width: number; height: number; left: number; top: number };
  };
};

const settled = (page: Page) => expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 30000 });

async function toGarden(page: Page) {
  await page.goto(APP);
  await page.getByTestId('boot-tap').tap();
  await page.getByTestId('start-button').tap();
  await settled(page);
  await page.waitForFunction(() => '__mushi' in window);
  test.skip(await page.getByTestId('no-webgl').isVisible(), 'WebGL is not available in this browser');
}

/** にわの 3D の 入口（植木鉢）の 位置を 画面の 座標に して タップする */
async function tapPortal(page: Page, label: string) {
  const at = await page.evaluate(async (label) => {
    const w = window as unknown as W;
    const cam = w.__r3f.camera;
    // カメラの 移動が おわるまで 待つ
    let last = '';
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 100));
      const now = `${cam.position.x.toFixed(3)},${cam.position.y.toFixed(3)},${cam.position.z.toFixed(3)}`;
      if (now === last) break;
      last = now;
    }
    let found: Vec | null = null;
    w.__r3f.scene.traverse((o) => {
      if (o.userData.portal === label && !found) {
        const V = cam.position.constructor as new () => Vec;
        const v = o.getWorldPosition(new V());
        v.y += 0.15;
        found = v;
      }
    });
    if (!found) return null;
    const v = found as Vec;
    v.project(cam);
    const s = w.__r3f.size;
    return { x: s.left + ((v.x + 1) / 2) * s.width, y: s.top + ((1 - v.y) / 2) * s.height };
  }, label);
  expect(at).not.toBeNull();
  await page.touchscreen.tap(at!.x, at!.y);
}

test('pill bug maze: roll with the arrows, reach the flower pot, and grow the maze', WIDE, async ({ page }) => {
  await toGarden(page);
  // にわの たおれた 植木鉢から 入る
  await tapPortal(page, 'ダンゴムシ コロコロめいろ');
  await settled(page);
  await expect(page.getByTestId('maze-hud')).toBeVisible();
  await expect(page.getByTestId('maze-ready')).toBeVisible();
  await expect(page.getByTestId('maze-level-chip')).toContainText('めいろ 1');
  // タブレット・スマホでは 画面の 向きの ロックを 案内する（ページからは 回転を 止められない）
  await expect(page.getByTestId('maze-lock')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__mushi.bgm()), { timeout: 30000 }).toBe('maze');
  // 1 だんめは あな・みずたまりが ない
  expect(await page.evaluate(() => (window as unknown as W).__mushi.mazeRun.current!.maze.hazards.length)).toBe(0);
  await page.getByTestId('maze-start').tap();
  // テストの ブラウザには ジャイロが ないので 矢印ボタン（ユーザー判断）
  await expect(page.getByTestId('maze-pad')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('maze-hint')).toBeVisible();
  // 矢印を 押して いる 間 その 向きに ころがる
  const x0 = await page.evaluate(() => (window as unknown as W).__mushi.mazeRun.current!.x);
  const y0 = await page.evaluate(() => (window as unknown as W).__mushi.mazeRun.current!.y);
  await page.getByTestId('maze-up').dispatchEvent('pointerdown');
  await page.getByTestId('maze-right').dispatchEvent('pointerdown');
  // 矢印が かたむきに なって いる（押した 向き）
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__mushi.tilt())).toEqual({ x: expect.closeTo(0.707, 2), y: expect.closeTo(-0.707, 2) });
  // スタートは 左下の すみ。上か 右の どちらかは かならず ひらいて いる（めいろは 毎回 ちがうので 向きは きめない）
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const r = (window as unknown as W).__mushi.mazeRun.current!;
          return Math.max(-r.vy, r.vx);
        }),
      { timeout: 15000 },
    )
    .toBeGreaterThan(0.05);
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup')));
  const moved = await page.evaluate(() => (window as unknown as W).__mushi.mazeRun.current!);
  expect(Math.hypot(moved.x - x0, moved.y - y0)).toBeGreaterThan(0.01);
  // ゴールの 植木鉢まで はこぶ（ソフトウェア描画は おそいので 位置で）
  await page.evaluate(() => {
    const run = (window as unknown as W).__mushi.mazeRun.current!;
    run.x = run.maze.goal.x + 0.5;
    run.y = run.maze.goal.y + 0.5;
    run.vx = run.vy = 0;
  });
  await expect(page.getByTestId('maze-result')).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('maze-fact')).toContainText('ダンゴムシ');
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__mushi.progress.getState().stickers)).toContain('maze-1');
  // つぎは 1 だん 大きい めいろ（おぼえて いる）
  expect(await page.evaluate(() => (window as unknown as W).__mushi.settings.getState().mazeLevel)).toBe(2);
  await expect(page.getByTestId('maze-next')).toBeEnabled({ timeout: 10000 });
  await page.getByTestId('maze-next').tap();
  await expect(page.getByTestId('maze-ready')).toBeVisible();
  await expect(page.getByTestId('maze-level-chip')).toContainText('めいろ 2');
  await page.getByTestId('maze-back').tap();
  await settled(page);
  await expect(page.getByTestId('garden-hud')).toBeVisible();
});

test('pill bug maze: falling into a hole or a puddle only sends the bug back to the start', async ({ page }) => {
  await toGarden(page);
  await page.evaluate(() => {
    const m = (window as unknown as W).__mushi;
    m.maze.getState().setup(6);
    m.ui.getState().go('maze');
  });
  await settled(page);
  await expect(page.getByTestId('maze-level-chip')).toContainText('めいろ 6');
  await page.getByTestId('maze-start').tap();
  await expect(page.getByTestId('maze-pad')).toBeVisible({ timeout: 10000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__mushi.maze.getState().phase)).toBe('play');
  // まるまって ころがりだすのを 待ってから、あなの 上へ
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const run = (window as unknown as W).__mushi.mazeRun.current!;
    // 小さい めいろでは 道から はずれた 部屋が すくなく、あなが ない ことも ある（みずたまりでも 同じ）
    const h = run.maze.hazards.find((z) => z.kind === 'hole') ?? run.maze.hazards[0]!;
    run.x = h.x + 0.05;
    run.y = h.y;
  });
  await expect(page.getByTestId('maze-callout')).toContainText('スタートから もういちど', { timeout: 15000 });
  // スタートに もどって また ころがせる（罰なし）
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__mushi.mazeRun.current!.phase), { timeout: 30000 }).toBe('roll');
  const back = await page.evaluate(() => (window as unknown as W).__mushi.mazeRun.current!);
  expect(back.falls).toBe(1);
  expect(Math.abs(back.x - (back.maze.start.x + 0.5))).toBeLessThan(0.3);
  expect(Math.abs(back.y - (back.maze.start.y + 0.5))).toBeLessThan(0.3);
  // ヒントで ひかる 道
  await page.getByTestId('maze-hint').tap();
  await expect(page.getByTestId('maze-callout')).toContainText('ひかる みち');
});
