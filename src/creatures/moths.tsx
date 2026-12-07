import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { GEO, mat, SURF, type MatOpts } from '../three/materials';
import { fuzzTexture, grainBump, paint, ringPaint, skinNormal } from '../three/textures';
import type { CreatureAnim } from './anim';
import { larvaReach, M, useBodyMotion } from './common';
import { bodyGeo, curvedShapeGeo, loft, mergedGeo, segmentGeo, shapedTube, shapeGeo } from './geom';
import { rng } from '../three/rng';
import { Antenna, CompoundEye, Leg, Part, type LegSpec } from './parts';

/**
 * にわの おきゃくさんの ガ（docs/visitors-research-11.md）：オオスカシバ・ヨナグニサン・イラガ。
 * にわには おとなだけが 来て、幼虫の すがたは ずかんでだけ 見られる（VISITOR_LARVAE）。
 * サドルバックキャタピラー（docs/visitors-research-13.md）だけは 逆で、にわには 幼虫が 来て、おとなは ずかんでだけ（VISITOR_ADULTS）。
 * anim.flap: とぶ・はばたく、anim.spray: タップされた ときの 反応
 */
type AnimRef = { current: CreatureAnim };

/** はねの 形の 座標（外接矩形 box）で 色を ぬる（shapeGeo の UV は 外接矩形に そろう） */
function wingCanvas(key: string, box: [number, number, number, number], draw: (g: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, L: (d: number) => number, s: number) => void, clear = false) {
  return paint(`mothwing:${key}`, 256, (g, s) => {
    if (clear) g.clearRect(0, 0, s, s);
    const X = (x: number) => ((x - box[0]) / (box[2] - box[0])) * s;
    const Y = (y: number) => (1 - (y - box[1]) / (box[3] - box[1])) * s;
    const L = (d: number) => (d / (box[2] - box[0])) * s;
    draw(g, X, Y, L, s);
  });
}

/** はねの ふちを なぞる（形の 輪かくに そって 線を ひく） */
function outline(g: CanvasRenderingContext2D, build: (s: THREE.Shape) => void, X: (x: number) => number, Y: (y: number) => number, w: number, color: string) {
  const sh = new THREE.Shape();
  build(sh);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineJoin = 'round';
  g.beginPath();
  sh.getPoints(24).forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))));
  g.closePath();
  g.stroke();
}

/* ───────────── 幼虫（共通の からだ） ───────────── */

interface LarvaLook {
  /** 節の 数（頭を のぞく） */
  n: number;
  /** 節の 太さ（i = 0 が 頭がわ） */
  radius: (i: number) => number;
  /** 節の 間かく */
  step: number;
  /** たて・よこの つぶれ（1 で まるい。イラガは 平たい） */
  squash: [number, number];
  color: (i: number) => string;
  surface: MatOpts;
  head: string;
  /** 腹あし（ある 節） */
  prolegs: number[];
  proleg: string;
  /** 節ごとの かざり（もよう・とげ・こぶ）。節の 座標（半径 1） */
  deco?: (i: number) => ReactNode;
  /** からだの 上の かざり（尾角など。からだの 座標） */
  extra?: ReactNode;
  /** 頭の 大きさ（イラガは 小さく、からだの 下に かくれる） */
  headScale?: number;
  headDrop?: number;
}

/** 節が つらなる イモムシ。歩く ときは 後ろから 前へ 波が ながれ、頭を もちあげて まわりを さぐる */
function Caterpillar({ anim, look }: { anim: AnimRef; look: LarvaLook }) {
  const segs = useRef<Array<THREE.Group | null>>([]);
  const head = useRef<THREE.Group>(null);
  const body = useBodyMotion(anim, 0.3, true);
  const z0 = (look.n - 1) * look.step * 0.5;
  const y0 = (i: number) => look.radius(i) * look.squash[1];
  useFrame(() => {
    const a = anim.current;
    for (let i = 0; i < look.n; i++) {
      const g = segs.current[i];
      if (!g) continue;
      const lift = Math.max(0, Math.sin(a.gait * 1.5 - i * 0.7)) * 0.025 * a.walk;
      const [rx, ry] = larvaReach(a, i);
      // さわると からだを すこし ちぢめる
      const shrink = 1 - a.startle * 0.12;
      g.position.set(rx, y0(i) + lift + ry, (z0 - i * look.step) * shrink);
    }
    if (head.current) {
      const [rx, ry] = larvaReach(a, -0.6);
      head.current.position.set(rx, y0(0) * 0.85 + ry, z0 + look.step * 0.75);
      head.current.rotation.y = a.look * 0.45;
      head.current.rotation.x = -a.rear * 0.35 + a.startle * 0.3;
    }
  });
  return (
    <group ref={body}>
      {Array.from({ length: look.n }, (_, i) => {
        const r = look.radius(i);
        return (
          <group
            key={i}
            ref={(g) => {
              segs.current[i] = g;
            }}
            position={[0, y0(i), z0 - i * look.step]}
          >
            <group scale={[r * look.squash[0], r * look.squash[1], look.step * 0.62]}>
              <Part geometry={segmentGeo()} color={look.color(i)} surface={look.surface} castShadow={i % 3 === 0} />
            </group>
            <group scale={[r * look.squash[0], r * look.squash[1], r]}>
              {look.deco?.(i)}
              {look.prolegs.includes(i)
                ? [1, -1].map((s) => <M key={s} color={look.proleg} surface={look.surface} position={[s * 0.55, -0.78, 0]} scale={[0.24, 0.24, 0.3]} />)
                : null}
            </group>
          </group>
        );
      })}
      <group ref={head} position={[0, y0(0) * 0.85, z0 + look.step * 0.75]}>
        <group scale={look.headScale ?? 1} position={[0, -(look.headDrop ?? 0), -(look.headDrop ?? 0)]}>
        <Part geometry={GEO.sphere()} color={look.head} surface={SURF.chitin(0.5)} scale={[look.radius(0) * 0.62, look.radius(0) * 0.6, look.radius(0) * 0.5]} castShadow />
        {[1, -1].map((s) => (
          <M key={s} color="#141210" surface={SURF.eye()} position={[s * look.radius(0) * 0.38, look.radius(0) * 0.12, look.radius(0) * 0.32]} scale={look.radius(0) * 0.07} />
        ))}
        </group>
      </group>
      {/* 胸あし（3 対） */}
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => (
          <M
            key={`l${p}${s}`}
            geo={GEO.cone()}
            color={look.head}
            position={[s * look.radius(p) * 0.45, look.radius(p) * 0.15, z0 - p * look.step]}
            rotation={[Math.PI, 0, 0]}
            scale={[look.radius(p) * 0.12, look.radius(p) * 0.35, look.radius(p) * 0.12]}
          />
        )),
      )}
      {look.extra}
    </group>
  );
}

/* ───────────── オオスカシバ ───────────── */

const SUKASHI_LEG: LegSpec = { femur: 0.07, tibia: 0.07, tarsus: 0.06, thick: 0.009, tarsi: 4 };

const sukashiFore = (s: THREE.Shape) => {
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.14, 0.05, 0.3, 0.06, 0.46, 0.03);
  s.bezierCurveTo(0.42, -0.02, 0.36, -0.07, 0.3, -0.1);
  s.bezierCurveTo(0.2, -0.09, 0.08, -0.06, 0, -0.025);
};
const SUKASHI_FORE_BOX: [number, number, number, number] = [0, -0.1, 0.46, 0.06];
const sukashiHind = (s: THREE.Shape) => {
  s.moveTo(0, -0.02);
  s.bezierCurveTo(0.08, -0.02, 0.2, -0.04, 0.24, -0.08);
  s.bezierCurveTo(0.2, -0.12, 0.1, -0.13, 0, -0.07);
};
const SUKASHI_HIND_BOX: [number, number, number, number] = [0, -0.13, 0.24, -0.02];

/** すきとおった はね：つけねは 黄緑の 鱗粉、ふちと 翅脈は こげ茶 */
function sukashiWing(which: 'fore' | 'hind') {
  const box = which === 'fore' ? SUKASHI_FORE_BOX : SUKASHI_HIND_BOX;
  return wingCanvas(
    `sukashi-${which}`,
    box,
    (g, X, Y, L) => {
      g.fillStyle = 'rgba(235, 240, 236, 0.16)';
      g.fillRect(0, 0, 256, 256);
      // つけねの 鱗粉
      g.fillStyle = 'rgba(122, 140, 70, 0.95)';
      g.beginPath();
      g.ellipse(X(0), Y((box[1] + box[3]) / 2), L(which === 'fore' ? 0.08 : 0.05), L(0.06), 0, 0, Math.PI * 2);
      g.fill();
      // 翅脈
      g.strokeStyle = 'rgba(70, 44, 26, 0.9)';
      g.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        g.beginPath();
        g.moveTo(X(0.02), Y((box[1] + box[3]) / 2));
        g.lineTo(X(box[2] * (0.75 + 0.2 * Math.sin(t * Math.PI))), Y(box[3] - (box[3] - box[1]) * t));
        g.stroke();
      }
      // ふちの こげ茶の 帯
      outline(g, which === 'fore' ? sukashiFore : sukashiHind, X, Y, L(0.03), 'rgba(72, 42, 22, 1)');
    },
    true,
  );
}

/**
 * はねが すきとおった、ずんぐりした スズメガ。胸は 黄緑の 毛、はらの まん中に 赤茶の 帯、おしりに 黒い 毛の ふさ。
 * 空中で ホバリングしながら、長い 口を のばして 花の みつを すう。
 */
export function Oosukashiba({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.4);
  const wings = useRef<THREE.Group>(null);
  const tongue = useRef<THREE.Group>(null);
  const fur = useMemo<MatOpts>(() => ({ roughness: 1, sheen: 1, sheenColor: '#e8f0a0', map: fuzzTexture(), bumpMap: grainBump(63, 128), bumpScale: 2 }), []);
  const band = useMemo<MatOpts>(
    () => ({
      roughness: 1,
      sheen: 0.9,
      sheenColor: '#e0d890',
      bumpMap: grainBump(64, 128),
      bumpScale: 2,
      map: ringPaint('oosukashiba', -0.26, 0.02, (z) => {
        // おしり → つけね：黒い ふさ・黒・赤茶の 帯・黄緑
        if (z < -0.22) return '#1c1712';
        if (z < -0.17) return '#2a2016';
        if (z < -0.1) return '#7a2e1c';
        return '#a6ad52';
      }),
    }),
    [],
  );
  const foreMat = useMemo(() => mat('#ffffff', { map: sukashiWing('fore'), opacity: 0.98, side: THREE.DoubleSide, depthWrite: false, roughness: 0.2 }), []);
  const hindMat = useMemo(() => mat('#ffffff', { map: sukashiWing('hind'), opacity: 0.98, side: THREE.DoubleSide, depthWrite: false, roughness: 0.2 }), []);
  useFrame(() => {
    const a = anim.current;
    // とぶ ときは ハチドリの ように こまかく はばたく。とまると はねを 後ろへ たたむ
    if (wings.current) {
      const beat = a.flap * Math.sin(a.t * 70) * 0.7;
      const fold = (1 - a.flap) * 0.9;
      wings.current.children.forEach((c, i) => {
        const s = i === 0 ? 1 : -1;
        c.rotation.z = s * (0.1 + beat);
        c.rotation.y = s * fold;
      });
    }
    // ホバリング中は 口を のばして みつを すう
    if (tongue.current) tongue.current.scale.z = THREE.MathUtils.damp(tongue.current.scale.z, a.flap > 0.5 ? 1 : 0.15, 4, 0.016);
  });
  return (
    <group ref={body} position={[0, 0.06, 0]}>
      <Part
        geometry={bodyGeo('sukashiAbdomen', [[-0.27, 0, 0.012, -0.012], [-0.25, 0.03, 0.03, -0.03], [-0.17, 0.05, 0.05, -0.045], [-0.07, 0.056, 0.056, -0.05], [0.0, 0.05, 0.05, -0.045], [0.02, 0.035, 0.035, -0.03]], { segs: [-0.24, 0.0, 6, 0.06] })}
        color="#ffffff"
        surface={band}
        castShadow
      />
      {/* おしりの 黒い 毛の ふさ（左右に ひろがる） */}
      {[1, -1].map((s) => (
        <M key={s} color="#16120e" surface={fur} position={[s * 0.02, 0.005, -0.27]} rotation={[0, s * 0.5, 0]} scale={[0.02, 0.012, 0.04]} />
      ))}
      {/* 胸：黄緑の ふさふさの 毛 */}
      <Part geometry={GEO.sphere()} color="#9aa84c" surface={fur} position={[0, 0.01, 0.07]} scale={[0.058, 0.055, 0.075]} castShadow />
      {/* 頭と 大きな 目 */}
      <Part geometry={GEO.sphere()} color="#8a9446" surface={fur} position={[0, 0.0, 0.15]} scale={[0.042, 0.04, 0.035]} />
      <CompoundEye position={[0.034, 0.008, 0.162]} size={[0.018, 0.024, 0.022]} color="#1e2018" />
      <CompoundEye position={[-0.034, 0.008, 0.162]} size={[0.018, 0.024, 0.022]} color="#1e2018" />
      <Antenna position={[0.015, 0.035, 0.17]} side={1} length={0.1} thick={0.008} kind="filiform" color="#2a2418" anim={anim} rotation={[-0.4, 0.4, 0]} />
      <Antenna position={[-0.015, 0.035, 0.17]} side={-1} length={0.1} thick={0.008} kind="filiform" color="#2a2418" anim={anim} rotation={[-0.4, 0.4, 0]} />
      {/* ストローの ような 長い 口 */}
      <group ref={tongue} position={[0, -0.025, 0.18]} rotation={[0.35, 0, 0]} scale={[1, 1, 0.15]}>
        <M geo={GEO.cylinder()} color="#3a2e1e" position={[0, 0, 0.09]} rotation={[Math.PI / 2, 0, 0]} scale={[0.004, 0.09, 0.004]} />
      </group>
      <group ref={wings} position={[0, 0.045, 0.08]}>
        {[1, -1].map((s) => (
          <group key={s}>
            <group scale={[s, 1, 1]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={shapeGeo('sukashiFore', sukashiFore)} material={foreMat} />
              <mesh geometry={shapeGeo('sukashiHind', sukashiHind)} material={hindMat} position={[0, 0, 0.003]} />
            </group>
          </group>
        ))}
      </group>
      {[0, 1, 2].map((p) => (
        <group key={p} position={[0, -0.02, 0.1 - p * 0.035]}>
          <Leg position={[0.03, 0, 0]} side={1} pair={p} spec={SUKASHI_LEG} color="#c8c4a8" anim={anim} spread={0.35} />
          <Leg position={[-0.03, 0, 0]} side={-1} pair={p} spec={SUKASHI_LEG} color="#c8c4a8" anim={anim} spread={0.35} />
        </group>
      ))}
    </group>
  );
}

/** オオスカシバの 幼虫：みどりの イモムシ。白い 点と 横の すじ、おしりに 尾角 */
const SUKASHI_LARVA: LarvaLook = {
  n: 12,
  step: 0.085,
  radius: (i) => 0.085 + Math.min(i, 4) * 0.008 - (i > 9 ? (i - 9) * 0.014 : 0),
  squash: [1, 0.95],
  color: (i) => (i % 2 ? '#7cb444' : '#76ae40'),
  surface: { ...SURF.softSkin(), roughness: 0.45 },
  head: '#86b84a',
  prolegs: [6, 7, 8, 9, 11],
  proleg: '#6aa036',
  deco: (i) =>
    i >= 3 && i <= 10 ? (
      <>
        {/* せなかの 青い すじ（白い ふち）、背の わきの 白い すじ（おしりがわは 黄色）、白い つぶ、青い 気門 */}
        <M color="#eef4d8" position={[0, 0.97, 0]} scale={[0.2, 0.08, 0.62]} />
        <M color="#3d6aa0" position={[0, 0.99, 0]} scale={[0.11, 0.07, 0.62]} />
        {[1, -1].map((s) => (
          <group key={s}>
            <M color={i >= 9 ? '#e2c840' : '#e6f0c8'} position={[s * 0.6, 0.76, 0]} rotation={[0, 0, -s * 0.65]} scale={[0.08, 0.07, 0.6]} />
            <M color="#e8f0c8" position={[s * 0.4, 0.5, 0.25]} scale={0.05} />
            <M color="#e8f0c8" position={[s * 0.75, 0.3, -0.25]} scale={0.05} />
            <M color="#3a62a8" position={[s * 0.95, 0.05, 0]} scale={[0.05, 0.1, 0.07]} />
          </group>
        ))}
      </>
    ) : null,
  extra: (
    // 尾角：黄色い つけねから 先が こげ茶
    <group position={[0, 0.17, -0.4]} rotation={[-0.75, 0, 0]}>
      <M geo={GEO.cone()} color="#d8c040" position={[0, 0.03, 0]} scale={[0.017, 0.05, 0.017]} />
      <M geo={GEO.cone()} color="#4a3020" position={[0, 0.075, 0]} scale={[0.009, 0.03, 0.009]} />
    </group>
  ),
};

export function OosukashibaLarva({ anim }: { anim: AnimRef }) {
  return <Caterpillar anim={anim} look={SUKASHI_LARVA} />;
}

/* ───────────── ヨナグニサン ───────────── */

const atlasFore = (s: THREE.Shape) => {
  s.moveTo(0, 0.04);
  s.bezierCurveTo(0.25, 0.12, 0.6, 0.2, 0.86, 0.3);
  // 先が まがった ヘビの 頭の ような はし
  s.bezierCurveTo(0.98, 0.33, 1.02, 0.24, 0.95, 0.16);
  s.bezierCurveTo(0.9, 0.08, 0.84, -0.02, 0.74, -0.16);
  s.bezierCurveTo(0.5, -0.22, 0.2, -0.16, 0, -0.04);
};
const ATLAS_FORE_BOX: [number, number, number, number] = [0, -0.22, 1.0, 0.33];
const atlasHind = (s: THREE.Shape) => {
  s.moveTo(0, -0.02);
  s.bezierCurveTo(0.25, -0.06, 0.6, -0.14, 0.7, -0.32);
  s.bezierCurveTo(0.6, -0.58, 0.25, -0.62, 0.05, -0.36);
  s.bezierCurveTo(-0.02, -0.2, -0.02, -0.08, 0, -0.02);
};
const ATLAS_HIND_BOX: [number, number, number, number] = [-0.02, -0.62, 0.7, -0.02];

/** 赤茶の はねに 白く ふちどられた 三角の すきとおった まど、白い 帯、ふちの 黄色と 黒い 点。前ばねの 先は 黄色っぽい ヘビの 頭の もよう */
function atlasWing(which: 'fore' | 'hind') {
  const box = which === 'fore' ? ATLAS_FORE_BOX : ATLAS_HIND_BOX;
  return wingCanvas(`atlas-${which}`, box, (g, X, Y, L, s) => {
    const grd = g.createLinearGradient(0, 0, s, 0);
    grd.addColorStop(0, '#5a2214');
    grd.addColorStop(0.5, '#8a3a1c');
    grd.addColorStop(1, '#9a4a24');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    const poly = (pts: Array<[number, number]>, fill: string) => {
      g.fillStyle = fill;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.closePath();
      g.fill();
    };
    const line = (pts: Array<[number, number]>, w: number, color: string) => {
      g.strokeStyle = color;
      g.lineWidth = L(w);
      g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.stroke();
    };
    if (which === 'fore') {
      // つけねがわの 白と 黒の 線、外がわの 白い 帯
      line([[0.18, 0.1], [0.24, -0.12]], 0.02, '#f0e6d8');
      line([[0.6, 0.2], [0.56, 0.02], [0.62, -0.18]], 0.03, '#ead8c8');
      line([[0.64, 0.21], [0.6, 0.02], [0.66, -0.17]], 0.02, '#c25a5a');
      // ふちの 黄土色
      line([[0.74, -0.17], [0.86, 0.0], [0.94, 0.14]], 0.06, '#c8a050');
      // 三角の まど（白い ふち）
      poly([[0.355, 0.115], [0.47, -0.05], [0.31, -0.05]], '#1a1210');
      poly([[0.36, 0.1], [0.46, -0.04], [0.32, -0.04]], '#f4ece0');
      poly([[0.37, 0.07], [0.43, -0.02], [0.34, -0.02]], 'rgba(255,240,215,0.45)');
      // ヘビの 頭の もよう：先の 黄色い ところに 黒い 目
      g.fillStyle = '#d8a848';
      g.beginPath();
      g.ellipse(X(0.9), Y(0.24), L(0.08), L(0.06), -0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e8c8b0';
      g.beginPath();
      g.ellipse(X(0.84), Y(0.26), L(0.05), L(0.035), -0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#141010';
      g.beginPath();
      g.ellipse(X(0.92), Y(0.23), L(0.018), L(0.016), 0, 0, Math.PI * 2);
      g.fill();
    } else {
      line([[0.06, -0.12], [0.3, -0.12], [0.5, -0.3]], 0.03, '#ead8c8');
      line([[0.08, -0.15], [0.32, -0.15], [0.52, -0.33]], 0.018, '#c25a5a');
      poly([[0.275, -0.21], [0.395, -0.3], [0.275, -0.37]], '#1a1210');
      poly([[0.28, -0.22], [0.38, -0.3], [0.28, -0.36]], '#f4ece0');
      // ふちの 黄色い 帯と 黒い 点の ならび
      line([[0.68, -0.36], [0.56, -0.54], [0.3, -0.6], [0.1, -0.45]], 0.07, '#d0a858');
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const x = 0.62 - t * 0.48;
        const y = -0.44 - Math.sin(t * Math.PI) * 0.1;
        g.fillStyle = '#1a1210';
        g.beginPath();
        g.ellipse(X(x), Y(y), L(0.018), L(0.018), 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

/** 赤茶の 大きな ガ。はねを ひらいて とまる。とまっている 間は ほとんど 動かない（口が なく、なにも 食べない） */
export function Yonagunisan({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.2);
  const wings = useRef<THREE.Group>(null);
  const fur = useMemo<MatOpts>(() => ({ roughness: 1, sheen: 1, sheenColor: '#f0b890', map: fuzzTexture(), bumpMap: grainBump(65, 128), bumpScale: 2 }), []);
  const scales = (m: THREE.Texture) => mat('#ffffff', { map: m, roughness: 0.9, sheen: 0.25, sheenColor: '#f0c8a0', side: THREE.DoubleSide });
  const foreMat = useMemo(() => scales(atlasWing('fore')), []);
  const hindMat = useMemo(() => scales(atlasWing('hind')), []);
  useFrame(() => {
    const a = anim.current;
    if (wings.current) {
      // とぶ ときは ゆっくり 大きく はばたく。さわると はねを ゆっくり 2〜3 回 うごかして もようを 見せる
      const beat = a.flap * Math.sin(a.t * 9) * 0.8 + a.spray * (1 - Math.cos(a.t * 4)) * 0.22;
      wings.current.children.forEach((c, i) => {
        const s = i === 0 ? 1 : -1;
        c.rotation.z = s * (0.04 + beat);
      });
    }
  });
  return (
    <group ref={body} position={[0, 0.05, 0]}>
      <Part geometry={bodyGeo('atlasBody', [[-0.2, 0, 0.02, -0.02], [-0.17, 0.05, 0.05, -0.05], [-0.06, 0.07, 0.07, -0.06], [0.06, 0.07, 0.07, -0.06], [0.14, 0.05, 0.05, -0.045], [0.18, 0.02, 0.02, -0.02]], { segs: [-0.18, -0.02, 5, 0.05] })} color="#8a3e20" surface={fur} castShadow />
      {/* はらの 節の 白い ふち */}
      {[-0.15, -0.115, -0.08, -0.045].map((z) => (
        <M key={z} color="#e8d8c8" surface={fur} position={[0, 0.0, z]} scale={[0.066, 0.06, 0.006]} />
      ))}
      <Part geometry={GEO.sphere()} color="#7a3218" surface={fur} position={[0, 0.0, 0.2]} scale={[0.04, 0.036, 0.03]} />
      {/* 胸の 前の 白い ふち */}
      <M color="#e8dcd0" surface={fur} position={[0, 0.03, 0.17]} scale={[0.05, 0.02, 0.012]} />
      <CompoundEye position={[0.03, 0.005, 0.215]} size={0.014} color="#1a1210" />
      <CompoundEye position={[-0.03, 0.005, 0.215]} size={0.014} color="#1a1210" />
      {/* 羽の ような 触角 */}
      <Antenna position={[0.015, 0.03, 0.22]} side={1} length={0.12} thick={0.008} kind="bipectinate" color="#8a5a30" anim={anim} rotation={[-0.3, 0.5, 0]} />
      <Antenna position={[-0.015, 0.03, 0.22]} side={-1} length={0.12} thick={0.008} kind="bipectinate" color="#8a5a30" anim={anim} rotation={[-0.3, 0.5, 0]} />
      <group ref={wings} position={[0, 0.04, 0.1]}>
        {[1, -1].map((s) => (
          <group key={s}>
            <group scale={[s, 1, 1]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={shapeGeo('atlasFore', atlasFore)} material={foreMat} castShadow />
              <mesh geometry={shapeGeo('atlasHind', atlasHind)} material={hindMat} position={[0, 0, 0.004]} castShadow />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

/** ヨナグニサンの 幼虫：白い 粉を ふいた うすい 青みどり。せなかに やわらかい とげ（こぶ）が ならぶ */
const ATLAS_LARVA: LarvaLook = {
  n: 12,
  step: 0.09,
  radius: (i) => 0.1 + Math.min(i, 4) * 0.008 - (i > 9 ? (i - 9) * 0.016 : 0),
  squash: [1, 0.95],
  color: (i) => (i === 11 ? '#e07a2a' : i % 2 ? '#b8d8c0' : '#b0d0b8'),
  surface: { roughness: 0.85, sheen: 0.8, sheenColor: '#ffffff', translucent: true },
  head: '#9ac0a8',
  prolegs: [6, 7, 8, 9, 11],
  proleg: '#7aa090',
  deco: (i) =>
    i >= 1 ? (
      <>
        {[1, -1].map((s) => (
          <group key={s}>
            {/* せなかの やわらかい とげ */}
            <M geo={GEO.cylinder()} color="#7cc0b0" surface={{ roughness: 0.9, sheen: 0.9, sheenColor: '#ffffff' }} position={[s * 0.42, 1.05, 0]} rotation={[0, 0, -s * 0.35]} scale={[0.13, 0.5, 0.13]} />
            <M color="#9ad0c4" surface={{ roughness: 0.9, sheen: 0.9, sheenColor: '#ffffff' }} position={[s * 0.52, 1.3, 0]} scale={0.14} />
            {/* 横の とげ */}
            <M geo={GEO.cylinder()} color="#dcebe2" surface={{ roughness: 0.9 }} position={[s * 1.0, 0.3, 0]} rotation={[0, 0, -s * 1.2]} scale={[0.1, 0.32, 0.1]} />
            {/* 気門の 青い 点 と あしの 上の だいだい色 */}
            {i >= 3 && i <= 10 ? <M color="#4a78b0" position={[s * 0.95, -0.05, 0.1]} scale={[0.05, 0.08, 0.06]} /> : null}
            {i >= 6 && i <= 9 ? <M color="#d88a3a" position={[s * 0.72, -0.55, 0]} scale={[0.08, 0.08, 0.1]} /> : null}
          </group>
        ))}
      </>
    ) : null,
};

export function YonagunisanLarva({ anim }: { anim: AnimRef }) {
  return <Caterpillar anim={anim} look={ATLAS_LARVA} />;
}

/* ───────────── イラガ ───────────── */

const IRAGA_LEG: LegSpec = { femur: 0.04, tibia: 0.04, tarsus: 0.03, thick: 0.009, tarsi: 4 };

// 前ばね：前の ふちは まっすぐ、先は まるく、外の ふちは ゆるく ふくらむ
const iragaFore = (s: THREE.Shape) => {
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.1, 0.05, 0.22, 0.06, 0.29, 0.05);
  s.bezierCurveTo(0.32, 0.04, 0.31, -0.03, 0.27, -0.09);
  s.bezierCurveTo(0.24, -0.125, 0.19, -0.12, 0.15, -0.1);
  s.bezierCurveTo(0.08, -0.08, 0.03, -0.06, 0, -0.03);
};
const IRAGA_FORE_BOX: [number, number, number, number] = [0, -0.12, 0.31, 0.06];
/** 前ばねの そり（まん中が ふくらむ。たたむと まるい 屋根に なる） */
const iragaBend = (u: number, v: number) => -0.012 * Math.sin(Math.PI * v) * (0.25 + 0.75 * u);
const iragaHind = (s: THREE.Shape) => {
  s.moveTo(0, -0.03);
  s.bezierCurveTo(0.08, -0.04, 0.18, -0.08, 0.2, -0.13);
  s.bezierCurveTo(0.14, -0.17, 0.05, -0.15, 0, -0.08);
};

/** 前ばね：つけねがわの 黄色と 先がわの 茶色を、ななめの こい 線が わける */
function iragaWing() {
  return wingCanvas('iraga-fore', IRAGA_FORE_BOX, (g, X, Y, L, s) => {
    g.fillStyle = '#e2b640';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#9a6a34';
    g.beginPath();
    g.moveTo(X(0.31), Y(0.06));
    g.lineTo(X(0.14), Y(0.06));
    g.lineTo(X(0.24), Y(-0.12));
    g.lineTo(X(0.31), Y(-0.12));
    g.closePath();
    g.fill();
    g.strokeStyle = '#5a3a1c';
    g.lineWidth = L(0.008);
    g.beginPath();
    g.moveTo(X(0.14), Y(0.06));
    g.lineTo(X(0.24), Y(-0.12));
    g.stroke();
    g.beginPath();
    g.moveTo(X(0.3), Y(0.05));
    g.lineTo(X(0.2), Y(-0.02));
    g.stroke();
    scaleGrain(g, s, 751);
    // ふちの 毛（縁毛）
    outline(g, iragaFore, X, Y, L(0.012), 'rgba(120,80,40,0.55)');
  });
}

/** 鱗粉の こまかい むら（ガの はねが 紙の ように 見えない） */
function scaleGrain(g: CanvasRenderingContext2D, s: number, seed: number) {
  const r = rng(seed);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,240,200,0.12)' : 'rgba(60,40,20,0.1)';
    g.fillRect(r() * s, r() * s, 1 + r(), 2 + r() * 2);
  }
}

/** サドルバックキャタピラーの おとなの 前ばね：こげ茶の ビロードに シナモン色の むら、先に 白い 点 1〜3 こ、内がわの まん中に 1 こ（docs/visitors-research-13.md） */
function saddlebackWing() {
  return wingCanvas('saddleback-fore', IRAGA_FORE_BOX, (g, X, Y, L, s) => {
    g.fillStyle = '#3a2418';
    g.fillRect(0, 0, s, s);
    // シナモン色の むら（つけねと まん中）
    for (const [x, y, r] of [
      [0.05, -0.02, 0.05],
      [0.16, 0.0, 0.035],
      [0.22, -0.06, 0.03],
    ] as const) {
      const grd = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), L(r));
      grd.addColorStop(0, 'rgba(140,86,50,0.4)');
      grd.addColorStop(1, 'rgba(150,92,52,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    }
    g.fillStyle = '#f2ece0';
    for (const [x, y, r] of [
      [0.285, 0.035, 0.007],
      [0.27, 0.02, 0.005],
      [0.29, 0.012, 0.004],
      [0.14, -0.075, 0.007],
    ] as const) {
      g.beginPath();
      g.arc(X(x), Y(y), L(r), 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** イラガの なかま（イラガ科）の おとな：ずんぐりした 毛の 多い からだで、とまると はねを 屋根の ように たたむ */
interface SlugMothLook {
  key: string;
  fur: string;
  sheen: string;
  head: string;
  eye: string;
  antenna: string;
  leg: string;
  fore: () => THREE.Texture;
  hind: string;
}

const IRAGA_LOOK: SlugMothLook = { key: 'iraga', fur: '#e6c060', sheen: '#f8e0a0', head: '#d8ac50', eye: '#2a1a10', antenna: '#8a6a3a', leg: '#b88a44', fore: iragaWing, hind: '#d8b878' };
/** 前ばねは こげ茶、後ろばねは クリーム色、からだも こげ茶（ふわふわ） */
const SADDLEBACK_LOOK: SlugMothLook = { key: 'saddleback', fur: '#4a2e20', sheen: '#a87a58', head: '#3e261a', eye: '#120c08', antenna: '#5a3a26', leg: '#5a3a28', fore: saddlebackWing, hind: '#e6dcc4' };

function SlugMoth({ anim, look }: { anim: AnimRef; look: SlugMothLook }) {
  const body = useBodyMotion(anim, 0.4);
  const wings = useRef<THREE.Group>(null);
  const fur = useMemo<MatOpts>(() => ({ roughness: 1, sheen: 1, sheenColor: look.sheen, map: fuzzTexture(), bumpMap: grainBump(66, 128), bumpScale: 2 }), [look]);
  const foreMat = useMemo(() => mat('#ffffff', { map: look.fore(), roughness: 0.9, sheen: 0.8, sheenColor: look.sheen, bumpMap: grainBump(67, 128), bumpScale: 0.6, side: THREE.DoubleSide }), [look]);
  const hindMat = useMemo(() => mat(look.hind, { roughness: 0.9, sheen: 0.6, sheenColor: look.sheen, side: THREE.DoubleSide }), [look]);
  useFrame(() => {
    const a = anim.current;
    if (wings.current) {
      // とまると はねを 屋根の ように たたむ。とぶ ときは はばたく
      const beat = a.flap * Math.sin(a.t * 40) * 0.7;
      const rest = 1 - a.flap;
      wings.current.children.forEach((c, i) => {
        const s = i === 0 ? 1 : -1;
        // 先に 後ろへ たたんで（y）から、からだの 軸の まわりに かたむけて 屋根に する（z）
        c.rotation.order = 'ZYX';
        c.rotation.z = s * (beat - rest * 0.82);
        c.rotation.y = s * rest * 1.35;
        // たたむと はねの 内がわの ふちが まん中を こえて もちあがるので、外へ ずらして せなかの 上で あわせる
        c.position.set(s * 0.03 * rest, 0.004 * rest, 0);
        // とまって いる ときの 後ろばねは 前ばねの 下に かくれる
        c.children[0]?.children[1]?.scale.setScalar(Math.max(0.001, a.flap));
      });
    }
  });
  return (
    <group ref={body} position={[0, 0.04, 0]}>
      <Part geometry={bodyGeo('iragaBody', [[-0.15, 0, 0.015, -0.015], [-0.13, 0.035, 0.035, -0.035], [-0.05, 0.048, 0.048, -0.042], [0.03, 0.05, 0.05, -0.045], [0.08, 0.038, 0.04, -0.035], [0.1, 0.02, 0.02, -0.02]], { segs: [-0.13, -0.01, 5, 0.04] })} color={look.fur} surface={fur} castShadow />
      <Part geometry={GEO.sphere()} color={look.head} surface={fur} position={[0, 0.0, 0.11]} scale={[0.03, 0.03, 0.026]} />
      {/* 胸の 前の 毛の ふさ（えり） */}
      <Part geometry={GEO.sphere()} color={look.fur} surface={fur} position={[0, 0.035, 0.085]} rotation={[0.5, 0, 0]} scale={[0.042, 0.022, 0.03]} />
      <CompoundEye position={[0.022, 0.0, 0.122]} size={0.0095} color={look.eye} />
      <CompoundEye position={[-0.022, 0.0, 0.122]} size={0.0095} color={look.eye} />
      <Antenna position={[0.01, 0.022, 0.125]} side={1} length={0.07} thick={0.004} kind="filiform" color={look.antenna} anim={anim} rotation={[-0.3, 0.5, 0]} />
      <Antenna position={[-0.01, 0.022, 0.125]} side={-1} length={0.07} thick={0.004} kind="filiform" color={look.antenna} anim={anim} rotation={[-0.3, 0.5, 0]} />
      <group ref={wings} position={[0, 0.05, 0.06]}>
        {[1, -1].map((s) => (
          <group key={s}>
            <group scale={[s, 1, 1]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={curvedShapeGeo('iragaFore', iragaFore, iragaBend)} material={foreMat} castShadow />
              <mesh geometry={curvedShapeGeo('iragaHind', iragaHind, iragaBend)} material={hindMat} position={[0, 0, 0.003]} />
            </group>
          </group>
        ))}
      </group>
      {[0, 1, 2].map((p) => (
        <group key={p} position={[0, -0.01, 0.08 - p * 0.03]}>
          <Leg position={[0.025, 0, 0]} side={1} pair={p} spec={IRAGA_LEG} color={look.leg} anim={anim} spread={0.12} />
          <Leg position={[-0.025, 0, 0]} side={-1} pair={p} spec={IRAGA_LEG} color={look.leg} anim={anim} spread={0.12} />
        </group>
      ))}
    </group>
  );
}

/** 黄色と 茶色の 小さな ガ。ずんぐりした 毛の 多い からだ。夜に 明かりに 来る */
export function Iraga({ anim }: { anim: AnimRef }) {
  return <SlugMoth anim={anim} look={IRAGA_LOOK} />;
}

/** サドルバックキャタピラーの おとな（ずかんでだけ 見られる）：こげ茶の ふわふわした ガ */
export function SaddlebackMoth({ anim }: { anim: AnimRef }) {
  return <SlugMoth anim={anim} look={SADDLEBACK_LOOK} />;
}

/** イラガの 幼虫：ずんぐり 平たい 黄みどりの からだに、せなかの 茶むらさきの もよう。とげの 生えた こぶが ならぶ（さわると いたい） */
function iragaScolus(len: number, color: string) {
  return (
    <group>
      <M geo={GEO.cone()} color={color} surface={{ roughness: 0.6 }} position={[0, len * 0.5, 0]} scale={[0.14, len, 0.14]} />
      {/* こぶの 先の 細かい とげ */}
      {[0, 1, 2, 3, 4].map((k) => {
        const a = (k / 5) * Math.PI * 2;
        return (
          <M
            key={k}
            geo={GEO.cone()}
            color="#3a2a18"
            position={[Math.cos(a) * 0.08, len * 0.75, Math.sin(a) * 0.08]}
            rotation={[Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]}
            scale={[0.025, 0.22, 0.025]}
          />
        );
      })}
    </group>
  );
}

const IRAGA_LARVA: LarvaLook = {
  n: 9,
  step: 0.07,
  radius: (i) => 0.1 + Math.min(i, 3) * 0.008 - (i > 6 ? (i - 6) * 0.018 : 0),
  squash: [1.15, 0.8],
  color: () => '#a8c84a',
  surface: { ...SURF.softSkin(), roughness: 0.5 },
  head: '#8a7a3a',
  headScale: 0.55,
  headDrop: 0.05,
  // 腹あしは ほとんど なく、吸盤の ように はりついて 歩く
  prolegs: [],
  proleg: '#98b844',
  deco: (i) => (
    <>
      {/* せなかの 茶むらさきの もよう（まん中が くびれる）と 青い ふち */}
      <M color="#6a3a4a" surface={{ roughness: 0.5 }} position={[0, 0.9, 0]} scale={[i === 0 || i === 8 ? 0.55 : i === 4 ? 0.22 : 0.42, 0.12, 0.75]} />
      <M color="#4a7aa0" position={[0, 0.86, 0]} scale={[i === 0 || i === 8 ? 0.63 : i === 4 ? 0.3 : 0.5, 0.11, 0.7]} />
      {/* とげの こぶ（前と 後ろが 大きい） */}
      {[1, -1].map((s) => (
        <group key={s}>
          <group position={[s * 0.55, 0.75, 0]} rotation={[0, 0, -s * 0.5]}>
            {iragaScolus(i <= 1 || i >= 7 ? 0.8 : 0.45, '#b8d050')}
          </group>
          <group position={[s * 0.95, 0.05, 0]} rotation={[0, 0, -s * 1.3]}>
            {iragaScolus(0.35, '#a8c048')}
          </group>
        </group>
      ))}
    </>
  ),
};

export function IragaLarva({ anim }: { anim: AnimRef }) {
  return <Caterpillar anim={anim} look={IRAGA_LARVA} />;
}

/* ───────────── サドルバックキャタピラー（幼虫） ───────────── */

/** 体の 軸（前が +z）。体長 0.3、はば 0.35・高さ 0.33（体長比）。うらは 平らな ナメクジ形 */
const SB_Z0 = -0.15;
const SB_Z1 = 0.15;
const SB_SECTIONS = [
  // 両はしは はば 0 で とじる
  { z: SB_Z0, w: 0.0, top: 0.012, bottom: 0.004, mid: 0.008, nb: 4 },
  { z: -0.146, w: 0.024, top: 0.03, bottom: 0.0, mid: 0.009, nb: 4 },
  { z: -0.135, w: 0.04, top: 0.046, bottom: 0.0, mid: 0.012, nb: 4 },
  { z: -0.095, w: 0.053, top: 0.06, bottom: 0.0, mid: 0.014, nb: 4 },
  { z: 0.0, w: 0.056, top: 0.064, bottom: 0.0, mid: 0.015, nb: 4 },
  { z: 0.09, w: 0.053, top: 0.06, bottom: 0.0, mid: 0.014, nb: 4 },
  { z: 0.132, w: 0.04, top: 0.044, bottom: 0.0, mid: 0.012, nb: 4 },
  { z: 0.146, w: 0.022, top: 0.028, bottom: 0.001, mid: 0.009, nb: 4 },
  { z: SB_Z1, w: 0.0, top: 0.012, bottom: 0.004, mid: 0.008, nb: 4 },
];

/** ロフトの v（両はしが 細かい）から 体の z へ */
const sbZ = (v: number) => SB_Z0 + (SB_Z1 - SB_Z0) * (0.5 - 0.5 * Math.cos(Math.PI * v));

/**
 * 皮ふの もよう（ロフトの UV に 1 画素ずつ）：まん中は あざやかな みどりで 白い ふちどり、前と 後ろは 茶色、
 * せなかの まん中に 白い 輪の ある 茶むらさきの 鞍、おしりに クリーム色の にせの 目が 2 つ
 */
function saddlebackSkin() {
  return paint('saddlebackSkin', 512, (g, s) => {
    const img = g.createImageData(s, s);
    const green = new THREE.Color('#6fb83a');
    const greenTop = new THREE.Color('#86c844');
    const brown = new THREE.Color('#5a3022');
    const belly = new THREE.Color('#8c9a52');
    const saddle = new THREE.Color('#5c2c2a');
    const white = new THREE.Color('#f2efe0');
    const eye = new THREE.Color('#e8e2b0');
    const c = new THREE.Color();
    const o = { r: 0, g: 0, b: 0 };
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ss = THREE.MathUtils.smoothstep;
    for (let y = 0; y < s; y++) {
      const v = 1 - (y + 0.5) / s;
      const zn = sbZ(v) / SB_Z1;
      for (let x = 0; x < s; x++) {
        const u = (x + 0.5) / s;
        const th = -Math.PI / 2 + Math.PI * 2 * u;
        const elev = Math.asin(Math.sin(th));
        const side = Math.cos(th) >= 0 ? 1 : -1;
        // 背中の まん中から 横への へだたり（0 が 背すじ）
        const lat = (Math.PI / 2 - elev) * side;
        // みどりの 毛布（まん中・すそより 上）。前と 後ろの はしは 茶色
        const mantle = (1 - ss(Math.abs(zn), 0.56, 0.62)) * ss(elev, -0.12, -0.02);
        c.copy(brown).lerp(green, mantle).lerp(greenTop, mantle * ss(elev, 0.6, 1.4) * 0.6);
        // みどりの ふちの 白い 線
        const edge = Math.abs(Math.abs(zn) - 0.6) < 0.022 && elev > -0.05 ? 1 : 0;
        const skirtEdge = Math.abs(elev + 0.08) < 0.035 && Math.abs(zn) < 0.6 ? 1 : 0;
        c.lerp(white, Math.max(edge, skirtEdge) * 0.85);
        // 鞍：白い 輪の ある 茶むらさきの だ円
        const d = Math.hypot((zn + 0.02) / 0.24, lat / 0.52);
        if (d < 1.2) c.lerp(white, 1 - ss(d, 1.12, 1.2));
        if (d < 1.0) c.copy(saddle).lerp(white, ss(d, 0.96, 1.0) * 0.5);
        // にせの 目（おしりの 茶色の 上の クリーム色の 点）
        const e = Math.hypot((zn + 0.82) / 0.1, (Math.abs(lat) - 0.42) / 0.18);
        if (e < 1.1) c.lerp(eye, 1 - ss(e, 0.9, 1.1));
        // うらは 平らな うすい みどり
        c.lerp(belly, ss(-elev, 0.35, 0.6));
        c.multiplyScalar(0.95 + rnd() * 0.08);
        c.getRGB(o, THREE.SRGBColorSpace);
        const k = (y * s + x) * 4;
        img.data[k] = Math.min(255, o.r * 255);
        img.data[k + 1] = Math.min(255, o.g * 255);
        img.data[k + 2] = Math.min(255, o.b * 255);
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

type Tubercle = { base: [number, number, number]; tip: [number, number, number]; r: number; spines: number; dark: boolean };

/**
 * とげの ある こぶ：前と 後ろの 1 対ずつの 大きな 角（とげは 黒）、おしりの 小さな 1 対、すその 小さな こぶ 5 対（とげは オレンジ）
 */
const SB_TUBERCLES: Tubercle[] = (() => {
  const out: Tubercle[] = [];
  for (const sx of [1, -1]) {
    out.push({ base: [sx * 0.022, 0.048, 0.1], tip: [sx * 0.05, 0.104, 0.124], r: 0.0135, spines: 34, dark: true });
    out.push({ base: [sx * 0.022, 0.048, -0.1], tip: [sx * 0.05, 0.1, -0.124], r: 0.0135, spines: 34, dark: true });
    out.push({ base: [sx * 0.012, 0.022, -0.138], tip: [sx * 0.026, 0.036, -0.16], r: 0.007, spines: 10, dark: true });
    for (let k = 0; k < 5; k++) {
      const z = -0.072 + k * 0.036;
      out.push({ base: [sx * 0.052, 0.02, z], tip: [sx * 0.078, 0.022, z + 0.002], r: 0.0062, spines: 12, dark: false });
    }
  }
  return out;
})();

function tubercleGeo(t: Tubercle) {
  const [bx, by, bz] = t.base;
  const [tx, ty, tz] = t.tip;
  const mid: [number, number, number] = [bx + (tx - bx) * 0.5, by + (ty - by) * 0.58, bz + (tz - bz) * 0.45];
  return shapedTube([t.base, mid, t.tip], (k) => {
    const r = t.r * (1 - 0.55 * k);
    return [r, r];
  }, 8, 8);
}

/** こぶの 上半分に 生えた 細い とげ（こぶの 軸から 外へ ひらく） */
function spineGeos(list: Tubercle[], seed0: number) {
  const out: THREE.BufferGeometry[] = [];
  let seed = seed0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  for (const t of list) {
    const dark = t.dark;
    const b = new THREE.Vector3(...t.base);
    const a = new THREE.Vector3(...t.tip).sub(b);
    const axis = a.clone().normalize();
    const n1 = new THREE.Vector3().crossVectors(axis, Math.abs(axis.y) < 0.9 ? up : new THREE.Vector3(1, 0, 0)).normalize();
    const n2 = new THREE.Vector3().crossVectors(axis, n1);
    for (let i = 0; i < t.spines; i++) {
      const k = 0.35 + 0.65 * (i / t.spines);
      const ang = rnd() * Math.PI * 2;
      const radial = n1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(n2, Math.sin(ang));
      const p = b.clone().addScaledVector(a, k).addScaledVector(radial, t.r * (1 - 0.55 * k) * 0.8);
      // 外へ、すこし 先の ほうへ ひらく
      const dir = radial.clone().multiplyScalar(0.8).addScaledVector(axis, 0.6).normalize();
      const len = t.r * (dark ? 1.7 : 2.6) * (0.7 + rnd() * 0.5);
      const g = new THREE.ConeGeometry(t.r * 0.09, len, 4, 1);
      g.translate(0, len / 2, 0);
      q.setFromUnitVectors(up, dir);
      m.compose(p, q, new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m);
      out.push(g);
    }
    // 先の とげの ふさ
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + rnd();
      const dir = axis.clone().addScaledVector(n1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(n2, Math.sin(ang)), 0.7).normalize();
      const len = t.r * 2;
      const g = new THREE.ConeGeometry(t.r * 0.09, len, 4, 1);
      g.translate(0, len / 2, 0);
      q.setFromUnitVectors(up, dir);
      m.compose(b.clone().add(a), q, new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m);
      out.push(g);
    }
  }
  return out;
}

/** 前の 角・後ろの 角・すそ の 3 組（さわると 角を ひらいて とげを かまえる） */
const sbGroup = (t: Tubercle) => (t.dark ? (t.base[2] > 0 ? 'front' : 'rear') : 'skirt');

function sbTubercleGeo(group: 'front' | 'rear' | 'skirt') {
  return mergedGeo(`sbTubercle:${group}`, () => SB_TUBERCLES.filter((t) => sbGroup(t) === group).map(tubercleGeo));
}

function sbSpineGeo(group: 'front' | 'rear' | 'skirt') {
  return mergedGeo(`sbSpine:${group}`, () => spineGeos(SB_TUBERCLES.filter((t) => sbGroup(t) === group), group.length * 13 + 5));
}

/**
 * サドルバックキャタピラー：ナメクジの ように すべって 進む イラガ科の 幼虫。
 * anim.spray（タップ）: からだを そらせて 前後の 角を ひらき、とげを かまえる（にげない）
 */
export function SaddlebackLarva({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.15, true);
  const flex = useRef<THREE.Group>(null);
  const front = useRef<THREE.Group>(null);
  const rear = useRef<THREE.Group>(null);
  const skirt = useRef<THREE.Group>(null);
  const skin = useMemo(() => mat('#ffffff', { map: saddlebackSkin(), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, normalMap: skinNormal(2, 1.4), normalScale: 0.35 }), []);
  const geo = loft('saddleback', SB_SECTIONS, {
    rings: 48,
    radial: 40,
    // 節の かすかな くびれ（背中だけ）
    displace: (p) => {
      if (p.y > 0.03) p.y -= 0.0018 * (0.5 + 0.5 * Math.cos((p.z / 0.3) * Math.PI * 2 * 9));
    },
  });
  useFrame(() => {
    const a = anim.current;
    const k = THREE.MathUtils.clamp(Math.max(a.spray, a.startle * 0.5), 0, 1);
    // すべる ときは からだが のびちぢみ する 波
    const glide = Math.sin(a.gait * 1.2) * 0.035 * a.walk;
    if (flex.current) flex.current.scale.set(1 + 0.04 * k, 1 + 0.1 * k - glide * 0.5, 1 - 0.06 * k + glide);
    // 角を 前後へ ひらき、すその とげを たてる
    if (front.current) front.current.rotation.x = 0.45 * k;
    if (rear.current) rear.current.rotation.x = -0.45 * k;
    if (skirt.current) skirt.current.scale.set(1 + 0.15 * k, 1 + 0.25 * k, 1);
  });
  return (
    <group ref={body}>
      <group ref={flex}>
        <mesh geometry={geo} material={skin} castShadow receiveShadow />
        {/* 小さな 頭は 体の 前の 下に かくれて いる */}
        <M color="#4a2a1a" surface={SURF.chitin(0.4)} position={[0, 0.008, 0.142]} scale={[0.012, 0.009, 0.01]} />
        <group ref={front} position={[0, 0.05, 0.104]}>
          <group position={[0, -0.05, -0.104]}>
            <M geo={sbTubercleGeo('front')} color="#6a3a22" surface={SURF.softSkin()} castShadow />
            <M geo={sbSpineGeo('front')} color="#1e1612" surface={{ roughness: 0.4 }} />
          </group>
        </group>
        <group ref={rear} position={[0, 0.05, -0.104]}>
          <group position={[0, -0.05, 0.104]}>
            <M geo={sbTubercleGeo('rear')} color="#6a3a22" surface={SURF.softSkin()} castShadow />
            <M geo={sbSpineGeo('rear')} color="#1e1612" surface={{ roughness: 0.4 }} />
          </group>
        </group>
        <group ref={skirt}>
          <M geo={sbTubercleGeo('skirt')} color="#6a7a34" surface={SURF.softSkin()} />
          <M geo={sbSpineGeo('skirt')} color="#d8862a" surface={{ roughness: 0.5 }} />
        </group>
      </group>
    </group>
  );
}
