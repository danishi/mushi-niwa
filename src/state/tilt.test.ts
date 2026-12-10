import { describe, expect, it } from 'vitest';
import { guessAngle, shape, toScreen } from './tilt';

/**
 * 画面の 向き a で 持った ときの 重力（画面の 右 gx・下 gy）を 端末の 座標（右 r・下 d）に もどす（`toScreen` の 逆）。
 * a = 90 は 端末の 上が 画面の 左（左に 90° まわした 横向き）。
 */
function deviceGravity(gx: number, gy: number, a: number) {
  const t = (a * Math.PI) / 180;
  return { r: gx * Math.cos(t) - gy * Math.sin(t), d: gx * Math.sin(t) + gy * Math.cos(t) };
}

describe('tilt and screen orientation', () => {
  for (const a of [0, 90, 180, 270]) {
    const portrait = a % 180 === 0;
    it(`finds the screen orientation ${a}° from gravity even when the browser reports a wrong angle`, () => {
      // 45° ほど 手前に 立てて 持つ：重力は 画面の 下を むく
      const g = deviceGravity(0, 0.7, a);
      expect(guessAngle(g.r, g.d, portrait, null, null)).toBe(a);
      // iPad の Safari は 横向きでも 0 を かえした（左右と 上下が 入れかわった）
      expect(guessAngle(g.r, g.d, portrait, 0, null)).toBe(a);
      expect(guessAngle(g.r, g.d, portrait, (a + 180) % 360, null)).toBe(a);
    });

    it(`rolls toward the side tilted down in orientation ${a}°`, () => {
      const base = deviceGravity(0, 0.7, a);
      const angle = guessAngle(base.r, base.d, portrait, null, null);
      // 画面の 右を すこし 下げる
      const right = deviceGravity(0.15, 0.7, a);
      const v = toScreen(right.r - base.r, right.d - base.d, angle);
      expect(v.x).toBeCloseTo(0.15);
      expect(v.y).toBeCloseTo(0);
      // 画面の 手前（下）を すこし 下げる
      const near = deviceGravity(0, 0.82, a);
      const w = toScreen(near.r - base.r, near.d - base.d, angle);
      expect(w.x).toBeCloseTo(0);
      expect(w.y).toBeGreaterThan(0.1);
    });
  }

  it('keeps a sensible orientation when the device lies flat', () => {
    // 平らに おくと 重力からは きめられない：縦横に あう ブラウザの 値 → 前の 値 → 既定
    expect(guessAngle(0.02, 0.01, false, 270, null)).toBe(270);
    expect(guessAngle(0.02, 0.01, false, 0, 270)).toBe(270);
    expect(guessAngle(0.02, 0.01, false, null, null)).toBe(90);
    expect(guessAngle(0.02, 0.01, true, 90, null)).toBe(0);
  });

  it('ignores tiny shakes and caps the tilt at full', () => {
    expect(shape({ x: 0.05, y: 0.05 })).toEqual({ x: 0, y: 0 });
    const full = shape({ x: 3, y: 0 });
    expect(full.x).toBeCloseTo(1);
  });
});
