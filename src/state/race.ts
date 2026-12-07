import { create } from 'zustand';
import { GOOD_LINE, HAPPENINGS, TERRAIN_LINE, type Venue } from '../data/race';
import * as r from '../sim/race';
import { playEvents } from './events';
import { FLAGS } from './flags';

/** あたらしい コース（会場は 前と ちがう ところ。E2E では `window.__forceVenue` で きめられる） */
function newCourse(prev?: r.Course | null): r.Course {
  const forced = FLAGS.e2e ? ((window as unknown as Record<string, unknown>).__forceVenue as Venue | undefined) : undefined;
  return r.makeCourse(Math.random, forced ?? r.pickVenue(Math.random, prev?.venue));
}

/**
 * むしレースの ストア。えらぶ（`field` と `course`、`state` は null）→ よーい どん（`state`）→ ゴール（`state.done`）。
 * できごとは `raceFx` で 3D の 演出へ、ことばは `callout`（大きく）と `line`（実況）へ。
 * 応援（`cheer`）は 演出と 回数だけで、レースの ロジックには 入れない（勝ち負けに かかわらない。ユーザー要望）。
 */
export type RaceFx = r.RaceEvent | { type: 'cheer'; n: number };

type FxListener = (e: RaceFx) => void;
const fxListeners = new Set<FxListener>();

export const raceFx = {
  emit(e: RaceFx) {
    for (const l of fxListeners) l(e);
  },
  on(l: FxListener): () => void {
    fxListeners.add(l);
    return () => {
      fxListeners.delete(l);
    };
  },
};

export interface RaceCallout {
  text: string;
  tone: 'start' | 'happening' | 'lead' | 'finish' | 'cheer';
  at: number;
}

/** 実況の ひとこと（名前は HUD で つける：`who` は runners の 番号） */
export interface RaceLine {
  who: number | null;
  text: string;
  at: number;
}

/** ゴールの 瞬間は ゆっくり（見せ場） */
const SLOW = { seconds: 1.2, scale: 0.35 };

interface RaceStore {
  field: r.RacerRef[] | null;
  course: r.Course | null;
  /** 予想（えらぶ 画面で えらんだ 子） */
  pick: number | null;
  state: r.RaceState | null;
  callout: RaceCallout | null;
  line: RaceLine | null;
  /** 応援した 回数（その レース） */
  cheers: number;
  /** レースの 番号（3D を 作りなおす） */
  round: number;
  slowUntil: number;
  /** あたらしい 4 ひきと コース */
  setup: (known: r.RacerRef[], all: r.RacerRef[]) => void;
  /** 同じ 4 ひきで、あたらしい コース */
  again: () => void;
  choose: (i: number) => void;
  start: () => void;
  step: (dt: number) => void;
  cheer: () => void;
  reset: () => void;
}

/** 地形に 入った ときの 実況 */
function terrainLine(s: r.RaceState, e: Extract<r.RaceEvent, { type: 'terrain' }>): string | null {
  const t = s.runners[e.i]!.traits;
  if (t.good?.includes(e.terrain) && GOOD_LINE[e.terrain]) return GOOD_LINE[e.terrain]!;
  return TERRAIN_LINE[e.terrain]?.[t.style] ?? null;
}

export const useRace = create<RaceStore>()((set, get) => {
  function handle(s: r.RaceState, events: r.RaceEvent[]) {
    const now = performance.now();
    const patch: Partial<RaceStore> = { state: s };
    for (const e of events) {
      switch (e.type) {
        case 'go':
          patch.callout = { text: 'どん！', tone: 'start', at: now };
          break;
        case 'terrain': {
          const text = terrainLine(s, e);
          // 先頭あらそいの 子・予想した 子の ひとことを 優先する
          if (text && (e.i === s.guess || e.mood === 'good' || !patch.line)) patch.line = { who: e.i, text, at: now };
          break;
        }
        case 'nectar':
          patch.line = { who: e.i, text: 'はなの みつを すいに よりみち！', at: now };
          break;
        case 'happening':
          patch.callout = { text: HAPPENINGS[e.kind].label, tone: 'happening', at: now };
          if (e.kind === 'acorn' && e.target !== null) patch.line = { who: e.target, text: 'どんぐりに びっくり！', at: now };
          break;
        case 'lead':
          patch.line = { who: e.i, text: 'が せんとうに たった！', at: now };
          break;
        case 'finish':
          if (e.place === 1) {
            patch.callout = { text: 'ゴール！', tone: 'finish', at: now };
            patch.slowUntil = now + SLOW.seconds * 1000;
          }
          break;
        case 'end':
          playEvents.emit('race');
          if (e.order[0] === s.guess) playEvents.emit('raceHit');
          break;
      }
    }
    set(patch);
    for (const e of events) raceFx.emit(e);
  }
  return {
    field: null,
    course: null,
    pick: null,
    state: null,
    callout: null,
    line: null,
    cheers: 0,
    round: 0,
    slowUntil: 0,
    setup: (known, all) =>
      set((st) => ({
        field: r.pickRacers(known, all),
        course: newCourse(st.course),
        pick: null,
        state: null,
        callout: null,
        line: null,
        cheers: 0,
        round: st.round + 1,
      })),
    again: () =>
      set((st) => ({ course: newCourse(st.course), pick: null, state: null, callout: null, line: null, cheers: 0, round: st.round + 1 })),
    choose: (pick) => set({ pick }),
    start: () => {
      const { field, course, pick } = get();
      if (!field || !course || pick === null) return;
      set({ state: r.startRace(field, course, pick), callout: { text: 'よーい…', tone: 'start', at: performance.now() }, line: null, cheers: 0, slowUntil: 0 });
    },
    step: (dt) => {
      const s = get().state;
      if (!s || s.done) return;
      const scale = performance.now() < get().slowUntil ? SLOW.scale : 1;
      const res = r.stepRace(s, dt * scale);
      if (res.events.length) handle(res.state, res.events);
      else set({ state: res.state });
    },
    cheer: () => {
      const s = get().state;
      if (!s || s.ready > 0 || s.done) return;
      const n = get().cheers + 1;
      const patch: Partial<RaceStore> = { cheers: n };
      // ときどき 大きく ほめる（応援は はやさには かかわらない）
      // できごと・ゴールの ことばが 出て いる 間は 上書き しない
      const c = get().callout;
      const busy = c && c.tone !== 'cheer' && c.tone !== 'start' && performance.now() - c.at < 2400;
      if (!busy && (n === 10 || n === 30 || n === 60)) patch.callout = { text: n === 10 ? 'おうえん とどいてる！' : n === 30 ? 'おうえん パワー！' : 'すごい おうえん！', tone: 'cheer', at: performance.now() };
      set(patch);
      raceFx.emit({ type: 'cheer', n });
    },
    reset: () => set({ field: null, course: null, pick: null, state: null, callout: null, line: null, cheers: 0 }),
  };
});
