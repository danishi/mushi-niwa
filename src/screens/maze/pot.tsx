import { useMemo } from 'react';
import * as THREE from 'three';
import { GEO, mat, sharedGeo } from '../../three/materials';
import { grainBump } from '../../three/textures';

/**
 * 横に たおれた 素焼きの 植木鉢（中は からっぽ）。ダンゴムシの すみか。
 * めいろの ゴールと、にわの 入口（`PotPortalModel`）で つかう。
 * 原点は 鉢の まん中、口は +Y。半径 1・高さ 1（`GEO.pot` と 同じ 寸法）
 */
export function emptyPotGeo() {
  return sharedGeo('emptyPot', () => {
    const pts = [
      [0, -0.5],
      [0.7, -0.5],
      [0.74, -0.47],
      [0.93, 0.3],
      [1.02, 0.31],
      [1.03, 0.47],
      [1, 0.5],
      [0.9, 0.5],
      [0.86, 0.4],
      [0.66, -0.38],
      [0, -0.38],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 36);
  });
}

export function potMaterial() {
  return mat('#c46a3c', { roughness: 0.85, bumpMap: grainBump(41, 48), bumpScale: 2, side: THREE.DoubleSide });
}

/** 口の 向き（よこの 単位ベクトル）へ むけて 地面に ねかせた 植木鉢。size は 口の 直径 */
export function TippedPot({ dir, size, length = 1 }: { dir: [number, number]; size: number; length?: number }) {
  const material = useMemo(potMaterial, []);
  const soil = useMemo(() => mat('#4d3a2b', { roughness: 1 }), []);
  const s = size / 2.06;
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0], 0, dir[1]).normalize()), [dir[0], dir[1]]);
  return (
    <group>
      <group quaternion={q} position={[0, s * 0.92, 0]}>
        {/* 口の がわが 大きいので、すこし 口を 下げて 地面に すわらせる */}
        <group rotation={[0, 0, 0]} scale={[s, s * length, s]}>
          <mesh geometry={emptyPotGeo()} material={material} castShadow receiveShadow />
        </group>
      </group>
      {/* 鉢の 中の 暗い 土（奥が 見えすぎない） */}
      <mesh geometry={GEO.sphere()} material={soil} position={[-dir[0] * s * 0.2 * length, s * 0.12, -dir[1] * s * 0.2 * length]} scale={[s * 0.75, s * 0.12, s * 0.75]} />
    </group>
  );
}
