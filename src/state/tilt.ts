/**
 * 盤の かたむき（ダンゴムシ コロコロめいろ）。毎フレーム 変わるので React state に 入れない。
 *
 * - ジャイロ（端末の かたむき）: iOS は ボタンを 押した 中で `DeviceOrientationEvent.requestPermission()` を よぶ 必要が ある（`requestGyro`）。
 *   はじめた ときの 持ちかたを「まっすぐ」と して（`calibrate`）、そこから の かたむきを つかう。
 *   重力の 向きを 端末の 座標で もとめて くらべるので、立てて 持っても 寝かせて 持っても 同じように うごく。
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

/** ジャイロの かたむきを どれだけ 大きく つかうか（20° ほどで いっぱい） */
const GAIN = 2.8;
const DEAD = 0.035;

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

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('deviceorientation', onOrientation);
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

/** いまの 持ちかたを「まっすぐ」に する */
export function calibrate() {
  base.r = raw.r;
  base.d = raw.d;
  base.set = raw.ok;
}

/** 画面の 向き（たて 0・よこ 90 / 270） */
function screenAngle(): number {
  const so = typeof screen !== 'undefined' ? screen.orientation : undefined;
  if (so && typeof so.angle === 'number') return so.angle;
  const wo = (window as unknown as { orientation?: number }).orientation;
  return typeof wo === 'number' ? (wo + 360) % 360 : 0;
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
