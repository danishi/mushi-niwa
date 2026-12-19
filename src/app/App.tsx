import { useEffect, useMemo, type ComponentType } from 'react';
import { SettingsPanel } from '../screens/settings/SettingsPanel';
import { BattleHud } from '../screens/battle/BattleHud';
import { CareHud } from '../screens/care/CareHud';
import { GardenHud } from '../screens/garden/GardenHud';
import { MazeHud } from '../screens/maze/MazeHud';
import { NestHud } from '../screens/nest/NestHud';
import { ObserveHud } from '../screens/observe/ObserveHud';
import { QuizHud } from '../screens/quiz/QuizHud';
import { RaceHud } from '../screens/race/RaceHud';
import { TitleHud } from '../screens/title/TitleHud';
import { ZukanHud } from '../screens/zukan/ZukanHud';
import { FLAGS } from '../state/flags';
import { useSettings } from '../state/settings';
import { initVoice } from '../text/voice';
import { useUi, type Screen } from '../state/ui';
import { FpsMeter } from '../ui/FpsMeter';
import { LoadingVeil } from '../ui/LoadingVeil';
import { StickerToast } from '../ui/Sticker';
import { BgmDirector } from './BgmDirector';
import { Boot } from './Boot';
import { SimDriver } from './SimDriver';
import { hasWebGL } from './webgl';
import { World } from './World';

const HUDS: Partial<Record<Screen, ComponentType>> = {
  title: TitleHud,
  garden: GardenHud,
  care: CareHud,
  observe: ObserveHud,
  zukan: ZukanHud,
  battle: BattleHud,
  quiz: QuizHud,
  nest: NestHud,
  race: RaceHud,
  maze: MazeHud,
};

export function App() {
  const screen = useUi((s) => s.screen);
  const settingsOpen = useUi((s) => s.settingsOpen);
  const showFps = useSettings((s) => s.showFps);
  const webgl = useMemo(hasWebGL, []);
  // 3D が ない 環境では シーンの 用意を 待たない
  useEffect(() => {
    if (!webgl) {
      useUi.getState().sceneReady();
      useUi.getState().sceneShown();
    }
  }, [webgl]);
  // 最初の 画面が 描けたら 読み上げの 声の モデルを 裏で 読みこむ（ユーザー判断で 起動の あと すぐ）
  const ready = useUi((s) => s.ready);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(initVoice, 400);
    return () => window.clearTimeout(id);
  }, [ready]);
  const Hud = HUDS[screen];

  return (
    <div className="app">
      <SimDriver />
      <BgmDirector />
      <div className="canvas-wrap">
        {webgl ? (
          <World />
        ) : (
          <div className="no-webgl" data-testid="no-webgl">
            この ブラウザでは 3D が うごかないみたい
          </div>
        )}
      </div>
      {Hud ? <Hud /> : null}
      <StickerToast />
      <LoadingVeil />
      <Boot />
      {settingsOpen ? <SettingsPanel /> : null}
      {showFps || FLAGS.fps ? <FpsMeter /> : null}
    </div>
  );
}
