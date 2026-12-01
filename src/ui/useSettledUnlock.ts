import { useEffect, useState } from 'react';

/**
 * 勝負が 終わった あと しばらくは 結果の ボタンを 押せない（連打の いきおいで 次へ 進まない。むしずもう・むしレース）。
 * 終わってから `minMs` たち、しかも 画面への タップが `quietMs` やんだら 押せる ように なる。
 */
export function useSettledUnlock(key: string | null, minMs = 2000, quietMs = 700): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    if (!key) return;
    const start = performance.now();
    let last = start;
    const onDown = () => {
      last = performance.now();
    };
    window.addEventListener('pointerdown', onDown, true);
    const id = window.setInterval(() => {
      const now = performance.now();
      if (now - start >= minMs && now - last >= quietMs) {
        setOpen(true);
        window.clearInterval(id);
      }
    }, 100);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [key, minMs, quietMs]);
  return open;
}
