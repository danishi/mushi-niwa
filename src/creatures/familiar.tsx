import { useFrame } from '@react-three/fiber';
import { useContext, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GEO, mat, type MatOpts } from '../three/materials';
import { grainBump, paint, punctureNormal, ringPaint, striaeNormal, veinWing } from '../three/textures';
import { newAnim, type CreatureAnim } from './anim';
import { M, useBodyMotion } from './common';
import { abdomenZ, bodyGeo, loft, mergedGeo, saddleGeo, shapeGeo, shapedTube, shellGeo } from './geom';
import { Antenna, CompoundEye, JumpLeg, Leg, LiteContext, Part, SoloContext, type JumpLegSpec, type LegSpec } from './parts';

/**
 * にわの おきゃくさん（docs/visitors-research-9.md）：ヤマトタマムシ・コノハムシ・ニホンアマガエル・
 * ニホンミツバチ・キリギリス、アフリカナイズドミツバチ（docs/visitors-research-10.md）。ミヤマクワガタは kuwagata.tsx、ミンミンゼミは visitors.tsx の セミの 部品。
 * anim.flap: 飛ぶ、anim.walk: 歩く、anim.spray: タップされた 反応、anim.sing: 鳴く
 */
type AnimRef = { current: CreatureAnim };

const gauss = (x: number, w: number) => Math.exp(-((x / w) ** 2));
/** d が inner より 近ければ 1、outer より 遠ければ 0（その あいだは なめらかに） */
const near = (d: number, inner: number, outer: number) => 1 - THREE.MathUtils.smoothstep(d, inner, outer);

/** たたんだ 後ろばねは 前ばねの 下に しまい、飛ぶ ときだけ ひらいて はばたく */
function useFlightWings(anim: AnimRef, elytra: React.RefObject<THREE.Group | null>, wings: React.RefObject<THREE.Group | null>, beat = 38) {
  useFrame(() => {
    const a = anim.current;
    elytra.current?.children.forEach((c, i) => {
      const s = i === 0 ? 1 : -1;
      c.rotation.z = s * a.flap * 0.75;
      c.rotation.x = -a.flap * 0.2;
    });
    wings.current?.children.forEach((c, i) => {
      const s = i === 0 ? 1 : -1;
      const f = Math.max(0.001, a.flap);
      c.scale.set(s * f, f, f);
      c.rotation.z = s * a.flap * (0.15 + Math.sin(a.t * beat) * 0.6);
    });
  });
}

const beetleWing = (s: THREE.Shape) => {
  s.moveTo(0, 0.04);
  s.bezierCurveTo(0.3, 0.16, 0.75, 0.16, 1, 0.06);
  s.bezierCurveTo(0.9, -0.08, 0.4, -0.12, 0, -0.03);
};

/* ───────────── ヤマトタマムシ ───────────── */

const TAMA_LEG: LegSpec = { femur: 0.05, tibia: 0.05, tarsus: 0.04, thick: 0.009, tarsi: 4 };

/** 前ばね 1 枚（右）：細長く、おしりへ むかって とがる（弾丸の ような 形） */
const tamaElytronGeo = () =>
  loft(
    'tamaElytron',
    [
      { z: -0.34, w: 0, top: 0.068, mid: 0.055 },
      { z: -0.33, w: 0.012, top: 0.074, mid: 0.055, nt: 2 },
      { z: -0.27, w: 0.038, top: 0.092, mid: 0.055, nt: 2.2 },
      { z: -0.15, w: 0.066, top: 0.11, mid: 0.055, nt: 2.4 },
      { z: -0.03, w: 0.077, top: 0.117, mid: 0.055, nt: 2.5 },
      { z: 0.03, w: 0.076, top: 0.114, mid: 0.055, nt: 2.4 },
      { z: 0.055, w: 0.07, top: 0.108, mid: 0.055, nt: 2.2 },
    ],
    {
      arc: 'half',
      rings: 36,
      radial: 20,
      displace: (p, u) => {
        // たての すじ（条溝）を うすく、ふちは 少し はりだす
        p.y -= 0.0018 * Math.abs(Math.sin(u * Math.PI * 7));
        const k = Math.max(0, 1 - u / 0.08);
        p.x *= 1 + 0.03 * k * k;
      },
    },
  );

/** 前胸：前が すぼまる 台形 */
const tamaPronotumGeo = () =>
  shellGeo('tamaPronotum', [[0.05, 0.07, 0.106], [0.08, 0.068, 0.112], [0.11, 0.062, 0.108], [0.135, 0.05, 0.096]], { base: 0.055, nt: 2.6, rings: 16, radial: 24 });

const tamaUnderGeo = () =>
  bodyGeo('tamaUnder', [[-0.31, 0.008, 0.062, 0.05], [-0.25, 0.04, 0.07, 0.036], [-0.1, 0.066, 0.072, 0.028], [0.04, 0.066, 0.072, 0.03], [0.13, 0.05, 0.072, 0.04], [0.15, 0.02, 0.066, 0.05]], { nb: 2.4 });

/** 金属の ような みどりに、赤むらさきの たての 帯（ふちは 金色） */
function tamaStripes(key: string, center: number[], width: number) {
  return paint(`tama:${key}`, 256, (g, s) => {
    for (let x = 0; x < s; x++) {
      const u = (x + 0.5) / s;
      const d = Math.min(...center.map((c) => Math.abs(u - c)));
      const k = near(d, width * 0.45, width);
      const gold = near(d, width, width * 2.1) * (1 - k);
      const green = new THREE.Color('#1f9a46');
      green.lerp(new THREE.Color('#c6b63a'), gold * 0.85);
      green.lerp(new THREE.Color('#a8284e'), k);
      g.fillStyle = `#${green.getHexString()}`;
      g.fillRect(x, 0, 1, s);
    }
    // おしりの 先は みどりが 濃い
    const grd = g.createLinearGradient(0, s * 0.82, 0, s);
    grd.addColorStop(0, 'rgba(20,110,60,0)');
    grd.addColorStop(1, 'rgba(20,110,60,0.6)');
    g.fillStyle = grd;
    g.fillRect(0, s * 0.82, s, s * 0.18);
  });
}

/**
 * 金属の ような にじ色に ひかる 細長い 甲虫。前ばねと 前胸に 赤むらさきの 帯が 2 本。
 * flap: 前ばねを ひらいて、こげちゃの 後ろばねで はばたく。
 */
export function Tamamushi({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.5);
  const elytra = useRef<THREE.Group>(null);
  const wings = useRef<THREE.Group>(null);
  const metal = useMemo<MatOpts>(() => ({ roughness: 0.22, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.85, normalMap: punctureNormal(5, 1), normalScale: 0.25 }), []);
  const elytraSurf = useMemo<MatOpts>(() => ({ ...metal, map: tamaStripes('elytra', [0.48], 0.065) }), [metal]);
  const pronotumSurf = useMemo<MatOpts>(() => ({ ...metal, map: tamaStripes('pronotum', [0.32, 0.68], 0.045) }), [metal]);
  const wingMat = useMemo(() => mat('#ffffff', { map: veinWing('#7a5a3a', '#2a1a0e', 0.7), opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, roughness: 0.3 }), []);
  useFlightWings(anim, elytra, wings, 42);
  return (
    <group ref={body}>
      <M geo={tamaUnderGeo()} color="#4a8a3a" surface={metal} />
      <group ref={wings} position={[0, 0.11, 0.0]}>
        {[1, -1].map((s) => (
          <group key={s} scale={[s, 1, 1]}>
            <group rotation={[-Math.PI / 2, 0, -0.4]} scale={[0.36, 0.42, 1]}>
              <mesh geometry={shapeGeo('tamaWing', beetleWing)} material={wingMat} />
            </group>
          </group>
        ))}
      </group>
      <group ref={elytra} position={[0, 0.11, 0.05]}>
        {[1, -1].map((s) => (
          <group key={s} scale={[s, 1, 1]}>
            <Part geometry={tamaElytronGeo()} color="#ffffff" surface={elytraSurf} position={[0, -0.11, -0.05]} castShadow />
          </group>
        ))}
      </group>
      <Part geometry={tamaPronotumGeo()} color="#ffffff" surface={pronotumSurf} castShadow />
      {/* 頭（小さく、大きな 目が 横に つく） */}
      <Part geometry={GEO.sphere()} color="#2f9a4a" surface={metal} position={[0, 0.078, 0.148]} scale={[0.042, 0.03, 0.026]} />
      <CompoundEye position={[0.036, 0.084, 0.152]} size={[0.011, 0.02, 0.016]} color="#4a3a22" />
      <CompoundEye position={[-0.036, 0.084, 0.152]} size={[0.011, 0.02, 0.016]} color="#4a3a22" />
      <Antenna position={[0.018, 0.075, 0.17]} side={1} length={0.06} thick={0.003} kind="filiform" color="#1f5a32" anim={anim} rotation={[0.3, 0.5, 0]} />
      <Antenna position={[-0.018, 0.075, 0.17]} side={-1} length={0.06} thick={0.003} kind="filiform" color="#1f5a32" anim={anim} rotation={[0.3, 0.5, 0]} />
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.045, 0.05, 0.1 - p * 0.075]} side={s as 1 | -1} pair={p} spec={TAMA_LEG} color="#2a6a3a" anim={anim} spread={0.25} />
        )),
      )}
    </group>
  );
}

/* ───────────── コノハムシ（メス） ───────────── */

/** はら：はばが 広く、とても 平たい 葉っぱの 形。まん中に 主脈の すじ、ふちは すこし 波うつ */
const konohaAbdGeo = () =>
  bodyGeo(
    'konohaAbd',
    [
      [-0.4, 0.0, 0.032, 0.028],
      [-0.385, 0.045, 0.036, 0.024],
      [-0.33, 0.115, 0.042, 0.02],
      [-0.23, 0.155, 0.046, 0.02],
      [-0.13, 0.15, 0.048, 0.022],
      [-0.06, 0.125, 0.048, 0.025],
      [-0.01, 0.09, 0.05, 0.028],
      [0.03, 0.04, 0.052, 0.032],
    ],
    {
      nt: 1.6,
      nb: 1.6,
      rings: 44,
      radial: 40,
      extra: (p) => {
        p.x *= 1 + 0.025 * Math.sin(p.z * 70);
        if (p.y > 0.035) p.y += 0.004 * gauss(p.x, 0.012);
      },
    },
  );

/** 葉っぱの もよう：みどり、うすい 主脈と、ななめ 後ろへ のびる 葉脈、ふちに 茶色の しみ */
function konohaLeaf() {
  return paint('konohaLeaf', 256, (g, s) => {
    const grd = g.createLinearGradient(0, 0, s, 0);
    grd.addColorStop(0, '#6e9a36');
    grd.addColorStop(0.25, '#86b046');
    grd.addColorStop(0.5, '#93bb52');
    grd.addColorStop(0.75, '#86b046');
    grd.addColorStop(1, '#6e9a36');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(214, 228, 150, 0.85)';
    g.lineCap = 'round';
    // 主脈（上の まん中 u = 0.5、下の まん中 u = 0 / 1）
    for (const x of [0.5, 0.005, 0.995]) {
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x * s, 0);
      g.lineTo(x * s, s);
      g.stroke();
    }
    // 葉脈：主脈から ふちへ、おしり（v = 0、canvas の 下）がわへ ななめに
    g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      const y = s * (0.08 + i * 0.1);
      for (const [x0, x1] of [
        [0.5, 0.27],
        [0.5, 0.73],
        [0.0, 0.23],
        [1.0, 0.77],
      ] as const) {
        g.beginPath();
        g.moveTo(x0 * s, y);
        g.quadraticCurveTo(((x0 + x1) / 2) * s, y + s * 0.03, x1 * s, y + s * 0.09);
        g.stroke();
      }
    }
    // ふちの 黄色っぽさと、かじられた あとの ような 茶色の しみ
    g.fillStyle = 'rgba(176, 150, 70, 0.35)';
    g.fillRect(s * 0.23, 0, s * 0.04, s);
    g.fillRect(s * 0.73, 0, s * 0.04, s);
    g.fillStyle = 'rgba(120, 84, 40, 0.55)';
    for (const [x, y, r] of [
      [0.33, 0.62, 0.025],
      [0.66, 0.3, 0.018],
      [0.7, 0.72, 0.014],
    ] as const) {
      g.beginPath();
      g.ellipse(x * s, y * s, r * s, r * s * 1.4, 0.3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

type KLeg = { hip: [number, number, number]; knee: [number, number, number]; foot: [number, number, number]; lobe: [number, number]; shinLobe: [number, number] };

/** 右の あし 3 本（つけねが 原点）。もも と すね に 葉っぱの ような ひらたい ひれ */
const KONOHA_LEGS: KLeg[] = [
  { hip: [0.024, 0.04, 0.145], knee: [0.035, 0.008, 0.07], foot: [0.05, -0.04, 0.13], lobe: [0.05, 0.036], shinLobe: [0.038, 0.022] },
  { hip: [0.06, 0.04, 0.05], knee: [0.08, 0.012, 0.03], foot: [0.115, -0.04, 0.0], lobe: [0.046, 0.03], shinLobe: [0.034, 0.02] },
  { hip: [0.05, 0.04, -0.02], knee: [0.075, 0.012, -0.06], foot: [0.11, -0.04, -0.11], lobe: [0.048, 0.034], shinLobe: [0.036, 0.022] },
];

/** 平たい だ円の ひれ（a から b への 線の まん中、線に そって ながい） */
function lobeGeo(a: THREE.Vector3, b: THREE.Vector3, len: number, wid: number, out: number) {
  const g = new THREE.SphereGeometry(1, 14, 6);
  g.scale(wid, 0.004, len);
  const d = b.clone().sub(a);
  g.rotateY(Math.atan2(d.x, d.z));
  const mid = a.clone().add(b).multiplyScalar(0.5);
  // ひれは あしの 外がわへ 少し ずらす
  g.translate(mid.x + out, mid.y, mid.z);
  return g;
}

const konohaLegGeo = (i: number) =>
  mergedGeo(`konohaLeg:${i}`, () => {
    const L = KONOHA_LEGS[i]!;
    const o = new THREE.Vector3();
    const k = new THREE.Vector3(...L.knee);
    const f = new THREE.Vector3(...L.foot);
    const tube = (a: THREE.Vector3, b: THREE.Vector3, r: number) => shapedTube([a.toArray() as [number, number, number], a.clone().lerp(b, 0.5).toArray() as [number, number, number], b.toArray() as [number, number, number]], (t) => [r * (1 - t * 0.3), r * (1 - t * 0.3)], 6, 6);
    const tarsus = f.clone().add(new THREE.Vector3(0.006, 0, i === 0 ? 0.02 : i === 1 ? 0.012 : -0.012));
    return [
      tube(o, k, 0.006),
      tube(k, f, 0.0045),
      tube(f, tarsus, 0.003),
      lobeGeo(o, k, L.lobe[0], L.lobe[1], 0.006),
      lobeGeo(k, f, L.shinLobe[0], L.shinLobe[1], 0.003),
    ];
  });

/**
 * 葉っぱに そっくりな ナナフシの なかま。はらは 平たい 葉の 形、あしにも 葉の ような ひれ。
 * sway: 風に ゆれる 葉の まね。spray（さわられた）: あしを よせて じっと する。
 */
export function Konohamushi({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.3);
  const legs = useRef<THREE.Group>(null);
  const leaf = useMemo<MatOpts>(() => ({ roughness: 0.62, clearcoat: 0.15, side: THREE.DoubleSide, map: konohaLeaf() }), []);
  const plant = useMemo<MatOpts>(() => ({ roughness: 0.6, clearcoat: 0.1, side: THREE.DoubleSide }), []);
  useFrame(() => {
    const a = anim.current;
    legs.current?.children.forEach((c, i) => {
      const pair = i % 3;
      const side = i < 3 ? 1 : -1;
      const step = Math.sin(a.gait + pair * 2.1 + (side > 0 ? 0 : Math.PI)) * 0.18 * a.walk;
      // さわられると あしを からだへ よせる
      c.rotation.y = step - side * a.spray * (pair === 0 ? 0.3 : 0.5) * (pair === 2 ? -1 : 1);
    });
  });
  return (
    <group ref={body}>
      <Part geometry={konohaAbdGeo()} color="#ffffff" surface={leaf} castShadow />
      {/* 胸：前胸は 小さく、中胸は 前ばねの つけねで はばが ひろがる */}
      <Part geometry={bodyGeo('konohaThorax', [[-0.04, 0.06, 0.05, 0.026], [0.02, 0.08, 0.054, 0.026], [0.07, 0.06, 0.054, 0.027], [0.11, 0.038, 0.052, 0.028], [0.14, 0.032, 0.05, 0.03], [0.17, 0.034, 0.05, 0.03]], { nt: 1.4 })} color="#8ab44a" surface={plant} castShadow />
      {/* 頭（小さく まるい）と みじかい 触角 */}
      <Part geometry={GEO.sphere()} color="#8cb64c" surface={plant} position={[0, 0.045, 0.2]} scale={[0.036, 0.024, 0.036]} />
      <CompoundEye position={[0.031, 0.054, 0.212]} size={0.01} color="#8a7a3a" />
      <CompoundEye position={[-0.031, 0.054, 0.212]} size={0.01} color="#8a7a3a" />
      <Antenna position={[0.01, 0.05, 0.232]} side={1} length={0.04} thick={0.003} kind="filiform" color="#7a9a40" anim={anim} rotation={[0.2, 0.3, 0]} />
      <Antenna position={[-0.01, 0.05, 0.232]} side={-1} length={0.04} thick={0.003} kind="filiform" color="#7a9a40" anim={anim} rotation={[0.2, 0.3, 0]} />
      <group ref={legs}>
        {[1, -1].map((s) =>
          KONOHA_LEGS.map((L, i) => (
            <group key={`${s}${i}`} position={[s * L.hip[0], L.hip[1], L.hip[2]]} scale={[s, 1, 1]}>
              <mesh geometry={konohaLegGeo(i)} material={mat('#86b046', plant)} castShadow />
            </group>
          )),
        )}
      </group>
    </group>
  );
}

/* ───────────── ニホンアマガエル ───────────── */

/** からだ（頭と 胴が ひとつづき）。すわった すがた：前あしで 胸を もちあげ、おしりは 低い。頭は はばが ひろく 平たく、はなの 先は まるい */
const FROG_Z0 = -0.135;
const FROG_Z1 = 0.146;
const FROG_SECTIONS = [
  { z: FROG_Z0, w: 0, top: 0.06, bottom: 0.03 },
  { z: -0.132, w: 0.026, top: 0.07, bottom: 0.02 },
  { z: -0.12, w: 0.042, top: 0.082, bottom: 0.014, nt: 2.2, nb: 2.2 },
  { z: -0.09, w: 0.056, top: 0.097, bottom: 0.011, nt: 2.4, nb: 2.2 },
  { z: -0.04, w: 0.07, top: 0.111, bottom: 0.015, nt: 2.6, nb: 2.2 },
  { z: 0.01, w: 0.075, top: 0.119, bottom: 0.024, nt: 2.7, nb: 2.2 },
  { z: 0.05, w: 0.074, top: 0.122, bottom: 0.034, nt: 2.9, nb: 2.3 },
  { z: 0.09, w: 0.064, top: 0.116, bottom: 0.044, nt: 2.9, nb: 2.4 },
  { z: 0.12, w: 0.046, top: 0.104, bottom: 0.052, nt: 2.6, nb: 2.4 },
  { z: 0.138, w: 0.024, top: 0.093, bottom: 0.06 },
  { z: FROG_Z1, w: 0, top: 0.082, bottom: 0.07 },
];

/** 目の すじの 中心の 高さ（断面の 角度。0 が 横、π/2 が せなか）。はなの あな → 目 → 鼓膜 → かた */
const FROG_STRIPE: Array<[number, number]> = [
  [FROG_Z1, 1.0],
  [0.125, 0.98],
  [0.09, 0.8],
  [0.06, 0.6],
  [0.03, 0.4],
  [0.0, 0.24],
  [-0.05, 0.08],
];
function frogStripeAt(z: number) {
  const P = FROG_STRIPE;
  if (z >= P[0]![0]) return P[0]![1];
  for (let i = 0; i < P.length - 1; i++) {
    const [z0, e0] = P[i]!;
    const [z1, e1] = P[i + 1]!;
    if (z <= z0 && z >= z1) return THREE.MathUtils.lerp(e1, e0, (z - z1) / (z0 - z1));
  }
  return P[P.length - 1]![1];
}
/** うわくちびるの 白い 線の 高さ（口の 線の すぐ 上。はなの 先へ すこし 上がる） */
const frogLipAt = (z: number) => 0.02 + Math.max(0, z - 0.09) * 3;

const frogBodyGeo = () =>
  loft('frogBody2', FROG_SECTIONS, {
    rings: 56,
    radial: 48,
    // 口の 線：頭の 横を はなの 先から 鼓膜の 下まで うすい みぞ
    displace: (p, u) => {
      if (p.z < 0.02) return;
      const th = -Math.PI / 2 + Math.PI * 2 * u;
      const elev = Math.asin(Math.sin(th));
      const d = elev - (frogLipAt(p.z) - 0.06);
      const g = Math.exp(-((d / 0.03) ** 2)) * THREE.MathUtils.smoothstep(p.z, 0.02, 0.06);
      p.x *= 1 - 0.035 * g;
      p.y -= 0.0012 * g;
    },
  });

/** 背は あざやかな みどり、わきは すこし 黄みがかり、おなかは 白。はなの 先から 目・鼓膜を とおって かたまで こげちゃの すじ。
 *  ロフトの UV（u = 断面の 角度、v = 軸方向。両はしが こまかい コサイン間隔）から 体の 位置を もとめて 1 画素ずつ ぬる */
function frogSkin() {
  return paint('frogSkin2', 512, (g, s) => {
    const img = g.createImageData(s, s);
    const back = new THREE.Color('#66bd3e');
    const top = new THREE.Color('#7acb4a');
    const flank = new THREE.Color('#93cf56');
    const belly = new THREE.Color('#efedd8');
    const stripe = new THREE.Color('#4d3a26');
    const lip = new THREE.Color('#f2f0dc');
    const c = new THREE.Color();
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < s; y++) {
      const v = 1 - (y + 0.5) / s;
      const z = FROG_Z0 + (FROG_Z1 - FROG_Z0) * (0.5 - 0.5 * Math.cos(Math.PI * v));
      const E = frogStripeAt(z);
      // すじは はなの あな（はなの 先の すこし 手前）から かたの うしろまで
      const fade = THREE.MathUtils.smoothstep(z, -0.035, 0.01) * (1 - THREE.MathUtils.smoothstep(z, 0.128, 0.138));
      for (let x = 0; x < s; x++) {
        const u = (x + 0.5) / s;
        const th = -Math.PI / 2 + Math.PI * 2 * u;
        const elev = Math.asin(Math.sin(th));
        c.copy(flank).lerp(back, THREE.MathUtils.smoothstep(elev, 0.1, 0.6)).lerp(top, THREE.MathUtils.smoothstep(elev, 1.0, 1.5) * 0.6);
        // ごく こまかい 色むら
        c.multiplyScalar(0.96 + rnd() * 0.06);
        c.lerp(belly, THREE.MathUtils.smoothstep(-elev, 0.12, 0.38));
        // 目の すじ（ふちは やわらかく）
        const ds = Math.abs(elev - E);
        c.lerp(stripe, (1 - THREE.MathUtils.smoothstep(ds, 0.1, 0.16)) * fade * 0.92);
        // すじの 下の 白い うわくちびる
        if (z > 0.015) {
          const dl = Math.abs(elev - frogLipAt(z));
          c.lerp(lip, (1 - THREE.MathUtils.smoothstep(dl, 0.015, 0.035)) * 0.7 * THREE.MathUtils.smoothstep(z, 0.015, 0.05));
        }
        const k = (y * s + x) * 4;
        img.data[k] = c.r * 255;
        img.data[k + 1] = c.g * 255;
        img.data[k + 2] = c.b * 255;
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** 目玉：金色の 虹彩に こまかい 黒い あみめ、横長の ひとみ。球の +Z が ひとみの 中心 */
function frogEyeMap() {
  return paint('frogEye', 256, (g, s) => {
    const img = g.createImageData(s, s);
    const gold = new THREE.Color('#c99a3c');
    const pale = new THREE.Color('#e7c76a');
    const dark = new THREE.Color('#2a2014');
    const c = new THREE.Color();
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const phi = ((x + 0.5) / s) * Math.PI * 2;
        const theta = ((y + 0.5) / s) * Math.PI;
        const dx = -Math.cos(phi) * Math.sin(theta);
        const dy = Math.cos(theta);
        const dz = Math.sin(phi) * Math.sin(theta);
        const a = Math.acos(THREE.MathUtils.clamp(dz, -1, 1));
        c.copy(gold).lerp(pale, 0.5 + 0.5 * Math.sin(a * 9 + Math.atan2(dy, dx) * 3) * 0.6);
        // 虹彩の あみめ（ふぞろいな 黒い すじ）
        const net = Math.sin(dx * 47 + Math.sin(dy * 23) * 2.1) * Math.sin(dy * 41 + Math.sin(dx * 19) * 2.4);
        c.lerp(dark, 0.5 * (1 - THREE.MathUtils.smoothstep(Math.abs(net), 0.03, 0.1)));
        // ふちは くらく
        c.lerp(dark, THREE.MathUtils.smoothstep(a, 0.9, 1.25));
        // 横長の ひとみ
        if (dz > 0 && (dx / 0.42) ** 2 + (dy / 0.2) ** 2 < 1) c.copy(dark).multiplyScalar(0.35);
        const k = (y * s + x) * 4;
        img.data[k] = c.r * 255;
        img.data[k + 1] = c.g * 255;
        img.data[k + 2] = c.b * 255;
        img.data[k + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  });
}

type V3 = [number, number, number];
/** 手足の 節：つけねから 先へ 細く なり、まん中が すこし ふくらむ（筋肉）。断面は すこし 平たい */
const limb = (pts: V3[], r0: number, r1: number, bulge = 0.15) =>
  shapedTube(
    pts,
    (t) => {
      const r = THREE.MathUtils.lerp(r0, r1, t) * (1 + bulge * Math.sin(Math.PI * t));
      return [r, r * 0.82];
    },
    14,
    10,
  );
const pad = (at: V3, r: number) => {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(1, 0.55, 1.1);
  g.translate(...at);
  return g;
};
/** ゆびの 先に まるい 吸盤。lens は ゆびごとの 長さ */
function toes(at: V3, dirs: number[], lens: number[], r: number) {
  const out: THREE.BufferGeometry[] = [];
  dirs.forEach((d, i) => {
    const len = lens[i] ?? lens[0]!;
    const tip: V3 = [at[0] + Math.sin(d) * len, at[1] - 0.004, at[2] + Math.cos(d) * len];
    const mid: V3 = [at[0] + Math.sin(d) * len * 0.5, at[1] - 0.0015, at[2] + Math.cos(d) * len * 0.5];
    out.push(limb([at, mid, tip], r * 1.15, r * 0.8, 0.05), pad(tip, r * 1.75));
  });
  return out;
}

/** 前あし（右。つけねが 原点）：うで → ひじ → 手首、ゆび 4 本（内がわへ すこし むける） */
const frogArmGeo = () =>
  mergedGeo('frogArm2', () => [
    limb([[0, 0, 0], [0.012, -0.014, 0.002], [0.022, -0.026, 0.01]], 0.013, 0.009, 0.2),
    limb([[0.022, -0.026, 0.01], [0.022, -0.036, 0.028], [0.017, -0.043, 0.046]], 0.0095, 0.0068, 0.12),
    ...toes([0.017, -0.043, 0.046], [-0.75, -0.2, 0.3, 0.8], [0.016, 0.02, 0.022, 0.017], 0.0028),
  ]);
/** 後ろあし（右）：もも（つけね → ひざ）、すね（ひざ → かかと）、足（かかと → ゆび 5 本）。たたむと からだの 横に Z の 字 */
const FROG_KNEE: V3 = [0.055, -0.006, 0.075];
const FROG_ANKLE: V3 = [-0.018, -0.014, -0.1];
const frogThighGeo = () => mergedGeo('frogThigh2', () => [limb([[0, 0, 0], [FROG_KNEE[0] * 0.5, -0.001, FROG_KNEE[2] * 0.5], FROG_KNEE], 0.023, 0.012, 0.22)]);
const frogShinGeo = () => mergedGeo('frogShin2', () => [limb([[0, 0, 0], [FROG_ANKLE[0] * 0.5, FROG_ANKLE[1] * 0.5, FROG_ANKLE[2] * 0.5], FROG_ANKLE], 0.0125, 0.0075, 0.2)]);
const frogFootGeo = () =>
  mergedGeo('frogFoot2', () => [
    limb([[0, 0, 0], [0.016, -0.008, 0.035], [0.028, -0.013, 0.066]], 0.0075, 0.0058, 0.05),
    ...toes([0.028, -0.013, 0.066], [-0.35, 0.05, 0.42, 0.8, 1.2], [0.022, 0.03, 0.038, 0.044, 0.03], 0.0028),
  ]);

/**
 * 小さな みどりの カエル。大きな 目は 金色に 横長の ひとみ、ゆびの 先に 吸盤。
 * spray: 後ろあしを のばして とぶ。sing: のどの 下の ふくろを ふくらませて 鳴く（オス）。
 */
export function Amagaeru({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.2);
  const legs = useRef<Array<{ thigh: THREE.Group | null; shin: THREE.Group | null; foot: THREE.Group | null }>>([
    { thigh: null, shin: null, foot: null },
    { thigh: null, shin: null, foot: null },
  ]);
  const sac = useRef<THREE.Mesh>(null);
  const throat = useRef<THREE.Mesh>(null);
  const ext = useRef(0);
  const skin = useMemo<MatOpts>(() => ({ roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35, map: frogSkin(), bumpMap: grainBump(57, 96), bumpScale: 0.12 }), []);
  const limbSkin = useMemo<MatOpts>(() => ({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: grainBump(58, 64), bumpScale: 0.1 }), []);
  const eyeMat = useMemo(() => mat('#ffffff', { map: frogEyeMap(), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }), []);
  // 目玉の むき：外がわ・すこし 前・上
  const eyeRot = useMemo(
    () => [1, -1].map((s) => new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s * 0.82, 0.32, 0.48).normalize()))),
    [],
  );
  useFrame((_, dt) => {
    const a = anim.current;
    // とぶ ときは 後ろあしを うしろへ のばす。歩く（はねて 来る）ときは 小さく ける
    const target = Math.max(a.spray, a.walk * 0.45 * Math.max(0, Math.sin(a.gait * 0.6)), a.startle * 0.25);
    ext.current = THREE.MathUtils.damp(ext.current, target, 14, Math.min(dt, 0.1));
    const k = ext.current;
    for (const l of legs.current) {
      if (l.thigh) l.thigh.rotation.y = 2.0 * k;
      if (l.shin) l.shin.rotation.y = -2.7 * k;
      if (l.foot) l.foot.rotation.y = -2.6 * k;
    }
    if (sac.current) {
      const inflate = a.sing * (0.75 + 0.25 * Math.abs(Math.sin(a.t * 14)));
      sac.current.scale.setScalar(Math.max(0.001, inflate * 0.045));
    }
    // のどを ぴくぴく 動かして 息を する
    if (throat.current) throat.current.scale.y = 0.012 * (1 + Math.sin(a.t * 9) * 0.18);
  });
  return (
    <group ref={body}>
      <Part geometry={frogBodyGeo()} color="#ffffff" surface={skin} castShadow />
      <mesh ref={throat} geometry={GEO.sphere()} material={mat('#eeecd4', limbSkin)} position={[0, 0.05, 0.088]} scale={[0.036, 0.012, 0.034]} />
      {/* 鳴く ときに ふくらむ ふくろ（のどの 下） */}
      <mesh ref={sac} geometry={GEO.sphere()} material={mat('#e8dfae', { roughness: 0.25, clearcoat: 0.7, translucent: true })} position={[0, 0.042, 0.112]} scale={0.001} />
      {[1, -1].map((s, i) => (
        <group key={s}>
          {/* もりあがった まぶた（からだと おなじ みどり）と、金色の 目玉 */}
          <M color="#6dbf44" surface={limbSkin} position={[s * 0.045, 0.104, 0.07]} scale={[0.026, 0.024, 0.03]} />
          <mesh geometry={GEO.sphere()} material={eyeMat} position={[s * 0.054, 0.113, 0.073]} rotation={eyeRot[i]} scale={0.0235} />
          {/* 鼓膜（目の うしろの まるい 板。すじの 中に ある） */}
          <M color="#5c4630" surface={{ roughness: 0.35, clearcoat: 0.5 }} position={[s * 0.07, 0.094, 0.034]} rotation={[0, s * 0.35, 0]} scale={[0.0035, 0.0105, 0.011]} />
          {/* はなの あな */}
          <M color="#2a2a1a" position={[s * 0.013, 0.094, 0.137]} scale={[0.0028, 0.0022, 0.0028]} />
        </group>
      ))}
      {[1, -1].map((s, i) => (
        <group key={s} scale={[s, 1, 1]}>
          <group position={[0.052, 0.05, 0.07]}>
            <Part geometry={frogArmGeo()} color="#66b83e" surface={limbSkin} castShadow />
          </group>
          <group position={[0.055, 0.042, -0.085]}>
            <group ref={(g) => void (legs.current[i]!.thigh = g)}>
              <Part geometry={frogThighGeo()} color="#5bad37" surface={limbSkin} castShadow />
              <group position={FROG_KNEE} ref={(g) => void (legs.current[i]!.shin = g)}>
                <Part geometry={frogShinGeo()} color="#62b63c" surface={limbSkin} castShadow />
                <group position={FROG_ANKLE} ref={(g) => void (legs.current[i]!.foot = g)}>
                  <Part geometry={frogFootGeo()} color="#6dbd47" surface={limbSkin} />
                </group>
              </group>
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}

/* ───────────── ニホンミツバチ（はたらきバチ） ───────────── */

const BEE_LEG: LegSpec = { femur: 0.045, tibia: 0.05, tarsus: 0.045, thick: 0.007, tarsi: 4 };
const BEE_GASTER: [number, number] = [-0.2, -0.015];
const BEE_SEGS: [number, number, number, number] = [-0.19, -0.03, 5, 0.05];

const beeWing = (s: THREE.Shape) => {
  s.moveTo(0, 0.012);
  s.bezierCurveTo(0.3, 0.09, 0.78, 0.1, 1, 0.03);
  s.bezierCurveTo(0.92, -0.05, 0.45, -0.07, 0, -0.012);
};

function BeeWing({ anim, side, fore }: { anim: AnimRef; side: 1 | -1; fore: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const geo = shapeGeo('beeWing', beeWing);
  const material = useMemo(() => mat('#ffffff', { map: veinWing('#e8eef0', '#5a4a3a', 0.25), opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, roughness: 0.15 }), []);
  useFrame(() => {
    const a = anim.current;
    const g = ref.current;
    if (!g) return;
    const open = a.flap;
    g.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - (fore ? 0.18 : 0.26), 0.12, open);
    g.rotation.z = open * Math.sin(a.t * 90 + (fore ? 0 : 0.6)) * 0.8;
  });
  return (
    <group position={[side * 0.016, fore ? 0.088 : 0.084, fore ? 0.05 : 0.032]} scale={[side, 1, 1]}>
      <group ref={ref}>
        <group rotation={[-Math.PI / 2, 0, 0]} scale={fore ? [0.19, 0.26, 1] : [0.13, 0.18, 1]}>
          <mesh geometry={geo} material={material} />
        </group>
      </group>
    </group>
  );
}

/** ミツバチの 色。ニホンミツバチは 黒っぽく、アフリカナイズドミツバチは あめ色に 黒い 帯 */
interface BeeLook {
  key: string;
  head: string;
  thorax: string;
  hair: string;
  leg: string;
  /** はらの 節 t（0 が おしりの 先、5 が つけね）と 節の 中の 位置 f（1 が 前の はし）から 色 */
  gaster: (t: number, f: number) => string;
  pollen: boolean;
}

const JAPANESE_BEE: BeeLook = {
  key: 'mitsubachi',
  head: '#1e1913',
  thorax: '#3a3024',
  hair: '#a89870',
  leg: '#2a2018',
  // 節の 前の はしに 毛の 帯（はらの つけねがわは 黄土色が 広い）
  gaster: (_t, f) => (f > 0.74 ? '#8a7448' : '#1d1812'),
  pollen: true,
};

/** アフリカナイズドミツバチ（docs/visitors-research-10.md）：セイヨウミツバチと ほぼ 同じ 見た目 */
const AFRICANIZED_BEE: BeeLook = {
  key: 'afurikamitsubachi',
  head: '#241a10',
  thorax: '#6a4a26',
  hair: '#d8b878',
  leg: '#3a2814',
  // つけねがわの 節は あめ色で、うしろの ふちに 黒っぽい 帯。おしりの 先は 黒っぽい
  gaster: (t, f) => {
    if (f > 0.9) return '#c8a062';
    if (t >= 2) return f > 0.38 ? '#c48a2c' : '#2a1a0e';
    return f > 0.78 ? '#a06a24' : '#22160c';
  },
  pollen: false,
};

function HoneyBee({ anim, look, shadows = true }: { anim: AnimRef; look: BeeLook; shadows?: boolean }) {
  const body = useBodyMotion(anim, 0.6);
  const gaster = useRef<THREE.Group>(null);
  const fur = useMemo<MatOpts>(() => ({ roughness: 0.85, sheen: 0.45, sheenColor: look.hair }), [look]);
  const band = useMemo<MatOpts>(
    () => ({
      roughness: 0.6,
      sheen: 0.35,
      sheenColor: look.hair,
      map: ringPaint(look.key, BEE_GASTER[0], BEE_GASTER[1], (z) => {
        const [a, b, n] = BEE_SEGS;
        const t = ((z - a) / (b - a)) * n;
        if (t < 0 || t > n) return look.gaster(0, 0);
        return look.gaster(t, t - Math.floor(t));
      }),
    }),
    [look],
  );
  useFrame(() => {
    const a = anim.current;
    // はらを ゆっくり のびちぢみ（いきを している）
    if (gaster.current) gaster.current.scale.z = 1 + Math.sin(a.t * 4) * 0.035;
  });
  return (
    <group ref={body} position={[0, 0.015, 0]}>
      {/* 頭：前から 見ると 三角、大きな 目が 横に */}
      <Part geometry={GEO.sphere()} color={look.head} surface={fur} position={[0, 0.055, 0.105]} scale={[0.032, 0.03, 0.02]} castShadow={shadows} />
      {[1, -1].map((s) => (
        <group key={s}>
          <CompoundEye position={[s * 0.025, 0.06, 0.106]} size={[0.01, 0.024, 0.015]} color="#2a2018" />
          <Antenna position={[s * 0.008, 0.066, 0.122]} side={s as 1 | -1} length={0.075} thick={0.004} kind="filiform" color="#1a1410" anim={anim} rotation={[0.5, 0.3, 0]} />
        </group>
      ))}
      {/* むね：ふさふさの 毛 */}
      <Part geometry={bodyGeo('beeThorax', [[0.0, 0.012, 0.016, -0.012], [0.018, 0.033, 0.04, -0.03], [0.05, 0.036, 0.044, -0.034], [0.078, 0.03, 0.038, -0.028], [0.09, 0.016, 0.022, -0.014]], { nt: 2.2 })} color={look.thorax} surface={fur} position={[0, 0.05, 0]} castShadow={shadows} />
      <M color={look.leg} surface={fur} position={[0, 0.048, -0.006]} scale={[0.009, 0.009, 0.01]} />
      <group ref={gaster} position={[0, 0.046, 0]}>
        <Part
          geometry={bodyGeo('beeGaster', [[BEE_GASTER[0], 0, 0.004, -0.004], [-0.19, 0.016, 0.016, -0.016], [-0.15, 0.036, 0.034, -0.032], [-0.08, 0.042, 0.04, -0.038], [-0.035, 0.034, 0.034, -0.03], [BEE_GASTER[1], 0.014, 0.014, -0.012]], { segs: BEE_SEGS, rings: 50 })}
          color="#ffffff"
          surface={band}
          castShadow={shadows}
        />
      </group>
      {[1, -1].map((s) => (
        <group key={s}>
          <BeeWing anim={anim} side={s as 1 | -1} fore={false} />
          <BeeWing anim={anim} side={s as 1 | -1} fore />
        </group>
      ))}
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.022, 0.03, 0.07 - p * 0.025]} side={s as 1 | -1} pair={p} spec={BEE_LEG} color={look.leg} anim={anim} spread={0.35} />
        )),
      )}
      {/* 後ろあしの 花粉の だんご（花粉かご） */}
      {look.pollen
        ? [1, -1].map((s) => <M key={s} color="#e0a030" surface={{ roughness: 0.9 }} position={[s * 0.052, 0.034, -0.02]} scale={[0.01, 0.012, 0.015]} />)
        : null}
    </group>
  );
}

/** 黒っぽい からだに うすい 黄土色の 毛の 帯。後ろあしに 花粉の だんご */
export function Mitsubachi({ anim }: { anim: AnimRef }) {
  return <HoneyBee anim={anim} look={JAPANESE_BEE} />;
}

/* ───────────── アフリカナイズドミツバチ（キラービー。docs/visitors-research-10.md） ───────────── */

/** 群れの 1 ぴきずつの 飛びかた（半径・高さ・速さ・回る 向き） */
const SWARM = [
  { r: 0.25, y: 0.02, w: 1.1, dir: 1 },
  { r: 0.18, y: 0.15, w: 1.35, dir: -1 },
  { r: 0.29, y: -0.09, w: 0.9, dir: 1 },
  { r: 0.14, y: -0.02, w: 1.6, dir: -1 },
  { r: 0.22, y: 0.24, w: 1.2, dir: 1 },
] as const;

/** 群れの 中の 1 ぴき：まん中の まわりを ぶんぶん 飛びまわる。spray（タップ）で はやく、あらく なる */
function SwarmBee({ i, anim }: { i: number; anim: AnimRef }) {
  const ref = useRef<THREE.Group>(null);
  const own = useRef<CreatureAnim>({ ...newAnim(), t: i * 1.3, flap: 1 });
  const st = useRef({ th: (i / SWARM.length) * Math.PI * 2 });
  const p = SWARM[i]!;
  const at = (th: number, t: number, agit: number): [number, number, number] => {
    const r = p.r * (1 + agit * 0.2) + Math.sin(t * 2.3 + i) * 0.03;
    return [Math.cos(th) * r, p.y + Math.sin(t * 1.7 + i * 2) * (0.05 + agit * 0.06), Math.sin(th) * r * 0.75];
  };
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const a = own.current;
    const parent = anim.current;
    a.t += dt;
    a.flap = 1;
    a.startle = parent.startle;
    const agit = parent.spray;
    const s = st.current;
    // おこると はやく、ときどき ジグザグに 向きを かえる
    s.th += dt * p.w * p.dir * (1 + agit * 2.2) * (1 + Math.sin(a.t * 3 + i) * 0.25 * agit);
    const g = ref.current;
    if (!g) return;
    const [x, y, z] = at(s.th, a.t, agit);
    const [nx, , nz] = at(s.th + 0.05 * p.dir, a.t, agit);
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(nx - x, nz - z);
    // 曲がる 向きへ すこし かたむく
    g.rotation.z = -p.dir * 0.25;
  });
  const [x0, y0, z0] = at(st.current.th, own.current.t, 0);
  return (
    <group ref={ref} position={[x0, y0, z0]}>
      <HoneyBee anim={own} look={AFRICANIZED_BEE} shadows={false} />
    </group>
  );
}

/**
 * あめ色の からだに 黒っぽい 帯の ミツバチが 5 ひきの 小さな 群れで 来る。
 * ずかん・クイズの 標本と アリの すの 通りすがり（SoloContext）では 1 ぴきだけを 大きく 見せる。
 */
export function Afurikamitsubachi({ anim }: { anim: AnimRef }) {
  const solo = useContext(SoloContext);
  if (solo) return <HoneyBee anim={anim} look={AFRICANIZED_BEE} />;
  return (
    // 5 ひきぶんの 部品が 多いので、あしの 先は 省く
    <LiteContext.Provider value={true}>
      {SWARM.map((_, i) => (
        <SwarmBee key={i} i={i} anim={anim} />
      ))}
    </LiteContext.Provider>
  );
}

/* ───────────── キリギリス（オス） ───────────── */

const KATYDID_LEG: LegSpec = { femur: 0.075, tibia: 0.08, tarsus: 0.04, thick: 0.008, tarsi: 4, teeth: 3 };
const KATYDID_HIND: JumpLegSpec = { knee: [0.01, 0.09, -0.24], foot: [0.004, -0.15, 0.17], thick: [0.013, 0.022], shin: 0.0055, tarsus: 0.045, spines: 8 };

/** 大きな 頭：顔は たてに 長く、うしろへ まるく ふくらむ */
const katydidHeadGeo = () =>
  bodyGeo('katydidHead', [[-0.045, 0.036, 0.06, -0.03], [-0.015, 0.046, 0.072, -0.05], [0.02, 0.045, 0.07, -0.062], [0.045, 0.034, 0.05, -0.066], [0.056, 0, 0.02, -0.05]], { nt: 2.2 });

/** みじかい 前ばね（オス）：はらの まん中までで、つけねは こすりあわせて 鳴く 茶色の ところ */
const katydidWingGeo = () =>
  shellGeo('katydidWing', [[-0.17, 0.006, 0.004], [-0.15, 0.03, 0.02], [-0.08, 0.046, 0.034], [-0.01, 0.05, 0.038], [0.03, 0.04, 0.03]], { base: -0.022, nt: 2.4, suture: 0.002, rings: 22, radial: 18 });

function katydidWingMap() {
  return paint('katydidWing', 128, (g, s) => {
    g.fillStyle = '#8aa848';
    g.fillRect(0, 0, s, s);
    // せなかの まん中（鳴く ところ）は 茶色
    const grd = g.createLinearGradient(0, 0, s, 0);
    grd.addColorStop(0.3, 'rgba(130, 96, 50, 0)');
    grd.addColorStop(0.42, 'rgba(130, 96, 50, 0.9)');
    grd.addColorStop(0.58, 'rgba(130, 96, 50, 0.9)');
    grd.addColorStop(0.7, 'rgba(130, 96, 50, 0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s * 0.7);
    // わきに 黒い てん（ヒガシキリギリス）
    g.fillStyle = '#2a2418';
    for (let i = 0; i < 7; i++) {
      for (const x of [0.18, 0.82]) {
        g.beginPath();
        g.arc(x * s + Math.sin(i * 2.3) * s * 0.03, s * (0.15 + i * 0.12), s * 0.022, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** みどりの 太った バッタの なかま。からだより 長い 糸の ような 触角、とげの ある 長い あし */
export function Kirigirisu({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 1);
  const wing = useRef<THREE.Group>(null);
  const skin = useMemo<MatOpts>(() => ({ roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, bumpMap: grainBump(61, 64), bumpScale: 0.3 }), []);
  const wingSurf = useMemo<MatOpts>(() => ({ roughness: 0.5, clearcoat: 0.3, map: katydidWingMap(), normalMap: striaeNormal(9, 0.8), normalScale: 0.6 }), []);
  useFrame(() => {
    const a = anim.current;
    // 鳴く ときは 前ばねを すこし もちあげて こすりあわせる
    if (wing.current) wing.current.rotation.x = -0.05 - Math.abs(Math.sin(a.t * 26)) * 0.14 * a.sing;
  });
  return (
    <group ref={body} position={[0, 0.03, 0]}>
      <Part geometry={katydidHeadGeo()} color="#7fa63e" surface={skin} position={[0, 0.085, 0.18]} castShadow />
      <CompoundEye position={[0.038, 0.11, 0.19]} size={[0.014, 0.018, 0.016]} color="#6a5a3a" />
      <CompoundEye position={[-0.038, 0.11, 0.19]} size={[0.014, 0.018, 0.016]} color="#6a5a3a" />
      <Antenna position={[0.012, 0.13, 0.22]} side={1} length={0.62} thick={0.0035} kind="filiform" color="#8a7a4a" anim={anim} rotation={[0.25, 0.35, 0]} />
      <Antenna position={[-0.012, 0.13, 0.22]} side={-1} length={0.62} thick={0.0035} kind="filiform" color="#8a7a4a" anim={anim} rotation={[0.25, 0.35, 0]} />
      {/* 前胸：くらの ような 形で 長い。せなかに 茶色の すじ */}
      <Part geometry={saddleGeo(0.02)} color="#7aa03e" surface={skin} position={[0, 0.09, 0.085]} scale={[0.06, 0.06, 0.085]} castShadow />
      <group ref={wing} position={[0, 0.1, 0.02]}>
        <Part geometry={katydidWingGeo()} color="#ffffff" surface={wingSurf} castShadow />
      </group>
      {/* 太い はら */}
      <Part geometry={abdomenZ(8)} color="#8aae4a" surface={skin} position={[0, 0.07, -0.09]} scale={[0.052, 0.05, 0.15]} castShadow />
      {[1, -1].map((s) => (
        <M key={s} geo={GEO.cylinder()} color="#6a8a3a" position={[s * 0.012, 0.075, -0.245]} rotation={[Math.PI / 2 - 0.3, 0, s * 0.3]} scale={[0.004, 0.03, 0.004]} />
      ))}
      {[0, 1].map((p) => (
        <group key={p} position={[0, 0.045, 0.12 - p * 0.06]}>
          <Leg position={[0.035, 0, 0]} side={1} pair={p} spec={KATYDID_LEG} color="#7aa03e" anim={anim} spread={0.4} />
          <Leg position={[-0.035, 0, 0]} side={-1} pair={p} spec={KATYDID_LEG} color="#7aa03e" anim={anim} spread={0.4} />
        </group>
      ))}
      {[1, -1].map((s) => (
        <JumpLeg key={s} position={[s * 0.05, 0.07, 0.0]} side={s as 1 | -1} spec={KATYDID_HIND} color="#7ea442" shinColor="#6e9238" surface={skin} anim={anim} kick="spray" />
      ))}
    </group>
  );
}
