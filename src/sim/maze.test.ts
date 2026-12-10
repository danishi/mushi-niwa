import { describe, expect, it } from 'vitest';
import {
  autoTilt,
  BALL_R,
  cellCenter,
  exits,
  FALL_TIME,
  hazardPlan,
  makeMaze,
  mazeSize,
  startRun,
  stepMaze,
  type Cell,
  type Maze,
  type MazeEvent,
} from './maze';

/** 決まった 乱数（くりかえし 同じ めいろ） */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const key = (c: Cell) => `${c.x},${c.y}`;

function reachable(m: Maze): number {
  const seen = new Set([key(m.start)]);
  const q = [m.start];
  while (q.length) {
    const c = q.shift()!;
    for (const n of exits(m, c)) {
      if (!seen.has(key(n))) {
        seen.add(key(n));
        q.push(n);
      }
    }
  }
  return seen.size;
}

function openings(m: Maze): number {
  return m.east.filter((w, j) => !w && j % m.w < m.w - 1).length + m.south.filter((w, j) => !w && Math.floor(j / m.w) < m.h - 1).length;
}

describe('maze generation', () => {
  it('grows with each level and stops at 7 x 7', () => {
    expect(mazeSize(1)).toEqual({ w: 3, h: 3 });
    expect(mazeSize(2).w).toBeGreaterThan(3);
    expect(mazeSize(8)).toEqual({ w: 7, h: 7 });
    expect(mazeSize(20)).toEqual({ w: 7, h: 7 });
  });

  it('has no hazards on the first level, and more later', () => {
    expect(hazardPlan(1)).toEqual({ holes: 0, puddles: 0 });
    const a = hazardPlan(3);
    const b = hazardPlan(8);
    expect(b.holes + b.puddles).toBeGreaterThan(a.holes + a.puddles);
  });

  it('is a perfect maze: every room is reachable and there are no loops', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const level of [1, 3, 5, 8]) {
        const m = makeMaze(seeded(seed * 31 + level), level);
        expect(reachable(m)).toBe(m.w * m.h);
        expect(openings(m)).toBe(m.w * m.h - 1);
      }
    }
  });

  it('puts the goal far from the start, and the solution walks through open doors', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const m = makeMaze(seeded(seed), 6);
      expect(m.solution[0]).toEqual(m.start);
      expect(m.solution[m.solution.length - 1]).toEqual(m.goal);
      expect(m.solution.length).toBeGreaterThanOrEqual(m.w);
      for (let i = 1; i < m.solution.length; i++) expect(exits(m, m.solution[i - 1]!)).toContainEqual(m.solution[i]);
    }
  });

  it('never puts a hole or a puddle on the way to the goal or next to the start', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const m = makeMaze(seeded(seed), 2 + (seed % 7));
      const path = new Set(m.solution.map(key));
      const plan = hazardPlan(m.level);
      expect(m.hazards.length).toBeLessThanOrEqual(plan.holes + plan.puddles);
      for (const h of m.hazards) {
        const c = { x: Math.floor(h.x), y: Math.floor(h.y) };
        expect(path.has(key(c))).toBe(false);
        expect(Math.abs(c.x - m.start.x) + Math.abs(c.y - m.start.y)).toBeGreaterThan(1);
      }
      const rooms = new Set(m.hazards.map((h) => key({ x: Math.floor(h.x), y: Math.floor(h.y) })));
      expect(rooms.size).toBe(m.hazards.length);
    }
  });
});

describe('rolling ball', () => {
  it('rolls toward the low side', () => {
    const run = startRun(makeMaze(seeded(3), 1));
    const y0 = run.y;
    for (let i = 0; i < 20; i++) stepMaze(run, { x: 0, y: -1 }, 1 / 60);
    expect(run.vy).toBeLessThan(0);
    expect(run.y).toBeLessThan(y0);
  });

  it('never passes through a wall, however hard it is shaken', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const m = makeMaze(seeded(seed), 8);
      m.hazards = [];
      const run = startRun(m);
      const rand = seeded(seed + 100);
      let tilt = { x: 0, y: 0 };
      // 毎ステップ expect を よぶと おそい（CI で 時間切れ）ので、いちばん 悪い 値を あつめて 最後に たしかめる
      let gap = Infinity;
      let outside = 0;
      for (let f = 0; f < 60 * 40; f++) {
        if (f % 20 === 0) tilt = { x: rand() * 2 - 1, y: rand() * 2 - 1 };
        stepMaze(run, tilt, 1 / 60);
        if (run.phase === 'goal') break;
        // 玉の 中心は いつも 盤の 中、かべとは 玉の 半径ぶん はなれて いる
        if (run.x <= 0 || run.y <= 0 || run.x >= m.w || run.y >= m.h) outside++;
        for (const r of run.walls) {
          const cx = Math.min(Math.max(run.x, r.x0), r.x1);
          const cy = Math.min(Math.max(run.y, r.y0), r.y1);
          gap = Math.min(gap, Math.hypot(run.x - cx, run.y - cy));
        }
      }
      expect(outside).toBe(0);
      expect(gap).toBeGreaterThan(BALL_R - 0.02);
    }
  });

  it('reaches the goal on every level when steered along the way', () => {
    for (let level = 1; level <= 9; level++) {
      for (let seed = 1; seed <= 6; seed++) {
        const run = startRun(makeMaze(seeded(seed * 7 + level), level));
        const events: MazeEvent[] = [];
        for (let f = 0; f < 60 * 90 && run.phase !== 'goal'; f++) events.push(...stepMaze(run, autoTilt(run), 1 / 60));
        expect(run.phase).toBe('goal');
        // ゴールまでの 道には あな・みずたまりが ない
        expect(run.falls).toBe(0);
        expect(events.filter((e) => e.type === 'goal')).toHaveLength(1);
      }
    }
  });

  it('falls into a hole and comes back to the start without any penalty', () => {
    const m = makeMaze(seeded(9), 5);
    const hz = m.hazards.find((h) => h.kind === 'hole')!;
    expect(hz).toBeTruthy();
    const run = startRun(m);
    run.x = hz.x + 0.05;
    run.y = hz.y;
    const ev = stepMaze(run, { x: 0, y: 0 }, 1 / 60);
    expect(ev).toContainEqual({ type: 'fall', kind: 'hole' });
    expect(run.phase).toBe('fall');
    // おちて いる 間は かたむけても うごかない
    const back: MazeEvent[] = [];
    for (let t = 0; t < FALL_TIME + 0.2 && !back.length; t += 1 / 60) back.push(...stepMaze(run, { x: 1, y: 1 }, 1 / 60));
    expect(back).toContainEqual({ type: 'respawn' });
    expect(run.phase).toBe('roll');
    expect(run.x).toBeCloseTo(cellCenter(m.start).x);
    expect(run.y).toBeCloseTo(cellCenter(m.start).y);
    expect(run.falls).toBe(1);
  });

  it('reports hard bumps against walls (for the sound) but not gentle touches', () => {
    const run = startRun(makeMaze(seeded(4), 1));
    let hard: MazeEvent[] = [];
    run.vy = 3;
    for (let f = 0; f < 30; f++) hard = hard.concat(stepMaze(run, { x: 0, y: 1 }, 1 / 60));
    expect(hard.some((e) => e.type === 'bump')).toBe(true);
    const calm = startRun(makeMaze(seeded(4), 1));
    let soft: MazeEvent[] = [];
    for (let f = 0; f < 60; f++) soft = soft.concat(stepMaze(calm, { x: 0, y: 0.05 }, 1 / 60));
    expect(soft.some((e) => e.type === 'bump')).toBe(false);
  });
});
