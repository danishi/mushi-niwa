import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { rng } from '../three/rng';
import { GEO, mat, SURF, type MatOpts } from '../three/materials';
import { barkNormal, fbm, fuzzTexture, grainBump, paint } from '../three/textures';
import type { CreatureAnim } from './anim';
import { M, useBodyMotion } from './common';
import { bodyGeo, curvedShapeGeo, mergedGeo } from './geom';
import { Antenna, CompoundEye, Leg, Part, type LegSpec } from './parts';

/**
 * シャクトリムシ（クワエダシャク。docs/visitors-research-15.md）。
 * にわには 幼虫の すがたで 来て、おとなの ガは ずかんでだけ 見られる（VISITOR_ADULTS）。
 * anim.walk: しゃくとり歩き、anim.spray: さわると からだを ぴんと のばして 小枝の まね
 */
type AnimRef = { current: CreatureAnim };

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

/* ───────────── 幼虫 ───────────── */

/** 体長（ひもの 長さ）と 太さ。s = 0 が おしり、1 が 頭 */
const LEN = 0.42;
const RAD = 0.0165;
const RINGS = 56;
const RADIAL = 16;
/** 体を つなぐ 点の 高さ（あしの ぶん うく） */
const BASE_Y = RAD * 1.35;

/** 太さ：おしりと 頭が すこし 太く、節ごとに かすかな くびれ。背中に 芽の ような こぶ */
function radiusAt(s: number, u: number) {
  const ends = 1 + 0.14 * (1 - ss(s, 0.02, 0.2)) + 0.1 * ss(s, 0.86, 0.97);
  const close = Math.min(1, Math.sqrt(Math.max(0, Math.min(s / 0.022, (1 - s) / 0.02))));
  const seg = 1 - 0.07 * Math.abs(Math.cos(Math.PI * s * 12)) ** 14;
  // u = 0.25 が 背中
  const back = Math.exp(-(((u - 0.25) / 0.07) ** 2));
  const pair = Math.exp(-(((Math.abs(u - 0.25) - 0.09) / 0.045) ** 2));
  const bump = 0.42 * pair * Math.exp(-(((s - 0.46) / 0.014) ** 2)) + 0.22 * back * Math.exp(-(((s - 0.7) / 0.012) ** 2)) + 0.2 * back * Math.exp(-(((s - 0.22) / 0.014) ** 2));
  return RAD * close * (ends * seg + bump);
}

/** クワの 小枝の ような 皮ふ：灰茶の まだら、たての すじ、皮目の ような 点、節の こい 線 */
function twigSkin() {
  return paint('inchwormSkin', 256, (g, s) => {
    const n = fbm(811);
    const img = g.createImageData(s, s);
    const base = new THREE.Color('#8e7457');
    const dark = new THREE.Color('#54402c');
    const pale = new THREE.Color('#b9a58a');
    const c = new THREE.Color();
    const o = { r: 0, g: 0, b: 0 };
    const r = rng(812);
    const dots = Array.from({ length: 46 }, () => [r(), r(), 0.003 + r() * 0.004] as const);
    for (let y = 0; y < s; y++) {
      const v = 1 - (y + 0.5) / s;
      const joint = Math.abs(Math.cos(Math.PI * v * 12)) ** 40;
      for (let x = 0; x < s; x++) {
        const u = (x + 0.5) / s;
        const k = n(u, v);
        c.copy(base).lerp(dark, ss(k, 0.5, 0.72) * 0.7).lerp(pale, ss(1 - k, 0.52, 0.75) * 0.65);
        c.lerp(dark, joint * 0.55);
        // こぶの まわりは こい
        c.lerp(dark, Math.exp(-(((v - 0.46) / 0.016) ** 2)) * Math.exp(-(((u - 0.25) / 0.16) ** 2)) * 0.65);
        for (const [du, dv, dr] of dots) if (((u - du) * 0.25) ** 2 + (v - dv) ** 2 < dr * dr) c.lerp(pale, 0.7);
        c.getRGB(o, THREE.SRGBColorSpace);
        const i = (y * s + x) * 4;
        img.data[i] = o.r * 255;
        img.data[i + 1] = o.g * 255;
        img.data[i + 2] = o.b * 255;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

/** 1 本の 背骨に そって 毎フレーム まげる チューブ */
function bodyTube() {
  const n = (RINGS + 1) * (RADIAL + 1);
  const g = new THREE.BufferGeometry();
  const uv = new Float32Array(n * 2);
  const idx: number[] = [];
  for (let i = 0; i <= RINGS; i++)
    for (let j = 0; j <= RADIAL; j++) {
      const k = i * (RADIAL + 1) + j;
      uv[k * 2] = j / RADIAL;
      uv[k * 2 + 1] = i / RINGS;
      if (i < RINGS && j < RADIAL) idx.push(k, k + 1, k + RADIAL + 1, k + 1, k + RADIAL + 2, k + RADIAL + 1);
    }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** 背骨の 点と 向き（輪ごと）。ry は 前（t）・上（up）・右（side） */
interface Spine {
  p: THREE.Vector3[];
  t: THREE.Vector3[];
  up: THREE.Vector3[];
  side: THREE.Vector3[];
}
const newSpine = (): Spine => {
  const v = () => Array.from({ length: RINGS + 1 }, () => new THREE.Vector3());
  return { p: v(), t: v(), up: v(), side: v() };
};

interface Pose {
  /** しゃくとりの まがりぐあい（輪の 最大の かたむき、ラジアン） */
  arch: number;
  /** 小枝の まね（0..1）：おしりで つかまり、ぴんと ななめに 立つ */
  twig: number;
  /** 頭がわを もちあげて さぐる・左右へ ふる */
  rear: number;
  look: number;
  /** おしりの 位置（z）。arch だけの ときの もの */
  z0: number;
}

/**
 * 背骨を つくる。かたむきの 角度 θ(s) を つないで いくので、どんな 形でも 体の 長さは かわらない。
 * しゃくとり：θ = A sin(2πk) は、両はしが 地面に ついた まま まん中だけ もちあがる 輪に なる（U の 字）
 */
function buildSpine(sp: Spine, o: Pose) {
  const step = LEN / RINGS;
  let x = 0;
  let y = BASE_Y;
  let z = lerp(o.z0, -LEN * 0.32, o.twig);
  for (let i = 0; i <= RINGS; i++) {
    const s = i / RINGS;
    const k = THREE.MathUtils.clamp((s - 0.17) / 0.62, 0, 1);
    let pitch = o.arch * Math.sin(2 * Math.PI * k);
    pitch = lerp(pitch, 0.98 * ss(s, 0.12, 0.24) - 0.1 * ss(s, 0.85, 1), o.twig);
    pitch += o.rear * 0.8 * ss(s, 0.6, 0.85) * (1 - o.twig);
    const yaw = o.look * 0.7 * ss(s, 0.6, 1) * (1 - o.twig);
    const t = sp.t[i]!.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    sp.side[i]!.set(Math.cos(yaw), 0, -Math.sin(yaw));
    sp.up[i]!.crossVectors(t, sp.side[i]!);
    sp.p[i]!.set(x, y, z);
    x += t.x * step;
    y += t.y * step;
    z += t.z * step;
  }
}

function writeTube(g: THREE.BufferGeometry, sp: Spine) {
  const P = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= RINGS; i++) {
    const { x, y, z } = sp.p[i]!;
    const a = sp.side[i]!;
    const b = sp.up[i]!;
    for (let j = 0; j <= RADIAL; j++) {
      const u = j / RADIAL;
      const th = u * Math.PI * 2;
      const r = radiusTable[i * (RADIAL + 1) + j]!;
      const c = Math.cos(th) * r;
      const d = Math.sin(th) * r;
      P.setXYZ(i * (RADIAL + 1) + j, x + a.x * c + b.x * d, y + a.y * c + b.y * d, z + a.z * c + b.z * d);
    }
  }
  P.needsUpdate = true;
  g.computeVertexNormals();
  // つなぎ目の 法線を そろえる
  const N = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i <= RINGS; i++) {
    const k0 = i * (RADIAL + 1);
    const k1 = k0 + RADIAL;
    const nx = N.getX(k0) + N.getX(k1);
    const ny = N.getY(k0) + N.getY(k1);
    const nz = N.getZ(k0) + N.getZ(k1);
    const l = Math.hypot(nx, ny, nz) || 1;
    N.setXYZ(k0, nx / l, ny / l, nz / l);
    N.setXYZ(k1, nx / l, ny / l, nz / l);
  }
  N.needsUpdate = true;
  // 外接箱（ずかんの 大きさあわせ・レースの Fit）は 毎回 測りなおして もらう
  g.boundingBox = null;
  g.boundingSphere = null;
}

const radiusTable = (() => {
  const t = new Float32Array((RINGS + 1) * (RADIAL + 1));
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= RADIAL; j++) t[i * (RADIAL + 1) + j] = radiusAt(i / RINGS, j / RADIAL);
  return t;
})();

/** 腹あし 1 対（下へ のびて 先が ひらく）。原点は 体の 中心、下が -y */
const prolegGeo = () =>
  mergedGeo('inchProleg', () =>
    [1, -1].flatMap((s) => [
      new THREE.CylinderGeometry(RAD * 0.5, RAD * 0.36, RAD * 0.9, 10).translate(0, -RAD * 0.75, 0).rotateZ(s * 0.35).translate(s * RAD * 0.12, 0, 0),
      new THREE.SphereGeometry(RAD * 0.42, 10, 8).scale(1, 0.5, 1.25).translate(s * RAD * 0.55, -RAD * 1.13, 0),
    ]),
  );

/** 胸あし 1 対（小さな かぎ形） */
const thoracicGeo = () =>
  mergedGeo('inchThoracic', () =>
    [1, -1].flatMap((s) => [
      new THREE.CylinderGeometry(RAD * 0.16, RAD * 0.22, RAD * 0.7, 8).rotateX(Math.PI).translate(0, -RAD * 1.05, 0).rotateZ(s * 0.35),
      new THREE.ConeGeometry(RAD * 0.13, RAD * 0.45, 7).rotateX(Math.PI - 0.7).translate(s * RAD * 0.47, -RAD * 1.4, RAD * 0.12),
    ]),
  );

/** 部品を つける 所：[背骨の 位置 s, 種類] */
const FEET: Array<[number, 'proleg' | 'leg']> = [
  [0.03, 'proleg'],
  [0.17, 'proleg'],
  [0.83, 'leg'],
  [0.885, 'leg'],
  [0.935, 'leg'],
];

/** 輪の かたむきの 最大：のびた ときと ちぢんだ とき（U の 字） */
const ARCH_MIN = 0.12;
const ARCH_MAX = 1.72;

const chordOf = (() => {
  const sp = newSpine();
  return (arch: number) => {
    buildSpine(sp, { arch, twig: 0, rear: 0, look: 0, z0: 0 });
    return sp.p[RINGS]!.z;
  };
})();
const CHORD_MAX = chordOf(ARCH_MIN);
const STRIDE = CHORD_MAX - chordOf(ARCH_MAX);

export function KuwaedashakuLarva({ anim }: { anim: AnimRef }) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const feet = useRef<Array<THREE.Group | null>>([]);
  const st = useRef({ walk: 0, twig: 0 });
  const spine = useMemo(newSpine, []);
  const geo = useMemo(() => {
    const g = bodyTube();
    // 描く 前の 形（はじめの 大きさあわせに 使う）
    buildSpine(spine, { arch: ARCH_MIN, twig: 0, rear: 0, look: 0, z0: -CHORD_MAX / 2 });
    writeTube(g, spine);
    return g;
  }, [spine]);
  useEffect(() => () => geo.dispose(), [geo]);
  const skin = useMemo(() => mat('#ffffff', { map: twigSkin(), roughness: 0.82, normalMap: barkNormal(2), normalScale: 0.45 }), []);
  const matte = useMemo<MatOpts>(() => ({ roughness: 0.75, normalMap: barkNormal(2), normalScale: 0.3 }), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const a = anim.current;
    const q = st.current;
    q.walk = THREE.MathUtils.damp(q.walk, a.walk > 0.05 ? 1 : 0, 4, dt);
    const w = q.walk;
    // さわると すぐ 小枝の まね。じっと して いる 間も ときどき 立つ
    const idle = ss(Math.sin(a.t * 0.5), 0.2, 0.7) * (1 - w);
    q.twig = THREE.MathUtils.damp(q.twig, Math.max(a.spray, idle), a.spray > 0.2 ? 9 : 3, dt);
    // しゃくとりの 1 歩：前半は 前を つけた まま おしりを ひきよせ、後半は おしりを つけた まま 前へ のびる
    const ph = (((a.gait * 0.16) % 1) + 1) % 1;
    const pull = ph < 0.5 ? ss(ph, 0, 0.5) : 1 - ss(ph, 0.5, 1);
    const arch = lerp(0.35, lerp(ARCH_MIN, ARCH_MAX, pull), w);
    // 体（root）は 同じ 速さで 前へ 進むので、ついて いる ほうの あしは そのぶん 後ろへ ずれる（すべって 見えない）
    const chord = lerp(LEN * 0.97, CHORD_MAX - STRIDE * pull, w);
    const front = CHORD_MAX / 2 - STRIDE * ph;
    const rearZ = -CHORD_MAX / 2 + STRIDE * (1 - ph);
    const z0 = lerp(-chord / 2, ph < 0.5 ? front - chord : rearZ, w);
    buildSpine(spine, { arch, twig: q.twig, rear: a.rear * (1 - w), look: a.look * (1 - w), z0 });
    writeTube(geo, spine);
    const place = (g: THREE.Group | null | undefined, s: number) => {
      if (!g) return;
      const i = Math.round(s * RINGS);
      m.makeBasis(spine.side[i]!, spine.up[i]!, spine.t[i]!);
      g.quaternion.setFromRotationMatrix(m);
      g.position.copy(spine.p[i]!);
    };
    place(head.current, 0.985);
    FEET.forEach(([s, kind], k) => {
      const g = feet.current[k];
      place(g, s);
      // 小枝の まねの 間は 胸あしを ちぢめて かくす
      if (g && kind === 'leg') g.scale.setScalar(1 - 0.4 * q.twig);
    });
    // まねの さいちゅうは 風に ゆれる 枝の ように ほんの すこし ゆれる
    if (root.current) root.current.rotation.z = Math.sin(a.t * 1.6) * 0.025 * q.twig + a.startle * Math.sin(a.t * 30) * 0.02;
  });
  return (
    <group ref={root}>
      <mesh geometry={geo} material={skin} castShadow frustumCulled={false} />
      {/* あたま：からだと 同じ 太さの 平たい 顔。横に 小さな 目 */}
      <group ref={head}>
        <M color="#7c6248" surface={matte} position={[0, -RAD * 0.12, RAD * 0.1]} scale={[RAD * 1.02, RAD * 1.08, RAD * 0.72]} castShadow />
        {[1, -1].map((s) => (
          <group key={s}>
            <M color="#6a523a" surface={matte} position={[s * RAD * 0.45, RAD * 0.62, RAD * 0.12]} scale={[RAD * 0.42, RAD * 0.45, RAD * 0.42]} />
            {[0, 1, 2].map((k) => (
              <M key={k} color="#14100c" surface={SURF.eye()} position={[s * RAD * (0.8 - k * 0.06), -RAD * (0.2 + k * 0.22), RAD * (0.42 + k * 0.08)]} scale={RAD * 0.09} />
            ))}
          </group>
        ))}
        <M color="#4a3826" surface={matte} position={[0, -RAD * 0.85, RAD * 0.5]} scale={[RAD * 0.35, RAD * 0.2, RAD * 0.25]} />
      </group>
      {FEET.map(([s, kind], k) => (
        <group
          key={s}
          ref={(g) => {
            feet.current[k] = g;
          }}
        >
          <M geo={kind === 'proleg' ? prolegGeo() : thoracicGeo()} color={kind === 'proleg' ? '#86694c' : '#6e5238'} surface={matte} castShadow={kind === 'proleg'} />
        </group>
      ))}
    </group>
  );
}

/* ───────────── おとな（ガ。ずかんでだけ） ───────────── */

const MOTH_LEG: LegSpec = { femur: 0.05, tibia: 0.055, tarsus: 0.045, thick: 0.007, tarsi: 5 };

/** 外の ふちを こまかく 波うたせる */
function scallop(s: THREE.Shape, from: [number, number], to: [number, number], n: number, belly: number, wave: number) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const L = Math.hypot(dx, dy);
  // 進む 向きの 左が 外がわ
  const nx = -dy / L;
  const ny = dx / L;
  const at = (t: number, out: number): [number, number] => {
    const b = belly * Math.sin(Math.PI * t) + out;
    return [from[0] + dx * t + nx * b, from[1] + dy * t + ny * b];
  };
  for (let i = 0; i < n; i++) {
    const c = at((i + 0.5) / n, wave * 2);
    const e = at((i + 1) / n, 0);
    s.quadraticCurveTo(c[0], c[1], e[0], e[1]);
  }
}

const edaForeShape = (s: THREE.Shape) => {
  s.moveTo(0, 0.03);
  s.bezierCurveTo(0.12, 0.075, 0.28, 0.12, 0.4, 0.135);
  s.quadraticCurveTo(0.43, 0.13, 0.425, 0.1);
  scallop(s, [0.425, 0.1], [0.29, -0.13], 7, 0.022, 0.006);
  s.bezierCurveTo(0.18, -0.11, 0.07, -0.07, 0, -0.03);
};
const EDA_FORE_BOX: [number, number, number, number] = [0, -0.14, 0.44, 0.14];
const edaHindShape = (s: THREE.Shape) => {
  s.moveTo(0, -0.01);
  s.bezierCurveTo(0.1, -0.03, 0.24, -0.07, 0.3, -0.12);
  scallop(s, [0.3, -0.12], [0.07, -0.29], 7, 0.035, 0.008);
  s.bezierCurveTo(0.02, -0.24, 0.0, -0.12, 0, -0.01);
};
const EDA_HIND_BOX: [number, number, number, number] = [0, -0.34, 0.34, 0];

/** 樹皮もよう：うす茶・茶・こげ茶の まだらに、前ばねから 後ろばねへ つづく 黒い 線 */
function edaWing(which: 'fore' | 'hind') {
  const box = which === 'fore' ? EDA_FORE_BOX : EDA_HIND_BOX;
  return paint(`edaWing:${which}`, 512, (g, s) => {
    const n = fbm(which === 'fore' ? 821 : 822);
    const img = g.createImageData(s, s);
    const pale = new THREE.Color('#a88f6c');
    const mid = new THREE.Color('#74593e');
    const dark = new THREE.Color('#402d1d');
    const black = new THREE.Color('#231a12');
    const c = new THREE.Color();
    const o = { r: 0, g: 0, b: 0 };
    const r = rng(823);
    for (let y = 0; y < s; y++) {
      const wy = box[3] - ((y + 0.5) / s) * (box[3] - box[1]);
      for (let x = 0; x < s; x++) {
        const wx = box[0] + ((x + 0.5) / s) * (box[2] - box[0]);
        const k = n((wx * 2.2) % 1, (((wy + 0.4) * 2.2) % 1 + 1) % 1);
        const wob = Math.sin(wy * 95) * 0.004 + (k - 0.5) * 0.035;
        // 外がわの 線（前ばねは 前の ふちから ななめ 内へ、後ろばねは その つづき）
        const d = which === 'fore' ? wx - (0.255 + wy * 0.55) - wob : -wy - (0.12 + wx * 0.12) - wob;
        const inner = which === 'fore' ? wx - (0.13 + wy * 0.35) - wob : -wy - 0.05 - wob;
        c.copy(pale).lerp(mid, ss(k, 0.4, 0.58));
        // 外の 線の そとがわは こい 茶色、だんだん うすく
        if (d > 0) c.lerp(dark, 0.75 * (1 - ss(d, 0, 0.09)));
        if (inner < 0) c.lerp(dark, 0.4);
        // 横に ながれる こまかい すじ（樹皮の われめ）
        const grain = Math.sin((which === 'fore' ? wx : wy) * 420 + k * 26);
        c.lerp(dark, Math.max(0, grain - 0.35) * 0.7);
        c.lerp(black, Math.exp(-((d / 0.0055) ** 2)) * 0.95);
        c.lerp(black, Math.exp(-((inner / 0.004) ** 2)) * 0.8);
        c.multiplyScalar(0.93 + r() * 0.14);
        c.getRGB(o, THREE.SRGBColorSpace);
        const i = (y * s + x) * 4;
        img.data[i] = Math.min(255, o.r * 255);
        img.data[i + 1] = Math.min(255, o.g * 255);
        img.data[i + 2] = Math.min(255, o.b * 255);
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
}

const edaBend = (u: number, v: number) => -0.014 * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, u * 1.1));

/** 樹皮そっくりの ガ。はねを 平らに ひらいて、木の 幹に はりつく ように とまる */
export function KuwaedashakuMoth({ anim }: { anim: AnimRef }) {
  const body = useBodyMotion(anim, 0.3);
  const wings = useRef<THREE.Group>(null);
  const fur = useMemo<MatOpts>(() => ({ roughness: 1, sheen: 0.4, sheenColor: '#c8b08a', map: fuzzTexture(), bumpMap: grainBump(68, 128), bumpScale: 2 }), []);
  const wingMat = (t: THREE.Texture) => mat('#ffffff', { map: t, roughness: 0.92, sheen: 0.3, sheenColor: '#d8c4a0', bumpMap: grainBump(67, 128), bumpScale: 0.6, side: THREE.DoubleSide });
  const foreMat = useMemo(() => wingMat(edaWing('fore')), []);
  const hindMat = useMemo(() => wingMat(edaWing('hind')), []);
  useFrame(() => {
    const a = anim.current;
    wings.current?.children.forEach((c, i) => {
      const s = i === 0 ? 1 : -1;
      // とまって いる 間は 平ら。ときどき ふるわせる・びくっと すこし もちあげる
      c.rotation.z = s * (-0.05 + a.flap * Math.sin(a.t * 24) * 0.8 + a.startle * 0.35 + a.fan * 0.15 + Math.sin(a.t * 1.2) * 0.01);
    });
  });
  return (
    <group ref={body} position={[0, 0.04, 0]}>
      <Part
        geometry={bodyGeo('edaBody', [[-0.2, 0, 0.004, -0.008], [-0.19, 0.012, 0.012, -0.014], [-0.1, 0.024, 0.024, -0.022], [-0.02, 0.028, 0.03, -0.024], [0.04, 0.036, 0.038, -0.03], [0.09, 0.03, 0.032, -0.024], [0.11, 0.014, 0.016, -0.012]], { segs: [-0.195, -0.02, 7, 0.05] })}
        color="#78603f"
        surface={fur}
        castShadow
      />
      <Part geometry={GEO.sphere()} color="#7e6448" surface={fur} position={[0, 0.002, 0.118]} scale={[0.021, 0.019, 0.018]} />
      {[1, -1].map((s) => (
        <group key={s}>
          <CompoundEye position={[s * 0.016, 0.003, 0.124]} size={0.0085} color="#1c1410" />
          <Antenna position={[s * 0.007, 0.014, 0.128]} side={s as 1 | -1} length={0.09} thick={0.004} kind="bipectinate" color="#6a5238" anim={anim} rotation={[0.1, 0.5, 0]} />
        </group>
      ))}
      <group ref={wings} position={[0, 0.022, 0.06]}>
        {[1, -1].map((s) => (
          <group key={s}>
            <group scale={[s, 1, 1]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={curvedShapeGeo('edaFore', edaForeShape, edaBend)} material={foreMat} position={[0.01, 0, -0.004]} castShadow />
              <mesh geometry={curvedShapeGeo('edaHind', edaHindShape, edaBend)} material={hindMat} position={[0.008, 0, 0.003]} castShadow />
            </group>
          </group>
        ))}
      </group>
      {[0, 1, 2].map((p) =>
        [1, -1].map((s) => <Leg key={`${p}${s}`} position={[s * 0.018, -0.012, 0.085 - p * 0.03]} side={s as 1 | -1} pair={p} spec={MOTH_LEG} color="#7a6248" anim={anim} spread={0.3} />),
      )}
    </group>
  );
}
