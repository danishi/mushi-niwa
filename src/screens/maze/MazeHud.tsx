import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { audio } from '../../audio/audio';
import { MAZE_FACTS, MAZE_LOCK_HINT, MAZE_NOTE } from '../../data/maze';
import { BIG_LEVEL, useMaze } from '../../state/maze';
import { bindArrowKeys, calibrate, gyroStatus, keys, releaseKeys, requestGyro } from '../../state/tilt';
import { useUi } from '../../state/ui';
import { Ruby } from '../../text/ruby';
import { speak } from '../../text/speech';
import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { useSettledUnlock } from '../../ui/useSettledUnlock';
import { mazeView } from './MazeScene';

/**
 * ダンゴムシ コロコロめいろの HUD。
 * - よーい：「スタート」を 押すと ジャイロの 許可を もとめ（iOS は ボタンの 中で よぶ 必要が ある）、いまの 持ちかたを「まっすぐ」に する。
 * - ころがす：ジャイロが つかえない（パソコン・ことわった）ときは 矢印ボタン 4 つ（押して いる 間 かたむく。ユーザー判断）。
 *   ヒント（ひかる 道）と、ジャイロの ときは「まっすぐに もどす」。
 * - ゴール：豆知識と「つぎの めいろ（大きく）」「おなじ おおきさ」。連打が やむまで 押せない。
 */

type Dir = keyof typeof keys;
const PAD: Array<{ dir: Dir; label: string; rot: number }> = [
  { dir: 'up', label: 'うえ', rot: -90 },
  { dir: 'left', label: 'ひだり', rot: 180 },
  { dir: 'right', label: 'みぎ', rot: 0 },
  { dir: 'down', label: 'した', rot: 90 },
];

/** 押して いる 間だけ その 向きに かたむける 矢印（指を はなすのは ボタンの 外でも 拾う） */
function ArrowPad() {
  const [on, setOn] = useState<Record<Dir, boolean>>({ up: false, down: false, left: false, right: false });
  useEffect(() => {
    const up = () => {
      releaseKeys();
      setOn({ up: false, down: false, left: false, right: false });
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      releaseKeys();
    };
  }, []);
  const press = (d: Dir, v: boolean) => {
    keys[d] = v;
    setOn((s) => ({ ...s, [d]: v }));
  };
  return (
    <div className="maze-pad" data-testid="maze-pad">
      {PAD.map((p) => (
        <button
          key={p.dir}
          className={`maze-arrow a-${p.dir}${on[p.dir] ? ' on' : ''}`}
          aria-label={p.label}
          data-testid={`maze-${p.dir}`}
          onPointerDown={(e) => {
            e.preventDefault();
            press(p.dir, true);
          }}
          onPointerUp={() => press(p.dir, false)}
          onPointerLeave={() => press(p.dir, false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span style={{ transform: `rotate(${p.rot}deg)` }}>
            <Icon name="next" />
          </span>
        </button>
      ))}
      <span className="maze-pad-mid" aria-hidden>
        <Icon name="pillbug" />
      </span>
    </div>
  );
}

/** 下・右に 出す ボタンの 大きさを カメラに 知らせる（めいろが ボタンに かくれない） */
function useReserve(ref: React.RefObject<HTMLElement | null>, key: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (r.height === 0) {
        mazeView.bottom = 24;
        mazeView.right = 0;
      } else if (r.left > W * 0.45 && r.height > H * 0.35) {
        // 横長の 画面では 右に たてに ならぶ
        mazeView.right = W - r.left + 8;
        mazeView.bottom = 16;
      } else {
        mazeView.right = 0;
        mazeView.bottom = H - r.top + 8;
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [ref, key]);
}

function Ready() {
  const level = useMaze((s) => s.level);
  const maze = useMaze((s) => s.maze);
  const begin = useMaze((s) => s.begin);
  const setup = useMaze((s) => s.setup);
  const [asking, setAsking] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useReserve(ref, 'ready');
  useEffect(() => {
    speak(level === 1 ? 'ダンゴムシを ころがして、うえきばちの おうちまで つれて いこう！' : `めいろ ${level}。 うえきばちの おうちまで ころがそう！`);
  }, [level]);
  const holes = maze?.hazards.length ?? 0;
  // スマホ・タブレットだけ（かたむける 端末）
  const touch = typeof window !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window || window.matchMedia?.('(any-pointer: coarse)').matches);
  return (
    <div className="sheet maze-ready" data-testid="maze-ready" ref={ref}>
      <h3>
        <Ruby text="ダンゴムシを おうちへ ころがそう！" />
      </h3>
      <p className="maze-how">
        <span className="maze-how-icon tilt" aria-hidden>
          <span className="maze-phone" />
        </span>
        <Ruby text={holes ? 'スマホを かたむけてね。あなと みずたまりに きを つけて' : 'スマホを かたむけると ころころ ころがるよ'} />
      </p>
      <div className="maze-ready-btns">
        <button
          className="pill-btn"
          disabled={asking}
          data-testid="maze-start"
          onClick={() => {
            audio.play('pop');
            setAsking(true);
            // iOS の 許可は この タップの 中で もとめる
            void requestGyro().then((st) => {
              setAsking(false);
              if (st === 'granted') calibrate();
              else speak('やじるしを おして かたむけてね');
              begin();
            });
          }}
        >
          <Icon name="play" />
          スタート
        </button>
        {level > 1 ? (
          <button
            className="pill-btn ghost"
            data-testid="maze-smaller"
            onClick={() => {
              audio.play('tap');
              setup(level - 1);
            }}
          >
            <Ruby text="ちいさく" />
          </button>
        ) : null}
      </div>
      {touch ? (
        <p className="maze-lock" data-testid="maze-lock">
          <Icon name="rotlock" />
          <span>
            <Ruby text={MAZE_LOCK_HINT} />
          </span>
        </p>
      ) : null}
      <p className="sci">
        <Ruby text={MAZE_NOTE} />
      </p>
    </div>
  );
}

function Playing() {
  const msg = useMaze((s) => s.msg);
  const hint = useMaze((s) => s.hint);
  const hintUntil = useMaze((s) => s.hintUntil);
  const [, tick] = useState(0);
  const gyro = gyroStatus() === 'granted';
  const ref = useRef<HTMLDivElement>(null);
  useReserve(ref, gyro ? 'gyro' : 'pad');
  useEffect(() => bindArrowKeys(true), []);
  // ことばは しばらく したら けす
  useEffect(() => {
    if (!msg) return;
    const id = window.setTimeout(() => tick((n) => n + 1), msg.tone === 'fall' ? 2600 : 1600);
    return () => window.clearTimeout(id);
  }, [msg?.at]);
  const now = performance.now();
  const show = msg && now - msg.at < (msg.tone === 'fall' ? 2600 : 1600);
  return (
    <>
      {show ? (
        <div className={`battle-callout maze-callout tone-${msg.tone}`} key={msg.at} data-testid="maze-callout">
          <Ruby text={msg.text} />
        </div>
      ) : null}
      <div className="hud-spacer" />
      <div className={`maze-controls${gyro ? ' gyro' : ''}`} ref={ref}>
        {/* ボタンの 下に みじかい ことば（絵だけでは わかりにくい。ユーザー指摘） */}
        <span className="maze-tool">
          <IconButton
            icon="bulb"
            label="ヒント"
            active={hintUntil > now}
            onPress={() => {
              hint();
              tick((n) => n + 1);
            }}
            testId="maze-hint"
          />
          <span className="maze-tool-label" aria-hidden>
            ヒント
          </span>
        </span>
        {gyro ? (
          <span className="maze-tool">
            <IconButton
              icon="level"
              label="まっすぐに もどす"
              onPress={() => {
                calibrate();
                speak('いまの もちかたが まっすぐ だよ');
              }}
              testId="maze-level"
            />
            <span className="maze-tool-label" aria-hidden>
              まっすぐ
            </span>
          </span>
        ) : (
          <ArrowPad />
        )}
      </div>
    </>
  );
}

function Clear() {
  const level = useMaze((s) => s.level);
  const round = useMaze((s) => s.round);
  const falls = useMaze((s) => s.falls);
  const time = useMaze((s) => s.time);
  const next = useMaze((s) => s.next);
  const again = useMaze((s) => s.again);
  const unlocked = useSettledUnlock(`${round}`, 1200, 500);
  const fact = MAZE_FACTS[(round - 1) % MAZE_FACTS.length]!;
  const ref = useRef<HTMLDivElement>(null);
  useReserve(ref, 'clear');
  useEffect(() => {
    speak(`ゴール！ ダンゴムシが おうちに ついたよ。${fact}`);
  }, [round, fact]);
  const big = level >= BIG_LEVEL;
  return (
    <div className={`sheet center-col maze-result battle-result${unlocked ? ' open' : ''}`} data-testid="maze-result" ref={ref}>
      <h3>
        <Ruby text="ゴール！ おうちに ついたよ" />
      </h3>
      <p className="maze-stats">
        <span>
          <Icon name="pillbug" />
          {Math.max(1, Math.round(time))}
          <Ruby text="びょう" />
        </span>
        {falls > 0 ? (
          <span data-testid="maze-falls">
            <Ruby text={`おちた ${falls}かい`} />
          </span>
        ) : (
          <span className="maze-perfect">
            <Icon name="star" />
            <Ruby text="おちずに ゴール！" />
          </span>
        )}
      </p>
      <p className="maze-fact" data-testid="maze-fact">
        <Ruby text={fact} />
      </p>
      <div className="battle-result-btns">
        <button
          className="pill-btn"
          disabled={!unlocked}
          data-testid="maze-next"
          onClick={() => {
            audio.play('pop');
            if (big) again();
            else next();
          }}
        >
          <Icon name="maze" />
          <Ruby text={big ? 'つぎの めいろ' : 'おおきな めいろ'} />
        </button>
        {!big ? (
          <button
            className="pill-btn ghost"
            disabled={!unlocked}
            data-testid="maze-again"
            onClick={() => {
              audio.play('pop');
              again();
            }}
          >
            <Ruby text="おなじ おおきさ" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function MazeHud() {
  const go = useUi((s) => s.go);
  const level = useMaze((s) => s.level);
  const phase = useMaze((s) => s.phase);
  const ready = useMaze((s) => s.maze !== null);
  // 直接 来た ときだけ ここで 用意する。前に 来た ときの めいろが のこって いたら おなじ 大きさで あたらしく
  useEffect(() => {
    const st = useMaze.getState();
    if (!st.maze) st.setup();
    else if (st.phase !== 'ready') st.setup();
  }, []);
  return (
    <div className="hud maze-hud" data-testid="maze-hud">
      <div className="hud-row top">
        <IconButton icon="back" label="もどる" onPress={() => go('garden')} testId="maze-back" />
        <div className="stage-chip maze-title">
          <span className="race-title-sub">
            <Ruby text="ダンゴムシ コロコロめいろ" />
          </span>
          <span className="maze-level" data-testid="maze-level-chip">
            <Ruby text={`めいろ ${level}`} />
            <span className="maze-dots" aria-hidden>
              {Array.from({ length: BIG_LEVEL }, (_, i) => (
                <span key={i} className={i < level ? 'on' : ''} />
              ))}
            </span>
          </span>
        </div>
        <span className="hud-spacer" />
      </div>
      {!ready ? null : phase === 'ready' ? (
        <>
          <div className="hud-spacer" />
          <Ready />
        </>
      ) : phase === 'play' ? (
        <Playing />
      ) : (
        <>
          <div className="hud-spacer" />
          <Clear />
        </>
      )}
    </div>
  );
}
