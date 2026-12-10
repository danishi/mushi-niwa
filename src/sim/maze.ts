/**
 * ダンゴムシ コロコロめいろ（純 TS。React / three を import しない）。
 *
 * - めいろは 毎回 ちがう 形（穴掘り法の 完全迷路：どの 部屋へも 道は 1 本だけ）。クリアするたびに 1 段 大きく なる（`mazeSize`）。
 * - スタートは 手前の 左すみ、ゴールは スタートから いちばん 遠い 部屋（ダンゴムシの すみかの 植木鉢）。
 * - あな・みずたまり（`Hazard`）は ゴールまでの 道（`solution`）には おかない。まちがった 道に 入った ときだけ あぶない。
 *   おちても 罰は なく、スタートに もどるだけ。
 * - 座標は 部屋 1 つ = 1。x は 右、y は 手前（画面の 下）が +。玉は 盤の かたむき（-1..1）で 転がる。
 *
 * 1 フレームぶん すすめる `stepMaze` は 玉の 状態を その場で 書きかえる（毎フレーム 変わる 値を React state に 入れない ため）。
 */

export interface Cell {
  x: number;
  y: number;
}

export type HazardKind = 'hole' | 'puddle';

export interface Hazard {
  kind: HazardKind;
  /** 中心（部屋の 座標） */
  x: number;
  y: number;
  r: number;
}

export interface Maze {
  level: number;
  w: number;
  h: number;
  /** 部屋 (x, y) の 右に かべが ある（index = y * w + x） */
  east: boolean[];
  /** 部屋 (x, y) の 手前（下）に かべが ある */
  south: boolean[];
  start: Cell;
  goal: Cell;
  /** スタートから ゴールまでの 部屋（両はしを ふくむ） */
  solution: Cell[];
  hazards: Hazard[];
}

/** 当たり判定の 長方形（かべ） */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 玉の 半径・かべの 厚みの 半分（部屋 1 つ = 1） */
export const BALL_R = 0.26;
export const WALL_HALF = 0.07;
/** いっぱいに かたむけた ときの 加速（部屋 / 秒²） */
export const ACCEL = 9;
/** ころがり まさつ（1 秒で 速さが e^-DAMP 倍） */
export const DAMP = 1.2;
export const MAX_SPEED = 5;
/** かべで はねかえる 強さ */
export const BOUNCE = 0.35;
/** 物理の 刻み（秒） */
export const SUBSTEP = 1 / 120;
/** おちてから スタートに もどるまで（秒） */
export const FALL_TIME = 1.6;
/** ゴールの 部屋の 中心から この 距離に 入ったら ゴール */
export const GOAL_R = 0.3;

/** めいろの 大きさ（クリアする たびに 大きく。さいごは 7 × 7 で 形だけ かわる） */
const SIZES: Array<[number, number]> = [
  [3, 3],
  [4, 4],
  [4, 5],
  [5, 5],
  [5, 6],
  [6, 6],
  [6, 7],
  [7, 7],
];

export function mazeSize(level: number): { w: number; h: number } {
  const [w, h] = SIZES[Math.min(Math.max(1, level), SIZES.length) - 1]!;
  return { w, h };
}

/** その 段の あな・みずたまりの 数（さいしょは なし。かたむけかたに なれてから） */
export function hazardPlan(level: number): { holes: number; puddles: number } {
  if (level <= 1) return { holes: 0, puddles: 0 };
  if (level === 2) return { holes: 0, puddles: 1 };
  if (level === 3) return { holes: 1, puddles: 1 };
  if (level === 4) return { holes: 2, puddles: 1 };
  if (level === 5) return { holes: 2, puddles: 2 };
  if (level <= 7) return { holes: 3, puddles: 2 };
  return { holes: 3, puddles: 3 };
}

const idx = (m: { w: number }, c: Cell) => c.y * m.w + c.x;

/** となりの 部屋へ かべなしで 行けるか */
export function open(m: Maze, a: Cell, b: Cell): boolean {
  if (b.x < 0 || b.y < 0 || b.x >= m.w || b.y >= m.h) return false;
  if (b.x === a.x + 1 && b.y === a.y) return !m.east[idx(m, a)];
  if (b.x === a.x - 1 && b.y === a.y) return !m.east[idx(m, b)];
  if (b.y === a.y + 1 && b.x === a.x) return !m.south[idx(m, a)];
  if (b.y === a.y - 1 && b.x === a.x) return !m.south[idx(m, b)];
  return false;
}

const STEPS: Cell[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/** 行ける となりの 部屋 */
export function exits(m: Maze, c: Cell): Cell[] {
  return STEPS.map((d) => ({ x: c.x + d.x, y: c.y + d.y })).filter((n) => open(m, c, n));
}

/** from から 全部の 部屋への 道のり（幅優先）。prev で 道を たどれる */
function bfs(m: Maze, from: Cell): { dist: number[]; prev: number[] } {
  const n = m.w * m.h;
  const dist = new Array<number>(n).fill(-1);
  const prev = new Array<number>(n).fill(-1);
  const q: Cell[] = [from];
  dist[idx(m, from)] = 0;
  for (let k = 0; k < q.length; k++) {
    const c = q[k]!;
    for (const nb of exits(m, c)) {
      const j = idx(m, nb);
      if (dist[j]! >= 0) continue;
      dist[j] = dist[idx(m, c)]! + 1;
      prev[j] = idx(m, c);
      q.push(nb);
    }
  }
  return { dist, prev };
}

/** from から to までの 部屋の ならび（両はしを ふくむ） */
export function pathBetween(m: Maze, from: Cell, to: Cell): Cell[] {
  const { prev } = bfs(m, from);
  const out: Cell[] = [];
  let j = idx(m, to);
  const s = idx(m, from);
  while (j >= 0) {
    out.push({ x: j % m.w, y: Math.floor(j / m.w) });
    if (j === s) break;
    j = prev[j]!;
  }
  return out.reverse();
}

/** ふくろこうじ（出口が 1 つの 部屋） */
export function isDeadEnd(m: Maze, c: Cell): boolean {
  return exits(m, c).length === 1;
}

function shuffle<T>(rand: () => number, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** あたらしい めいろ */
export function makeMaze(rand: () => number, level: number): Maze {
  const { w, h } = mazeSize(level);
  const m: Maze = {
    level,
    w,
    h,
    east: new Array<boolean>(w * h).fill(true),
    south: new Array<boolean>(w * h).fill(true),
    start: { x: 0, y: h - 1 },
    goal: { x: w - 1, y: 0 },
    solution: [],
    hazards: [],
  };
  // 穴掘り法（スタートから ほりすすみ、行きどまりで もどる）
  const seen = new Array<boolean>(w * h).fill(false);
  const stack: Cell[] = [m.start];
  seen[idx(m, m.start)] = true;
  while (stack.length) {
    const c = stack[stack.length - 1]!;
    const next = shuffle(
      rand,
      STEPS.map((d) => ({ x: c.x + d.x, y: c.y + d.y })),
    ).find((n) => n.x >= 0 && n.y >= 0 && n.x < w && n.y < h && !seen[idx(m, n)]);
    if (!next) {
      stack.pop();
      continue;
    }
    if (next.x > c.x) m.east[idx(m, c)] = false;
    else if (next.x < c.x) m.east[idx(m, next)] = false;
    else if (next.y > c.y) m.south[idx(m, c)] = false;
    else m.south[idx(m, next)] = false;
    seen[idx(m, next)] = true;
    stack.push(next);
  }
  // ゴールは スタートから いちばん 遠い 部屋（同じ なら 奥＝上の 段を えらぶ）
  const { dist } = bfs(m, m.start);
  let best = 0;
  for (let j = 0; j < w * h; j++) {
    const far = dist[j]! - dist[best]!;
    if (far > 0 || (far === 0 && Math.floor(j / w) < Math.floor(best / w))) best = j;
  }
  m.goal = { x: best % w, y: Math.floor(best / w) };
  m.solution = pathBetween(m, m.start, m.goal);
  m.hazards = placeHazards(rand, m);
  return m;
}

/**
 * あな・みずたまりを おく。ゴールまでの 道・スタートの となりには おかない。
 * まちがえて 入りやすい 所（道から 1 歩 はずれた 部屋・ふくろこうじ）を 先に えらぶ。
 */
function placeHazards(rand: () => number, m: Maze): Hazard[] {
  const plan = hazardPlan(m.level);
  const onPath = new Set(m.solution.map((c) => idx(m, c)));
  const nearStart = (c: Cell) => Math.abs(c.x - m.start.x) + Math.abs(c.y - m.start.y) <= 1;
  const cands: Array<{ c: Cell; score: number }> = [];
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      const c = { x, y };
      if (onPath.has(idx(m, c)) || nearStart(c)) continue;
      const branch = exits(m, c).some((n) => onPath.has(idx(m, n)));
      cands.push({ c, score: (branch ? 2 : 0) + (isDeadEnd(m, c) ? 1 : 0) + rand() * 1.5 });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const kinds: HazardKind[] = [...Array<HazardKind>(plan.holes).fill('hole'), ...Array<HazardKind>(plan.puddles).fill('puddle')];
  shuffle(rand, kinds);
  return kinds.slice(0, cands.length).map((kind, i) => {
    const c = cands[i]!.c;
    // 部屋の まん中から すこし ずらす（毎回 おなじ 形に 見えない）
    return {
      kind,
      x: c.x + 0.5 + (rand() - 0.5) * 0.12,
      y: c.y + 0.5 + (rand() - 0.5) * 0.12,
      r: kind === 'hole' ? 0.3 : 0.34,
    };
  });
}

/** かべの 長方形（外わく＋中の かべ）。かどは 厚みぶん のばして すきまを なくす */
export function wallRects(m: Maze): Rect[] {
  const t = WALL_HALF;
  const out: Rect[] = [
    { x0: -t, y0: -t, x1: m.w + t, y1: t },
    { x0: -t, y0: m.h - t, x1: m.w + t, y1: m.h + t },
    { x0: -t, y0: -t, x1: t, y1: m.h + t },
    { x0: m.w - t, y0: -t, x1: m.w + t, y1: m.h + t },
  ];
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      const j = y * m.w + x;
      if (x < m.w - 1 && m.east[j]) out.push({ x0: x + 1 - t, y0: y - t, x1: x + 1 + t, y1: y + 1 + t });
      if (y < m.h - 1 && m.south[j]) out.push({ x0: x - t, y0: y + 1 - t, x1: x + 1 + t, y1: y + 1 + t });
    }
  }
  return out;
}

/* ───────────── 玉（まるまった ダンゴムシ） ───────────── */

export type MazePhase = 'roll' | 'fall' | 'goal';

export interface MazeRun {
  maze: Maze;
  walls: Rect[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: MazePhase;
  /** いまの 段階に なってからの 秒数 */
  t: number;
  /** おちた あな・みずたまり（`phase === 'fall'` の 間） */
  hazard: Hazard | null;
  /** おちた ときの 位置（あなの 中心へ よせる 演出の はじまり） */
  fallFrom: Cell;
  falls: number;
  /** ころがした 秒数（ゴールまで） */
  time: number;
}

export type MazeEvent =
  | { type: 'bump'; speed: number }
  | { type: 'fall'; kind: HazardKind }
  | { type: 'respawn' }
  | { type: 'goal' };

export const cellCenter = (c: Cell) => ({ x: c.x + 0.5, y: c.y + 0.5 });

export function startRun(maze: Maze): MazeRun {
  const s = cellCenter(maze.start);
  return { maze, walls: wallRects(maze), x: s.x, y: s.y, vx: 0, vy: 0, phase: 'roll', t: 0, hazard: null, fallFrom: s, falls: 0, time: 0 };
}

/** 玉を かべの 外へ おしだす。ぶつかった 速さ（かべに むかう 向き）を かえす */
function collide(run: MazeRun): number {
  let hit = 0;
  for (const r of run.walls) {
    const cx = Math.min(Math.max(run.x, r.x0), r.x1);
    const cy = Math.min(Math.max(run.y, r.y0), r.y1);
    let dx = run.x - cx;
    let dy = run.y - cy;
    let d = Math.hypot(dx, dy);
    if (d >= BALL_R) continue;
    if (d < 1e-9) {
      // 中心が かべの 中（ふつうは 起きない）：いちばん 近い ふちへ
      const opts = [
        { d: run.x - r.x0, nx: -1, ny: 0 },
        { d: r.x1 - run.x, nx: 1, ny: 0 },
        { d: run.y - r.y0, nx: 0, ny: -1 },
        { d: r.y1 - run.y, nx: 0, ny: 1 },
      ].sort((a, b) => a.d - b.d)[0]!;
      dx = opts.nx;
      dy = opts.ny;
      d = -opts.d;
    } else {
      dx /= d;
      dy /= d;
    }
    const push = BALL_R - d;
    run.x += dx * push;
    run.y += dy * push;
    const vn = run.vx * dx + run.vy * dy;
    if (vn < 0) {
      run.vx -= (1 + BOUNCE) * vn * dx;
      run.vy -= (1 + BOUNCE) * vn * dy;
      hit = Math.max(hit, -vn);
    }
  }
  return hit;
}

/**
 * dt 秒 すすめる。tilt は 盤の かたむき（x: 右が 下がる +、y: 手前が 下がる +。長さ 1 まで）。
 * できごとを かえす（音・ことば・3D の 演出に つかう）。
 */
export function stepMaze(run: MazeRun, tilt: { x: number; y: number }, dt: number): MazeEvent[] {
  const events: MazeEvent[] = [];
  dt = Math.min(dt, 0.1);
  run.t += dt;
  if (run.phase === 'goal') return events;
  if (run.phase === 'fall') {
    if (run.t >= FALL_TIME) {
      const s = cellCenter(run.maze.start);
      Object.assign(run, { x: s.x, y: s.y, vx: 0, vy: 0, phase: 'roll', t: 0, hazard: null });
      events.push({ type: 'respawn' });
    } else if (run.hazard) {
      // あなの 中心へ すいこまれる
      const k = 1 - Math.exp(-run.t * 8);
      run.x = run.fallFrom.x + (run.hazard.x - run.fallFrom.x) * k;
      run.y = run.fallFrom.y + (run.hazard.y - run.fallFrom.y) * k;
    }
    return events;
  }
  run.time += dt;
  let len = Math.hypot(tilt.x, tilt.y);
  const tx = len > 1 ? tilt.x / len : tilt.x;
  const ty = len > 1 ? tilt.y / len : tilt.y;
  let bump = 0;
  for (let left = dt; left > 1e-9; left -= SUBSTEP) {
    const h = Math.min(SUBSTEP, left);
    run.vx += tx * ACCEL * h;
    run.vy += ty * ACCEL * h;
    const damp = Math.exp(-DAMP * h);
    run.vx *= damp;
    run.vy *= damp;
    len = Math.hypot(run.vx, run.vy);
    if (len > MAX_SPEED) {
      run.vx *= MAX_SPEED / len;
      run.vy *= MAX_SPEED / len;
    }
    run.x += run.vx * h;
    run.y += run.vy * h;
    bump = Math.max(bump, collide(run), collide(run));
    // あな・みずたまり：玉の 中心が ふちの 内がわに 入ったら おちる
    for (const hz of run.maze.hazards) {
      if (Math.hypot(run.x - hz.x, run.y - hz.y) < hz.r * 0.72) {
        Object.assign(run, { phase: 'fall', t: 0, hazard: hz, fallFrom: { x: run.x, y: run.y }, vx: 0, vy: 0 });
        run.falls++;
        if (bump > 0.5) events.push({ type: 'bump', speed: bump });
        events.push({ type: 'fall', kind: hz.kind });
        return events;
      }
    }
    const g = cellCenter(run.maze.goal);
    if (Math.hypot(run.x - g.x, run.y - g.y) < GOAL_R) {
      Object.assign(run, { phase: 'goal', t: 0, vx: 0, vy: 0 });
      events.push({ type: 'goal' });
      return events;
    }
  }
  if (bump > 0.5) events.push({ type: 'bump', speed: bump });
  return events;
}

/** いまの 玉が いる 部屋 */
export function cellAt(m: Maze, x: number, y: number): Cell {
  return { x: Math.min(m.w - 1, Math.max(0, Math.floor(x))), y: Math.min(m.h - 1, Math.max(0, Math.floor(y))) };
}

/** いまの 部屋から ゴールまでの 道（ヒント） */
export function hintPath(run: MazeRun): Cell[] {
  return pathBetween(run.maze, cellAt(run.maze, run.x, run.y), run.maze.goal);
}

/**
 * ゴールへ 向かう かたむけかた（テストの 自動操縦）。
 * 次の 部屋の 中心を めざし、速さを ひかえる（PD 制御）。角では 部屋の まん中まで 来てから まがる。
 */
export function autoTilt(run: MazeRun): { x: number; y: number } {
  const path = hintPath(run);
  const here = path[0]!;
  const next = path[1] ?? here;
  const hc = cellCenter(here);
  // まだ 部屋の 中心から ずれて いる ときは 中心へ（角で かべに ひっかからない）
  const dirX = next.x - here.x;
  const off = dirX !== 0 ? Math.abs(run.y - hc.y) : Math.abs(run.x - hc.x);
  const target = off > 0.12 ? hc : cellCenter(next);
  const ex = target.x - run.x;
  const ey = target.y - run.y;
  return { x: Math.max(-1, Math.min(1, ex * 2.2 - run.vx * 0.9)), y: Math.max(-1, Math.min(1, ey * 2.2 - run.vy * 0.9)) };
}
