import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * ぽんと 出て しばらくで 消える ことば（カウントダウン・できごと・実況）の 置き場所。
 *
 * iOS では、アニメーションで 出した 要素を 消したあとも その 絵が 画面に 残りつづける ことが あった
 * （3D の Canvas の 上。fill-mode を backwards に しても 直らなかった。むしレース）。
 * 合成レイヤーを 持つ 要素を 作っては 消す のを やめ、この わくは 画面に いる あいだ ずっと
 * 置いておく（`will-change` で 自分の レイヤーを 持ちつづける）。出す・消すは 中身の 入れかえだけで、
 * 出る ときの 動きも この わくに Web Animations で かける。中身には CSS の アニメーションを かけない。
 */
export function PopSlot({ show, popKey, children }: { show: boolean; popKey: string | number; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!show || !el || typeof el.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const a = el.animate(
      [
        { transform: 'scale(0.3)', opacity: 0 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 450, easing: 'cubic-bezier(0.2, 1.6, 0.4, 1)' },
    );
    return () => a.cancel();
  }, [show, popKey]);
  return (
    <div ref={ref} className={`pop-slot${show ? '' : ' empty'}`} aria-hidden={!show}>
      {show ? children : null}
    </div>
  );
}
