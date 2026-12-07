import { useFrame } from '@react-three/fiber';
import { createContext, memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Terrain, Venue } from '../../data/race';
import { HILL_HEIGHT, LOG_HEIGHT, LOG_RAMP, SEGMENT, type Course } from '../../sim/race';
import type { SkyLook } from '../../state/env';
import { bladeGeometry, leafGeometry } from '../../three/Diorama';
import { useTier } from '../../three/QualityManager';
import { GEO, mat, sharedGeo } from '../../three/materials';
import { rng } from '../../three/rng';
import { barkNormal, barkTexture, fbm, grainBump, grassTexture, gravelTexture, heightNormal, leafLitterTexture, leafTexture, soilTexture, valueNoise } from '../../three/textures';
import { fbm2, GROUND_HALF, STREAM_HALF, TRACK_HALF } from './ground';

/**
 * むしレースの 景色（地形の 小物と 会場）。どれも 外部の 画像を 使わず、形と Canvas の もようで つくる。
 * - 小物は InstancedMesh（`Instances`）で まとめて 描く。外接球を 計って 画面の 外は 描かない。
 * - `WarmContext` が true の ときは 1 こずつ だけ 置く（ほかの 会場・地形の シェーダを 先に 用意する ため）。
 */

export const WarmContext = createContext(false);
const useCount = (n: number) => (useContext(WarmContext) ? Math.min(1, n) : n);

/* ───────────── しくみ ───────────── */

export interface Item {
  p: [number, number, number];
  r?: [number, number, number];
  s: [number, number, number] | number;
  c?: THREE.ColorRepresentation;
}

export function Instances({ geometry, material, items, cast = false, receive = true }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Item[]; cast?: boolean; receive?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      p.set(...it.p);
      e.set(...(it.r ?? [0, 0, 0]));
      q.setFromEuler(e);
      if (typeof it.s === 'number') s.setScalar(it.s);
      else s.set(...it.s);
      mesh.setMatrixAt(i, m.compose(p, q, s));
      if (it.c !== undefined) mesh.setColorAt(i, c.set(it.c));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return <instancedMesh key={items.length} ref={ref} args={[geometry, material, items.length]} castShadow={cast} receiveShadow={receive} />;
}

/** 部品ごとに 色を つけて 1 つの ジオメトリに まとめる（頂点色） */
function colored(key: string, build: () => Array<[THREE.BufferGeometry, THREE.ColorRepresentation]>): THREE.BufferGeometry {
  return sharedGeo(`race:${key}`, () => {
    const c = new THREE.Color();
    const parts = build().map(([g0, col]) => {
      const g = g0.index ? g0.toNonIndexed() : g0;
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      c.set(col);
      const n = g.attributes.position!.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return g;
    });
    return mergeGeometries(parts)!;
  });
}

const vcol = (o: { roughness?: number; side?: THREE.Side } = {}) =>
  sharedMat(`vcol:${o.roughness ?? 0.8}:${o.side ?? 0}`, () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.roughness ?? 0.8, side: o.side ?? THREE.FrontSide }));

const mats = new Map<string, THREE.Material>();
function sharedMat<T extends THREE.Material>(key: string, make: () => T): T {
  let m = mats.get(key);
  if (!m) {
    m = make();
    mats.set(key, m);
  }
  return m as T;
}

/* ───────────── 形 ───────────── */

/** 花びら 1 まい（つけねが 細く 先が まるい。+X へ のび、すこし 上へ そる） */
function petal(len: number, wide: number, cup: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(len * 0.3, wide, len * 0.9, wide, len, 0);
  s.bezierCurveTo(len * 0.9, -wide, len * 0.3, -wide, 0, 0);
  const g = new THREE.ShapeGeometry(s, 4);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setY(i, (x / len) ** 2 * cup * len);
  }
  g.computeVertexNormals();
  return g;
}

/** 花（半径 およそ 1・上向き）。デイジー・コスモス・タンポポ */
export function flowerGeo(kind: 'daisy' | 'cosmos' | 'dandelion'): THREE.BufferGeometry {
  return colored(`flower:${kind}`, () => {
    const out: Array<[THREE.BufferGeometry, THREE.ColorRepresentation]> = [];
    const n = kind === 'daisy' ? 14 : kind === 'cosmos' ? 8 : 22;
    const col = kind === 'daisy' ? '#fbf8f0' : kind === 'cosmos' ? '#f08cb8' : '#ffd23a';
    for (let k = 0; k < n; k++) {
      const g = kind === 'cosmos' ? petal(1, 0.36, 0.25) : kind === 'daisy' ? petal(1, 0.12, 0.3) : petal(0.8 + (k % 2) * 0.2, 0.09, 0.9);
      g.rotateY((k / n) * Math.PI * 2 + (kind === 'dandelion' ? (k % 2) * 0.15 : 0));
      if (kind === 'dandelion' && k % 2) g.scale(0.75, 1.6, 0.75);
      out.push([g, col]);
    }
    const center = new THREE.SphereGeometry(kind === 'dandelion' ? 0.25 : 0.24, 10, 6);
    center.scale(1, 0.5, 1);
    out.push([center, kind === 'cosmos' ? '#f2c230' : kind === 'daisy' ? '#f0b520' : '#f0b000']);
    return out;
  });
}

/** 木の 葉の かたまり（でこぼこの 球。下がわは 暗い） */
export function foliageGeo(): THREE.BufferGeometry {
  return sharedGeo('race:foliage', () => {
    // 頂点を つないで から ゆがめる（面ごとに かくばらない）
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3));
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const n = fbm2(12, 3);
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
      const k = 0.78 + n(v.x * 2.2 + 5, v.y * 2.2 + v.z * 1.7) * 0.5 + Math.abs(Math.sin(v.x * 9) * Math.sin(v.z * 8 + v.y * 6)) * 0.08;
      p.setXYZ(i, v.x * k, v.y * k * 0.85, v.z * k);
      const shade = 0.55 + (v.y * 0.5 + 0.5) * 0.45;
      col.set([shade, shade, shade], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** 小石（低い ポリゴンの 石。半径 1） */
export function stoneGeo(): THREE.BufferGeometry {
  return sharedGeo('race:stone', () => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2));
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const k = 1 + 0.12 * Math.sin(x * 2.3 + 1) * Math.sin(z * 2.9) + 0.08 * Math.sin(y * 4.1 + x * 3.3);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** シダ（葉の 帯を 放射状に。半径 1） */
function fernGeo(): THREE.BufferGeometry {
  return colored('fern', () => {
    const out: Array<[THREE.BufferGeometry, THREE.ColorRepresentation]> = [];
    for (let k = 0; k < 7; k++) {
      // 1 まいの 葉：小葉が ならぶ 細長い 形
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      const N = 9;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const w = 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (i % 2 ? 1 : 0.55);
        s.lineTo(t, w);
      }
      for (let i = N; i >= 0; i--) {
        const t = i / N;
        const w = 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (i % 2 ? 1 : 0.55);
        s.lineTo(t, -w);
      }
      const g = new THREE.ShapeGeometry(s, 1);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        p.setY(i, Math.sin(x * 2.4) * 0.55 - x * x * 0.25);
      }
      g.rotateY((k / 7) * Math.PI * 2 + 0.3);
      out.push([g, k % 2 ? '#4f7f2e' : '#5d8f34']);
    }
    return out;
  });
}

/** きのこ（高さ 1） */
function mushroomGeo(): THREE.BufferGeometry {
  return colored('mushroom', () => {
    const stem = new THREE.CylinderGeometry(0.14, 0.2, 0.7, 8);
    stem.translate(0, 0.35, 0);
    const cap = new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.scale(1, 0.7, 1);
    cap.translate(0, 0.62, 0);
    const gill = new THREE.CircleGeometry(0.42, 14);
    gill.rotateX(Math.PI / 2);
    gill.translate(0, 0.62, 0);
    return [
      [stem, '#efe6d2'],
      [cap, '#b8642e'],
      [gill, '#e8d9bc'],
    ];
  });
}

/** キャベツ（まるい 玉と ひらいた 外の 葉。半径 1） */
function cabbageGeo(): THREE.BufferGeometry {
  return colored('cabbage', () => {
    const out: Array<[THREE.BufferGeometry, THREE.ColorRepresentation]> = [];
    const head = new THREE.SphereGeometry(0.5, 14, 10);
    head.translate(0, 0.42, 0);
    out.push([head, '#b9d98a']);
    for (let k = 0; k < 7; k++) {
      const g = petal(1, 0.5, -0.35);
      g.rotateZ(0.5);
      g.translate(0, 0.08, 0);
      g.rotateY((k / 7) * Math.PI * 2);
      out.push([g, k % 2 ? '#6f9e45' : '#80ad52']);
    }
    return out;
  });
}

/** ねぎ・草の 束のような たて長の 葉（ガマ・アシ） */
function cattailGeo(): THREE.BufferGeometry {
  return colored('cattail', () => {
    const stalk = new THREE.CylinderGeometry(0.012, 0.018, 1, 5);
    stalk.translate(0, 0.5, 0);
    const head = new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8);
    head.translate(0, 0.86, 0);
    return [
      [stalk, '#6f8c3a'],
      [head, '#6b4426'],
    ];
  });
}

/** 雲（やわらかい まるの かさなり） */
function cloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  const r = rng(3);
  for (let i = 0; i < 26; i++) {
    const x = 40 + r() * 176;
    const y = 50 + r() * 40 - Math.abs(x - 128) * 0.15;
    const rad = 18 + r() * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 木もれ日（明るい まだら） */
function dappleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const r = rng(8);
  for (let i = 0; i < 46; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const rad = 6 + r() * 22;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,236,170,0.9)');
    grd.addColorStop(0.6, 'rgba(255,230,160,0.35)');
    grd.addColorStop(1, 'rgba(255,230,160,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, rad * 1.4, rad, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 光の すじ（上が 明るく 下へ 消える） */
function shaftTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, 'rgba(255,240,190,0.55)');
  grd.addColorStop(1, 'rgba(255,240,190,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 128);
  const side = g.createLinearGradient(0, 0, 32, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.5, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = side;
  g.fillRect(0, 0, 32, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** さざなみ（水の 法線。くり返す） */
export function rippleNormal(): THREE.Texture {
  return heightNormal('race-ripple', 128, (h, s) => {
    const a = fbm(812);
    const b = valueNoise(813, 16);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) h[y * s + x] = a(x / s, y / s) * 0.8 + b(x / s, y / s) * 0.3;
  }, 2.2);
}

/* ───────────── 材質 ───────────── */

const M = {
  grassBlade: () => mat('#ffffff', { roughness: 0.7, side: THREE.DoubleSide }),
  stone: () => mat('#ffffff', { roughness: 0.82, bumpMap: grainBump(17, 32), bumpScale: 1.2 }),
  wetStone: () => mat('#ffffff', { roughness: 0.3, bumpMap: grainBump(17, 32), bumpScale: 1.2 }),
  bark: () => mat('#ffffff', { map: barkTexture(), normalMap: barkNormal(), roughness: 0.92 }),
  foliage: () => sharedMat('foliage', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, normalMap: barkNormal(1.2) })),
  leaf: () => mat('#ffffff', { map: leafTexture('#e8dcc4'), roughness: 0.75, side: THREE.DoubleSide }),
  greenLeaf: () => mat('#ffffff', { map: leafTexture('#5f8f34'), roughness: 0.6, side: THREE.DoubleSide }),
  stem: () => mat('#5a8f34', { roughness: 0.7 }),
  water: () => mat('#3a7a9c', { opacity: 0.8, roughness: 0.05, metalness: 0.1, normalMap: rippleNormal(), normalScale: 0.35, envMapIntensity: 1.6 }),
  wood: () => mat('#9a7a58', { roughness: 0.85, bumpMap: grainBump(23, 64), bumpScale: 1.5 }),
};

/* ───────────── 地形の 小物（地形の まん中が 原点、x は −2..2） ───────────── */

const GRASS = ['#5f8f2f', '#6e9c36', '#7aa83e', '#557f29', '#8bb04a'];
const DRY_GRASS = ['#8b9a4a', '#a3a457', '#7f8c3f', '#b4a865'];
const AUTUMN = ['#c46a2a', '#d4a13c', '#9a5a2c', '#b8432a', '#c98a3a', '#8a6a30'];
const PEBBLES = ['#b9b0a4', '#a39a8e', '#cfc6ba', '#8e857a', '#9a8c7a'];

function scatterIn(seed: number, n: number, rect: [number, number, number, number], make: (x: number, z: number, r: () => number) => Item | null): Item[] {
  const r = rng(seed);
  const out: Item[] = [];
  for (let i = 0; i < n * 3 && out.length < n; i++) {
    const x = rect[0] + r() * (rect[1] - rect[0]);
    const z = rect[2] + r() * (rect[3] - rect[2]);
    const it = make(x, z, r);
    if (it) out.push(it);
  }
  return out;
}

const blade = (x: number, z: number, r: () => number, h: [number, number], colors: string[], y = 0): Item => {
  const k = h[0] + r() * (h[1] - h[0]);
  return { p: [x, y, z], r: [(r() - 0.5) * 0.6, r() * Math.PI * 2, (r() - 0.5) * 0.6], s: [k, k, k], c: colors[Math.floor(r() * colors.length)]! };
};

/** くさむら：草の たば（レーンの 上は すこし ひくい） */
function GrassProps({ seed }: { seed: number }) {
  const tier = useTier();
  const n = useCount(tier === 'high' ? 620 : tier === 'mid' ? 380 : 200);
  const clover = useCount(40);
  const items = useMemo(
    () =>
      scatterIn(seed, n, [-2, 2, -GROUND_HALF - 0.2, GROUND_HALF + 0.2], (x, z, r) => {
        // たばに なるよう、ゆらぎの 高い ところに あつめる
        const tuft = Math.sin(x * 5.3 + seed) * Math.sin(z * 6.1 - seed) > -0.2 || r() < 0.3;
        return tuft ? blade(x, z, r, [0.2, 0.42], GRASS) : null;
      }),
    [seed, n],
  );
  const leaves = useMemo(
    () =>
      scatterIn(seed + 1, clover, [-1.9, 1.9, -TRACK_HALF, TRACK_HALF], (x, z, r) => ({
        p: [x, 0.012, z],
        r: [0, r() * 6.3, 0],
        s: 0.05 + r() * 0.04,
        c: r() < 0.5 ? '#6fa043' : '#5d8f36',
      })),
    [seed, clover],
  );
  return (
    <>
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={items} />
      <Instances geometry={leafGeometry()} material={M.greenLeaf()} items={leaves} />
    </>
  );
}

/** はなばたけ：3 しゅるいの 花と 草 */
function FlowerProps({ seed }: { seed: number }) {
  const n = useCount(26);
  const sets = useMemo(() => {
    const kinds = ['daisy', 'cosmos', 'dandelion'] as const;
    return kinds.map((kind, ki) => {
      const heads: Item[] = [];
      const stems: Item[] = [];
      const r = rng(seed * 7 + ki);
      for (let i = 0; i < n; i++) {
        // レーンの さかいめ と ふちに 多く（虫の 通り道は すこし あける）
        const lane = [-1.65, -1.4, -0.7, 0, 0.7, 1.4, 1.65][Math.floor(r() * 7)]!;
        const x = -1.9 + r() * 3.8;
        const z = lane + (r() - 0.5) * 0.26;
        const h = kind === 'dandelion' ? 0.14 + r() * 0.1 : 0.26 + r() * 0.22;
        const tilt: [number, number, number] = [(r() - 0.5) * 0.4, r() * 6.3, (r() - 0.5) * 0.4];
        stems.push({ p: [x, h / 2, z], s: [0.008, h, 0.008] });
        heads.push({ p: [x, h, z], r: tilt, s: kind === 'cosmos' ? 0.075 : kind === 'daisy' ? 0.06 : 0.05 });
      }
      return { kind, heads, stems };
    });
  }, [seed, n]);
  const grass = useCount(260);
  const blades = useMemo(() => scatterIn(seed + 3, grass, [-2, 2, -GROUND_HALF, GROUND_HALF], (x, z, r) => blade(x, z, r, [0.14, 0.3], GRASS)), [seed, grass]);
  const leafs = useMemo(
    () =>
      sets.flatMap((s) => s.stems.slice(0, 14)).map((st, i) => ({
        p: [st.p[0], 0.012, st.p[2]] as [number, number, number],
        r: [0, i * 2.1, 0] as [number, number, number],
        s: 0.07,
        c: '#6f9a44',
      })),
    [sets],
  );
  return (
    <>
      {sets.map((s) => (
        <group key={s.kind}>
          <Instances geometry={flowerGeo(s.kind)} material={vcol({ roughness: 0.6, side: THREE.DoubleSide })} items={s.heads} cast />
          <Instances geometry={GEO.cylinder()} material={M.stem()} items={s.stems} />
        </group>
      ))}
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={blades} />
      <Instances geometry={leafGeometry()} material={M.greenLeaf()} items={leafs} />
    </>
  );
}

/** すなの みち：小石と かれ草 */
function SandProps({ seed }: { seed: number }) {
  const n = useCount(30);
  const stones = useMemo(
    () =>
      scatterIn(seed, n, [-1.9, 1.9, -GROUND_HALF, GROUND_HALF], (x, z, r) => {
        const big = Math.abs(z) > TRACK_HALF - 0.05;
        const k = big ? 0.05 + r() * 0.06 : 0.018 + r() * 0.02;
        return { p: [x, k * 0.2, z], r: [r(), r() * 6, r()], s: [k * 1.3, k * 0.6, k], c: PEBBLES[Math.floor(r() * PEBBLES.length)] };
      }),
    [seed, n],
  );
  const dry = useCount(60);
  const tufts = useMemo(() => scatterIn(seed + 1, dry, [-2, 2, -GROUND_HALF - 0.2, GROUND_HALF + 0.2], (x, z, r) => (Math.abs(z) > TRACK_HALF - 0.1 ? blade(x, z, r, [0.12, 0.26], DRY_GRASS) : null)), [seed, dry]);
  return (
    <>
      <Instances geometry={stoneGeo()} material={M.stone()} items={stones} cast />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={tufts} />
    </>
  );
}

/** みずたまり：水の 板（形は 地面と 同じ）、はすの 葉、ふちの ガマ */
function WaterProps({ seed, puddle }: { seed: number; puddle?: THREE.Texture }) {
  const water = useMemo(() => {
    const m = (M.water() as THREE.MeshStandardMaterial).clone();
    m.alphaMap = puddle ?? null;
    m.transparent = true;
    m.depthWrite = false;
    return m;
  }, [puddle]);
  useEffect(() => () => water.dispose(), [water]);
  const plane = useMemo(() => {
    const g = new THREE.PlaneGeometry(4, GROUND_HALF * 2, 1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => plane.dispose(), [plane]);
  const n = useCount(8);
  const pads = useMemo(
    () =>
      scatterIn(seed, n, [-1.3, 1.3, -TRACK_HALF + 0.1, TRACK_HALF - 0.1], (x, z, r) =>
        [-0.7, 0, 0.7].some((b) => Math.abs(z - b) < 0.12) ? { p: [x, 0.036, z], r: [0, r() * 6.3, 0], s: 0.14 + r() * 0.1, c: '#ffffff' } : null,
      ),
    [seed, n],
  );
  const reedN = useCount(36);
  const reeds = useMemo(
    () =>
      scatterIn(seed + 2, reedN, [-1.6, 1.6, -GROUND_HALF - 0.4, GROUND_HALF + 0.4], (x, z, r) =>
        Math.abs(z) > TRACK_HALF + 0.05 ? { p: [x, 0, z], r: [(r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2], s: 0.45 + r() * 0.35 } : null,
      ),
    [seed, reedN],
  );
  const bladeN = useCount(90);
  const blades = useMemo(() => scatterIn(seed + 3, bladeN, [-1.9, 1.9, -GROUND_HALF - 0.3, GROUND_HALF + 0.3], (x, z, r) => (Math.abs(z) > TRACK_HALF ? blade(x, z, r, [0.35, 0.65], GRASS) : null)), [seed, bladeN]);
  return (
    <>
      <mesh geometry={plane} material={water} position={[0, 0.03, 0]} renderOrder={1} />
      <Instances geometry={leafGeometry()} material={M.greenLeaf()} items={pads} />
      <Instances geometry={cattailGeo()} material={vcol({ roughness: 0.8 })} items={reeds} cast />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={blades} />
    </>
  );
}

/** のぼりざか：ふちが 草地へ なだらかに 下りる おか */
function HillProps({ seed }: { seed: number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(4.6, 5.6, 46, 28);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = fbm2(seed, 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const u = Math.min(1, Math.max(0, (x + 2) / 4));
      const side = 1 - Math.min(1, Math.max(0, (Math.abs(z) - 1.6) / 1.2)) ** 2;
      // 坂の 前後は 地面へ もぐらせる（すきまが 見えない）
      const h = HILL_HEIGHT * Math.sin(Math.PI * u) * Math.max(0, side) + (n(x * 1.5, z * 1.5) - 0.5) * 0.05 * Math.sin(Math.PI * u) - (u <= 0 || u >= 1 ? 0.03 : 0);
      p.setY(i, h + 0.004);
    }
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.3, uv.getY(i) * 2.8);
    g.computeVertexNormals();
    return g;
  }, [seed]);
  useEffect(() => () => geo.dispose(), [geo]);
  const ground = useMemo(() => mat('#a6b874', { map: grassTexture(), roughness: 0.95, bumpMap: grainBump(70, 96), bumpScale: 2 }), []);
  const height = (x: number, z: number) => {
    const u = Math.min(1, Math.max(0, (x + 2) / 4));
    const side = 1 - Math.min(1, Math.max(0, (Math.abs(z) - 1.6) / 1.2)) ** 2;
    return HILL_HEIGHT * Math.sin(Math.PI * u) * Math.max(0, side);
  };
  const n = useCount(260);
  const blades = useMemo(() => scatterIn(seed + 1, n, [-1.9, 1.9, -2.6, 2.6], (x, z, r) => (Math.abs(z) > 0.95 || r() < 0.35 ? blade(x, z, r, [0.14, 0.32], GRASS, height(x, z) - 0.01) : null)), [seed, n]);
  const sn = useCount(6);
  const stones = useMemo(
    () =>
      scatterIn(seed + 2, sn, [-1.5, 1.5, -2.4, 2.4], (x, z, r) =>
        Math.abs(z) > TRACK_HALF + 0.1 ? { p: [x, height(x, z), z], r: [r(), r() * 6, r()], s: [0.12 + r() * 0.1, 0.07 + r() * 0.05, 0.1 + r() * 0.08], c: PEBBLES[Math.floor(r() * 4)] } : null,
      ),
    [seed, sn],
  );
  return (
    <>
      <mesh geometry={geo} material={ground} castShadow receiveShadow />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={blades} />
      <Instances geometry={stoneGeo()} material={M.stone()} items={stones} cast />
    </>
  );
}

/** おちば：ちった 葉・どんぐり・小枝 */
function LeavesProps({ seed }: { seed: number }) {
  const n = useCount(150);
  const leaves = useMemo(
    () =>
      scatterIn(seed, n, [-2, 2, -GROUND_HALF - 0.1, GROUND_HALF + 0.1], (x, z, r) => ({
        p: [x, 0.008 + r() * 0.03, z],
        r: [(r() - 0.5) * 0.7, r() * 6.3, (r() - 0.5) * 0.7],
        s: 0.07 + r() * 0.07,
        c: AUTUMN[Math.floor(r() * AUTUMN.length)],
      })),
    [seed, n],
  );
  const an = useCount(8);
  const acorns = useMemo(
    () => scatterIn(seed + 1, an, [-1.8, 1.8, -TRACK_HALF, TRACK_HALF], (x, z, r) => ({ p: [x, 0.02, z], r: [Math.PI / 2, r() * 6, 0], s: [0.022, 0.022, 0.03], c: '#a5713f' })),
    [seed, an],
  );
  const tn = useCount(6);
  const twigs = useMemo(
    () =>
      scatterIn(seed + 2, tn, [-1.8, 1.8, -GROUND_HALF, GROUND_HALF], (x, z, r) => ({ p: [x, 0.012, z], r: [0, r() * 6.3, Math.PI / 2], s: [0.01, 0.25 + r() * 0.3, 0.01], c: '#6b4a2e' })),
    [seed, tn],
  );
  return (
    <>
      <Instances geometry={leafGeometry()} material={M.leaf()} items={leaves} cast />
      <Instances geometry={GEO.sphereLo()} material={mat('#ffffff', { roughness: 0.45 })} items={acorns} />
      <Instances geometry={GEO.cylinder()} material={M.bark()} items={twigs} />
    </>
  );
}

/** どろんこ：ぬれた 小石と ふちの 草 */
function MudProps({ seed }: { seed: number }) {
  const n = useCount(14);
  const stones = useMemo(
    () => scatterIn(seed, n, [-1.9, 1.9, -GROUND_HALF, GROUND_HALF], (x, z, r) => ({ p: [x, 0, z], r: [r(), r() * 6, r()], s: [0.03 + r() * 0.03, 0.018, 0.03], c: '#8a7a68' })),
    [seed, n],
  );
  const bn = useCount(70);
  const blades = useMemo(() => scatterIn(seed + 1, bn, [-2, 2, -GROUND_HALF - 0.3, GROUND_HALF + 0.3], (x, z, r) => (Math.abs(z) > TRACK_HALF ? blade(x, z, r, [0.16, 0.34], GRASS) : null)), [seed, bn]);
  return (
    <>
      <Instances geometry={stoneGeo()} material={M.wetStone()} items={stones} />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={blades} />
    </>
  );
}

/** いしころ：大小の 丸い 石（ふちは 大きく、レーンの 上は 低く） */
function RocksProps({ seed }: { seed: number }) {
  const n = useCount(90);
  const stones = useMemo(
    () =>
      scatterIn(seed, n, [-1.95, 1.95, -GROUND_HALF - 0.2, GROUND_HALF + 0.2], (x, z, r) => {
        const edge = Math.abs(z) > TRACK_HALF;
        const k = edge ? 0.07 + r() * 0.12 : 0.03 + r() * 0.04;
        return { p: [x, k * 0.15, z], r: [r() * 0.5, r() * 6.3, r() * 0.5], s: [k * (1 + r() * 0.4), k * (0.45 + r() * 0.2), k], c: PEBBLES[Math.floor(r() * PEBBLES.length)] };
      }),
    [seed, n],
  );
  const bn = useCount(50);
  const blades = useMemo(() => scatterIn(seed + 1, bn, [-2, 2, -GROUND_HALF - 0.3, GROUND_HALF + 0.3], (x, z, r) => (Math.abs(z) > TRACK_HALF - 0.2 ? blade(x, z, r, [0.12, 0.3], GRASS) : null)), [seed, bn]);
  return (
    <>
      <Instances geometry={stoneGeo()} material={M.stone()} items={stones} cast />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={blades} />
    </>
  );
}

/** まるたばし：レーンごとの 丸太と、ふちの 草（小川は `Streams` が 横切って 描く） */
function LogProps({ seed }: { seed: number }) {
  const logs = useMemo<Item[]>(
    () =>
      [-1.05, -0.35, 0.35, 1.05].map((z, i) => ({
        p: [0, LOG_HEIGHT - 0.075, z],
        r: [i * 0.7, 0, Math.PI / 2],
        // 岸の 上で のぼりはじめる 所（`groundAt` の LOG_RAMP）から 反対の 岸まで
        s: [0.075, SEGMENT - LOG_RAMP * 2, 0.075],
      })),
    [],
  );
  const bn = useCount(80);
  const blades = useMemo(
    () => scatterIn(seed, bn, [-2, 2, -GROUND_HALF - 0.3, GROUND_HALF + 0.3], (x, z, r) => (Math.abs(x) > STREAM_HALF + 0.05 && (Math.abs(z) > 0.2 || r() < 0.3) ? blade(x, z, r, [0.16, 0.4], GRASS) : null)),
    [seed, bn],
  );
  return (
    <>
      <Instances geometry={GEO.bark()} material={M.bark()} items={logs} cast />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={blades} />
    </>
  );
}

const PROPS: Record<Terrain, ((p: { seed: number; puddle?: THREE.Texture }) => ReactNode) | null> = {
  path: null,
  grass: GrassProps,
  water: WaterProps,
  sand: SandProps,
  hill: HillProps,
  flowers: FlowerProps,
  leaves: LeavesProps,
  mud: MudProps,
  rocks: RocksProps,
  log: LogProps,
};

export function TerrainProps({ terrain, seed, puddle }: { terrain: Terrain; seed: number; puddle?: THREE.Texture }) {
  const P = PROPS[terrain];
  return P ? <P seed={seed} puddle={puddle} /> : null;
}

export const PROP_TERRAINS = (Object.keys(PROPS) as Terrain[]).filter((t) => PROPS[t]);

/* ───────────── 小川（まるたばしの 下。原っぱを 横切る） ───────────── */

/** 小川の 水面の 高さ */
export const STREAM_WATER = -0.12;

/** 小川の 底（岸が なだらかに 下がる みぞ）と 流れる 水。x は 小川の まん中 */
export function Stream({ x, depth = 26, z0 = -2 }: { x: number; depth?: number; z0?: number }) {
  const bed = useMemo(() => {
    const g = new THREE.PlaneGeometry(STREAM_HALF * 2 + 0.6, depth, 16, 40);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = fbm2(41, 3);
    for (let i = 0; i < p.count; i++) {
      const xx = Math.abs(p.getX(i));
      const t = Math.min(1, Math.max(0, (xx - (STREAM_HALF - 0.5)) / 0.6));
      // 岸の 外がわは 地面の 下に しずめる（地面から はみ出さない）
      p.setY(i, -0.32 * (1 - t) + (n(p.getX(i) * 2, p.getZ(i) * 2) - 0.5) * 0.06 - 0.05);
    }
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * depth * 0.5);
    g.computeVertexNormals();
    return g;
  }, [depth]);
  useEffect(() => () => bed.dispose(), [bed]);
  const bedMat = useMemo(() => mat('#9a8a74', { map: gravelTexture(), roughness: 0.5 }), []);
  const water = useMemo(() => {
    const m = (M.water() as THREE.MeshStandardMaterial).clone();
    m.color.set('#4d8fa6');
    m.opacity = 0.72;
    m.normalMap = rippleNormal().clone();
    m.normalMap.repeat.set(2, depth / 2);
    m.normalMap.needsUpdate = true;
    return m;
  }, [depth]);
  useEffect(
    () => () => {
      water.normalMap?.dispose();
      water.dispose();
    },
    [water],
  );
  useFrame((_, dt) => {
    if (water.normalMap) water.normalMap.offset.y -= Math.min(dt, 0.05) * 0.35;
  });
  const rn = useCount(40);
  const reeds = useMemo(
    () =>
      scatterIn(77, rn, [-STREAM_HALF - 0.4, STREAM_HALF + 0.4, -depth / 2, depth / 2], (xx, z, r) =>
        Math.abs(xx) > STREAM_HALF - 0.2 && Math.abs(z - (0 - z0)) > GROUND_HALF + 0.2 ? { p: [xx, -0.05, z], r: [(r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2], s: 0.5 + r() * 0.4 } : null,
      ),
    [rn, depth, z0],
  );
  const sn = useCount(26);
  const stones = useMemo(
    () => scatterIn(78, sn, [-STREAM_HALF + 0.2, STREAM_HALF - 0.2, -depth / 2, depth / 2], (xx, z, r) => ({ p: [xx, -0.29, z], r: [r(), r() * 6, r()], s: [0.08 + r() * 0.08, 0.06, 0.07 + r() * 0.06], c: PEBBLES[Math.floor(r() * PEBBLES.length)] })),
    [sn, depth],
  );
  return (
    <group position={[x, 0, z0]}>
      <mesh geometry={bed} material={bedMat} receiveShadow />
      <mesh material={water} position={[0, STREAM_WATER, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[STREAM_HALF * 2 - 0.2, depth]} />
      </mesh>
      <Instances geometry={cattailGeo()} material={vcol({ roughness: 0.8 })} items={reeds} cast />
      <Instances geometry={stoneGeo()} material={M.wetStone()} items={stones} />
    </group>
  );
}

/* ───────────── 会場 ───────────── */

export interface VenueLook {
  /** 空と 光（null は ふだんの 昼） */
  sky: SkyLook | null;
  /** 太陽の 向き（見て いる 所からの ずれ） */
  sun: [number, number, number];
  /** まわりの 地面の 材質 */
  field: () => THREE.Material;
  /** 地面の もようの 大きさ（ワールド単位） */
  tile: number;
  /** まわりの 地面の いちばん 奥（かわらは その 先が 川） */
  back: number;
}

export const VENUE_LOOK: Record<Venue, VenueLook> = {
  meadow: { sky: null, sun: [4, 9, 6], field: () => mat('#ffffff', { map: grassTexture(), roughness: 0.95, bumpMap: grainBump(70, 96), bumpScale: 2 }), tile: 24, back: -19 },
  sunset: {
    sky: { top: '#5d6fae', horizon: '#ffb37a', hemiSky: '#ffc9a0', hemiGround: '#5a4636', sun: '#ff9a50', sunPower: 1.05, hemiPower: 0.72, envPower: 0.75, fogNear: 14, fogFar: 42 },
    sun: [9, 3.2, 3],
    field: () => mat('#ffffff', { map: grassTexture(), roughness: 0.95, bumpMap: grainBump(70, 96), bumpScale: 2 }),
    tile: 24,
    back: -19,
  },
  forest: {
    sky: { top: '#86b0a0', horizon: '#d4e2c8', hemiSky: '#d0e4bc', hemiGround: '#3a3a26', sun: '#fff0c4', sunPower: 0.95, hemiPower: 0.72, envPower: 0.8, fogNear: 8, fogFar: 30 },
    sun: [3, 10, 3],
    field: () => mat('#b8a890', { map: leafLitterTexture(), roughness: 0.95, bumpMap: grainBump(31, 64), bumpScale: 2 }),
    tile: 2.2,
    back: -19,
  },
  river: {
    sky: { top: '#5f9fe0', horizon: '#e4f0f4', hemiSky: '#eaf4ff', hemiGround: '#7a7464', sun: '#fff6e4', sunPower: 1.05, hemiPower: 1.05, envPower: 1.05, fogNear: 18, fogFar: 55 },
    sun: [4, 9, 6],
    field: () => mat('#d8d0c4', { map: gravelTexture(), roughness: 0.85, bumpMap: grainBump(53, 96), bumpScale: 2.5 }),
    tile: 4,
    back: -7,
  },
  farm: {
    sky: { top: '#7fb4e0', horizon: '#f0ead8', hemiSky: '#f4f0e0', hemiGround: '#6a5a40', sun: '#fff0d4', sunPower: 1.05, hemiPower: 1, envPower: 1, fogNear: 16, fogFar: 48 },
    sun: [5, 9, 5],
    field: () => mat('#c0a080', { map: soilTexture(), roughness: 0.95, bumpMap: grainBump(44, 96), bumpScale: 2.5 }),
    tile: 8,
    back: -19,
  },
};

/** 遠くの 木（幹と 葉の かたまり） */
function Trees({ seed, xs, z, scale, tint }: { seed: number; xs: [number, number]; z: [number, number]; scale: [number, number]; tint: string[] }) {
  const n = useCount(Math.round((xs[1] - xs[0]) / 3.2));
  const { trunks, crowns } = useMemo(() => {
    const r = rng(seed);
    const trunks: Item[] = [];
    const crowns: Item[] = [];
    for (let i = 0; i < n; i++) {
      const x = xs[0] + ((i + 0.2 + r() * 0.6) / n) * (xs[1] - xs[0]);
      const zz = z[0] + r() * (z[1] - z[0]);
      const k = scale[0] + r() * (scale[1] - scale[0]);
      const h = 2.2 * k;
      trunks.push({ p: [x, h / 2, zz], r: [0, r() * 6, (r() - 0.5) * 0.06], s: [0.16 * k, h, 0.16 * k] });
      const blobs = 3 + Math.floor(r() * 3);
      for (let b = 0; b < blobs; b++) {
        const a = (b / blobs) * Math.PI * 2 + r();
        const rad = (0.9 + r() * 0.5) * k;
        crowns.push({ p: [x + Math.cos(a) * 0.7 * k, h + (0.2 + r() * 0.9) * k, zz + Math.sin(a) * 0.6 * k], r: [0, r() * 6, 0], s: rad, c: tint[Math.floor(r() * tint.length)] });
      }
      crowns.push({ p: [x, h + 1.2 * k, zz], s: 1.1 * k, c: tint[0] });
    }
    return { trunks, crowns };
  }, [seed, n, xs, z, scale, tint]);
  return (
    <>
      <Instances geometry={GEO.bark()} material={M.bark()} items={trunks} cast />
      <Instances geometry={foliageGeo()} material={M.foliage()} items={crowns} cast />
    </>
  );
}

/** 雲（遠くの 空に うかぶ） */
function Clouds({ tint, n: n0 }: { tint: string; n: number }) {
  const n = useCount(n0);
  const tex = useMemo(() => cloudTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const material = useMemo(() => new THREE.SpriteMaterial({ map: tex, color: tint, transparent: true, depthWrite: false, fog: false }), [tex, tint]);
  useEffect(() => () => material.dispose(), [material]);
  const spots = useMemo(() => {
    const r = rng(19);
    return Array.from({ length: n }, () => [(r() - 0.5) * 70, 8 + r() * 9, -30 - r() * 12, 12 + r() * 10] as const);
  }, [n]);
  return (
    <>
      {spots.map(([x, y, z, w], i) => (
        <sprite key={i} material={material} position={[x, y, z]} scale={[w, w * 0.45, 1]} />
      ))}
    </>
  );
}

/** 遠くの おか（霧に とける） */
function FarHills({ color }: { color: string }) {
  const m = useMemo(() => mat(color, { roughness: 1 }), [color]);
  return (
    <>
      {[
        [-26, -30, 16, 4],
        [-4, -34, 20, 5],
        [20, -31, 18, 3.6],
        [40, -28, 14, 3],
      ].map(([x, z, w, h], i) => (
        <mesh key={i} geometry={GEO.sphereLo()} material={m} position={[x!, -0.5, z!]} scale={[w!, h!, 7]} />
      ))}
    </>
  );
}

function backBlades(seed: number, n: number, w: number, depth: number, h: [number, number], colors: string[], keep?: (x: number) => boolean): Item[] {
  return scatterIn(seed, n, [-w / 2, w / 2, -depth / 2, depth / 2], (x, z, r) => (keep && !keep(x) ? null : blade(x, z, r, h, colors)));
}

interface SceneProps {
  course: Course;
  /** コースの はじめの x */
  x0: number;
  /** 小川の x（草を 生やさない） */
  streams: number[];
}

const notIn = (streams: number[], pad = STREAM_HALF + 0.3) => (x: number) => streams.every((s) => Math.abs(x - s) > pad);

/** はらっぱ（夕やけも 同じ 景色）：まわりの 草・遠くの 木・雲・野の花 */
function Meadow({ course, x0, streams, sunset }: SceneProps & { sunset?: boolean }) {
  const tier = useTier();
  const W = course.length + 34;
  const cx = x0 + course.length / 2;
  const back = useCount(tier === 'high' ? 1800 : tier === 'mid' ? 1000 : 500);
  const front = useCount(tier === 'high' ? 600 : tier === 'mid' ? 360 : 180);
  const keep = useMemo(() => {
    const k = notIn(streams);
    return (x: number) => k(x + cx);
  }, [streams, cx]);
  const b = useMemo(() => backBlades(7, back, W - 4, 5.4, [0.4, 0.85], GRASS, keep), [back, W, keep]);
  const f = useMemo(() => backBlades(8, front, W - 4, 2.6, [0.18, 0.36], GRASS, keep), [front, W, keep]);
  const fn = useCount(30);
  const wild = useMemo(
    () => scatterIn(9, fn, [-W / 2 + 2, W / 2 - 2, -2.6, 2.4], (x, z, r) => (keep(x) ? { p: [x, 0.45 + r() * 0.3, z], r: [(r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5], s: 0.07 } : null)),
    [fn, W, keep],
  );
  return (
    <>
      <group position={[cx, 0, -4.8]}>
        <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={b} />
        <Instances geometry={flowerGeo(sunset ? 'cosmos' : 'daisy')} material={vcol({ roughness: 0.6, side: THREE.DoubleSide })} items={wild} />
      </group>
      <group position={[cx, 0, 3.2]}>
        <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={f} />
      </group>
      <Trees seed={21} xs={[cx - W / 2, cx + W / 2]} z={[-16, -12]} scale={[1.2, 1.8]} tint={sunset ? ['#5b6a2e', '#6b7432', '#4d5a2a'] : ['#4f7a2e', '#5f8a34', '#3f6a28']} />
      <FarHills color={sunset ? '#7a6a58' : '#7d9a6a'} />
      <Clouds tint={sunset ? '#ffc4a0' : '#ffffff'} n={7} />
    </>
  );
}

/** もりの こみち：大きな 木の 幹・シダ・きのこ・たおれた 丸太・木もれ日 */
function Forest({ course, x0, streams }: SceneProps) {
  const tier = useTier();
  const W = course.length + 34;
  const cx = x0 + course.length / 2;
  const keep = useMemo(() => {
    const k = notIn(streams);
    return (x: number) => k(x + cx);
  }, [streams, cx]);
  const fn = useCount(tier === 'low' ? 26 : 46);
  const ferns = useMemo(
    () =>
      scatterIn(31, fn, [-W / 2, W / 2, -7, 3.6], (x, z, r) =>
        keep(x) && (z < -GROUND_HALF - 0.5 || (z > GROUND_HALF + 0.4 && z < 2.8)) ? { p: [x, 0, z], r: [0, r() * 6.3, 0], s: (z > 0 ? 0.16 : 0.4) + r() * (z > 0 ? 0.12 : 0.3) } : null,
      ),
    [fn, W, keep],
  );
  const mn = useCount(18);
  const shrooms = useMemo(
    () => scatterIn(32, mn, [-W / 2 + 3, W / 2 - 3, -3.6, -2.3], (x, z, r) => (keep(x) ? { p: [x, 0, z], r: [(r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3], s: 0.06 + r() * 0.07 } : null)),
    [mn, W, keep],
  );
  const ln = useCount(tier === 'low' ? 160 : 320);
  const litter = useMemo(
    () => scatterIn(33, ln, [-W / 2, W / 2, -6, 3.4], (x, z, r) => (Math.abs(z) > GROUND_HALF && keep(x) ? { p: [x, 0.01, z], r: [(r() - 0.5) * 0.6, r() * 6.3, (r() - 0.5) * 0.6], s: 0.09 + r() * 0.08, c: AUTUMN[Math.floor(r() * AUTUMN.length)] } : null)),
    [ln, W, keep],
  );
  // 大きな 木：奥に ならぶ 太い 幹と、上の 葉の 天井
  const trunks = useMemo<Item[]>(() => {
    const r = rng(34);
    const out: Item[] = [];
    for (let x = -W / 2; x < W / 2; x += 2.6 + r() * 1.8) {
      const z = -3.8 - r() * 4;
      if (!keep(x)) continue;
      const k = 0.28 + r() * 0.22;
      out.push({ p: [x, 4, z], r: [0, r() * 6, (r() - 0.5) * 0.05], s: [k, 8, k] });
    }
    return out;
  }, [W, keep]);
  const roots = useMemo<Item[]>(() => trunks.map((t) => ({ p: [t.p[0], 0.1, t.p[2]], s: [(t.s as number[])[0]! * 1.6, 0.3, (t.s as number[])[0]! * 1.6] })), [trunks]);
  const crowns = useMemo<Item[]>(() => {
    const r = rng(35);
    return trunks.flatMap((t) =>
      Array.from({ length: 3 }, () => ({ p: [t.p[0] + (r() - 0.5) * 3, 6.5 + r() * 2.5, t.p[2] + 1 + r() * 3] as [number, number, number], s: 2.2 + r() * 1.2, c: ['#3f6a28', '#4f7a2e', '#365e22'][Math.floor(r() * 3)] })),
    );
  }, [trunks]);
  const dapple = useMemo(() => dappleTexture(), []);
  useEffect(() => () => dapple.dispose(), [dapple]);
  const dappleMat = useMemo(() => {
    const t = dapple.clone();
    t.repeat.set(W / 5, 6 / 5);
    t.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }, [dapple, W]);
  useEffect(
    () => () => {
      dappleMat.map?.dispose();
      dappleMat.dispose();
    },
    [dappleMat],
  );
  const shaft = useMemo(() => shaftTexture(), []);
  const shaftMat = useMemo(() => new THREE.MeshBasicMaterial({ map: shaft, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), [shaft]);
  useEffect(
    () => () => {
      shaft.dispose();
      shaftMat.dispose();
    },
    [shaft, shaftMat],
  );
  const shafts = useMemo(() => {
    const r = rng(36);
    return Array.from({ length: Math.max(1, Math.round(W / 6)) }, () => [-W / 2 + r() * W, -1.5 - r() * 3, 0.8 + r() * 0.8] as const);
  }, [W]);
  const fallen = useMemo<Item[]>(() => {
    const r = rng(37);
    return [0.2, 0.55, 0.85]
      .map((f) => ({ p: [-W / 2 + f * W, 0.16, -2.9 - r() * 0.6] as [number, number, number], r: [0, (r() - 0.5) * 0.8, Math.PI / 2] as [number, number, number], s: [0.17, 1.8 + r(), 0.17] as [number, number, number] }))
      .filter((it) => notIn(streams.map((x) => x - cx), STREAM_HALF + 1.5)(it.p[0]));
  }, [W, streams, cx]);
  return (
    <group position={[cx, 0, 0]}>
      <Instances geometry={fernGeo()} material={vcol({ roughness: 0.7, side: THREE.DoubleSide })} items={ferns} cast />
      <Instances geometry={mushroomGeo()} material={vcol({ roughness: 0.55 })} items={shrooms} cast />
      <Instances geometry={leafGeometry()} material={M.leaf()} items={litter} />
      <Instances geometry={GEO.bark()} material={M.bark()} items={trunks} cast />
      <Instances geometry={GEO.cone()} material={M.bark()} items={roots} />
      <Instances geometry={foliageGeo()} material={M.foliage()} items={crowns} cast />
      <Instances geometry={GEO.bark()} material={M.bark()} items={fallen} cast />
      <mesh material={dappleMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -0.4]}>
        <planeGeometry args={[W, 6]} />
      </mesh>
      {shafts.map(([x, z, w], i) => (
        <mesh key={i} material={shaftMat} position={[x, 2.6, z]} rotation={[0, 0, 0.45]}>
          <planeGeometry args={[w, 7]} />
        </mesh>
      ))}
    </group>
  );
}

/** かわら：奥に ひろい 川と 向こう岸の 土手、まるい 石・アシ・流木 */
function River({ course, x0, streams }: SceneProps) {
  const W = course.length + 40;
  const cx = x0 + course.length / 2;
  const keep = useMemo(() => {
    const k = notIn(streams);
    return (x: number) => k(x + cx);
  }, [streams, cx]);
  const water = useMemo(() => {
    const m = (M.water() as THREE.MeshStandardMaterial).clone();
    m.color.set('#4a86a0');
    m.opacity = 0.9;
    m.normalMap = rippleNormal().clone();
    m.normalMap.repeat.set(W / 3, 3);
    m.normalMap.needsUpdate = true;
    return m;
  }, [W]);
  useEffect(
    () => () => {
      water.normalMap?.dispose();
      water.dispose();
    },
    [water],
  );
  useFrame((_, dt) => {
    if (water.normalMap) water.normalMap.offset.x += Math.min(dt, 0.05) * 0.25;
  });
  const bank = useMemo(() => mat('#a8b888', { map: grassTexture(), roughness: 0.95 }), []);
  const riverBed = useMemo(() => mat('#6a6458', { map: gravelTexture(), roughness: 0.6 }), []);
  const sn = useCount(110);
  const stones = useMemo(
    () =>
      scatterIn(41, sn, [-W / 2, W / 2, -6.5, 3.6], (x, z, r) => {
        if (Math.abs(z) < GROUND_HALF + 0.2 || !keep(x)) return null;
        // 手前（カメラの 近く）は 小さく
        const k = (0.06 + r() ** 2 * 0.3) * (z > 2.2 ? 0.35 : 1);
        return { p: [x, k * 0.15, z], r: [r() * 0.4, r() * 6.3, r() * 0.4], s: [k * 1.3, k * 0.6, k], c: PEBBLES[Math.floor(r() * PEBBLES.length)] };
      }),
    [sn, W, keep],
  );
  const rn = useCount(70);
  const reeds = useMemo(
    () => scatterIn(42, rn, [-W / 2, W / 2, -7.6, -6.4], (x, z, r) => (keep(x) ? { p: [x, 0, z], r: [(r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2], s: 0.8 + r() * 0.6 } : null)),
    [rn, W, keep],
  );
  const bn = useCount(400);
  const blades = useMemo(() => {
    const patch = fbm2(5, 2);
    return scatterIn(43, bn, [-W / 2, W / 2, -6.4, 3.5], (x, z, r) => (Math.abs(z) > GROUND_HALF + 0.3 && keep(x) && patch(x * 0.3, z * 0.5) > 0.5 ? blade(x, z, r, [0.2, 0.5], GRASS) : null));
  }, [bn, W, keep]);
  const wood = useMemo<Item[]>(() => [{ p: [-W * 0.18, 0.08, -3.4], r: [0.2, 0.4, Math.PI / 2], s: [0.1, 2.2, 0.1] }, { p: [W * 0.22, 0.07, -4.1], r: [0, -0.6, Math.PI / 2], s: [0.08, 1.6, 0.08] }], [W]);
  return (
    <group position={[cx, 0, 0]}>
      <mesh material={water} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -11]} renderOrder={1}>
        <planeGeometry args={[W + 30, 8]} />
      </mesh>
      {/* 川の 底（岸から 深く なる） */}
      <mesh material={riverBed} rotation={[-Math.PI / 2 + 0.06, 0, 0]} position={[0, -0.3, -10.8]}>
        <planeGeometry args={[W + 30, 8.6]} />
      </mesh>
      {/* 向こう岸の 土手 */}
      <mesh material={bank} rotation={[-Math.PI / 2 + 0.32, 0, 0]} position={[0, 0.9, -17]} receiveShadow>
        <planeGeometry args={[W + 30, 6.4]} />
      </mesh>
      <Instances geometry={stoneGeo()} material={M.stone()} items={stones} cast />
      <Instances geometry={cattailGeo()} material={vcol({ roughness: 0.8 })} items={reeds} />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={blades} />
      <Instances geometry={GEO.bark()} material={mat('#c8b8a0', { map: barkTexture(), roughness: 0.95 })} items={wood} cast />
      <Trees seed={44} xs={[-W / 2, W / 2]} z={[-21, -19]} scale={[1.3, 1.9]} tint={['#4f7a2e', '#5f8a34']} />
      <Clouds tint="#ffffff" n={8} />
    </group>
  );
}

const FENCE_Z = -2.6;

/** はたけ：うねの 列と キャベツ、木の さく、かかし */
function Farm({ course, x0, streams }: SceneProps) {
  const W = course.length + 34;
  const cx = x0 + course.length / 2;
  const keep = useMemo(() => {
    const k = notIn(streams);
    return (x: number) => k(x + cx);
  }, [streams, cx]);
  const soil = useMemo(() => mat('#a08060', { map: soilTexture(), roughness: 0.95, bumpMap: grainBump(44, 64), bumpScale: 2 }), []);
  const ridges = useMemo<Item[]>(() => [-3.2, -4.4, -5.6, -6.8].map((z) => ({ p: [0, -0.02, z], r: [0, 0, Math.PI / 2], s: [0.32, W, 0.18] })), [W]);
  const cn = useCount(80);
  const cabbages = useMemo<Item[]>(() => {
    const r = rng(51);
    const out: Item[] = [];
    for (const z of [-3.2, -4.4, -5.6, -6.8])
      for (let x = -W / 2 + 0.6; x < W / 2 && out.length < cn; x += 0.85 + r() * 0.2) if (keep(x)) out.push({ p: [x, 0.08, z + (r() - 0.5) * 0.08], r: [0, r() * 6, 0], s: 0.22 + r() * 0.06 });
    return out;
  }, [cn, W, keep]);
  // 木の さく（応援の 切り株の うしろ）
  const posts = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (let x = -W / 2; x < W / 2; x += 1.6) if (keep(x)) out.push({ p: [x, 0.3, FENCE_Z], s: [0.06, 0.6, 0.06] });
    return out;
  }, [W, keep]);
  const rails = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (let x = -W / 2; x < W / 2 - 1.6; x += 1.6) if (keep(x) && keep(x + 1.6)) for (const y of [0.22, 0.45]) out.push({ p: [x + 0.8, y, FENCE_Z], s: [1.62, 0.05, 0.025] });
    return out;
  }, [W, keep]);
  const bn = useCount(260);
  const weeds = useMemo(() => scatterIn(52, bn, [-W / 2, W / 2, -2.6, 3.4], (x, z, r) => (Math.abs(z) > GROUND_HALF && keep(x) ? blade(x, z, r, [0.12, 0.3], GRASS) : null)), [bn, W, keep]);
  const cloth = useMemo(() => mat('#4f7fb8', { roughness: 0.9, side: THREE.DoubleSide }), []);
  const straw = useMemo(() => mat('#d8b860', { roughness: 0.9 }), []);
  return (
    <group position={[cx, 0, 0]}>
      <Instances geometry={GEO.cylinder()} material={soil} items={ridges} />
      <Instances geometry={cabbageGeo()} material={vcol({ roughness: 0.55, side: THREE.DoubleSide })} items={cabbages} cast />
      <Instances geometry={GEO.box()} material={M.wood()} items={posts} cast />
      <Instances geometry={GEO.box()} material={M.wood()} items={rails} />
      <Instances geometry={bladeGeometry()} material={M.grassBlade()} items={weeds} />
      {/* かかし */}
      <group position={[W * 0.08, 0, -5]} rotation={[0, 0.3, 0]}>
        <mesh geometry={GEO.cylinder()} material={M.wood()} position={[0, 0.9, 0]} scale={[0.04, 1.8, 0.04]} castShadow />
        <mesh geometry={GEO.cylinder()} material={M.wood()} position={[0, 1.3, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.03, 1.1, 0.03]} castShadow />
        <mesh geometry={GEO.box()} material={cloth} position={[0, 1.15, 0]} scale={[0.5, 0.55, 0.16]} castShadow />
        <mesh geometry={GEO.sphere()} material={mat('#f0e6d0', { roughness: 0.9 })} position={[0, 1.62, 0]} scale={0.17} castShadow />
        <mesh geometry={GEO.cone()} material={straw} position={[0, 1.82, 0]} scale={[0.36, 0.16, 0.36]} castShadow />
      </group>
      <Trees seed={53} xs={[-W / 2, W / 2]} z={[-14, -11]} scale={[1, 1.5]} tint={['#4f7a2e', '#5f8a34', '#6a8f3a']} />
      <FarHills color="#86a06e" />
      <Clouds tint="#ffffff" n={6} />
    </group>
  );
}

function VenueImpl({ venue, ...p }: SceneProps & { venue: Venue }) {
  switch (venue) {
    case 'forest':
      return <Forest {...p} />;
    case 'river':
      return <River {...p} />;
    case 'farm':
      return <Farm {...p} />;
    case 'sunset':
      return <Meadow {...p} sunset />;
    default:
      return <Meadow {...p} />;
  }
}
export const VenueScenery = memo(VenueImpl);
