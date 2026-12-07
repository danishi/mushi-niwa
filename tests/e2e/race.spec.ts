import { expect, test, type Page } from '@playwright/test';
import { APP, WIDE } from './app';

type Ref = { kind: 'species' | 'visitor'; id: string };
type Hooks = {
  game: { getState: () => { adopt: (s: string, slot: number) => void } };
  ui: { getState: () => { go: (s: string) => void } };
  race: {
    getState: () => {
      setup: (known: Ref[], all: Ref[]) => void;
      step: (dt: number) => void;
      state: { done: boolean; ready: number } | null;
      course: { venue: string; segments: Array<{ terrain: string }> } | null;
    };
  };
};

/** 画面の 切りかえ（ローディング）が 終わるのを 待つ */
const settled = (page: Page) => expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 30000 });

test('mushi race: predict the winner, cheer, and see a gentle result', WIDE, async ({ page }) => {
  await page.goto(APP);
  await page.getByTestId('boot-tap').tap();
  await page.getByTestId('start-button').tap();
  await settled(page);
  await page.waitForFunction(() => '__mushi' in window);
  test.skip(await page.getByTestId('no-webgl').isVisible(), 'WebGL is not available in this browser');
  // ずかんの 子（カブトムシ）＋ たりない ぶんは ほかの 子で おぎなう
  await page.evaluate(() => {
    const m = (window as unknown as { __mushi: Hooks }).__mushi;
    m.game.getState().adopt('kabutomushi', 0);
    m.race.getState().setup(
      [{ kind: 'species', id: 'kabutomushi' }],
      [
        { kind: 'visitor', id: 'oniyanma' },
        { kind: 'visitor', id: 'tonosama' },
        { kind: 'visitor', id: 'katatsumuri' },
        { kind: 'visitor', id: 'guntaiari' },
        { kind: 'species', id: 'gengorou' },
      ],
    );
    m.ui.getState().go('race');
  });
  await settled(page);
  const pick = page.getByTestId('race-pick');
  await expect(pick).toBeVisible();
  await expect(pick).toContainText('カブトムシ');
  await expect(pick).not.toContainText('グンタイアリ');
  await expect(page.getByTestId('race-course')).toBeVisible();
  await expect(page.getByTestId('race-start')).toBeDisabled();
  await page.getByTestId('race-pick-0').tap();
  await page.getByTestId('race-start').tap();
  await expect(page.getByTestId('race-count')).toBeVisible();
  await expect(page.getByTestId('race-bar')).toBeVisible();
  // どん！ の あとは 応援できる（何回でも）
  await page.waitForFunction(() => ((window as unknown as { __mushi: Hooks }).__mushi.race.getState().state?.ready ?? 1) <= 0, null, { timeout: 30000 });
  const cheer = page.getByTestId('race-cheer');
  for (let i = 0; i < 3; i++) await cheer.dispatchEvent('pointerdown');
  await expect(page.getByTestId('race-cheers')).toHaveText('3');
  // ソフトウェア描画は おそいので、レースの 時間は ストアで すすめる
  await page.evaluate(() => {
    const r = (window as unknown as { __mushi: Hooks }).__mushi.race;
    for (let i = 0; i < 2000 && !r.getState().state?.done; i++) r.getState().step(0.05);
  });
  const result = page.getByTestId('race-result');
  await expect(result).toBeVisible({ timeout: 10000 });
  await expect(result).toContainText(/あたり|ざんねん/);
  await expect(result).toContainText('おうえん 3かい');
  // 終わって すぐは 押せない（連打の いきおいで 進まない）
  await expect(page.getByTestId('race-again')).toBeDisabled();
  await expect(page.getByTestId('race-again')).toBeEnabled({ timeout: 6000 });
  // 「もういちど」は 前と ちがう 会場
  const venue = await page.evaluate(() => (window as unknown as { __mushi: Hooks }).__mushi.race.getState().course!.venue);
  await page.getByTestId('race-again').tap();
  await expect(page.getByTestId('race-pick')).toBeVisible();
  await expect(page.getByTestId('race-start')).toBeDisabled();
  expect(await page.evaluate(() => (window as unknown as { __mushi: Hooks }).__mushi.race.getState().course!.venue)).not.toBe(venue);
});

test('mushi race: a forest venue with a log bridge over a stream', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP);
  await page.getByTestId('boot-tap').tap();
  await page.getByTestId('start-button').tap();
  await settled(page);
  await page.waitForFunction(() => '__mushi' in window);
  test.skip(await page.getByTestId('no-webgl').isVisible(), 'WebGL is not available in this browser');
  await page.evaluate(() => {
    const w = window as unknown as { __mushi: Hooks; __forceVenue: string };
    w.__forceVenue = 'forest';
    w.__mushi.race.getState().setup([{ kind: 'species', id: 'gengorou' }], [{ kind: 'species', id: 'kabutomushi' }, { kind: 'visitor', id: 'dangomushi' }, { kind: 'visitor', id: 'tonosama' }]);
    w.__mushi.ui.getState().go('race');
  });
  await settled(page);
  await expect(page.getByTestId('race-venue')).toHaveText(/もりの こみち/);
  const course = await page.evaluate(() => (window as unknown as { __mushi: Hooks }).__mushi.race.getState().course!);
  expect(course.venue).toBe('forest');
  for (const s of course.segments.slice(1, -1)) expect(['leaves', 'mud', 'log', 'hill', 'grass', 'rocks']).toContain(s.terrain);
  // 3D の 中に 景色が ある（小川・丸太・木）
  const meshes = await page.evaluate(() => {
    const r = (window as unknown as { __r3f: { scene: { traverse: (f: (o: { isInstancedMesh?: boolean; isMesh?: boolean }) => void) => void } } }).__r3f;
    let n = 0;
    r.scene.traverse((o) => {
      if (o.isInstancedMesh || o.isMesh) n++;
    });
    return n;
  });
  expect(meshes).toBeGreaterThan(50);
  await page.getByTestId('race-pick-0').tap();
  await page.getByTestId('race-start').tap();
  await page.evaluate(() => {
    const r = (window as unknown as { __mushi: Hooks }).__mushi.race;
    for (let i = 0; i < 2000 && !r.getState().state?.done; i++) r.getState().step(0.05);
  });
  await expect(page.getByTestId('race-result')).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});
