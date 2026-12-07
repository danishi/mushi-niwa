import * as THREE from 'three';
import { rng } from './rng';

/**
 * 外部画像を使わずに、Canvas で描く写実寄りのテクスチャ。
 * 1 度作ったものはキャッシュする（サイズは小さめにしてメモリと転送量を抑える）。
 */
const cache = new Map<string, THREE.CanvasTexture>();

function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, opts: { repeat?: number; color?: boolean } = {}) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat, opts.repeat);
  if (opts.color !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

/** 値ノイズ（なめらかな ゆらぎ）。テクスチャの 全画素で 呼ぶので、格子は 型つき配列で 持ち、添字は 先に 計算する */
export function valueNoise(seed: number, cells: number) {
  const r = rng(seed);
  const w = cells + 1;
  const grid = new Float64Array(w * w);
  for (let i = 0; i < grid.length; i++) grid[i] = r();
  return (u: number, v: number) => {
    const x = u * cells;
    const y = v * cells;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const xa = x0 % cells;
    const xb = (x0 + 1) % cells;
    const ra = (y0 % cells) * w;
    const rb = ((y0 + 1) % cells) * w;
    const g00 = grid[ra + xa]!;
    const g01 = grid[rb + xa]!;
    const a = g00 + (grid[ra + xb]! - g00) * sx;
    const b = g01 + (grid[rb + xb]! - g01) * sx;
    return a + (b - a) * sy;
  };
}

export function fbm(seed: number) {
  const o0 = valueNoise(seed, 4);
  const o1 = valueNoise(seed + 1, 8);
  const o2 = valueNoise(seed + 2, 16);
  const o3 = valueNoise(seed + 3, 32);
  return (u: number, v: number) => (o0(u, v) / 2 + o1(u, v) / 4 + o2(u, v) / 8 + o3(u, v) / 16) / 0.9375;
}

/** 細かい凹凸（バンプ用のグレースケール） */
export function grainBump(seed = 1, cells = 64) {
  return make(`grain:${seed}:${cells}`, 128, (g, s) => {
    const n = valueNoise(seed, cells);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = n(x / s, y / s) * 255;
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }, { color: false });
}

/** 幼虫の皮ふの しわ（横じま）。v 方向に しわが並ぶ */
export function wrinkleBump() {
  return make('wrinkle', 128, (g, s) => {
    const n = valueNoise(9, 16);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const w = 0.5 + 0.5 * Math.sin((y / s) * Math.PI * 24 + n(x / s, y / s) * 3);
        const v = (0.6 * w + 0.4 * n(x / s, y / s)) * 255;
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }, { color: false });
}

/** 昆虫マット（腐葉土）：繊維と粒が混ざった こげ茶 */
export function matTexture() {
  return make('mat', 256, (g, s) => {
    const r = rng(5);
    const n = fbm(5);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = n(x / s, y / s);
        const i = (y * s + x) * 4;
        img.data[i] = 60 + v * 50;
        img.data[i + 1] = 40 + v * 34;
        img.data[i + 2] = 26 + v * 22;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    // 木くずの繊維
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(${150 + r() * 60},${110 + r() * 40},${70 + r() * 30},${0.35 + r() * 0.4})`;
      g.lineWidth = 0.6 + r() * 1.4;
      const x = r() * s;
      const y = r() * s;
      const a = r() * Math.PI;
      const l = 3 + r() * 10;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    // 小さな粒
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${20 + r() * 40},${14 + r() * 26},${10 + r() * 16},${0.6})`;
      g.beginPath();
      g.arc(r() * s, r() * s, 0.5 + r() * 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat: 3 });
}

/** 土（スズムシ・ミイデラゴミムシ用）：灰色がかった茶色に小石 */
export function soilTexture() {
  return make('soil', 256, (g, s) => {
    const r = rng(11);
    const n = fbm(11);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = n(x / s, y / s);
        const i = (y * s + x) * 4;
        img.data[i] = 86 + v * 46;
        img.data[i + 1] = 68 + v * 38;
        img.data[i + 2] = 52 + v * 30;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 160; i++) {
      const c = 120 + r() * 80;
      g.fillStyle = `rgba(${c},${c * 0.95},${c * 0.88},0.8)`;
      g.beginPath();
      g.ellipse(r() * s, r() * s, 0.8 + r() * 2.5, 0.6 + r() * 1.8, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat: 3 });
}

/** 新聞紙・キッチンペーパー（アゲハ・カイコの床） */
export function paperTexture() {
  return make('paper', 128, (g, s) => {
    const n = valueNoise(21, 32);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = 236 + n(x / s, y / s) * 16;
        const i = (y * s + x) * 4;
        img.data[i] = v;
        img.data[i + 1] = v - 3;
        img.data[i + 2] = v - 10;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }, { repeat: 2 });
}

/** 落ち葉の床（テントウムシ） */
export function leafLitterTexture() {
  return make('litter', 256, (g, s) => {
    const r = rng(31);
    g.fillStyle = '#6b5638';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      const hue = r() < 0.3 ? `rgb(${120 + r() * 40},${130 + r() * 50},${60 + r() * 20})` : `rgb(${150 + r() * 60},${100 + r() * 50},${50 + r() * 30})`;
      g.save();
      g.translate(r() * s, r() * s);
      g.rotate(r() * Math.PI * 2);
      g.fillStyle = hue;
      g.beginPath();
      g.ellipse(0, 0, 10 + r() * 14, 5 + r() * 6, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(60,40,20,0.5)';
      g.beginPath();
      g.moveTo(-14, 0);
      g.lineTo(14, 0);
      g.stroke();
      g.restore();
    }
  }, { repeat: 2 });
}

/** 木の樹皮（とまり木・切り株） */
export function barkTexture() {
  return make('bark', 256, (g, s) => {
    const r = rng(41);
    const n = fbm(41);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const ridge = Math.abs(Math.sin((x / s) * Math.PI * 10 + n(x / s, y / s) * 6));
        const v = 0.35 + 0.65 * ridge * (0.6 + 0.4 * n(y / s, x / s));
        const i = (y * s + x) * 4;
        img.data[i] = 70 + v * 70;
        img.data[i + 1] = 52 + v * 52;
        img.data[i + 2] = 38 + v * 34;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(110,130,80,${0.15 + r() * 0.2})`;
      g.beginPath();
      g.arc(r() * s, r() * s, 2 + r() * 6, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** 木目（棚・台） */
export function woodTexture() {
  return make('wood', 256, (g, s) => {
    const n = fbm(51);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const ring = 0.5 + 0.5 * Math.sin((y / s) * 40 + n(x / s, y / s) * 8);
        const i = (y * s + x) * 4;
        img.data[i] = 176 + ring * 30;
        img.data[i + 1] = 132 + ring * 24;
        img.data[i + 2] = 88 + ring * 18;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  });
}

/** 草地 */
export function grassTexture() {
  return make('grass', 256, (g, s) => {
    const r = rng(61);
    const n = fbm(61);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = n(x / s, y / s);
        const i = (y * s + x) * 4;
        img.data[i] = 70 + v * 40;
        img.data[i + 1] = 110 + v * 50;
        img.data[i + 2] = 40 + v * 20;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = `rgba(${60 + r() * 60},${120 + r() * 70},${30 + r() * 30},0.6)`;
      g.lineWidth = 1;
      const x = r() * s;
      const y = r() * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 5);
      g.stroke();
    }
  }, { repeat: 6 });
}

/** 葉（葉脈つき）。UV は葉の形の外接矩形 */
export function leafTexture(base = '#4f7f2a') {
  return make(`leaf:${base}`, 128, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    const grd = g.createLinearGradient(0, 0, s, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0.15)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    grd.addColorStop(1, 'rgba(0,0,0,0.15)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(220,235,170,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(s / 2, 0);
    g.lineTo(s / 2, s);
    g.stroke();
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const y = (i / 8) * s;
      g.beginPath();
      g.moveTo(s / 2, y);
      g.quadraticCurveTo(s * 0.3, y - 6, s * 0.08, y - 14);
      g.moveTo(s / 2, y);
      g.quadraticCurveTo(s * 0.7, y - 6, s * 0.92, y - 14);
      g.stroke();
    }
  });
}

/** スズムシの オスの前ばね（半透明の褐色に 太い翅脈） */
export function cricketWing() {
  return make('cricketWing', 128, (g, s) => {
    g.fillStyle = '#8a7356';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#2e2218';
    g.lineWidth = 2;
    const r = rng(71);
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(r() * s, 0);
      g.bezierCurveTo(r() * s, s * 0.3, r() * s, s * 0.7, r() * s, s);
      g.stroke();
    }
    g.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(0, (i / 14) * s);
      g.lineTo(s, (i / 14) * s + (r() - 0.5) * 20);
      g.stroke();
    }
  });
}

/** カイコの成虫・まゆの 毛羽だった白 */
export function fuzzTexture() {
  return make('fuzz', 128, (g, s) => {
    const r = rng(81);
    g.fillStyle = '#f2eee4';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = `rgba(${200 + r() * 55},${195 + r() * 55},${180 + r() * 60},0.5)`;
      g.lineWidth = 0.6;
      const x = r() * s;
      const y = r() * s;
      const a = r() * Math.PI * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
      g.stroke();
    }
  });
}

/** プラケースのふた（通気スリット） */
export function lidTexture() {
  return make('lid', 256, (g, s) => {
    g.fillStyle = '#2f7d4f';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#163f27';
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 3; col++) {
        g.beginPath();
        g.roundRect(s * (0.12 + col * 0.28), s * (0.1 + row * 0.13), s * 0.2, s * 0.05, 6);
        g.fill();
      }
  });
}

/** マダラサソリの まだら模様（黄褐色に こげ茶の まだら） */
export function mottledTexture() {
  return make('mottled', 128, (g, s) => {
    const r = rng(91);
    g.fillStyle = '#b48a4e';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${50 + r() * 30},${30 + r() * 20},${15 + r() * 10},${0.5 + r() * 0.4})`;
      g.beginPath();
      g.ellipse(r() * s, r() * s, 2 + r() * 7, 2 + r() * 5, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** ゴマダラカミキリの 前ばね（つやのある 黒に 白い 点々）。UV は ドームの 経度・緯度 */
export function gomadaraElytra() {
  return make('gomadara', 256, (g, s) => {
    const r = rng(101);
    g.fillStyle = '#0d0d10';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#f2f2ee';
    // 点は 前後に 5 列ほど、左右に ちらばる
    for (let row = 0; row < 5; row++) {
      for (let k = 0; k < 9; k++) {
        const x = (k / 9) * s + r() * 12;
        const y = s * (0.2 + row * 0.15) + (r() - 0.5) * 18;
        g.beginPath();
        g.ellipse(x, y, 4 + r() * 4, 3 + r() * 3, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** 木の 断面（幼虫が トンネルを ほる 木） */
export function woodCrossTexture() {
  return make('woodCross', 256, (g, s) => {
    const n = (x: number, y: number) => Math.sin(x * 0.07 + Math.sin(y * 0.05) * 2) * 0.5 + 0.5;
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = 0.5 + 0.5 * Math.sin(y * 0.35 + n(x, y) * 3);
        const i = (y * s + x) * 4;
        img.data[i] = 200 + v * 30;
        img.data[i + 1] = 160 + v * 26;
        img.data[i + 2] = 110 + v * 20;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }, { repeat: 2 });
}

/** トンボ・セミの すける はね：細かい 翅脈 */
export function veinWing(base: string, vein: string, alpha: number) {
  return make(`vein:${base}:${vein}:${alpha}`, 256, (g, s) => {
    g.fillStyle = base;
    g.globalAlpha = alpha;
    g.fillRect(0, 0, s, s);
    g.globalAlpha = 1;
    g.strokeStyle = vein;
    for (let i = 0; i < 9; i++) {
      g.lineWidth = i % 3 === 0 ? 2 : 1;
      g.beginPath();
      g.moveTo(0, s * (0.15 + i * 0.09));
      g.bezierCurveTo(s * 0.3, s * (0.2 + i * 0.08), s * 0.7, s * (0.3 + i * 0.07), s, s * (0.35 + i * 0.065));
      g.stroke();
    }
    g.lineWidth = 0.8;
    for (let i = 0; i < 40; i++) {
      const x = (i / 40) * s;
      g.beginPath();
      g.moveTo(x, s * 0.1);
      g.lineTo(x + 6, s);
      g.stroke();
    }
  });
}

/** 立てふだ（木の 板に 大きな 文字）。文字は 端末の フォントで 描く（外部フォントなし） */
export function signTexture(big: string, small: string) {
  return make(`sign:${big}:${small}`, 256, (g, s) => {
    g.fillStyle = '#d9b98a';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(120,80,40,0.25)';
    for (let i = 0; i < 14; i++) {
      g.lineWidth = 1 + (i % 3);
      g.beginPath();
      g.moveTo(0, (i / 14) * s + 6);
      g.bezierCurveTo(s * 0.3, (i / 14) * s, s * 0.7, (i / 14) * s + 12, s, (i / 14) * s + 4);
      g.stroke();
    }
    g.fillStyle = '#e4572e';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${s * 0.55}px "Hiragino Maru Gothic ProN", system-ui, sans-serif`;
    g.fillText(big, s / 2, s * 0.42);
    g.fillStyle = '#4a3b2a';
    g.font = `bold ${s * 0.17}px "Hiragino Maru Gothic ProN", system-ui, sans-serif`;
    g.fillText(small, s / 2, s * 0.84);
  });
}

/* ───────────── 法線マップ（表面の 細かい 凹凸） ───────────── */

/**
 * 高さの 場（0..1 の 2 次元 配列）から、くり返せる 法線マップを つくる。
 * バンプより 軽く、つやの ハイライトが 細部で くだけて「本物の 表面」に 見える。
 */
/** 高さの 図から 法線マップを 作る（くり返し 1） */
export function heightNormal(key: string, size: number, build: (h: Float32Array, s: number) => void, strength: number) {
  return normalFromHeight(key, size, [1, 1], build, strength);
}

function normalFromHeight(key: string, size: number, repeat: [number, number], build: (h: Float32Array, s: number) => void, strength: number) {
  const k = `nrm:${key}:${repeat[0]}:${repeat[1]}`;
  const hit = cache.get(k);
  if (hit) return hit;
  // 同じ 模様で くり返しの 数だけ ちがう ものは、画像を 作りなおさず 共有する（GPU への 転送も 1 回）
  const baseKey = `nrm:${key}`;
  let base = cache.get(baseKey);
  if (!base) {
    const h = new Float32Array(size * size);
    build(h, size);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    const img = g.createImageData(size, size);
    const px = img.data;
    for (let y = 0; y < size; y++) {
      // はしは 反対がわへ 回りこむ（くり返しても つなぎ目が 出ない）
      const row = y * size;
      const up = ((y + size - 1) % size) * size;
      const down = ((y + 1) % size) * size;
      for (let x = 0; x < size; x++) {
        const left = (x + size - 1) % size;
        const right = (x + 1) % size;
        const dx = (h[row + right]! - h[row + left]!) * strength;
        const dy = (h[down + x]! - h[up + x]!) * strength;
        const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const i = (row + x) * 4;
        px[i] = (-dx * l * 0.5 + 0.5) * 255;
        // Canvas は 上が v = 1 なので、縦の かたむきは 逆に なる
        px[i + 1] = (dy * l * 0.5 + 0.5) * 255;
        px[i + 2] = (l * 0.5 + 0.5) * 255;
        px[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    base = new THREE.CanvasTexture(c);
    base.wrapS = base.wrapT = THREE.RepeatWrapping;
    base.anisotropy = 4;
    cache.set(baseKey, base);
  }
  const t = base.clone();
  t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true;
  cache.set(k, t);
  return t;
}

/** まるい くぼみ・こぶを 場に 押す（はしは 反対がわへ 回りこむので つなぎ目が 出ない） */
function stamp(h: Float32Array, s: number, cx: number, cy: number, r: number, amp: number) {
  const R = Math.ceil(r * 2);
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const d2 = (dx * dx + dy * dy) / (r * r);
      if (d2 > 4) continue;
      const x = (Math.round(cx) + dx + s) % s;
      const y = (Math.round(cy) + dy + s) % s;
      h[y * s + x] = h[y * s + x]! + amp * Math.exp(-d2 * 1.6);
    }
}

/** 甲虫の 点刻（てんこく）：細かい くぼみが ちらばる。density が 大きいほど ざらつく */
export function punctureNormal(repeat = 5, density = 1, strength = 2.2) {
  return normalFromHeight(`punct:${density}:${strength}`, 256, [repeat, repeat], (h, s) => {
    const r = rng(301);
    const n = valueNoise(302, 32);
    for (let i = 0; i < h.length; i++) h[i] = n((i % s) / s, Math.floor(i / s) / s) * 0.12;
    for (let i = 0; i < 520 * density; i++) stamp(h, s, r() * s, r() * s, 1.6 + r() * 2.2, -0.5 - r() * 0.5);
  }, strength);
}

/** 顆粒（かりゅう）：こまかい つぶつぶ（カブトムシの 前胸・頭、ざらざらの 脚） */
export function granuleNormal(repeat = 6, strength = 2.4) {
  return normalFromHeight(`gran:${strength}`, 256, [repeat, repeat], (h, s) => {
    const r = rng(311);
    for (let i = 0; i < 1500; i++) stamp(h, s, r() * s, r() * s, 1.3 + r() * 1.6, 0.4 + r() * 0.5);
  }, strength);
}

/**
 * 前ばねの 条溝（じょうこう）：体の 軸に そった 浅い みぞと、みぞの 中の 点刻の 列。
 * ロフトの UV（u = 周方向、v = 軸方向）で 使う。rows は 片がわの みぞの 本数
 */
export function striaeNormal(rows = 8, depth = 1, strength = 2.6) {
  return normalFromHeight(`striae:${rows}:${depth}:${strength}`, 512, [1, 1], (h, s) => {
    const r = rng(321);
    const n = valueNoise(322, 64);
    const lines = rows * 2;
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const f = ((x / s) * lines) % 1;
        const d = Math.abs(f - 0.5) * 2; // 0 = みぞの 底
        h[y * s + x] = -depth * 0.55 * Math.exp(-d * d * 28) + n(x / s, y / s) * 0.1;
      }
    for (let k = 0; k < lines; k++)
      for (let y = 0; y < s; y += 7) stamp(h, s, ((k + 0.5) / lines) * s + (r() - 0.5) * 1.5, y + r() * 3, 1.8, -0.5 * depth);
    for (let i = 0; i < 900; i++) stamp(h, s, r() * s, r() * s, 1.3 + r(), -0.22);
  }, strength);
}

/** 複眼の 個眼（こがん）：六角形に ならぶ 小さな レンズ */
export function facetNormal(repeat = 9, strength = 1.6) {
  return normalFromHeight(`facet:${strength}`, 128, [repeat * 2, repeat], (h, s) => {
    // 3 方向の 波を 重ねると 六角格子の こぶに なる（周期が タイルに 合うよう 整数倍に する）
    const q = (Math.PI * 2 * 4) / s;
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const a = Math.cos(q * x * 2);
        const b = Math.cos(q * (x + y * 2));
        const c = Math.cos(q * (x - y * 2));
        h[y * s + x] = (a + b + c) / 3;
      }
  }, strength);
}

/** やわらかい 皮ふの こまかい しわ（幼虫）。v 方向に 節の しわ、全体に 細かい ちりめん */
export function skinNormal(repeat = 3, strength = 2) {
  return normalFromHeight(`skin:${strength}`, 256, [repeat, repeat], (h, s) => {
    const n = valueNoise(331, 24);
    const f = valueNoise(332, 96);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const v = y / s;
        h[y * s + x] = 0.5 * Math.sin(v * Math.PI * 16 + n(u, v) * 4) + 0.35 * f(u, v);
      }
  }, strength);
}

/**
 * 前ばねの 色むら（色に かけ合わせる 明暗）。合わせ目と ふちが 暗く、肩と 背の まん中が 明るい。
 * ロフトの UV（u = 周方向）で 使う。本物の 甲虫は 一色ではなく、うすい ところが 赤っぽく すける。
 */
export function elytraShade(seed = 1, contrast = 0.45) {
  return make(`elyShade:${seed}:${contrast}`, 128, (g, s) => {
    const n = fbm(400 + seed);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const suture = Math.exp(-(((u - 0.5) / 0.035) ** 2));
        const rim = Math.exp(-((Math.min(u, 1 - u) / 0.07) ** 2));
        const v = 1 - contrast * Math.max(suture, rim) - contrast * 0.35 * (1 - n(u, y / s));
        const c = Math.max(0, Math.min(1, v)) * 255;
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = c;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  });
}

/** 好きな 絵を 描く（色テクスチャ）。ロフトの UV：x = 周方向 u、上が v = 1（前） */
export function paint(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  return make(`paint:${key}`, size, draw);
}

/* ───────────── 体の 輪の もよう（ロフトの v 方向に 色を ぬる） ───────────── */

/**
 * bodyGeo の 軸（z0 → z1）に そって 輪の 色を ぬる。ロフトは 両はしほど 細かく 輪を 置く（v と z が 比例しない）ので、
 * 行ごとに z を 計算して pick(z) の 色で ぬる。CanvasTexture は flipY なので、canvas の 上の 行が v = 1。
 */
export function ringPaint(key: string, z0: number, z1: number, pick: (z: number) => string) {
  return paint(`ring:${key}`, 256, (g, s) => {
    for (let r = 0; r < s; r++) {
      const v = 1 - (r + 0.5) / s;
      const z = z0 + (z1 - z0) * (0.5 - 0.5 * Math.cos(Math.PI * v));
      g.fillStyle = pick(z);
      g.fillRect(0, r, s, 1);
    }
  });
}

/** 3 次ベジェ上の 点 */
function bez(p: number[][], t: number): [number, number] {
  const k = 1 - t;
  const f = (i: number) => k * k * k * p[0]![i]! + 3 * k * k * t * p[1]![i]! + 3 * k * t * t * p[2]![i]! + t * t * t * p[3]![i]!;
  return [f(0), f(1)];
}

/**
 * はねの 形の 座標（shapeGeo と 同じ 単位）で 描くための 道具。
 * box = [minX, minY, maxX, maxY]（形の 外接矩形）。Canvas の 上が y の 大きい がわ。
 */
function wingPainter(g: CanvasRenderingContext2D, s: number, box: [number, number, number, number]) {
  const X = (x: number) => ((x - box[0]) / (box[2] - box[0])) * s;
  const Y = (y: number) => (1 - (y - box[1]) / (box[3] - box[1])) * s;
  const L = (d: number) => (d / (box[2] - box[0])) * s;
  return {
    X,
    Y,
    L,
    line(pts: Array<[number, number]>, w: number, color: string) {
      g.strokeStyle = color;
      g.lineWidth = L(w);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.stroke();
    },
    dot(x: number, y: number, rx: number, ry: number, color: string, rot = 0) {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(X(x), Y(y), L(rx), L(ry), rot, 0, Math.PI * 2);
      g.fill();
    },
  };
}

const CREAM = '#efe3a4';
const WING_BLACK = '#17130f';

/**
 * ナミアゲハの はね。形の 座標に 合わせて、翅脈・中室の すじ・外縁の 黒帯と 三日月紋を 描く。
 * 後ろばねには 青い 鱗粉の 帯と、肛角の だいだい色の 紋、尾状突起。
 */
export function agehaWing(which: 'fore' | 'hind') {
  return make(`ageha2:${which}`, 512, (g, s) => {
    g.fillStyle = CREAM;
    g.fillRect(0, 0, s, s);
    if (which === 'fore') {
      const w = wingPainter(g, s, [0, -0.12, 0.98, 0.48]);
      const costa = [[0, 0], [0.25, 0.22], [0.7, 0.48], [0.98, 0.44]];
      const margin = [[0.98, 0.44], [0.95, 0.2], [0.75, 0.0], [0.42, -0.12]];
      const pts = (b: number[][], n = 24) => Array.from({ length: n + 1 }, (_, i) => bez(b, i / n));
      // 外縁の 黒帯 と、中の 2 列の 淡い 紋
      w.line(pts(margin), 0.36, WING_BLACK);
      w.line(pts(costa), 0.09, WING_BLACK);
      const cellEnd: Array<[number, number]> = [[0.5, 0.31], [0.53, 0.25], [0.52, 0.18], [0.47, 0.1], [0.4, 0.03]];
      for (let i = 0; i <= 8; i++) {
        const m = bez(margin, 0.04 + (i / 8) * 0.92);
        const c = cellEnd[Math.min(4, Math.round(i / 2))]!;
        const dx = c[0] - m[0];
        const dy = c[1] - m[1];
        const d = Math.hypot(dx, dy);
        // 脈の 間の 淡い 室（外へ 向かって 細長い）
        if (i < 8) {
          const m2 = bez(margin, 0.04 + ((i + 0.5) / 8) * 0.92);
          const c2 = cellEnd[Math.min(4, Math.round((i + 0.5) / 2))]!;
          const ux = (c2[0] - m2[0]) / Math.hypot(c2[0] - m2[0], c2[1] - m2[1]);
          const uy = (c2[1] - m2[1]) / Math.hypot(c2[0] - m2[0], c2[1] - m2[1]);
          const rot = -Math.atan2(uy, ux);
          w.dot(m2[0] + ux * 0.045, m2[1] + uy * 0.045, 0.02, 0.026, CREAM, rot);
          w.dot(m2[0] + ux * 0.125, m2[1] + uy * 0.125, 0.03, 0.022, CREAM, rot);
        }
        w.line([m, [m[0] + (dx / d) * d, m[1] + (dy / d) * d]], 0.022, WING_BLACK);
      }
      // 中室：つけねから のびる 黒い すじ と、はしの 横帯
      w.line(cellEnd, 0.04, WING_BLACK);
      w.line([[0.36, 0.2], [0.4, 0.06]], 0.035, WING_BLACK);
      for (const [a, b] of [[0.27, 0.2], [0.19, 0.12], [0.1, 0.05], [0.02, 0.0]] as Array<[number, number]>) w.line([[0, 0], [0.48, a], [0.5, b]].slice(0, 2) as Array<[number, number]>, 0.02, WING_BLACK);
      w.line([[0, -0.03], [0.22, -0.06], [0.42, -0.1]], 0.03, WING_BLACK);
      // つけねの 黒い 鱗粉
      const grd = g.createRadialGradient(w.X(0), w.Y(0), 0, w.X(0), w.Y(0), w.L(0.3));
      grd.addColorStop(0, 'rgba(23,19,15,0.95)');
      grd.addColorStop(1, 'rgba(23,19,15,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    } else {
      const w = wingPainter(g, s, [0, -0.76, 0.6, -0.04]);
      const outer = [[0.32, -0.05], [0.6, -0.14], [0.66, -0.36], [0.56, -0.56]];
      const lower = [[0.5, -0.56], [0.36, -0.62], [0.2, -0.56], [0.06, -0.36]];
      const pts = (b: number[][], n = 20) => Array.from({ length: n + 1 }, (_, i) => bez(b, i / n));
      w.line([...pts(outer), ...pts(lower)], 0.3, WING_BLACK);
      // 尾状突起
      w.line([[0.52, -0.52], [0.56, -0.78]], 0.12, WING_BLACK);
      const hub: [number, number] = [0.2, -0.2];
      const edge = [...pts(outer, 4), ...pts(lower, 3)];
      edge.forEach((m, i) => {
        w.line([hub, m], 0.016, WING_BLACK);
        const n = edge[i + 1];
        if (!n) return;
        const cx = (m[0] + n[0]) / 2;
        const cy = (m[1] + n[1]) / 2;
        const ux = (hub[0] - cx) / Math.hypot(hub[0] - cx, hub[1] - cy);
        const uy = (hub[1] - cy) / Math.hypot(hub[0] - cx, hub[1] - cy);
        const rot = -Math.atan2(uy, ux);
        // ふちの 黄色い 三日月と、その 内がわの 青い 鱗粉
        w.dot(cx + ux * 0.035, cy + uy * 0.035, 0.016, 0.034, CREAM, rot);
        w.dot(cx + ux * 0.1, cy + uy * 0.1, 0.02, 0.036, '#4a78b8', rot);
      });
      w.line([[0, -0.06], [0.2, -0.2]], 0.02, WING_BLACK);
      w.line([[0.07, -0.08], [0.2, -0.2], [0.3, -0.07]], 0.016, WING_BLACK);
      // 肛角の だいだい色の 紋（黒い 芯）
      w.dot(0.13, -0.44, 0.05, 0.045, '#e0762a');
      w.dot(0.13, -0.455, 0.02, 0.018, WING_BLACK);
      const grd = g.createRadialGradient(w.X(0), w.Y(-0.1), 0, w.X(0), w.Y(-0.1), w.L(0.2));
      grd.addColorStop(0, 'rgba(23,19,15,0.9)');
      grd.addColorStop(1, 'rgba(23,19,15,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    }
    // 鱗粉の ざらつき
    const r = rng(701);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,250,220,0.07)' : 'rgba(0,0,0,0.07)';
      g.fillRect(r() * s, r() * s, 1.5, 1.5);
    }
  });
}

/**
 * モンシロチョウの はね（docs/visitors-research.md）。表は 白に、つけねの 灰色の 鱗粉、前ばねの 先の 灰黒色の 帯と
 * 2 つの 黒い 斑（メス）、後ろばねの 前の ふちの 小さな 黒い 斑。裏は 前ばねの 先と 後ろばねが うすい 黄色で、
 * 翅脈に そって 灰色の 鱗粉が 出る。box は 形の 外接矩形。
 */
export function pierisWing(which: 'fore' | 'hind', face: 'upper' | 'under', box: [number, number, number, number]) {
  return make(`pieris:${which}:${face}:${box.join(',')}`, 256, (g, s) => {
    const upper = face === 'upper';
    const w = wingPainter(g, s, box);
    g.fillStyle = upper ? '#f8f6ef' : which === 'hind' ? '#efe8b4' : '#f8f6ee';
    g.fillRect(0, 0, s, s);
    // 翅脈（つけねから 外へ）
    const tips: Array<[number, number]> =
      which === 'fore'
        ? [[0.93, 0.5], [0.97, 0.36], [0.92, 0.22], [0.84, 0.1], [0.74, 0.0], [0.62, -0.08], [0.45, -0.07]]
        : [[0.36, -0.1], [0.5, -0.2], [0.58, -0.32], [0.58, -0.44], [0.5, -0.54], [0.36, -0.58], [0.2, -0.5]];
    for (const t of tips) w.line([[0.02, which === 'fore' ? 0.0 : -0.06], [t[0] * 0.45, t[1] * 0.45 + (which === 'fore' ? 0.04 : -0.06)], t], 0.008, upper ? 'rgba(150,150,140,0.35)' : 'rgba(120,124,100,0.5)');
    if (!upper && which === 'hind') {
      // 裏の 後ろばね：翅脈に そった 灰色の 鱗粉
      for (const t of tips) w.line([[0.04, -0.08], t], 0.03, 'rgba(120,124,104,0.22)');
    }
    if (which === 'fore') {
      if (upper) {
        // 先の 灰黒色（前の ふちに そって 細く のびる）
        g.fillStyle = '#4a4844';
        g.beginPath();
        g.moveTo(w.X(0.58), w.Y(0.47));
        g.quadraticCurveTo(w.X(0.82), w.Y(0.53), w.X(0.95), w.Y(0.5));
        g.quadraticCurveTo(w.X(0.99), w.Y(0.36), w.X(0.95), w.Y(0.24));
        g.quadraticCurveTo(w.X(0.84), w.Y(0.36), w.X(0.58), w.Y(0.47));
        g.fill();
      } else {
        // 裏の 先は うすい 黄色
        g.fillStyle = 'rgba(236,226,160,0.9)';
        g.beginPath();
        g.moveTo(w.X(0.55), w.Y(0.5));
        g.quadraticCurveTo(w.X(0.95), w.Y(0.6), w.X(0.97), w.Y(0.3));
        g.quadraticCurveTo(w.X(0.85), w.Y(0.3), w.X(0.55), w.Y(0.5));
        g.fill();
      }
      // 2 つの 黒い 斑と、うしろの ふちの すじ
      const spot = upper ? '#2e2c2a' : 'rgba(80,80,74,0.8)';
      w.dot(0.62, 0.22, 0.045, 0.04, spot);
      w.dot(0.52, 0.04, 0.04, 0.035, spot);
      if (upper) w.line([[0.2, -0.05], [0.38, -0.07]], 0.03, 'rgba(60,58,54,0.7)');
    } else {
      // 後ろばねの 前の ふちの 小さな 斑（表）
      if (upper) w.dot(0.34, -0.06, 0.035, 0.025, '#3a3835');
    }
    // つけねの 灰色の 鱗粉
    const grd = g.createRadialGradient(w.X(0), w.Y(which === 'fore' ? 0 : -0.04), 0, w.X(0), w.Y(which === 'fore' ? 0 : -0.04), w.L(which === 'fore' ? 0.32 : 0.26));
    grd.addColorStop(0, upper ? 'rgba(70,70,66,0.85)' : 'rgba(110,112,96,0.6)');
    grd.addColorStop(1, 'rgba(70,70,66,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    // 鱗粉の ざらつき
    const r = rng(which === 'fore' ? 731 : 732);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,250,0.08)' : 'rgba(0,0,0,0.04)';
      g.fillRect(r() * s, r() * s, 1.5, 1.5);
    }
  });
}

/**
 * セミの はね（docs/visitors-research.md・docs/visitors-research-9.md）。翅脈は つけねから 先へ 何本も のび、先の ほうで
 * 横の 脈で つながって 小さな 室を つくる。アブラゼミは 茶色で すけず、こい 茶色の まだら。ミンミンゼミは すきとおり、
 * 前の ふちと つけねが みどり。box は 形の 外接矩形。
 */
export function cicadaWing(kind: 'abura' | 'minmin', which: 'fore' | 'hind', box: [number, number, number, number]) {
  return make(`cicada:${kind}:${which}:${box.join(',')}`, 256, (g, s) => {
    const abura = kind === 'abura';
    const w = wingPainter(g, s, box);
    if (abura) {
      g.fillStyle = which === 'fore' ? '#7a5532' : '#6a4a2c';
      g.fillRect(0, 0, s, s);
      // こい 茶色の まだら
      const r = rng(which === 'fore' ? 741 : 742);
      for (let i = 0; i < 26; i++) w.dot(0.25 + r() * 0.7, (r() - 0.5) * 0.24, 0.02 + r() * 0.05, 0.015 + r() * 0.03, `rgba(52,32,18,${0.25 + r() * 0.35})`, r() * 3);
      for (let i = 0; i < 14; i++) w.dot(0.3 + r() * 0.65, (r() - 0.5) * 0.2, 0.01 + r() * 0.02, 0.01 + r() * 0.015, 'rgba(170,130,80,0.35)', r() * 3);
    } else {
      g.clearRect(0, 0, s, s);
      g.fillStyle = 'rgba(214,232,222,0.18)';
      g.fillRect(0, 0, s, s);
    }
    const vein = abura ? 'rgba(40,24,12,0.95)' : 'rgba(40,70,48,0.95)';
    // 前の ふち（太い 脈）
    const costa: Array<[number, number]> = which === 'fore' ? [[0, 0.01], [0.3, 0.12], [0.6, 0.18], [0.9, 0.15]] : [[0, 0.0], [0.3, 0.08], [0.6, 0.1], [0.85, 0.06]];
    w.line(costa, 0.028, abura ? '#3a2614' : '#4f8a52');
    // つけねから 先へ のびる 脈
    const n = which === 'fore' ? 9 : 7;
    const tipX = which === 'fore' ? 0.95 : 0.85;
    const ends: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const ex = tipX - Math.abs(t - 0.35) * 0.35;
      const ey = (which === 'fore' ? 0.14 : 0.08) - t * (which === 'fore' ? 0.24 : 0.2);
      ends.push([ex, ey]);
      w.line([[0.02, 0], [0.35, ey * 0.35], [ex * 0.7, ey * 0.85], [ex, ey]], 0.008, vein);
    }
    // 先の ほうの 横の 脈（室を つくる）
    for (const k of [0.55, 0.72]) w.line(ends.map(([x, y]) => [x * k + 0.12, y * (0.75 + k * 0.25)] as [number, number]), 0.007, vein);
    // ふちの 細い 脈
    w.line(ends, 0.006, vein);
    // つけねは こく（みどり／黒っぽい）
    const grd = g.createRadialGradient(w.X(0), w.Y(0), 0, w.X(0), w.Y(0), w.L(0.22));
    grd.addColorStop(0, abura ? 'rgba(30,20,12,0.9)' : 'rgba(70,120,80,0.8)');
    grd.addColorStop(1, abura ? 'rgba(30,20,12,0)' : 'rgba(70,120,80,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
}

/** ガの はね（カイコ）：白い 鱗粉に、うすい 茶色の 翅脈と 帯。box は 形の 外接矩形 */
export function mothWing(box: [number, number, number, number], lunule?: [number, number]) {
  return make(`moth:${box.join(',')}:${lunule?.join(',') ?? ''}`, 256, (g, s) => {
    g.fillStyle = '#f4f0e6';
    g.fillRect(0, 0, s, s);
    const w = wingPainter(g, s, box);
    const span = box[2] - box[0];
    for (let i = 0; i < 9; i++) {
      const a = -1.25 + i * 0.2;
      w.line([[0, 0], [Math.cos(a) * span * 1.2, Math.sin(a) * span * 1.2]], span * 0.012, 'rgba(150,130,100,0.55)');
    }
    for (const k of [0.45, 0.7]) {
      const arc: Array<[number, number]> = Array.from({ length: 13 }, (_, i) => {
        const a = -1.4 + i * 0.16;
        return [Math.cos(a) * span * k, Math.sin(a) * span * k];
      });
      w.line(arc, span * 0.035, 'rgba(170,150,120,0.35)');
    }
    // 中室の 三日月の 紋（カイコガの 前ばね）
    if (lunule) {
      w.dot(lunule[0], lunule[1], span * 0.05, span * 0.025, 'rgba(150,120,90,0.5)', -0.5);
      w.dot(lunule[0] + span * 0.012, lunule[1] + span * 0.008, span * 0.04, span * 0.02, 'rgba(244,240,230,0.9)', -0.5);
    }
    const r = rng(711);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(${200 + r() * 55},${195 + r() * 55},${180 + r() * 50},0.25)`;
      g.fillRect(r() * s, r() * s, 1, 3);
    }
  });
}

/** 体に そった たての 帯（ロフトの 全周 UV：u = 0 が 腹の まん中、0.5 が 背の まん中） */
export function bandTexture(key: string, base: string, bands: Array<[number, number, string]>) {
  return make(`band:${key}`, 128, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (const [u, w, color] of bands) {
      g.fillStyle = color;
      g.fillRect((u - w / 2) * s, 0, w * s, s);
    }
  });
}

/** 樹皮の 凹凸：たてに 走る 深い われめ と、ざらざら */
export function barkNormal(strength = 3) {
  return normalFromHeight(`bark:${strength}`, 256, [1, 1], (h, s) => {
    const n = fbm(501);
    const f = valueNoise(502, 48);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const v = y / s;
        const ridge = Math.abs(Math.sin(u * Math.PI * 10 + n(u, v) * 6));
        h[y * s + x] = ridge ** 0.6 * 0.9 + f(u, v) * 0.3;
      }
  }, strength);
}

/** さらさらの すな（アリジゴク）：明るい 灰茶色に 細かい 粒 */
export function sandTexture() {
  return make('sand', 256, (g, s) => {
    const r = rng(41);
    const n = fbm(41);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const v = n(x / s, y / s) * 0.6 + r() * 0.4;
        const i = (y * s + x) * 4;
        img.data[i] = 176 + v * 44;
        img.data[i + 1] = 156 + v * 40;
        img.data[i + 2] = 124 + v * 34;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 500; i++) {
      const c = r() < 0.5 ? 90 + r() * 50 : 210 + r() * 40;
      g.fillStyle = `rgba(${c},${c * 0.93},${c * 0.82},0.7)`;
      g.fillRect(r() * s, r() * s, 1 + r(), 1 + r());
    }
  }, { repeat: 3 });
}

/** 水そうの 底の 小石（ゲンゴロウ） */
export function gravelTexture() {
  return make('gravel', 256, (g, s) => {
    const r = rng(53);
    g.fillStyle = '#6d6455';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {
      const c = 70 + r() * 110;
      const tint = r();
      g.fillStyle = `rgb(${c + tint * 20},${c * 0.95 + tint * 10},${c * 0.85})`;
      g.beginPath();
      g.ellipse(r() * s, r() * s, 2 + r() * 5, 1.5 + r() * 4, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // 小石の かげ
    g.fillStyle = 'rgba(20,16,12,0.25)';
    for (let i = 0; i < 200; i++) g.fillRect(r() * s, r() * s, 2, 1);
  }, { repeat: 3 });
}

/**
 * オオムラサキの はね。こげ茶の 地に 白い 斑と 黄色い 斑、後ろばねの 内がわに 赤い 斑。
 * オスは 前ばねと 後ろばねの 付け根がわが 青むらさきに 光る（構造色。メスには ない）。
 */
export function oomurasakiWing(which: 'fore' | 'hind', male: boolean) {
  return make(`oomurasaki:${which}:${male ? 'm' : 'f'}`, 256, (g, s) => {
    g.fillStyle = male ? '#2b2018' : '#3d2e22';
    g.fillRect(0, 0, s, s);
    if (male) {
      // 付け根がわの むらさき（u = 付け根から 外へ）
      const grad = g.createLinearGradient(0, 0, s * (which === 'fore' ? 0.6 : 0.3), 0);
      grad.addColorStop(0, '#3e2a86');
      grad.addColorStop(0.6, '#4a32a0');
      grad.addColorStop(1, 'rgba(43,32,24,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, s * 0.6, s);
    }
    const spot = (x: number, y: number, rx: number, ry: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x * s, y * s, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    };
    if (which === 'fore') {
      // 白い 斑（中ほどに ならぶ）と 外がわの 黄色い 斑
      [
        [0.5, 0.25],
        [0.58, 0.4],
        [0.62, 0.55],
        [0.45, 0.6],
        [0.7, 0.18],
      ].forEach(([x, y]) => spot(x!, y!, 9, 7, '#efe9d8'));
      for (let i = 0; i < 6; i++) spot(0.86, 0.12 + i * 0.14, 6, 5, '#e2c35a');
    } else {
      [
        [0.4, 0.3],
        [0.5, 0.45],
        [0.42, 0.6],
      ].forEach(([x, y]) => spot(x!, y!, 10, 8, '#efe9d8'));
      for (let i = 0; i < 6; i++) spot(0.8, 0.12 + i * 0.14, 7, 6, '#e2c35a');
      // 後ろばねの 内がわ（しりの ほう）の 赤い 斑
      spot(0.62, 0.9, 9, 7, '#c8402e');
    }
    // 翅脈
    g.strokeStyle = 'rgba(15,10,8,0.55)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(0, s * (0.1 + i * 0.1));
      g.lineTo(s, s * (0.02 + i * 0.13));
      g.stroke();
    }
  });
}
