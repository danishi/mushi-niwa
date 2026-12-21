import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * ぽんと 出て しばらくで 消える ことば（カウントダウン・できごと・実況）の 置き場所。
 *
 * わくは 画面に いる あいだ ずっと 置いておき、中身だけを 入れかえる。出る ときの 動きは、
 * `popKey` が かわる たびに わくへ Web Animations で かける（中身には CSS の アニメーションを かけない）。
 *
 * 出なおす たびに 動かす ために 出た 時刻を React の `key` に すると、同じ 瞬間に 出た ことばが
 * となりどうしで 同じ `key` に なり、React が 消しそこねた 要素が 画面に 残りつづける
 * （むしレースの どんぐり。できごとと 実況が 同時に 出る）。`popKey` は `key` では ないので 重なっても よい。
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
