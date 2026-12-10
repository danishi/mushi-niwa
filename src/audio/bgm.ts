/**
 * BGM の 曲データ（モードごとの 曲調）と、メロディを 作る 純ロジック。
 * 音を 鳴らすのは `audio.ts`。ここは Web Audio に さわらないので Vitest で 確かめられる。
 *
 * 曲は 自動生成だが、2 小節の モチーフを AABA で くりかえすので 「同じ 曲」に 聞こえる。
 * 16 小節ごとに モチーフを 作りなおして あきさせない。
 */
import type { Screen } from '../state/ui';

export type BgmMood = 'title' | 'day' | 'night' | 'zukan' | 'quiz' | 'battle' | 'race' | 'nest' | 'maze';

export type BgmVoice = 'bell' | 'tri' | 'pluck' | 'flute' | 'square' | 'marimba' | 'sine';
export type DrumName = 'kick' | 'snare' | 'hat' | 'wood' | 'taiko' | 'rim' | 'shaker';

export interface BgmStyle {
  /** 1 ステップ（8 分音符）の 秒数 */
  beat: number;
  /** 1 小節の ステップ数（8 = 4 拍子、6 = 3 拍子・6/8） */
  stepsPerBar: number;
  /** 主音（MIDI） */
  root: number;
  /** 音階（主音からの 半音） */
  scale: number[];
  /** 小節ごとの 和音の 根音（主音からの 半音） */
  chords: number[];
  /** 裏の ステップを おくらせる 割合（はずむ 感じ） */
  swing?: number;
  /** ベース: [小節内の ステップ, 根音からの 半音, 長さ（ステップ）]。根音は 主音の 2 オクターブ下 */
  bass: { notes: [number, number, number][]; voice: BgmVoice; gain: number };
  /** 和音の きざみ（ウン・チャッ・チャッ の チャッ） */
  comp?: { at: number[]; voice: BgmVoice; gain: number; len: number };
  /** 小節の 頭で 和音を うすく のばす */
  pad?: { gain: number };
  /** メロディ */
  lead: { voice: BgmVoice; gain: number; len: number; density: number; octave: number };
  /** 打楽器: 小節内の ステップ */
  drums?: Partial<Record<DrumName, number[]>>;
  /** ときどき まぜる 音（夜の 虫の 声・土の 中の しずく） */
  sprinkle?: 'chirp' | 'drip';
}

const PENTA = [0, 2, 4, 7, 9];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR_PENTA = [0, 3, 5, 7, 10];
/** 民謡音階（わらべうた・おまつりの ひびき） */
const MINYO = [0, 3, 5, 7, 10];

export const BGM_STYLES: Record<BgmMood, BgmStyle> = {
  // タイトル: オルゴール。高い 鈴の 音が ゆっくり
  title: {
    beat: 0.42,
    stepsPerBar: 8,
    root: 72,
    scale: PENTA,
    chords: [0, 5, 7, 5],
    bass: { notes: [[0, 0, 6]], voice: 'sine', gain: 0.18 },
    comp: { at: [4], voice: 'bell', gain: 0.05, len: 3 },
    lead: { voice: 'bell', gain: 0.13, len: 3, density: 0.5, octave: 0.15 },
  },
  // にわ（昼）: のんびり おさんぽの 6/8。ぽろん と はじく ベース
  day: {
    beat: 0.3,
    stepsPerBar: 6,
    root: 65,
    scale: PENTA,
    chords: [0, 5, 0, 7],
    swing: 0.12,
    bass: { notes: [[0, 0, 2], [3, 7, 2]], voice: 'pluck', gain: 0.2 },
    comp: { at: [2, 5], voice: 'pluck', gain: 0.045, len: 1 },
    lead: { voice: 'tri', gain: 0.15, len: 2.2, density: 0.6, octave: 0.25 },
    drums: { shaker: [1, 2, 4, 5] },
  },
  // にわ（夜）: しずかに ゆっくり。うすい 和音と 虫の 声
  night: {
    beat: 0.6,
    stepsPerBar: 8,
    root: 60,
    scale: PENTA,
    chords: [0, 9, 5, 7],
    bass: { notes: [[0, 0, 7]], voice: 'sine', gain: 0.2 },
    pad: { gain: 0.035 },
    lead: { voice: 'tri', gain: 0.13, len: 2.5, density: 0.35, octave: 0.15 },
    sprinkle: 'chirp',
  },
  // ずかん: 博物館の ワルツ（ウン・チャッ・チャッ）
  zukan: {
    beat: 0.34,
    stepsPerBar: 6,
    root: 74,
    scale: MAJOR,
    chords: [0, 9, 2, 7],
    bass: { notes: [[0, 0, 2]], voice: 'sine', gain: 0.2 },
    comp: { at: [2, 4], voice: 'bell', gain: 0.04, len: 1.5 },
    pad: { gain: 0.02 },
    lead: { voice: 'bell', gain: 0.12, len: 2, density: 0.55, octave: 0.1 },
  },
  // クイズ: かんがえる 時計の こちこち＋はずむ ベース
  quiz: {
    beat: 0.26,
    stepsPerBar: 8,
    root: 72,
    scale: PENTA,
    chords: [0, 9, 5, 7],
    bass: { notes: [[0, 0, 1], [2, 7, 1], [4, 12, 1], [6, 7, 1]], voice: 'pluck', gain: 0.22 },
    lead: { voice: 'square', gain: 0.065, len: 0.9, density: 0.55, octave: 0.2 },
    drums: { wood: [0, 2, 4, 6], hat: [3, 7] },
  },
  // むしずもう: おまつりの 太鼓と ふえ（民謡音階）
  battle: {
    beat: 0.2,
    stepsPerBar: 8,
    root: 74,
    scale: MINYO,
    chords: [0, 0, 5, 7],
    bass: { notes: [[0, 0, 3], [4, 0, 3]], voice: 'sine', gain: 0.14 },
    lead: { voice: 'flute', gain: 0.11, len: 1.8, density: 0.5, octave: 0.25 },
    drums: { taiko: [0, 3, 6], rim: [2, 4, 7] },
  },
  // むしレース: うんどうかいの かけあし（ズン・チャッ）
  race: {
    beat: 0.16,
    stepsPerBar: 8,
    root: 67,
    scale: MAJOR,
    chords: [0, 5, 7, 0],
    bass: { notes: [[0, 0, 1], [4, 7, 1]], voice: 'pluck', gain: 0.24 },
    comp: { at: [2, 6], voice: 'pluck', gain: 0.05, len: 1 },
    lead: { voice: 'square', gain: 0.055, len: 1, density: 0.8, octave: 0.2 },
    drums: { kick: [0, 4], snare: [2, 6], hat: [1, 3, 5, 7] },
  },
  // アリの す: 土の 中の やわらかい 木琴。ときどき しずくの 音
  nest: {
    beat: 0.34,
    stepsPerBar: 8,
    root: 57,
    scale: MINOR_PENTA,
    chords: [0, 5, 3, 7],
    bass: { notes: [[0, 12, 4], [5, 19, 3]], voice: 'sine', gain: 0.2 },
    pad: { gain: 0.025 },
    lead: { voice: 'marimba', gain: 0.17, len: 1.6, density: 0.5, octave: 0.3 },
    sprinkle: 'drip',
  },
  // ダンゴムシ コロコロめいろ: ころころ はずむ 木琴と はじく ベース（すこし はねる）
  maze: {
    beat: 0.22,
    stepsPerBar: 8,
    root: 69,
    scale: PENTA,
    chords: [0, 7, 9, 5],
    swing: 0.16,
    bass: { notes: [[0, 0, 2], [3, 7, 1], [4, 12, 2], [7, 7, 1]], voice: 'pluck', gain: 0.2 },
    comp: { at: [2, 6], voice: 'marimba', gain: 0.045, len: 1 },
    lead: { voice: 'marimba', gain: 0.16, len: 1.2, density: 0.6, octave: 0.3 },
    drums: { wood: [0, 3, 6], shaker: [1, 2, 5, 7] },
  },
};

/** 画面と 昼夜から 曲を きめる */
export function bgmMoodFor(screen: Screen, night: boolean): BgmMood {
  switch (screen) {
    case 'boot':
    case 'title':
      return 'title';
    case 'garden':
    case 'care':
    case 'observe':
      return night ? 'night' : 'day';
    case 'zukan':
      return 'zukan';
    case 'quiz':
      return 'quiz';
    case 'battle':
      return 'battle';
    case 'race':
      return 'race';
    case 'nest':
      return 'nest';
    case 'maze':
      return 'maze';
  }
}

/** モチーフ: 2 小節ぶんの 音（音階の 何番め。null は やすみ） */
export type Motif = (number | null)[];

/** 音階を 2 オクターブ ならべた ときの 音の 数 */
export const spanOf = (st: BgmStyle) => st.scale.length * 2;

/**
 * 2 小節の モチーフを 作る。となりの 音へ 1〜2 歩ずつ 動く（歌える 形）。
 * 小節の 頭は かならず 鳴らし、さいごは のばす ために 休む。
 */
export function makeMotif(st: BgmStyle, rand: () => number = Math.random): Motif {
  const len = st.stepsPerBar * 2;
  const span = spanOf(st);
  const out: Motif = [];
  let at = Math.floor(st.scale.length * 0.5 + rand() * st.scale.length);
  for (let i = 0; i < len; i++) {
    const pos = i % st.stepsPerBar;
    const strong = pos === 0;
    const last = i >= len - 2;
    if (!strong && (last || rand() > st.lead.density)) {
      out.push(null);
      continue;
    }
    const r = rand();
    const move = r < 0.15 ? 0 : r < 0.55 ? 1 : r < 0.8 ? -1 : r < 0.9 ? 2 : -2;
    at += move;
    if (at < 0) at = 1;
    if (at >= span) at = span - 2;
    out.push(at);
  }
  return out;
}

/** モチーフの うしろ半分だけ 作りかえる（A' の 小節） */
export function varyMotif(st: BgmStyle, m: Motif, rand: () => number = Math.random): Motif {
  const half = st.stepsPerBar;
  const fresh = makeMotif(st, rand);
  return m.map((n, i) => (i >= half ? fresh[i]! : n));
}

/** 8 小節（AABA）の どの 2 小節に どの モチーフを 使うか */
export const FORM = [0, 0, 1, 0] as const;

/** 和音の 音（音階に ある 根音・3 度・5 度。音階に なければ 音階ぜんぶ） */
export function chordTones(st: BgmStyle, chord: number): number[] {
  const pcs = [0, 3, 4, 7].map((d) => (((chord + d) % 12) + 12) % 12);
  const inScale = st.scale.filter((s) => pcs.includes(s % 12));
  return inScale.length >= 2 ? inScale : st.scale;
}

/**
 * モチーフの 1 音を 鳴らす 高さ（MIDI）に する。
 * 小節の 頭は 今の 和音の 音に いちばん 近い ものへ よせる（和音と ぶつからない）。
 */
export function noteOf(st: BgmStyle, idx: number, chord: number, strong: boolean): number {
  const n = st.scale.length;
  const oct = Math.floor(idx / n);
  let deg = st.scale[((idx % n) + n) % n]! + oct * 12;
  if (strong) {
    const tones = chordTones(st, chord);
    let best = deg;
    let bestD = Infinity;
    for (const o of [-12, 0, 12]) {
      for (const t of tones) {
        const c = t + oct * 12 + o;
        const d = Math.abs(c - deg);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    }
    deg = best;
  }
  return st.root + deg;
}
