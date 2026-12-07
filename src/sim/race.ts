import {
  GOOD_SPEED,
  HAPPENINGS,
  NECTAR_SECONDS,
  SPECIES_RACE,
  TERRAIN_SPEED,
  VENUE_ORDER,
  VENUES,
  VISITOR_RACE,
  type Happening,
  type RacerTraits,
  type Terrain,
  type Venue,
} from '../data/race';
import type { VisitorId } from '../data/visitors';
import type { SpeciesId } from './types';

/**
 * むしレースの ロジック（純 TS）。4 ひきが 1 本の コースを 走り、プレイヤーは 1 ばんを 予想する。
 * - はやさ = 地形の とくい・にがて × その 子の 足 × その 回の 運 × ときどきの ゆらぎ × できごと。
 *   先頭は すこし ゆっくり、さいごは すこし はやく（さいごまで もつれる）。
 * - とちゅうで できごと（かぜ・あめ・とりの かげ・どんぐり）が 2 回 おきる。
 * - 応援（`cheer`）は この ロジックに 入らない（勝ち負けに かかわらない。ユーザー要望）。
 */
export type RacerRef = { kind: 'species'; id: SpeciesId } | { kind: 'visitor'; id: VisitorId };

export interface Segment {
  terrain: Terrain;
  from: number;
  to: number;
}

export interface Course {
  /** 会場（景色・光） */
  venue: Venue;
  segments: Segment[];
  length: number;
}

export interface Runner {
  ref: RacerRef;
  traits: RacerTraits;
  /** すすんだ きょり */
  d: number;
  /** いまの はやさ */
  v: number;
  /** その 回の 運（0.95..1.05） */
  luck: number;
  /** ときどき かわる 調子（0.9..1.1 へ なめらかに） */
  pace: number;
  paceTarget: number;
  paceIn: number;
  /** びっくりして 止まって いる 残り秒数 */
  stun: number;
  /** 花の みつを すって いる 残り秒数 */
  sipping: number;
  nectarDone: boolean;
  terrain: Terrain;
  finishedAt: number | null;
}

export interface ActiveHappening {
  kind: Happening;
  left: number;
  /** どんぐりが あたった 子 */
  target: number | null;
}

export interface RaceState {
  runners: Runner[];
  course: Course;
  /** 予想（runners の 番号） */
  guess: number;
  /** よーい の 残り秒数（0 で スタート） */
  ready: number;
  time: number;
  /** これから おきる できごと（時刻） */
  plan: Array<{ kind: Happening; at: number }>;
  active: ActiveHappening | null;
  leader: number;
  /** さいごに 先頭が かわったと 知らせた 時刻 */
  leadAt: number;
  /** ゴールした 順 */
  order: number[];
  done: boolean;
}

export type RaceEvent =
  | { type: 'go' }
  | { type: 'terrain'; i: number; terrain: Terrain; mood: 'good' | 'bad' }
  | { type: 'nectar'; i: number }
  | { type: 'happening'; kind: Happening; target: number | null }
  | { type: 'lead'; i: number }
  | { type: 'finish'; i: number; place: number }
  | { type: 'end'; order: number[] };

export const RACERS = 4;
export const READY_SECONDS = 3;
/** ふつうの はやさ（1 秒に すすむ きょり） */
export const BASE_SPEED = 0.95;
export const START_PATH = 2;
export const END_PATH = 2;
export const SEGMENT = 4;
/** のぼりざかの 高さ */
export const HILL_HEIGHT = 0.55;
/** まるたばしの 上の 高さと、岸から 丸太へ のぼる きょり */
export const LOG_HEIGHT = 0.15;
export const LOG_RAMP = 0.2;
/** 1 ばんが ゴールして から、のこりの 子が ゴールするまで 待つ さいだいの 秒数 */
const FINISH_GRACE = 7;
/** 1 ばんが ゴールした あとの のこりの 子の ラストスパート */
const SPRINT = 1.4;
/** とくい・にがての ひとことを 言う はやさ */
const LINE_GOOD = 1.25;
const LINE_BAD = 0.75;
export const TERRAINS: Terrain[] = ['grass', 'water', 'sand', 'hill', 'flowers', 'leaves', 'mud', 'rocks', 'log'];

export const refKey = (r: RacerRef) => `${r.kind}:${r.id}`;

export function traitsOf(r: RacerRef): RacerTraits {
  if (r.kind === 'species') return SPECIES_RACE[r.id];
  return VISITOR_RACE[r.id] ?? { style: 'walk' };
}

/** レースに 出られる 子か（グンタイアリは 出ない） */
export const canRace = (r: RacerRef) => r.kind === 'species' || VISITOR_RACE[r.id] !== null;

function shuffle<T>(xs: readonly T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * 4 ひきを えらぶ。ずかんに のって いる 子（`known`）から 先に、たりなければ ほかの 子（`all`）で おぎなう
 * （ユーザー判断。はじめてでも 遊べる）。
 */
export function pickRacers(known: RacerRef[], all: RacerRef[], rand = Math.random, n = RACERS): RacerRef[] {
  const out: RacerRef[] = [];
  const seen = new Set<string>();
  for (const r of [...shuffle(known.filter(canRace), rand), ...shuffle(all.filter(canRace), rand)]) {
    if (out.length >= n) break;
    const k = refKey(r);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return shuffle(out, rand);
}

/** 会場を えらぶ（前と 同じ 会場は さける） */
export function pickVenue(rand = Math.random, prev?: Venue): Venue {
  const pool = VENUE_ORDER.filter((v) => v !== prev);
  return pool[Math.floor(rand() * pool.length)] ?? 'meadow';
}

/** コース：はじめと おわりは つちの みち、まん中に 会場の 地形から 4 つ（毎回 ならびが かわる） */
export function makeCourse(rand = Math.random, venue: Venue = 'meadow'): Course {
  const picks = shuffle(VENUES[venue].terrains, rand).slice(0, 4);
  const segments: Segment[] = [{ terrain: 'path', from: 0, to: START_PATH }];
  let at = START_PATH;
  for (const t of picks) {
    segments.push({ terrain: t, from: at, to: at + SEGMENT });
    at += SEGMENT;
  }
  segments.push({ terrain: 'path', from: at, to: at + END_PATH });
  return { venue, segments, length: at + END_PATH };
}

export function segmentAt(c: Course, d: number): Segment {
  return c.segments.find((s) => d < s.to) ?? c.segments[c.segments.length - 1]!;
}

export const terrainAt = (c: Course, d: number): Terrain => segmentAt(c, d).terrain;

/** 地面の 高さ（のぼりざかは 山なり、まるたばしは 丸太の 上） */
export function groundAt(c: Course, d: number): number {
  const s = segmentAt(c, d);
  if (s.terrain === 'log') {
    const e = Math.min(d - s.from, s.to - d);
    return LOG_HEIGHT * Math.min(1, Math.max(0, e / LOG_RAMP));
  }
  if (s.terrain !== 'hill') return 0;
  const u = Math.min(1, Math.max(0, (d - s.from) / (s.to - s.from)));
  return HILL_HEIGHT * Math.sin(Math.PI * u);
}

/** その 子の 地形の はやさ（動きかた ＋ その 子だけの とくい） */
export function terrainSpeed(t: RacerTraits, terrain: Terrain): number {
  const base = TERRAIN_SPEED[terrain][t.style];
  return t.good?.includes(terrain) ? Math.max(base, 1.5) : base;
}

/** とくいな 地形（予想の ヒント）。みつを すう 子は はなばたけで よりみち するので 入れない */
export function goodTerrains(t: RacerTraits): Terrain[] {
  return TERRAINS.filter((x) => terrainSpeed(t, x) >= GOOD_SPEED && !(t.nectar && x === 'flowers'));
}

export function startRace(refs: RacerRef[], course: Course, guess: number, rand = Math.random): RaceState {
  const kinds = shuffle(Object.keys(HAPPENINGS) as Happening[], rand).slice(0, 2);
  return {
    runners: refs.map((ref) => ({
      ref,
      traits: traitsOf(ref),
      d: 0,
      v: 0,
      luck: 0.95 + rand() * 0.1,
      pace: 1,
      paceTarget: 1,
      paceIn: 0,
      stun: 0,
      sipping: 0,
      nectarDone: false,
      terrain: 'path',
      finishedAt: null,
    })),
    course,
    guess,
    ready: READY_SECONDS,
    time: 0,
    plan: [
      { kind: kinds[0]!, at: 4 + rand() * 4 },
      { kind: kinds[1]!, at: 11 + rand() * 4 },
    ],
    active: null,
    leader: 0,
    leadAt: 0,
    order: [],
    done: false,
  };
}

/** できごとの はやさ */
function happeningSpeed(h: ActiveHappening | null, r: Runner, i: number): number {
  if (!h) return 1;
  if (h.kind === 'acorn') return h.target === i ? 0 : 1;
  const def = HAPPENINGS[h.kind];
  if (r.traits.rain && def.rainLover) return def.rainLover;
  return def.speed[r.traits.style] ?? 1;
}

/** 走って いる 順（ゴールした 子は ゴール順、のこりは すすんだ きょり） */
export function standings(s: RaceState): number[] {
  const rest = s.runners.map((_, i) => i).filter((i) => !s.order.includes(i));
  rest.sort((a, b) => s.runners[b]!.d - s.runners[a]!.d);
  return [...s.order, ...rest];
}

export function stepRace(s: RaceState, dt: number, rand = Math.random): { state: RaceState; events: RaceEvent[] } {
  const events: RaceEvent[] = [];
  if (s.done) return { state: s, events };
  if (s.ready > 0) {
    const ready = Math.max(0, s.ready - dt);
    if (ready === 0) events.push({ type: 'go' });
    return { state: { ...s, ready }, events };
  }
  const next: RaceState = { ...s, time: s.time + dt, runners: s.runners.map((r) => ({ ...r })), order: [...s.order] };
  const L = next.course.length;
  // できごと
  if (next.active) {
    const left = next.active.left - dt;
    next.active = left > 0 ? { ...next.active, left } : null;
  }
  if (!next.active && next.plan.length && next.time >= next.plan[0]!.at && next.order.length === 0) {
    const [h, ...rest] = next.plan;
    next.plan = rest;
    let target: number | null = null;
    if (h!.kind === 'acorn') {
      // 先頭か 2 ばんめの 子の 前に ころがる（レースが もつれる）
      const st = standings(next);
      target = st[rand() < 0.6 ? 0 : 1] ?? 0;
      next.runners[target]!.stun = HAPPENINGS.acorn.seconds;
    }
    next.active = { kind: h!.kind, left: HAPPENINGS[h!.kind].seconds, target };
    events.push({ type: 'happening', kind: h!.kind, target });
  }
  const running = next.runners.filter((r) => r.finishedAt === null).length;
  const order = standings(next);
  /** この ステップで ゴールした 子（同着は 線を こえた 量が 大きい＝先に こえた 子から） */
  const crossed: Array<{ i: number; over: number }> = [];
  next.runners.forEach((r, i) => {
    if (r.finishedAt !== null) {
      // ゴールの 先へ すこし 歩いて とまる
      r.v = Math.max(0, r.v - dt * 1.5);
      r.d = Math.min(L + 1.2, r.d + r.v * dt);
      return;
    }
    const terrain = terrainAt(next.course, r.d);
    if (terrain !== r.terrain) {
      r.terrain = terrain;
      const k = terrainSpeed(r.traits, terrain);
      if (r.traits.nectar && terrain === 'flowers' && !r.nectarDone) {
        r.nectarDone = true;
        r.sipping = NECTAR_SECONDS;
        events.push({ type: 'nectar', i });
      } else if (k >= LINE_GOOD || k <= LINE_BAD) events.push({ type: 'terrain', i, terrain, mood: k >= LINE_GOOD ? 'good' : 'bad' });
    }
    r.stun = Math.max(0, r.stun - dt);
    r.sipping = Math.max(0, r.sipping - dt);
    r.paceIn -= dt;
    if (r.paceIn <= 0) {
      r.paceTarget = 0.9 + rand() * 0.2;
      r.paceIn = 1.5 + rand() * 1.5;
    }
    r.pace += (r.paceTarget - r.pace) * Math.min(1, dt * 1.5);
    // 先頭は すこし ゆっくり、さいごは すこし はやく
    const rank = order.indexOf(i);
    const rubber = running < 2 ? 1 : rank === 0 ? 0.97 : rank === order.length - 1 ? 1.05 : 1;
    const sprint = next.order.length > 0 ? SPRINT : 1;
    const stopped = r.stun > 0 || r.sipping > 0;
    const target = stopped
      ? 0
      : BASE_SPEED * terrainSpeed(r.traits, terrain) * (r.traits.pace ?? 1) * r.luck * r.pace * rubber * sprint * happeningSpeed(next.active, r, i);
    r.v += (target - r.v) * Math.min(1, dt * 4);
    r.d += r.v * dt;
    if (r.d >= L) {
      crossed.push({ i, over: r.v > 0 ? (r.d - L) / r.v : 0 });
      r.d = L;
      r.finishedAt = next.time;
    }
  });
  crossed.sort((a, b) => b.over - a.over);
  for (const { i } of crossed) {
    next.order.push(i);
    events.push({ type: 'finish', i, place: next.order.length });
  }
  // 先頭が かわった（はじまって すぐと、続けざまには 言わない）
  const lead = standings(next)[0]!;
  if (lead !== next.leader) {
    next.leader = lead;
    if (next.time > 2 && next.time - next.leadAt > 2.5 && next.order.length === 0) {
      next.leadAt = next.time;
      events.push({ type: 'lead', i: lead });
    }
  }
  // おわり：みんな ゴール、または 1 ばんが ゴールして しばらく たった
  const first = next.order.length ? next.runners[next.order[0]!]!.finishedAt! : null;
  if (next.order.length === next.runners.length || (first !== null && next.time - first > FINISH_GRACE)) {
    next.order = standings(next);
    next.done = true;
    events.push({ type: 'end', order: next.order });
  }
  return { state: next, events };
}

/** 1 ばんの 子が かった わけ（ほかの 子より とくいだった 地形）。とくに なければ null */
export function winReason(s: RaceState): { terrain: Terrain } | null {
  const w = s.order[0];
  if (w === undefined) return null;
  const me = s.runners[w]!;
  let best: Terrain | null = null;
  let bestGap = 0.12;
  for (const seg of s.course.segments) {
    if (seg.terrain === 'path') continue;
    if (me.traits.nectar && seg.terrain === 'flowers') continue;
    const mine = terrainSpeed(me.traits, seg.terrain);
    const others = s.runners.filter((_, i) => i !== w).map((r) => terrainSpeed(r.traits, seg.terrain));
    const gap = mine - others.reduce((a, b) => a + b, 0) / others.length;
    if (gap > bestGap) {
      bestGap = gap;
      best = seg.terrain;
    }
  }
  if (best) return { terrain: best };
  return null;
}
