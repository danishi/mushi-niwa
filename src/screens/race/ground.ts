import * as THREE from 'three';
import type { Terrain, Venue } from '../../data/race';
import { segmentAt, type Course } from '../../sim/race';
import { rng } from '../../three/rng';

/**
 * むしレースの コースの 地面（1 コースに 1 まい）。地形の さかいめを ゆらがせて なじませ、
 * 色・でこぼこ（法線）・ぬれ（つや）を Canvas に 1 画素ずつ 描く。
 * - すなは 風の もよう、どろんこは ぬれた 水たまり と 足あと、いしころは 丸い 石の でこぼこ。
 * - コースの ふちは 草地へ ぎざぎざに 切れる（alphaTest）。まるたばしの 小川は 穴を あける。
 */

/** レーンの はしまでの はば（レーンは ±1.05） */
export const TRACK_HALF = 1.45;
/** 地面の 板の はんぶんの はば（ふちの ぎざぎざの ぶん 広い） */
export const GROUND_HALF = TRACK_HALF + 0.38;
/** コースの 前後に のばす ぶん */
export const GROUND_PAD = 1.2;
/** まるたばしの 小川の はんぶんの はば（地形の まん中から） */
export const STREAM_HALF = 1.45;

/** なめらかな 2 次元の ゆらぎ（くり返さない） */
export function noise2(seed: number) {
  const h = (x: number, y: number) => {
    let n = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = h(x0, y0) + (h(x0 + 1, y0) - h(x0, y0)) * sx;
    const b = h(x0, y0 + 1) + (h(x0 + 1, y0 + 1) - h(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}

export function fbm2(seed: number, octaves = 4) {
  const ns = Array.from({ length: octaves }, (_, k) => noise2(seed + k * 101));
  const norm = 2 - 2 ** (1 - octaves);
  return (x: number, y: number) => {
    let v = 0;
    let a = 1;
    let f = 1;
    for (const n of ns) {
      v += n(x * f, y * f) * a;
      a /= 2;
      f *= 2;
    }
    return v / norm;
  };
}

/** 石の つぶ（いちばん 近い 点までの きょりと、その 点の 番号） */
function cells(seed: number) {
  const h = (x: number, y: number, k: number) => {
    let n = (x * 73856093 + y * 19349663 + k * 83492791 + seed * 7919) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return (x: number, y: number): [number, number] => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let best = 9;
    let id = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const cx = xi + i + 0.15 + h(xi + i, yi + j, 1) * 0.7;
        const cy = yi + j + 0.15 + h(xi + i, yi + j, 2) * 0.7;
        const d = Math.hypot(x - cx, y - cy);
        if (d < best) {
          best = d;
          id = h(xi + i, yi + j, 3);
        }
      }
    return [best, id];
  };
}

/** 会場ごとの つちの みちの 色 */
const PATH_RGB: Record<Venue, [number, number, number]> = {
  meadow: [178, 146, 108],
  sunset: [178, 146, 108],
  forest: [124, 98, 70],
  river: [168, 156, 138],
  farm: [146, 108, 76],
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 水たまりの かたち（地形の 中の 位置 u 0..1・よこ z で、1 が 水） */
export function puddleAt(n: (x: number, y: number) => number, u: number, z: number): number {
  const edge = Math.min(u, 1 - u) * 4;
  const side = GROUND_HALF - Math.abs(z);
  return smooth(0.25, 0.45, Math.min(edge, side + 0.25) + (n(u * 7, z * 1.7) - 0.5) * 0.55);
}

export interface CourseTextures {
  map: THREE.CanvasTexture;
  alpha: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  /** 水たまりの 水の 形（地形ごと。key は segments の 番号） */
  puddles: Map<number, THREE.CanvasTexture>;
  dispose: () => void;
}

interface Px {
  r: number;
  g: number;
  b: number;
  h: number;
  rough: number;
}

/** コースの 地面を 描く。ppu は 1 ワールド単位あたりの 画素数 */
export function paintCourse(course: Course, ppu: number): CourseTextures {
  const L = course.length;
  const W = Math.round((L + GROUND_PAD * 2) * ppu);
  const H = Math.round(GROUND_HALF * 2 * ppu);
  const seed = Math.round(course.segments.reduce((a, s, k) => a + s.terrain.length * (k + 3), 7));
  const n = fbm2(seed);
  const fine = noise2(seed + 9);
  const lump = fbm2(seed + 31, 3);
  const stones = cells(seed + 5);
  const r = rng(seed + 77);
  const venue = course.venue;
  const pathRgb = PATH_RGB[venue];
  const color = new Uint8ClampedArray(W * H * 4);
  const height = new Float32Array(W * H);
  const roughA = new Uint8ClampedArray(W * H * 4);
  /** ふちの 切れめ（alphaMap は 緑を 読む。色の 画像に 透明を 入れると ふちが 黒く にじむ） */
  const alphaPx = new Uint8ClampedArray(W * H * 4);

  /** 1 つの 地形の 色・高さ・つや */
  const paint = (t: Terrain, d: number, z: number, u: number, o: Px) => {
    const v = n(d * 1.6, z * 1.6);
    const g = fine(d * 40, z * 40);
    o.h = v * 0.25 + g * 0.05;
    o.rough = 0.95;
    switch (t) {
      case 'path': {
        const k = 0.82 + v * 0.3 + (g - 0.5) * 0.12;
        o.r = pathRgb[0] * k;
        o.g = pathRgb[1] * k;
        o.b = pathRgb[2] * k;
        // 小さな 小石
        const [sd, sid] = stones(d * 22, z * 22);
        if (sd < 0.16 && sid > 0.82) {
          const c = 0.75 + sid * 0.2;
          o.r = (o.r + 150 * c) / 2;
          o.g = (o.g + 140 * c) / 2;
          o.b = (o.b + 128 * c) / 2;
          o.h += (0.16 - sd) * 2;
        }
        break;
      }
      case 'grass':
      case 'hill':
      case 'flowers': {
        const k = 0.75 + v * 0.45 + (g - 0.5) * 0.2;
        o.r = 74 * k;
        o.g = 112 * k;
        o.b = 42 * k;
        o.h = v * 0.3 + g * 0.2;
        if (t === 'flowers' && g > 0.86) {
          const pick = fine(d * 5, z * 5);
          [o.r, o.g, o.b] = pick < 0.33 ? [250, 240, 232] : pick < 0.66 ? [255, 206, 90] : [240, 140, 170];
        }
        break;
      }
      case 'sand': {
        const ripple = Math.sin(d * 17 + z * 2.2 + v * 7) * 0.5 + 0.5;
        const k = 0.9 + v * 0.14 + (g - 0.5) * 0.1 - ripple * 0.06;
        o.r = 220 * k;
        o.g = 196 * k;
        o.b = 152 * k;
        o.h = ripple * 0.35 + g * 0.04;
        break;
      }
      case 'water': {
        // 水の 底は 黒っぽい どろ、ふちは ぬれて 黒い
        const wet = puddleAt(n, u, z);
        const k = 0.8 + v * 0.3;
        o.r = (pathRgb[0] * (1 - wet * 0.55) - wet * 10) * k;
        o.g = (pathRgb[1] * (1 - wet * 0.5) - wet * 4) * k;
        o.b = (pathRgb[2] * (1 - wet * 0.5)) * k;
        o.h = v * 0.2 - wet * 0.3;
        o.rough = 0.95 - wet * 0.75;
        break;
      }
      case 'mud': {
        const k = 0.7 + v * 0.45 + (g - 0.5) * 0.1;
        o.r = 98 * k;
        o.g = 70 * k;
        o.b = 46 * k;
        o.h = lump(d * 3, z * 3) * 0.6;
        o.rough = 0.5;
        // ぬれた 水たまり（くぼんだ ところ）
        const pool = smooth(0.58, 0.64, 1 - lump(d * 3, z * 3) + (v - 0.5) * 0.2);
        if (pool > 0) {
          o.r = o.r * (1 - pool) + 72 * pool;
          o.g = o.g * (1 - pool) + 62 * pool;
          o.b = o.b * (1 - pool) + 54 * pool;
          o.rough = 0.5 - pool * 0.42;
        }
        break;
      }
      case 'rocks': {
        const [sd, sid] = stones(d * 9, z * 9);
        const dome = Math.max(0, 0.5 - sd) * 2;
        const tone = 0.7 + sid * 0.5;
        const warm = fine(sid * 50, 3) > 0.5;
        const k = (0.55 + dome * 0.5) * tone;
        o.r = (warm ? 168 : 150) * k;
        o.g = (warm ? 150 : 146) * k;
        o.b = (warm ? 128 : 140) * k;
        o.h = Math.sqrt(dome) * 0.9;
        o.rough = 0.75;
        break;
      }
      case 'leaves': {
        const k = 0.7 + v * 0.4;
        o.r = 104 * k;
        o.g = 78 * k;
        o.b = 46 * k;
        o.h = v * 0.3 + g * 0.2;
        break;
      }
      case 'log': {
        // 小川の 岸：ぬれた 土と 草
        const bank = Math.abs(u - 0.5) * 4;
        const wet = 1 - smooth(STREAM_HALF, STREAM_HALF + 0.45, bank);
        const k = 0.75 + v * 0.4;
        o.r = (74 * (1 - wet) + 82 * wet) * k;
        o.g = (110 * (1 - wet) + 66 * wet) * k;
        o.b = (42 * (1 - wet) + 46 * wet) * k;
        o.rough = 0.95 - wet * 0.5;
        break;
      }
    }
  };

  const a: Px = { r: 0, g: 0, b: 0, h: 0, rough: 1 };
  const b: Px = { r: 0, g: 0, b: 0, h: 0, rough: 1 };
  const segs = course.segments;
  for (let y = 0; y < H; y++) {
    // canvas の 上の 行が 奥（z が 小さい）
    const z = -GROUND_HALF + ((y + 0.5) / H) * GROUND_HALF * 2;
    for (let x = 0; x < W; x++) {
      const d = -GROUND_PAD + ((x + 0.5) / W) * (L + GROUND_PAD * 2);
      const i = y * W + x;
      // さかいめを ゆらがせて となりの 地形と まぜる
      const jit = (n(d * 0.35 + 11, z * 1.3) - 0.5) * 0.9;
      const dd = Math.min(L - 0.001, Math.max(0, d + jit));
      const s = segmentAt(course, dd);
      const k = segs.indexOf(s);
      const u = (Math.min(Math.max(d, s.from), s.to) - s.from) / (s.to - s.from);
      paint(s.terrain, d, z, u, a);
      // となりの 地形と なめらかに まぜる（さかいめ ±0.25）
      let mix = 0;
      let other: Terrain | null = null;
      const toEnd = s.to - dd;
      const fromStart = dd - s.from;
      if (toEnd < 0.25 && k < segs.length - 1) {
        other = segs[k + 1]!.terrain;
        mix = (1 - toEnd / 0.25) * 0.5;
      } else if (fromStart < 0.25 && k > 0) {
        other = segs[k - 1]!.terrain;
        mix = (1 - fromStart / 0.25) * 0.5;
      }
      if (other && other !== s.terrain && other !== 'water' && other !== 'log' && s.terrain !== 'water' && s.terrain !== 'log') {
        paint(other, d, z, 0.5, b);
        a.r += (b.r - a.r) * mix;
        a.g += (b.g - a.g) * mix;
        a.b += (b.b - a.b) * mix;
        a.h += (b.h - a.h) * mix;
        a.rough += (b.rough - a.rough) * mix;
      }
      // レーンの さかいめの 白い 線（つちの みち・すなの みち だけ。ところどころ かすれる）
      if (s.terrain === 'path' || s.terrain === 'sand') {
        for (const zl of [-0.7, 0, 0.7]) {
          const w = Math.abs(z - zl);
          if (w < 0.02 && fine(d * 9, zl * 7 + 3) > 0.22) {
            const c = 1 - w / 0.02;
            a.r += (236 - a.r) * c * 0.85;
            a.g += (230 - a.g) * c * 0.85;
            a.b += (214 - a.b) * c * 0.85;
          }
        }
      }
      // ふちは 草地へ ぎざぎざに 切れる。小川は 穴
      let alpha = Math.abs(z) < TRACK_HALF + 0.12 + (n(d * 2.5, z * 0.5 + 40) - 0.5) * 0.5 ? 255 : 0;
      if (d < -GROUND_PAD + 0.25 + fine(z * 3, 5) * 0.4 || d > L + GROUND_PAD - 0.25 - fine(z * 3, 9) * 0.4) alpha = 0;
      if (s.terrain === 'log' && Math.abs(d - (s.from + s.to) / 2) < STREAM_HALF + (fine(z * 4, 7) - 0.5) * 0.12) alpha = 0;
      const j = i * 4;
      color[j] = a.r;
      color[j + 1] = a.g;
      color[j + 2] = a.b;
      color[j + 3] = 255;
      alphaPx[j] = alphaPx[j + 1] = alphaPx[j + 2] = alpha;
      alphaPx[j + 3] = 255;
      height[i] = a.h;
      roughA[j] = 255;
      roughA[j + 1] = a.rough * 255;
      roughA[j + 2] = 255;
      roughA[j + 3] = 255;
    }
  }
  // おちばの 葉を 上から 描く（地形の 中だけ）
  const mapCanvas = toCanvas(color, W, H);
  const g2 = mapCanvas.getContext('2d')!;
  for (const s of segs) {
    if (s.terrain !== 'leaves') continue;
    for (let k = 0; k < (s.to - s.from) * 90; k++) {
      const d = s.from + 0.1 + r() * (s.to - s.from - 0.2);
      const z = (r() - 0.5) * TRACK_HALF * 2.1;
      const cx = ((d + GROUND_PAD) / (L + GROUND_PAD * 2)) * W;
      const cy = ((z + GROUND_HALF) / (GROUND_HALF * 2)) * H;
      const hue = r();
      const [lr, lg, lb] = hue < 0.35 ? [176, 96, 40] : hue < 0.6 ? [196, 150, 60] : hue < 0.85 ? [130, 80, 44] : [150, 52, 36];
      const sh = 0.75 + r() * 0.35;
      g2.save();
      g2.translate(cx, cy);
      g2.rotate(r() * Math.PI * 2);
      g2.fillStyle = `rgb(${lr * sh},${lg * sh},${lb * sh})`;
      const len = ppu * (0.05 + r() * 0.05);
      g2.beginPath();
      g2.ellipse(0, 0, len, len * 0.45, 0, 0, Math.PI * 2);
      g2.fill();
      g2.strokeStyle = 'rgba(60,36,18,0.45)';
      g2.lineWidth = Math.max(1, ppu / 64);
      g2.beginPath();
      g2.moveTo(-len, 0);
      g2.lineTo(len, 0);
      g2.stroke();
      g2.restore();
    }
  }
  // どろんこの 足あと（小さな くぼみの 列）
  const normalPx = new Uint8ClampedArray(W * H * 4);
  for (const s of segs) {
    if (s.terrain !== 'mud' && s.terrain !== 'path') continue;
    const count = s.terrain === 'mud' ? 26 : 6;
    for (let k = 0; k < count; k++) {
      const d0 = s.from + r() * (s.to - s.from);
      const z0 = (r() - 0.5) * TRACK_HALF * 1.8;
      const rad = (0.03 + r() * 0.03) * ppu;
      const cx = ((d0 + GROUND_PAD) / (L + GROUND_PAD * 2)) * W;
      const cy = ((z0 + GROUND_HALF) / (GROUND_HALF * 2)) * H;
      for (let yy = Math.floor(cy - rad); yy <= cy + rad; yy++)
        for (let xx = Math.floor(cx - rad * 1.4); xx <= cx + rad * 1.4; xx++) {
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const q = ((xx - cx) / (rad * 1.4)) ** 2 + ((yy - cy) / rad) ** 2;
          if (q < 1) height[yy * W + xx]! -= (1 - q) * 0.35;
        }
    }
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const l = height[y * W + Math.max(0, x - 1)]!;
      const rr = height[y * W + Math.min(W - 1, x + 1)]!;
      const up = height[Math.max(0, y - 1) * W + x]!;
      const dn = height[Math.min(H - 1, y + 1) * W + x]!;
      const str = ppu / 14;
      const dx = (rr - l) * str;
      const dy = (dn - up) * str;
      const len = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const j = i * 4;
      normalPx[j] = (-dx * len * 0.5 + 0.5) * 255;
      normalPx[j + 1] = (dy * len * 0.5 + 0.5) * 255;
      normalPx[j + 2] = (len * 0.5 + 0.5) * 255;
      normalPx[j + 3] = 255;
    }
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const map = tex(mapCanvas, true);
  const alpha = tex(toCanvas(alphaPx, W, H), false);
  const normal = tex(toCanvas(normalPx, W, H), false);
  const rough = tex(toCanvas(roughA, W, H), false);
  // 水たまりの 水の 形（水の 板の alphaMap）
  const puddles = new Map<number, THREE.CanvasTexture>();
  segs.forEach((s, k) => {
    if (s.terrain !== 'water') return;
    const w = 128;
    const h = Math.round((w * GROUND_HALF * 2) / (s.to - s.from));
    const px2 = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const z = -GROUND_HALF + ((y + 0.5) / h) * GROUND_HALF * 2;
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w;
        const m = puddleAt(n, u, z);
        const j = (y * w + x) * 4;
        px2[j] = px2[j + 1] = px2[j + 2] = smooth(0.35, 0.6, m) * 255;
        px2[j + 3] = 255;
      }
    }
    puddles.set(k, tex(toCanvas(px2, w, h), false));
  });
  return {
    map,
    alpha,
    normal,
    rough,
    puddles,
    dispose: () => {
      map.dispose();
      alpha.dispose();
      normal.dispose();
      rough.dispose();
      for (const t of puddles.values()) t.dispose();
    },
  };
}

function toCanvas(px: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  img.data.set(px);
  g.putImageData(img, 0, 0);
  return c;
}
