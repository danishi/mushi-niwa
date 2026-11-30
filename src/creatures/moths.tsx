import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { GEO, mat, SURF, type MatOpts } from '../three/materials';
import { fuzzTexture, grainBump, paint, ringPaint } from '../three/textures';
import type { CreatureAnim } from './anim';
import { larvaReach, M, useBodyMotion } from './common';
import { bodyGeo, segmentGeo, shapeGeo } from './geom';
import { Antenna, CompoundEye, Leg, Part, type LegSpec } from './parts';

/**
 * にわの おきゃくさんの ガ（docs/visitors-research-11.md）：オオスカシバ・ヨナグニサン・イラガ。
 * にわには おとなだけが 来て、幼虫の すがたは ずかんでだけ 見られる（VISITOR_LARVAE）。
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

const IRAGA_LEG: LegSpec = { femur: 0.05, tibia: 0.05, tarsus: 0.04, thick: 0.007, tarsi: 4 };

const iragaFore = (s: THREE.Shape) => {
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.1, 0.05, 0.22, 0.06, 0.3, 0.05);
  s.bezierCurveTo(0.31, 0.0, 0.28, -0.07, 0.24, -0.12);
  s.bezierCurveTo(0.15, -0.11, 0.06, -0.07, 0, -0.03);
};
const IRAGA_FORE_BOX: [number, number, number, number] = [0, -0.12, 0.31, 0.06];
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
  });
}

/** 黄色と 茶色の 小さな ガ。ずんぐりした 毛の 多い からだ。夜に 明かりに 来る */
export function Iraga({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.4);
  const wings = useRef<THREE.Group>(null);
  const fur = useMemo<MatOpts>(() => ({ roughness: 1, sheen: 1, sheenColor: '#f8e0a0', map: fuzzTexture(), bumpMap: grainBump(66, 128), bumpScale: 2 }), []);
  const foreMat = useMemo(() => mat('#ffffff', { map: iragaWing(), roughness: 0.9, sheen: 0.6, sheenColor: '#f8e8b0', side: THREE.DoubleSide }), []);
  const hindMat = useMemo(() => mat('#d8b878', { roughness: 0.9, sheen: 0.6, sheenColor: '#f8e8b0', side: THREE.DoubleSide }), []);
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
        c.rotation.z = s * (beat - rest * 0.42);
        c.rotation.y = s * rest * 1.35;
        // たたむと はねの 内がわの ふちが まん中を こえて もちあがるので、外へ・下へ ずらして せなかの 上で あわせる
        c.position.set(s * 0.07 * rest, 0.005 * rest, 0);
        // とまって いる ときの 後ろばねは 前ばねの 下に かくれる
        c.children[0]?.children[1]?.scale.setScalar(Math.max(0.001, a.flap));
      });
    }
  });
  return (
    <group ref={body} position={[0, 0.04, 0]}>
      <Part geometry={bodyGeo('iragaBody', [[-0.15, 0, 0.015, -0.015], [-0.13, 0.035, 0.035, -0.035], [-0.05, 0.048, 0.048, -0.042], [0.03, 0.05, 0.05, -0.045], [0.08, 0.038, 0.04, -0.035], [0.1, 0.02, 0.02, -0.02]], { segs: [-0.13, -0.01, 5, 0.04] })} color="#e6c060" surface={fur} castShadow />
      <Part geometry={GEO.sphere()} color="#d8ac50" surface={fur} position={[0, 0.0, 0.11]} scale={[0.03, 0.03, 0.026]} />
      <CompoundEye position={[0.022, 0.0, 0.122]} size={0.012} color="#2a1a10" />
      <CompoundEye position={[-0.022, 0.0, 0.122]} size={0.012} color="#2a1a10" />
      <Antenna position={[0.01, 0.022, 0.125]} side={1} length={0.07} thick={0.004} kind="filiform" color="#8a6a3a" anim={anim} rotation={[-0.3, 0.5, 0]} />
      <Antenna position={[-0.01, 0.022, 0.125]} side={-1} length={0.07} thick={0.004} kind="filiform" color="#8a6a3a" anim={anim} rotation={[-0.3, 0.5, 0]} />
      <group ref={wings} position={[0, 0.05, 0.06]}>
        {[1, -1].map((s) => (
          <group key={s}>
            <group scale={[s, 1, 1]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={shapeGeo('iragaFore', iragaFore)} material={foreMat} castShadow />
              <mesh geometry={shapeGeo('iragaHind', iragaHind)} material={hindMat} position={[0, 0, 0.003]} />
            </group>
          </group>
        ))}
      </group>
      {[0, 1, 2].map((p) => (
        <group key={p} position={[0, -0.01, 0.08 - p * 0.03]}>
          <Leg position={[0.025, 0, 0]} side={1} pair={p} spec={IRAGA_LEG} color="#b88a44" anim={anim} spread={0.35} />
          <Leg position={[-0.025, 0, 0]} side={-1} pair={p} spec={IRAGA_LEG} color="#b88a44" anim={anim} spread={0.35} />
        </group>
      ))}
    </group>
  );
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
