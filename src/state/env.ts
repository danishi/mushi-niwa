/**
 * 毎フレーム参照する環境値。React の再描画を避けるため可変オブジェクトで共有する。
 * targetNight を書き換えると、night がなめらかに追従する（World で damp）。
 */
export const env = {
  night: 0,
  targetNight: 0,
};

/**
 * 画面ごとの 空と 光の 色（むしレースの 夕やけ・森の 木かげ など）。`look` を 入れると `Lights` が なめらかに そちらへ よせ、
 * null に もどすと ふだんの 昼／夜に もどる。色は '#rrggbb'、強さは ふだんの 何倍か。
 */
export interface SkyLook {
  top: string;
  horizon: string;
  hemiSky: string;
  hemiGround: string;
  sun: string;
  sunPower: number;
  hemiPower: number;
  envPower: number;
  fogNear: number;
  fogFar: number;
}

export const skyLook: { look: SkyLook | null; k: number } = { look: null, k: 0 };

