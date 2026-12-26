import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactElement } from 'react';
import * as THREE from 'three';
import type { VisitorId } from '../data/visitors';
import { GEO, mat, sharedGeo, SURF, type MatOpts } from '../three/materials';
import { cicadaWing, grainBump, pierisWing, veinWing, paint, ringPaint, striaeNormal } from '../three/textures';
import { newAnim, type CreatureAnim } from './anim';
import { M, useBodyMotion } from './common';
import { cachedTube, curvedShapeGeo, loft, mergedGeo, shapeGeo, shapedTube, shellGeo as loftShell, abdomenY, abdomenZ, bodyGeo, saddleGeo, shieldGeo, elytronHalf, spiderAbdomen, spiderLeg } from './geom';
import { Antenna, butterflyWingAngle, CompoundEye, JumpLeg, Leg, LiteContext, Part, type AntennaKind, type JumpLegSpec, type LegSpec } from './parts';
import { Ashidakagumo, Gohonzuno, Herakuresu, Kabakikomachigumo, Kurodokushibogumo, Ooenmahanmyou, Ruburon, Tarantula } from './exotics';
import { GiantCentipede } from './predators';
import { Dangomushi, Mimizu, Yakeyasude } from './soil';
import { Afurikamitsubachi, Amagaeru, Kirigirisu, Konohamushi, Mitsubachi, Tamamushi } from './familiar';
import { MiyamaKuwagata } from './kuwagata';
import { Iraga, IragaLarva, Oosukashiba, OosukashibaLarva, SaddlebackLarva, SaddlebackMoth, Yonagunisan, YonagunisanLarva } from './moths';
import { Boufura, Hirozukinbae, Hitosujishimaka, Tsetsebae, TsetseLarva, Uji } from './flies';
import { KuwaedashakuLarva, KuwaedashakuMoth } from './inchworm';
import { Madani, MadaniFed, Yamabiru, YamabiruFed } from './parasites';

/**
 * にわに ときどき 来る「おきゃくさん」。育てる 虫より 軽い つくりにして、
 * 遠くから 見ても その 種類と わかる 形・色を 優先する（docs/visitors-research.md）。
 * anim.flap: 飛ぶ、anim.walk: 歩く、anim.spray: タップされた 反応（ダンゴムシは まるまる）
 */
type AnimRef = { current: CreatureAnim };

/* ───────────── シオカラトンボ（オス） ───────────── */

const dragonWing = (s: THREE.Shape) => {
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.3, 0.07, 0.8, 0.07, 1, 0.02);
  s.bezierCurveTo(0.9, -0.06, 0.4, -0.08, 0, -0.03);
};

/** k: はねの 大きさ、z: つけねの 前後（オニヤンマ用）、tint: はねの 地の 色 */
function DragonWing({ anim, side, front, k = 1, z = 0, tint = '#e8f1f4' }: { anim: AnimRef; side: 1 | -1; front: boolean; k?: number; z?: number; tint?: string }) {
  const ref = useRef<THREE.Group>(null);
  const geo = shapeGeo('dragonWing', dragonWing);
  const material = useMemo(
    () => mat('#ffffff', { map: veinWing(tint, '#3c4448', 0.25), opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, roughness: 0.1 }),
    [tint],
  );
  const seed = front ? 0 : 1.4;
  useFrame(() => {
    const a = anim.current;
    if (ref.current) ref.current.rotation.z = Math.sin(a.t * 60 + seed) * 0.5 * a.flap + 0.04;
  });
  return (
    <group position={[side * 0.02, 0.05, (front ? 0.07 : 0.0) + z]} scale={[side, 1, 1]}>
      <group ref={ref}>
        <group rotation={[-Math.PI / 2, 0, front ? 0.12 : -0.12]} scale={[0.42 * k, (front ? 0.9 : 1.15) * k, 1]}>
          <mesh geometry={geo} material={material} />
        </group>
      </group>
    </group>
  );
}

/** トンボの むね：はねを 動かす 筋肉で 大きく ふくらみ、前へ かたむいて いる */
const dragonThoraxGeo = () =>
  bodyGeo('dragonThorax', [[-0.025, 0.018, 0.03, -0.012], [0.005, 0.04, 0.056, -0.04], [0.065, 0.046, 0.06, -0.05], [0.115, 0.036, 0.046, -0.034], [0.14, 0.02, 0.028, -0.014]], { nt: 2.2 });

const DRAGON_LEG: LegSpec = { femur: 0.05, tibia: 0.05, tarsus: 0.03, thick: 0.005, tarsi: 3 };

/** トンボの あし：とげの ある 細い あしを 前よりに まとめて、かごの ように かまえる（歩くのは にがて） */
function DragonLegs({ anim, color, z = 0.1 }: { anim: AnimRef; color: string; z?: number }) {
  return (
    <>
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.018, 0.012, z - p * 0.024]} side={s as 1 | -1} pair={p} spec={DRAGON_LEG} color={color} anim={anim} spread={0.12} yaw={0.75 - p * 0.45} />
        )),
      )}
    </>
  );
}

export function Shiokara({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0);
  const powder = useMemo(() => ({ roughness: 0.9, sheen: 0.6, sheenColor: '#e6f0f5' }), []);
  return (
    <group ref={body}>
      {/* 頭：大きな 複眼が 左右で くっつく */}
      <CompoundEye position={[0.03, 0.07, 0.17]} size={[0.04, 0.04, 0.038]} color="#3f8fb0" />
      <CompoundEye position={[-0.03, 0.07, 0.17]} size={[0.04, 0.04, 0.038]} color="#3f8fb0" />
      <M color="#3b3b2e" position={[0, 0.045, 0.19]} scale={[0.03, 0.025, 0.02]} />
      {/* 胸 */}
      <Part geometry={dragonThoraxGeo()} color="#8e979c" surface={powder} position={[0, 0.05, 0.005]} castShadow />
      <DragonLegs anim={anim} color="#26282a" />
      {/* 腹：しろい 粉を ふいた みずいろ、先は 黒い */}
      <Part geometry={abdomenY(9)} color="#b9c4ca" surface={powder} position={[0, 0.05, -0.17]} rotation={[Math.PI / 2, 0, 0]} scale={[0.026, 0.3, 0.026]} castShadow />
      <M geo={GEO.capsule()} color="#1c1d1f" position={[0, 0.05, -0.36]} rotation={[Math.PI / 2, 0, 0]} scale={[0.022, 0.08, 0.022]} />
      {/* 腹の 先の 白い 尾毛 */}
      {[1, -1].map((s) => (
        <M key={s} geo={GEO.cylinder()} color="#f2f2ee" position={[s * 0.006, 0.05, -0.425]} rotation={[Math.PI / 2, 0, 0]} scale={[0.004, 0.025, 0.004]} />
      ))}
      {[1, -1].map((s) => (
        <group key={s}>
          <DragonWing anim={anim} side={s as 1 | -1} front />
          <DragonWing anim={anim} side={s as 1 | -1} front={false} />
        </group>
      ))}
    </group>
  );
}

/* ───────────── モンシロチョウ ───────────── */

// 形の 座標：x が 外、y が 前。前ばねは 先が とがり ぎみ、後ろばねは まるい
const pierisFore = (s: THREE.Shape) => {
  s.moveTo(0, 0);
  s.bezierCurveTo(0.22, 0.2, 0.62, 0.48, 0.93, 0.5);
  s.bezierCurveTo(0.99, 0.36, 0.9, 0.12, 0.66, -0.08);
  s.bezierCurveTo(0.45, -0.1, 0.2, -0.07, 0, -0.04);
};
const pierisHind = (s: THREE.Shape) => {
  s.moveTo(0, -0.02);
  s.bezierCurveTo(0.3, 0.02, 0.56, -0.12, 0.6, -0.3);
  s.bezierCurveTo(0.64, -0.5, 0.4, -0.62, 0.22, -0.56);
  s.bezierCurveTo(0.08, -0.5, 0, -0.3, 0, -0.02);
};

const boxOf = (g: THREE.BufferGeometry): [number, number, number, number] => {
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!;
  return [b.min.x, b.min.y, b.max.x, b.max.y];
};

/** はねは 表と 裏で もようが ちがう（とまって はねを とじると 裏が 見える） */
function PierisWing({ anim, side }: { anim: AnimRef; side: 1 | -1 }) {
  const ref = useRef<THREE.Group>(null);
  // ゆるく ふくらんだ はね（板の ように 見えない）
  const fore = curvedShapeGeo('pierisFore2', pierisFore, (u, v) => -0.035 * Math.sin(Math.PI * v) * (0.3 + 0.7 * u));
  const hind = curvedShapeGeo('pierisHind2', pierisHind, (u, v) => -0.03 * Math.sin(Math.PI * v) * (0.3 + 0.7 * u));
  const mats = useMemo(() => {
    const m = (which: 'fore' | 'hind', face: 'upper' | 'under', g: THREE.BufferGeometry) =>
      mat('#ffffff', { ...SURF.scales(), map: pierisWing(which, face, boxOf(g)), side: face === 'under' ? THREE.FrontSide : THREE.BackSide });
    return { foreUp: m('fore', 'upper', fore), foreDown: m('fore', 'under', fore), hindUp: m('hind', 'upper', hind), hindDown: m('hind', 'under', hind) };
  }, [fore, hind]);
  useFrame(() => {
    if (ref.current) ref.current.rotation.z = butterflyWingAngle(anim.current, 14, 0.9);
  });
  return (
    <group position={[side * 0.014, 0.068, 0.066]} scale={[side, 1, 1]}>
      <group ref={ref}>
        <group rotation={[Math.PI / 2, 0, 0]} scale={0.5}>
          {/* 前の 面（下・外がわ）が 裏、うしろの 面が 表 */}
          <mesh geometry={fore} material={mats.foreDown} castShadow />
          <mesh geometry={fore} material={mats.foreUp} />
          <group position={[0.02, -0.02, 0.003]}>
            <mesh geometry={hind} material={mats.hindDown} castShadow />
            <mesh geometry={hind} material={mats.hindUp} />
          </group>
        </group>
      </group>
    </group>
  );
}

const PIERIS_LEG: LegSpec = { femur: 0.042, tibia: 0.048, tarsus: 0.034, thick: 0.004, tarsi: 4 };

const pierisThoraxGeo = () =>
  bodyGeo('pierisThorax', [[-0.006, 0.01, 0.018, -0.008], [0.02, 0.026, 0.036, -0.026], [0.06, 0.031, 0.04, -0.03], [0.095, 0.026, 0.032, -0.024], [0.115, 0.012, 0.016, -0.01]], { nb: 1.6 });
const pierisAbdomenGeo = () =>
  bodyGeo('pierisAbdomen', [[-0.205, 0, 0.002, 0], [-0.195, 0.01, 0.012, -0.009], [-0.13, 0.021, 0.024, -0.02], [-0.05, 0.025, 0.028, -0.024], [-0.005, 0.021, 0.024, -0.02], [0.012, 0.012, 0.014, -0.01]], { segs: [-0.19, -0.005, 7, 0.06] });

/** モンシロチョウ（メス）：灰黒色の 毛の 生えた 胸と 腹、表と 裏で ちがう はね、先が ふくらむ 触角、まいた 口 */
export function Monshiro({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0);
  const fur = useMemo(() => ({ roughness: 0.85, sheen: 0.8, sheenColor: '#e8e6dc', bumpMap: grainBump(23, 96), bumpScale: 1 }), []);
  const coil = useMemo(
    () =>
      cachedTube(
        'pierisCoil',
        Array.from({ length: 12 }, (_, i) => {
          const a = i * 0.62;
          const r = 0.014 * (1 - i / 14);
          return [0, -Math.sin(a) * r, Math.cos(a) * r] as [number, number, number];
        }),
        0.0026,
        0.0018,
        24,
        4,
      ),
    [],
  );
  return (
    <group ref={body}>
      <group position={[0, 0.045, 0]}>
        <Part geometry={pierisThoraxGeo()} color="#3c3b38" surface={fur} castShadow />
        <Part geometry={pierisAbdomenGeo()} color="#46443f" surface={fur} position={[0, 0.002, 0]} />
        {/* 頭：毛に おおわれ、大きな 複眼、前へ つき出る 下くちびるの ひげ */}
        <Part geometry={GEO.sphere()} color="#2f2e2b" surface={fur} position={[0, 0.004, 0.13]} scale={[0.022, 0.021, 0.02]} />
        <CompoundEye position={[0.016, 0.008, 0.136]} size={0.0145} color="#7c8460" />
        <CompoundEye position={[-0.016, 0.008, 0.136]} size={0.0145} color="#7c8460" />
        {[1, -1].map((s) => (
          <M key={s} geo={GEO.cone()} color="#d8d6cc" surface={fur} position={[s * 0.005, -0.008, 0.155]} rotation={[Math.PI / 2 + 0.35, 0, 0]} scale={[0.005, 0.03, 0.005]} />
        ))}
        <mesh geometry={coil} material={M_COIL()} position={[0, -0.014, 0.142]} />
        <Antenna position={[0.007, 0.022, 0.14]} side={1} length={0.15} thick={0.0028} kind="clubbed" color="#2b2a28" anim={anim} rotation={[0.35, 0.28, 0]} />
        <Antenna position={[-0.007, 0.022, 0.14]} side={-1} length={0.15} thick={0.0028} kind="clubbed" color="#2b2a28" anim={anim} rotation={[0.35, 0.28, 0]} />
      </group>
      <PierisWing anim={anim} side={1} />
      <PierisWing anim={anim} side={-1} />
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.012, 0.028, 0.1 - p * 0.026]} side={s as 1 | -1} pair={p} spec={PIERIS_LEG} color="#3a3835" anim={anim} spread={0.15} />
        )),
      )}
    </group>
  );
}

const M_COIL = () => mat('#3b342a', { roughness: 0.4 });

/* ───────────── トノサマバッタ ───────────── */

const HOPPER_LEG: LegSpec = { femur: 0.08, tibia: 0.08, tarsus: 0.04, thick: 0.012, tarsi: 3 };

const TONOSAMA_HIND: JumpLegSpec = { knee: [0.012, 0.086, -0.19], foot: [0.004, -0.15, 0.1], thick: [0.017, 0.03], shin: 0.007, tarsus: 0.05, spines: 6 };

/** バッタの 頭：たてに 長く、顔は 切り立って いる */
const hopperHeadGeo = () =>
  bodyGeo('hopperHead', [[-0.05, 0.038, 0.048, -0.036], [-0.02, 0.05, 0.066, -0.056], [0.02, 0.048, 0.062, -0.068], [0.046, 0.034, 0.036, -0.072], [0.056, 0, 0, -0.05]], { nt: 2.2 });

/** たたんだ はね（つけねが 前、-Z へ のびる）：屋根の ように せなかを おおい、おしりより 少し 長い */
const hopperWingGeo = () =>
  loftShell('hopperWing', [[-0.36, 0.006, 0.004], [-0.33, 0.02, 0.014], [-0.2, 0.034, 0.03], [-0.05, 0.042, 0.036], [0.02, 0.036, 0.03], [0.045, 0.02, 0.016]], { base: -0.025, nt: 1.7, suture: 0.003, rings: 24, radial: 16 });

/** はねの もよう：みどりがかった 茶色に、こい 茶色の まだら */
function hopperWingMap() {
  return paint('hopperWing', 128, (g, s) => {
    g.fillStyle = '#9a9058';
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(70, 52, 30, 0.6)';
    for (let i = 0; i < 46; i++) {
      const x = ((i * 0.618) % 1) * s;
      const y = ((i * 0.377 + 0.1) % 1) * s;
      g.beginPath();
      g.ellipse(x, y, s * (0.02 + ((i * 7) % 5) * 0.008), s * 0.02, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 前の ふち（わき）は みどり
    g.fillStyle = 'rgba(110, 140, 60, 0.75)';
    g.fillRect(0, 0, s * 0.14, s);
    g.fillRect(s * 0.86, 0, s * 0.14, s);
  });
}

export function Tonosama({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 1);
  const skin = useMemo(() => ({ roughness: 0.6, bumpMap: grainBump(41, 64), bumpScale: 0.6 }), []);
  const wing = useMemo(() => ({ roughness: 0.55, clearcoat: 0.2, map: hopperWingMap(), side: THREE.DoubleSide }), []);
  return (
    <group ref={body} position={[0, 0.05, 0]}>
      {/* 頭（たてながで 大きめ）と 前胸 */}
      <Part geometry={hopperHeadGeo()} color="#6f8a3a" surface={skin} position={[0, 0.085, 0.2]} castShadow />
      <CompoundEye position={[0.04, 0.1, 0.21]} size={[0.018, 0.026, 0.022]} color="#6b5b3a" />
      <CompoundEye position={[-0.04, 0.1, 0.21]} size={[0.018, 0.026, 0.022]} color="#6b5b3a" />
      <Part geometry={saddleGeo()} color="#7b9442" surface={skin} position={[0, 0.09, 0.11]} scale={[0.055, 0.06, 0.07]} castShadow />
      {/* 腹と、たたんだ はね（茶色の まだら） */}
      <Part geometry={abdomenY(8)} color="#8a8a4a" surface={skin} position={[0, 0.06, -0.08]} rotation={[Math.PI / 2, 0, 0]} scale={[0.05, 0.22, 0.05]} />
      <Part geometry={hopperWingGeo()} color="#ffffff" surface={wing} position={[0, 0.082, 0.06]} castShadow />
      <Antenna position={[0.015, 0.12, 0.24]} side={1} length={0.14} thick={0.006} kind="filiform" color="#6a5a35" anim={anim} rotation={[0.3, 0.2, 0]} />
      <Antenna position={[-0.015, 0.12, 0.24]} side={-1} length={0.14} thick={0.006} kind="filiform" color="#6a5a35" anim={anim} rotation={[0.3, 0.2, 0]} />
      {[0, 1].map((p) => (
        <group key={p} position={[0, 0.04, 0.14 - p * 0.06]}>
          <Leg position={[0.04, 0, 0]} side={1} pair={p} spec={HOPPER_LEG} color="#6f8a3a" anim={anim} spread={0.4} />
          <Leg position={[-0.04, 0, 0]} side={-1} pair={p} spec={HOPPER_LEG} color="#6f8a3a" anim={anim} spread={0.4} />
        </group>
      ))}
      {/* 大きな 後ろあし：太い もも が 上へ ななめに のび、ひざで すね が 下へ たたまれる。すねは 赤みが ある */}
      {[1, -1].map((s) => (
        <JumpLeg key={s} position={[s * 0.055, 0.07, 0.02]} side={s as 1 | -1} spec={TONOSAMA_HIND} color="#7b8f45" shinColor="#c7793a" surface={skin} anim={anim} kick="spray" />
      ))}
    </group>
  );
}

/* ───────────── アブラゼミ ───────────── */

// はねの 形の 座標：x が つけねから 先、y が 前の ふち（たたむと 外がわの 下に なる）
const cicadaFore = (s: THREE.Shape) => {
  s.moveTo(0, 0);
  s.bezierCurveTo(0.2, 0.1, 0.6, 0.19, 0.9, 0.16);
  s.bezierCurveTo(1.02, 0.11, 1.0, -0.04, 0.86, -0.08);
  s.bezierCurveTo(0.6, -0.12, 0.25, -0.07, 0, -0.02);
};
const cicadaHind = (s: THREE.Shape) => {
  s.moveTo(0, 0);
  s.bezierCurveTo(0.25, 0.07, 0.6, 0.11, 0.82, 0.06);
  s.bezierCurveTo(0.9, 0.0, 0.8, -0.12, 0.6, -0.14);
  s.bezierCurveTo(0.35, -0.15, 0.12, -0.08, 0, -0.03);
};

const CICADA_LEG: LegSpec = { femur: 0.045, tibia: 0.048, tarsus: 0.03, thick: 0.009, tarsi: 3 };

interface CicadaLook {
  kind: 'abura' | 'minmin';
  /** 頭・胸の 地の 色 */
  body: string;
  /** 腹の 色 */
  abdomen: string;
  eye: string;
  /** 胸の もよう（中胸の X の もり上がり・前胸の ふちどり）の 色 */
  mark: string;
  /** 腹の 白い 粉（ミンミンゼミ） */
  powder?: string;
}

const cicadaHeadGeo = () =>
  bodyGeo('cicadaHead', [[0.125, 0.03, 0.02, -0.018], [0.14, 0.052, 0.026, -0.026], [0.158, 0.05, 0.022, -0.03], [0.172, 0.034, 0.014, -0.028], [0.18, 0.012, 0.004, -0.016]], { nt: 1.6, nb: 2 });
const cicadaProGeo = () =>
  bodyGeo('cicadaPro', [[0.08, 0.05, 0.05, -0.03], [0.1, 0.058, 0.044, -0.03], [0.125, 0.048, 0.034, -0.026], [0.135, 0.034, 0.02, -0.018]], { nt: 2.4, nb: 2 });
const cicadaMesoGeo = () =>
  bodyGeo('cicadaMeso', [[-0.02, 0.026, 0.02, -0.02], [0.0, 0.044, 0.048, -0.032], [0.04, 0.05, 0.06, -0.036], [0.075, 0.048, 0.052, -0.034], [0.09, 0.03, 0.03, -0.02]], { nt: 1.8 });
const cicadaAbdomenGeo = () =>
  bodyGeo('cicadaAbdomen', [[-0.175, 0, 0.004, -0.004], [-0.165, 0.014, 0.014, -0.016], [-0.12, 0.038, 0.036, -0.036], [-0.06, 0.05, 0.044, -0.044], [-0.01, 0.048, 0.04, -0.04], [0.01, 0.036, 0.03, -0.03]], { segs: [-0.16, 0.0, 6, 0.06] });

/**
 * セミ（アブラゼミ・ミンミンゼミ）。はばの 広い 頭の 左右に 目、前胸の ふちどり、中胸の X の もり上がり、
 * 先が 細く なる 腹。はねは 腹より ながく、とまると 背中で 屋根の ように たたむ。
 */
function Cicada({ anim, look }: { anim: AnimRef; look: CicadaLook }) {
  const body = useBodyMotion(anim, 0);
  const wings = useRef<THREE.Group>(null);
  const fore = curvedShapeGeo('cicadaFore2', cicadaFore, (u, v) => -0.04 * Math.sin(Math.PI * v) * (0.4 + 0.6 * u));
  const hind = curvedShapeGeo('cicadaHind2', cicadaHind, (_u, v) => -0.03 * Math.sin(Math.PI * v));
  const wm = useMemo(() => {
    const clear = look.kind === 'minmin';
    const m = (which: 'fore' | 'hind', g: THREE.BufferGeometry) =>
      clear
        ? mat('#ffffff', { map: cicadaWing('minmin', which, boxOf(g)), opacity: 0.92, side: THREE.DoubleSide, depthWrite: false, roughness: 0.12, envMapIntensity: 1.4 })
        : mat('#ffffff', { map: cicadaWing('abura', which, boxOf(g)), side: THREE.DoubleSide, roughness: 0.42, clearcoat: 0.3 });
    return { fore: m('fore', fore), hind: m('hind', hind) };
  }, [look, fore, hind]);
  useFrame(() => {
    const a = anim.current;
    if (wings.current) {
      // とまっている ときは 背中で 屋根の ように たたみ、飛ぶ ときは 横へ ひらいて はばたく
      const open = a.flap;
      wings.current.children.forEach((c) => {
        const k = c.children[0] as THREE.Object3D;
        k.rotation.y = -open * 1.15;
        k.rotation.z = open * Math.sin(a.t * 50) * 0.45;
      });
    }
  });
  const chitin = SURF.chitin(0.5);
  return (
    <group ref={body}>
      <group position={[0, 0.03, 0]}>
        {/* 頭（はばが ひろく、目が 左右に はなれる）、ふくらんだ 顔、3 つの 単眼 */}
        <Part geometry={cicadaHeadGeo()} color={look.body} surface={chitin} castShadow />
        <CompoundEye position={[0.05, 0.012, 0.15]} size={[0.016, 0.017, 0.02]} color={look.eye} />
        <CompoundEye position={[-0.05, 0.012, 0.15]} size={[0.016, 0.017, 0.02]} color={look.eye} />
        <Part geometry={GEO.sphere()} color={look.body} surface={{ ...chitin, normalMap: striaeNormal(10, 1, 2), normalScale: 1 }} position={[0, -0.002, 0.172]} scale={[0.024, 0.024, 0.018]} />
        {[[0, 0.026, 0.153], [0.011, 0.024, 0.146], [-0.011, 0.024, 0.146]].map((p, i) => (
          <M key={i} color="#c83a2a" surface={{ roughness: 0.2 }} position={p as [number, number, number]} scale={0.0042} />
        ))}
        <Antenna position={[0.024, 0.006, 0.17]} side={1} length={0.03} thick={0.0025} kind="filiform" color="#2a1e16" anim={anim} rotation={[0.1, 0.8, 0]} />
        <Antenna position={[-0.024, 0.006, 0.17]} side={-1} length={0.03} thick={0.0025} kind="filiform" color="#2a1e16" anim={anim} rotation={[0.1, 0.8, 0]} />
        {/* ストローの ような 口（あしの あいだへ のびる） */}
        <M geo={GEO.cylinder()} color="#2a1c14" position={[0, -0.034, 0.12]} rotation={[Math.PI / 2 - 0.25, 0, 0]} scale={[0.0045, 0.09, 0.0045]} />
        {/* 前胸（ふちどりの ある 板）と 中胸（X の もり上がり） */}
        <Part geometry={cicadaProGeo()} color={look.body} surface={chitin} castShadow />
        <M color={look.mark} surface={chitin} position={[0, 0.03, 0.086]} rotation={[-0.35, 0, 0]} scale={[0.052, 0.014, 0.011]} />
        <Part geometry={cicadaMesoGeo()} color={look.body} surface={chitin} castShadow />
        {[1, -1].map((s) => (
          <M key={s} geo={GEO.box()} color={look.mark} surface={chitin} position={[0, 0.052, -0.006]} rotation={[0.25, s * 0.75, 0]} scale={[0.006, 0.006, 0.03]} />
        ))}
        {[1, -1].map((s) => (
          <M key={`m${s}`} geo={GEO.sphere()} color={look.mark} surface={chitin} position={[s * 0.02, 0.054, 0.05]} scale={[0.008, 0.005, 0.022]} />
        ))}
        {/* 腹 */}
        <Part geometry={cicadaAbdomenGeo()} color={look.abdomen} surface={chitin} castShadow />
        {look.powder ? <M color={look.powder} surface={{ roughness: 0.95 }} position={[0, -0.03, -0.07]} scale={[0.034, 0.012, 0.07]} /> : null}
      </group>
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.024, 0.012, 0.12 - p * 0.035]} side={s as 1 | -1} pair={p} spec={p === 0 ? { ...CICADA_LEG, thick: 0.013 } : CICADA_LEG} color="#3a2a1c" anim={anim} spread={0.2} />
        )),
      )}
      {/* はね：中胸の わきから うしろへ。前の ふちが 外がわの 下に なる 屋根の 形 */}
      <group ref={wings}>
        {[1, -1].map((s) => (
          <group key={s} position={[s * 0.026, 0.084, 0.07]} scale={[s, 1, 1]}>
            <group rotation={[-0.08, 0, 0]}>
              <group rotation={[0, Math.PI / 2, 0]}>
                <group rotation={[2.45, 0, 0]}>
                  <mesh geometry={hind} material={wm.hind} position={[0.01, 0.006, -0.004]} scale={[0.25, 0.25, 1]} />
                  <mesh geometry={fore} material={wm.fore} scale={[0.36, 0.36, 1]} castShadow />
                </group>
              </group>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

// はねは 茶色で すけない（アブラゼミの とくちょう）。頭・胸は 黒に 茶色の もよう
const ABURA: CicadaLook = { kind: 'abura', body: '#2a2420', abdomen: '#2f2924', eye: '#5a4a32', mark: '#6b4a2a' };

export function Aburazemi({ anim }: { anim: AnimRef }) {
  return <Cicada anim={anim} look={ABURA} />;
}

/* ───────────── ミンミンゼミ（docs/visitors-research-9.md） ───────────── */

// 黒地に 青みどりの もよう。はねは すきとおり、腹の 下がわに 白い 粉
const MINMIN: CicadaLook = { kind: 'minmin', body: '#1c1e1a', abdomen: '#22231e', eye: '#4a5040', mark: '#4f9a6a', powder: '#e8ece6' };

export function Minminzemi({ anim }: { anim: AnimRef }) {
  return <Cicada anim={anim} look={MINMIN} />;
}

/* ───────────── アキアカネ（秋の 赤い オス） ───────────── */

export function Akiakane({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0);
  const skin = useMemo(() => ({ roughness: 0.5, clearcoat: 0.3 }), []);
  return (
    <group ref={body}>
      <CompoundEye position={[0.028, 0.07, 0.17]} size={[0.036, 0.036, 0.034]} color="#7a3a22" />
      <CompoundEye position={[-0.028, 0.07, 0.17]} size={[0.036, 0.036, 0.034]} color="#7a3a22" />
      <M color="#b0572e" position={[0, 0.045, 0.19]} scale={[0.028, 0.022, 0.018]} />
      {/* 胸：ちゃいろで、よこに 黒い すじ */}
      <Part geometry={dragonThoraxGeo()} color="#9a5a34" surface={skin} position={[0, 0.05, 0.005]} scale={0.95} castShadow />
      <DragonLegs anim={anim} color="#2a1a12" />
      {[1, -1].map((s) => (
        <M key={s} geo={GEO.box()} color="#2a1a12" position={[s * 0.04, 0.05, 0.07]} rotation={[0.5, 0, 0]} scale={[0.004, 0.06, 0.008]} />
      ))}
      {/* 腹：まっかで 細く、先が すこし ふくらむ */}
      <Part geometry={abdomenY(9)} color="#c8321e" surface={skin} position={[0, 0.05, -0.18]} rotation={[Math.PI / 2, 0, 0]} scale={[0.02, 0.33, 0.022]} castShadow />
      <M geo={GEO.capsule()} color="#b52a18" surface={skin} position={[0, 0.05, -0.37]} rotation={[Math.PI / 2, 0, 0]} scale={[0.023, 0.06, 0.024]} />
      {[1, -1].map((s) => (
        <group key={s}>
          <DragonWing anim={anim} side={s as 1 | -1} front />
          <DragonWing anim={anim} side={s as 1 | -1} front={false} />
        </group>
      ))}
    </group>
  );
}

/* ───────────── ゲンジボタル（夜、おしりが ひかる） ───────────── */

const FIREFLY_LEG: LegSpec = { femur: 0.035, tibia: 0.035, tarsus: 0.025, thick: 0.005, tarsi: 3 };

export function Hotaru({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0);
  const wings = useRef<THREE.Group>(null);
  // ひかる 材質は この 子だけの もの（共有 キャッシュを 書きかえない）
  const lamp = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff7a8', emissive: '#d8ff6a', emissiveIntensity: 1, roughness: 0.4, toneMapped: false }), []);
  const halo = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d8ff6a', transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false }), []);
  const haloRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const a = anim.current;
    // ゆっくり 明るく なって 消える（明滅）。タップされたら つよく ひかる
    const blink = Math.pow(Math.max(0, Math.sin(a.t * 2.4)), 2);
    const k = Math.max(blink, a.spray);
    lamp.emissiveIntensity = 0.15 + k * 2.4;
    halo.opacity = 0.04 + k * 0.22;
    if (haloRef.current) haloRef.current.scale.setScalar(0.035 + k * 0.04);
    if (wings.current) {
      wings.current.children.forEach((c, i) => {
        const s = i === 0 ? 1 : -1;
        c.rotation.z = s * (0.05 + a.flap * (0.6 + Math.sin(a.t * 40) * 0.4));
      });
    }
  });
  return (
    <group ref={body}>
      {/* 前胸：ももいろで まんなかに 黒い 十字 */}
      <Part geometry={shieldGeo()} color="#e58a8a" surface={SURF.matteChitin()} position={[0, 0.04, 0.09]} scale={[0.04, 0.018, 0.035]} castShadow />
      <M geo={GEO.box()} color="#1a1414" position={[0, 0.058, 0.09]} scale={[0.012, 0.004, 0.05]} />
      <M geo={GEO.box()} color="#1a1414" position={[0, 0.058, 0.095]} scale={[0.04, 0.004, 0.01]} />
      <M color="#1a1414" position={[0, 0.03, 0.125]} scale={[0.022, 0.02, 0.02]} />
      <CompoundEye position={[0.018, 0.032, 0.135]} size={0.012} color="#2a2a2a" />
      <CompoundEye position={[-0.018, 0.032, 0.135]} size={0.012} color="#2a2a2a" />
      <Antenna position={[0.008, 0.04, 0.14]} side={1} length={0.07} thick={0.003} kind="filiform" color="#1a1414" anim={anim} rotation={[0.2, 0.3, 0]} />
      <Antenna position={[-0.008, 0.04, 0.14]} side={-1} length={0.07} thick={0.003} kind="filiform" color="#1a1414" anim={anim} rotation={[0.2, 0.3, 0]} />
      {/* 黒い 前ばね */}
      <group ref={wings} position={[0, 0.04, 0.06]}>
        {[1, -1].map((s) => (
          <group key={s} scale={[s, 1, 1]}>
            <M geo={elytronHalf()} color="#151313" surface={SURF.matteChitin()} position={[0, -0.006, -0.07]} scale={[0.04, 0.022, 0.075]} castShadow />
          </group>
        ))}
      </group>
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.02, 0.02, 0.085 - p * 0.04]} side={s as 1 | -1} pair={p} spec={FIREFLY_LEG} color="#1a1414" anim={anim} spread={0.2} />
        )),
      )}
      {/* おしりの 発光器 */}
      <mesh geometry={GEO.sphere()} material={lamp} position={[0, 0.025, -0.07]} scale={[0.026, 0.016, 0.03]} />
      <mesh ref={haloRef} geometry={GEO.sphere()} material={halo} position={[0, 0.025, -0.07]} scale={0.05} />
    </group>
  );
}

/* ───────────── エンマコオロギ（夜、リリリと なく） ───────────── */

const CRICKET_LEG: LegSpec = { femur: 0.07, tibia: 0.07, tarsus: 0.035, thick: 0.01, tarsi: 3 };
const CRICKET_HIND: JumpLegSpec = { knee: [0.008, 0.055, -0.15], foot: [0.004, -0.11, 0.06], thick: [0.017, 0.028], shin: 0.006, tarsus: 0.04, spines: 5 };

/** コオロギの はね（つけねが 原点、-Z へ）：平たく せなかを おおい、わきへ 折れて 下がる */
const cricketWingGeo = () =>
  loftShell('cricketWingShell', [[-0.215, 0.012, 0.002], [-0.19, 0.04, 0.014], [-0.1, 0.06, 0.022], [-0.02, 0.058, 0.022], [0.02, 0.04, 0.014]], { base: -0.016, nt: 3, suture: 0.002, rings: 20, radial: 18 });

export function Enmakorogi({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 1);
  const wing = useRef<THREE.Group>(null);
  const shell = useMemo(() => ({ roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }), []);
  const wingSurf = useMemo(() => ({ ...shell, normalMap: striaeNormal(9, 1.2), normalScale: 0.8 }), [shell]);
  useFrame(() => {
    const a = anim.current;
    // なく ときは はねを すこし もちあげて こすりあわせる
    if (wing.current) wing.current.rotation.x = -0.15 - Math.abs(Math.sin(a.t * 30)) * 0.12 * a.sing;
  });
  return (
    <group ref={body} position={[0, 0.03, 0]}>
      {/* まるい 大きな 頭。目の あいだに 白っぽい すじ（えんまさまの かお） */}
      <Part geometry={GEO.sphere()} color="#2a1c14" surface={shell} position={[0, 0.07, 0.15]} scale={[0.06, 0.055, 0.05]} castShadow />
      <M geo={GEO.box()} color="#d8c9a0" position={[0, 0.112, 0.16]} rotation={[0.6, 0, 0]} scale={[0.07, 0.006, 0.01]} />
      <CompoundEye position={[0.045, 0.085, 0.17]} size={0.016} color="#3a2a1a" />
      <CompoundEye position={[-0.045, 0.085, 0.17]} size={0.016} color="#3a2a1a" />
      <Antenna position={[0.02, 0.09, 0.19]} side={1} length={0.42} thick={0.004} kind="filiform" color="#3a2a1a" anim={anim} rotation={[0.1, 0.4, 0]} />
      <Antenna position={[-0.02, 0.09, 0.19]} side={-1} length={0.42} thick={0.004} kind="filiform" color="#3a2a1a" anim={anim} rotation={[0.1, 0.4, 0]} />
      <Part geometry={saddleGeo(0)} color="#2f2017" surface={shell} position={[0, 0.07, 0.08]} scale={[0.058, 0.045, 0.045]} />
      {/* はねは ちゃいろ */}
      <group ref={wing} position={[0, 0.1, 0.05]}>
        <Part geometry={cricketWingGeo()} color="#5a3c22" surface={wingSurf} castShadow />
      </group>
      <Part geometry={abdomenZ(7)} color="#231710" surface={shell} position={[0, 0.06, -0.07]} scale={[0.055, 0.042, 0.13]} />
      {/* おしりの 2 本の 毛（尾毛） */}
      {[1, -1].map((s) => (
        <M key={s} geo={GEO.cylinder()} color="#3a2a1a" position={[s * 0.02, 0.07, -0.24]} rotation={[Math.PI / 2 - 0.2, 0, s * 0.2]} scale={[0.004, 0.08, 0.004]} />
      ))}
      {[0, 1].map((p) => (
        <group key={p} position={[0, 0.03, 0.1 - p * 0.06]}>
          <Leg position={[0.04, 0, 0]} side={1} pair={p} spec={CRICKET_LEG} color="#3a2618" anim={anim} spread={0.4} />
          <Leg position={[-0.04, 0, 0]} side={-1} pair={p} spec={CRICKET_LEG} color="#3a2618" anim={anim} spread={0.4} />
        </group>
      ))}
      {[1, -1].map((s) => (
        <JumpLeg key={s} position={[s * 0.055, 0.06, 0]} side={s as 1 | -1} spec={CRICKET_HIND} color="#3a2618" shinColor="#2a1a10" surface={shell} anim={anim} kick="spray" />
      ))}
    </group>
  );
}

/* ───────────── ジョロウグモ（メス。あみの まんなかに いる） ───────────── */

const localGeo = new Map<string, THREE.BufferGeometry>();
function sharedGeoLocal(k: string, make: () => THREE.BufferGeometry) {
  let g = localGeo.get(k);
  if (!g) {
    g = make();
    localGeo.set(k, g);
  }
  return g;
}

/** ジョロウグモの あみ（にわでは 棚の 奥の 板に はる。ずかんの 台の 上では 出さない） */
export function JoroWeb() {
  const material = useMemo(() => new THREE.MeshBasicMaterial({ map: webTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }), []);
  return (
    <mesh material={material} position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.2, 1.2]} />
    </mesh>
  );
}

let webTex: THREE.CanvasTexture | null = null;
/** あみの もよう（たて糸 と こまかい うずまき）を Canvas で かく */
function webTexture() {
  if (webTex) return webTex;
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(250, 248, 236, 0.9)';
  g.lineWidth = 2.2;
  const cx = N / 2;
  const R = N * 0.48;
  const spokes = 20;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx, cx);
    g.lineTo(cx + Math.cos(a) * R, cx + Math.sin(a) * R);
    g.stroke();
  }
  g.lineWidth = 1.6;
  g.beginPath();
  for (let k = 0; k <= spokes * 12; k++) {
    const a = (k / spokes) * Math.PI * 2;
    const r = N * 0.05 + (k / (spokes * 12)) * (R - N * 0.06);
    const x = cx + Math.cos(a) * r;
    const y = cx + Math.sin(a) * r;
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  webTex = new THREE.CanvasTexture(c);
  webTex.colorSpace = THREE.SRGBColorSpace;
  return webTex;
}

export function Jorougumo({ anim }: { anim: AnimRef }) {
  const legs = useRef<THREE.Group>(null);
  // あしは きいろと くろの しま、はらは きいろに あおぐろの よこじま
  const band = useMemo(
    () =>
      mat('#ffffff', {
        roughness: 0.5,
        map: paint('joroLeg', 64, (g, s) => {
          for (let i = 0; i < 8; i++) {
            g.fillStyle = i % 2 ? '#d8b83a' : '#1e1e1a';
            g.fillRect(0, (i / 8) * s, s, s / 8 + 1);
          }
        }),
      }),
    [],
  );
  const abdomen = useMemo(
    () => ({
      ...SURF.chitin(0.4),
      map: paint('joroAbdomen', 128, (g, s) => {
        g.fillStyle = '#e6c53a';
        g.fillRect(0, 0, s, s);
        g.fillStyle = '#2a3446';
        for (const v of [0.2, 0.42, 0.64, 0.84]) g.fillRect(s * 0.2, s * v, s * 0.6, s * 0.09);
        g.fillStyle = '#c8322a';
        g.fillRect(0, s * 0.55, s * 0.12, s * 0.4);
        g.fillRect(s * 0.88, s * 0.55, s * 0.12, s * 0.4);
      }),
    }),
    [],
  );
  useFrame(() => {
    const a = anim.current;
    if (!legs.current) return;
    // タップされたら あしを ちぢめる。ふだんは ときどき あしを うごかす
    legs.current.children.forEach((c, i) => {
      const base = c.userData.base as number;
      c.rotation.y = base * (1 - a.spray * 0.45) + Math.sin(a.t * 1.3 + i) * 0.03;
    });
  });
  const legAngles = [0.55, 0.95, 2.1, 2.55];
  const legLen = [0.32, 0.27, 0.2, 0.3];
  return (
    <group>
      {/* はら：きいろと あおぐろの しま、よこに 赤い もよう */}
      <Part geometry={spiderAbdomen()} color="#ffffff" surface={abdomen} position={[0, 0.05, -0.1]} scale={[0.06, 0.05, 0.12]} castShadow />
      <M color="#c8322a" position={[0, 0.03, -0.2]} scale={[0.03, 0.025, 0.03]} />
      {/* あたまむね */}
      <Part geometry={GEO.sphere()} color="#3a3a2e" surface={SURF.matteChitin()} position={[0, 0.04, 0.04]} scale={[0.035, 0.022, 0.045]} />
      <M color="#d8d0b0" position={[0, 0.05, 0.04]} scale={[0.02, 0.012, 0.03]} />
      {/* 8 本の 長い あし（きいろと くろの しま） */}
      <group ref={legs} position={[0, 0.04, 0.04]}>
        {[1, -1].flatMap((s) =>
          legAngles.map((ang, i) => (
            <group key={`${s}${i}`} rotation={[0, s * ang, 0]} userData={{ base: s * ang }}>
              <mesh geometry={spiderLeg()} material={band} scale={legLen[i]!} />
            </group>
          )),
        )}
      </group>
    </group>
  );
}

/* ───────────── カタツムリ（ウスカワマイマイ） ───────────── */

/**
 * から：ひくい 円すい形の 右まき（てっぺんを 上に して 口が 右）。4 巻き ほどで、1 巻きごとに 太さが 2 倍。
 * うずの 中心の 軸に そって 少しずつ 下がりながら ひろがる 管（helicospiral）。となりの 巻きと かさなる 線が ぬいめ（縫合）に なる。
 * からの 局所座標：軸が +Y、口は +X がわで +Z を むく。
 */
const SNAIL_TURNS = 4.1;
const SNAIL_RA = 0.056;
function snailShellPoint(t: number, v: number, out: THREE.Vector3) {
  const th = t * SNAIL_TURNS * Math.PI * 2;
  const R = SNAIL_RA * 2 ** ((t - 1) * SNAIL_TURNS);
  const cx = Math.cos(th);
  const cz = -Math.sin(th);
  // 管の 太さ（外がわ・上下）。口の ちかくで すこし ひろがる
  const flare = 1 + 0.08 * THREE.MathUtils.smoothstep(t, 0.93, 1);
  const rr = R * 0.94 * flare;
  const ry = R * 0.98 * flare;
  const yc = -R * 1.25;
  // 断面：v = 0 が 外がわ（周縁）、0.25 が 上、0.5 が 軸がわ、0.75 が 下
  const a = v * Math.PI * 2;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const r = R + rr * ca;
  return out.set(r * cx, yc + ry * sa, r * cz);
}

function snailShellGeo() {
  return sharedGeoLocal('snailShell2', () => {
    const NU = 160;
    const NV = 28;
    const pos = new Float32Array((NU + 1) * (NV + 1) * 3);
    const uv = new Float32Array((NU + 1) * (NV + 1) * 2);
    const p = new THREE.Vector3();
    for (let i = 0; i <= NU; i++) {
      // てっぺんの 近くは 細かく
      const t = 0.02 + 0.98 * Math.sqrt(i / NU);
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        snailShellPoint(t, v, p);
        const k = i * (NV + 1) + j;
        pos.set([p.x, p.y, p.z], k * 3);
        uv.set([t, v], k * 2);
      }
    }
    const idx: number[] = [];
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const a = i * (NV + 1) + j;
        const b = a + NV + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // てっぺん（いちばん 細い 輪）を まるく ふさぐ
    const cap = new THREE.SphereGeometry(1, 10, 8);
    const R0 = SNAIL_RA * 2 ** ((0.02 - 1) * SNAIL_TURNS);
    const th0 = 0.02 * SNAIL_TURNS * Math.PI * 2;
    cap.scale(R0 * 1.4, R0 * 1.1, R0 * 1.4);
    cap.translate(R0 * Math.cos(th0) * 0.5, -R0 * 1.25, -R0 * Math.sin(th0) * 0.5);
    return mergedGeo('snailShellMerged', () => [g, cap]);
  });
}

/** からの もよう：うすい あめ色。成長線（巻きに 直角の こまかい すじ）、てっぺんは 濃く、周縁に うすい 帯 */
function snailShellMap() {
  return paint('snailShell3', 512, (g, s) => {
    const img = g.createImageData(s, s);
    const base = new THREE.Color('#cfa052');
    const light = new THREE.Color('#ead08a');
    const dark = new THREE.Color('#6e4418');
    const c = new THREE.Color();
    // 成長線は 太さ・こさを ばらつかせる
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const lines = new Float32Array(s);
    for (let x = 0; x < s; x++) lines[x] = rnd();
    for (let y = 0; y < s; y++) {
      const v = 1 - (y + 0.5) / s;
      for (let x = 0; x < s; x++) {
        const t = (x + 0.5) / s;
        c.copy(base).lerp(light, 0.35 + 0.25 * Math.sin(v * Math.PI * 2));
        // てっぺん（はじめの 巻き）は こい ちゃいろ
        c.lerp(dark, 0.55 * (1 - THREE.MathUtils.smoothstep(t, 0.05, 0.45)));
        // 周縁の うすい 帯
        const band = Math.exp(-((((v > 0.5 ? v - 1 : v) - 0.02) / 0.035) ** 2));
        c.lerp(dark, 0.35 * band);
        // 成長線
        const ln = lines[x]!;
        if (ln > 0.82) c.multiplyScalar(1 - (ln - 0.82) * 0.5);
        else if (ln < 0.06) c.lerp(light, 0.25);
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

/** からだ（あし）：うしろは 細く とがった しっぽ、まえは もちあがった 頭。うらは 平らな はう 面 */
const SNAIL_HEAD_Z = 0.165;
const snailBodyGeo = () =>
  loft(
    'snailBody',
    [
      { z: -0.19, w: 0, top: 0.007, bottom: 0.001 },
      { z: -0.178, w: 0.011, top: 0.014, bottom: 0, nb: 5 },
      { z: -0.135, w: 0.021, top: 0.026, bottom: 0, nt: 1.8, nb: 6 },
      { z: -0.08, w: 0.03, top: 0.038, bottom: 0, nt: 2, nb: 7 },
      { z: 0.0, w: 0.035, top: 0.046, bottom: 0, nt: 2.2, nb: 7 },
      { z: 0.07, w: 0.034, top: 0.052, bottom: 0, nt: 2.2, nb: 7 },
      { z: 0.125, w: 0.029, top: 0.063, bottom: 0.001, nt: 2.2, nb: 5 },
      { z: 0.158, w: 0.025, top: 0.068, bottom: 0.006, nb: 3 },
      { z: 0.18, w: 0.017, top: 0.062, bottom: 0.014 },
      { z: 0.19, w: 0, top: 0.048, bottom: 0.03 },
    ],
    {
      rings: 64,
      radial: 32,
      // しっぽの せなかの かど（キール）と、はう 面の ふちの すこし 張りだした へり
      displace: (p, u) => {
        const top = Math.cos((u - 0.5) * Math.PI * 2);
        if (p.z < -0.06 && top > 0.9) p.y += (top - 0.9) * 0.05 * THREE.MathUtils.smoothstep(-p.z, 0.06, 0.15);
        if (p.y < 0.006 && p.z < 0.15) p.x *= 1.06;
      },
    },
  );

/** からだの もよう：うすい はいいろがかった ちゃいろ。せなかに こい すじ、はう 面の へりは うすい */
function snailSkinMap() {
  return paint('snailSkin2', 128, (g, s) => {
    const img = g.createImageData(s, s);
    const c = new THREE.Color();
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const u = (x + 0.5) / s;
        const v = 1 - (y + 0.5) / s;
        const th = -Math.PI / 2 + Math.PI * 2 * u;
        const up = Math.sin(th);
        c.set('#c4b294');
        // せなかは すこし こい
        c.lerp(new THREE.Color('#928168'), 0.6 * THREE.MathUtils.smoothstep(up, 0.2, 0.95));
        // 頭から 首の せなかの こい すじ（2 本）
        const side = Math.cos(th);
        if (v > 0.62 && up > 0.6) c.lerp(new THREE.Color('#5e5242'), 0.55 * Math.exp(-(((Math.abs(side) - 0.28) / 0.1) ** 2)));
        // うらと へりは 白っぽい
        c.lerp(new THREE.Color('#e2dacb'), THREE.MathUtils.smoothstep(-up, 0.1, 0.5));
        const k = (y * s + x) * 4;
        img.data[k] = c.r * 255;
        img.data[k + 1] = c.g * 255;
        img.data[k + 2] = c.b * 255;
        img.data[k + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  });
}

/** 大触角（先に 目）と 小触角。つけねが 原点で +Z へ のびる */
const snailEyeStalkGeo = () => mergedGeo('snailEyeStalk', () => [shapedTube([[0, 0, 0], [0, 0.012, 0.024], [0, 0.03, 0.05], [0, 0.05, 0.07]], (t) => { const r = THREE.MathUtils.lerp(0.0062, 0.0036, t); return [r, r]; }, 14, 10)]);
const snailFeelerGeo = () => mergedGeo('snailFeeler', () => [shapedTube([[0, 0, 0], [0, -0.004, 0.01], [0, -0.01, 0.02]], (t) => { const r = THREE.MathUtils.lerp(0.0048, 0.003, t); return [r, r]; }, 8, 8)]);
const SNAIL_STALK_TIP: [number, number, number] = [0, 0.05, 0.07];

export function Katatsumuri({ anim }: { anim: AnimRef }) {
  const bodyRef = useRef<THREE.Group>(null);
  const stalks = useRef<Array<THREE.Group | null>>([]);
  const feelers = useRef<Array<THREE.Group | null>>([]);
  const skin = useMemo<MatOpts>(() => ({ roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.2, map: snailSkinMap(), bumpMap: grainBump(77, 96), bumpScale: 0.9 }), []);
  const shell = useMemo(
    // うすい からは 光が すける。translucent（白っぽく 光る）だと 色が ぬけるので、あたたかい sheen だけ のせる
    () => mat('#ffffff', { map: snailShellMap(), roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2, sheen: 0.35, sheenColor: '#ffd89a', side: THREE.DoubleSide }),
    [],
  );
  useFrame(() => {
    const a = anim.current;
    // spray: からに ひっこむ（触角を まきこんで、頭から ちぢむ）
    const k = a.spray;
    if (bodyRef.current) {
      const crawl = Math.sin(a.t * 2.2) * 0.025 * a.walk;
      bodyRef.current.scale.set(1, 1 - k * 0.35, (1 - k * 0.7) * (1 + crawl));
      bodyRef.current.position.z = -k * 0.05;
    }
    stalks.current.forEach((g, i) => {
      if (!g) return;
      const s = i === 0 ? 1 : -1;
      // 大触角は ゆっくり べつべつに ゆれて あたりを さぐる
      g.rotation.set(-0.15 + Math.sin(a.t * 0.8 + i * 1.7) * 0.12 - a.startle * 0.6, s * (0.32 + Math.sin(a.t * 0.6 + i) * 0.1), 0);
      g.scale.setScalar(Math.max(0.01, (1 - k) * (1 - a.startle * 0.5)));
    });
    feelers.current.forEach((g, i) => {
      if (!g) return;
      const s = i === 0 ? 1 : -1;
      g.rotation.set(0.25 + Math.sin(a.t * 1.6 + i) * 0.15, s * 0.5, 0);
      g.scale.setScalar(Math.max(0.01, 1 - k));
    });
  });
  return (
    <group>
      <group ref={bodyRef}>
        <Part geometry={snailBodyGeo()} color="#ffffff" surface={skin} castShadow />
        {/* 大触角 2 本（先に 黒い 目）と 小触角 2 本 */}
        {[1, -1].map((s, i) => (
          <group key={s} ref={(g) => void (stalks.current[i] = g)} position={[s * 0.011, 0.062, SNAIL_HEAD_Z]}>
            <Part geometry={snailEyeStalkGeo()} color="#b8a688" surface={skin} />
            <M color="#b8a688" surface={skin} position={SNAIL_STALK_TIP} scale={0.0062} />
            <M color="#1e1a16" surface={{ roughness: 0.15, clearcoat: 1 }} position={[SNAIL_STALK_TIP[0], SNAIL_STALK_TIP[1] + 0.002, SNAIL_STALK_TIP[2] + 0.0035]} scale={0.0032} />
          </group>
        ))}
        {[1, -1].map((s, i) => (
          <group key={s} ref={(g) => void (feelers.current[i] = g)} position={[s * 0.012, 0.036, 0.183]}>
            <Part geometry={snailFeelerGeo()} color="#b8a688" surface={skin} />
          </group>
        ))}
      </group>
      {/* から：右まき。まき軸を からだの 左・すこし 上へ ねかせ（横から 見ると うずが 見える）、
          口を 前に むけて からだの 上（右より）に のせる。口は 外套膜（からだの ふち）で ふさがる */}
      <group position={[0.03, 0.127, -0.04]} rotation={[-0.35, 0, 0]}>
        <group rotation={[-0.3, 0, -1.1]}>
          <mesh geometry={snailShellGeo()} material={shell} rotation={[0, 3.77, 0]} scale={[-1, 1, 1]} castShadow />
        </group>
        <M color="#8f7f66" surface={{ roughness: 0.35, clearcoat: 0.7, bumpMap: grainBump(77, 96), bumpScale: 0.6 }} position={[-0.037, -0.076, 0.014]} rotation={[-0.08, 0, 0]} scale={[0.05, 0.052, 0.014]} />
      </group>
    </group>
  );
}

/* ───────────── カナブン ───────────── */

export function Kanabun({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.6);
  const wings = useRef<THREE.Group>(null);
  // 金属のような つや（あかがね〜みどり）
  const shell = useMemo(() => ({ roughness: 0.25, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.5, normalMap: striaeNormal(3, 0.5), normalScale: 0.5 }), []);
  useFrame(() => {
    const a = anim.current;
    if (wings.current) {
      wings.current.children.forEach((c, i) => {
        const s = i === 0 ? 1 : -1;
        c.rotation.z = s * a.flap * (0.5 + Math.sin(a.t * 45) * 0.3);
      });
    }
  });
  return (
    <group ref={body}>
      <group ref={wings} position={[0, 0.06, -0.05]}>
        {[1, -1].map((s) => (
          <group key={s} scale={[s, 1, 1]}>
            <Part geometry={elytronHalf()} color="#5f6b2a" surface={shell} position={[0, -0.03, 0]} scale={[0.098, 0.05, 0.13]} castShadow />
          </group>
        ))}
      </group>
      <Part geometry={shieldGeo()} color="#6a5a26" surface={shell} position={[0, 0.06, 0.1]} scale={[0.09, 0.045, 0.06]} castShadow />
      <M color="#4a4020" surface={shell} position={[0, 0.045, 0.165]} scale={[0.045, 0.028, 0.04]} />
      <CompoundEye position={[0.04, 0.045, 0.165]} size={0.012} />
      <CompoundEye position={[-0.04, 0.045, 0.165]} size={0.012} />
      <Antenna position={[0.03, 0.04, 0.19]} side={1} length={0.06} thick={0.004} kind="lamellate" color="#2a2010" anim={anim} rotation={[0, 0.5, 0]} />
      <Antenna position={[-0.03, 0.04, 0.19]} side={-1} length={0.06} thick={0.004} kind="lamellate" color="#2a2010" anim={anim} rotation={[0, 0.5, 0]} />
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.06, 0.03, 0.11 - p * 0.08]} side={s as 1 | -1} pair={p} spec={CHAFER_LEG} color="#3a3018" anim={anim} />
        )),
      )}
    </group>
  );
}

const CHAFER_LEG: LegSpec = { femur: 0.06, tibia: 0.06, tarsus: 0.06, thick: 0.01, tarsi: 4, teeth: 2 };

/* ───────────── クロオオアリ（はたらきアリ） ───────────── */

const ANT_LEG: LegSpec = { femur: 0.07, tibia: 0.07, tarsus: 0.06, thick: 0.007, tarsi: 3 };

export function Kurooari({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 1);
  const shell = useMemo(() => ({ roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 }), []);
  return (
    <group ref={body} position={[0, 0.03, 0]}>
      {/* あたま・むね・こし（くびれ）・はら の 3 つに わかれた からだ */}
      <Part geometry={GEO.sphere()} color="#151313" surface={shell} position={[0, 0.06, 0.12]} scale={[0.04, 0.036, 0.04]} castShadow />
      <CompoundEye position={[0.034, 0.068, 0.13]} size={0.009} />
      <CompoundEye position={[-0.034, 0.068, 0.13]} size={0.009} />
      <Antenna position={[0.015, 0.08, 0.15]} side={1} length={0.12} thick={0.004} kind="clavate" color="#1a1616" anim={anim} rotation={[0.6, 0.5, 0]} />
      <Antenna position={[-0.015, 0.08, 0.15]} side={-1} length={0.12} thick={0.004} kind="clavate" color="#1a1616" anim={anim} rotation={[0.6, 0.5, 0]} />
      <Part geometry={bodyGeo('antMesosoma', [[-0.04, 0.01, 0.012, -0.012], [-0.022, 0.016, 0.018, -0.016], [0.005, 0.019, 0.026, -0.02], [0.03, 0.022, 0.032, -0.02], [0.05, 0.012, 0.018, -0.012]], { nt: 2.2 })} color="#1c1818" surface={shell} position={[0, 0.058, 0.04]} />
      <M color="#1c1818" surface={shell} position={[0, 0.055, -0.02]} scale={[0.014, 0.018, 0.012]} />
      <Part geometry={abdomenZ(4)} color="#191515" surface={shell} position={[0, 0.06, -0.08]} scale={[0.045, 0.04, 0.055]} castShadow />
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.015, 0.05, 0.07 - p * 0.03]} side={s as 1 | -1} pair={p} spec={ANT_LEG} color="#1a1616" anim={anim} spread={0.2} />
        )),
      )}
    </group>
  );
}

/* ───────────── ショウリョウバッタ（メス。とがった あたま） ───────────── */

const SLENDER_LEG: LegSpec = { femur: 0.07, tibia: 0.07, tarsus: 0.03, thick: 0.007, tarsi: 3 };
const SHOURYOU_HIND: JumpLegSpec = { knee: [0.008, 0.089, -0.287], foot: [0.004, -0.15, 0.2], thick: [0.01, 0.017], shin: 0.0045, tarsus: 0.04, spines: 7 };

/** とがった 頭（+Z が 先）：先へ 細く なり、顔は ななめ後ろへ そぎ落ちる */
const shouryouHeadGeo = () =>
  bodyGeo('shouryouHead', [[-0.06, 0.028, 0.03, -0.028], [0, 0.03, 0.034, -0.03], [0.07, 0.021, 0.03, -0.012], [0.12, 0.009, 0.022, 0.006], [0.132, 0, 0.016, 0.016]], { nt: 2.2 });

/** 平たい 剣の ような 触角 */
const swordAntennaGeo = (s: number) =>
  sharedGeo(`swordAntenna${s}`, () => shapedTube([[0, 0, 0], [s * 0.01, 0.028, 0.04], [s * 0.024, 0.045, 0.088]], (t) => [0.0075 * (1 - t * 0.8), 0.002], 10, 6, [1, 0, 0]));

/** 細長い はね：おしりの 先まで とどき、先が とがる */
const shouryouWingGeo = () =>
  loftShell('shouryouWing', [[-0.4, 0.003, 0.002], [-0.3, 0.018, 0.014], [-0.12, 0.027, 0.02], [0, 0.026, 0.02], [0.03, 0.014, 0.01]], { base: -0.016, nt: 1.7, suture: 0.002, rings: 22, radial: 14 });

export function Shouryou({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 1);
  const skin = useMemo(() => ({ roughness: 0.6, bumpMap: grainBump(43, 64), bumpScale: 0.4 }), []);
  return (
    <group ref={body} position={[0, 0.03, 0]}>
      {/* とがった 円すいの あたま。目は うしろよりに */}
      <Part geometry={shouryouHeadGeo()} color="#7fae4a" surface={skin} position={[0, 0.058, 0.2]} rotation={[-0.25, 0, 0]} castShadow />
      <CompoundEye position={[0.022, 0.07, 0.24]} size={[0.01, 0.018, 0.016]} color="#5a6a3a" />
      <CompoundEye position={[-0.022, 0.07, 0.24]} size={[0.01, 0.018, 0.016]} color="#5a6a3a" />
      {/* 平たい 剣の ような 触角 */}
      {[1, -1].map((s) => (
        <Part key={s} geometry={swordAntennaGeo(s)} color="#6f9a40" surface={skin} position={[s * 0.012, 0.092, 0.262]} />
      ))}
      <Part geometry={GEO.capsule()} color="#86b552" surface={skin} position={[0, 0.06, 0.14]} rotation={[Math.PI / 2, 0, 0]} scale={[0.03, 0.08, 0.03]} />
      {/* ほそながい はらと はね */}
      <Part geometry={abdomenY(8)} color="#7aa848" surface={skin} position={[0, 0.06, -0.07]} rotation={[Math.PI / 2, 0, 0]} scale={[0.028, 0.32, 0.028]} castShadow />
      <Part geometry={shouryouWingGeo()} color="#90b860" surface={skin} position={[0, 0.076, 0.1]} castShadow />
      {[0, 1].map((p) => (
        <group key={p} position={[0, 0.04, 0.16 - p * 0.05]}>
          <Leg position={[0.025, 0, 0]} side={1} pair={p} spec={SLENDER_LEG} color="#7aa848" anim={anim} spread={0.4} />
          <Leg position={[-0.025, 0, 0]} side={-1} pair={p} spec={SLENDER_LEG} color="#7aa848" anim={anim} spread={0.4} />
        </group>
      ))}
      {/* とても 長い 後ろあし */}
      {[1, -1].map((s) => (
        <JumpLeg key={s} position={[s * 0.035, 0.06, 0.07]} side={s as 1 | -1} spec={SHOURYOU_HIND} color="#7aa848" shinColor="#6a9a3a" surface={skin} anim={anim} kick="spray" />
      ))}
    </group>
  );
}

/* ───────────── オニヤンマ（日本で いちばん 大きな トンボ） ───────────── */

const ONI_ABD: [number, number] = [-0.66, 0.0];
const ONI_SEGS: [number, number, number, number] = [-0.63, -0.03, 8, 0.07];

export function Oniyanma({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0);
  const abdomen = useMemo(
    () => ({
      roughness: 0.45,
      clearcoat: 0.4,
      clearcoatRoughness: 0.3,
      // 黒い はらに、節ごとに 黄色い 輪（節の 前より）
      map: ringPaint('oniyanma', ONI_ABD[0], ONI_ABD[1], (z) => {
        const [a, b, n] = ONI_SEGS;
        const t = ((z - a) / (b - a)) * n;
        if (t < 0 || t > n) return '#16130f';
        const f = t - Math.floor(t);
        return f > 0.62 && f < 0.82 ? '#e2c23a' : '#16130f';
      }),
    }),
    [],
  );
  const shell = useMemo(() => ({ roughness: 0.5, clearcoat: 0.3 }), []);
  return (
    <group ref={body}>
      {/* 頭：エメラルド色の 大きな 複眼が、あたまの てっぺんで 1 点だけ くっつく。顔は 黄色 */}
      <CompoundEye position={[0.033, 0.075, 0.175]} size={[0.042, 0.04, 0.04]} color="#2f9a5e" />
      <CompoundEye position={[-0.033, 0.075, 0.175]} size={[0.042, 0.04, 0.04]} color="#2f9a5e" />
      <M color="#e0c23a" surface={shell} position={[0, 0.045, 0.2]} scale={[0.036, 0.026, 0.02]} />
      <M color="#1a1612" position={[0, 0.028, 0.205]} scale={[0.026, 0.012, 0.014]} />
      {/* 胸：黒地に 黄色の ななめの すじ（よこに 2 本ずつ・前に 2 本） */}
      <Part
        geometry={bodyGeo('oniThorax', [[-0.03, 0.02, 0.03, -0.02], [0.0, 0.045, 0.055, -0.045], [0.07, 0.05, 0.06, -0.05], [0.13, 0.035, 0.045, -0.03], [0.15, 0.018, 0.02, -0.015]], { nt: 2.2 })}
        color="#1d1915"
        surface={shell}
        position={[0, 0.05, 0]}
        castShadow
      />
      {[1, -1].map((s) =>
        [0.03, 0.085].map((z) => (
          <M key={`${s}${z}`} geo={GEO.box()} color="#e2c23a" position={[s * 0.047, 0.05, z]} rotation={[0.55, 0, 0]} scale={[0.004, 0.085, 0.012]} />
        )),
      )}
      {[1, -1].map((s) => (
        <M key={s} geo={GEO.box()} color="#e2c23a" position={[s * 0.018, 0.1, 0.11]} rotation={[0.9, 0, 0]} scale={[0.008, 0.045, 0.004]} />
      ))}
      {/* はら：太くて 長い。黒に 黄色の 輪 */}
      <Part
        geometry={bodyGeo(
          'oniAbdomen',
          [[ONI_ABD[0], 0, 0.004, -0.004], [-0.64, 0.014, 0.016, -0.014], [-0.58, 0.026, 0.026, -0.024], [-0.4, 0.026, 0.026, -0.025], [-0.2, 0.027, 0.027, -0.026], [-0.11, 0.024, 0.025, -0.023], [-0.06, 0.034, 0.035, -0.033], [-0.02, 0.03, 0.03, -0.03], [ONI_ABD[1], 0.012, 0.012, -0.012]],
          { segs: ONI_SEGS, rings: 64 },
        )}
        color="#ffffff"
        surface={abdomen}
        position={[0, 0.05, 0]}
        castShadow
      />
      <DragonLegs anim={anim} color="#1a1612" z={0.115} />
      {/* はねは すきとおって、つけねが すこし きいろい */}
      {[1, -1].map((s) => (
        <group key={s}>
          <DragonWing anim={anim} side={s as 1 | -1} front k={1.25} z={0.02} tint="#f1ecd6" />
          <DragonWing anim={anim} side={s as 1 | -1} front={false} k={1.25} z={0.0} tint="#f1ecd6" />
        </group>
      ))}
    </group>
  );
}

/* ───────────── ハキリアリ（はっぱを はこぶ はたらきアリ） ───────────── */

const LEAFCUTTER_LEG: LegSpec = { femur: 0.085, tibia: 0.08, tarsus: 0.06, thick: 0.006, tarsi: 3 };

const leafBit = (s: THREE.Shape) => {
  // あごで くわえる ところが 原点。はっぱの きれはしは 上（+y）へ 立ち、すこし 後ろ（+x）へ ひろがる
  s.moveTo(0, 0);
  s.bezierCurveTo(-0.14, 0.3, -0.08, 0.76, 0.24, 0.96);
  s.bezierCurveTo(0.55, 1.12, 0.8, 0.82, 0.74, 0.5);
  s.bezierCurveTo(0.68, 0.24, 0.36, 0.04, 0, 0);
};

/** はっぱの きれはしの もよう（ShapeGeometry の UV は 形の 座標そのまま：0..1） */
function leafTexture() {
  return paint('leafBit', 128, (g, s) => {
    g.fillStyle = '#5c9c38';
    g.fillRect(0, 0, s, s);
    const P = (u: number, v: number): [number, number] => [u * s, (1 - v) * s];
    g.strokeStyle = '#9cc870';
    g.lineCap = 'round';
    g.lineWidth = s * 0.03;
    g.beginPath();
    g.moveTo(...P(0.05, 0.02));
    g.lineTo(...P(0.5, 1));
    g.stroke();
    g.lineWidth = s * 0.012;
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const [x, y] = [0.05 + 0.45 * t, 0.02 + 0.98 * t];
      g.beginPath();
      g.moveTo(...P(x, y));
      g.lineTo(...P(x + 0.3, y + 0.08));
      g.moveTo(...P(x, y));
      g.lineTo(...P(x - 0.25, y + 0.12));
      g.stroke();
    }
  });
}

function Spine({ position, rotation, len = 0.03, color }: { position: [number, number, number]; rotation: [number, number, number]; len?: number; color: string }) {
  return <M geo={GEO.cone()} color={color} position={position} rotation={rotation} scale={[0.005, len, 0.005]} />;
}

export function Hakiriari({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 1);
  const leaf = useRef<THREE.Group>(null);
  const shell = useMemo(() => ({ ...SURF.granular(), roughness: 0.6 }), []);
  const leafMat = useMemo(() => mat('#ffffff', { map: leafTexture(), roughness: 0.55, side: THREE.DoubleSide, translucent: true }), []);
  const leafGeo = shapeGeo('leafBit', leafBit);
  const C = '#8c3b18';
  useFrame(() => {
    const a = anim.current;
    // 歩くと はっぱが ゆらゆら（ほのかに 旗の ように）
    if (leaf.current) {
      leaf.current.rotation.x = -0.35 + Math.sin(a.gait * 2) * 0.06 * a.walk;
      leaf.current.rotation.z = Math.sin(a.t * 1.7) * 0.05;
    }
  });
  return (
    <group ref={body} position={[0, 0.03, 0]}>
      {/* 大きな ハート形の 頭：後ろの かどに とげ */}
      <Part
        geometry={bodyGeo('attaHead', [[0.08, 0.02, 0.02, -0.015], [0.095, 0.048, 0.04, -0.028], [0.13, 0.045, 0.036, -0.03], [0.165, 0.03, 0.022, -0.02], [0.18, 0.012, 0.01, -0.01]], {
          nt: 2.4,
          // 後ろの まん中を へこませて ハート形に
          extra: (p) => {
            if (p.z < 0.1) p.z += 0.012 * Math.exp(-((p.x / 0.018) ** 2));
          },
        })}
        color={C}
        surface={shell}
        position={[0, 0.06, 0]}
        castShadow
      />
      {[1, -1].map((s) => (
        <group key={s}>
          <Spine position={[s * 0.034, 0.1, 0.09]} rotation={[-1.2, 0, -s * 0.5]} color={C} />
          <CompoundEye position={[s * 0.04, 0.07, 0.15]} size={0.007} color="#2a1810" />
          {/* 大あご（はっぱの はしを くわえる） */}
          <M color="#5a2410" surface={shell} position={[s * 0.012, 0.05, 0.185]} rotation={[0, s * 0.5, 0]} scale={[0.008, 0.008, 0.022]} />
          <Antenna position={[s * 0.016, 0.08, 0.165]} side={s as 1 | -1} length={0.14} thick={0.004} kind="filiform" color="#7a3416" anim={anim} rotation={[0.4, 0.55, 0]} />
        </group>
      ))}
      {/* むね：背中に 3 対の とげ */}
      <Part geometry={bodyGeo('attaMeso', [[-0.02, 0.01, 0.01, -0.01], [0.0, 0.018, 0.022, -0.018], [0.04, 0.02, 0.025, -0.02], [0.065, 0.016, 0.02, -0.016], [0.08, 0.01, 0.012, -0.01]])} color={C} surface={shell} position={[0, 0.065, 0]} />
      {[1, -1].map((s) =>
        (
          [
            [0.062, 0.088, -0.5],
            [0.035, 0.093, -0.2],
            [0.0, 0.087, 0.5],
          ] as const
        ).map(([z, y, tilt]) => <Spine key={`${s}${z}`} position={[s * 0.012, y, z]} rotation={[tilt, 0, -s * 0.45]} len={0.022} color={C} />),
      )}
      {/* こしの 2 つの ふし と、小さめの はら */}
      <M color={C} surface={shell} position={[0, 0.062, -0.03]} scale={[0.01, 0.012, 0.011]} />
      <M color={C} surface={shell} position={[0, 0.06, -0.048]} scale={[0.014, 0.013, 0.012]} />
      <Part geometry={abdomenZ(4)} color="#6e2c12" surface={shell} position={[0, 0.06, -0.1]} scale={[0.04, 0.036, 0.05]} castShadow />
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.012, 0.055, 0.06 - p * 0.028]} side={s as 1 | -1} pair={p} spec={LEAFCUTTER_LEG} color="#7a3416" anim={anim} spread={0.25} />
        )),
      )}
      {/* くわえた はっぱの きれはし（からだより 大きい） */}
      <group ref={leaf} position={[0, 0.05, 0.2]}>
        {/* 正面から 見ても はっぱと わかるよう、すこし ななめに もつ */}
        <group rotation={[0, Math.PI / 2 - 0.55, 0]} scale={0.25}>
          <mesh geometry={leafGeo} material={leafMat} castShadow />
        </group>
      </group>
    </group>
  );
}

/* ───────────── オオスズメバチ（はたらきバチ） ───────────── */

const HORNET_LEG: LegSpec = { femur: 0.07, tibia: 0.07, tarsus: 0.06, thick: 0.01, tarsi: 4 };
const HORNET_GASTER: [number, number] = [-0.3, -0.02];
const HORNET_SEGS: [number, number, number, number] = [-0.28, -0.04, 6, 0.06];

const waspWing = (s: THREE.Shape) => {
  s.moveTo(0, 0.015);
  s.bezierCurveTo(0.3, 0.08, 0.75, 0.09, 1, 0.03);
  s.bezierCurveTo(0.92, -0.04, 0.45, -0.06, 0, -0.015);
};

function HornetWing({ anim, side, fore }: { anim: AnimRef; side: 1 | -1; fore: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const geo = shapeGeo('waspWing', waspWing);
  // こはくいろに すける はね
  const material = useMemo(
    () => mat('#ffffff', { map: veinWing('#b8792c', '#4a2c12', 0.75), opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, roughness: 0.25 }),
    [],
  );
  useFrame(() => {
    const a = anim.current;
    const g = ref.current;
    if (!g) return;
    // とまって いる ときは はらの 上に 後ろむきに たたむ。とぶ ときは よこに ひらいて はばたく
    const open = a.flap;
    g.rotation.y = THREE.MathUtils.lerp(Math.PI / 2 - (fore ? 0.16 : 0.24), 0.15, open);
    g.rotation.z = open * Math.sin(a.t * 70 + (fore ? 0 : 0.6)) * 0.7 + a.spray * 0.15;
  });
  return (
    <group position={[side * 0.02, fore ? 0.108 : 0.103, fore ? 0.07 : 0.045]} scale={[side, 1, 1]}>
      <group ref={ref}>
        <group rotation={[-Math.PI / 2, 0, 0]} scale={fore ? [0.27, 0.32, 1] : [0.19, 0.24, 1]}>
          <mesh geometry={geo} material={material} />
        </group>
      </group>
    </group>
  );
}

export function Oosuzumebachi({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.6);
  const jaws = useRef<THREE.Group>(null);
  const gaster = useRef<THREE.Group>(null);
  const fur = useMemo(() => ({ roughness: 0.7, sheen: 0.4, sheenColor: '#8a6a3a' }), []);
  const band = useMemo(
    () => ({
      roughness: 0.5,
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
      // 節ごとに 前が こげちゃ、後ろが だいだいの 帯。おしりの 先は だいだい
      map: ringPaint('suzumebachi', HORNET_GASTER[0], HORNET_GASTER[1], (z) => {
        const [a, b, n] = HORNET_SEGS;
        const t = ((z - a) / (b - a)) * n;
        if (t < 1) return '#e59b25';
        if (t > n) return '#2a1a10';
        const f = t - Math.floor(t);
        const k = Math.floor(t);
        return f < (k === n - 1 ? 0.28 : 0.5) ? '#e59b25' : '#2a1a10';
      }),
    }),
    [],
  );
  useFrame(() => {
    const a = anim.current;
    // spray: 大あごを カチカチ ならして おどかす
    if (jaws.current) {
      const clack = a.spray * Math.abs(Math.sin(a.t * 22));
      jaws.current.children.forEach((c, i) => {
        c.rotation.y = (i === 0 ? 1 : -1) * (0.15 + clack * 0.55);
      });
    }
    // はらを ゆっくり のびちぢみ（いきを している）
    if (gaster.current) gaster.current.scale.z = 1 + Math.sin(a.t * 3) * 0.03;
  });
  return (
    <group ref={body} position={[0, 0.02, 0]}>
      {/* 大きな だいだいいろの 頭。目は こげちゃ、てっぺんに 3 つの 単眼 */}
      <Part geometry={GEO.sphere()} color="#e39a2a" surface={SURF.chitin(0.45)} position={[0, 0.065, 0.135]} scale={[0.056, 0.048, 0.036]} castShadow />
      {[1, -1].map((s) => (
        <group key={s}>
          <CompoundEye position={[s * 0.042, 0.075, 0.143]} size={[0.014, 0.03, 0.02]} color="#3a2414" />
          <Antenna position={[s * 0.012, 0.085, 0.165]} side={s as 1 | -1} length={0.13} thick={0.006} kind="filiform" color="#2a1a10" anim={anim} rotation={[0.2, 0.35, 0]} />
        </group>
      ))}
      {[-0.012, 0, 0.012].map((x) => (
        <M key={x} color="#3a2414" position={[x, 0.11, 0.138 - Math.abs(x) * 0.5]} scale={0.005} />
      ))}
      {/* 大あご：黒い 先の 太い あご */}
      <group ref={jaws} position={[0, 0.04, 0.16]}>
        {[1, -1].map((s) => (
          <group key={s} position={[s * 0.02, 0, 0]}>
            <M color="#e39a2a" surface={SURF.chitin(0.4)} position={[-s * 0.008, 0, 0.012]} scale={[0.01, 0.009, 0.02]} />
            <M color="#1a120c" surface={SURF.chitin(0.3)} position={[-s * 0.014, 0, 0.028]} scale={[0.008, 0.007, 0.012]} />
          </group>
        ))}
      </group>
      {/* むね：こげちゃ〜黒、こまかい 毛 */}
      <Part geometry={bodyGeo('hornetThorax', [[0.0, 0.015, 0.02, -0.015], [0.02, 0.042, 0.05, -0.04], [0.06, 0.046, 0.055, -0.045], [0.1, 0.038, 0.045, -0.035], [0.115, 0.02, 0.025, -0.018]], { nt: 2.2 })} color="#2a1d14" surface={fur} position={[0, 0.06, 0]} castShadow />
      <M color="#b0782a" surface={fur} position={[0, 0.1, 0.012]} scale={[0.016, 0.006, 0.01]} />
      {/* こしの くびれ と 帯の ある はら */}
      <M color="#2a1d14" surface={fur} position={[0, 0.058, -0.012]} scale={[0.012, 0.012, 0.014]} />
      <group ref={gaster} position={[0, 0.055, 0]}>
        <Part
          geometry={bodyGeo('hornetGaster', [[HORNET_GASTER[0], 0, 0.004, -0.004], [-0.29, 0.02, 0.02, -0.02], [-0.24, 0.045, 0.045, -0.042], [-0.14, 0.058, 0.055, -0.052], [-0.06, 0.05, 0.05, -0.045], [HORNET_GASTER[1], 0.022, 0.024, -0.02]], { segs: HORNET_SEGS, rings: 56 })}
          color="#ffffff"
          surface={band}
          castShadow
        />
      </group>
      {[1, -1].map((s) => (
        <group key={s}>
          <HornetWing anim={anim} side={s as 1 | -1} fore={false} />
          <HornetWing anim={anim} side={s as 1 | -1} fore />
        </group>
      ))}
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <Leg key={`${p}${s}`} position={[s * 0.03, 0.035, 0.09 - p * 0.03]} side={s as 1 | -1} pair={p} spec={HORNET_LEG} color="#3a2414" anim={anim} spread={0.35} />
        )),
      )}
    </group>
  );
}

/* ───────────── アリ 3 種（docs/visitors-research-3.md）の 共通の からだ ───────────── */

export interface AntLook {
  /** 頭・むね・こしの 色 と はらの 色 */
  body: string;
  gaster: string;
  /** 頭の 大きさ [はば, 高さ, 長さ]（半径） */
  head: [number, number, number];
  /** 頭の 前後の 位置 */
  headZ: number;
  /** はらの 大きさ（abdomenZ の 半径） */
  gasterSize: [number, number, number];
  /** こしの ふし（ヒアリ・グンタイアリは 2 つ、サシハリアリは 大きな 1 つ） */
  nodes: Array<{ z: number; s: [number, number, number] }>;
  /** 大あご：short = ふつう、sickle = かまの ような 長い あご（グンタイアリの 兵隊）、teeth = 太い あご（サシハリアリ）、
   *  long = 前へ のびる 細長い あご（内がわに 歯。ブルドッグアリ） */
  jaws: 'short' | 'sickle' | 'teeth' | 'long';
  /** 大あごの 色（省略すると 種ごとの 既定） */
  jawColor?: string;
  /** おしりの 針 */
  sting: number;
  leg: LegSpec;
  antenna: { length: number; thick: number; kind: AntennaKind };
  /** 目の 大きさ（グンタイアリは ごく 小さい） */
  eye: number;
  surface: MatOpts;
  /** いかく（spray）の とき はらを ふるわせる（サシハリアリの 発音） */
  rattle?: boolean;
}

export function AntBody({ anim, look, shadows = true }: { anim: AnimRef; look: AntLook; shadows?: boolean }) {
  const body = useBodyMotion(anim, 1);
  const gaster = useRef<THREE.Group>(null);
  const jaws = useRef<THREE.Group>(null);
  const L = look;
  useFrame(() => {
    const a = anim.current;
    // いかく：はらを もちあげて 針を 見せる（サシハリアリは ぶるぶる ふるわせて 音を 出す）
    if (gaster.current) {
      gaster.current.rotation.x = a.spray * 0.75 + (L.rattle ? Math.sin(a.t * 60) * 0.06 * a.spray : 0) + Math.sin(a.gait * 2) * 0.03 * a.walk;
    }
    if (jaws.current) {
      // ブルドッグアリは ふだん 閉じぎみで、おどかす ときに 大きく ひらく
      const open = L.jaws === 'sickle' ? 0.12 : L.jaws === 'long' ? 0.04 + a.spray * 0.55 : 0.1 + a.spray * 0.45;
      jaws.current.children.forEach((c, i) => (c.rotation.y = (i === 0 ? 1 : -1) * open));
    }
  });
  const [hw, hh, hl] = L.head;
  const hz = L.headZ;
  // useBodyMotion の group は 毎フレーム 位置が 上書きされるので、持ち上げは 外がわの group で
  return (
    <group position={[0, 0.03, 0]}>
      <group ref={body}>
        {/* あたま（ひらたく、すこし 角ばった 形） */}
        <Part geometry={antHeadGeo()} color={L.body} surface={L.surface} position={[0, 0.062, hz]} scale={[hw, hh, hl]} castShadow={shadows} />
        {[1, -1].map((s) => (
          <group key={s}>
            <CompoundEye position={[s * hw * 0.82, 0.07, hz + hl * 0.3]} size={L.eye} color="#1a1210" />
            <Antenna position={[s * 0.014, 0.072, hz + hl * 0.85]} side={s as 1 | -1} length={L.antenna.length} thick={L.antenna.thick} kind={L.antenna.kind} color={L.body} anim={anim} rotation={[0.55, 0.5, 0]} />
          </group>
        ))}
        <group ref={jaws} position={[0, 0.052, hz + hl * 0.9]}>
          {[1, -1].map((s) => (
            <group key={s} position={[s * 0.014, 0, 0]}>
              {L.jaws === 'sickle' ? (
                // かまの ような 長い 大あご：外へ ひろがってから 内がわへ まがる
                <mesh geometry={sickleJawGeo()} material={mat(L.jawColor ?? '#3a2010', SURF.chitin(0.6))} scale={[s, 1, 1]} />
              ) : L.jaws === 'long' ? (
                // 前へ まっすぐ のびて 先が 内がわへ まがる 細長い 大あご（内がわに のこぎりの 歯）
                <mesh geometry={longJawGeo()} material={mat(L.jawColor ?? '#b0843a', SURF.chitin(0.55))} scale={[s * 1.25, 1.25, 1.2]} castShadow={shadows} />
              ) : (
                <M color={L.jaws === 'teeth' ? '#1a0e08' : '#4a1c0c'} surface={SURF.chitin(0.6)} position={[-s * 0.004, 0, 0.01]} rotation={[0, -s * 0.5, 0]} scale={L.jaws === 'teeth' ? [0.007, 0.006, 0.02] : [0.005, 0.004, 0.014]} />
              )}
            </group>
          ))}
        </group>
        {/* むね */}
        <Part
          geometry={bodyGeo('antThorax', [[-0.052, 0, 0.006, 0.006], [-0.042, 0.011, 0.013, -0.01], [-0.022, 0.017, 0.02, -0.017], [0.005, 0.02, 0.028, -0.02], [0.03, 0.023, 0.032, -0.02], [0.05, 0.014, 0.02, -0.012], [0.058, 0, 0.006, 0.006]], { nt: 2.2 })}
          color={L.body}
          surface={L.surface}
          position={[0, 0.058, 0.04]}
          castShadow={shadows}
        />
        {/* こしの ふし */}
        {L.nodes.map((n, i) => (
          <M key={i} color={L.body} surface={L.surface} position={[0, 0.06, n.z]} scale={n.s} />
        ))}
        {/* はら（ねもとを 中心に もちあがる）と 針 */}
        <group ref={gaster} position={[0, 0.06, L.nodes[L.nodes.length - 1]!.z - L.nodes[L.nodes.length - 1]!.s[2]]}>
          <Part geometry={abdomenZ(4)} color={L.gaster} surface={L.surface} position={[0, 0, -L.gasterSize[2]]} scale={L.gasterSize} castShadow={shadows} />
          <M geo={GEO.cone()} color="#2a1a14" surface={SURF.chitin(0.5)} position={[0, -L.gasterSize[1] * 0.1, -L.gasterSize[2] * 2 - L.sting * 0.4]} rotation={[-Math.PI / 2, 0, 0]} scale={[L.sting * 0.12, L.sting, L.sting * 0.12]} />
        </group>
        {[0, 1, 2].map((p) =>
          [1, -1].map((s) => <Leg key={`${p}${s}`} position={[s * 0.015, 0.05, 0.07 - p * 0.03]} side={s as 1 | -1} pair={p} spec={L.leg} color={L.body} anim={anim} spread={0.22} />),
        )}
      </group>
    </group>
  );
}

/** アリの 頭（半径 1。上から 見ると 角の まるい 四角、横から 見ると ひらたい） */
const antHeadGeo = () =>
  bodyGeo('antHead', [[-1, 0, 0.3, 0.3], [-0.85, 0.75, 0.75, -0.65], [-0.3, 1, 0.95, -0.85], [0.4, 0.95, 0.85, -0.8], [0.85, 0.62, 0.5, -0.5], [1, 0, 0.1, 0.1]], { nt: 2.8, nb: 2.4 });

const sickleJawGeo = () =>
  mergedGeo('antSickle', () => [
    shapedTube(
      [
        [0, 0, 0],
        [0.02, 0, 0.03],
        [0.022, 0.004, 0.065],
        [0.008, 0.006, 0.09],
        [-0.008, 0.004, 0.098],
      ],
      (t) => {
        const r = 0.0058 * (1 - t) + 0.0008;
        return [r, r * 0.75];
      },
      12,
      8,
    ),
  ]);

/** ブルドッグアリの 大あご（右がわ。左は x を 反転）：頭の 長さ より 長く 前へ のび、先は 内がわへ。内がわの ふちに 歯が ならぶ */
const longJawGeo = () =>
  mergedGeo('antLongJaw', () => {
    const blade = shapedTube(
      [
        [0, 0, 0],
        [0.003, -0.001, 0.02],
        [0.002, -0.002, 0.042],
        [-0.004, -0.002, 0.058],
        [-0.011, -0.002, 0.066],
      ],
      (t) => {
        const r = 0.0048 * (1 - t * 0.7) + 0.0006;
        return [r, r * 0.6];
      },
      16,
      8,
    );
    // 内がわ（-x）の 歯：根もとから 先へ 小さく なる
    const teeth = [0.014, 0.024, 0.033, 0.042, 0.05].map((z, i) => {
      const x = 0.0025 - (z > 0.042 ? (z - 0.042) * 0.4 : 0) - 0.003;
      const len = 0.0045 - i * 0.0005;
      return shapedTube(
        [
          [x, -0.0015, z],
          [x - len * 0.6, -0.0015, z + 0.001],
          [x - len, -0.0015, z + 0.003],
        ],
        (t) => {
          const r = 0.0016 * (1 - t) + 0.0003;
          return [r, r * 0.7];
        },
        4,
        5,
      );
    });
    return [blade, ...teeth];
  });

/* ───────────── ヒアリ（はたらきアリ）：赤茶の からだ、黒っぽい はら、毒の 針 ───────────── */

const FIRE_ANT: AntLook = {
  body: '#a8461f',
  gaster: '#3a1610',
  head: [0.034, 0.026, 0.036],
  headZ: 0.115,
  gasterSize: [0.04, 0.035, 0.045],
  nodes: [
    { z: -0.012, s: [0.011, 0.014, 0.01] },
    { z: -0.032, s: [0.013, 0.013, 0.011] },
  ],
  jaws: 'short',
  sting: 0.022,
  leg: { femur: 0.06, tibia: 0.06, tarsus: 0.05, thick: 0.006, tarsi: 3 },
  antenna: { length: 0.1, thick: 0.0025, kind: 'clavate' },
  eye: 0.007,
  surface: { roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25 },
};

export function Hiari({ anim }: { anim: AnimRef }) {
  return <AntBody anim={anim} look={FIRE_ANT} />;
}

/* ───────────── サシハリアリ：大きな 黒っぽい からだ、四角い 頭、大きな こしの ふし、太い 針 ───────────── */

const BULLET_ANT: AntLook = {
  body: '#3a1a12',
  gaster: '#2c140e',
  head: [0.038, 0.028, 0.046],
  headZ: 0.125,
  gasterSize: [0.046, 0.04, 0.055],
  nodes: [{ z: -0.02, s: [0.02, 0.024, 0.016] }],
  jaws: 'teeth',
  sting: 0.03,
  leg: { femur: 0.075, tibia: 0.075, tarsus: 0.055, thick: 0.008, tarsi: 3 },
  antenna: { length: 0.13, thick: 0.0045, kind: 'filiform' },
  eye: 0.009,
  surface: { ...SURF.granular(0.4), roughness: 0.55 },
  rattle: true,
};

export function Sashihariari({ anim }: { anim: AnimRef }) {
  return <AntBody anim={anim} look={BULLET_ANT} />;
}

/* ───────────── ブルドッグアリ（Myrmecia gulosa）：赤茶の 頭と 胸、黒い はら、長い 大あご、大きな 目 ───────────── */

const BULLDOG_ANT: AntLook = {
  body: '#9a2a14',
  gaster: '#141012',
  head: [0.038, 0.027, 0.042],
  headZ: 0.124,
  gasterSize: [0.044, 0.038, 0.056],
  // こしの ふしは 2 つ（腹柄節・後腹柄節）
  nodes: [
    { z: -0.014, s: [0.013, 0.016, 0.012] },
    { z: -0.038, s: [0.018, 0.018, 0.014] },
  ],
  jaws: 'long',
  jawColor: '#b0843a',
  sting: 0.03,
  leg: { femur: 0.088, tibia: 0.088, tarsus: 0.065, thick: 0.0075, tarsi: 3 },
  antenna: { length: 0.12, thick: 0.0035, kind: 'filiform' },
  // アリの 中でも とても 大きな 複眼
  eye: 0.014,
  surface: { ...SURF.granular(0.35), roughness: 0.5 },
};

export function Burudogguari({ anim }: { anim: AnimRef }) {
  return <AntBody anim={anim} look={BULLDOG_ANT} />;
}

/* ───────────── グンタイアリ：はたらきアリの 行列（1 ぴきは 大あごの 長い 兵隊アリ） ───────────── */

const ARMY_WORKER: AntLook = {
  body: '#7a4a22',
  gaster: '#5a3418',
  head: [0.03, 0.024, 0.034],
  headZ: 0.11,
  gasterSize: [0.034, 0.03, 0.04],
  nodes: [
    { z: -0.012, s: [0.01, 0.013, 0.01] },
    { z: -0.03, s: [0.012, 0.012, 0.01] },
  ],
  jaws: 'short',
  sting: 0.012,
  leg: { femur: 0.085, tibia: 0.085, tarsus: 0.06, thick: 0.006, tarsi: 3 },
  antenna: { length: 0.12, thick: 0.004, kind: 'filiform' },
  eye: 0.004,
  surface: { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 },
};
const ARMY_SOLDIER: AntLook = { ...ARMY_WORKER, body: '#8a5a2a', head: [0.042, 0.03, 0.044], headZ: 0.125, jaws: 'sickle' };

const COLUMN = { n: 6, length: 1.2, speed: 0.16 };

/** 行列の 1 ぴき（自分の 歩く リズムで あしを 動かす） */
function ColumnAnt({ i, flow, soldier }: { i: number; flow: { current: number }; soldier: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const anim = useRef<CreatureAnim>({ ...newAnim(), t: i * 1.7, walk: 1 });
  useFrame((_, dt) => {
    const a = anim.current;
    a.t += dt;
    a.walk = 1;
    a.gait += dt * 16;
    const g = ref.current;
    if (!g) return;
    // 列の 先へ 進み、はしまで 行ったら 後ろから また 出てくる（はしでは 小さく なって 消える）
    const k = (((i / COLUMN.n + flow.current / COLUMN.length) % 1) + 1) % 1;
    g.position.set(Math.sin(k * 9 + i) * 0.03, 0, (k - 0.5) * COLUMN.length);
    const fade = Math.min(1, k / 0.1, (1 - k) / 0.1);
    g.scale.setScalar(Math.max(0.001, fade));
  });
  // 最初の フレームの 前から 列に ならべておく（ずかんの 標本は 外接箱で 大きさを そろえる）
  const k0 = i / COLUMN.n;
  return (
    <group ref={ref} position={[0, 0, (k0 - 0.5) * COLUMN.length]} scale={Math.max(0.001, Math.min(1, k0 / 0.1, (1 - k0) / 0.1))}>
      {/* 6 ぴきぶんの 部品が 多いので、あしの 先は 省き（LiteContext）、影も 落とさない */}
      <LiteContext.Provider value={true}>
        <AntBody anim={anim} look={soldier ? ARMY_SOLDIER : ARMY_WORKER} shadows={false} />
      </LiteContext.Provider>
    </group>
  );
}

export function Guntaiari({ anim }: { anim: AnimRef }) {
  const flow = useRef(0);
  useFrame((_, dt) => {
    // 行列は とまらずに 進みつづける（タップで びくっと すると すこし はやく）
    flow.current += Math.min(dt, 0.1) * COLUMN.speed * (1 + anim.current.startle);
  });
  return (
    <group>
      {Array.from({ length: COLUMN.n }, (_, i) => (
        <ColumnAnt key={i} i={i} flow={flow} soldier={i === 2} />
      ))}
    </group>
  );
}

/* ───────────── セアカゴケグモ（メス。docs/visitors-research-4.md） ───────────── */

/**
 * つやの ある 黒い まるい はらに、せなかの 赤い たてすじ（すな時計形）と おなかがわの 赤い もよう。
 * 細く 長い 黒い あし。spray: あしを ちぢめて 死んだ ふり（びっくりすると あみから おちて じっと する）。
 */
export function Seakagokegumo({ anim }: { anim: AnimRef }) {
  const legs = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legMat = useMemo(() => mat('#121012', { roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }), []);
  const abdomen = useMemo(
    () => ({
      roughness: 0.18,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      // ロフトの UV：よこ（u）は まわり（0.5 が せなか、0 と 1 が おなか）、たて（v）は 前後。
      // せなかに すな時計形の 赤い たてすじ、おなかに 赤い もよう
      map: paint('redback', 256, (g, s) => {
        g.fillStyle = '#0d0b0d';
        g.fillRect(0, 0, s, s);
        g.fillStyle = '#d42a1f';
        const P = (around: number, along: number): [number, number] => [around * s, along * s];
        g.beginPath();
        g.moveTo(...P(0.475, 0.14));
        g.lineTo(...P(0.525, 0.14));
        g.lineTo(...P(0.545, 0.42));
        g.lineTo(...P(0.52, 0.55));
        g.lineTo(...P(0.55, 0.86));
        g.lineTo(...P(0.45, 0.86));
        g.lineTo(...P(0.48, 0.55));
        g.lineTo(...P(0.455, 0.42));
        g.closePath();
        g.fill();
        // おなかがわ（まわりの 0 と 1 の つなぎめ）
        for (const u of [0, 1]) {
          g.beginPath();
          g.ellipse(u * s, s * 0.42, s * 0.04, s * 0.06, 0, 0, Math.PI * 2);
          g.ellipse(u * s, s * 0.58, s * 0.03, s * 0.05, 0, 0, Math.PI * 2);
          g.fill();
        }
      }),
    }),
    [],
  );
  const legAngles = [0.45, 0.95, 2.05, 2.6];
  const legLen = [0.3, 0.24, 0.2, 0.28];
  useFrame(() => {
    const a = anim.current;
    // 死んだ ふり：あしを からだの 下へ ちぢめ、じっと する
    if (legs.current) {
      legs.current.children.forEach((c, i) => {
        const base = c.userData.base as number;
        // 歩く ときは 左右 こうごに あしを 前後へ ふる
        const step = Math.sin(a.gait + (i % 4) * Math.PI * 0.5 + (i >= 4 ? Math.PI : 0)) * 0.22 * a.walk;
        c.rotation.y = base * (1 - a.spray * 0.35) + step + Math.sin(a.t * 1.6 + i) * 0.03 * (1 - a.spray);
        c.rotation.x = a.spray * 0.9 - Math.max(0, Math.cos(a.gait + i)) * 0.15 * a.walk;
        c.scale.setScalar(1 - a.spray * 0.35);
      });
    }
    if (body.current) body.current.position.y = -a.spray * 0.02;
  });
  return (
    <group ref={body}>
      {/* まるい はら（つやつやの 黒） */}
      <Part geometry={spiderAbdomen()} color="#ffffff" surface={abdomen} position={[0, 0.07, -0.085]} scale={[0.075, 0.07, 0.09]} castShadow />
      {/* あたまむね（小さく、ひらたい） */}
      <Part geometry={GEO.sphere()} color="#151214" surface={SURF.chitin(0.6)} position={[0, 0.04, 0.035]} scale={[0.03, 0.02, 0.038]} castShadow />
      {[1, -1].map((s) => (
        <M key={s} color="#151214" surface={SURF.chitin(0.6)} position={[s * 0.008, 0.03, 0.075]} scale={[0.006, 0.008, 0.01]} />
      ))}
      {/* 8 本の 細い あし */}
      <group ref={legs} position={[0, 0.04, 0.035]}>
        {[1, -1].flatMap((s) =>
          legAngles.map((ang, i) => (
            <group key={`${s}${i}`} rotation={[0, s * ang, 0]} userData={{ base: s * ang }}>
              <mesh geometry={spiderLeg()} material={legMat} scale={[0.7 * legLen[i]!, legLen[i]!, legLen[i]!]} />
            </group>
          )),
        )}
      </group>
    </group>
  );
}

export const VISITOR_MODELS = {
  shiokara: Shiokara,
  monshiro: Monshiro,
  tonosama: Tonosama,
  dangomushi: Dangomushi,
  aburazemi: Aburazemi,
  akiakane: Akiakane,
  hotaru: Hotaru,
  enmakorogi: Enmakorogi,
  jorougumo: Jorougumo,
  katatsumuri: Katatsumuri,
  kanabun: Kanabun,
  kurooari: Kurooari,
  shouryou: Shouryou,
  oniyanma: Oniyanma,
  hakiriari: Hakiriari,
  oosuzumebachi: Oosuzumebachi,
  guntaiari: Guntaiari,
  hiari: Hiari,
  sashihariari: Sashihariari,
  burudogguari: Burudogguari,
  seakagokegumo: Seakagokegumo,
  oomukade: GiantCentipede,
  kurodokushibogumo: Kurodokushibogumo,
  kabakikomachigumo: Kabakikomachigumo,
  ruburon: Ruburon,
  tarantula: Tarantula,
  herakuresu: Herakuresu,
  ooenmahanmyou: Ooenmahanmyou,
  mimizu: Mimizu,
  ashidakagumo: Ashidakagumo,
  tamamushi: Tamamushi,
  konohamushi: Konohamushi,
  amagaeru: Amagaeru,
  miyamakuwagata: MiyamaKuwagata,
  minminzemi: Minminzemi,
  mitsubachi: Mitsubachi,
  afurikamitsubachi: Afurikamitsubachi,
  gohonzuno: Gohonzuno,
  oosukashiba: Oosukashiba,
  yonagunisan: Yonagunisan,
  iraga: Iraga,
  hitosujishimaka: Hitosujishimaka,
  hirozukinbae: Hirozukinbae,
  kirigirisu: Kirigirisu,
  // サドルバックキャタピラーは 幼虫の すがたで 来る（おとなは VISITOR_ADULTS）
  saddleback: SaddlebackLarva,
  yakeyasude: Yakeyasude,
  yamabiru: Yamabiru,
  madani: Madani,
  tsetsebae: Tsetsebae,
  // シャクトリムシも 幼虫の すがたで 来る
  kuwaedashaku: KuwaedashakuLarva,
} as const;

/** ガ・蚊・ハエの 幼虫（ずかんでだけ 見られる。にわには おとなだけが 来る） */
export const VISITOR_LARVAE: Partial<Record<VisitorId, (p: { anim: AnimRef }) => ReactElement>> = {
  oosukashiba: OosukashibaLarva,
  yonagunisan: YonagunisanLarva,
  iraga: IragaLarva,
  hitosujishimaka: Boufura,
  hirozukinbae: Uji,
  tsetsebae: TsetseLarva,
};

/** 幼虫の すがたで 来る 子の おとな（ずかんでだけ 見られる） */
export const VISITOR_ADULTS: Partial<Record<VisitorId, (p: { anim: AnimRef }) => ReactElement>> = {
  saddleback: SaddlebackMoth,
  kuwaedashaku: KuwaedashakuMoth,
};

/** 血を すって ふくらんだ すがた（ヤマビル・マダニ。ずかんでだけ 見られる） */
export const VISITOR_FED: Partial<Record<VisitorId, (p: { anim: AnimRef }) => ReactElement>> = {
  yamabiru: YamabiruFed,
  madani: MadaniFed,
};
