import { expect, test, type Page } from '@playwright/test';
import { APP, WIDE } from './app';

type Hooks = {
  game: { getState: () => { adopt: (s: string, slot: number) => void } };
  ui: { getState: () => { go: (s: string, id?: string | null) => void } };
};

/** 画面の 切りかえ（ローディング）が 終わるのを 待つ。切りかえ中は タップを 受けない */
const settled = (page: Page) => expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 30000 });

async function start(page: Page) {
  await page.goto(APP);
  await page.getByTestId('boot-tap').tap();
  await page.getByTestId('start-button').tap();
  await settled(page);
  await page.waitForFunction(() => '__mushi' in window);
  await page.evaluate(() => (window as unknown as { __mushi: Hooks }).__mushi.game.getState().adopt('nanahoshi', 0));
}

test('zukan shows met species with facts and hides unmet ones', WIDE, async ({ page }) => {
  await start(page);
  await page.evaluate(() => (window as unknown as { __mushi: Hooks }).__mushi.ui.getState().go('zukan'));
  await settled(page);
  await expect(page.getByTestId('zukan-hud')).toBeVisible();
  await expect(page.getByTestId('zukan-kaiko')).toContainText('？？？');
  await page.getByTestId('zukan-nanahoshi').tap();
  await expect(page.getByTestId('zukan-detail')).toContainText('アブラムシ');
  await expect(page.getByTestId('zukan-detail')).toContainText('Coccinella septempunctata');
});

test('mushi-zumou can be played to a gentle result', WIDE, async ({ page }) => {
  await start(page);
  test.skip(await page.getByTestId('no-webgl').isVisible(), 'WebGL is not available in this browser');
  await page.evaluate(() => (window as unknown as { __mushi: Hooks }).__mushi.ui.getState().go('battle'));
  await settled(page);
  await expect(page.getByTestId('battle-select')).toContainText('たたかわない');
  await page.getByTestId('battle-pick-nanahoshi').tap();
  // はじめては あそびかたの 説明。さいごに 赤い ボタンを 押したまま にする れんしゅう
  await expect(page.getByTestId('battle-howto-guide')).toBeVisible();
  await page.getByTestId('battle-howto-next').tap();
  await page.getByTestId('battle-howto-next').tap();
  await expect(page.getByTestId('battle-howto-start')).toBeDisabled();
  await page.getByTestId('battle-howto-hold').dispatchEvent('pointerdown');
  await expect(page.getByTestId('battle-howto-start')).toBeEnabled({ timeout: 5000 });
  await page.getByTestId('battle-howto-start').tap();
  const push = page.getByTestId('battle-push');
  await expect(push).toBeVisible();
  // はっけよい…（入場の 間は 押せない）→ のこった！
  // 取組の 時間は 描いた フレームで すすむ（1 フレーム 0.05 秒まで）ので、ソフトウェア描画の CI では 出るまで 数秒 かかる
  await expect(page.getByTestId('battle-intro')).toContainText('はっけよい', { timeout: 15000 });
  await expect(page.getByTestId('battle-intro')).toHaveCount(0, { timeout: 15000 });
  // ボタンは 1 つ。技ゲージが いっぱいの ときに 押すと 得意技（相手の 技が 割りこまないよう、相手の ゲージは からに する）
  await page.evaluate(() => {
    const bt = (window as unknown as { __mushi: { battle: { getState: () => { state: object }; setState: (p: object) => void } } }).__mushi.battle;
    bt.setState({ state: { ...bt.getState().state, playerCharge: 1, cpuCharge: 0, cpuTell: 0, playerStun: 0 } });
  });
  await expect(push).toHaveAttribute('data-mode', 'special');
  await push.dispatchEvent('pointerdown');
  await expect(page.getByTestId('battle-fact')).toContainText('しんだふり');
  for (let i = 0; i < 200; i++) {
    if (await page.getByTestId('battle-result').isVisible()) break;
    await push.dispatchEvent('pointerdown');
    await page.waitForTimeout(150);
  }
  await expect(page.getByTestId('battle-result')).toContainText('がんばったね', { timeout: 40000 });
  // 終わって すぐは 連打の いきおいで 次へ 進まない。手を はなすと 押せる ように なる
  await expect(page.getByTestId('battle-again')).toBeDisabled();
  await expect(page.getByTestId('battle-again')).toBeEnabled({ timeout: 6000 });
});

test('when all six cases are full, a child can send one back and welcome a new species', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const m = (window as unknown as { __mushi: Hooks }).__mushi;
    ['kabutomushi', 'namiageha', 'suzumushi', 'kaiko', 'miidera'].forEach((s, i) => m.game.getState().adopt(s, i + 1));
  });
  await page.getByTestId('new-insect').tap({ force: true });
  await expect(page.getByTestId('swap-picker')).toBeVisible();
  await page.getByTestId('swap-kaiko').tap();
  await expect(page.getByTestId('memory-card')).toContainText('カイコ');
  await page.getByTestId('memory-ok').tap({ force: true });
  await expect(page.getByTestId('species-picker')).toBeVisible();
  await page.getByTestId('pick-gomadara').tap();
  await expect(page.getByTestId('stage-label')).toContainText('ゴマダラカミキリ');
});

test('zukan tells that centipedes are not insects', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const m = (window as unknown as { __mushi: Hooks }).__mushi;
    m.game.getState().adopt('tobizumukade', 1);
    m.ui.getState().go('zukan');
  });
  await settled(page);
  await page.getByTestId('zukan-tobizumukade').tap();
  await expect(page.getByTestId('not-insect')).toContainText('こんちゅうでは なく');
});

test('zukan shows a moth visitor as an adult and as a caterpillar', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const m = (window as unknown as { __mushi: Hooks & { progress: { getState: () => { foundVisitor: (id: string) => void } } } }).__mushi;
    m.progress.getState().foundVisitor('oosukashiba');
    m.ui.getState().go('zukan');
  });
  await settled(page);
  await page.getByTestId('tab-guest').tap();
  await page.getByTestId('guest-oosukashiba').tap();
  // おとなの 豆知識 → 幼虫に 切りかえると 幼虫の 豆知識（幼虫は ずかんでだけ 見られる）
  await expect(page.getByTestId('guest-facts')).toContainText('みつを すう');
  await page.getByTestId('guest-stage-larva').tap();
  await expect(page.getByTestId('guest-facts')).toContainText('クチナシ');
  await expect(page.getByTestId('guest-stage-larva')).toHaveClass(/on/);
  await page.getByTestId('guest-stage-adult').tap();
  await expect(page.getByTestId('guest-facts')).toContainText('みつを すう');
});

test('zukan shows the saddleback caterpillar as a larva first and its moth on the second tab', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const m = (window as unknown as { __mushi: Hooks & { progress: { getState: () => { foundVisitor: (id: string) => void } } } }).__mushi;
    m.progress.getState().foundVisitor('saddleback');
    m.ui.getState().go('zukan');
  });
  await settled(page);
  await page.getByTestId('tab-guest').tap();
  await page.getByTestId('guest-saddleback').tap();
  // にわに 来るのは 幼虫なので、ふだんは 幼虫。おとなは ずかんでだけ
  await expect(page.getByTestId('guest-stage-larva')).toHaveClass(/on/);
  await expect(page.getByTestId('guest-facts')).toContainText('サドル');
  await page.getByTestId('guest-stage-adult').tap();
  await expect(page.getByTestId('guest-facts')).toContainText('こげちゃいろ');
});

test('zukan shows the tick as usual first and swollen with blood on the second tab', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const m = (window as unknown as { __mushi: Hooks & { progress: { getState: () => { foundVisitor: (id: string) => void } } } }).__mushi;
    m.progress.getState().foundVisitor('madani');
    m.ui.getState().go('zukan');
  });
  await settled(page);
  await page.getByTestId('tab-guest').tap();
  await page.getByTestId('guest-madani').tap();
  // にわに 来るのは ふだんの すがた。血を すって ふくらんだ すがたは ずかんでだけ
  await expect(page.getByTestId('guest-stage-usual')).toHaveClass(/on/);
  await expect(page.getByTestId('guest-facts')).toContainText('6ぽん');
  await page.getByTestId('guest-stage-fed').tap();
  await expect(page.getByTestId('guest-facts')).toContainText('ふうせん');
});
