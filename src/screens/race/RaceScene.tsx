import { useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, type ComponentType, type ReactNode } from 'react';
import * as THREE from 'three';
import { audio } from '../../audio/audio';
import { newAnim, type CreatureAnim } from '../../creatures/anim';
import { LiteContext, SoloContext } from '../../creatures/parts';
import { MODELS } from '../../creatures/registry';
import { VISITOR_MODELS } from '../../creatures/visitors';
import { HAPPENINGS, type Terrain } from '../../data/race';
import { SPECIES } from '../../data/species';
import { VISITORS, type VisitorId } from '../../data/visitors';
import { groundAt, READY_SECONDS, refKey, standings, terrainAt, traitsOf, type Course, type RacerRef, type RaceState } from '../../sim/race';
import { raceFx, useRace, type RaceFx } from '../../state/race';
import { fitFactor, type CameraShot } from '../../three/CameraRig';
import { Scatter, bladeGeometry, leafGeometry, rng } from '../../three/Diorama';
import { Fit } from '../../three/Fit';
import { emitParticles } from '../../three/Particles';
import { useTier } from '../../three/QualityManager';
import { GEO, mat } from '../../three/materials';
import { barkNormal, barkTexture, grainBump, grassTexture, leafTexture, sandTexture } from '../../three/textures';
import { speak } from '../../text/speech';
import { LANE_COLORS, racerKana } from './racers';

/**
 * むしレース（ユーザー要望）：にわの 原っぱに まっすぐの コース。4 つの レーンを 4 ひきが 走る。
 * - コースは つちの みち → 地形 4 つ（くさむら・みずたまり・すなの みち・のぼりざか・はなばたけ から）→ つちの みち。
 *   地形で とくい・にがてが あり、走りかたも かわる（とぶ子は 浮いて、はねる子は ぴょんぴょん、およぐ子は 水に しずむ）。
 * - できごと（かぜ・あめ・とりの かげ・どんぐり）は 3D でも 見せる（`Happenings`）。
 * - 奥の 切り株で おきゃくさんが 応援し、応援ボタン（`cheer`）で ハートが 出る（はやさは かわらない）。
 * カメラは この画面が 自分で うごかす（`Director`）。
 */
export const raceShot = (): CameraShot => ({ position: [-6.6, 1.5, 3.6], target: [-9.6, 0.35, 0], fov: 40 });

/** レーンの 奥行き（0 が いちばん 奥） */
export const LANE_Z = [-1.05, -0.35, 0.35, 1.05] as const;
const TRACK_HALF = 1.45;
/** 虫の 大きさ（ワールド単位の 体長） */
const RACER_LEN: [number, number] = [0.42, 0.62];

const startX = (c: Course) => -c.length / 2;

/** 演出の 共有値（毎フレーム 変わるので React state に 入れない） */
const stage = {
  /** 応援の とびはね（1 → 0） */
  cheer: 0,
  /** カメラが 見て いる 所（できごとの 演出の 場所） */
  focusX: 0,
  /** ゴールしてからの 秒数 */
  since: 0,
  /** 虫の いまの 位置（カメラ・応援が 見る） */
  pos: [0, 1, 2, 3].map(() => new THREE.Vector3()),
};

/* ───────────── テクスチャ ───────────── */

const banners = new Map<string, THREE.CanvasTexture>();
/** スタート・ゴールの 横長の 幕（ゴールは チェッカー もよう） */
function bannerTexture(text: string, checker: boolean): THREE.CanvasTexture {
  const key = `${text}:${checker}`;
  const hit = banners.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = checker ? '#fffaf0' : '#e5533d';
  g.fillRect(0, 0, 512, 96);
  if (checker) {
    g.fillStyle = '#2b2622';
    for (let x = 0; x < 512 / 16; x++) for (let y = 0; y < 2; y++) if ((x + y) % 2 === 0) g.fillRect(x * 16, y * 16, 16, 16);
    for (let x = 0; x < 512 / 16; x++) for (let y = 0; y < 2; y++) if ((x + y) % 2 === 1) g.fillRect(x * 16, 64 + y * 16, 16, 16);
  } else {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, 512, 8);
    g.fillRect(0, 88, 512, 8);
  }
  g.fillStyle = checker ? '#e5533d' : '#fffaf0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold 52px "Hiragino Maru Gothic ProN", system-ui, sans-serif`;
  g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  banners.set(key, t);
  return t;
}

/** つちの みちの 色（ふつうの 土より 明るい、ふみかためた 道） */
function dirtTexture(): THREE.CanvasTexture {
  const hit = banners.get('dirt');
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const r = rng(91);
  g.fillStyle = '#b89870';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const k = r();
    g.fillStyle = k < 0.5 ? `rgba(120, 92, 62, ${0.15 + r() * 0.25})` : `rgba(222, 200, 164, ${0.15 + r() * 0.3})`;
    g.beginPath();
    g.ellipse(r() * 256, r() * 256, 0.8 + r() * 3, 0.6 + r() * 2, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  banners.set('dirt', t);
  return t;
}

/** 大きな 平面（UV を 大きさに あわせて のばし、もようの こまかさを そろえる） */
function usePlane(w: number, d: number, tile: number): THREE.PlaneGeometry {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (d / tile));
    return g;
  }, [w, d, tile]);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

/* ───────────── コース ───────────── */

const GRASS = ['#5f8f2f', '#6e9c36', '#7aa83e', '#557f29', '#8bb04a'];
const PEBBLES = ['#b9b0a4', '#a39a8e', '#cfc6ba', '#8e857a'];
const PETALS = ['#ff8fab', '#ffd166', '#fffaf0', '#c77dff', '#ff7b54'];

function GrassPatch({ seed }: { seed: number }) {
  const tier = useTier();
  const grassMat = useMemo(() => mat('#ffffff', { roughness: 0.7, side: THREE.DoubleSide }), []);
  const ground = useMemo(() => mat('#86a85a', { map: grassTexture(), roughness: 0.95 }), []);
  const count = tier === 'high' ? 420 : tier === 'mid' ? 260 : 140;
  const plane = usePlane(4, TRACK_HALF * 2, 2);
  return (
    <group>
      <mesh geometry={plane} material={ground} position={[0, 0.008, 0]} receiveShadow />
      <Scatter key={count} count={count} radius={1} rect={[3.9, TRACK_HALF * 2]} seed={seed} geometry={bladeGeometry()} material={grassMat} colors={GRASS} scale={[0.22, 0.42]} tilt={0.55} />
    </group>
  );
}

function WaterPatch() {
  const rim = useMemo(() => mat('#6e5a42', { roughness: 0.6, bumpMap: grainBump(74, 48), bumpScale: 2 }), []);
  const water = useMemo(() => mat('#4f9fd0', { opacity: 0.72, roughness: 0.06, metalness: 0.1, envMapIntensity: 1.4 }), []);
  const pad = useMemo(() => mat('#ffffff', { map: leafTexture('#4f8f3a'), roughness: 0.5, side: THREE.DoubleSide }), []);
  const rimPlane = usePlane(4.3, TRACK_HALF * 2 + 0.3, 1);
  const waterPlane = usePlane(3.9, TRACK_HALF * 2 - 0.05, 1);
  return (
    <group>
      <mesh geometry={rimPlane} material={rim} position={[0, 0.008, 0]} receiveShadow />
      <mesh geometry={waterPlane} material={water} position={[0, 0.035, 0]} />
      {/* はすの はっぱ（レーンの あいだに うかぶ） */}
      {[
        [-1.3, -0.7],
        [0.2, 0],
        [1.1, 0.7],
        [-0.5, 0.7],
        [1.5, -0.7],
        [-1.6, 0],
      ].map(([x, z], k) => (
        <mesh key={k} geometry={leafGeometry()} material={pad} position={[x!, 0.04, z!]} rotation={[0, k * 1.7, 0]} scale={0.28} />
      ))}
    </group>
  );
}

function SandPatch() {
  const sand = useMemo(() => mat('#ffffff', { map: sandTexture(), roughness: 0.95, bumpMap: grainBump(42, 64), bumpScale: 1.5 }), []);
  const stone = useMemo(() => mat('#ffffff', { roughness: 0.9 }), []);
  const plane = usePlane(4, TRACK_HALF * 2, 1.5);
  return (
    <group>
      <mesh geometry={plane} material={sand} position={[0, 0.008, 0]} receiveShadow />
      <Scatter count={26} radius={1} rect={[3.8, TRACK_HALF * 2]} seed={44} y={0.01} geometry={GEO.sphereLo()} material={stone} colors={PEBBLES} scale={[0.03, 0.07]} stretchY={0.5} />
    </group>
  );
}

/** のぼりざか：山なりの 形を 横に のばした おか（横から 見ても 中が 見えない） */
function HillPatch() {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const n = 28;
    s.moveTo(-2, -0.02);
    for (let k = 0; k <= n; k++) s.lineTo(-2 + (4 * k) / n, Math.sin((Math.PI * k) / n) * 0.55 + 0.004);
    s.lineTo(2, -0.02);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: TRACK_HALF * 2 + 0.2, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -TRACK_HALF - 0.1);
    // UV を ワールドの 大きさに あわせる
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const ground = useMemo(() => mat('#9bb06a', { map: grassTexture(), roughness: 0.95 }), []);
  return <mesh geometry={geo} material={ground} castShadow receiveShadow />;
}

function FlowerPatch() {
  const stems = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const centers = useRef<THREE.InstancedMesh>(null);
  const stemMat = useMemo(() => mat('#5a8f34', { roughness: 0.7 }), []);
  const headMat = useMemo(() => mat('#ffffff', { roughness: 0.6 }), []);
  const centerMat = useMemo(() => mat('#f2b705', { roughness: 0.7 }), []);
  const ground = useMemo(() => mat('#7fa456', { map: grassTexture(), roughness: 0.95 }), []);
  const plane = usePlane(4, TRACK_HALF * 2, 2);
  // レーンの さかいめに ならべる（虫の 通り道を ふさがない）
  const spots = useMemo(() => {
    const r = rng(17);
    const out: Array<[number, number, number]> = [];
    for (const z of [-1.4, -0.7, 0, 0.7, 1.4]) for (let k = 0; k < 7; k++) out.push([-1.8 + k * 0.6 + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.12, 0.32 + r() * 0.2]);
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const c = new THREE.Color();
    const r = rng(23);
    spots.forEach(([x, z, h], i) => {
      stems.current?.setMatrixAt(i, m.compose(p.set(x, h / 2, z), q.identity(), sc.set(0.012, h, 0.012)));
      heads.current?.setMatrixAt(i, m.compose(p.set(x, h, z), q.identity(), sc.set(0.075, 0.03, 0.075)));
      heads.current?.setColorAt(i, c.set(PETALS[Math.floor(r() * PETALS.length)]!));
      centers.current?.setMatrixAt(i, m.compose(p.set(x, h + 0.02, z), q.identity(), sc.set(0.028, 0.018, 0.028)));
    });
    for (const im of [stems.current, heads.current, centers.current]) {
      if (!im) continue;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }, [spots]);
  return (
    <group>
      <mesh geometry={plane} material={ground} position={[0, 0.008, 0]} receiveShadow />
      <instancedMesh ref={stems} args={[GEO.cylinder(), stemMat, spots.length]} />
      <instancedMesh ref={heads} args={[GEO.sphereLo(), headMat, spots.length]} castShadow />
      <instancedMesh ref={centers} args={[GEO.sphereLo(), centerMat, spots.length]} />
    </group>
  );
}

const PATCH: Partial<Record<Terrain, (p: { seed: number }) => ReactNode>> = {
  grass: GrassPatch,
  water: WaterPatch,
  sand: SandPatch,
  hill: HillPatch,
  flowers: FlowerPatch,
};

/** スタート・ゴールの 門（幕は 両面に はって、どちらから 見ても 字が 読める） */
function Gate({ x, text, checker }: { x: number; text: string; checker: boolean }) {
  const pole = useMemo(() => mat('#ffffff', { map: barkTexture(), normalMap: barkNormal(), roughness: 0.9 }), []);
  const cloth = useMemo(() => mat('#ffffff', { map: bannerTexture(text, checker), roughness: 0.8 }), [text, checker]);
  const line = useMemo(() => mat(checker ? '#ffffff' : '#fffaf0', { map: checker ? bannerTexture('', true) : null, roughness: 0.8 }), [checker]);
  const w = TRACK_HALF * 2 + 0.5;
  return (
    <group position={[x, 0, 0]}>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={GEO.cylinder()} material={pole} position={[0, 0.8, s * (w / 2)]} scale={[0.05, 1.6, 0.05]} castShadow />
      ))}
      {[0, Math.PI].map((ry) => (
        <mesh key={ry} material={cloth} position={[0, 1.38, 0]} rotation={[0, ry + Math.PI / 2, 0]}>
          <planeGeometry args={[w - 0.1, 0.36]} />
        </mesh>
      ))}
      {/* 地面の 線 */}
      <mesh material={line} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[TRACK_HALF * 2, 0.16]} />
      </mesh>
    </group>
  );
}

/** レーンの さかいめの 小石（水の 上には おかない） */
function LaneStones({ course }: { course: Course }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const stone = useMemo(() => mat('#ffffff', { roughness: 0.85 }), []);
  const spots = useMemo(() => {
    const out: Array<[number, number]> = [];
    const x0 = startX(course);
    for (let d = 0.2; d < course.length; d += 0.5) {
      const t = terrainAt(course, d);
      if (t === 'water' || t === 'hill') continue;
      for (const z of [-0.7, 0, 0.7, -TRACK_HALF, TRACK_HALF]) out.push([x0 + d, z]);
    }
    return out;
  }, [course]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const c = new THREE.Color();
    const r = rng(5);
    spots.forEach(([x, z], i) => {
      const k = 0.035 + r() * 0.03;
      ref.current?.setMatrixAt(i, m.compose(p.set(x + (r() - 0.5) * 0.1, 0.015, z), q.setFromAxisAngle(p.clone().set(0, 1, 0), r() * 3), sc.set(k * 1.3, k * 0.6, k)));
      ref.current?.setColorAt(i, c.set(z === 0 || Math.abs(z) === 0.7 ? '#efe6d6' : PEBBLES[Math.floor(r() * PEBBLES.length)]!));
    });
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true;
      if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    }
  }, [spots]);
  return <instancedMesh ref={ref} args={[GEO.sphereLo(), stone, spots.length]} receiveShadow />;
}

/** スタートの 色つきの ふみいた（カードの 色と そろえる） */
function StartPads({ x }: { x: number }) {
  return (
    <group>
      {LANE_Z.map((z, i) => (
        <mesh key={z} geometry={GEO.box()} material={mat(LANE_COLORS[i]!, { roughness: 0.6 })} position={[x - 0.35, 0.02, z]} scale={[0.5, 0.025, 0.55]} receiveShadow />
      ))}
    </group>
  );
}

function CourseImpl({ course }: { course: Course }) {
  const tier = useTier();
  const x0 = startX(course);
  const L = course.length;
  const W = L + 34;
  const grassMat = useMemo(() => mat('#ffffff', { roughness: 0.7, side: THREE.DoubleSide }), []);
  const ground = useMemo(() => mat('#ffffff', { map: grassTexture(), roughness: 0.95, bumpMap: grainBump(70, 96), bumpScale: 2 }), []);
  const dirt = useMemo(() => mat('#ffffff', { map: dirtTexture(), roughness: 1, bumpMap: grainBump(73, 64), bumpScale: 1.5 }), []);
  const field = usePlane(W, 26, 24);
  const track = usePlane(L + 2.4, TRACK_HALF * 2, 2);
  const back = tier === 'high' ? 1800 : tier === 'mid' ? 1000 : 500;
  const front = tier === 'high' ? 600 : tier === 'mid' ? 360 : 180;
  return (
    <group>
      <mesh geometry={field} material={ground} position={[0, 0, -2]} receiveShadow />
      <mesh geometry={track} material={dirt} position={[0, 0.004, 0]} receiveShadow />
      {/* まわりの 草（奥は 高く、手前は 低く。手前の 草で 虫が かくれない） */}
      <group position={[0, 0, -4.8]}>
        <Scatter key={`b${back}`} count={back} radius={1} rect={[W - 4, 5.4]} seed={7} geometry={bladeGeometry()} material={grassMat} colors={GRASS} scale={[0.4, 0.85]} tilt={0.5} />
      </group>
      <group position={[0, 0, 3.2]}>
        <Scatter key={`f${front}`} count={front} radius={1} rect={[W - 4, 2.6]} seed={8} geometry={bladeGeometry()} material={grassMat} colors={GRASS} scale={[0.18, 0.36]} tilt={0.5} />
      </group>
      {course.segments.map((s, k) => {
        const P = PATCH[s.terrain];
        return P ? (
          <group key={`${k}-${s.terrain}`} position={[x0 + (s.from + s.to) / 2, 0, 0]}>
            <P seed={31 + k} />
          </group>
        ) : null;
      })}
      {/* この コースに ない 地形も 地面の ずっと 下に おいて おく（画面の 用意で シェーダを 作り、
          「もういちど」で コースが かわった 瞬間に 固まらない） */}
      {(Object.keys(PATCH) as Terrain[])
        .filter((t) => !course.segments.some((s) => s.terrain === t))
        .map((t) => {
          const P = PATCH[t]!;
          return (
            <group key={`warm-${t}`} position={[0, -40, 0]} scale={0.01}>
              <P seed={1} />
            </group>
          );
        })}
      <LaneStones course={course} />
      <StartPads x={x0} />
      <Gate x={x0} text="スタート" checker={false} />
      <Gate x={x0 + L} text="ゴール" checker />
    </group>
  );
}
const CourseView = memo(CourseImpl);

/* ───────────── 走る 虫 ───────────── */

type AnimRef = { current: CreatureAnim };

function RacerModel({ racer, anim }: { racer: RacerRef; anim: AnimRef }) {
  if (racer.kind === 'species') {
    const sp = SPECIES[racer.id];
    const entry = MODELS[sp.stages[sp.stages.length - 1]!.model]!;
    const C = entry.C;
    return <C anim={anim} sex="male" molts={0} outlines={false} />;
  }
  const C = VISITOR_MODELS[racer.id] as ComponentType<{ anim: AnimRef }>;
  return (
    <group scale={VISITORS[racer.id].scale}>
      <C anim={anim} />
    </group>
  );
}

let splashAt = 0;

function Racer({ racer, i }: { racer: RacerRef; i: number }) {
  const outer = useRef<THREE.Group>(null);
  const pin = useRef<THREE.Group>(null);
  const anim = useRef<CreatureAnim>(newAnim());
  const traits = useMemo(() => traitsOf(racer), [racer]);
  const local = useRef({ hop: 0, terrain: 'path' as Terrain, y: 0, wasSipping: false });
  const pinMat = useMemo(() => mat(LANE_COLORS[i]!, { roughness: 0.4, emissive: LANE_COLORS[i], emissiveIntensity: 0.25 }), [i]);
  const ringMat = useMemo(() => mat('#ffd166', { roughness: 0.3, metalness: 0.4, emissive: '#ffb300', emissiveIntensity: 0.4 }), []);
  const ring = useRef<THREE.Mesh>(null);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const st = useRace.getState();
    const c = st.course;
    const g = outer.current;
    if (!c || !g) return;
    const s: RaceState | null = st.state;
    const r = s?.runners[i];
    const a = anim.current;
    const l = local.current;
    a.t += dt;
    a.energy = 1;
    const d = r?.d ?? 0;
    const v = r?.v ?? 0;
    const ground = groundAt(c, Math.min(d, c.length));
    const terrain = terrainAt(c, Math.min(d, c.length - 0.01));
    const h = s?.active;
    const frozen = h?.kind === 'bird' && traits.style !== 'slow' && !r?.finishedAt;
    const winner = !!s?.done && s.order[0] === i;
    const x = startX(c) + d;
    // 地形が かわった ときの 水しぶき・すなけむり・花粉
    if (terrain !== l.terrain && s && s.ready <= 0) {
      l.terrain = terrain;
      const at = new THREE.Vector3(x, ground + 0.05, LANE_Z[i]!);
      if (terrain === 'water' && traits.style !== 'fly') {
        emitParticles('mist', at, 10);
        const now = performance.now();
        if (now - splashAt > 400) {
          splashAt = now;
          audio.play('splash');
        }
      } else if (terrain === 'sand' && traits.style === 'walk') emitParticles('dust', at, 5);
    }
    if (r && r.sipping > 0 && !l.wasSipping) emitParticles('pollen', [x, 0.55, LANE_Z[i]!], 10);
    l.wasSipping = !!r && r.sipping > 0;
    // 高さ：とぶ子は 浮く、はねる子は 山なりに、およぐ子は 水に しずむ
    let y = ground;
    const moving = v > 0.05 && !frozen;
    a.walk = 0;
    a.jump = 0;
    a.flap = 0;
    if (traits.style === 'fly') {
      // とりの かげ・雨の 間と、レースが おわった あとは 地面に おりる
      const landed = frozen || (h?.kind === 'rain' && !r?.finishedAt && s?.ready === 0) || !!s?.done;
      y = landed ? ground + 0.02 : r && r.sipping > 0 ? 0.62 : ground + 0.5 + Math.sin(a.t * 2.6 + i) * 0.06;
      a.flap = landed ? 0 : 1;
      // おりて いる 間も すすむ ときは 歩く
      if (landed && moving) a.walk = Math.min(1, 0.4 + v);
      if (!s || s.ready > 0) {
        y = ground + 0.02;
        a.flap = 0;
      }
    } else if (traits.style === 'hop' && moving) {
      l.hop += (v * dt) / 0.62;
      const k = Math.abs(Math.sin(l.hop * Math.PI));
      y = ground + k * 0.3;
      a.jump = k > 0.15 ? 1 : 0;
    } else {
      if (traits.style === 'swim' && terrain === 'water') y = ground - 0.015;
      a.walk = moving ? Math.min(1, 0.4 + v) : 0;
    }
    a.gait += dt * v * (traits.style === 'slow' ? 22 : 30);
    a.startle = r && r.stun > 0 && h?.kind === 'acorn' ? 1 : Math.max(0, a.startle - dt * 2);
    // かぜに あおられる
    const gust = h?.kind === 'wind' && traits.style === 'fly' && !r?.finishedAt ? Math.sin(a.t * 9 + i) * 0.35 : 0;
    // ゴールした 1 ばんの 子は ぴょんぴょん
    if (winner) {
      y += Math.abs(Math.sin(a.t * 5)) * 0.16;
      a.rear = THREE.MathUtils.damp(a.rear, 1, 4, dt);
    } else a.rear = THREE.MathUtils.damp(a.rear, 0, 4, dt);
    a.bounce = THREE.MathUtils.damp(a.bounce, 0, 6, dt);
    l.y = THREE.MathUtils.damp(l.y, y, traits.style === 'hop' ? 30 : 8, dt);
    g.position.set(x, l.y, LANE_Z[i]! + gust * 0.15);
    // 坂では からだを かたむける
    const slope = (groundAt(c, Math.min(c.length, d + 0.08)) - groundAt(c, Math.max(0, d - 0.08))) / 0.16;
    g.rotation.set(gust * 0.6, 0, Math.atan(slope) * (traits.style === 'fly' ? 0.3 : 1));
    stage.pos[i]!.copy(g.position);
    // 目じるしの ピン（予想した 子は 金の 輪つき）
    if (pin.current) {
      pin.current.position.y = 0.78 + Math.sin(a.t * 3 + i) * 0.05 + (traits.style === 'fly' && l.y > ground + 0.2 ? 0.2 : 0);
      pin.current.rotation.y = a.t * 1.5;
    }
    const picked = (s ? s.guess : st.pick) === i;
    if (ring.current) ring.current.scale.setScalar(picked ? 0.1 : 1e-4);
  });
  return (
    <group
      ref={outer}
      onClick={(e) => {
        e.stopPropagation();
        const st = useRace.getState();
        anim.current.bounce = 1;
        audio.play('pop');
        if (!st.state) {
          st.choose(i);
          speak(racerKana(racer));
        }
      }}
    >
      <group rotation={[0, Math.PI / 2, 0]}>
        <SoloContext.Provider value={true}>
          <Fit range={RACER_LEN} warm>
            <RacerModel racer={racer} anim={anim} />
          </Fit>
        </SoloContext.Provider>
      </group>
      <group ref={pin}>
        <mesh geometry={GEO.cone()} material={pinMat} position={[0, -0.06, 0]} rotation={[Math.PI, 0, 0]} scale={[0.06, 0.12, 0.06]} />
        <mesh geometry={GEO.sphere()} material={pinMat} position={[0, 0.04, 0]} scale={0.075} />
        <mesh ref={ring} material={ringMat} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} scale={1e-4}>
          <torusGeometry args={[1.2, 0.22, 8, 24]} />
        </mesh>
      </group>
      {/* タップの 当たり（小さな 虫でも 押しやすく） */}
      <mesh visible={false} position={[0, 0.2, 0]} scale={[0.45, 0.4, 0.32]}>
        <sphereGeometry args={[1, 8, 6]} />
      </mesh>
    </group>
  );
}

/* ───────────── 応援する おきゃくさん ───────────── */

const FAN_IDS: VisitorId[] = ['kurooari', 'tonosama', 'kanabun', 'enmakorogi', 'dangomushi', 'shouryou', 'katatsumuri'];
const FAN_Z = -2.05;

function Fan({ id, x, k }: { id: VisitorId; x: number; k: number }) {
  const ref = useRef<THREE.Group>(null);
  const anim = useRef<CreatureAnim>(newAnim());
  const Model = VISITOR_MODELS[id] as ComponentType<{ anim: AnimRef }>;
  const jump = useRef(0);
  const passed = useRef(false);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const a = anim.current;
    a.t += dt;
    // 虫が 前を とおった とき・応援の とき に ぴょん
    const near = stage.pos.some((p) => Math.abs(p.x - x) < 0.5);
    if (near && !passed.current) {
      passed.current = true;
      if (jump.current <= 0) jump.current = 1;
    }
    if (!near) passed.current = false;
    if (stage.cheer > 0.9 - k * 0.05 && jump.current <= 0) jump.current = 1;
    jump.current = Math.max(0, jump.current - dt * 2.4);
    if (ref.current) ref.current.position.y = 0.36 + Math.sin(jump.current * Math.PI) * 0.22;
    a.walk = jump.current > 0 ? 0.6 : 0;
    a.gait += dt * 10 * a.walk;
    a.look = Math.sin(a.t * 0.7 + k) * 0.4;
  });
  return (
    <group position={[x, 0, FAN_Z]}>
      <group ref={ref} scale={VISITORS[id].scale * 0.8}>
        <Model anim={anim} />
      </group>
    </group>
  );
}

function FansImpl({ course, racing }: { course: Course; racing: string }) {
  const bark = useMemo(() => mat('#ffffff', { map: barkTexture(), normalMap: barkNormal(), normalScale: 1, roughness: 0.95 }), []);
  const top = useMemo(() => mat('#d9b582', { roughness: 0.9, bumpMap: grainBump(31, 64), bumpScale: 0.6 }), []);
  const x0 = startX(course);
  const ids = FAN_IDS.filter((id) => !racing.includes(`visitor:${id}`)).slice(0, 5);
  const xs = ids.map((_, k) => x0 + 2.5 + (k * (course.length - 4)) / Math.max(1, ids.length - 1));
  return (
    <LiteContext.Provider value={true}>
      {ids.map((id, k) => (
        <group key={id}>
          <mesh geometry={GEO.cylinder()} material={bark} position={[xs[k]!, 0.17, FAN_Z]} scale={[0.32, 0.34, 0.32]} castShadow receiveShadow />
          <mesh geometry={GEO.cylinder()} material={top} position={[xs[k]!, 0.345, FAN_Z]} scale={[0.3, 0.01, 0.3]} />
          <Fan id={id} x={xs[k]!} k={k} />
        </group>
      ))}
    </LiteContext.Provider>
  );
}
const Fans = memo(FansImpl);

/* ───────────── できごと（かぜ・あめ・とりの かげ・どんぐり） ───────────── */

const streakMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
const rainMat = new THREE.MeshBasicMaterial({ color: '#cfe6f5', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
const shadowMat = new THREE.MeshBasicMaterial({ color: '#1d2a1a', transparent: true, opacity: 0, depthWrite: false });
const heartMat = new THREE.MeshBasicMaterial({ color: '#ff7aa2', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
const discGeo = new THREE.CircleGeometry(1, 32);
const WIND_N = 22;
const RAIN_N = 110;

/**
 * 見えない 間も visible の まま 不透明度 0 に する（SceneWarmup の 用意は 見えて いる ものだけ）
 */
function Happenings() {
  const wind = useRef<THREE.InstancedMesh>(null);
  const rain = useRef<THREE.InstancedMesh>(null);
  const bird = useRef<THREE.Mesh>(null);
  const acorn = useRef<THREE.Group>(null);
  const nut = useMemo(() => mat('#b5835a', { roughness: 0.45, clearcoat: 0.6 }), []);
  const cap = useMemo(() => mat('#7a5a3a', { roughness: 0.9, bumpMap: grainBump(9, 32), bumpScale: 2 }), []);
  const seeds = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: RAIN_N }, () => [r(), r(), r()] as const);
  }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  const level = useRef({ wind: 0, rain: 0 });
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const st = useRace.getState();
    const h = st.state?.active ?? null;
    const t = state.clock.elapsedTime;
    const fx = stage.focusX;
    const lv = level.current;
    lv.wind = THREE.MathUtils.damp(lv.wind, h?.kind === 'wind' ? 1 : 0, 4, dt);
    lv.rain = THREE.MathUtils.damp(lv.rain, h?.kind === 'rain' ? 1 : 0, 3, dt);
    streakMat.opacity = lv.wind * 0.55;
    rainMat.opacity = lv.rain * 0.6;
    if (wind.current) {
      for (let k = 0; k < WIND_N; k++) {
        const s = seeds[k]!;
        const u = (s[0] + t * (0.5 + s[1] * 0.3)) % 1;
        p.set(fx + 6 - u * 12, 0.25 + s[1] * 1.6, -1.6 + s[2] * 3.6);
        wind.current.setMatrixAt(k, m.compose(p, q.identity(), sc.set(0.5 + s[2] * 0.6, 0.012, 0.012)));
      }
      wind.current.instanceMatrix.needsUpdate = true;
    }
    if (rain.current) {
      for (let k = 0; k < RAIN_N; k++) {
        const s = seeds[k]!;
        const u = (s[1] + t * (1.3 + s[2] * 0.4)) % 1;
        p.set(fx - 5 + s[0] * 10, 3.2 - u * 3.2, -2 + s[2] * 4.5);
        rain.current.setMatrixAt(k, m.compose(p, q.identity(), sc.set(0.008, 0.2, 0.008)));
      }
      rain.current.instanceMatrix.needsUpdate = true;
    }
    // とりの かげ：奥から 手前へ さっと とおる
    if (bird.current) {
      if (h?.kind === 'bird') {
        const u = 1 - h.left / HAPPENINGS.bird.seconds;
        bird.current.position.set(fx + 1 - u * 2, 0.05, -5 + u * 10);
        const flap = 1 + Math.sin(t * 8) * 0.15;
        bird.current.scale.set(1.6 * flap, 0.7, 1);
        shadowMat.opacity = Math.min(0.42, Math.sin(u * Math.PI) * 0.8);
      } else shadowMat.opacity = 0;
    }
    // どんぐり：奥から ころがって きて、びっくり させた あと 手前へ
    if (acorn.current) {
      const c = st.course;
      if (h?.kind === 'acorn' && h.target !== null && c) {
        const u = 1 - h.left / HAPPENINGS.acorn.seconds;
        const tz = LANE_Z[h.target]!;
        const x = stage.pos[h.target]!.x + 0.42;
        const z = u < 0.3 ? THREE.MathUtils.lerp(-2.4, tz, u / 0.3) : u < 0.75 ? tz : THREE.MathUtils.lerp(tz, 2.6, (u - 0.75) / 0.25);
        acorn.current.position.set(x, groundAt(c, x - startX(c)) + 0.09, z);
        acorn.current.rotation.x += dt * (u < 0.3 || u >= 0.75 ? 9 : 0);
        acorn.current.scale.setScalar(1);
      } else acorn.current.scale.setScalar(1e-4);
    }
  });
  return (
    <>
      <instancedMesh ref={wind} args={[GEO.box(), streakMat, WIND_N]} frustumCulled={false} />
      <instancedMesh ref={rain} args={[GEO.box(), rainMat, RAIN_N]} frustumCulled={false} />
      <mesh ref={bird} geometry={discGeo} material={shadowMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, -5]} />
      <group ref={acorn} scale={1e-4}>
        <mesh geometry={GEO.sphere()} material={nut} scale={[0.07, 0.07, 0.09]} castShadow />
        <mesh geometry={GEO.sphere()} material={cap} position={[0, 0, -0.06]} scale={[0.075, 0.075, 0.045]} />
      </group>
      {/* 応援の ハート用（シェーダを 先に 用意する） */}
      <mesh geometry={discGeo} material={heartMat} scale={1e-4} />
    </>
  );
}

/* ───────────── カメラ（演出の 監督） ───────────── */

/** 太陽の 影は せまい はんいにしか 落ちないので、見て いる 所に ついていかせる（画面を はなれたら もどす） */
function useSunFollow(): () => THREE.DirectionalLight | null {
  const scene = useThree((s) => s.scene);
  // 見つけた 太陽と、もとの 位置（画面を はなれたら もどす）。WebGL の 作りなおしで ライトが かわったら さがしなおす
  const found = useRef<{ sun: THREE.DirectionalLight; pos: THREE.Vector3; tgt: THREE.Vector3 } | null>(null);
  useEffect(
    () => () => {
      const f = found.current;
      if (!f) return;
      f.sun.position.copy(f.pos);
      f.sun.target.position.copy(f.tgt);
      f.sun.target.updateMatrixWorld();
    },
    [],
  );
  return () => {
    if (found.current?.sun.parent) return found.current.sun;
    let sun: THREE.DirectionalLight | null = null;
    scene.traverse((o) => {
      if (!sun && (o as THREE.DirectionalLight).isDirectionalLight) sun = o as THREE.DirectionalLight;
    });
    const s = sun as THREE.DirectionalLight | null;
    found.current = s ? { sun: s, pos: s.position.clone(), tgt: s.target.position.clone() } : null;
    return s;
  };
}

/** よーい の 間に カメラが すこし 寄る */
const READY_PUSH = -0.6;

function Director() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const sunOf = useSunFollow();
  const pos = useRef(new THREE.Vector3());
  const tgt = useRef(new THREE.Vector3());
  const goalP = useMemo(() => new THREE.Vector3(), []);
  const goalT = useMemo(() => new THREE.Vector3(), []);
  const first = useRef(true);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const st = useRace.getState();
    const c = st.course;
    if (!c) return;
    const s = st.state;
    const fit = fitFactor(size.width / Math.max(1, size.height));
    const x0 = startX(c);
    const gx = x0 + c.length;
    // 縦長の 画面でも 4 つの レーンが 入る きょり（遠すぎると 虫が 小さい）
    const zd = 4.3 + (fit - 1) * 2.4;
    let speed = 2.5;
    let focus = x0;
    if (!s || s.ready > 0) {
      // スタートに ならんだ 4 ひきを ななめ 前から。下に えらぶ 札が 出るので 下を 見て、虫を 画面の 上の ほうに
      const push = s ? (READY_PUSH * (READY_SECONDS - s.ready)) / READY_SECONDS : 0;
      goalT.set(x0 + 0.1, s ? 0 : -0.45, 0);
      goalP.set(x0 + 2.4 + push, 1.5, zd * 0.72);
      focus = x0 + 1;
    } else if (!s.done) {
      const order = standings(s);
      const lead = s.runners[order[0]!]!;
      const avg = s.runners.reduce((a, r) => a + r.d, 0) / s.runners.length;
      focus = x0 + lead.d * 0.55 + avg * 0.45;
      const h = s.active;
      if (h?.kind === 'acorn' && h.target !== null) focus = x0 + s.runners[h.target]!.d;
      // ゴール前は ゴールの 線を 画面に 入れて まつ
      if (c.length - lead.d < 3 || s.order.length > 0) focus = gx - 0.9;
      goalT.set(focus + 0.6, 0.1, -0.1);
      goalP.set(focus - 1.1, 1.9 + (h?.kind === 'bird' ? 0.5 : 0), zd);
      speed = 3;
    } else {
      // 1 ばんの 子に 寄って ゆっくり 回る（下に 結果の 札が 出るので 下を 見て、虫を 画面の 上の ほうに）
      const p = stage.pos[s.order[0]!]!;
      stage.since += dt;
      const a = stage.since * 0.35 - 0.4;
      goalT.set(p.x, -0.4, p.z);
      goalP.set(p.x + Math.sin(a) * zd * 0.5, 1.2, p.z + Math.cos(a) * zd * 0.5);
      focus = p.x;
      speed = 2;
    }
    stage.focusX = focus;
    if (first.current) {
      first.current = false;
      pos.current.copy(goalP);
      tgt.current.copy(goalT);
    }
    pos.current.x = THREE.MathUtils.damp(pos.current.x, goalP.x, speed, dt);
    pos.current.y = THREE.MathUtils.damp(pos.current.y, goalP.y, speed, dt);
    pos.current.z = THREE.MathUtils.damp(pos.current.z, goalP.z, speed, dt);
    tgt.current.x = THREE.MathUtils.damp(tgt.current.x, goalT.x, speed, dt);
    tgt.current.y = THREE.MathUtils.damp(tgt.current.y, goalT.y, speed, dt);
    tgt.current.z = THREE.MathUtils.damp(tgt.current.z, goalT.z, speed, dt);
    camera.position.copy(pos.current);
    camera.lookAt(tgt.current);
    stage.cheer = Math.max(0, stage.cheer - dt);
    const sun = sunOf();
    if (sun) {
      sun.position.set(tgt.current.x + 4, 9, 6);
      sun.target.position.set(tgt.current.x, 0, 0);
      sun.target.updateMatrixWorld();
    }
  });
  return null;
}
/* ───────────── 画面 ───────────── */

/** レースの できごとを 音・つぶ・応援に する */
function useRaceFx() {
  useEffect(() => {
    const timers: number[] = [];
    const off = raceFx.on((e: RaceFx) => {
      const st = useRace.getState();
      const s = st.state;
      const c = st.course;
      if (!s || !c) return;
      const gx = startX(c) + c.length;
      switch (e.type) {
        case 'go':
          stage.cheer = 1;
          audio.play('cheer');
          for (const p of stage.pos) emitParticles('dust', [p.x, 0.05, p.z], 4);
          break;
        case 'happening':
          if (e.kind === 'wind') {
            audio.play('gust');
            emitParticles('leaf', [stage.focusX + 2, 1.2, 0], 14);
          } else if (e.kind === 'rain') audio.play('drip');
          else if (e.kind === 'bird') audio.play('hawk');
          else audio.play('bounce');
          break;
        case 'nectar':
          audio.play('sparkle');
          break;
        case 'lead':
          stage.cheer = 1;
          audio.play('cheer');
          break;
        case 'finish':
          if (e.place === 1) {
            audio.play('taiko');
            audio.play('cheer');
            stage.cheer = 1;
            stage.since = 0;
            emitParticles('confetti', [gx, 1.6, 0], 60);
            timers.push(window.setTimeout(() => emitParticles('confetti', [gx, 1.8, 0.4], 50), 600));
          } else audio.play('pop');
          break;
        case 'end':
          timers.push(window.setTimeout(() => audio.play('grow'), 300));
          break;
        case 'cheer': {
          // 応援：予想した 子の 上に ハート、おきゃくさんが ぴょん（はやさは かわらない）
          const p = stage.pos[s.guess]!;
          emitParticles('heart', [p.x, p.y + 0.7, p.z], e.n % 10 === 0 ? 10 : 2);
          if (e.n % 10 === 0) emitParticles('sparkle', [p.x, p.y + 0.4, p.z], 14);
          if (e.n % 4 === 0) stage.cheer = 1;
          audio.play(e.n % 10 === 0 ? 'cheer' : 'pop');
          break;
        }
      }
    });
    return () => {
      off();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);
}

/** よーい どん の ふえ（どん に あわせて 長く ふく） */
function StartWhistle() {
  const blown = useRef(false);
  useFrame(() => {
    const s = useRace.getState().state;
    if (!s || s.ready <= 0) {
      blown.current = false;
      return;
    }
    // ぴっ・ぴっ・ぴーっ の さいごの 長い 音が「どん」に かさなる ように
    if (!blown.current && s.ready <= 1.05) {
      blown.current = true;
      audio.play('whistle');
    }
  });
  return null;
}

export function RaceScene() {
  const field = useRace((r) => r.field);
  const course = useRace((r) => r.course);
  const step = useRace((r) => r.step);
  useFrame((_, dt) => step(Math.min(dt, 0.05)));
  useRaceFx();
  // 画面ごとに 演出の 値を もどす
  useMemo(() => {
    stage.cheer = 0;
    stage.since = 0;
  }, []);
  const racing = field ? field.map(refKey).join('|') : '';
  return (
    <group>
      <Director />
      <StartWhistle />
      <Happenings />
      {course ? <CourseView course={course} /> : null}
      {course ? <Fans course={course} racing={racing} /> : null}
      {field?.map((r, i) => <Racer key={`${refKey(r)}-${i}`} racer={r} i={i} />)}
    </group>
  );
}
