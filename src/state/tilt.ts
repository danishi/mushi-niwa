/**
 * 盤の かたむき（ダンゴムシ コロコロめいろ）。毎フレーム 変わるので React state に 入れない。
 *
 * - ジャイロ（端末の かたむき）: iOS は ボタンを 押した 中で `DeviceOrientationEvent.requestPermission()` を よぶ 必要が ある（`requestGyro`）。
 *   はじめた ときの 持ちかたを「まっすぐ」と して（`calibrate`）、そこから の かたむきを つかう。
 *   重力の 向きを 端末の 座標で もとめて くらべるので、立てて 持っても 寝かせて 持っても 同じように うごく。
 * - 画面の 向き（端末の どの へりが 画面の 下か）は、画面の 縦横と 重力の 向きから きめる（`guessAngle`）。
 *   iOS の `screen.orientation.angle` と `window.orientation` は 向きが くいちがい（WebKit bug 254863）、
 *   iPad では 横向きでも たての 値が 来て 左右と 上下が 入れかわった（ユーザー指摘）。画面が まわったら 持ちかたも かわるので「まっすぐ」を とりなおす。
 * - 矢印ボタン（ジャイロが ない・ことわった とき。ユーザー判断）と キーボードの 矢印は `keys`。
 */

export type GyroStatus = 'unknown' | 'granted' | 'denied' | 'unsupported';

interface Vec {
  x: number;
  y: number;
}

/** 端末の 座標での 重力（右・下 の 成分。1 = 真横に たてた とき） */
const raw = { r: 0, d: 0, ok: false };
const base = { r: 0, d: 0, set: false };
let status: GyroStatus = 'unknown';
let listening = false;

/** 押して いる 矢印（ボタン・キーボード） */
export const keys = { left: false, right: false, up: false, down: false };

/** 全部 はなす（画面を はなれる とき） */
export function releaseKeys() {
  keys.left = keys.right = keys.up = keys.down = false;
}

/**
 * ジャイロの かたむきを どれだけ 大きく つかうか（13° ほどで いっぱい。大きく かたむけると 画面が まわって しまうので 小さめ。ユーザー要望）。
 * まん中の あそび（DEAD）は 1.4° ほど
 */
const GAIN = 5;
const DEAD = 0.12;
/** 重力が 画面の 面に これより 小さい（ほぼ 平らに おいて いる）ときは 向きを きめない */
const FLAT = 0.2;

/** いま つかって いる 画面の 向き（0 / 90 / 180 / 270。画面の 縦横が かわったら きめなおす） */
const view = { angle: 0, portrait: true, known: false };

function onOrientation(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return;
  const b = (e.beta * Math.PI) / 180;
  const g = (e.gamma * Math.PI) / 180;
  // 重力（下向き）を 端末の 座標に：(cosβ sinγ, -sinβ, -cosβ cosγ)。右の 成分と 下（-y）の 成分を つかう
  raw.r = Math.cos(b) * Math.sin(g);
  raw.d = Math.sin(b);
  if (!raw.ok) {
    raw.ok = true;
    if (!base.set) calibrate();
  }
}

let rotateTimer = 0;
let lastPortrait: boolean | null = null;
/** 画面が まわった：まわりおわってから 向きと「まっすぐ」を とりなおす */
function onResize() {
  const p = isPortrait();
  if (p === lastPortrait) return;
  lastPortrait = p;
  window.clearTimeout(rotateTimer);
  rotateTimer = window.setTimeout(() => {
    if (raw.ok) calibrate();
  }, 400);
}

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('deviceorientation', onOrientation);
  lastPortrait = isPortrait();
  window.addEventListener('resize', onResize);
}

export function gyroStatus(): GyroStatus {
  return status;
}

/**
 * ジャイロを つかえる ように する（ボタンの タップの 中で よぶ）。
 * 許可が いらない 端末では、すこし 待っても 値が 来なければ「つかえない」と する（パソコンなど）。
 */
export async function requestGyro(): Promise<GyroStatus> {
  if (status === 'granted' || status === 'denied') return status;
  if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') return (status = 'unsupported');
  const req = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> }).requestPermission;
  if (typeof req === 'function') {
    try {
      const r = await req.call(DeviceOrientationEvent);
      if (r !== 'granted') return (status = 'denied');
    } catch {
      return (status = 'denied');
    }
  }
  listen();
  if (raw.ok) return (status = 'granted');
  await new Promise((done) => setTimeout(done, 700));
  status = raw.ok ? 'granted' : 'unsupported';
  return status;
}

/** いまの 持ちかたを「まっすぐ」に する（画面の 向きも その とき きめる） */
export function calibrate() {
  base.r = raw.r;
  base.d = raw.d;
  base.set = raw.ok;
  updateView();
}

function isPortrait(): boolean {
  return typeof window === 'undefined' || window.innerHeight >= window.innerWidth;
}

/** ブラウザの 言う 画面の 向き（window.orientation を 先に。iOS は screen.orientation.angle と 向きが 逆の ことが ある） */
function apiAngle(): number | null {
  const wo = typeof window !== 'undefined' ? (window as unknown as { orientation?: number }).orientation : undefined;
  if (typeof wo === 'number') return (wo + 360) % 360;
  const so = typeof screen !== 'undefined' ? screen.orientation : undefined;
  if (so && typeof so.angle === 'number') return so.angle % 360;
  return null;
}

/**
 * 画面の 向き（端末の 上が 画面の 上 = 0、端末の 上が 画面の 左 = 90、さかさま = 180、端末の 上が 画面の 右 = 270）を
 * 画面の 縦横と 重力（端末の 座標の 右・下 成分）から きめる。立てて 持つと 重力は 画面の 下を むく。
 * ほぼ 平らで 重力から きめられない ときは、縦横に あう ブラウザの 値 → 前の 値 の 順。
 */
export function guessAngle(r: number, d: number, portrait: boolean, api: number | null, prev: number | null): number {
  if (portrait) {
    if (Math.abs(d) >= FLAT) return d > 0 ? 0 : 180;
  } else if (Math.abs(r) >= FLAT) return r < 0 ? 90 : 270;
  const fits = (a: number | null) => a !== null && (a % 180 === 0) === portrait;
  if (fits(api)) return api!;
  if (fits(prev)) return prev!;
  return portrait ? 0 : 90;
}

function updateView() {
  const portrait = isPortrait();
  view.angle = guessAngle(raw.r, raw.d, portrait, apiAngle(), view.known ? view.angle : null);
  view.portrait = portrait;
  view.known = true;
}

/** 画面の 向き（たて 0・よこ 90 / 270）。縦横が かわって まだ とりなおして いない 間も 縦横に あう 値を かえす */
function screenAngle(): number {
  if (!view.known || view.portrait !== isPortrait()) updateView();
  return view.angle;
}

/** 端末の かたむき（右・下）を 画面の 右・下に なおす */
export function toScreen(r: number, d: number, angle: number): Vec {
  const a = (angle * Math.PI) / 180;
  return { x: r * Math.cos(a) + d * Math.sin(a), y: -r * Math.sin(a) + d * Math.cos(a) };
}

/** 長さを 1 まで、まん中の あそびを なくす */
export function shape(v: Vec, dead = DEAD): Vec {
  const len = Math.hypot(v.x, v.y);
  if (len < dead) return { x: 0, y: 0 };
  const k = Math.min(1, len - dead) / len;
  return { x: v.x * k, y: v.y * k };
}

/** いまの 盤の かたむき（x: 右が 下がる +、y: 手前が 下がる +。長さ 1 まで） */
export function readTilt(): Vec {
  let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (status === 'granted' && raw.ok) {
    const s = toScreen((raw.r - base.r) * GAIN, (raw.d - base.d) * GAIN, screenAngle());
    const g = shape(s);
    x += g.x;
    y += g.y;
  }
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

/** パソコンの キーボードの 矢印でも うごかせる */
export function bindArrowKeys(on: boolean): () => void {
  if (!on || typeof window === 'undefined') return () => {};
  const map: Record<string, keyof typeof keys> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  const down = (e: KeyboardEvent) => {
    const k = map[e.key];
    if (k) {
      keys[k] = true;
      e.preventDefault();
    }
  };
  const up = (e: KeyboardEvent) => {
    const k = map[e.key];
    if (k) keys[k] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    releaseKeys();
  };
}
