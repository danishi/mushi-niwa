import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GEO, mat, sharedGeo, SURF, type MatOpts } from '../three/materials';
import { paint, punctureNormal, ringPaint, veinWing } from '../three/textures';
import type { CreatureAnim } from './anim';
import { M, useBodyMotion } from './common';
import { bodyGeo, mergedGeo, segmentGeo, shapedTube, shapeGeo } from './geom';
import { Antenna, CompoundEye, Leg, Part, type LegSpec } from './parts';

/**
 * にわの おきゃくさんの 蚊と ハエ（docs/visitors-research-12.md・-15）：ヒトスジシマカ・ヒロズキンバエ・ツェツェバエ。
 * にわには おとなだけが 来て、幼虫（ボウフラ・ウジ）の すがたは ずかんでだけ 見られる（VISITOR_LARVAE）。
 * ハエ目なので はねは 2 枚。後ろばねは 小さな こん棒（平均棍）に かわって いる。
 * anim.flap: とぶ・はばたく、anim.walk: 歩く、anim.groom: 前あしを すりあわせる
 */
type AnimRef = { current: CreatureAnim };
type V3 = [number, number, number];

/** ハエ目の はね 1 枚。とまると 背中に たたみ、とぶ ときは 横へ ひらいて こまかく はばたく */
function DipteranWing({
  anim,
  side,
  geo,
  material,
  position,
  size,
  rest,
  beat,
  lift = 0.06,
}: {
  anim: AnimRef;
  side: 1 | -1;
  geo: THREE.BufferGeometry;
  material: THREE.Material;
  position: V3;
  size: [number, number];
  /** とまって いる ときの 向き（π/2 で まうしろ） */
  rest: number;
  /** 1 秒あたりの はばたきの はやさ（見た目の 目安） */
  beat: number;
  /** とまって いる ときの 先の もちあがり（- で はらに そって さげる） */
  lift?: number;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const a = anim.current;
    const g = ref.current;
    if (!g) return;
    const open = a.flap;
    g.rotation.y = THREE.MathUtils.lerp(rest, 0.25, open);
    g.rotation.z = open * Math.sin(a.t * beat) * 0.85 + (1 - open) * lift;
  });
  return (
    <group position={[side * position[0], position[1], position[2]]} scale={[side, 1, 1]}>
      <group ref={ref}>
        <group rotation={[-Math.PI / 2, 0, 0]} scale={[size[0], size[1], 1]}>
          <mesh geometry={geo} material={material} />
        </group>
      </group>
    </group>
  );
}

/** 平均棍（後ろばねが かわった 小さな こん棒）。はばたきと いっしょに ふるえる */
function Haltere({ anim, side, position, size, color }: { anim: AnimRef; side: 1 | -1; position: V3; size: number; color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const a = anim.current;
    if (ref.current) ref.current.rotation.x = a.flap * Math.sin(a.t * 90 + 1.5) * 0.6;
  });
  return (
    <group position={[side * position[0], position[1], position[2]]} rotation={[0, 0, side * 0.9]}>
      <group ref={ref}>
        <M geo={GEO.cylinder()} color={color} position={[0, size * 0.5, 0]} scale={[size * 0.08, size, size * 0.08]} />
        <M color={color} surface={{ roughness: 0.5 }} position={[0, size, 0]} scale={size * 0.28} />
      </group>
    </group>
  );
}

/* ───────────── ヒトスジシマカ（メス） ───────────── */

/** 細長い はね（ふちに こまかい 毛、翅脈に そって 鱗） */
const mosquitoWing = (s: THREE.Shape) => {
  s.moveTo(0, 0.01);
  s.bezierCurveTo(0.25, 0.1, 0.75, 0.12, 1, 0.04);
  s.bezierCurveTo(1.02, -0.02, 0.6, -0.08, 0.2, -0.05);
  s.bezierCurveTo(0.08, -0.04, 0.02, -0.02, 0, -0.01);
};

/** あしの 道すじ（右がわ。つけね → ひざ → ふ節の 先）。後ろあしの 先は 上へ そりあげる（ヤブカの とまりかた） */
const KA_LEGS: Array<Array<V3>> = [
  [[0.008, -0.02, 0.04], [0.03, -0.028, 0.066], [0.05, -0.032, 0.09], [0.064, -0.08, 0.108], [0.074, -0.13, 0.124], [0.08, -0.175, 0.146], [0.082, -0.205, 0.165]],
  [[0.01, -0.024, 0.016], [0.04, -0.03, 0.016], [0.07, -0.03, 0.012], [0.098, -0.08, 0.0], [0.116, -0.13, -0.01], [0.126, -0.175, -0.02], [0.13, -0.205, -0.024]],
  [[0.01, -0.024, -0.004], [0.034, -0.03, -0.03], [0.06, -0.032, -0.06], [0.08, -0.058, -0.11], [0.09, -0.074, -0.16], [0.09, -0.05, -0.21], [0.084, 0.0, -0.25]],
];

/** あしの もよう：黒に、ひざの 白い 点と ふ節の 白い 輪（後ろあしの 先は まっしろ）。shapedTube の v が つけね → 先 */
function kaLegMap(hind: boolean) {
  return paint(`kaLeg:${hind ? 'hind' : 'fore'}`, 64, (g, s) => {
    for (let r = 0; r < s; r++) {
      const t = 1 - (r + 0.5) / s;
      let white = t > 0.27 && t < 0.31;
      if (t > 0.6) white = ((t - 0.6) / 0.085) % 1 < 0.32;
      if (hind && t > 0.9) white = true;
      g.fillStyle = white ? '#e8ecee' : '#141418';
      g.fillRect(0, r, s, 1);
    }
  });
}

const kaLegGeo = (pair: number) =>
  sharedGeo(`kaLeg:${pair}`, () => shapedTube(KA_LEGS[pair]!, (t) => {
    const r = 0.0034 * (1 - t * 0.6);
    return [r, r];
  }, 40, 6));

export function Hitosujishimaka({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.3);
  const legs = useRef<Array<THREE.Group | null>>([]);
  const scales = useMemo<MatOpts>(() => ({ roughness: 0.55, sheen: 0.5, sheenColor: '#7a7a88' }), []);
  const abd = useMemo<MatOpts>(
    () => ({
      roughness: 0.5,
      sheen: 0.5,
      sheenColor: '#8a8a98',
      // 節の つけねに 細い 白い 帯
      map: ringPaint('hitosujishimaka', -0.17, -0.016, (z) => {
        const t = ((z + 0.165) / 0.143) * 8;
        return t > 0 && t < 8 && t % 1 > 0.87 ? '#d8dce0' : '#121216';
      }),
    }),
    [],
  );
  const foreLeg = useMemo(() => mat('#ffffff', { map: kaLegMap(false), roughness: 0.55 }), []);
  const hindLeg = useMemo(() => mat('#ffffff', { map: kaLegMap(true), roughness: 0.55 }), []);
  const wingMat = useMemo(() => mat('#ffffff', { map: veinWing('#cfd4d8', '#4a4a52', 0.3), opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, roughness: 0.2 }), []);
  useFrame(() => {
    const a = anim.current;
    // あしは ぶらさげた まま ゆらゆら。さわると ちぢめる
    legs.current.forEach((g, i) => {
      if (!g) return;
      const pair = i % 3;
      g.rotation.x = Math.sin(a.t * 2.2 + pair * 1.3) * 0.05 * (0.4 + a.flap) - a.startle * 0.25;
      g.rotation.z = a.startle * 0.2;
    });
  });
  return (
    <group ref={body}>
      {/* むね：もりあがった 黒い むねに、まん中の 白い すじ 1 本（名前の もと） */}
      <Part
        geometry={bodyGeo('kaThorax', [[-0.025, 0.008, 0.012, -0.01], [-0.012, 0.024, 0.03, -0.022], [0.012, 0.028, 0.04, -0.026], [0.035, 0.024, 0.036, -0.022], [0.05, 0.01, 0.018, -0.01]], { nt: 2.2 })}
        color="#121216"
        surface={scales}
        castShadow
      />
      <M color="#eef0f2" surface={{ roughness: 0.6 }} position={[0, 0.038, 0.014]} rotation={[0.12, 0, 0]} scale={[0.0035, 0.004, 0.024]} />
      {[1, -1].map((s) => (
        <M key={s} color="#e4e8ea" surface={{ roughness: 0.6 }} position={[s * 0.024, -0.006, 0.012]} scale={[0.004, 0.009, 0.012]} />
      ))}
      {/* はら：細長く、節の つけねに 白い 帯 */}
      <Part
        geometry={bodyGeo('kaAbdomen', [[-0.17, 0.003, 0.004, -0.003], [-0.16, 0.011, 0.012, -0.01], [-0.12, 0.016, 0.017, -0.015], [-0.07, 0.018, 0.019, -0.017], [-0.03, 0.015, 0.016, -0.014], [-0.016, 0.008, 0.009, -0.008]], { segs: [-0.165, -0.022, 8, 0.07] })}
        color="#ffffff"
        surface={abd}
        position={[0, -0.004, 0]}
        castShadow
      />
      {/* あたま：大きな 複眼が まわりを つつむ。あたまの てっぺんに 白い 鱗 */}
      <Part geometry={GEO.sphere()} color="#16161a" surface={scales} position={[0, 0.004, 0.066]} scale={[0.019, 0.018, 0.016]} />
      {[1, -1].map((s) => (
        <group key={s}>
          <CompoundEye position={[s * 0.011, 0.005, 0.069]} size={[0.011, 0.016, 0.013]} color="#18181c" />
          <Antenna position={[s * 0.004, 0.008, 0.08]} side={s as 1 | -1} length={0.07} thick={0.0022} kind="filiform" color="#1a1a1e" anim={anim} rotation={[0.2, 0.35, 0]} />
          {/* みじかい 小あごひげ（先が 白い） */}
          <M geo={GEO.cylinder()} color="#141418" position={[s * 0.004, -0.004, 0.089]} rotation={[1.25, 0, 0]} scale={[0.0022, 0.018, 0.0022]} />
          <M color="#e8ecee" position={[s * 0.004, -0.0065, 0.098]} scale={[0.0026, 0.0026, 0.004]} />
        </group>
      ))}
      <M color="#e8ecee" surface={{ roughness: 0.6 }} position={[0, 0.02, 0.062]} scale={[0.006, 0.003, 0.007]} />
      {/* ながい くち（口吻）：まえ下へ のびる */}
      <Part geometry={sharedGeo('kaProboscis', () => shapedTube([[0, -0.004, 0.08], [0, -0.014, 0.13], [0, -0.03, 0.185]], (t) => [0.0026 - t * 0.0008, 0.0026 - t * 0.0008], 12, 6))} color="#141418" surface={scales} />
      {/* はね 2 枚と 平均棍 */}
      {[1, -1].map((s) => (
        <group key={s}>
          <DipteranWing anim={anim} side={s as 1 | -1} geo={shapeGeo('kaWing', mosquitoWing)} material={wingMat} position={[0.012, 0.03, 0.02]} size={[0.15, 0.17]} rest={Math.PI / 2 - 0.06} beat={120} />
          <Haltere anim={anim} side={s as 1 | -1} position={[0.016, 0.012, -0.018]} size={0.016} color="#cfcab0" />
        </group>
      ))}
      {/* ながい あし 6 本（ふ節に 白い 輪） */}
      {[1, -1].map((s, si) =>
        [0, 1, 2].map((p) => (
          <group key={`${s}${p}`} scale={[s, 1, 1]}>
            <group
              ref={(g) => {
                legs.current[si * 3 + p] = g;
              }}
              position={KA_LEGS[p]![0]}
            >
              <mesh geometry={kaLegGeo(p)} material={p === 2 ? hindLeg : foreLeg} position={KA_LEGS[p]![0]!.map((v) => -v) as V3} />
            </group>
          </group>
        )),
      )}
    </group>
  );
}

/* ───────────── ボウフラ（ヒトスジシマカの 幼虫。ずかんでだけ） ───────────── */

const BOUFURA_N = 8;

/** 毛の ふさ（細い 円すいを 何本か まとめる。つけねが 原点） */
const tuftGeo = (key: string, n: number, len: number, spread: number) =>
  mergedGeo(`tuft:${key}`, () =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / Math.max(1, n - 1) - 0.5) * spread;
      return new THREE.ConeGeometry(0.0012, len, 4).translate(0, len / 2, 0).rotateZ(-a);
    }),
  );

/** 水の 中で 体を くねらせる ボウフラ。頭・ひらたい 胸・8 節の はら、おしりに 呼吸管 */
export function Boufura({ anim }: { anim: AnimRef }) {
  const segs = useRef<Array<THREE.Group | null>>([]);
  const tail = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const skin = useMemo<MatOpts>(() => ({ ...SURF.softSkin(), roughness: 0.35 }), []);
  const hair = useMemo(() => mat('#d8d0b8', { roughness: 0.6, opacity: 0.85, depthWrite: false }), []);
  const step = 0.026;
  const r = (i: number) => 0.016 - i * 0.0007;
  const bend = (a: CreatureAnim, i: number) => {
    // 体を 左右に 大きく ふって およぐ（棒振り）。後ろほど 大きく ふれる
    const amp = 0.012 + a.walk * 0.05 + a.startle * 0.04;
    return Math.sin(a.t * 7 - i * 0.75) * amp * (0.2 + i / BOUFURA_N);
  };
  useFrame(() => {
    const a = anim.current;
    for (let i = 0; i < BOUFURA_N; i++) {
      const g = segs.current[i];
      if (!g) continue;
      g.position.x = bend(a, i);
      g.rotation.y = (bend(a, i + 0.5) - bend(a, i - 0.5)) / step;
    }
    if (tail.current) {
      tail.current.position.x = bend(a, BOUFURA_N);
      tail.current.rotation.y = (bend(a, BOUFURA_N) - bend(a, BOUFURA_N - 1)) / step;
    }
    if (head.current) head.current.position.x = bend(a, -1.5) * 0.5;
  });
  const z0 = 0.05;
  return (
    <group position={[0, 0.028, 0]}>
      <group ref={head}>
        {/* あたま：小さく 茶色い。目と、口の まわりの ブラシ（えさを かきよせる） */}
        <Part geometry={GEO.sphere()} color="#5a4a32" surface={SURF.chitin(0.4)} position={[0, 0, 0.128]} scale={[0.018, 0.013, 0.017]} castShadow />
        {[1, -1].map((s) => (
          <group key={s}>
            <M color="#121010" surface={SURF.eye()} position={[s * 0.012, 0.004, 0.13]} scale={0.0035} />
            <mesh geometry={tuftGeo('brush', 6, 0.016, 1.4)} material={hair} position={[s * 0.007, -0.004, 0.142]} rotation={[1.3, 0, s * 0.4]} />
            <Antenna position={[s * 0.01, 0.004, 0.138]} side={s as 1 | -1} length={0.016} thick={0.0016} kind="filiform" color="#6a5a40" anim={anim} rotation={[0.1, 0.5, 0]} />
          </group>
        ))}
        {/* むね：はらより ずっと ひらたく 大きい。横に 毛の ふさ */}
        <Part geometry={GEO.sphere()} color="#a8a48e" surface={skin} position={[0, 0, 0.09]} scale={[0.03, 0.021, 0.028]} castShadow />
        {[1, -1].map((s) =>
          [0.075, 0.1].map((z) => <mesh key={`${s}${z}`} geometry={tuftGeo('chest', 4, 0.03, 0.8)} material={hair} position={[s * 0.03, 0, z]} rotation={[0, 0, -s * 1.4]} />),
        )}
      </group>
      {/* はら 8 節。くねくね ふれる */}
      {Array.from({ length: BOUFURA_N }, (_, i) => (
        <group
          key={i}
          ref={(g) => {
            segs.current[i] = g;
          }}
          position={[0, 0, z0 - i * step]}
        >
          <group scale={[r(i), r(i) * 0.95, step * 0.6]}>
            <Part geometry={segmentGeo()} color={i % 2 ? '#a29e88' : '#a8a48e'} surface={skin} castShadow={i % 3 === 0} />
          </group>
          {[1, -1].map((s) => (
            <mesh key={s} geometry={tuftGeo('side', 3, 0.022, 0.5)} material={hair} position={[s * r(i) * 0.9, 0, 0]} rotation={[0, 0, -s * 1.5]} />
          ))}
        </group>
      ))}
      {/* おしり：ななめ上へ のびる 呼吸管（ここを 水面に だして 息を する）と、うしろへ のびる 鰓 */}
      <group ref={tail} position={[0, 0, z0 - BOUFURA_N * step]}>
        <Part geometry={sharedGeo('kaSiphon', () => shapedTube([[0, 0.004, 0.006], [0, 0.018, -0.02], [0, 0.034, -0.045]], () => [0.0055, 0.0055], 8, 8))} color="#4a3a24" surface={SURF.chitin(0.5)} />
        <mesh geometry={tuftGeo('siphon', 5, 0.014, 1.2)} material={hair} position={[0, 0.034, -0.045]} rotation={[-0.9, 0, 0]} />
        {[1, -1].map((s) =>
          [1, -1].map((u) => (
            <M key={`${s}${u}`} color="#d8d8c8" surface={{ roughness: 0.3, opacity: 0.6, depthWrite: false }} position={[s * 0.004, u * 0.003 - 0.004, -0.012]} rotation={[u * 0.2, s * 0.2, 0]} scale={[0.0025, 0.0025, 0.011]} />
          )),
        )}
        <mesh geometry={tuftGeo('tail', 5, 0.02, 1.0)} material={hair} position={[0, -0.006, -0.006]} rotation={[-1.9, 0, 0]} />
      </group>
    </group>
  );
}

/* ───────────── ヒロズキンバエ ───────────── */

const FLY_LEG: LegSpec = { femur: 0.05, tibia: 0.052, tarsus: 0.045, thick: 0.0085, tarsi: 5 };

const flyWing = (s: THREE.Shape) => {
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.3, 0.16, 0.8, 0.2, 1, 0.06);
  s.bezierCurveTo(1.0, -0.06, 0.55, -0.16, 0.18, -0.1);
  s.bezierCurveTo(0.08, -0.07, 0.02, -0.03, 0, -0.02);
};

/** 黒い 剛毛（短い とげの ような 毛）を まとめた もの。[位置, うしろへの たおれ] */
const bristleGeo = (key: string, pts: Array<[number, number, number, number]>, len: number) =>
  mergedGeo(`bristle:${key}`, () => pts.map(([x, y, z, tilt]) => new THREE.ConeGeometry(0.0016, len, 4).translate(0, len / 2, 0).rotateX(-tilt).rotateZ(-x * 8).translate(x, y, z)));

export function Hirozukinbae({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.5);
  const metal = useMemo<MatOpts>(() => ({ roughness: 0.2, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.7, normalMap: punctureNormal(5, 1), normalScale: 0.2 }), []);
  const wingMat = useMemo(() => mat('#ffffff', { map: veinWing('#eef2ee', '#6a5030', 0.18), opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, roughness: 0.12 }), []);
  const bristle = useMemo(() => mat('#101010', { roughness: 0.5 }), []);
  return (
    <group ref={body} position={[0, 0.015, 0]}>
      {/* むね：ぴかぴかの 金属の みどり。せなかに 黒い 剛毛 */}
      <Part
        geometry={bodyGeo('flyThorax', [[-0.006, 0.018, 0.03, -0.012], [0.01, 0.038, 0.05, -0.025], [0.04, 0.042, 0.055, -0.028], [0.065, 0.036, 0.048, -0.022], [0.08, 0.02, 0.03, -0.012]], { nt: 2.4 })}
        color="#2c8644"
        surface={metal}
        position={[0, 0.05, 0]}
        castShadow
      />
      <M color="#2f8a46" surface={metal} position={[0, 0.088, -0.006]} scale={[0.022, 0.01, 0.014]} />
      <mesh
        geometry={bristleGeo('flyThorax', [[-0.02, 0.1, 0.05, 0.7], [0.02, 0.1, 0.05, 0.7], [-0.03, 0.096, 0.025, 0.8], [0.03, 0.096, 0.025, 0.8], [-0.012, 0.102, 0.01, 0.9], [0.012, 0.102, 0.01, 0.9], [-0.036, 0.085, 0.06, 0.5], [0.036, 0.085, 0.06, 0.5], [-0.01, 0.094, -0.01, 1.1], [0.01, 0.094, -0.01, 1.1]], 0.016)}
        material={bristle}
      />
      {/* はら：まるくて みどり〜どうの いろ。おしりに 剛毛 */}
      <Part
        geometry={bodyGeo('flyAbdomen', [[-0.11, 0.006, 0.008, -0.004], [-0.1, 0.026, 0.026, -0.016], [-0.07, 0.044, 0.038, -0.024], [-0.035, 0.046, 0.04, -0.025], [-0.01, 0.036, 0.032, -0.02], [0.0, 0.02, 0.02, -0.012]], { segs: [-0.1, -0.005, 3, 0.05] })}
        color="#3c8a3a"
        surface={metal}
        position={[0, 0.05, 0]}
        castShadow
      />
      <mesh
        geometry={bristleGeo('flyAbdomen', [[-0.02, 0.078, -0.09, 1.3], [0.02, 0.078, -0.09, 1.3], [-0.03, 0.074, -0.075, 1.2], [0.03, 0.074, -0.075, 1.2], [0, 0.072, -0.1, 1.4]], 0.014)}
        material={bristle}
      />
      {/* あたま：あかちゃいろの 大きな 複眼が ほとんど。顔は 銀色っぽい */}
      <Part geometry={GEO.sphere()} color="#6e6e62" surface={{ roughness: 0.35, sheen: 0.8, sheenColor: '#e8e8e0' }} position={[0, 0.054, 0.096]} scale={[0.036, 0.038, 0.02]} castShadow />
      {[1, -1].map((s) => (
        <group key={s}>
          {/* 頭の ほとんどを おおう 複眼（まえから 見ると 顔は 細い すじだけ） */}
          <CompoundEye position={[s * 0.021, 0.058, 0.1]} size={[0.024, 0.037, 0.024]} color="#6a2a1c" />
          {/* 顔の くぼみに たれさがる 触角と、毛の ような 触角刺毛 */}
          <M color="#4a4034" position={[s * 0.004, 0.05, 0.114]} rotation={[0.25, 0, 0]} scale={[0.003, 0.012, 0.003]} />
          <M geo={GEO.cylinder()} color="#2a2420" position={[s * 0.007, 0.05, 0.117]} rotation={[0.6, 0, s * 0.6]} scale={[0.0007, 0.013, 0.0007]} />
        </group>
      ))}
      <M color="#2a1a12" position={[0, 0.088, 0.09]} scale={[0.007, 0.004, 0.012]} />
      {/* 黄色い くち：先の スポンジの ような ところで なめる */}
      <M geo={GEO.cylinder()} color="#b89a38" surface={{ roughness: 0.6 }} position={[0, 0.026, 0.108]} rotation={[0.35, 0, 0]} scale={[0.005, 0.022, 0.005]} />
      <M color="#c8a840" surface={{ roughness: 0.7 }} position={[0, 0.014, 0.113]} scale={[0.009, 0.004, 0.008]} />
      {/* はね 2 枚：とまると せなかで ハの字に たたむ。後ろには 平均棍 */}
      {[1, -1].map((s) => (
        <group key={s}>
          <DipteranWing anim={anim} side={s as 1 | -1} geo={shapeGeo('flyWing', flyWing)} material={wingMat} position={[0.022, 0.098, 0.04]} size={[0.17, 0.2]} rest={Math.PI / 2 - 0.42} beat={95} />
          <Haltere anim={anim} side={s as 1 | -1} position={[0.034, 0.07, -0.006]} size={0.014} color="#e0d8a8" />
        </group>
      ))}
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => <Leg key={`${p}${s}`} position={[s * 0.024, 0.032, 0.074 - p * 0.03]} side={s as 1 | -1} pair={p} spec={FLY_LEG} color="#141414" anim={anim} spread={0.35} />),
      )}
    </group>
  );
}

/* ───────────── ウジ（ヒロズキンバエの 幼虫。ずかんでだけ） ───────────── */

const UJI_N = 12;

/** あしの ない、前が とがった 白い ウジ。体の 波（ぜん動）で 進む。おしりの 平らな 面に 2 つの 気門 */
export function Uji({ anim }: { anim: AnimRef }) {
  const segs = useRef<Array<THREE.Group | null>>([]);
  const skin = useMemo<MatOpts>(() => ({ ...SURF.softSkin(), roughness: 0.32 }), []);
  const step = 0.027;
  // 前が 細く とがり、後ろは 太くて 平らに 切れる（体長は はばの 4 倍 ほど）
  const radius = (i: number) => (i < 6 ? 0.008 + i * 0.0048 : i < 10 ? 0.032 : 0.032 - (i - 9) * 0.003);
  useFrame(() => {
    const a = anim.current;
    const move = 0.25 + a.walk;
    let z = (UJI_N - 1) * step * 0.5 + 0.02;
    for (let i = 0; i < UJI_N; i++) {
      const g = segs.current[i];
      // 後ろから 前へ ながれる ちぢみの 波。ちぢんだ 節は 太く みじかく なる
      const w = Math.max(0, Math.sin(a.t * 4 * move + i * 0.8)) * 0.35 * move;
      const len = step * (1 - w * 0.5) * (1 - a.startle * 0.12);
      if (g) {
        g.position.set(Math.sin(a.t * 1.3 + i * 0.4) * 0.003 * (i < 4 ? a.look + 0.5 : 0), radius(i), z - len / 2);
        g.scale.set(1 + w * 0.15, 1 + w * 0.12, 1 - w * 0.4);
      }
      z -= len;
    }
  });
  return (
    <group>
      {Array.from({ length: UJI_N }, (_, i) => (
        <group
          key={i}
          ref={(g) => {
            segs.current[i] = g;
          }}
          position={[0, radius(i), (UJI_N / 2 - i) * step]}
        >
          <group scale={[radius(i), radius(i) * 0.96, step * 0.62]}>
            <Part geometry={segmentGeo()} color={i % 2 ? '#efe4c8' : '#f2e8d0'} surface={skin} castShadow={i % 3 === 0} />
          </group>
          {/* いちばん 前：黒い 口かぎ（えさを かきとる） */}
          {i === 0 ? (
            <>
              {[1, -1].map((s) => (
                <M key={s} geo={GEO.cone()} color="#1a1410" surface={SURF.chitin(0.6)} position={[s * 0.002, -0.002, 0.016]} rotation={[Math.PI / 2 + 0.3, 0, 0]} scale={[0.0016, 0.008, 0.0016]} />
              ))}
            </>
          ) : null}
          {/* いちばん 後ろ：平らな 面に 茶色い 気門が 2 つ */}
          {i === UJI_N - 1 ? (
            <>
              <M color="#ece0c4" surface={skin} position={[0, 0, -step * 0.45]} scale={[radius(i) * 0.9, radius(i) * 0.85, 0.004]} />
              {[1, -1].map((s) => (
                <M key={s} color="#6a4a22" surface={SURF.chitin(0.4)} position={[s * 0.008, 0.003, -step * 0.5]} scale={[0.0055, 0.0065, 0.003]} />
              ))}
            </>
          ) : null}
        </group>
      ))}
    </group>
  );
}

/* ───────────── ツェツェバエ（docs/visitors-research-15.md） ───────────── */

const TSETSE_LEG: LegSpec = { femur: 0.052, tibia: 0.054, tarsus: 0.045, thick: 0.0085, tarsi: 5 };

/** 舌の ように 長い はね（前の ふちが -y、うしろの ふちが +y） */
const tsetseWing = (s: THREE.Shape) => {
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.18, 0.17, 0.7, 0.21, 0.94, 0.08);
  s.bezierCurveTo(1.03, 0.02, 1.0, -0.07, 0.88, -0.11);
  s.bezierCurveTo(0.6, -0.17, 0.2, -0.12, 0, -0.02);
};
const TSETSE_WING_BOX: [number, number, number, number] = [0, -0.15, 1, 0.17];

/** はねの もよう：うすい 茶色に 翅脈。まん中に 手おの（hatchet）の 形の 部屋 */
function tsetseWingMap() {
  return paint('tsetseWing', 256, (g, s) => {
    const X = (x: number) => ((x - TSETSE_WING_BOX[0]) / (TSETSE_WING_BOX[2] - TSETSE_WING_BOX[0])) * s;
    const Y = (y: number) => (1 - (y - TSETSE_WING_BOX[1]) / (TSETSE_WING_BOX[3] - TSETSE_WING_BOX[1])) * s;
    g.fillStyle = '#cbbfa8';
    g.fillRect(0, 0, s, s);
    const line = (w: number, color: string, pts: Array<[number, number]>, close = false) => {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      if (close) g.closePath();
      g.stroke();
    };
    const vein = '#5a4428';
    // 前の ふちの 太い 脈
    line(9, vein, [[0, -0.02], [0.2, -0.1], [0.55, -0.135], [0.88, -0.11], [0.97, -0.04]]);
    line(3, vein, [[0, 0], [0.25, -0.065], [0.6, -0.1], [0.8, -0.115]]);
    line(3, vein, [[0, 0.005], [0.3, -0.035], [0.7, -0.06], [0.95, -0.06]]);
    line(3, vein, [[0.05, 0.02], [0.3, 0.09], [0.5, 0.15]]);
    line(3, vein, [[0.72, 0.06], [0.86, 0.09], [0.93, 0.08]]);
    // 手おのの 形の 部屋：つけねがわが 細い 柄、先がわが ひろい 刃
    const hatchet: Array<[number, number]> = [[0.2, 0.005], [0.42, -0.005], [0.56, -0.05], [0.68, -0.045], [0.72, 0.06], [0.52, 0.065], [0.4, 0.03], [0.2, 0.025]];
    g.fillStyle = 'rgba(236,228,208,0.8)';
    g.beginPath();
    hatchet.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
    g.fill();
    line(4, vein, hatchet, true);
  });
}

/** 触角の えだわかれした 毛（端刺）：1 本の じくの 上がわに こまかい 毛が ならぶ */
const aristaGeo = () =>
  mergedGeo('tsetseArista', () => [
    new THREE.CylinderGeometry(0.0006, 0.0009, 0.028, 4).translate(0, 0.014, 0),
    ...Array.from({ length: 8 }, (_, i) => new THREE.CylinderGeometry(0.0003, 0.0004, 0.008, 3).translate(0, 0.004, 0).rotateX(-0.9).translate(0, 0.005 + i * 0.0028, 0)),
  ]);

/** 灰茶色の 吸血バエ。とまると はねを 1 枚の ように かさね、口を まっすぐ 前へ のばす。血を すう ところは 描かない */
export function Tsetsebae({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.5);
  const thorax = useMemo<MatOpts>(
    () => ({
      roughness: 0.7,
      sheen: 0.4,
      sheenColor: '#c8bca4',
      // 灰茶に こい たての すじ（背中は u = 0.5）
      map: paint('tsetseThorax', 128, (g, s) => {
        g.fillStyle = '#8c7c64';
        g.fillRect(0, 0, s, s);
        for (const [u, w] of [[0.44, 0.022], [0.56, 0.022], [0.35, 0.035], [0.65, 0.035]] as const) {
          g.fillStyle = 'rgba(58,44,30,0.75)';
          g.fillRect((u - w / 2) * s, s * 0.12, w * s, s * 0.3);
          g.fillRect((u - w / 2) * s, s * 0.5, w * s, s * 0.34);
        }
      }),
    }),
    [],
  );
  const abdomen = useMemo<MatOpts>(
    () => ({
      roughness: 0.55,
      clearcoat: 0.25,
      // 黄土色の 節ごとに こげ茶の 帯。まん中は とぎれる
      map: paint('tsetseAbdomen', 256, (g, s) => {
        for (let y = 0; y < s; y++) {
          const v = 1 - (y + 0.5) / s;
          const t = (0.5 - 0.5 * Math.cos(Math.PI * v)) * 6;
          const f = 1 - (t % 1);
          for (let x = 0; x < s; x += 2) {
            const u = (x + 0.5) / s;
            const mid = Math.abs(u - 0.5);
            const dark = t < 5 && f < 0.6 && mid > 0.035 + f * 0.03 && mid < 0.23;
            g.fillStyle = dark ? '#4e3a26' : '#b8945c';
            g.fillRect(x, y, 2, 1);
          }
        }
      }),
    }),
    [],
  );
  const wingMat = useMemo(() => mat('#ffffff', { map: tsetseWingMap(), opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, roughness: 0.25 }), []);
  const bristle = useMemo(() => mat('#241a12', { roughness: 0.5 }), []);
  return (
    <group ref={body} position={[0, 0.015, 0]}>
      <Part
        geometry={bodyGeo('tsetseThorax', [[-0.012, 0.016, 0.028, -0.012], [0.006, 0.036, 0.044, -0.025], [0.036, 0.042, 0.05, -0.028], [0.066, 0.036, 0.043, -0.022], [0.082, 0.018, 0.026, -0.01]], { nt: 2.4 })}
        color="#ffffff"
        surface={thorax}
        position={[0, 0.05, 0]}
        castShadow
      />
      <M color="#94846a" surface={{ roughness: 0.7 }} position={[0, 0.082, -0.01]} scale={[0.021, 0.01, 0.014]} />
      <mesh
        geometry={bristleGeo('tsetseThorax', [[-0.024, 0.092, 0.05, 0.7], [0.024, 0.092, 0.05, 0.7], [-0.032, 0.086, 0.025, 0.8], [0.032, 0.086, 0.025, 0.8], [-0.012, 0.09, -0.012, 1.1], [0.012, 0.09, -0.012, 1.1]], 0.013)}
        material={bristle}
      />
      {/* はら：平たい たまご形 */}
      <Part
        geometry={bodyGeo('tsetseAbdomen', [[-0.135, 0.004, 0.006, -0.004], [-0.125, 0.022, 0.018, -0.012], [-0.09, 0.042, 0.028, -0.02], [-0.05, 0.046, 0.032, -0.024], [-0.015, 0.034, 0.028, -0.02], [0, 0.018, 0.018, -0.012]], { segs: [-0.13, -0.004, 6, 0.05] })}
        color="#ffffff"
        surface={abdomen}
        position={[0, 0.046, 0]}
        castShadow
      />
      {/* あたま：左右の 目は はなれて いる */}
      <Part geometry={GEO.sphere()} color="#9c8c70" surface={{ roughness: 0.6, sheen: 0.6, sheenColor: '#e0d8c0' }} position={[0, 0.054, 0.098]} scale={[0.036, 0.034, 0.021]} castShadow />
      {[1, -1].map((s) => (
        <group key={s}>
          <CompoundEye position={[s * 0.026, 0.057, 0.1]} size={[0.015, 0.029, 0.02]} color="#4a2a1e" />
          <M color="#8a744e" position={[s * 0.006, 0.053, 0.119]} rotation={[0.25, 0, s * 0.1]} scale={[0.0036, 0.013, 0.0036]} />
          <group position={[s * 0.008, 0.058, 0.121]} rotation={[0.9, 0, -s * 0.8]}>
            <mesh geometry={aristaGeo()} material={bristle} />
          </group>
        </group>
      ))}
      {/* 口：つけねが まるく ふくらみ、細長く まっすぐ 前へ。わきの ひげ（さや）が そえられる */}
      <M color="#6a4e30" surface={SURF.chitin(0.4)} position={[0, 0.03, 0.108]} scale={[0.0085, 0.0085, 0.012]} />
      <Part geometry={sharedGeo('tsetseProboscis', () => shapedTube([[0, 0.03, 0.108], [0, 0.031, 0.15], [0, 0.033, 0.188]], (t) => [0.0036 - t * 0.0018, 0.0036 - t * 0.0018], 10, 8))} color="#4a3420" surface={SURF.chitin(0.5)} />
      {[1, -1].map((s) => (
        <Part key={s} geometry={sharedGeo(`tsetsePalp:${s}`, () => shapedTube([[s * 0.004, 0.034, 0.11], [s * 0.0044, 0.035, 0.15], [s * 0.004, 0.0365, 0.182]], () => [0.0022, 0.003], 8, 6))} color="#7a6040" />
      ))}
      {/* はね：とまると 左右が ぴったり かさなる（左を すこし 上に） */}
      {[1, -1].map((s) => (
        <group key={s}>
          <DipteranWing anim={anim} side={s as 1 | -1} geo={shapeGeo('tsetseWing', tsetseWing)} material={wingMat} position={[0.008, s > 0 ? 0.087 : 0.0905, 0.036]} size={[0.215, 0.25]} rest={Math.PI / 2} beat={100} lift={-0.07} />
          <Haltere anim={anim} side={s as 1 | -1} position={[0.034, 0.066, -0.006]} size={0.014} color="#e0d8a8" />
        </group>
      ))}
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => <Leg key={`${p}${s}`} position={[s * 0.024, 0.032, 0.072 - p * 0.03]} side={s as 1 | -1} pair={p} spec={TSETSE_LEG} color="#9a7848" anim={anim} spread={0.35} />),
      )}
    </group>
  );
}

/** ツェツェバエの 幼虫（ずかんでだけ）：クリーム色の ころんと した たる形。おしりに 黒い こぶが 2 つ（息を する ところ） */
export function TsetseLarva({ anim }: { anim: AnimRef }) {
  const flex = useRef<THREE.Group>(null);
  const skin = useMemo<MatOpts>(() => ({ ...SURF.softSkin(), roughness: 0.35 }), []);
  useFrame(() => {
    const a = anim.current;
    const g = flex.current;
    if (!g) return;
    // 土に もぐる ときの ように、のびたり ちぢんだり
    const w = Math.sin(a.t * 3) * (0.02 + a.walk * 0.1) - a.startle * 0.1;
    g.scale.set(1 - w * 0.5, 1 - w * 0.5, 1 + w);
    g.rotation.y = a.look * 0.15 + Math.sin(a.t * 1.5) * 0.05 * a.walk;
  });
  return (
    <group ref={flex}>
      <Part
        geometry={bodyGeo(
          'tsetseLarva',
          [[-0.152, 0, 0.056, 0.05], [-0.148, 0.03, 0.082, 0.022], [-0.125, 0.056, 0.108, 0.004], [-0.06, 0.068, 0.124, 0], [0.02, 0.066, 0.12, 0], [0.09, 0.05, 0.098, 0.004], [0.135, 0.028, 0.07, 0.014], [0.155, 0.012, 0.052, 0.026], [0.16, 0, 0.042, 0.036]],
          { segs: [-0.148, 0.15, 11, 0.07], rings: 90, radial: 32 },
        )}
        color="#f0e6cc"
        surface={skin}
        castShadow
      />
      {/* 黒い こぶ 2 つ */}
      {[1, -1].map((s) => (
        <Part key={s} geometry={GEO.sphere()} color="#1c1614" surface={SURF.granular(0.6)} position={[s * 0.024, 0.062, -0.153]} scale={[0.021, 0.024, 0.02]} castShadow />
      ))}
    </group>
  );
}
