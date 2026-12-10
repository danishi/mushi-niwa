import { describe, expect, it } from 'vitest';
import { BGM_STYLES, bgmMoodFor, chordTones, makeMotif, noteOf, spanOf, varyMotif, type BgmMood } from './bgm';
import type { Screen } from '../state/ui';

/** 決まった 乱数（くりかえし 同じ 結果に する） */
function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

const MOODS = Object.keys(BGM_STYLES) as BgmMood[];

describe('bgmMoodFor', () => {
  it('モードごとに ちがう 曲に なる', () => {
    const screens: Screen[] = ['title', 'garden', 'zukan', 'quiz', 'battle', 'race', 'nest', 'maze'];
    const moods = screens.map((s) => bgmMoodFor(s, false));
    expect(new Set(moods).size).toBe(screens.length);
  });

  it('にわ・おせわ・かんさつは 昼と 夜で かわり、同じ 曲が つづく', () => {
    for (const s of ['garden', 'care', 'observe'] as Screen[]) {
      expect(bgmMoodFor(s, false)).toBe('day');
      expect(bgmMoodFor(s, true)).toBe('night');
    }
  });

  it('ほかの モードは 夜でも 曲が かわらない', () => {
    for (const s of ['title', 'zukan', 'quiz', 'battle', 'race', 'nest', 'maze'] as Screen[]) {
      expect(bgmMoodFor(s, true)).toBe(bgmMoodFor(s, false));
    }
  });
});

describe('BGM の 曲データ', () => {
  it('どの 曲も 速さ・音の 高さが ちがう（聞きわけられる）', () => {
    const keys = MOODS.map((m) => `${BGM_STYLES[m].beat}:${BGM_STYLES[m].root}:${BGM_STYLES[m].stepsPerBar}`);
    expect(new Set(keys).size).toBe(MOODS.length);
  });

  it('ベース・きざみ・打楽器は 小節の 中に ある', () => {
    for (const m of MOODS) {
      const st = BGM_STYLES[m];
      for (const [at] of st.bass.notes) expect(at).toBeLessThan(st.stepsPerBar);
      for (const at of st.comp?.at ?? []) expect(at).toBeLessThan(st.stepsPerBar);
      for (const ats of Object.values(st.drums ?? {})) for (const at of ats) expect(at).toBeLessThan(st.stepsPerBar);
    }
  });
});

describe('makeMotif', () => {
  it('2 小節ぶんで、小節の 頭は 鳴り、さいごは 休む', () => {
    for (const m of MOODS) {
      const st = BGM_STYLES[m];
      for (let seed = 1; seed < 30; seed++) {
        const motif = makeMotif(st, seeded(seed));
        expect(motif).toHaveLength(st.stepsPerBar * 2);
        expect(motif[0]).not.toBeNull();
        expect(motif[st.stepsPerBar]).not.toBeNull();
        expect(motif[motif.length - 1]).toBeNull();
        for (const n of motif) if (n !== null) expect(n >= 0 && n < spanOf(st)).toBe(true);
      }
    }
  });

  it('となりの 音へ 小さく 動く（2 歩まで）', () => {
    const st = BGM_STYLES.day;
    const notes = makeMotif(st, seeded(7)).filter((n): n is number => n !== null);
    for (let i = 1; i < notes.length; i++) expect(Math.abs(notes[i]! - notes[i - 1]!)).toBeLessThanOrEqual(2);
  });

  it('varyMotif は 前半を のこして 後半だけ かえる', () => {
    const st = BGM_STYLES.zukan;
    const a = makeMotif(st, seeded(3));
    const b = varyMotif(st, a, seeded(99));
    expect(b.slice(0, st.stepsPerBar)).toEqual(a.slice(0, st.stepsPerBar));
  });
});

describe('noteOf', () => {
  it('小節の 頭は 今の 和音の 音に よせる', () => {
    for (const m of MOODS) {
      const st = BGM_STYLES[m];
      for (const chord of st.chords) {
        const tones = chordTones(st, chord).map((t) => t % 12);
        for (let idx = 0; idx < spanOf(st); idx++) {
          const n = noteOf(st, idx, chord, true);
          expect(tones).toContain((((n - st.root) % 12) + 12) % 12);
        }
      }
    }
  });

  it('音階の 外の 音は 出さない', () => {
    for (const m of MOODS) {
      const st = BGM_STYLES[m];
      for (let idx = 0; idx < spanOf(st); idx++) {
        const n = noteOf(st, idx, st.chords[1]!, false);
        expect(st.scale).toContain((((n - st.root) % 12) + 12) % 12);
      }
    }
  });
});
