import { useEffect } from 'react';
import { audio } from '../../audio/audio';
import { TERRAIN, VENUES, type Terrain } from '../../data/race';
import { goodTerrains, traitsOf, winReason, type RacerRef } from '../../sim/race';
import { useRace } from '../../state/race';
import { useUi } from '../../state/ui';
import { Ruby } from '../../text/ruby';
import { speak } from '../../text/speech';
import { Icon, type IconName } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { SpeciesIcon } from '../../ui/SpeciesIcon';
import { VisitorIcon } from '../../ui/VisitorIcon';
import { PopSlot } from '../../ui/PopSlot';
import { useSettledUnlock } from '../../ui/useSettledUnlock';
import { LANE_COLORS, racePools, racerKana, racerName } from './racers';

/**
 * むしレースの HUD。
 * - えらぶ：コースの 地形（アイコン）と 4 ひきの カード（とくいな 地形つき）→ 1 ばんを 予想して「よーい どん」。
 * - レース：上に コースの 地図（どこを 走って いるか）、まん中に 大きな ことば、下に 実況と 応援ボタン。
 *   応援は 何回でも 押せて ハートが 出るが、はやさは かわらない（ユーザー要望）。
 * - ゴール：あたり／ざんねん、順位、かった わけ。罰は なく、すぐ もういちど 遊べる。
 */

const TERRAIN_ICON: Record<Terrain, IconName> = {
  path: 'paw',
  grass: 'weed',
  water: 'drop',
  sand: 'sand',
  hill: 'hill',
  flowers: 'flower',
  leaves: 'fallenleaf',
  mud: 'mud',
  rocks: 'stones',
  log: 'log',
};

function RacerIcon({ r }: { r: RacerRef }) {
  return r.kind === 'species' ? <SpeciesIcon id={r.id} /> : <VisitorIcon id={r.id} />;
}

function CourseStrip() {
  const course = useRace((r) => r.course)!;
  const mids = course.segments.slice(1, -1);
  return (
    <div className="race-course" data-testid="race-course" aria-label="コース">
      {mids.map((s, k) => (
        <span key={k} className="race-course-step">
          <span className={`terrain-chip t-${s.terrain}`}>
            <Icon name={TERRAIN_ICON[s.terrain]} />
            <Ruby text={TERRAIN[s.terrain].label} />
          </span>
          <span className="race-arrow" aria-hidden>
            ▶
          </span>
        </span>
      ))}
      <span className="terrain-chip t-goal">
        <Icon name="flag" />
        ゴール
      </span>
    </div>
  );
}

function Pick() {
  const field = useRace((r) => r.field)!;
  const course = useRace((r) => r.course)!;
  const pick = useRace((r) => r.pick);
  const choose = useRace((r) => r.choose);
  const start = useRace((r) => r.start);
  const onCourse = new Set(course.segments.map((s) => s.terrain));
  useEffect(() => {
    speak(`${VENUES[course.venue].label}の レース！ どの むしが 1ばんに ゴールするかな？ よそうしてね`);
  }, [course.venue]);
  return (
    <div className="sheet race-pick" data-testid="race-pick">
      <h3>
        <Ruby text="どの むしが 1ばんに ゴールする？" />
      </h3>
      <CourseStrip />
      <div className="race-cards">
        {field.map((r, i) => {
          const good = goodTerrains(traitsOf(r)).filter((t) => onCourse.has(t));
          return (
            <button
              key={i}
              className={`race-card${pick === i ? ' on' : ''}`}
              style={{ ['--lane' as string]: LANE_COLORS[i] }}
              aria-pressed={pick === i}
              aria-label={racerKana(r)}
              data-testid={`race-pick-${i}`}
              onClick={() => {
                audio.play('sparkle');
                choose(i);
                speak(good.length ? `${racerKana(r)}。${good.map((t) => TERRAIN[t].label).join('と ')}が とくいだよ` : racerKana(r));
              }}
            >
              <span className="race-card-icon">
                <RacerIcon r={r} />
              </span>
              <span className="race-card-name">{racerName(r)}</span>
              <span className="race-card-good" aria-hidden>
                {good.map((t) => (
                  <span key={t} className={`terrain-mini t-${t}`}>
                    <Icon name={TERRAIN_ICON[t]} />
                  </span>
                ))}
              </span>
              {pick === i ? (
                <span className="race-card-check" aria-hidden>
                  <Icon name="star" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="race-pick-foot">
        <button
          className={`pill-btn race-go${pick === null ? ' ghost' : ''}`}
          disabled={pick === null}
          onClick={() => {
            audio.play('pop');
            start();
          }}
          data-testid="race-start"
        >
          <Icon name="flag" />
          よーい どん！
        </button>
      </div>
      <p className="sci">
        <Ruby text="※ ほんとうの むしは かけっこ しないよ。これは あそびの レースだよ" />
      </p>
    </div>
  );
}

/** 上の コースの 地図：地形の 色と、4 ひきの いる 所 */
function RaceBar() {
  const s = useRace((r) => r.state)!;
  const field = useRace((r) => r.field)!;
  const L = s.course.length;
  return (
    <div className="race-bar" data-testid="race-bar" aria-hidden>
      <div className="race-track">
        {s.course.segments.map((seg, k) => (
          <span key={k} className={`race-seg t-${seg.terrain}`} style={{ width: `${((seg.to - seg.from) / L) * 100}%` }} />
        ))}
        {s.runners.map((r, i) => (
          <span
            key={i}
            className={`race-dot${s.guess === i ? ' mine' : ''}`}
            style={{ left: `${(Math.min(r.d, L) / L) * 100}%`, ['--lane' as string]: LANE_COLORS[i], zIndex: s.guess === i ? 5 : 1 }}
          >
            <RacerIcon r={field[i]!} />
          </span>
        ))}
      </div>
      <span className="race-flag">
        <Icon name="flag" />
      </span>
    </div>
  );
}

/**
 * まん中の 大きな ことば（カウントダウン・できごと）と 下の 実況。
 * 画面に いる あいだ ずっと 置いておく わく（`PopSlot`）の 中身だけを 入れかえる（iOS の 残像よけ）。
 */
function RacePops() {
  const s = useRace((r) => r.state);
  const callout = useRace((r) => r.callout);
  const now = performance.now();
  const run = s !== null && !s.done;
  const count = run && s.ready > 0 ? Math.ceil(s.ready) : 0;
  const showCallout =
    run && count === 0 && callout !== null && now - callout.at < (callout.tone === 'happening' ? 2400 : 1400) && callout.text !== 'よーい…';
  return (
    <PopSlot show={count > 0 || showCallout} popKey={count > 0 ? `c${count}` : (callout?.at ?? 0)}>
      {count > 0 ? (
        <div className="race-count" data-testid="race-count">
          {count}
        </div>
      ) : showCallout ? (
        <div className={`battle-callout race-callout tone-${callout.tone}`} data-testid="race-callout">
          <Ruby text={callout.text} />
        </div>
      ) : null}
    </PopSlot>
  );
}

function RaceLine() {
  const s = useRace((r) => r.state);
  const field = useRace((r) => r.field);
  const line = useRace((r) => r.line);
  const show = s !== null && !s.done && field !== null && line !== null && performance.now() - line.at < 2600;
  return (
    <PopSlot show={show} popKey={line?.at ?? 0}>
      {show ? (
        <div className="bubble race-line" data-testid="race-line" style={{ ['--lane' as string]: line.who !== null ? LANE_COLORS[line.who] : undefined }}>
          {line.who !== null ? (
            <span className="race-line-icon">
              <RacerIcon r={field[line.who]!} />
            </span>
          ) : null}
          <span>
            <Ruby text={line.who !== null ? `${racerName(field[line.who]!)}${line.text.startsWith('が') ? '' : '：'}${line.text}` : line.text} />
          </span>
        </div>
      ) : null}
    </PopSlot>
  );
}

function Running() {
  const s = useRace((r) => r.state)!;
  const field = useRace((r) => r.field)!;
  const callout = useRace((r) => r.callout);
  const cheers = useRace((r) => r.cheers);
  const cheer = useRace((r) => r.cheer);
  const mine = field[s.guess]!;
  // できごとは 声でも つたえる
  useEffect(() => {
    if (callout && callout.tone === 'happening') speak(callout.text);
    if (callout && callout.tone === 'start' && callout.text === 'よーい…') speak(`${racerKana(mine)}を おうえんしよう！ よーい`);
  }, [callout?.at]);
  const live = s.ready <= 0;
  return (
    <>
      <div className={`race-controls${live ? '' : ' waiting'}`}>
        <button
          className="cheer-btn"
          style={{ ['--lane' as string]: LANE_COLORS[s.guess] }}
          onPointerDown={() => cheer()}
          onContextMenu={(e) => e.preventDefault()}
          data-testid="race-cheer"
          aria-label={`${racerKana(mine)} がんばれ`}
        >
          <span className="cheer-face">
            <RacerIcon r={mine} />
          </span>
          <span className="cheer-heart" aria-hidden>
            <Icon name="heart" />
          </span>
          <span className="cheer-label">がんばれ！</span>
          {cheers > 0 ? (
            <span className="cheer-count" data-testid="race-cheers">
              {cheers}
            </span>
          ) : null}
        </button>
      </div>
    </>
  );
}

function Result() {
  const s = useRace((r) => r.state)!;
  const field = useRace((r) => r.field)!;
  const cheers = useRace((r) => r.cheers);
  const round = useRace((r) => r.round);
  const again = useRace((r) => r.again);
  const setup = useRace((r) => r.setup);
  const unlocked = useSettledUnlock(`${round}`);
  const winner = s.order[0]!;
  const hit = winner === s.guess;
  const reason = winReason(s);
  const reasonText = reason ? `${racerName(field[winner]!)}は ${TERRAIN[reason.terrain].label}が とくいだったね` : null;
  const cheerText = cheers > 0 ? `おうえん ${cheers}かい！ ${racerName(field[s.guess]!)}も うれしそう` : null;
  useEffect(() => {
    speak(`${racerKana(field[winner]!)}が 1ばん！ ${hit ? 'あたり！' : 'ざんねん、でも おしかったね'}`);
  }, [winner, hit, field]);
  return (
    <div className={`sheet center-col race-result battle-result${unlocked ? ' open' : ''}`} data-testid="race-result">
      <h3 className={hit ? 'race-hit' : ''}>
        <Ruby text={hit ? 'あたり！ よそう どおり！' : 'ざんねん！ でも おしかったね'} />
      </h3>
      <ol className="race-rank">
        {s.order.map((i, k) => (
          <li key={i} className={`${k === 0 ? 'first' : ''}${i === s.guess ? ' mine' : ''}`} style={{ ['--lane' as string]: LANE_COLORS[i] }}>
            <span className="race-place">{k + 1}</span>
            <span className="race-rank-icon">
              <RacerIcon r={field[i]!} />
            </span>
            <span className="race-rank-name">{racerName(field[i]!)}</span>
            {i === s.guess ? (
              <span className="race-rank-star" aria-label="よそう">
                <Icon name="star" />
              </span>
            ) : null}
          </li>
        ))}
      </ol>
      {reasonText ? (
        <p className="race-reason" data-testid="race-reason">
          <Ruby text={reasonText} />
        </p>
      ) : null}
      {cheerText ? (
        <p className="race-reason">
          <Ruby text={cheerText} />
        </p>
      ) : null}
      <div className="battle-result-btns">
        <button
          className="pill-btn"
          disabled={!unlocked}
          onClick={() => {
            audio.play('pop');
            again();
          }}
          data-testid="race-again"
        >
          <Icon name="check" />
          もういちど
        </button>
        <button
          className="pill-btn ghost"
          disabled={!unlocked}
          onClick={() => {
            audio.play('pop');
            const p = racePools();
            setup(p.known, p.all);
          }}
          data-testid="race-new"
        >
          <Icon name="bug" />
          ほかの むしで
        </button>
      </div>
    </div>
  );
}

export function RaceHud() {
  const go = useUi((s) => s.go);
  const ready = useRace((r) => r.field !== null && r.course !== null);
  const phase = useRace((r) => (r.state ? (r.state.done ? 'done' : 'run') : 'pick'));
  const setup = useRace((r) => r.setup);
  const venue = useRace((r) => r.course?.venue);
  // にわの 入口から 来た ときは 4 ひきが もう えらばれて いる（3D の 用意に 間に あわせる）。
  // 直接 来た ときだけ ここで えらぶ。前に 来た ときの レースが のこって いたら 同じ 4 ひきで えらびなおし
  useEffect(() => {
    const r = useRace.getState();
    if (!r.field) {
      const p = racePools();
      setup(p.known, p.all);
    } else if (r.state) r.again();
  }, [setup]);
  return (
    <div className="hud" data-testid="race-hud">
      <div className="hud-row top">
        <IconButton icon="back" label="もどる" onPress={() => go('garden')} testId="race-back" />
        <div className="stage-chip race-title">
          <span className="race-title-sub">むしレース</span>
          {venue ? (
            <span className="race-venue" data-testid="race-venue">
              <Ruby text={VENUES[venue].label} />
            </span>
          ) : null}
        </div>
        <span className="hud-spacer" />
      </div>
      {ready && phase === 'run' ? <RaceBar /> : null}
      {ready ? <RacePops /> : null}
      <div className="hud-spacer" />
      {ready ? <RaceLine /> : null}
      {!ready ? null : phase === 'pick' ? <Pick /> : phase === 'run' ? <Running /> : <Result />}
    </div>
  );
}
