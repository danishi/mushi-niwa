import { create } from 'zustand';
import * as m from '../sim/maze';
import { playEvents } from './events';
import { useSettings } from './settings';
import { readTilt } from './tilt';

/**
 * ダンゴムシ コロコロめいろの ストア。
 * よーい（`ready`：盤を 見て スタートを 押す）→ ころがす（`play`）→ ゴール（`clear`：つぎの めいろへ）。
 * 玉の 位置は 毎フレーム 変わるので `mazeRun.current`（可変オブジェクト）に おき、3D が `useFrame` で 読む。
 * 音・ことば・3D の 演出は `mazeFx`。
 */
export type MazeFx = m.MazeEvent | { type: 'curl' };

type FxListener = (e: MazeFx) => void;
const fxListeners = new Set<FxListener>();

export const mazeFx = {
  emit(e: MazeFx) {
    for (const l of fxListeners) l(e);
  },
  on(l: FxListener): () => void {
    fxListeners.add(l);
    return () => {
      fxListeners.delete(l);
    };
  },
};

/** 玉（毎フレーム 書きかわる） */
export const mazeRun: { current: m.MazeRun | null } = { current: null };

/** スタートを 押してから まるまって ころがりだすまで（秒） */
export const CURL_SECONDS = 0.7;
/** ゴールしてから 結果の 札が 出るまで（ダンゴムシが 植木鉢に もぐる 間） */
export const GOAL_SECONDS = 2.6;
/** いちばん 大きい めいろの 段（これより 先は 大きさが かわらない） */
export const BIG_LEVEL = 8;
/** ヒントの 道を 見せる 秒数 */
const HINT_SECONDS = 4;

export interface MazeMsg {
  text: string;
  tone: 'start' | 'fall' | 'goal' | 'hint';
  at: number;
}

export type MazeStage = 'ready' | 'play' | 'clear';

interface MazeStore {
  level: number;
  maze: m.Maze | null;
  phase: MazeStage;
  /** めいろの 番号（3D を 作りなおす） */
  round: number;
  falls: number;
  msg: MazeMsg | null;
  /** ころがりだす 時刻（まるまる 間は うごかない） */
  rollAt: number;
  /** ヒントの 道を 見せて いる 間（performance.now） */
  hintUntil: number;
  /** ゴールまでの 秒数（結果に 出す） */
  time: number;
  /** めいろを 用意する（level を 省くと 前に 遊んだ 大きさ） */
  setup: (level?: number) => void;
  /** スタート（まるまって ころがりだす） */
  begin: () => void;
  step: (dt: number) => void;
  /** つぎの めいろ（1 段 大きく） */
  next: () => void;
  /** おなじ 大きさで ちがう 形 */
  again: () => void;
  hint: () => void;
}

function savedLevel(): number {
  return Math.max(1, Math.min(BIG_LEVEL, useSettings.getState().mazeLevel || 1));
}

export const useMaze = create<MazeStore>()((set, get) => {
  function fresh(level: number) {
    const maze = m.makeMaze(Math.random, level);
    mazeRun.current = m.startRun(maze);
    return { level, maze, phase: 'ready' as const, round: get().round + 1, falls: 0, msg: null, rollAt: 0, hintUntil: 0, time: 0 };
  }
  return {
    level: 1,
    maze: null,
    phase: 'ready',
    round: 0,
    falls: 0,
    msg: null,
    rollAt: 0,
    hintUntil: 0,
    time: 0,
    setup: (level) => set(fresh(level ?? savedLevel())),
    begin: () => {
      if (get().phase !== 'ready' || !mazeRun.current) return;
      set({ phase: 'play', rollAt: performance.now() + CURL_SECONDS * 1000, msg: { text: 'まるまって… ころころ！', tone: 'start', at: performance.now() } });
      mazeFx.emit({ type: 'curl' });
    },
    step: (dt) => {
      const st = get();
      const run = mazeRun.current;
      if (!run || st.phase !== 'play' || performance.now() < st.rollAt) return;
      const events = m.stepMaze(run, run.phase === 'roll' ? readTilt() : { x: 0, y: 0 }, dt);
      const now = performance.now();
      for (const e of events) {
        if (e.type === 'fall') {
          set({
            falls: run.falls,
            msg: { text: e.kind === 'hole' ? 'あなに おちちゃった！ スタートから もういちど' : 'みずたまりに ぽちゃん！ スタートから もういちど', tone: 'fall', at: now },
          });
        } else if (e.type === 'respawn') {
          set({ msg: { text: 'まるまって… ころころ！', tone: 'start', at: now } });
        } else if (e.type === 'goal') {
          set({ time: run.time, msg: { text: 'ゴール！ おうちに ついたよ', tone: 'goal', at: now } });
          playEvents.emit('mazeGoal');
          if (st.level >= BIG_LEVEL) playEvents.emit('mazeBig');
          // つぎは 1 段 大きい めいろから（おぼえて おく）
          const s = useSettings.getState();
          if (st.level + 1 > (s.mazeLevel || 1)) s.set({ mazeLevel: Math.min(BIG_LEVEL, st.level + 1) });
        }
        mazeFx.emit(e);
      }
      if (run.phase === 'goal' && run.t >= GOAL_SECONDS) set({ phase: 'clear' });
    },
    next: () => set(fresh(Math.min(BIG_LEVEL, get().level + 1))),
    again: () => set(fresh(get().level)),
    hint: () => {
      if (get().phase !== 'play') return;
      set({ hintUntil: performance.now() + HINT_SECONDS * 1000, msg: { text: 'ひかる みちを たどってね', tone: 'hint', at: performance.now() } });
    },
  };
});
