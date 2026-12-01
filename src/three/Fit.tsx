import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';

/**
 * 中の 体の 大きさを 測って、体長（ワールド単位）が はんいに おさまるよう 大きさを そろえる。
 * はじめの 数フレームは 測るのを 待つ（幼虫の 節・`Leg` の あしは useFrame で 位置が 決まる）。
 * - ふだんは 測りおわるまで かくす。
 * - `warm`: かくさずに とても 小さく して おく（画面の 用意 `SceneWarmup` は 見えて いる ものしか シェーダを 用意しないので、
 *   画面を ひらいた ときから いる 子は こちら。かくすと 測りおわった 瞬間に シェーダを 作って 固まる）。
 */
export function Fit({ range, warm = false, children }: { range: [number, number]; warm?: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const frames = useRef(0);
  const box = useMemo(() => new THREE.Box3(), []);
  const size = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const g = ref.current;
    if (!g || frames.current > 3) return;
    frames.current++;
    if (frames.current < 3) {
      if (warm) g.scale.setScalar(1e-4);
      else g.visible = false;
      return;
    }
    g.scale.setScalar(1);
    g.parent?.updateWorldMatrix(true, false);
    g.updateWorldMatrix(false, true);
    g.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).boundingBox = null;
    });
    box.setFromObject(g, true);
    box.getSize(size);
    // 向きは まだ 決まって いない ことが あるので、いちばん 長い 辺を 体長と みる（ワールド単位）
    const len = Math.max(size.x, size.y, size.z);
    let k = 1;
    if (len > range[1]) k = range[1] / len;
    else if (len > 0 && len < range[0]) k = range[0] / len;
    g.scale.setScalar(k);
    g.visible = true;
  });
  return (
    <group ref={ref} visible={warm} scale={warm ? 1e-4 : 1}>
      {children}
    </group>
  );
}
