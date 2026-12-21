import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { BOOT_STEPS } from './app/bootProgress';
import { registerPwa } from './app/pwa';
import { FLAGS } from './state/flags';
import { useUi } from './state/ui';
import './styles.css';

// iOS Safari のピンチ・ダブルタップによるページズームを止める（3D 内のピンチはカメラ側で制限付きで扱う）
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}

useUi.getState().setBootProgress(BOOT_STEPS.started);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerPwa();

// E2E テスト用のフック（?e2e のときだけ）
if (FLAGS.e2e) {
  void Promise.all([import('./state/game'), import('./state/ui'), import('./state/settings'), import('./state/progress'), import('./state/photos'), import('./app/SimDriver'), import('./state/battle'), import('./state/quiz'), import('./state/nest'), import('./state/race'), import('./audio/audio'), import('./state/maze'), import('./state/tilt'), import('./text/voice')]).then(([g, u, st, pr, ph, sd, bt, qz, ne, rc, au, mz, tl, vo]) => {
    // night: { value: true } で 夜に できる（おきゃくさんの 夜の 出かたの 確認用）
    (window as unknown as Record<string, unknown>).__mushi = { game: g.useGame, ui: u.useUi, settings: st.useSettings, progress: pr.useProgress, photos: ph.usePhotos, night: sd.nightOverride, battle: bt.useBattle, quiz: qz.useQuiz, nest: ne.useNest, race: rc.useRace, maze: mz.useMaze, mazeRun: mz.mazeRun, tilt: tl.readTilt, bgm: () => au.audio.mood, voice: () => ({ ...vo.voiceStatus }) };
  });
}
