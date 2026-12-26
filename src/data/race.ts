import type { SpeciesId } from '../sim/types';
import type { VisitorId } from './visitors';

/**
 * むしレース（ユーザー要望）の データ。4 ひきが 走り、どれが 1 ばんに ゴールするかを 予想する。
 * 勝ち負けは「とくいな 地形」＋運（ユーザー判断）。地形の とくい・にがては 各種の ほんとうの 動きかた
 * （とぶ・はねる・あるく・およぐ・ゆっくり はう）から 決める。生態の 事実は 既存の 調査資料
 * （docs/species-research*.md・docs/visitors-research*.md）に もとづき、まとめは docs/race-notes.md。
 * ケガ・罰は なく、負けた 子も ゴールまで 走る。
 */

/** 動きかた。とぶ / はねる / あるく / およぐ / ゆっくり はう */
export type RaceStyle = 'fly' | 'hop' | 'walk' | 'swim' | 'slow';

/** コースの 地形 */
export type Terrain = 'path' | 'grass' | 'water' | 'sand' | 'hill' | 'flowers' | 'leaves' | 'mud' | 'rocks' | 'log';

/** レースの 会場（ユーザー判断で 5 か所。会場ごとに 景色・光・出やすい 地形が かわる） */
export type Venue = 'meadow' | 'sunset' | 'forest' | 'river' | 'farm';

/** レースの とちゅうで おきる できごと */
export type Happening = 'wind' | 'rain' | 'bird' | 'acorn';

export interface RacerTraits {
  style: RaceStyle;
  /** 花の みつを すう（はなばたけで よりみち する） */
  nectar?: true;
  /** 雨が すき（雨で げんきに なる：カタツムリ・ミミズ・カエル） */
  rain?: true;
  /** 足の はやさの ちがい（1 が ふつう。ハンミョウ・アシダカグモは はやい） */
  pace?: number;
  /** 動きかたとは べつに とくいな 地形（カエルは およげる） */
  good?: Terrain[];
}

export const SPECIES_RACE: Record<SpeciesId, RacerTraits> = {
  kabutomushi: { style: 'walk' },
  namiageha: { style: 'fly', nectar: true },
  suzumushi: { style: 'hop' },
  nanahoshi: { style: 'walk' },
  // カイコの おとなは とべない（はねを ふるわせて ゆっくり あるく）
  kaiko: { style: 'slow' },
  miidera: { style: 'walk', pace: 1.04 },
  marukubi: { style: 'slow' },
  ookamakiri: { style: 'walk' },
  tobizumukade: { style: 'walk', pace: 1.05 },
  madarasasori: { style: 'walk' },
  gomadara: { style: 'walk' },
  ookuwagata: { style: 'walk' },
  nokogiri: { style: 'walk' },
  // オオムラサキは 花ではなく 木の しるを すう
  oomurasaki: { style: 'fly' },
  nanafushi: { style: 'slow' },
  usubakagerou: { style: 'fly' },
  gengorou: { style: 'swim' },
};

/** null の 子は レースに 出ない（グンタイアリは 行列ごと 1 ぴきの モデル） */
export const VISITOR_RACE: Record<VisitorId, RacerTraits | null> = {
  monshiro: { style: 'fly', nectar: true },
  // ホバリングしながら ながい くちで みつを すう
  oosukashiba: { style: 'fly', nectar: true },
  // ヨナグニサン・イラガの おとなは くちが なく、なにも たべない
  yonagunisan: { style: 'fly' },
  iraga: { style: 'fly' },
  // イラガの なかまの 幼虫は ナメクジの ように すべって すすむ
  saddleback: { style: 'slow' },
  // シャクトリムシは からだを まげて のばして すすむ
  kuwaedashaku: { style: 'slow' },
  shiokara: { style: 'fly' },
  akiakane: { style: 'fly' },
  oniyanma: { style: 'fly', pace: 1.04 },
  tonosama: { style: 'hop' },
  shouryou: { style: 'hop' },
  aburazemi: { style: 'fly' },
  minminzemi: { style: 'fly' },
  kirigirisu: { style: 'hop' },
  kanabun: { style: 'fly' },
  tamamushi: { style: 'fly' },
  miyamakuwagata: { style: 'walk' },
  herakuresu: { style: 'walk' },
  gohonzuno: { style: 'walk' },
  // ハンミョウの なかまは 走るのが とても はやい（とべない オオエンマハンミョウも）
  ooenmahanmyou: { style: 'walk', pace: 1.08 },
  mitsubachi: { style: 'fly', nectar: true },
  afurikamitsubachi: { style: 'fly', nectar: true },
  oosuzumebachi: { style: 'fly' },
  // 蚊も ハエも ふだんは 花の みつを すう
  hitosujishimaka: { style: 'fly', nectar: true },
  hirozukinbae: { style: 'fly', nectar: true },
  // ツェツェバエは オスも メスも 血だけを のむ（みつは すわない）
  tsetsebae: { style: 'fly' },
  kurooari: { style: 'walk' },
  hiari: { style: 'walk' },
  hakiriari: { style: 'walk' },
  guntaiari: null,
  sashihariari: { style: 'walk' },
  burudogguari: { style: 'walk' },
  hotaru: { style: 'fly' },
  enmakorogi: { style: 'hop' },
  dangomushi: { style: 'slow' },
  mimizu: { style: 'slow', rain: true },
  // ヤスデは 雨が つづくと たくさん 出て くる
  yakeyasude: { style: 'slow', rain: true },
  // ヤマビルは しゃくとりで すすみ、雨の 日や 雨あがりに よく うごく
  yamabiru: { style: 'slow', rain: true },
  // マダニは 草の 上で じっと まつ。歩くのは ゆっくり
  madani: { style: 'slow' },
  jorougumo: { style: 'walk' },
  // アシダカグモは 家の 中で いちばん はやく 走る クモの ひとつ
  ashidakagumo: { style: 'walk', pace: 1.08 },
  seakagokegumo: { style: 'walk' },
  kabakikomachigumo: { style: 'walk' },
  kurodokushibogumo: { style: 'walk', pace: 1.04 },
  tarantula: { style: 'walk', pace: 0.94 },
  ruburon: { style: 'walk', pace: 0.94 },
  oomukade: { style: 'walk', pace: 1.04 },
  konohamushi: { style: 'slow' },
  // カエルは およぐのも じょうず。雨の 日は げんき
  amagaeru: { style: 'hop', rain: true, good: ['water', 'mud'] },
  katatsumuri: { style: 'slow', rain: true },
};

/**
 * 地形ごとの はやさ（1 が ふつう）。どの 動きかたにも とくいな 地形が あり、コースは 毎回 かわる。
 * 平均は どれも ほぼ 1 に そろえて、どの 子も 勝てる ように する（Vitest で 勝率を 確かめる）。
 */
export const TERRAIN_SPEED: Record<Terrain, Record<RaceStyle, number>> = {
  path: { fly: 1.0, hop: 0.97, walk: 1.07, swim: 0.88, slow: 0.86 },
  grass: { fly: 1.0, hop: 1.3, walk: 0.9, swim: 0.85, slow: 0.95 },
  water: { fly: 1.3, hop: 0.8, walk: 0.75, swim: 2.2, slow: 0.75 },
  sand: { fly: 1.0, hop: 0.9, walk: 1.3, swim: 0.85, slow: 0.8 },
  hill: { fly: 1.1, hop: 0.97, walk: 1.0, swim: 0.85, slow: 1.2 },
  flowers: { fly: 1.05, hop: 1.0, walk: 1.0, swim: 0.85, slow: 1.0 },
  // おちば：落ち葉の 下で くらす ダンゴムシ・ヤスデ・ミミズは すいすい。はねる 子は 葉が ずれて ふんばれない
  leaves: { fly: 1.0, hop: 0.85, walk: 1.05, swim: 0.8, slow: 1.3 },
  // どろんこ：ぬれた 土は ねんえきで すべる 子が とくい。あしの ある 子は ぬかるんで おそい。ゲンゴロウは ぬれて いれば まあまあ
  mud: { fly: 1.0, hop: 0.85, walk: 0.8, swim: 1.1, slow: 1.3 },
  // いしころ：石から 石へ はねて いける。はう 子は でこぼこを のりこえて たいへん
  rocks: { fly: 1.0, hop: 1.3, walk: 0.95, swim: 0.8, slow: 0.8 },
  // まるたばし：小川に かかった 丸太。あるく 子は わたれる、はねる 子は ほそくて こわごわ、とぶ 子は 小川の 上を こえる、
  // およぐ 子は 下の 小川を およぐ
  log: { fly: 1.1, hop: 0.85, walk: 1.25, swim: 1.6, slow: 0.95 },
};

/** とくいな 地形と みなす はやさ（予想の ヒントに 出す） */
export const GOOD_SPEED = 1.2;

export const TERRAIN: Record<Terrain, { label: string }> = {
  path: { label: 'つちの みち' },
  grass: { label: 'くさむら' },
  water: { label: 'みずたまり' },
  sand: { label: 'すなの みち' },
  hill: { label: 'のぼりざか' },
  flowers: { label: 'はなばたけ' },
  leaves: { label: 'おちば' },
  mud: { label: 'どろんこ' },
  rocks: { label: 'いしころ' },
  log: { label: 'まるたばし' },
};

export interface VenueDef {
  label: string;
  /** この 会場で 出る 地形（ここから 4 つ。会場らしい ものを ならべる） */
  terrains: Terrain[];
}

/** 会場。景色・光は 3D（`RaceScene`）、地形の 出かたは ここ */
export const VENUES: Record<Venue, VenueDef> = {
  meadow: { label: 'はらっぱ', terrains: ['grass', 'water', 'sand', 'hill', 'flowers', 'rocks'] },
  sunset: { label: 'ゆうやけの はらっぱ', terrains: ['grass', 'water', 'hill', 'flowers', 'sand', 'mud'] },
  forest: { label: 'もりの こみち', terrains: ['leaves', 'mud', 'log', 'hill', 'grass', 'rocks'] },
  river: { label: 'かわら', terrains: ['rocks', 'water', 'sand', 'log', 'grass', 'mud'] },
  farm: { label: 'はたけ', terrains: ['mud', 'grass', 'flowers', 'sand', 'hill', 'leaves'] },
};

export const VENUE_ORDER: Venue[] = ['meadow', 'forest', 'river', 'farm', 'sunset'];

/** 地形に 入った ときの ひとこと（とくい・にがて）。ない 組みあわせは だまって 走る */
export const TERRAIN_LINE: Partial<Record<Terrain, Partial<Record<RaceStyle, string>>>> = {
  grass: {
    hop: 'くさむらを ぴょーんと とびこえる！',
    walk: 'くさを かきわけて すすむよ',
  },
  water: {
    fly: 'みずの うえを すいーっと とんでいく！',
    swim: 'みずの なかは すいすい！',
    hop: 'みずたまりは にがて… ぴょんぴょん わたるよ',
    walk: 'みずは にがて… そろり そろり',
    slow: 'みずたまりの ふちを まわりみち',
  },
  sand: {
    walk: 'すなの みちを すたすた はしる！',
    swim: 'りくの うえは よちよち',
  },
  hill: {
    slow: 'さかみちも くっついて ぐんぐん のぼる',
    fly: 'さかの うえを ひとっとび！',
  },
  leaves: {
    slow: 'おちばの なかは おうちみたい！ すいすい',
    hop: 'おちばが ずれて ふんばれない…',
  },
  mud: {
    slow: 'ぬるぬる どろんこ、すべって すいすい！',
    walk: 'どろんこで あしが ぬかるむ…',
    hop: 'どろんこで ぴょんと とべない…',
  },
  rocks: {
    hop: 'いしから いしへ ぴょん ぴょん！',
    slow: 'でこぼこ いしころ、よいしょ よいしょ',
  },
  log: {
    walk: 'まるたの はしを すたすた わたる！',
    swim: 'はしの したの おがわを すいすい！',
    hop: 'ほそい まるた… こわごわ わたるよ',
  },
};

/** その 子の とくいな 地形の ひとこと（カエルの みず など、動きかたと ちがう とくい） */
export const GOOD_LINE: Partial<Record<Terrain, string>> = {
  water: 'みずたまりを すいすい およぐよ',
  mud: 'どろんこ だいすき！ ぴょこぴょこ すすむ',
};

export interface HappeningDef {
  label: string;
  /** 続く 秒数 */
  seconds: number;
  /** 動きかたごとの はやさ（書いて いない 動きかたは 1） */
  speed: Partial<Record<RaceStyle, number>>;
  /** 雨が すきな 子の はやさ */
  rainLover?: number;
}

export const HAPPENINGS: Record<Happening, HappeningDef> = {
  // かぜに あおられて とぶ 虫は すすめない
  wind: { label: 'かぜが ふいた！ とぶ むしは おされて たいへん', seconds: 2.6, speed: { fly: 0.35 } },
  // 雨の 日は カタツムリ・ミミズ・カエルが げんき。とぶ 虫は 雨やどり
  rain: { label: 'あめが ふってきた！ あめが すきな むしは げんき', seconds: 4.5, speed: { fly: 0.65, slow: 1.15 }, rainLover: 1.7 },
  // 鳥の かげが とおると、虫は じっと かたまって やりすごす
  bird: { label: 'とりの かげ！ みんな じっと かくれて', seconds: 1.8, speed: { fly: 0, hop: 0, walk: 0, swim: 0, slow: 0.5 } },
  // どんぐりが ころがって きて 1 ぴきが びっくり
  acorn: { label: 'どんぐりが ころころ！ びっくり', seconds: 1.4, speed: {} },
};

/** 花の みつを すう 時間（はなばたけで 1 回） */
export const NECTAR_SECONDS = 1.6;
