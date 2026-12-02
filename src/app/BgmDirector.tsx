import { useEffect } from 'react';
import { audio } from '../audio/audio';
import { bgmMoodFor } from '../audio/bgm';
import { env } from '../state/env';
import { useUi } from '../state/ui';

/**
 * 今の 画面と 昼夜に あう 曲に する（曲が 同じなら 何も しない）。
 * 昼夜が かわった ときは まだ `env.targetNight` が 古い ことが あるので、`night` を わたす。
 */
export function syncBgm(night = env.targetNight > 0.5) {
  const screen = useUi.getState().screen;
  if (screen === 'boot') return;
  audio.startBgm(bgmMoodFor(screen, night));
}

/** 画面が かわったら 曲を かえる（画面ごとの HUD では 曲を 鳴らさない） */
export function BgmDirector() {
  useEffect(
    () =>
      useUi.subscribe((s, prev) => {
        if (s.screen !== prev.screen) syncBgm();
      }),
    [],
  );
  return null;
}
