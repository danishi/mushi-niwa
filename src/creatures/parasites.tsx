import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GEO, mat, SURF, type MatOpts } from '../three/materials';
import { granuleNormal, paint, punctureNormal } from '../three/textures';
import type { CreatureAnim } from './anim';
import { M } from './common';
import { loft, segmentGeo } from './geom';
import { Leg, Part, type LegSpec } from './parts';

/**
 * 血を すう おきゃくさん：ヤマビル・フタトゲチマダニ（docs/visitors-research-14.md）。
 * にわには ふだんの すがたで 来て、血を すって ふくらんだ すがた（fed）は ずかんでだけ 見られる（VISITOR_FED）。
 * 血を すう ところ（かむ・さす 場面）は 描かない。
 * anim.spray: タップされた 反応（ヤマビルは きゅっと ちぢむ）
 */
type AnimRef = { current: CreatureAnim };
type V3 = [number, number, number];

const ss = THREE.MathUtils.smoothstep;
const smooth = (x: number) => ss(x, 0, 1);

/* ───────────── ヤマビル ───────────── */

/** 体節の 数（せぼねの 点は 1 つ 多い）。0 が 後ろの 吸盤がわ */
const LEECH_N = 26;
/** ふだんの 体長と、いちばん 太い ところの 半分の はば */
const LEECH_S0 = 0.2;
const LEECH_R = 0.0155;

/** 太さの 割合（u = 0 が 頭、1 が しっぽ）。頭は 細く、後ろ 1/3 が いちばん 太い。すった あとは 洋なし形 */
function leechProfile(u: number, fed: boolean) {
  if (fed) return (0.24 + 0.76 * ss(u, 0, 0.62)) * (1 - 0.3 * ss(u, 0.8, 1));
  return (0.3 + 0.7 * ss(u, 0, 0.62)) * (1 - 0.18 * ss(u, 0.86, 1));
}

/**
 * 皮ふ（segmentGeo の UV：u は まわり、0.5 が 背中。v は 節の 前後）。
 * 背中は 茶色、おなかは うすい 茶。たての すじ 3 本、こまかい 環の みぞ、小さな 黒い 点
 */
function leechSkin(fed: boolean) {
  return paint(fed ? 'leechSkinFed' : 'leechSkin', 128, (g, s) => {
    const img = g.createImageData(s, s);
    const back = new THREE.Color(fed ? '#5a2a24' : '#8a5230');
    const belly = new THREE.Color(fed ? '#7a4038' : '#c08e5c');
    const stripe = new THREE.Color(fed ? '#2a1412' : '#2a1810');
    const c = new THREE.Color();
    const o = { r: 0, g: 0, b: 0 };
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const dots: Array<[number, number]> = Array.from({ length: 40 }, () => [rnd(), rnd()]);
    for (let y = 0; y < s; y++) {
      const v = y / s;
      // 節の 中の こまかい 環（2 本）
      const ring = Math.min(Math.abs(v - 0.5), Math.min(v, 1 - v)) < 0.04 ? 0.93 : 1;
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const dorsal = Math.max(0, -Math.cos(u * Math.PI * 2));
        c.copy(belly).lerp(back, ss(dorsal, 0.05, 0.6));
        // たての すじ：まん中は 細く、左右は 太め（すった あとは のびて うすい）
        const st = Math.max(Math.exp(-(((u - 0.5) / 0.016) ** 2)), Math.exp(-(((Math.abs(u - 0.5) - 0.11) / 0.026) ** 2)));
        c.lerp(stripe, Math.min(1, st * (fed ? 0.5 : 1.1)));
        let b = ring;
        for (const [du, dv] of dots) if ((u - du) ** 2 + (v - dv) ** 2 < 0.00035) b *= 0.7;
        c.multiplyScalar(b);
        c.getRGB(o, THREE.SRGBColorSpace);
        const k = (y * s + x) * 4;
        img.data[k] = o.r * 255;
        img.data[k + 1] = o.g * 255;
        img.data[k + 2] = o.b * 255;
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** 目の ある 体節（頭から 2〜5 番めと 8 番め。5 対） */
const LEECH_EYES = [1, 2, 3, 4, 7];

/**
 * ヤマビル：前と 後ろに 吸盤の ある、平たい ひも形の からだ。
 * 歩く（anim.walk）と しゃくとり：後ろの 吸盤を つけた まま 前へ のび、前を つけて 後ろを ひきよせる（山なりに もちあがる）。
 * とまって いる 間は ときどき からだを 立てて 先を ゆらす（えものを さがす）。さわると きゅっと ちぢむ。
 * fed: 血を すって まるく ふくらんだ すがた（ずかんでだけ）。立ちあがらず、のそのそ するだけ
 */
export function Yamabiru({ anim, fed = false }: { anim: AnimRef; fed?: boolean }) {
  const body = useRef<THREE.InstancedMesh>(null);
  const eyes = useRef<THREE.InstancedMesh>(null);
  const rear = useRef<THREE.Mesh>(null);
  const front = useRef<THREE.Mesh>(null);
  const skin = useMemo(
    () => mat('#ffffff', { map: leechSkin(fed), roughness: fed ? 0.16 : 0.28, clearcoat: fed ? 1 : 0.8, clearcoatRoughness: fed ? 0.08 : 0.2, normalMap: granuleNormal(4, 1.4), normalScale: fed ? 0.12 : 0.3 }),
    [fed],
  );
  const suckerMat = useMemo(() => mat(fed ? '#5a3028' : '#9a6a44', { roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 }), [fed]);
  const eyeMat = useMemo(() => mat('#140c0a', SURF.eye()), []);
  const tmp = useMemo(
    () => ({
      m: new THREE.Matrix4(),
      base: new Array(LEECH_N).fill(0).map(() => new THREE.Matrix4()),
      t: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      e: new THREE.Euler(),
      p: new THREE.Vector3(),
      d: new THREE.Vector3(),
      s: new THREE.Vector3(),
      // せぼねの 点（クロール・立ちあがりの 2 つの 形を まぜる）
      cx: new Float32Array(LEECH_N + 1),
      cy: new Float32Array(LEECH_N + 1),
      cz: new Float32Array(LEECH_N + 1),
      qx: new Float32Array(LEECH_N + 1),
      qy: new Float32Array(LEECH_N + 1),
      qz: new Float32Array(LEECH_N + 1),
      walk: 0,
    }),
    [],
  );
  useLayoutEffect(() => {
    const B = body.current;
    if (!B) return;
    const c = new THREE.Color();
    // 頭の 先は すこし こく
    for (let k = 0; k < LEECH_N; k++) B.setColorAt(k, c.set(k > LEECH_N - 3 ? '#d8d0c8' : '#ffffff'));
    if (B.instanceColor) B.instanceColor.needsUpdate = true;
  }, []);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const a = anim.current;
    const B = body.current;
    if (!B) return;
    tmp.walk = THREE.MathUtils.damp(tmp.walk, a.walk, 3, dt);
    const w = tmp.walk;
    // ちぢむ 度合い
    const k = smooth(Math.max(a.spray, a.startle * 0.5));
    const S0 = LEECH_S0 * (fed ? 0.85 : 1);
    // しゃくとりの 1 歩：前半で 前へ のび（ひもの 長さ S・両はしの きょり D が のびる）、後半で 後ろを ひきよせて 山なりに
    const ph = (((a.gait * 0.12) % 1) + 1) % 1;
    const ext = ph < 0.55 ? smooth(ph / 0.55) : 1 - smooth((ph - 0.55) / 0.45);
    const stride = fed ? 0.25 : 1;
    const Sc = S0 * (1 + stride * (-0.22 + 0.45 * ext));
    const Dc = S0 * (1 + stride * (-0.62 + 1.08 * ext));
    let S = THREE.MathUtils.lerp(S0, Sc, w);
    let D = THREE.MathUtils.lerp(S0 * 0.97, Math.min(Dc, Sc * 0.98), w);
    S *= 1 - 0.45 * k;
    D = THREE.MathUtils.lerp(Math.min(D, S * 0.98), S * 0.96, k);
    // 山の 高さ H を、ひもの 長さが S に なる よう さがす（y = H sin²(πs)）
    const N = LEECH_N;
    const arc = (H: number) => {
      let L = 0;
      let py = 0;
      for (let j = 1; j <= N; j++) {
        const sj = j / N;
        const y = H * Math.sin(Math.PI * sj) ** 2;
        L += Math.hypot(D / N, y - py);
        py = y;
      }
      return L;
    };
    let lo = 0;
    let hi = S * 0.6;
    for (let it = 0; it < 12; it++) {
      const mid = (lo + hi) / 2;
      if (arc(mid) < S) lo = mid;
      else hi = mid;
    }
    const H = lo;
    // 頭を 左右に ふる（見回す）
    const look = a.look * 0.035 + w * 0.012 * Math.sin(a.gait * 0.6);
    for (let j = 0; j <= N; j++) {
      const sj = j / N;
      tmp.cx[j] = look * ss(sj, 0.6, 1) ** 2;
      tmp.cy[j] = H * Math.sin(Math.PI * sj) ** 2;
      tmp.cz[j] = -D / 2 + D * sj;
    }
    // 立ちあがり：後ろ 1/3 を 地面に つけた まま、前を ぴんと 立てて 先を ゆらゆら
    const q = fed ? 0 : ss(Math.sin(a.t * 0.42), 0.15, 0.7) * (1 - w) * (1 - k);
    if (q > 0.001) {
      const Sq = S * 1.15;
      let x = 0;
      let y = 0;
      let z = -0.38 * Sq;
      tmp.qx[0] = x;
      tmp.qy[0] = y;
      tmp.qz[0] = z;
      for (let j = 1; j <= N; j++) {
        const sj = (j - 0.5) / N;
        const pitch = 1.3 * ss(sj, 0.28, 0.72) + 0.25 * Math.sin(a.t * 1.3) * ss(sj, 0.6, 1);
        const yaw = 0.8 * Math.sin(a.t * 1.9) * ss(sj, 0.45, 1);
        const step = Sq / N;
        x += Math.sin(yaw) * Math.cos(pitch) * step;
        y += Math.sin(pitch) * step;
        z += Math.cos(yaw) * Math.cos(pitch) * step;
        tmp.qx[j] = x;
        tmp.qy[j] = y;
        tmp.qz[j] = z;
      }
      for (let j = 0; j <= N; j++) {
        tmp.cx[j] = THREE.MathUtils.lerp(tmp.cx[j]!, tmp.qx[j]!, q);
        tmp.cy[j] = THREE.MathUtils.lerp(tmp.cy[j]!, tmp.qy[j]!, q);
        tmp.cz[j] = THREE.MathUtils.lerp(tmp.cz[j]!, tmp.qz[j]!, q);
      }
    }
    // 太さは 体積を たもつ（のびると 細く、ちぢむと 太く）
    const vol = Math.sqrt(S0 / S);
    const wide = fed ? 2.9 : 1;
    const tall = fed ? 0.9 : 0.72;
    const halfW = (j: number) => LEECH_R * leechProfile(1 - j / N, fed) * vol * wide;
    for (let i = 0; i < N; i++) {
      // 体節 i は 点 i と i+1 の あいだ（0 が しっぽ）。おなかが 地面に つくよう 高さを 足す
      const r = halfW(i + 0.5);
      const y0 = tmp.cy[i]! + halfW(i) * tall;
      const y1 = tmp.cy[i + 1]! + halfW(i + 1) * tall;
      tmp.d.set(tmp.cx[i + 1]! - tmp.cx[i]!, y1 - y0, tmp.cz[i + 1]! - tmp.cz[i]!);
      const len = Math.max(1e-5, tmp.d.length());
      tmp.p.set((tmp.cx[i]! + tmp.cx[i + 1]!) / 2, (y0 + y1) / 2, (tmp.cz[i]! + tmp.cz[i + 1]!) / 2);
      tmp.e.set(-Math.asin(THREE.MathUtils.clamp(tmp.d.y / len, -1, 1)), Math.atan2(tmp.d.x, tmp.d.z), 0, 'YXZ');
      tmp.q.setFromEuler(tmp.e);
      tmp.base[i]!.compose(tmp.p, tmp.q, tmp.s.set(1, 1, 1));
      tmp.m.copy(tmp.base[i]!).multiply(tmp.t.makeScale(r, r * tall, Math.max(len * (fed ? 2.6 : 1.4), r * 0.6)));
      B.setMatrixAt(i, tmp.m);
    }
    B.instanceMatrix.needsUpdate = true;
    // 後ろの 吸盤：しっぽの はしの 下に 地面と 平らな 円ばん
    const rr = halfW(0) * 1.25;
    if (rear.current) {
      rear.current.position.set(tmp.cx[0]!, rr * 0.22, tmp.cz[0]! + rr * 0.3);
      rear.current.scale.set(rr, rr * 0.22, rr);
    }
    // 前の 吸盤：頭の 先の 小さな さら
    if (front.current) {
      const hb = tmp.base[N - 1]!;
      // 頭の 先は すった あとも 細い まま
      const hr = (halfW(N) / wide) * 1.3;
      tmp.m.copy(hb).multiply(tmp.t.makeTranslation(0, -hr * 0.25, (tmp.cz[N]! - tmp.cz[N - 1]!) * 0.4 + hr * 0.3));
      tmp.m.decompose(tmp.p, tmp.q, tmp.s);
      front.current.position.copy(tmp.p);
      front.current.quaternion.copy(tmp.q);
      front.current.scale.set(hr, hr * 0.45, hr * 0.7);
    }
    // 目：頭の 近くの 体節の 背中に 1 対ずつ（すった あとは 頭が 細い ままなので 同じ）
    const E = eyes.current;
    if (E) {
      let n = 0;
      for (const fromHead of LEECH_EYES) {
        const i = N - 1 - fromHead;
        const r = halfW(i + 0.5);
        for (const side of [1, -1]) {
          tmp.m.copy(tmp.base[i]!).multiply(tmp.t.makeTranslation(side * r * 0.42, r * tall * 0.86, 0));
          tmp.m.multiply(tmp.t.makeScale(0.0011, 0.0007, 0.0011));
          E.setMatrixAt(n++, tmp.m);
        }
      }
      E.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group>
      <instancedMesh ref={body} args={[segmentGeo(), skin, LEECH_N]} castShadow frustumCulled={false} />
      <instancedMesh ref={eyes} args={[GEO.sphereLo(), eyeMat, LEECH_EYES.length * 2]} frustumCulled={false} />
      <mesh ref={rear} geometry={GEO.sphere()} material={suckerMat} castShadow />
      <mesh ref={front} geometry={GEO.sphere()} material={suckerMat} />
    </group>
  );
}

export function YamabiruFed({ anim }: { anim: AnimRef }) {
  return <Yamabiru anim={anim} fed />;
}

/* ───────────── フタトゲチマダニ（メス） ───────────── */

/**
 * からだ（胴体部。半径 1・前が +z）：平たい だ円で 後ろ 1/3 が いちばん 広い。
 * 後ろの ふちに 花綵（festoon）の きざみ 11 こ。fed は 血で ふくらんだ まめ形（背が 高く、まるい）
 */
function tickBodyGeo(fed: boolean) {
  const sections = fed
    ? [
        { z: -1, w: 0.03, top: 0.02, bottom: -0.02 },
        { z: -0.99, w: 0.28, top: 0.19, bottom: -0.18 },
        { z: -0.95, w: 0.52, top: 0.36, bottom: -0.34 },
        { z: -0.86, w: 0.74, top: 0.5, bottom: -0.47 },
        { z: -0.7, w: 0.88, top: 0.62, bottom: -0.56 },
        { z: -0.4, w: 0.96, top: 0.72, bottom: -0.62 },
        { z: 0.2, w: 0.92, top: 0.7, bottom: -0.6 },
        { z: 0.7, w: 0.7, top: 0.52, bottom: -0.46 },
        { z: 0.88, w: 0.5, top: 0.36, bottom: -0.34 },
        { z: 0.97, w: 0.28, top: 0.2, bottom: -0.19 },
        { z: 1, w: 0.03, top: 0.02, bottom: -0.02 },
      ]
    : [
        { z: -1, w: 0.04, top: 0.01, bottom: -0.01 },
        { z: -0.96, w: 0.5, top: 0.1, bottom: -0.05 },
        { z: -0.86, w: 0.68, top: 0.17, bottom: -0.08 },
        { z: -0.55, w: 0.8, top: 0.25, bottom: -0.1 },
        { z: -0.05, w: 0.79, top: 0.29, bottom: -0.11 },
        { z: 0.45, w: 0.66, top: 0.26, bottom: -0.1 },
        { z: 0.82, w: 0.46, top: 0.19, bottom: -0.08 },
        { z: 0.96, w: 0.3, top: 0.11, bottom: -0.05 },
        { z: 1, w: 0.04, top: 0.01, bottom: -0.01 },
      ];
  return loft(fed ? 'tickBodyFed' : 'tickBody', sections, {
    rings: 36,
    radial: 48,
    displace: (p) => {
      // 後ろの ふちの きざみ（花綵 11 こ）。吸血後は のびて あさく なる
      const ang = Math.atan2(p.x, -p.z);
      if (Math.abs(ang) > 1.3) return;
      const f = ((ang + 1.3) / 2.6) * 11;
      const groove = Math.exp(-(((f - Math.round(f)) / 0.14) ** 2)) * (1 - ss(Math.abs(ang), 1.1, 1.3));
      const rim = 1 - ss(Math.abs(p.y), 0.04, fed ? 0.4 : 0.16);
      const k = 1 - groove * rim * (fed ? 0.03 : 0.08);
      p.x *= k;
      p.z *= k;
    },
  });
}

/**
 * からだの 皮ふ（ロフトの UV：u は まわり、0.5 が 背中。v は 前後で 1 が 前）。
 * 赤茶に、ふちの みぞと 背中の たての みぞ（まん中と 左右）。吸血後は 灰色で みぞが のびて 細い
 */
function tickSkin(fed: boolean) {
  return paint(fed ? 'tickSkinFed' : 'tickSkin', 256, (g, s) => {
    const img = g.createImageData(s, s);
    const base = new THREE.Color(fed ? '#8c8a7a' : '#8a4a26');
    const groove = new THREE.Color(fed ? '#4e463e' : '#45200e');
    const belly = new THREE.Color(fed ? '#a09c8a' : '#9a5a34');
    const c = new THREE.Color();
    const o = { r: 0, g: 0, b: 0 };
    for (let y = 0; y < s; y++) {
      const v = 1 - (y + 0.5) / s;
      const z = -1 + 2 * (0.5 - 0.5 * Math.cos(Math.PI * v));
      for (let x = 0; x < s; x++) {
        const th = -Math.PI / 2 + Math.PI * 2 * ((x + 0.5) / s);
        const elev = Math.asin(Math.sin(th));
        // 背中の 横の 位置（-1..1）
        const lat = Math.cos(th);
        c.copy(belly).lerp(base, ss(elev, -0.3, 0.2));
        const top = ss(elev, 0.15, 0.4);
        const wid = fed ? 0.022 : 0.045;
        // ふちの みぞ（ふちから すこし 内がわ）
        let gk = Math.exp(-(((elev - 0.32) / (fed ? 0.03 : 0.05)) ** 2)) * 0.8;
        // まん中と 左右の たての みぞ（背中の 後ろ 2/3）
        const back = ss(-z, -0.45, -0.1) * top;
        gk = Math.max(gk, back * Math.exp(-((lat / wid) ** 2)));
        gk = Math.max(gk, back * 0.85 * Math.exp(-(((Math.abs(lat) - 0.42) / wid) ** 2)) * ss(-z, -0.2, 0.2));
        c.lerp(groove, Math.min(1, gk) * (fed ? 0.7 : 0.85));
        c.getRGB(o, THREE.SRGBColorSpace);
        const k = (y * s + x) * 4;
        img.data[k] = o.r * 255;
        img.data[k + 1] = o.g * 255;
        img.data[k + 2] = o.b * 255;
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** 背板（盾板。上半分の から、半径 1）：まるい 五角形で、前の ふちが すこし へこむ（口が つく ところ） */
function scutumGeo() {
  return loft(
    'tickScutum',
    [
      { z: -1, w: 0.18, top: 0.1, bottom: 0 },
      { z: -0.7, w: 0.7, top: 0.24, bottom: 0 },
      { z: 0, w: 1, top: 0.32, bottom: 0 },
      { z: 0.6, w: 0.92, top: 0.28, bottom: 0 },
      { z: 1, w: 0.62, top: 0.14, bottom: 0 },
    ],
    {
      arc: 'top',
      rings: 20,
      radial: 24,
      displace: (p) => {
        // 前の ふちの まん中を へこませる
        if (p.z > 0.6) p.z -= 0.25 * Math.exp(-((p.x / 0.45) ** 2)) * ss(p.z, 0.6, 1);
      },
    },
  );
}

const TICK_LEG: LegSpec = { femur: 0.021, tibia: 0.021, tarsus: 0.016, thick: 0.0052, tarsi: 2 };
/** あしの つけね（からだの 前半分の 下に 4 対）と 向き */
const TICK_LEGS: Array<{ z: number; x: number; yaw: number }> = [
  { z: 0.02, x: 0.014, yaw: 1.05 },
  { z: 0.01, x: 0.018, yaw: 0.4 },
  { z: -0.001, x: 0.019, yaw: -0.25 },
  { z: -0.012, x: 0.018, yaw: -0.85 },
];

/**
 * フタトゲチマダニの メス：赤茶の 平たい だ円の からだ、前に 小さな 背板（盾板）、
 * 三角に はり出した 触肢の ある 口（顎体部）、あし 4 対。
 * とまって いる 間は ときどき 前あしを 上げて 触角の ように ふる（待ちぶせ・においを さぐる）。
 * fed: 血を すって 灰色の まめ形に ふくらんだ すがた（ずかんでだけ）。背板・口・あしは 同じ 大きさの まま
 */
export function Madani({ anim, fed = false }: { anim: AnimRef; fed?: boolean }) {
  const tilt = useRef<THREE.Group>(null);
  const fore = useRef<Array<THREE.Group | null>>([]);
  const skin = useMemo<MatOpts>(
    () =>
      fed
        ? { map: tickSkin(true), roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.15, sheen: 0.2, sheenColor: '#d8d4c4' }
        : { map: tickSkin(false), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, normalMap: punctureNormal(4, 1), normalScale: 0.3 },
    [fed],
  );
  const scutumSurf = useMemo(() => SURF.chitin(0.8), []);
  // ふくらんだ からだは 前の はしを 背板の 下に そろえ、おなかを 地面に つける
  const body: { scale: V3; pos: V3 } = fed ? { scale: [0.088, 0.072, 0.11], pos: [0, 0.042, 0.03 - 0.11] } : { scale: [0.04, 0.04, 0.04], pos: [0, 0.008, -0.01] };
  useFrame(() => {
    const a = anim.current;
    // 待ちぶせ：前あしを 上げて ゆっくり ふる（歩く・ふくらんだ ときは しない）
    const quest = fed ? 0 : ss(Math.sin(a.t * 0.5 + 1), 0.25, 0.75) * (1 - a.walk) * (1 - a.startle);
    fore.current.forEach((g, i) => {
      if (!g) return;
      const side = i === 0 ? 1 : -1;
      g.rotation.x = -quest * (0.85 + 0.25 * Math.sin(a.t * 3.1 + side * 1.6)) - a.startle * 0.2;
      g.rotation.y = side * quest * 0.15 * Math.sin(a.t * 2.3 + side);
    });
    // 前あしを 上げる ときは からだの 前を すこし もちあげる
    if (tilt.current) tilt.current.rotation.x = -quest * 0.12;
  });
  return (
    <group ref={tilt}>
      <Part geometry={tickBodyGeo(fed)} color="#ffffff" surface={skin} position={body.pos} scale={body.scale} castShadow />
      {/* 背板（盾板）：からだの 前の 上。こげ茶で つや */}
      <Part
        geometry={scutumGeo()}
        color="#4e240e"
        surface={scutumSurf}
        position={fed ? [0, 0.074, 0.006] : [0, 0.0118, 0.016]}
        rotation={fed ? [0.62, 0, 0] : [0.06, 0, 0]}
        scale={[0.018, 0.012, 0.0135]}
        castShadow
      />
      {/* 口（顎体部）：四角い 基部、三角に はり出す 触肢、まん中の 口下片 */}
      <group position={fed ? [0, 0.052, 0.03] : [0, 0.006, 0.03]} rotation={fed ? [0.5, 0, 0] : [0, 0, 0]}>
        <M color="#6a3418" surface={scutumSurf} position={[0, 0.001, 0.002]} scale={[0.0075, 0.0034, 0.0052]} />
        {[1, -1].map((sd) => (
          <M key={sd} color="#7a3c1c" surface={scutumSurf} position={[sd * 0.0048, 0.0012, 0.0085]} rotation={[0, sd * 0.55, 0]} scale={[0.0042, 0.0026, 0.0066]} />
        ))}
        <M color="#5a2a14" surface={scutumSurf} position={[0, -0.0004, 0.0095]} scale={[0.0016, 0.0013, 0.0058]} />
      </group>
      {/* あし 4 対。前あしは 待ちぶせで 上げて ふる */}
      <group position={[0, fed ? 0.012 : 0.005, 0]}>
        {[1, -1].flatMap((side) =>
          TICK_LEGS.map((l, i) =>
            i === 0 ? (
              <group
                key={`${side}${i}`}
                ref={(g) => {
                  fore.current[side === 1 ? 0 : 1] = g;
                }}
                position={[side * l.x, 0, l.z]}
              >
                <Leg position={[0, 0, 0]} side={side as 1 | -1} pair={i} spec={TICK_LEG} color="#9a5a32" anim={anim} spread={0.32} yaw={l.yaw} />
              </group>
            ) : (
              <Leg key={`${side}${i}`} position={[side * l.x, 0, l.z]} side={side as 1 | -1} pair={i} spec={TICK_LEG} color="#9a5a32" anim={anim} spread={0.32} yaw={l.yaw} />
            ),
          ),
        )}
      </group>
    </group>
  );
}

export function MadaniFed({ anim }: { anim: AnimRef }) {
  return <Madani anim={anim} fed />;
}
