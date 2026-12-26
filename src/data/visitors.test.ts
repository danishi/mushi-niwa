import { describe, expect, it } from 'vitest';
import { discoveryFact, VISITORS, VISITOR_ORDER, visitorsAt } from './visitors';

describe('garden visitors', () => {
  it('lists every visitor once, each with facts and sources', () => {
    expect(new Set(VISITOR_ORDER).size).toBe(VISITOR_ORDER.length);
    expect(VISITOR_ORDER.length).toBe(Object.keys(VISITORS).length);
    for (const id of VISITOR_ORDER) {
      const v = VISITORS[id];
      expect(v.id).toBe(id);
      expect(v.facts.length).toBeGreaterThan(0);
      expect(v.sources.length).toBeGreaterThan(0);
    }
  });
  it('sends only night-active visitors at night, and no night-only ones by day', () => {
    const night = visitorsAt(true);
    const day = visitorsAt(false);
    expect(night).toContain('hotaru');
    expect(night).toContain('dangomushi');
    expect(night).not.toContain('monshiro');
    expect(day).not.toContain('hotaru');
    expect(day).toContain('dangomushi');
    for (const id of night) expect(VISITORS[id].time).not.toBe('day');
    for (const id of day) expect(VISITORS[id].time).not.toBe('night');
  });
  it('teaches safety for dangerous visitors and explains ones from abroad', () => {
    // オオスズメバチは さわると 大あごを ならして 去る。大人向けの 注意と、こどもへの「はなれよう」が ある
    const hornet = VISITORS.oosuzumebachi;
    expect(hornet.react).toBe('warn');
    expect(hornet.caution).toBeTruthy();
    expect(hornet.facts[0]).toMatch(/はなれ/);
    // ハキリアリは 日本に いないことを ずかんで 説明する
    expect(VISITORS.hakiriari.abroad).toBeTruthy();
    // 刺す アリは タップで おどかしてから 去り、さいしょの 豆知識で「さわらない」を 教える
    // セアカゴケグモは さわると しんだ ふり。見つけた ときは まず「さわらない」を 読む
    expect(VISITORS.seakagokegumo.safety).toBe(true);
    expect(VISITORS.seakagokegumo.facts[0]).toMatch(/さわらない/);
    expect(VISITORS.seakagokegumo.caution).toBeTruthy();
    // ペルビアンジャイアントオオムカデは タップで おどかしてから 去る。見つけた ときは まず「さわらない」、日本に いないことも 説明
    expect(VISITORS.oomukade.react).toBe('warn');
    expect(VISITORS.oomukade.safety).toBe(true);
    expect(VISITORS.oomukade.abroad).toBeTruthy();
    for (const id of ['hiari', 'sashihariari', 'burudogguari', 'oomukade'] as const) {
      expect(VISITORS[id].react).toBe('warn');
      expect(VISITORS[id].caution).toBeTruthy();
      expect(VISITORS[id].facts[0]).toMatch(/さわらない/);
    }
    // 大きな クモ 4 種は タップで いかくして 去る。見つけた ときは まず「さわらない」、大人向けの 注意も ある
    for (const id of ['kurodokushibogumo', 'kabakikomachigumo', 'ruburon', 'tarantula'] as const) {
      expect(VISITORS[id].react).toBe('warn');
      expect(VISITORS[id].safety).toBe(true);
      expect(VISITORS[id].facts[0]).toMatch(/さわらない/);
      expect(VISITORS[id].caution).toBeTruthy();
      expect(VISITORS[id].notInsect).toBeTruthy();
    }
    // カバキコマチグモは 日本に すむ。ほかの 3 種と ヘラクレス・オオエンマハンミョウは 日本に いない
    expect(VISITORS.kabakikomachigumo.abroad).toBeUndefined();
    for (const id of ['kurodokushibogumo', 'ruburon', 'tarantula', 'herakuresu', 'ooenmahanmyou'] as const) expect(VISITORS[id].abroad).toBeTruthy();
    // ヘラクレスは 夜に 飛んで きて 奥の 板に とまる。オオエンマハンミョウは とべない
    expect(VISITORS.herakuresu).toMatchObject({ where: 'post', flier: true, time: 'night' });
    expect(VISITORS.ooenmahanmyou).toMatchObject({ where: 'ground', flier: false });
    expect(VISITORS.herakuresu.caution).toMatch(/放さない/);
    // ヒアリの 大人向け 注意には 相談先が ある
    expect(VISITORS.hiari.caution).toContain('0570-046-110');
    for (const id of ['guntaiari', 'hiari', 'sashihariari', 'burudogguari'] as const) expect(VISITORS[id].abroad).toBeTruthy();
    // ブルドッグアリは 昼に 上の 段を 歩いて 来て、タップで 大あごを ならして おどかす
    expect(VISITORS.burudogguari).toMatchObject({ where: 'ground', react: 'warn', warnSfx: 'clack', flier: false, time: 'day' });
    for (const id of VISITOR_ORDER) {
      expect(VISITORS[id].facts.join('')).not.toContain('TODO');
      expect(VISITORS[id].sources.every((u) => u.startsWith('https://'))).toBe(true);
    }
  });
  it('explains what non-insects are', () => {
    for (const id of ['dangomushi', 'jorougumo', 'katatsumuri', 'seakagokegumo', 'oomukade', 'kurodokushibogumo', 'kabakikomachigumo', 'ruburon', 'tarantula', 'mimizu', 'ashidakagumo', 'amagaeru'] as const)
      expect(VISITORS[id].notInsect).toBeTruthy();
  });
  it('brings the earthworm and the huntsman spider out at night', () => {
    // ミミズは 夜に 板の 上を はって 来て、さわると ちぢむ。アシダカグモは 夜に 壁（奥の 板）を おりて きて、さわると 走って にげる
    expect(VISITORS.mimizu).toMatchObject({ where: 'ground', react: 'curl', flier: false, time: 'night' });
    expect(VISITORS.ashidakagumo).toMatchObject({ where: 'post', react: 'walk', flier: false, time: 'night' });
    // アシダカグモは 日本に すみつき、人に 危なくない（さわらない 注意から 始めない）
    expect(VISITORS.ashidakagumo.abroad).toBeUndefined();
    expect(VISITORS.ashidakagumo.safety).toBeUndefined();
    expect(VISITORS.ashidakagumo.caution).toBeTruthy();
    expect(visitorsAt(false)).not.toContain('mimizu');
    expect(visitorsAt(true)).toEqual(expect.arrayContaining(['mimizu', 'ashidakagumo']));
  });
  it('adds familiar Japanese insects, the tree frog and the leaf insect', () => {
    // セミは 奥の 板に とまって 鳴き、キリギリス・カエルは 上の 段で 鳴く
    expect(VISITORS.minminzemi).toMatchObject({ where: 'post', flier: true, time: 'day', call: 'minmin' });
    expect(VISITORS.kirigirisu).toMatchObject({ where: 'ground', react: 'hop', time: 'day', call: 'gichon' });
    expect(VISITORS.amagaeru).toMatchObject({ where: 'ground', react: 'hop', flier: false, call: 'croak' });
    // タマムシ・ミヤマクワガタは 飛んで きて 奥の 板（木の みき）に とまる
    expect(VISITORS.tamamushi).toMatchObject({ where: 'post', flier: true, time: 'day' });
    expect(VISITORS.miyamakuwagata).toMatchObject({ where: 'post', flier: true, react: 'warn' });
    // ミツバチは 刺すので、見つけた ときは まず「そっと みてね」（クイズでも さわって よい 子に しない）
    expect(VISITORS.mitsubachi.safety).toBe(true);
    expect(VISITORS.mitsubachi.facts[0]).toMatch(/はり/);
    // カエルは 手を あらう 話、コノハムシは 日本に いない
    expect(VISITORS.amagaeru.facts.join('')).toMatch(/てを あらおう/);
    expect(VISITORS.konohamushi.abroad).toBeTruthy();
    expect(VISITORS.konohamushi.caution).toMatch(/植物防疫法/);
    for (const id of ['tamamushi', 'miyamakuwagata', 'minminzemi', 'mitsubachi', 'kirigirisu'] as const) {
      expect(VISITORS[id].abroad).toBeUndefined();
      expect(VISITORS[id].notInsect).toBeUndefined();
    }
    expect(visitorsAt(false)).toEqual(expect.arrayContaining(['tamamushi', 'minminzemi', 'mitsubachi', 'kirigirisu', 'amagaeru', 'konohamushi', 'miyamakuwagata']));
    expect(visitorsAt(true)).not.toContain('minminzemi');
  });
  it('adds the Africanized honey bee as a warning swarm from abroad', () => {
    // 空中に 群れで 来て、タップすると はおとで おどかしてから 飛びさる
    expect(VISITORS.afurikamitsubachi).toMatchObject({ where: 'air', react: 'warn', warnSfx: 'buzz', flier: true, time: 'day', safety: true });
    // 見つけた ときは まず「そっと はなれて おとなに しらせる」。キラービーとも よばれる
    expect(discoveryFact(VISITORS.afurikamitsubachi)).toMatch(/はなれ/);
    expect(VISITORS.afurikamitsubachi.facts.join('')).toMatch(/キラービー/);
    expect(VISITORS.afurikamitsubachi.abroad).toBeTruthy();
    expect(VISITORS.afurikamitsubachi.notInsect).toBeUndefined();
    expect(VISITORS.afurikamitsubachi.caution).toBeTruthy();
    expect(visitorsAt(false)).toContain('afurikamitsubachi');
    expect(visitorsAt(true)).not.toContain('afurikamitsubachi');
  });
  it('adds the five-horned beetle and three moths whose caterpillars live only in the zukan', () => {
    // ゴホンヅノカブトは おとなしいので 飛びさるだけ。日本には いない
    expect(VISITORS.gohonzuno).toMatchObject({ where: 'post', react: 'fly', flier: true, time: 'night' });
    expect(VISITORS.gohonzuno.abroad).toBeTruthy();
    // オオスカシバは 昼に ホバリング、ヨナグニサンと イラガは 夜
    expect(VISITORS.oosukashiba).toMatchObject({ where: 'air', time: 'day' });
    expect(VISITORS.yonagunisan).toMatchObject({ where: 'post', react: 'stay', time: 'night' });
    expect(VISITORS.yonagunisan.abroad).toBeUndefined();
    expect(VISITORS.yonagunisan.caution).toMatch(/天然記念物/);
    // ガは 幼虫の 豆知識も ある
    for (const id of ['oosukashiba', 'yonagunisan', 'iraga'] as const) expect(VISITORS[id].larvaFacts?.length).toBeGreaterThan(0);
    // イラガは 幼虫だけが 危ない：見つけた ときは まず「さわらないで」、おとなに 毒は ない
    expect(VISITORS.iraga.safety).toBe('larva');
    expect(discoveryFact(VISITORS.iraga)).toMatch(/さわらないで/);
    expect(VISITORS.iraga.larvaFacts![0]).toMatch(/さわらないで/);
    expect(VISITORS.iraga.facts.join('')).toMatch(/おとなには どくは ない/);
  });
  it('adds a mosquito and a fly whose larvae live only in the zukan', () => {
    // ヒトスジシマカは 昼の 空中で「ぷーん」。ヒロズキンバエは 上の 段に とんで 来て とまる
    expect(VISITORS.hitosujishimaka).toMatchObject({ where: 'air', react: 'fly', flier: true, time: 'day', call: 'whine' });
    expect(VISITORS.hirozukinbae).toMatchObject({ where: 'ground', react: 'fly', flier: true, time: 'day' });
    for (const id of ['hitosujishimaka', 'hirozukinbae'] as const) {
      // 日本に すむ 昆虫で、さわって 危ない 虫では ない
      expect(VISITORS[id].abroad).toBeUndefined();
      expect(VISITORS[id].notInsect).toBeUndefined();
      expect(VISITORS[id].safety).toBeUndefined();
      expect(VISITORS[id].caution).toBeTruthy();
      expect(visitorsAt(false)).toContain(id);
      expect(visitorsAt(true)).not.toContain(id);
    }
    // 血を 吸うのは メスだけ。幼虫は ボウフラ と ウジ
    expect(VISITORS.hitosujishimaka.facts[0]).toMatch(/メスだけ/);
    expect(VISITORS.hitosujishimaka.larvaFacts![0]).toMatch(/ボウフラ/);
    expect(VISITORS.hirozukinbae.larvaFacts![0]).toMatch(/ウジ/);
    expect(VISITORS.hirozukinbae.facts.join('')).toMatch(/すりすり/);
  });
  it('adds a saddleback caterpillar that visits as a larva and a millipede that coils up', () => {
    // サドルバックキャタピラーは 幼虫の すがたで 上の 段を はい、さわると とげを かまえる。おとなは ずかんでだけ
    const sb = VISITORS.saddleback;
    expect(sb).toMatchObject({ where: 'ground', react: 'curl', flier: false, safety: true });
    expect(sb.abroad).toBeTruthy();
    expect(sb.caution).toBeTruthy();
    expect(sb.larvaFacts).toBeUndefined();
    expect(sb.adultFacts?.length).toBeGreaterThan(0);
    expect(discoveryFact(sb)).toMatch(/さわらないで/);
    expect(sb.facts.join('')).toMatch(/サドル/);
    // ヤケヤスデは 日本に すむ 昆虫では ない なかま。かまないが、さわると くさい しるを 出す
    const ys = VISITORS.yakeyasude;
    expect(ys).toMatchObject({ where: 'ground', react: 'curl', flier: false, irritant: true });
    expect(ys.notInsect).toMatch(/多足類/);
    expect(ys.safety).toBeUndefined();
    expect(ys.abroad).toBeUndefined();
    expect(ys.facts.join('')).toMatch(/2くみ/);
    for (const id of ['saddleback', 'yakeyasude'] as const) {
      expect(visitorsAt(false)).toContain(id);
      expect(visitorsAt(true)).toContain(id);
    }
  });
  it('adds a land leech and a hard tick whose engorged forms are only in the zukan', () => {
    // ヤマビル・フタトゲチマダニは 日本に すむ 血を すう 生きもの。見つけた ときは まず「さわらないで」
    const yb = VISITORS.yamabiru;
    expect(yb).toMatchObject({ where: 'ground', react: 'curl', flier: false, safety: true });
    expect(yb.notInsect).toMatch(/環形動物/);
    expect(yb.facts.join('')).toMatch(/シャクトリムシ/);
    const md = VISITORS.madani;
    expect(md).toMatchObject({ where: 'ground', react: 'walk', flier: false, safety: true });
    expect(md.notInsect).toMatch(/クモ/);
    expect(md.facts.join('')).toMatch(/6ぽん/);
    expect(md.caution).toMatch(/SFTS/);
    expect(md.caution).toMatch(/引き抜かず/);
    for (const v of [yb, md]) {
      expect(v.abroad).toBeUndefined();
      expect(v.caution).toBeTruthy();
      expect(discoveryFact(v)).toMatch(/さわらないで/);
      // 血を すって ふくらんだ すがたは ずかんでだけ（幼虫・おとなの 切りかえとは 別）
      expect(v.fedFacts?.length).toBeGreaterThan(0);
      expect(v.larvaFacts).toBeUndefined();
      expect(v.adultFacts).toBeUndefined();
      expect(visitorsAt(false)).toContain(v.id);
      expect(visitorsAt(true)).toContain(v.id);
    }
  });
  it('adds a tsetse fly and an inchworm that visits as a caterpillar', () => {
    // ツェツェバエは アフリカの 吸血バエ。昼に とんで 来る。見つけた ときは まず「さわらないで」、幼虫は ずかんでだけ
    const ts = VISITORS.tsetsebae;
    expect(ts).toMatchObject({ where: 'ground', react: 'fly', flier: true, time: 'day', safety: true });
    expect(ts.abroad).toMatch(/アフリカ/);
    expect(ts.caution).toMatch(/睡眠病/);
    expect(discoveryFact(ts)).toMatch(/さわらないで/);
    expect(ts.facts.join('')).toMatch(/オスも メスも/);
    expect(ts.larvaFacts!.join('')).toMatch(/1ぴきだけ/);
    expect(visitorsAt(true)).not.toContain('tsetsebae');
    // クワエダシャク（シャクトリムシ）は 幼虫の すがたで 来て、さわると 小枝の まね。おとなの ガは ずかんでだけ
    const kw = VISITORS.kuwaedashaku;
    expect(kw).toMatchObject({ where: 'ground', react: 'curl', flier: false, touchUnsure: true });
    expect(discoveryFact(kw)).toMatch(/シャクトリムシ/);
    expect(kw.facts.join('')).toMatch(/どびんわり/);
    expect(kw.larvaFacts).toBeUndefined();
    expect(kw.adultFacts!.length).toBeGreaterThan(0);
    expect(kw.abroad).toBeUndefined();
  });
});
