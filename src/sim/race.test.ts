import { describe, expect, it } from 'vitest';
import { SPECIES_RACE, VENUE_ORDER, VENUES, VISITOR_RACE, type RaceStyle } from '../data/race';
import { SPECIES_ORDER } from '../data/species';
import { VISITOR_ORDER } from '../data/visitors';
import { rng } from '../three/rng';
import {
  canRace,
  goodTerrains,
  groundAt,
  makeCourse,
  pickRacers,
  pickVenue,
  RACERS,
  READY_SECONDS,
  refKey,
  standings,
  startRace,
  stepRace,
  traitsOf,
  winReason,
  type RacerRef,
  type RaceEvent,
  type RaceState,
} from './race';

const ALL: RacerRef[] = [
  ...SPECIES_ORDER.map((id): RacerRef => ({ kind: 'species', id })),
  ...VISITOR_ORDER.map((id): RacerRef => ({ kind: 'visitor', id })),
];

function run(s: RaceState, rand: () => number, limit = 120): { state: RaceState; events: RaceEvent[] } {
  const events: RaceEvent[] = [];
  let st = s;
  for (let t = 0; t < limit && !st.done; t += 0.05) {
    const r = stepRace(st, 0.05, rand);
    st = r.state;
    events.push(...r.events);
  }
  return { state: st, events };
}

describe('racers', () => {
  it('has race traits for every species and visitor', () => {
    for (const id of SPECIES_ORDER) expect(SPECIES_RACE[id]).toBeDefined();
    for (const id of VISITOR_ORDER) expect(id in VISITOR_RACE).toBe(true);
  });

  it('picks four different racers, known ones first', () => {
    const known: RacerRef[] = [
      { kind: 'species', id: 'kabutomushi' },
      { kind: 'visitor', id: 'oniyanma' },
    ];
    const r = rng(3);
    for (let n = 0; n < 50; n++) {
      const picks = pickRacers(known, ALL, r);
      expect(picks).toHaveLength(RACERS);
      expect(new Set(picks.map(refKey)).size).toBe(RACERS);
      for (const k of known) expect(picks.map(refKey)).toContain(refKey(k));
      expect(picks.every(canRace)).toBe(true);
    }
  });

  it('never picks the army-ant column', () => {
    const r = rng(9);
    for (let n = 0; n < 200; n++) expect(pickRacers([{ kind: 'visitor', id: 'guntaiari' }], ALL, r).map(refKey)).not.toContain('visitor:guntaiari');
  });

  it('shows good terrain hints from the real way each moves', () => {
    expect(goodTerrains(traitsOf({ kind: 'visitor', id: 'oniyanma' }))).toContain('water');
    expect(goodTerrains(traitsOf({ kind: 'visitor', id: 'tonosama' }))).toContain('grass');
    // ゲンゴロウは みずたまりと、まるたばしの 下の 小川
    expect(goodTerrains(traitsOf({ kind: 'species', id: 'gengorou' }))).toEqual(['water', 'log']);
    expect(goodTerrains(traitsOf({ kind: 'visitor', id: 'dangomushi' }))).toEqual(expect.arrayContaining(['leaves', 'mud']));
    expect(goodTerrains(traitsOf({ kind: 'visitor', id: 'tonosama' }))).toContain('rocks');
    expect(goodTerrains(traitsOf({ kind: 'species', id: 'kabutomushi' }))).toEqual(expect.arrayContaining(['sand', 'log']));
    expect(goodTerrains(traitsOf({ kind: 'visitor', id: 'amagaeru' }))).toEqual(expect.arrayContaining(['grass', 'water', 'mud', 'rocks']));
    // みつを すう チョウは はなばたけで よりみち するので とくいに しない
    expect(goodTerrains(traitsOf({ kind: 'species', id: 'namiageha' }))).not.toContain('flowers');
  });
});

describe('course', () => {
  it('starts and ends on a dirt path with four different terrains between', () => {
    const c = makeCourse(rng(1));
    expect(c.segments[0]!.terrain).toBe('path');
    expect(c.segments.at(-1)!.terrain).toBe('path');
    const mid = c.segments.slice(1, -1).map((s) => s.terrain);
    expect(mid).toHaveLength(4);
    expect(new Set(mid).size).toBe(4);
    expect(c.length).toBe(c.segments.at(-1)!.to);
  });

  it('raises the ground only on the hill and the log bridge', () => {
    for (const v of VENUE_ORDER) {
      const c = makeCourse(rng(2), v);
      for (const s of c.segments) {
        const h = groundAt(c, (s.from + s.to) / 2);
        if (s.terrain === 'hill') expect(h).toBeGreaterThan(0.3);
        else if (s.terrain === 'log') {
          expect(h).toBeGreaterThan(0.1);
          // 岸から 丸太へ なめらかに のぼる
          expect(groundAt(c, s.from + 0.01)).toBeLessThan(0.01);
        } else expect(h).toBe(0);
      }
    }
  });

  it('builds each venue from its own terrains', () => {
    const r = rng(3);
    for (const v of VENUE_ORDER) {
      for (let n = 0; n < 20; n++) {
        const c = makeCourse(r, v);
        expect(c.venue).toBe(v);
        for (const s of c.segments.slice(1, -1)) expect(VENUES[v].terrains).toContain(s.terrain);
      }
    }
  });

  it('moves to a different venue each time', () => {
    const r = rng(4);
    let prev = pickVenue(r);
    const seen = new Set([prev]);
    for (let n = 0; n < 60; n++) {
      const v = pickVenue(r, prev);
      expect(v).not.toBe(prev);
      seen.add(v);
      prev = v;
    }
    expect(seen.size).toBe(VENUE_ORDER.length);
  });
});

describe('race', () => {
  const field: RacerRef[] = [
    { kind: 'species', id: 'kabutomushi' },
    { kind: 'visitor', id: 'oniyanma' },
    { kind: 'visitor', id: 'tonosama' },
    { kind: 'visitor', id: 'katatsumuri' },
  ];

  it('counts down, then everyone reaches the goal in a short race', () => {
    const r = rng(5);
    const s0 = startRace(field, makeCourse(r), 1, r);
    expect(stepRace(s0, READY_SECONDS - 0.1, r).events).toEqual([]);
    const { state, events } = run(s0, r);
    expect(events[0]).toEqual({ type: 'go' });
    expect(state.done).toBe(true);
    expect(state.order).toHaveLength(4);
    expect(new Set(state.order).size).toBe(4);
    expect(events.filter((e) => e.type === 'happening')).toHaveLength(2);
    const end = events.at(-1)!;
    expect(end.type).toBe('end');
    // 1 ばんが ゴールするまで 15〜35 秒（子どもが あきない 長さ）
    const winner = state.runners[state.order[0]!]!;
    expect(winner.finishedAt).toBeGreaterThan(15);
    expect(winner.finishedAt).toBeLessThan(35);
  });

  it('keeps the standings in finish order', () => {
    const r = rng(8);
    const { state } = run(startRace(field, makeCourse(r), 0, r), r);
    expect(standings(state)).toEqual(state.order);
  });

  it('lets a nectar-drinking butterfly stop by the flowers', () => {
    const r = rng(12);
    let c = makeCourse(r);
    while (!c.segments.some((s) => s.terrain === 'flowers')) c = makeCourse(r);
    const { events } = run(startRace([{ kind: 'species', id: 'namiageha' }, ...field.slice(1)], c, 0, r), r);
    expect(events.some((e) => e.type === 'nectar' && e.i === 0)).toBe(true);
  });

  it('gives each way of moving a fair chance to win', () => {
    const r = rng(21);
    const byStyle = new Map<RaceStyle, RacerRef[]>();
    for (const ref of ALL.filter(canRace)) {
      const st = traitsOf(ref).style;
      byStyle.set(st, [...(byStyle.get(st) ?? []), ref]);
    }
    const wins = new Map<RaceStyle, number>();
    const entries = new Map<RaceStyle, number>();
    for (let n = 0; n < 500; n++) {
      const picks = pickRacers([], ALL, r);
      const { state } = run(startRace(picks, makeCourse(r, VENUE_ORDER[n % VENUE_ORDER.length]), 0, r), r);
      for (const p of picks) entries.set(traitsOf(p).style, (entries.get(traitsOf(p).style) ?? 0) + 1);
      const w = traitsOf(picks[state.order[0]!]!).style;
      wins.set(w, (wins.get(w) ?? 0) + 1);
    }
    for (const style of byStyle.keys()) {
      // 出た 回数あたりの 勝率（4 ひきなら ふつうは 25%）
      const rate = (wins.get(style) ?? 0) / (entries.get(style) ?? 1);
      expect(rate, style).toBeGreaterThan(0.1);
      expect(rate, style).toBeLessThan(0.45);
    }
  });

  it('orders a photo finish by who crossed the line first', () => {
    const r = rng(6);
    const c = makeCourse(r);
    const s = startRace(field, c, 0, r);
    const near: RaceState = {
      ...s,
      ready: 0,
      plan: [],
      runners: s.runners.map((x, i) => ({ ...x, d: c.length - 0.01, v: i === 3 ? 2 : 0.5, paceIn: 99, terrain: 'path' as const })),
    };
    const { state } = stepRace(near, 0.05, r);
    // いちばん はやい 子（3）が 先に 線を こえて いる
    expect(state.order[0]).toBe(3);
  });

  it('explains the win with a terrain the winner was better at', () => {
    const r = rng(4);
    const c = { venue: 'meadow' as const, segments: [{ terrain: 'path' as const, from: 0, to: 2 }, { terrain: 'water' as const, from: 2, to: 18 }, { terrain: 'path' as const, from: 18, to: 20 }], length: 20 };
    const s = startRace([{ kind: 'species', id: 'gengorou' }, ...field.slice(0, 1), ...field.slice(2)], c, 0, r);
    const { state } = run(s, r);
    expect(state.order[0]).toBe(0);
    expect(winReason(state)).toEqual({ terrain: 'water' });
  });
});
