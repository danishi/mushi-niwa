import { useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, type ComponentType } from 'react';
import * as THREE from 'three';
import { audio } from '../../audio/audio';
import { newAnim, type CreatureAnim } from '../../creatures/anim';
import { LiteContext, SoloContext } from '../../creatures/parts';
import { MODELS } from '../../creatures/registry';
import { VISITOR_MODELS } from '../../creatures/visitors';
import { HAPPENINGS, VENUE_ORDER, type Terrain } from '../../data/race';
import { SPECIES } from '../../data/species';
import { VISITORS, type VisitorId } from '../../data/visitors';
import { groundAt, READY_SECONDS, refKey, segmentAt, standings, traitsOf, type Course, type RacerRef, type RaceState } from '../../sim/race';
import { skyLook } from '../../state/env';
import { raceFx, useRace, type RaceFx } from '../../state/race';
import { fitFactor, type CameraShot } from '../../three/CameraRig';
import { rng } from '../../three/Diorama';
import { Fit } from '../../three/Fit';
import { emitParticles } from '../../three/Particles';
import { useTier } from '../../three/QualityManager';
import { GEO, mat } from '../../three/materials';
import { barkNormal, barkTexture, grainBump } from '../../three/textures';
import { speak } from '../../text/speech';
import { GROUND_HALF, GROUND_PAD, paintCourse, STREAM_HALF, TRACK_HALF } from './ground';
import { LANE_COLORS, racerKana } from './racers';
import { PROP_TERRAINS, Stream, STREAM_WATER, TerrainProps, VENUE_LOOK, VenueScenery, WarmContext } from './scenery';

/** 用意の ための 水の 形（1 画素） */
const WARM_PUDDLE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
})();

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

/** まわりの 地面（小川の ところは あける） */
function FieldPiece({ from, to, back, tile, material }: { from: number; to: number; back: number; tile: number; material: THREE.Material }) {
  const depth = FIELD_FRONT - back;
  const geo = useMemo(() => {
    const w = to - from;
    const g = new THREE.PlaneGeometry(w, depth);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    // もようの 位置を ワールドで そろえる（きれめで もようが ずれない）
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (from + uv.getX(i) * w) / tile, (uv.getY(i) * depth) / tile);
    return g;
  }, [from, to, depth, tile]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={material} position={[(from + to) / 2, 0, (FIELD_FRONT + back) / 2]} receiveShadow />;
}

const FIELD_FRONT = 11;

const WARM_AT: [number, number, number] = [0, -40, 0];

function CourseImpl({ course }: { course: Course }) {
  const tier = useTier();
  const x0 = startX(course);
  const L = course.length;
  const W = L + 40;
  // 「もういちど」の たびに 描くので 画素は ひかえめ（細かさは 法線と 小物で 出す）
  const ppu = tier === 'high' ? 48 : tier === 'mid' ? 36 : 28;
  const tex = useMemo(() => paintCourse(course, ppu), [course, ppu]);
  useEffect(() => () => tex.dispose(), [tex]);
  const groundMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: tex.map, alphaMap: tex.alpha, alphaTest: 0.5, normalMap: tex.normal, normalScale: new THREE.Vector2(1, 1), roughnessMap: tex.rough, roughness: 1 }),
    [tex],
  );
  useEffect(() => () => groundMat.dispose(), [groundMat]);
  const track = useMemo(() => {
    const g = new THREE.PlaneGeometry(L + GROUND_PAD * 2, GROUND_HALF * 2);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [L]);
  useEffect(() => () => track.dispose(), [track]);
  const look = VENUE_LOOK[course.venue];
  const field = useMemo(() => look.field(), [look]);
  const streams = useMemo(() => course.segments.filter((s) => s.terrain === 'log').map((s) => x0 + (s.from + s.to) / 2), [course, x0]);
  const pieces = useMemo(() => {
    const out: Array<[number, number]> = [];
    let at = x0 + L / 2 - W / 2;
    for (const sx of streams) {
      out.push([at, sx - STREAM_HALF]);
      at = sx + STREAM_HALF;
    }
    out.push([at, x0 + L / 2 + W / 2]);
    return out;
  }, [streams, x0, L, W]);
  const absent = PROP_TERRAINS.filter((t) => !course.segments.some((s) => s.terrain === t));
  return (
    <group>
      {pieces.map(([a, b]) => (
        <FieldPiece key={`${a}:${b}`} from={a} to={b} back={look.back} tile={look.tile} material={field} />
      ))}
      <mesh geometry={track} material={groundMat} position={[x0 + L / 2, 0.006, 0]} receiveShadow />
      {course.segments.map((s, k) => (
        <group key={`${k}-${s.terrain}`} position={[x0 + (s.from + s.to) / 2, 0, 0]}>
          <TerrainProps terrain={s.terrain} seed={31 + k * 13} puddle={tex.puddles.get(k)} />
        </group>
      ))}
      {streams.map((x) => (
        <Stream key={x} x={x} depth={FIELD_FRONT - look.back} z0={(FIELD_FRONT + look.back) / 2} />
      ))}
      <VenueScenery venue={course.venue} course={course} x0={x0} streams={streams} />
      {/* この コースに ない 地形・会場も 地面の ずっと 下に 1 こずつ 置いて おく（画面の 用意で シェーダを 作り、
          「もういちど」で コースや 会場が かわった 瞬間に 固まらない） */}
      <WarmContext.Provider value={true}>
        <group position={WARM_AT} scale={0.01}>
          {absent.map((t) => (
            <TerrainProps key={t} terrain={t} seed={1} puddle={t === 'water' ? WARM_PUDDLE : undefined} />
          ))}
          {streams.length ? null : <Stream x={0} depth={4} z0={0} />}
          {VENUE_ORDER.filter((v) => v !== course.venue).map((v) => (
            <group key={v}>
              <VenueScenery venue={v} course={course} x0={x0} streams={[]} />
              <mesh geometry={GEO.box()} material={VENUE_LOOK[v].field()} />
            </group>
          ))}
        </group>
      </WarmContext.Provider>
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
  const local = useRef({ hop: 0, terrain: 'path' as Terrain, y: 0, wasSipping: false, inStream: false });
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
    const seg = segmentAt(c, Math.min(d, c.length - 0.01));
    const terrain = seg.terrain;
    const inStream = terrain === 'log' && Math.abs(d - (seg.from + seg.to) / 2) < STREAM_HALF - 0.1;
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
      else if (terrain === 'mud' && traits.style !== 'fly') emitParticles('dust', at, 6);
      else if (terrain === 'leaves' && traits.style !== 'fly') emitParticles('leaf', at, 5);
    }
    // 小川に とびこむ・おちばを ける
    if (inStream !== l.inStream && s && s.ready <= 0) {
      l.inStream = inStream;
      if (inStream && traits.style === 'swim') {
        emitParticles('mist', [x, STREAM_WATER + 0.05, LANE_Z[i]!], 10);
        audio.play('splash');
      }
    }
    if (r && r.sipping > 0 && !l.wasSipping) emitParticles('pollen', [x, 0.55, LANE_Z[i]!], 10);
    l.wasSipping = !!r && r.sipping > 0;
    // 高さ：とぶ子は 浮く、はねる子は 山なりに、およぐ子は 水に しずむ
    let y = ground;
    const moving = v > 0.05 && !frozen;
    if (terrain === 'leaves' && moving && traits.style !== 'fly' && Math.random() < dt * 1.5) emitParticles('leaf', [x, ground + 0.05, LANE_Z[i]!], 1);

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
      // まるたばしの 下の 小川は およぐ（丸太の 上を 歩かない）
      if (traits.style === 'swim' && inStream) y = STREAM_WATER - 0.015;
      // どろんこは すこし しずみ、いしころは でこぼこで ゆれる
      if (terrain === 'mud' && traits.style === 'walk') y = ground - 0.012;
      if (terrain === 'rocks' && moving && traits.style !== 'hop') y = ground + Math.abs(Math.sin(a.gait * 0.35 + i)) * 0.025;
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
    // 小川を およぐ 子は 丸太の 下に かくれない よう、丸太の 手前を およぐ
    g.position.set(x, l.y, LANE_Z[i]! + gust * 0.15 + (traits.style === 'swim' && inStream ? 0.17 : 0));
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
      const o = VENUE_LOOK[c.venue].sun;
      sun.position.set(tgt.current.x + o[0], o[1], o[2]);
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
  // 会場の 空と 光（画面を はなれたら ふだんに もどす）
  const venue = course?.venue;
  useEffect(() => {
    skyLook.look = venue ? VENUE_LOOK[venue].sky : null;
  }, [venue]);
  useEffect(
    () => () => {
      skyLook.look = null;
    },
    [],
  );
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
