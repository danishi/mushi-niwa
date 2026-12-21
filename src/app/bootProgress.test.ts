import { describe, expect, it } from 'vitest';
import { BOOT_STEPS, bootPercent, stepProgress } from './bootProgress';

describe('起動画面の 進みぐあい', () => {
  it('くぎりは 前から 順に ならぶ', () => {
    const steps = [0, BOOT_STEPS.downloaded, BOOT_STEPS.started, BOOT_STEPS.mounted, BOOT_STEPS.compiled, 1];
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
  });

  it('くぎりの 中を 進み、はみ出さない', () => {
    expect(stepProgress(0.5, 0.9, 0, 4)).toBeCloseTo(0.5);
    expect(stepProgress(0.5, 0.9, 2, 4)).toBeCloseTo(0.7);
    expect(stepProgress(0.5, 0.9, 9, 4)).toBeCloseTo(0.9);
    expect(stepProgress(0.5, 0.9, 0, 0)).toBeCloseTo(0.9);
  });

  it('おわるまで 100% に しない', () => {
    expect(bootPercent(0)).toBe(0);
    expect(bootPercent(0.29)).toBe(29);
    expect(bootPercent(0.9999)).toBe(99);
    expect(bootPercent(1)).toBe(100);
  });
});
