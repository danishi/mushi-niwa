import { useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { audio } from '../../audio/audio';
import { newAnim } from '../../creatures/anim';
import { Dangomushi } from '../../creatures/soil';
import { BALL_R, cellCenter, exits, hintPath, WALL_HALF, type Hazard, type Maze } from '../../sim/maze';
import { CURL_SECONDS, mazeFx, mazeRun, useMaze } from '../../state/maze';
import { readTilt } from '../../state/tilt';
import type { CameraShot } from '../../three/CameraRig';
import { bladeGeometry, leafGeometry, Scatter } from '../../three/Diorama';
import { emitParticles } from '../../three/Particles';
import { useTier } from '../../three/QualityManager';
import { GEO, mat } from '../../three/materials';
import { barkNormal, barkTexture, grainBump, grassTexture, leafTexture, paint, soilTexture, woodTexture } from '../../three/textures';
import { TippedPot } from './pot';

/**
 * ダンゴムシ コロコロめいろ（ユーザー要望）。木の わくの 中に 土の めいろ。かべは 小枝。
 * まるまった ダンゴムシ（`Dangomushi` の `anim.spray = 1`）を 盤の かたむきで ころがし、横に たおれた 植木鉢（すみか）まで はこぶ。
 * - 盤は かたむきに あわせて すこし かたむく（手ごたえ）。物理は `src/sim/maze.ts`、玉の 位置は `mazeRun`。
 * - あなに おちると すいこまれて きえ、みずたまりでは ぷかぷか うかんでから、スタートに ぽんと もどる（罰なし）。
 * - ゴールでは まるまりを といて、歩いて 植木鉢に もぐる。
 * カメラは この画面が 自分で うごかす（`Director`。めいろの 大きさと 下の ボタンの 高さに あわせる）。
 */
export const mazeShot = (): CameraShot => ({ position: [0, 4.6, 2.4], target: [0, 0, 0.2], fov: 40 });

/** 部屋 1 つの 大きさ（ワールド単位） */
export const CELL = 0.36;
/** 土の 面の 高さ */
const FLOOR_Y = 0.07;
const WALL_H = 0.13;
/** 玉の 半径（ワールド単位） */
const RW = BALL_R * CELL;
/** カメラの 見おろす 角度（真上から） */
const PITCH = 0.5;

/** HUD が 下・右に 出す ボタンの 大きさ（px）。HUD が 書き、カメラが よける */
export const mazeView = { top: 84, bottom: 220, right: 0 };

const wx = (m: Maze, x: number) => (x - m.w / 2) * CELL;
const wz = (m: Maze, y: number) => (y - m.h / 2) * CELL;

/** 演出の 共有値（毎フレーム 変わるので React state に 入れない） */
const stage = {
  /** 盤の 見た目の かたむき */
  tx: 0,
  ty: 0,
};

/* ───────────── テクスチャ ───────────── */

/** あなの 暗い まる（ふちは 土に とける） */
function holeTexture() {
  return paint('maze-hole', 128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(8,5,3,1)');
    r.addColorStop(0.55, 'rgba(22,14,8,1)');
    r.addColorStop(0.78, 'rgba(60,42,28,0.9)');
    r.addColorStop(1, 'rgba(90,66,46,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
}

/** みずたまりの ふち（すこし いびつな まる。白い ところが 水） */
function puddleAlpha() {
  return paint('maze-puddle', 128, (g, s) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, s, s);
    const n = 48;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 0.42 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 5 + 2);
      const x = s / 2 + Math.cos(a) * s * k;
      const y = s / 2 + Math.sin(a) * s * k;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillStyle = '#fff';
    g.filter = 'blur(2px)';
    g.fill();
  });
}

/** スタートの 目じるし（うすい わっか） */
function startTexture() {
  return paint('maze-start', 128, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,250,235,0.85)';
    g.lineWidth = 7;
    g.setLineDash([12, 9]);
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.4, 0, Math.PI * 2);
    g.stroke();
  });
}

/* ───────────── まわりの 原っぱ ───────────── */

const GRASS = ['#5f8f2f', '#6e9c36', '#7aa83e', '#557f29', '#8bb04a'];
const LEAVES = ['#b07a3e', '#c48a48', '#8f6a3a', '#a8954a'];

const MazeGround = memo(function MazeGround() {
  const tier = useTier();
  const ground = useMemo(() => mat('#ffffff', { map: grassTexture(), roughness: 0.95, bumpMap: grainBump(70, 96), bumpScale: 2 }), []);
  const grassMat = useMemo(() => mat('#ffffff', { roughness: 0.7, side: THREE.DoubleSide }), []);
  const leafMat = useMemo(() => mat('#ffffff', { map: leafTexture('#c0a070'), roughness: 0.8, side: THREE.DoubleSide }), []);
  const blades = tier === 'high' ? 1800 : tier === 'mid' ? 1000 : 450;
  return (
    <group>
      <mesh geometry={GEO.cylinder()} material={ground} scale={[9, 0.3, 9]} position={[0, -0.15, 0]} receiveShadow />
      {/* 盤の 下には 草を はやさない（盤を つきぬけない） */}
      <Scatter key={blades} count={blades} radius={6} innerRadius={2.6} seed={17} geometry={bladeGeometry()} material={grassMat} colors={GRASS} scale={[0.3, 0.6]} y={0} tilt={0.5} />
      <Scatter count={40} radius={5} innerRadius={2.4} seed={19} geometry={leafGeometry()} material={leafMat} colors={LEAVES} scale={[0.25, 0.4]} y={0.004} tilt={0.15} />
    </group>
  );
});

/* ───────────── 盤 ───────────── */

/** かべ（小枝）の 長方形を 1 つの InstancedMesh に */
function Walls({ maze }: { maze: Maze }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => mat('#ffffff', { map: barkTexture(), normalMap: barkNormal(), roughness: 0.85 }), []);
  const rects = useMemo(() => {
    const out: Array<[number, number, number, number]> = [];
    for (let y = 0; y < maze.h; y++) {
      for (let x = 0; x < maze.w; x++) {
        const j = y * maze.w + x;
        if (x < maze.w - 1 && maze.east[j]) out.push([x + 1, y + 0.5, WALL_HALF * 2, 1 + WALL_HALF * 2]);
        if (y < maze.h - 1 && maze.south[j]) out.push([x + 0.5, y + 1, 1 + WALL_HALF * 2, WALL_HALF * 2]);
      }
    }
    return out;
  }, [maze]);
  useEffect(() => {
    const im = ref.current;
    if (!im) return;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    rects.forEach(([cx, cy, sx, sy], i) => {
      // 小枝は 太さに すこし むらを つける
      const h = WALL_H * (0.9 + ((i * 37) % 10) * 0.02);
      m4.compose(new THREE.Vector3(wx(maze, cx), FLOOR_Y + h / 2, wz(maze, cy)), q, new THREE.Vector3(sx * CELL, h, sy * CELL));
      im.setMatrixAt(i, m4);
    });
    im.count = rects.length;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, [rects, maze]);
  return <instancedMesh key={rects.length} ref={ref} args={[GEO.box(), material, Math.max(1, rects.length)]} castShadow receiveShadow />;
}

function HazardView({ maze, hz }: { maze: Maze; hz: Hazard }) {
  const hole = useMemo(() => mat('#ffffff', { map: holeTexture(), roughness: 1, opacity: 0.999, depthWrite: false }), []);
  const water = useMemo(() => mat('#4f86a8', { roughness: 0.06, metalness: 0.2, opacity: 0.88, alphaTest: 0, envMapIntensity: 1.4 }), []);
  const waterShape = useMemo(() => {
    const m = water.clone();
    m.alphaMap = puddleAlpha();
    m.transparent = true;
    return m;
  }, [water]);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: 0, depthWrite: false }), []);
  const r = hz.r * CELL;
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const t = (clock.elapsedTime * 0.6 + hz.x) % 1;
    ring.current.scale.setScalar(r * (0.2 + t * 0.75));
    ringMat.opacity = 0.45 * (1 - t);
  });
  const p: [number, number, number] = [wx(maze, hz.x), FLOOR_Y + 0.003, wz(maze, hz.y)];
  return hz.kind === 'hole' ? (
    <group position={p}>
      <mesh material={hole} rotation={[-Math.PI / 2, 0, 0]} scale={r * 1.25}>
        <circleGeometry args={[1, 32]} />
      </mesh>
      {/* ほった 土の もりあがり */}
      <mesh material={mat('#6e5440', { roughness: 1, bumpMap: grainBump(44, 24), bumpScale: 3 })} rotation={[-Math.PI / 2, 0, 0]} scale={[r * 1.12, r * 1.12, r * 0.5]} position={[0, 0.004, 0]}>
        <torusGeometry args={[1, 0.09, 6, 28]} />
      </mesh>
    </group>
  ) : (
    <group position={p}>
      <mesh material={waterShape} rotation={[-Math.PI / 2, 0, 0]} scale={r * 1.35}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh ref={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <ringGeometry args={[0.92, 1, 32]} />
      </mesh>
    </group>
  );
}

/** ゴール：横に たおれた 植木鉢。口は 行きどまりの 部屋の 出口の 方を むく */
function Goal({ maze }: { maze: Maze }) {
  const out = exits(maze, maze.goal)[0] ?? { x: maze.goal.x, y: maze.goal.y + 1 };
  const dir: [number, number] = [out.x - maze.goal.x, out.y - maze.goal.y];
  const g = cellCenter(maze.goal);
  const leafMat = useMemo(() => mat('#ffffff', { map: leafTexture('#c48a48'), roughness: 0.8, side: THREE.DoubleSide }), []);
  return (
    <group position={[wx(maze, g.x) - dir[0] * CELL * 0.12, FLOOR_Y, wz(maze, g.y) - dir[1] * CELL * 0.12]}>
      <TippedPot dir={dir} size={CELL * 0.86} length={1.5} />
      {/* まわりの 落ち葉（すみかの 目じるし） */}
      {[0.9, 2.4, 4.1].map((a, i) => (
        <mesh key={a} geometry={leafGeometry()} material={leafMat} position={[Math.cos(a) * CELL * 0.36, 0.004 + i * 0.002, Math.sin(a) * CELL * 0.36]} rotation={[-Math.PI / 2 + 0.1, 0, a]} scale={CELL * 0.55} />
      ))}
    </group>
  );
}

function Board({ maze }: { maze: Maze }) {
  const wood = useMemo(() => mat('#ffffff', { map: woodTexture(), roughness: 0.7 }), []);
  const soil = useMemo(() => mat('#ffffff', { map: soilTexture(), roughness: 1, bumpMap: grainBump(43, 64), bumpScale: 2 }), []);
  const start = useMemo(() => mat('#ffffff', { map: startTexture(), roughness: 1, opacity: 0.999, depthWrite: false }), []);
  const W = maze.w * CELL;
  const H = maze.h * CELL;
  const rim = 0.12;
  const s = cellCenter(maze.start);
  return (
    <group>
      {/* 木の わく（底と ふち） */}
      <mesh geometry={GEO.box()} material={wood} position={[0, FLOOR_Y / 2 - 0.01, 0]} scale={[W + rim * 2, FLOOR_Y + 0.02, H + rim * 2]} castShadow receiveShadow />
      {[
        [0, -(H / 2 + rim / 2), W + rim * 2, rim],
        [0, H / 2 + rim / 2, W + rim * 2, rim],
        [-(W / 2 + rim / 2), 0, rim, H],
        [W / 2 + rim / 2, 0, rim, H],
      ].map(([x = 0, z = 0, sx = 1, sz = 1], i) => (
        <mesh key={i} geometry={GEO.box()} material={wood} position={[x, FLOOR_Y + 0.05, z]} scale={[sx, 0.12, sz]} castShadow receiveShadow />
      ))}
      {/* 土の 面 */}
      <mesh material={soil} rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y + 0.001, 0]} receiveShadow>
        <planeGeometry args={[W, H]} />
      </mesh>
      <mesh material={start} rotation={[-Math.PI / 2, 0, 0]} position={[wx(maze, s.x), FLOOR_Y + 0.003, wz(maze, s.y)]} scale={CELL * 0.48}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <Walls maze={maze} />
      {maze.hazards.map((hz, i) => (
        <HazardView key={i} maze={maze} hz={hz} />
      ))}
      <Goal maze={maze} />
    </group>
  );
}

/** ヒント：ゴールまでの 道に ひかる 点（すこしずつ 先へ ながれる） */
function HintTrail({ maze }: { maze: Maze }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.9, depthWrite: false }), []);
  const MAX = 160;
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }), []);
  useFrame(({ clock }) => {
    const im = ref.current;
    const run = mazeRun.current;
    if (!im) return;
    const until = useMaze.getState().hintUntil;
    const left = (until - performance.now()) / 1000;
    if (left <= 0 || !run || run.maze !== maze) {
      im.count = 0;
      return;
    }
    const path = hintPath(run);
    let n = 0;
    for (let i = 0; i < path.length - 1 && n < MAX; i++) {
      const a = cellCenter(path[i]!);
      const b = cellCenter(path[i + 1]!);
      for (let k = 0; k < 3 && n < MAX; k++) {
        const t = k / 3;
        const wave = 0.6 + 0.4 * Math.sin(clock.elapsedTime * 6 - (i * 3 + k) * 0.7);
        tmp.p.set(wx(maze, a.x + (b.x - a.x) * t), FLOOR_Y + 0.012, wz(maze, a.y + (b.y - a.y) * t));
        tmp.s.setScalar(CELL * 0.07 * wave * Math.min(1, left));
        tmp.m.compose(tmp.p, tmp.q, tmp.s);
        im.setMatrixAt(n++, tmp.m);
      }
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[GEO.sphereLo(), material, MAX]} frustumCulled={false} />;
}

/* ───────────── まるまった ダンゴムシ ───────────── */

const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

function Ball({ maze }: { maze: Maze }) {
  const anim = useRef(newAnim());
  const outer = useRef<THREE.Group>(null);
  const sizer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const frames = useRef(0);
  const fit = useRef<{ c: THREE.Vector3; s: number } | null>(null);
  const v = useMemo(
    () => ({
      qRoll: new THREE.Quaternion(),
      qYaw: new THREE.Quaternion(),
      dq: new THREE.Quaternion(),
      axis: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      off: new THREE.Vector3(),
      box: new THREE.Box3(),
      size: new THREE.Vector3(),
      k: 0,
      curlAt: -1,
      popAt: -1,
      walk: 0,
      lx: 0,
      lz: 0,
    }),
    [],
  );
  // スタートの 向き：ゴールの 方（奥）を むいて 待つ
  const yaw0 = useMemo(() => {
    const p = maze.solution[1] ?? maze.goal;
    return Math.atan2(p.x - maze.start.x, p.y - maze.start.y);
  }, [maze]);
  useEffect(() => {
    v.qYaw.setFromAxisAngle(v.up, yaw0);
    v.qRoll.copy(v.qYaw);
    v.k = 0;
    v.walk = 0;
    v.popAt = -1;
    const s = cellCenter(maze.start);
    v.lx = s.x;
    v.lz = s.y;
    return mazeFx.on((e) => {
      if (e.type === 'curl') {
        v.curlAt = performance.now();
        v.qRoll.copy(v.qYaw);
      }
      if (e.type === 'respawn') v.popAt = performance.now();
    });
  }, [maze, yaw0, v]);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const a = anim.current;
    a.t += dt;
    const o = outer.current;
    const sz = sizer.current;
    const inn = inner.current;
    if (!o || !sz || !inn) return;
    // はじめの 数フレームで まるまった 玉の 大きさと 中心を 測る（玉の 中心で ころがす）
    if (!fit.current) {
      a.spray = 1;
      frames.current++;
      if (frames.current < 4) {
        sz.scale.setScalar(1e-4);
        return;
      }
      o.position.set(0, 0, 0);
      o.quaternion.identity();
      sz.scale.setScalar(1);
      inn.position.set(0, 0, 0);
      o.updateWorldMatrix(true, true);
      const parentInv = o.parent ? new THREE.Matrix4().copy(o.parent.matrixWorld).invert() : new THREE.Matrix4();
      v.box.setFromObject(inn, true).applyMatrix4(parentInv);
      v.box.getSize(v.size);
      const c = v.box.getCenter(new THREE.Vector3());
      const d = Math.max(v.size.x, v.size.y, v.size.z) || 0.15;
      fit.current = { c, s: (RW * 2) / d };
    }
    const f = fit.current;
    const run = mazeRun.current;
    const st = useMaze.getState();
    const now = performance.now();
    if (!run || run.maze !== maze) return;
    // まるまり ぐあい
    let target = 0;
    if (st.phase === 'play' || st.phase === 'clear') {
      target = 1;
      if (v.curlAt > 0) target = Math.min(1, (now - v.curlAt) / (CURL_SECONDS * 1000));
      if (run.phase === 'goal') target = run.t < 0.5 ? 1 : 0;
    }
    v.k = run.phase === 'goal' ? THREE.MathUtils.damp(v.k, target, 3, dt) : target;
    const k = smooth(v.k);
    a.spray = k;
    // 位置
    let x = run.x;
    let z = run.y;
    let y = FLOOR_Y + RW;
    let scale = 1;
    if (run.phase === 'fall' && run.hazard) {
      const t = run.t;
      if (run.hazard.kind === 'hole') {
        // すいこまれて ストンと おちる
        y -= Math.max(0, t - 0.15) ** 2 * 1.6;
        scale = Math.max(0, 1 - Math.max(0, t - 0.25) * 1.4);
      } else {
        // みずに うかんで ぷかぷか、ゆっくり しずむ
        y = FLOOR_Y + RW * 0.55 + Math.sin(t * 7) * 0.008 - Math.max(0, t - 0.8) * 0.12;
        scale = Math.max(0, 1 - Math.max(0, t - 0.9) * 1.6);
      }
    } else if (run.phase === 'goal') {
      // ゴールの 部屋の まん中に よってから、ほどいて 植木鉢へ 歩いて もぐる
      const g = cellCenter(maze.goal);
      const out = exits(maze, maze.goal)[0] ?? { x: maze.goal.x, y: maze.goal.y + 1 };
      const dx = -(out.x - maze.goal.x);
      const dz = -(out.y - maze.goal.y);
      const walkT = THREE.MathUtils.clamp((run.t - 1.0) / 1.3, 0, 1);
      v.lx = THREE.MathUtils.damp(v.lx, g.x, 6, dt);
      v.lz = THREE.MathUtils.damp(v.lz, g.y, 6, dt);
      x = v.lx + dx * walkT * 0.22;
      z = v.lz + dz * walkT * 0.22;
      v.qYaw.setFromAxisAngle(v.up, Math.atan2(dx, dz));
      a.walk = walkT > 0 && walkT < 1 ? 1 : THREE.MathUtils.damp(a.walk, 0, 4, dt);
      a.gait += dt * 6 * a.walk;
    }
    if (run.phase !== 'goal') {
      v.lx = x;
      v.lz = z;
      a.walk = 0;
    }
    // もどって きた ときは ぽんと あらわれる
    if (v.popAt > 0) {
      const t = (now - v.popAt) / 350;
      if (t < 1) scale *= 0.3 + 0.7 * Math.sin((t * Math.PI) / 2) + Math.sin(t * Math.PI) * 0.15;
    }
    // ころがる 回転（速さの 向きに 直角な 軸で、すすんだ 距離 / 半径）
    if (run.phase === 'roll' && st.phase === 'play') {
      const vx = run.vx * CELL;
      const vz = run.vy * CELL;
      const sp = Math.hypot(vx, vz);
      if (sp > 1e-4) {
        v.axis.set(vz, 0, -vx).normalize();
        v.dq.setFromAxisAngle(v.axis, (sp * dt) / RW);
        v.qRoll.premultiply(v.dq);
      }
    }
    o.quaternion.slerpQuaternions(v.qYaw, v.qRoll, k);
    o.position.set(wx(maze, x), y, wz(maze, z));
    sz.scale.setScalar(f.s * scale);
    // ひらいた ときは 足が 地面に つく よう、まるまった ときは 玉の 中心で まわる よう
    v.off.set(-f.c.x * k, -f.c.y * k + (-RW / f.s) * (1 - k), -f.c.z * k);
    inn.position.copy(v.off);
  });
  return (
    <group ref={outer}>
      <group ref={sizer} scale={1e-4}>
        <group ref={inner}>
          <Dangomushi anim={anim} />
        </group>
      </group>
    </group>
  );
}

/* ───────────── 演出 ───────────── */

function useMazeFx(maze: Maze | null) {
  useEffect(() => {
    let lastKnock = 0;
    return mazeFx.on((e) => {
      const run = mazeRun.current;
      if (!maze || !run) return;
      const at = (x: number, y: number, up = 0.05): [number, number, number] => [wx(maze, x), FLOOR_Y + up, wz(maze, y)];
      switch (e.type) {
        case 'curl':
          audio.play('pop');
          break;
        case 'bump': {
          const now = performance.now();
          if (now - lastKnock > 90) {
            lastKnock = now;
            audio.play('knock');
          }
          if (e.speed > 1.6) emitParticles('dust', at(run.x, run.y), 3);
          break;
        }
        case 'fall':
          if (e.kind === 'hole') {
            audio.play('plop');
            emitParticles('dust', at(run.fallFrom.x, run.fallFrom.y), 10);
          } else {
            audio.play('splash');
            emitParticles('mist', at(run.fallFrom.x, run.fallFrom.y, 0.1), 16);
          }
          break;
        case 'respawn':
          audio.play('pop');
          emitParticles('sparkle', at(run.x, run.y, 0.12), 10);
          break;
        case 'goal': {
          audio.play('grow');
          const g = cellCenter(maze.goal);
          emitParticles('confetti', at(g.x, g.y, 0.3), 40);
          emitParticles('leaf', at(g.x, g.y, 0.1), 12);
          break;
        }
      }
    });
  }, [maze]);
}

/** 盤の かたむきの 見た目（物理は 盤の 上の 座標で 計算するので、見た目だけ） */
function Tilter({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const st = useMaze.getState();
    const run = mazeRun.current;
    const live = st.phase === 'play' && run?.phase === 'roll';
    const t = live ? readTilt() : { x: 0, y: 0 };
    stage.tx = THREE.MathUtils.damp(stage.tx, t.x, 8, dt);
    stage.ty = THREE.MathUtils.damp(stage.ty, t.y, 8, dt);
    if (ref.current) {
      ref.current.rotation.x = stage.ty * 0.07;
      ref.current.rotation.z = -stage.tx * 0.07;
    }
  });
  return <group ref={ref}>{children}</group>;
}

/**
 * カメラ：めいろ 全体が 上の 段と 下（横長では 右）の ボタンの 間に おさまる よう。
 * よける ぶんは レンズを ずらして（`setViewOffset`）動かす（カメラごと ずらすと 盤が ななめに ゆがむ）。
 */
function Director() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const goalP = useMemo(() => new THREE.Vector3(), []);
  const shift = useRef({ x: 0, y: 0 });
  const first = useRef(true);
  useEffect(
    () => () => {
      // ほかの 画面に レンズの ずれを のこさない
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    [camera],
  );
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const m = useMaze.getState().maze;
    if (!m) return;
    const W = m.w * CELL + 0.34;
    const H = m.h * CELL + 0.34;
    const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const aspect = size.width / Math.max(1, size.height);
    const fy = Math.max(0.3, (size.height - mazeView.top - mazeView.bottom) / size.height);
    const fx = Math.max(0.3, (size.width - mazeView.right - 12) / size.width);
    // 手前に かたむけて 見るので 奥行きは cos ぶん ちぢむ（遠近の ぶん すこし よゆう）
    const dist = Math.max((H * Math.cos(PITCH) * 1.12) / (2 * fy * vt), (W * 1.08) / (2 * fx * vt * aspect));
    goalP.set(0, Math.cos(PITCH) * dist, Math.sin(PITCH) * dist);
    const gx = mazeView.right / 2;
    const gy = (mazeView.bottom - mazeView.top) / 2;
    if (first.current) {
      first.current = false;
      pos.copy(goalP);
      shift.current = { x: gx, y: gy };
    }
    pos.x = THREE.MathUtils.damp(pos.x, goalP.x, 3, dt);
    pos.y = THREE.MathUtils.damp(pos.y, goalP.y, 3, dt);
    pos.z = THREE.MathUtils.damp(pos.z, goalP.z, 3, dt);
    shift.current.x = THREE.MathUtils.damp(shift.current.x, gx, 4, dt);
    shift.current.y = THREE.MathUtils.damp(shift.current.y, gy, 4, dt);
    camera.position.copy(pos);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(size.width, size.height, shift.current.x, shift.current.y, size.width, size.height);
    camera.updateProjectionMatrix();
  });
  return null;
}

function Stepper() {
  useFrame((_, dt) => useMaze.getState().step(Math.min(dt, 0.05)));
  return null;
}

export function MazeScene() {
  const maze = useMaze((s) => s.maze);
  const round = useMaze((s) => s.round);
  // にわの 入口から 来た ときは もう 用意して ある（3D の 用意に 間に あわせる）
  useMemo(() => {
    if (!useMaze.getState().maze) useMaze.getState().setup();
  }, []);
  useMazeFx(maze);
  return (
    <group>
      <Director />
      <Stepper />
      <MazeGround />
      {maze ? (
        <Tilter key={round}>
          <Board maze={maze} />
          <HintTrail maze={maze} />
          <Ball maze={maze} />
        </Tilter>
      ) : null}
    </group>
  );
}
