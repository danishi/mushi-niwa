/**
 * 起動画面に 出す 読みこみの 進みぐあい（0〜1）の くぎり。
 * スクリプトの ダウンロード（`scripts/boot-loader.js`。React が 動く 前）→ 3D の 組みたて → シェーダの 用意 → 最初の 数フレーム。
 * `vite.config.ts` からも 読むので、ほかの ものを import しない。
 */
export const BOOT_STEPS = {
  /** スクリプトが ぜんぶ 届いた */
  downloaded: 0.5,
  /** スクリプトが 動きだした */
  started: 0.55,
  /** 3D の 部品が そろった（ここから シェーダを 作る） */
  mounted: 0.65,
  /** シェーダが ぜんぶ 使える */
  compiled: 0.95,
} as const;

/** `from`〜`to` の くぎりの 中で `done / total` だけ 進んだ ところ */
export function stepProgress(from: number, to: number, done: number, total: number): number {
  const t = total > 0 ? Math.min(1, Math.max(0, done / total)) : 1;
  return from + (to - from) * t;
}

/** 画面に 出す ％。おわって いない うちは 100 に しない（100% の まま 待たせない） */
export function bootPercent(progress: number): number {
  if (progress >= 1) return 100;
  return Math.min(99, Math.max(0, Math.floor(progress * 100 + 1e-6)));
}
