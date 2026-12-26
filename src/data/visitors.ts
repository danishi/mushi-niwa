/**
 * にわに ときどき 来る「おきゃくさん」。育てる ことは できないが、見つけて タップすると ずかんに のる。
 * 事実は docs/visitors-research.md（-2〜-15 も）の 出典つき 調査に もとづく。
 */
export type VisitorId =
  | 'shiokara'
  | 'monshiro'
  | 'tonosama'
  | 'dangomushi'
  | 'aburazemi'
  | 'akiakane'
  | 'kanabun'
  | 'kurooari'
  | 'shouryou'
  | 'hotaru'
  | 'enmakorogi'
  | 'jorougumo'
  | 'katatsumuri'
  | 'oniyanma'
  | 'hakiriari'
  | 'oosuzumebachi'
  | 'guntaiari'
  | 'hiari'
  | 'sashihariari'
  | 'burudogguari'
  | 'seakagokegumo'
  | 'oomukade'
  | 'kurodokushibogumo'
  | 'kabakikomachigumo'
  | 'ruburon'
  | 'tarantula'
  | 'herakuresu'
  | 'ooenmahanmyou'
  | 'mimizu'
  | 'ashidakagumo'
  | 'tamamushi'
  | 'konohamushi'
  | 'amagaeru'
  | 'miyamakuwagata'
  | 'minminzemi'
  | 'mitsubachi'
  | 'afurikamitsubachi'
  | 'gohonzuno'
  | 'oosukashiba'
  | 'yonagunisan'
  | 'iraga'
  | 'hitosujishimaka'
  | 'hirozukinbae'
  | 'kirigirisu'
  | 'saddleback'
  | 'yakeyasude'
  | 'yamabiru'
  | 'madani'
  | 'tsetsebae'
  | 'kuwaedashaku';

export interface VisitorDef {
  id: VisitorId;
  name: string;
  kana: string;
  scientific: string;
  /** どこに 来るか（air: 空中で ホバリング / ground: 上の 段の 板の 上 / post: 棚の 奥の 板に とまる） */
  where: 'air' | 'ground' | 'post';
  /** タップした ときの 反応（fly: とんで いく / hop: はねて いく / walk: あるいて いく / curl: まるまる・ひっこむ / stay: そのまま じっと / warn: 大あごを ならして おどかしてから とんで いく） */
  react: 'fly' | 'hop' | 'walk' | 'curl' | 'stay' | 'warn';
  /** warn の ときの 音（オオスズメバチは 大あごの カチカチ、サシハリアリは おなかを こする キーキー、ヒアリは 針を 見せる シュッ、アフリカナイズドミツバチは はおとの ブーン） */
  warnSfx?: 'clack' | 'squeak' | 'whoosh' | 'buzz';
  /** はねで とぶ（帰る ときに とんで いく） */
  flier: boolean;
  /** 来る 時間（夜は 暗いので night と any の 子だけ） */
  time: 'day' | 'night' | 'any';
  /** いる あいだ ときどき 鳴く（cicada: アブラゼミ / minmin: ミンミンゼミ / chirp: コオロギ / gichon: キリギリス / croak: カエル / whine: 蚊の はおと） */
  call?: 'cicada' | 'minmin' | 'chirp' | 'gichon' | 'croak' | 'whine';
  /** 豆知識（ルビ記法） */
  facts: string[];
  /** 幼虫の 豆知識（ガ・蚊・ハエ。幼虫の すがたは ずかんでだけ 見られる。モデルは VISITOR_LARVAE） */
  larvaFacts?: string[];
  /** 幼虫の すがたで 来る 子（サドルバックキャタピラー・クワエダシャク）の おとなの 豆知識（ずかんでだけ 見られる。モデルは VISITOR_ADULTS） */
  adultFacts?: string[];
  /** 血を すって ふくらんだ すがたの 豆知識（ヤマビル・マダニ。ずかんでだけ 見られる。モデルは VISITOR_FED） */
  fedFacts?: string[];
  notInsect?: string;
  /**
   * 豆知識の 1 つめが 安全の 話（見つけた ときは notInsect より 先に 読む）。
   * 'larva' は 幼虫だけが 危ない 子（イラガ）：おとなの 絵では「さわっちゃ いけない」クイズの 正解にも、さわって よい 子にも しない
   */
  safety?: true | 'larva';
  /** さわると くさい・しげきの ある しるを 出す 子（ヤスデ）。「さわっちゃ いけない」クイズで さわって よい 子に しない */
  irritant?: true;
  /** さわって よいか 出典で 確かめられて いない 子（シャクトリムシ）。「さわっちゃ いけない」クイズでは 正解にも、さわって よい 子にも しない */
  touchUnsure?: true;
  /** 日本には すんで いない 子の 説明（ずかんに 出す。ルビ記法） */
  abroad?: string;
  /** 大人向けの 注意（ずかんの「おとなの かたへ」に 出す） */
  caution?: string;
  color: string;
  /** 3D の 大きさ（育てる 虫と 見た目の 大きさを そろえる） */
  scale: number;
  sources: string[];
}

export const VISITORS: Record<VisitorId, VisitorDef> = {
  shiokara: {
    id: 'shiokara',
    name: 'シオカラトンボ',
    kana: 'しおからとんぼ',
    scientific: 'Orthetrum albistylum speciosum',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'オスは おとなに なると、しおを ふいたように しろっぽく なるよ。めは みずいろだよ。メスは むぎわらいろで「ムギワラトンボ」とも よばれるよ',
      '{幼虫|ようちゅう}の ヤゴは、いけや たんぼの みずの なかで くらすよ',
    ],
    color: '#a9bcc6',
    scale: 1.4,
    sources: ['https://kotobank.jp/word/%E3%81%97%E3%81%8A%E3%81%8B%E3%82%89%E3%81%A8%E3%82%93%E3%81%BC-3153846', 'https://www.env.go.jp/content/900540369.pdf'],
  },
  monshiro: {
    id: 'monshiro',
    name: 'モンシロチョウ',
    kana: 'もんしろちょう',
    scientific: 'Pieris rapae',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      '{幼虫|ようちゅう}は キャベツなど アブラナの なかまの はを たべる あおむしだよ',
      'まえの はねに くろい もんが ふたつ あるよ。それで「もんしろちょう」って いうんだよ',
    ],
    color: '#e9e6da',
    scale: 1.5,
    sources: ['https://kotobank.jp/word/%E7%B4%8B%E7%99%BD%E8%9D%B6', 'https://www.pref.shimane.lg.jp/industry/norin/gijutsu/nougyo_tech/byougaityuu/byougaityuu-index/kyabetu/ky-monshiro.html'],
  },
  tonosama: {
    id: 'tonosama',
    name: 'トノサマバッタ',
    kana: 'とのさまばった',
    scientific: 'Locusta migratoria',
    where: 'ground',
    react: 'hop',
    flier: true,
    time: 'day',
    facts: ['ふとくて ながい うしろあしで ぴょーんと はねて、はねを ひろげて とおくまで とぶよ', 'みどりいろの こと ちゃいろの こが いるよ'],
    color: '#7b9442',
    scale: 1.6,
    sources: ['https://kotobank.jp/word/%E3%83%88%E3%83%8E%E3%82%B5%E3%83%9E%E3%83%90%E3%83%83%E3%82%BF-3160908', 'https://kotobank.jp/word/%E9%A3%9B%E8%9D%97'],
  },
  dangomushi: {
    id: 'dangomushi',
    name: 'オカダンゴムシ',
    kana: 'おかだんごむし',
    scientific: 'Armadillidium vulgare',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'any',
    facts: ['さわると くるんと まるく なるよ', 'あしは 14ほん あるよ。こんちゅうの あしは 6ぽんだから、かぞえて くらべて みてね'],
    notInsect: 'こんちゅうでは なくて、エビや カニの なかま（{甲殻類|こうかくるい}）だよ',
    color: '#6b6a66',
    scale: 3.6,
    sources: ['https://www.city.nagoya.jp/kenkofukushi/eisei/1015269/1034848/1015298/1034491/1015373.html', 'https://kotobank.jp/word/%E5%9B%A3%E5%AD%90%E8%99%AB'],
  },
  aburazemi: {
    id: 'aburazemi',
    name: 'アブラゼミ',
    kana: 'あぶらぜみ',
    scientific: 'Graptopsaltria nigrofuscata',
    where: 'post',
    react: 'fly',
    flier: true,
    time: 'day',
    call: 'cicada',
    facts: [
      'はねが ちゃいろで、すけて いないよ。クマゼミの はねは すけて いるから、くらべて みてね',
      '{幼虫|ようちゅう}は つちの なかで なんねんも くらすよ',
      'なくのは オスだけ。「ジージリジリ」と なくよ',
    ],
    color: '#7a5130',
    scale: 1.7,
    sources: ['https://kotobank.jp/word/%E6%B2%B9%E8%9D%89', 'https://www.city.meguro.tokyo.jp/midori/kurashi/kankyou/semi.html'],
  },
  akiakane: {
    id: 'akiakane',
    name: 'アキアカネ',
    kana: 'あきあかね',
    scientific: 'Sympetrum frequens',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'なつの あいだは すずしい やまで すごして、あきに さとへ おりてくるよ',
      'オスは おとなに なると、おなかが まっかに なるよ。むねの よこは あかく ならないよ',
      'たんぼで うまれた たまごの まま、ふゆを こすよ',
    ],
    color: '#c8321e',
    scale: 1.7,
    sources: [
      'https://kotobank.jp/word/%E3%81%82%E3%81%8D%E3%81%82%E3%81%8B%E3%81%AD-3140629',
      'https://kotobank.jp/word/%E3%81%AA%E3%81%A4%E3%81%82%E3%81%8B%E3%81%AD-3161934',
      'https://fncc.pref.fukui.lg.jp/wp-content/uploads/2019/09/2018akatonbo_kekka.pdf',
      'https://www.city.akita.lg.jp/kurashi/recycle/1006075/1045739.html',
    ],
  },
  kanabun: {
    id: 'kanabun',
    name: 'カナブン',
    kana: 'かなぶん',
    scientific: 'Pseudotorynorrhina japonica',
    where: 'post',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      '{木|き}の しる（じゅえき）や、じゅくした くだものに あつまるよ',
      'かたい はねは ほとんど ひらかずに、その したから はねを だして ブーンと とぶよ',
      'からだは どういろや みどりいろに ぴかぴか ひかるよ',
    ],
    color: '#6a6a2a',
    scale: 1.9,
    sources: ['https://kotobank.jp/word/%E3%81%8B%E3%81%AA%E3%81%B6%E3%82%93-3147522', 'https://kotobank.jp/word/%E3%81%AF%E3%81%AA%E3%82%80%E3%81%90%E3%82%8A-3163537'],
  },
  kurooari: {
    id: 'kurooari',
    name: 'クロオオアリ',
    kana: 'くろおおあり',
    scientific: 'Camponotus japonicus',
    where: 'ground',
    react: 'walk',
    flier: false,
    time: 'day',
    facts: [
      'つちの なかに ふかい すを つくって、みんなで くらしているよ',
      'アリも こんちゅう。からだは あたま・むね・はらの 3つ、あしは 6ぽんだよ',
      'アブラムシから あまい みつを もらうかわりに、テントウムシから まもってあげるよ',
    ],
    caution: '毒針はありませんが、つかまえるとかむことがあります。そっと観察しましょう。',
    color: '#2a2626',
    scale: 3.4,
    sources: [
      'https://kotobank.jp/word/%E3%81%8F%E3%82%8D%E3%81%8A%E3%81%8A%E3%81%82%E3%82%8A-3150287',
      'https://web.tohoku.ac.jp/garden/aobayama/102Camponotus.html',
      'https://chushikoku.env.go.jp/blog/2014/07/1276.html',
    ],
  },
  shouryou: {
    id: 'shouryou',
    name: 'ショウリョウバッタ',
    kana: 'しょうりょうばった',
    scientific: 'Acrida cinerea',
    where: 'ground',
    react: 'hop',
    flier: true,
    time: 'day',
    facts: [
      'オスは とぶときに はねを うちあわせて「キチキチ」と おとを だすよ',
      'メスは オスの 2ばいくらい おおきいよ',
      'あたまが ながい さんかくに つきでていて、からだが ほそながいよ',
    ],
    color: '#7aa848',
    scale: 2.2,
    sources: ['https://kotobank.jp/word/%E3%81%97%E3%82%88%E3%81%86%E3%82%8A%E3%82%88%E3%81%86%E3%81%B0%E3%81%A4%E3%81%9F-3154671'],
  },
  hotaru: {
    id: 'hotaru',
    name: 'ゲンジボタル',
    kana: 'げんじぼたる',
    scientific: 'Luciola cruciata',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'night',
    facts: [
      'おしりを ひからせて、なかまに あいずを おくるよ。オスは とびながら ひかって、メスは はっぱの うえで まっているよ',
      '{幼虫|ようちゅう}は きれいな かわの なかで、カワニナと いう まきがいを たべて そだつよ',
      'ひがしと にしで、ひかる はやさが ちがうと いわれているよ',
    ],
    caution: '実際には、きれいな川の近くでしか見られません。観察では捕まえず、懐中電灯を向けないようにしましょう。ほかの地域のホタルを移して放さないでください。',
    color: '#2a2a1a',
    scale: 3.4,
    sources: [
      'https://kotobank.jp/word/%E6%BA%90%E6%B0%8F%E8%9B%8D-492148',
      'https://www.town.tatsuno.lg.jp/gyosei/soshiki/sangyoshinkoka/kankosite/1/1208.html',
      'https://www.city.akita.lg.jp/kurashi/recycle/1006075/1006103.html',
      'https://hp.brs.nihon-u.ac.jp/~baehozen/imgs/theme/h26/1503yr/26_y01.pdf',
    ],
  },
  enmakorogi: {
    id: 'enmakorogi',
    name: 'エンマコオロギ',
    kana: 'えんまこおろぎ',
    scientific: 'Teleogryllus emma',
    where: 'ground',
    react: 'hop',
    flier: false,
    time: 'night',
    call: 'chirp',
    facts: [
      'オスだけが はねを こすりあわせて「コロコロリー」と なくよ。メスは なかないよ',
      'かおが えんまさまに にているから この なまえが ついたよ',
      'みみは まえあしに あるよ',
    ],
    color: '#3a2618',
    scale: 2.3,
    sources: [
      'https://kotobank.jp/word/%E3%81%88%E3%82%93%E3%81%BE%E3%81%93%E3%81%8A%E3%82%8D%E3%81%8E-3145792',
      'https://kotobank.jp/word/%E9%96%BB%E9%AD%94%E8%9F%8B%E8%9F%80-448217',
      'https://www.skr.mlit.go.jp/kagawa/river/tanken/no65/no65.htm',
      'https://biodiversity.pref.fukuoka.lg.jp/rdb/kids/detail/5/61',
    ],
  },
  jorougumo: {
    id: 'jorougumo',
    name: 'ジョロウグモ',
    kana: 'じょろうぐも',
    scientific: 'Trichonephila clavata',
    where: 'post',
    // 触ったときの 反応は 出典が ないので、じっと している だけに する
    react: 'stay',
    flier: false,
    time: 'any',
    facts: [
      'きんいろの いとで、おおきな あみを はるよ。よこから みると 3まいに かさなって みえるよ',
      'おおきいのは メス。ちいさい オスは メスの あみの すみっこで くらしているよ',
    ],
    notInsect: 'こんちゅうでは なくて クモの なかま。あしは 8ほん、からだは 2つに わかれているよ',
    caution: '人間には無害です。おなか側の赤い模様で毒グモのセアカゴケグモとまちがわれますが、黄色い横じまと高い位置の円い網で見分けられます。素手ではつかまないようにしましょう。旧学名は Nephila clavata です。',
    color: '#e6c53a',
    scale: 1.7,
    sources: [
      'https://kotobank.jp/word/%E3%81%98%E3%82%88%E3%82%8D%E3%81%86%E3%81%90%E3%82%82-3155775',
      'https://kotobank.jp/word/%E3%81%8F%E3%82%82-3149858',
      'https://wsc.nmbe.ch/species/22434',
      'https://www.city.honjo.lg.jp/kankyo_machizukuri/kankyo_petto/eko_kankyohozen/1413873489620.html',
      'https://biodiversity.pref.fukuoka.lg.jp/futsushu/picturebook/jyorougumo.html',
    ],
  },
  katatsumuri: {
    id: 'katatsumuri',
    name: 'カタツムリ',
    kana: 'かたつむり',
    scientific: 'Acusta despecta sieboldiana（ウスカワマイマイ）',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'any',
    facts: [
      'ながい つのの さきに めが あるよ',
      'さわると からだを からの なかに ひっこめるよ。あめの ひは ひるまでも でてくるよ',
      'さむいときや かわいたときは、からの くちに まくを はって やすむよ',
    ],
    notInsect: 'こんちゅうでは なくて、かいの なかま。おなかの ひらたい「あし」で すべるように すすむよ',
    caution: '広東住血線虫という寄生虫がいることがあります。なるべく直接さわらず、さわったら必ず手をよく洗いましょう。',
    color: '#c9a565',
    scale: 2.9,
    sources: [
      'https://kotobank.jp/word/%E3%81%86%E3%81%99%E3%81%8B%E3%82%8F%E3%81%BE%E3%81%84%E3%81%BE%E3%81%84-3144288',
      'https://kotobank.jp/word/%E3%81%8B%E3%81%9F%E3%81%A4%E3%82%80%E3%82%8A-701463',
      'https://www.city.urasoe.lg.jp/sites/urasoe-envmap/daikouen/daikouen-kata.htm',
      'https://www.forth.go.jp/moreinfo/topics/name15.html',
    ],
  },
  oniyanma: {
    id: 'oniyanma',
    name: 'オニヤンマ',
    kana: 'おにやんま',
    scientific: 'Anotogaster sieboldii',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'にほんで いちばん おおきな トンボだよ。くろい からだに きいろい しましまが あるよ',
      'みどりいろの おおきな めは、あたまの てっぺんで ちょこっとだけ くっついて いるよ',
      'オスは みちや ながれの うえを、いったり きたり して とぶよ',
    ],
    caution: '幼虫は、きれいな小さい流れの砂の中で数年かけて育ちます。成虫は捕まえずに観察しましょう。',
    color: '#e2c23a',
    scale: 2.0,
    sources: [
      'https://kotobank.jp/word/%E3%81%8A%E3%81%AB%E3%82%84%E3%82%93%E3%81%BE-3146475',
      'https://kotobank.jp/word/%E9%AC%BC%E8%9C%BB%E8%9C%93-453747',
      'https://www.honda.co.jp/outdoor/knowledge/adventure/picture-book/oniyanma/',
    ],
  },
  hakiriari: {
    id: 'hakiriari',
    name: 'ハキリアリ',
    kana: 'はきりあり',
    scientific: 'Atta sexdens',
    where: 'ground',
    react: 'walk',
    flier: false,
    time: 'day',
    facts: [
      'はっぱを きりとって、すに はこぶよ。でも はっぱは たべないで、はっぱの うえで キノコの なかまを そだてて、それを たべるんだよ',
      'きった はっぱを あたまの うえに かかげて はこぶから、「パラソルアリ」とも よばれるよ',
      'おなじ すに、ちいさい こから あたまの おおきい こまで、いろんな おおきさの はたらきアリが いるよ。おおきさで しごとが ちがうんだよ',
    ],
    abroad: 'ハキリアリは にほんには いないよ。うみの ずっと むこうの、みなみアメリカの あつい もりに すんで いるんだ。にほんでは、{動物園|どうぶつえん}で みられる ところが あるよ',
    caution:
      '中南米の熱帯にすむアリで、日本の野外にはいません。葉を切るため、逃げ出すと植物や農業に大きな影響を与えるおそれがあり、輸入・飼育には農林水産省の許可が必要です。国内で生きたハキリアリを展示しているのは多摩動物公園だけです（2025年現在、同園の発表による）。原産地では、大きな働きアリにかまれると強く痛むことがあります。',
    color: '#8c3b18',
    scale: 3.0,
    sources: [
      'https://www.tokyo-zoo.net/tama/encyclopedia/leaf-cutter-ant/index.html',
      'https://www.tokyo-zoo.net/topic/topics_detail?kind=news&inst=tama&link_num=28530',
      'https://kotobank.jp/word/%E3%81%AF%E3%81%8D%E3%82%8A%E3%81%82%E3%82%8A-3163272',
      'https://kotobank.jp/word/%E8%91%89%E5%88%87%E8%9F%BB-600009',
    ],
  },
  oosuzumebachi: {
    id: 'oosuzumebachi',
    name: 'オオスズメバチ',
    kana: 'おおすずめばち',
    scientific: 'Vespa mandarinia',
    where: 'post',
    react: 'warn',
    flier: true,
    time: 'day',
    facts: [
      'おおきな ハチを みつけたら、てで はらったり、はしったり しないで、ゆっくり そっと はなれようね',
      'あごを「カチカチ」と ならすのは、「こっちに こないで」の あいずだよ',
      'せかいで いちばん おおきな スズメバチだよ。つちの なかに おおきな すを つくるよ',
    ],
    caution:
      'とても強い毒をもつハチです。刺されると激しく痛み、体質によってはアナフィラキシー（じんましん、息苦しさ、めまいなど）で命にかかわることがあります。刺されたら流水で洗いながら毒をしぼり出して冷やし、医療機関を受診してください。息苦しさなど全身の症状が出たら、ためらわず119番で救急車を呼んでください。特に危ないのは巣が大きくなる9〜10月です。手で払ったり走ったりせず、ゆっくり離れましょう。黒い服や香水はハチを刺激します。巣を見つけても自分で壊さず、自治体の窓口や専門業者に相談してください。',
    color: '#e59b25',
    scale: 2.4,
    sources: [
      'https://kotobank.jp/word/%E3%81%99%E3%81%9A%E3%82%81%E3%81%B0%E3%81%A1-3156198',
      'https://www.pref.yamaguchi.lg.jp/uploaded/attachment/78222.pdf',
      'https://www.pref.toyama.jp/documents/25936/suzumebati.pdf',
      'https://www.city.chiba.jp/faq/hokenfukushi/iryoeisei/hokenjo/kankyo/986.html',
    ],
  },
  guntaiari: {
    id: 'guntaiari',
    name: 'グンタイアリ',
    kana: 'ぐんたいあり',
    scientific: 'Eciton burchellii',
    where: 'ground',
    react: 'walk',
    flier: false,
    time: 'day',
    facts: [
      'きまった すを つくらないで、なんじゅうまんびきも ぎょうれつに なって、かりを しながら いどうするよ',
      'とまる ときは、はたらきアリどうしが からだを つなぎあって、じょおうや ようちゅうを まもる「いきた す」を つくるよ',
      'あたまの おおきな へいたいアリは、かまの ような ながい おおあごを もって いるよ',
      'めは とても ちいさくて、においの みちしるべを たどって すすむよ',
    ],
    abroad: 'グンタイアリは にほんには いないよ。なかアメリカや みなみアメリカの あつい もりに すんで いるんだ',
    caution: '中南米の熱帯林にすむアリで、日本の野外にはいません。大あごが鋭く、かまれたときに無理に引き離すと皮膚が切れることがあります。',
    color: '#7a4a22',
    scale: 1.8,
    sources: [
      'https://kotobank.jp/word/%E8%BB%8D%E9%9A%8A%E8%9F%BB-685908',
      'https://kotobank.jp/word/%E3%81%95%E3%81%99%E3%82%89%E3%81%84%E3%81%82%E3%82%8A-3152940',
      'https://en.wikipedia.org/wiki/Eciton_burchellii',
    ],
  },
  hiari: {
    id: 'hiari',
    name: 'ヒアリ',
    kana: 'ひあり',
    scientific: 'Solenopsis invicta',
    where: 'ground',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: false,
    time: 'day',
    facts: [
      'あかちゃいろの ちいさな アリを みつけたら、さわらないで おとなに しらせてね',
      'おしりに どくの はりが あって、さされると やけどの ように いたいよ',
      'もとは みなみアメリカの アリ。にもつに まぎれて、にほんの みなとで みつかる ことが あるよ',
      'ひろい くさちに、つちで ドームの ような アリづかを つくるよ',
    ],
    abroad: 'ヒアリは もともと にほんには いないよ。とおくの くにから、にもつに まぎれて やって くる ことが あるんだ',
    caution:
      '南米原産の特定外来生物（2022年に要緊急対処特定外来生物に指定）で、毒針で刺します。日本では港のコンテナなどで見つかっています。体長2.5〜6mmほどの赤茶色のアリで見分けが難しいため、疑わしいアリは素手でさわらず、環境省ヒアリ相談ダイヤル（0570-046-110）や市町村に連絡してください。生きたまま持ち運ぶことは法律で禁止されています。刺されたら20〜30分は安静にして様子を見て、じんましん・息苦しさ・激しい動悸・めまいなどが出たら、すぐに医療機関を受診してください。',
    color: '#a8461f',
    scale: 2.6,
    sources: [
      'https://kotobank.jp/word/%E7%81%AB%E8%9F%BB-1819936',
      'https://www.pref.ibaraki.jp/seikatsukankyo/shizen/tayousei/alien_species/fire_ants/fire_ants.html',
      'https://www.env.go.jp/nature/intro/2outline/attention/hiari.html',
      'https://www.env.go.jp/content/900509628.pdf',
    ],
  },
  sashihariari: {
    id: 'sashihariari',
    name: 'サシハリアリ',
    kana: 'さしはりあり',
    scientific: 'Paraponera clavata',
    where: 'post',
    react: 'warn',
    warnSfx: 'squeak',
    flier: false,
    time: 'any',
    facts: [
      'さされると とても いたい アリだよ。いたみが まるいちにち つづくから「24じかんアリ」とも よばれるよ。みつけても さわらないでね',
      'からだの ながさが 2〜3センチも ある、おおきな アリだよ',
      'すは きの ねもとに つくって、きに のぼって あまい しるや ちいさな むしを あつめるよ',
      'じゃまを されると、おなかを こすって キーキーと おとを たてるよ',
    ],
    abroad: 'サシハリアリは にほんには いないよ。なかアメリカや みなみアメリカの あつい もりに すんで いるんだ',
    caution:
      '中南米（ニカラグア〜パラグアイ）の熱帯雨林にすむアリで、日本にはいません。刺されたときの痛みは昆虫の中で最も強い部類とされ、痛みが長く続くことから「24時間アリ」と呼ばれます。巣に近づくと激しく守ります。旅行先などで見かけても、さわったり巣に近づいたりしないでください。',
    color: '#3a1a12',
    scale: 3.4,
    sources: [
      'https://ja.wikipedia.org/wiki/%E3%82%B5%E3%82%B7%E3%83%8F%E3%83%AA%E3%82%A2%E3%83%AA',
      'https://ticotimes.net/?p=166082',
      'https://dictionnaire-amoureux-des-fourmis.fr/UIEIS-IUSSI/IUSSI-Londres-1973/IUSSI-Londres-1973-Markl.pdf',
    ],
  },
  burudogguari: {
    id: 'burudogguari',
    name: 'ブルドッグアリ',
    kana: 'ぶるどっぐあり',
    scientific: 'Myrmecia gulosa',
    where: 'ground',
    react: 'warn',
    warnSfx: 'clack',
    flier: false,
    time: 'day',
    facts: [
      'ながい あごと、おしりに どくの はりを もって いるよ。みつけても さわらないでね',
      'めが とても おおきくて よく みえるよ。ちかづく ものを みつけると、おいかけて くる ことも あるよ',
      'ながさ 3センチにも なる、せかいでも とくに おおきな アリだよ',
      'ぎょうれつは つくらないで、1ぴきずつ かりに でかけるよ。おとなは はなの みつも すきなんだ',
      'なかまの ジャックジャンパーは、ぴょんと とびはねて むかって くるよ',
    ],
    abroad: 'ブルドッグアリは にほんには いないよ。オーストラリアに すんで いるんだ',
    caution:
      'オーストラリアにすむアリ（キバハリアリ属）で、日本にはいません。長い大あごではさみながら毒針で何度も刺し、強く痛みます。毒へのアレルギー（アナフィラキシー）で亡くなった例もあります。旅行先などで巣（地面の小さな穴や土の盛りあがり）に近づかないでください。刺されたら冷やして安静にし、じんましん・息苦しさ・めまいなどが出たら、すぐに医療機関を受診してください。',
    color: '#9a2a14',
    scale: 3.4,
    sources: [
      'https://en.wikipedia.org/wiki/Myrmecia_(ant)',
      'https://en.wikipedia.org/wiki/Myrmecia_gulosa',
      'https://australian.museum/learn/animals/insects/bull-ants/',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC3049064/',
      'https://www.newsweekjapan.jp/articles/-/4170',
    ],
  },
  seakagokegumo: {
    id: 'seakagokegumo',
    name: 'セアカゴケグモ',
    kana: 'せあかごけぐも',
    scientific: 'Latrodectus hasseltii',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'any',
    safety: true,
    facts: [
      'くろくて、せなかに あかい もようの ある クモを みつけたら、さわらないで おとなに しらせてね',
      'どくを もって いるのは メスだけ。じぶんから おそっては こないけど、さわると かまれる ことが あるよ',
      'びっくりすると あみから ぽとっと おちて、しんだ ふりを するよ',
      'みぞや うえきばちの そこ、ものの すきまなどに、ふきそくな あみを はるよ',
      'もとは オーストラリアの クモ。にもつに まぎれて にほんに やってきたよ',
    ],
    notInsect: 'こんちゅうでは なくて、クモの なかまだよ。あしは 8ほん',
    caution:
      'オーストラリア原産の特定外来生物です。1995年に大阪府などで大量に見つかり、今では各地で確認されています。毒をもつのはメスだけで、攻撃性はありませんが、素手でさわると咬まれることがあります。咬まれた直後は軽い痛みでも次第に痛みが増し、腹痛や胸痛、重いときは嘔吐・発熱・高血圧・頻脈などが起こることがあります。患部を洗い、すぐに医療機関を受診してください（重症では抗毒素血清で治療します）。側溝やプランターの底、室外機の裏などのすき間にいるので、作業のときは軍手をつけ、見つけても素手でさわらないでください。生きたまま持ち運ぶことは法律で禁止されています。',
    color: '#c8322a',
    scale: 2.6,
    sources: [
      'https://kotobank.jp/word/%E3%82%BB%E3%82%A2%E3%82%AB%E3%82%B4%E3%82%B1%E3%82%B0%E3%83%A2-176175',
      'https://kotobank.jp/word/%E3%82%B4%E3%82%B1%E3%82%B0%E3%83%A2-1537053',
      'https://www.city.chiba.jp/kankyo/kankyohozen/hozen/shizen/tokuteigairai_seakagokegumo.html',
      'https://www.city.hamamatsu.shizuoka.jp/kankyou/env/tayousei/gokegumo.html',
      'https://ir.library.osaka-u.ac.jp/repo/ouka/all/85747/makoto_142_002.pdf',
    ],
  },
  oomukade: {
    id: 'oomukade',
    name: 'ペルビアンジャイアントオオムカデ',
    kana: 'ぺるびあんじゃいあんとおおむかで',
    scientific: 'Scolopendra gigantea',
    where: 'ground',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: false,
    time: 'any',
    safety: true,
    facts: [
      'かまれると ひどい けがに なる ことも ある ムカデだよ。みつけても さわらないでね',
      'せかいで いちばん おおきい ムカデ。30センチを こえる ことも あるよ',
      'どうくつの てんじょうに うしろの あしで ぶらさがって、コウモリを つかまえる ことが あるよ',
      'あたまの すぐ うしろの あしが、どくの ある きばに なって いるよ',
      'おかあさんは たまごを だいて、こどもが じぶんで えさを とれるまで まもるよ',
    ],
    notInsect: 'こんちゅうでは なくて、ムカデの なかま（たそくるい）だよ。あしは 21〜23つい',
    abroad: 'このムカデは にほんには いないよ。みなみアメリカの きたの ほうの もりに すんで いるんだ',
    caution:
      '南米北部（ベネズエラ・コロンビア・ブラジル・トリニダードなど）の森林にすむ、世界最大のムカデです。日本の野外にはいません。頭のすぐ後ろの顎肢（がくし）に毒があり、人が咬まれると重い傷になることがあります。ベネズエラでは幼児が咬まれて亡くなった例も報告されています。見かけても素手でさわらず、咬まれたときは医療機関を受診してください。',
    color: '#8a2a16',
    // せかいで いちばん 大きい ムカデ。おきゃくさんの 中で いちばん 大きく 見せる
    scale: 1.7,
    sources: [
      'https://animaldiversity.org/accounts/Scolopendra_gigantea/',
      'https://en.wikipedia.org/wiki/Scolopendra_gigantea',
      'https://www.academia.edu/32674121',
      'https://www.discoverwildlife.com/animal-facts/insects-invertebrates/giant-centipede-facts',
    ],
  },
  kurodokushibogumo: {
    id: 'kurodokushibogumo',
    name: 'クロドクシボグモ',
    kana: 'くろどくしぼぐも',
    scientific: 'Phoneutria nigriventer',
    where: 'ground',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: false,
    time: 'night',
    safety: true,
    facts: [
      'つよい どくを もつ クモだよ。みつけても ぜったいに さわらないでね',
      'びっくりすると まえの あしを たかく もちあげて「こっちに こないで」と おどかすよ',
      'あみは はらないよ。よるに あるきまわって、えものを まちぶせするんだ',
      'ひるまは たおれた きの したや、バナナの きの あいだに かくれて いるよ',
    ],
    notInsect: 'こんちゅうでは なくて、クモの なかまだよ。あしは 8ほん',
    abroad: 'この クモは にほんには いないよ。みなみアメリカの もりや まちに すんで いるんだ',
    caution:
      '南米南部（ブラジル・ウルグアイ・パラグアイ・アルゼンチン）にすむ徘徊性のクモで、日本の野外にはいません。神経毒が強く、咬まれると激しい痛みのほか、重いときは心臓や呼吸の症状が出ることがあり、抗毒素血清で治療します。おどかされると前脚を高く上げて警告します。夜に歩きまわり、昼は倒木の下や家の中、バナナの木などにひそむため、現地ではバナナの房を扱うときなどに咬まれる事故があります。見かけても素手でさわらず、咬まれたらすぐに医療機関を受診してください。',
    color: '#5a3a24',
    scale: 1.8,
    sources: ['https://en.wikipedia.org/wiki/Phoneutria_nigriventer', 'https://www.wandering-spiders.net/phoneutria/', 'https://www.britannica.com/animal/Phoneutria-nigriventer'],
  },
  kabakikomachigumo: {
    id: 'kabakikomachigumo',
    name: 'カバキコマチグモ',
    kana: 'かばきこまちぐも',
    scientific: 'Cheiracanthium japonicum',
    where: 'ground',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: false,
    time: 'night',
    safety: true,
    facts: [
      'ススキの はが ちまきの ように まかれて いたら、なかに この クモが いるかも。さわらないでね',
      'くろい おおきな きばで かむよ。かまれると とても いたいんだ',
      'ひるまは はの なかに かくれて、よるに あるきまわって むしを つかまえるよ',
      'うまれた こグモは、おかあさんの からだを たべて おおきく なるよ',
    ],
    notInsect: 'こんちゅうでは なくて、クモの なかまだよ。あしは 8ほん',
    caution:
      '日本の平地から山地の草むらや河原にすむ毒グモです（成虫は6〜9月）。網は張らず、メスはススキなどイネ科の葉をちまき状に巻いた巣（産室）をつくり、昼はその中にひそんで夜に活動します。人を襲うことはありませんが、巻いた葉を開いたり草刈りをしたりすると咬まれることがあります。咬まれるとすぐに強く痛み、赤く腫れます。多くは数日で治まりますが、吐き気や頭痛を伴うこともあるため、自己判断せず医療機関を受診してください。草むらに入るときや草刈りのときは長袖・長ズボンを着けてください。',
    color: '#d08a3a',
    scale: 1.3,
    sources: [
      'https://www.city.setagaya.lg.jp/02245/737.html',
      'https://www.pref.chiba.lg.jp/eiken/eiseikenkyuu/kennkyuuhoukoku/documents/23-p26.pdf',
      'https://kotobank.jp/word/%E3%82%AB%E3%83%90%E3%82%AD%E3%82%B3%E3%83%9E%E3%83%81%E3%82%B0%E3%83%A2-3147582',
    ],
  },
  ruburon: {
    id: 'ruburon',
    name: 'ルブロンオオツチグモ',
    kana: 'るぶろんおおつちぐも',
    scientific: 'Theraphosa blondi',
    where: 'ground',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: false,
    time: 'night',
    safety: true,
    facts: [
      'おなかの けを とばして くるよ。めや ひふが かゆく なるから、さわらないでね',
      'おもさで せかいいちの クモ。あしを ひろげると 30センチにも なるよ',
      'おこると あしの けを こすって「シューッ」と おとを たてるよ',
      'えいごの なまえは「とりを たべる クモ」。でも とりは めったに たべないよ',
    ],
    notInsect: 'こんちゅうでは なくて、クモの なかま（タランチュラ）だよ。あしは 8ほん',
    abroad: 'この クモは にほんには いないよ。みなみアメリカの きたの ほうの もりに すんで いるんだ',
    caution:
      '南米北部（ギアナ地方・ブラジル北部・コロンビア東部・ベネズエラ南部）の熱帯雨林にすむ、体重で世界最大のクモです（最大約175g、脚を広げて約30cm）。日本の野外にはいません。毒は弱くハチに刺された程度とされますが、牙は2〜4cmあり、人の皮膚をつらぬきます。おどかされると脚の毛をこすって音を出し、腹部の刺激毛を後ろ脚で飛ばします。刺激毛は皮膚や粘膜を刺激するので、飼育個体でも素手でさわらないでください。',
    color: '#a07a4a',
    // 体重で 世界最大の クモ。おきゃくさんの クモで いちばん 大きく 見せる
    scale: 2.2,
    sources: ['https://en.wikipedia.org/wiki/Goliath_birdeater', 'https://www.nationalgeographic.com/animals/invertebrates/facts/goliath-birdeater', 'https://guinnessworldrecords.com/world-records/largest-spider'],
  },
  tarantula: {
    id: 'tarantula',
    name: 'タランチュラ',
    kana: 'たらんちゅら',
    scientific: 'Brachypelma hamorii',
    where: 'ground',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: false,
    time: 'any',
    safety: true,
    facts: [
      'おこると うしろあしで おなかの けを けりとばすよ。かゆく なるから さわらないでね',
      'メキシカンレッドニーと いう しゅるいの タランチュラ。くろい あしの ひざが オレンジいろで「レッドニー（あかい ひざ）」って いうんだよ',
      'メスは 30ねんも いきる ことが あるよ',
      'じめんに あなを ほって、なかに へやを つくって くらすよ',
    ],
    notInsect: 'こんちゅうでは なくて、クモの なかま（タランチュラ）だよ。あしは 8ほん',
    abroad: 'この クモは にほんには いないよ。メキシコの やまの もりに すんで いるんだ',
    caution:
      'メキシカンレッドニー（Brachypelma hamorii）は、メキシコ西部（コリマ・ハリスコ・ミチョアカン）の丘陵の森にすむタランチュラで、日本の野外にはいません。毒は弱くおとなしい種ですが、おどかされると咬むかわりに、腹部と後ろ脚の刺激毛（かゆみを起こす毛）をけり飛ばします。牙で咬まれると痛み、化膿することもあります。IUCNの危急種で、ワシントン条約の附属書IIに掲載されています。飼育個体でも素手でさわらないでください。',
    color: '#e0782a',
    scale: 1.9,
    sources: ['https://en.wikipedia.org/wiki/Brachypelma_hamorii'],
  },
  herakuresu: {
    id: 'herakuresu',
    name: 'ヘラクレスオオカブト',
    kana: 'へらくれすおおかぶと',
    scientific: 'Dynastes hercules',
    where: 'post',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: true,
    time: 'night',
    facts: [
      'むねの ながい つのと あたまの つので、あいてを はさんで もちあげるよ',
      'まえの はねは かわくと きいろ、しめると くろく かわるよ',
      'つのを ふくめて 18センチに なる ことも ある、せかいで いちばん おおきい なかまの カブトムシだよ',
      '{幼虫|ようちゅう}は くさった きを たべて、1ねん いじょう かけて おおきく なるよ',
    ],
    abroad: 'この カブトムシは にほんには いないよ。ちゅうおうアメリカや みなみアメリカの もりに すんで いるんだ',
    caution:
      '中南米（メキシコ南部〜ボリビア）の熱帯雨林にすむカブトムシで、日本の野外にはいません。日本では外国産のカブトムシ・クワガタとして輸入され、ペットとして売られています。野外に放すと、在来種のえさやすみかをうばったり、ダニや病気を広げたりするおそれがあるので、飼ったら最後まで飼い、決して外に放さないでください。',
    color: '#c9a83a',
    scale: 1.5,
    sources: [
      'https://animaldiversity.org/accounts/Dynastes_hercules/',
      'https://phys.org/news/2008-03-mystery-strongest-creature-world.html',
      'https://www.pref.hiroshima.lg.jp/soshiki/47/investigation-kabutokuwagata.html',
      'https://www.env.go.jp/nature/intro/4document/files/p_kabukuwa2008.pdf',
    ],
  },
  ooenmahanmyou: {
    id: 'ooenmahanmyou',
    name: 'オオエンマハンミョウ',
    kana: 'おおえんまはんみょう',
    scientific: 'Manticora sp.',
    where: 'ground',
    react: 'warn',
    warnSfx: 'clack',
    flier: false,
    time: 'any',
    facts: [
      'せかいで いちばん おおきい ハンミョウ。6センチにも なるよ',
      'オスは みぎの おおあごが ひだりより ずっと おおきいよ',
      'はねが くっついて いて とべないけど、はしるのが はやいよ',
      'めより においで えものを さがすんだって',
    ],
    abroad: 'この ハンミョウは にほんには いないよ。アフリカの みなみの ほうの かわいた くさはらに すんで いるんだ',
    caution:
      'アフリカ南部（南アフリカ・ボツワナ・ジンバブエ・モザンビーク・タンザニアなど）の半乾燥地にすむ、世界最大のハンミョウのなかま（Manticora属）です。日本の野外にはいません。毒はありませんが、大あごで咬まれるとかなり痛いので、素手でつかまないでください。',
    color: '#2a2622',
    scale: 2.8,
    sources: [
      'https://en.wikipedia.org/wiki/Manticora_(beetle)',
      'https://beetlesinthebush.com/2012/02/13/the-worlds-largest-tiger-beetle/',
      'https://ja.wikipedia.org/wiki/%E3%83%8F%E3%83%B3%E3%83%9F%E3%83%A7%E3%82%A6',
    ],
  },
  mimizu: {
    id: 'mimizu',
    name: 'ミミズ',
    kana: 'みみず',
    scientific: 'Amynthas sp.',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'night',
    facts: [
      'めは ないけど、からだで あかるさを かんじるよ',
      'おちばと つちを たべて、つちを ふかふかに して くれるよ',
      'あたまの ちかくに ある ふとい おびの ような ところで、あたまと しっぽが わかるよ',
      'ひるは つちの なか。よるや あめの ひに そとへ でて くるよ',
    ],
    notInsect: 'こんちゅうでは なくて、からだが わっかに わかれた なかま（{環形動物|かんけいどうぶつ}）だよ。あしは ないんだ',
    caution:
      '庭や畑でよく見る大きなミミズは、フトミミズのなかま（フトミミズ科）です。毒はなく、人に害はありません。皮ふで呼吸するため乾きや手の熱に弱いので、見つけたらそっと土の上にもどしてあげてください。さわったあとは手を洗いましょう。',
    color: '#9a5a64',
    scale: 2.2,
    sources: [
      'https://kotobank.jp/word/%E3%83%9F%E3%83%9F%E3%82%BA-3172356',
      'https://kotobank.jp/word/%E8%B2%A7%E6%AF%9B%E9%A1%9E-122178',
      'https://www.kyoto-u.ac.jp/sites/default/files/2023-03/2303_Sota-ea8ccf87233d332ca2141bb165ef00a2.pdf',
    ],
  },
  ashidakagumo: {
    id: 'ashidakagumo',
    name: 'アシダカグモ',
    kana: 'あしだかぐも',
    scientific: 'Heteropoda venatoria',
    where: 'post',
    react: 'walk',
    flier: false,
    time: 'night',
    facts: [
      'いえの なかで ゴキブリを つかまえて たべて くれるよ',
      'あみは はらないよ。よるに かべや てんじょうで あしを ひろげて、まちぶせ するんだ',
      'おかあさんは しろい まるい たまごの ふくろを だいて はこぶよ',
      'あしを ひろげると 10センチいじょう。いえに すむ クモでは にほんで いちばん おおきい なかまだよ',
    ],
    notInsect: 'こんちゅうでは なくて、クモの なかまだよ。あしは 8ほん',
    caution:
      '関東以南の家の中や納屋などにすむ大きなクモで、夜に壁や天井でゴキブリなどを待ちぶせして食べます（もとは熱帯から人について広がったとされます）。毒は弱く、人をおそうことはありませんが、素手でつかむと咬まれて痛むことがあります。見かけてもそっとしておいてかまいません。',
    color: '#86664a',
    scale: 1.4,
    sources: [
      'https://kotobank.jp/word/%E3%81%82%E3%81%97%E3%81%A0%E3%81%8B%E3%81%90%E3%82%82-3140830',
      'https://www.city.saitama.lg.jp/sciencenavi/kenkou/003/p048232.html',
      'https://www.city.sakai.lg.jp/kenko/kenko/sodan/gaichu/oshirase/df_filename_180124.html',
      'https://en.wikipedia.org/wiki/Heteropoda_venatoria',
    ],
  },
  tamamushi: {
    id: 'tamamushi',
    name: 'ヤマトタマムシ',
    kana: 'やまとたまむし',
    scientific: 'Chrysochroa fulgidissima',
    where: 'post',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'みどりいろに ぴかぴか ひかる からだに、あかむらさきの すじが 2ほん あるよ。みる むきで いろが かわって みえるんだ',
      'あつい はれた ひの ひるまに、{木|き}の たかい ところを びゅんびゅん とびまわるよ',
      '{幼虫|ようちゅう}は かれた {木|き}の なかを たべて すすみ、2〜3ねん かけて おとなに なるよ',
      'むかしの ひとは この はねで おてらの たからものを かざったよ。いろが ずっと かわらないんだ',
    ],
    caution:
      '本州・四国・九州の平地から低山の林にすむ、日本最大級のタマムシです。幼虫は弱った木や枯れ木の中で2〜3年かけて育つため、エノキやケヤキなどの古木・枯れ木が残る林が大切です。成虫は捕まえずに観察しましょう。美しい色は色素ではなく、はねの表面の薄い層が光を干渉させる「構造色」です。',
    color: '#1f9a55',
    scale: 1.6,
    sources: [
      'https://www.honda.co.jp/outdoor/knowledge/adventure/picture-book/yamatotamamushi/',
      'https://kotobank.jp/word/%E3%81%9F%E3%81%BE%E3%82%80%E3%81%97-1821638',
      'https://www.kobe-np.co.jp/rentoku/insects/reference/31.html',
      'https://en.wikipedia.org/wiki/Chrysochroa_fulgidissima',
      'https://kaken.nii.ac.jp/en/report/KAKENHI-PROJECT-22340121/223401212012jisseki',
    ],
  },

  konohamushi: {
    id: 'konohamushi',
    name: 'コノハムシ',
    kana: 'このはむし',
    scientific: 'Phyllium sp.',
    where: 'post',
    react: 'stay',
    flier: false,
    time: 'any',
    facts: [
      'からだも あしも ひらたくて、{木|き}の はっぱに そっくり。はっぱの すじの ような もようまで あるよ',
      'あるく ときは からだを ゆらゆら させて、かぜに ゆれる はっぱの まねを するよ',
      'ナナフシの なかまだよ。はっぱの ような のは メス。オスは ほそくて、はねで とべるんだ',
      'たまごは ちいさな たねの よう。メスは {木|き}の うえから じめんへ ぽとんと おとすよ',
    ],
    abroad: 'コノハムシは にほんには いないよ。みなみの ほうの、ひがしなんアジアなどの あつい もりに すんで いるんだ',
    caution:
      '南アジア・東南アジアからニューギニア・オーストラリア北部の熱帯林にすむ、ナナフシ目コノハムシ科の昆虫です。日本の野外にはいません。農作物や樹木の害虫になるおそれがあるため、生きたまま日本に持ち込むことは植物防疫法で禁止されています（違反すると罰則があります）。旅行先で見つけても持ち帰らないでください。',
    color: '#7fae3e',
    scale: 1.5,
    sources: [
      'https://en.wikipedia.org/wiki/Phylliidae',
      'https://ja.wikipedia.org/wiki/%E3%82%B3%E3%83%8E%E3%83%8F%E3%83%A0%E3%82%B7',
      'https://www.kqed.org/science/1947830/these-giant-leaf-insects-will-sway-your-heart',
      'https://www.maff.go.jp/pps/j/trip/memo/live_insect.html',
    ],
  },

  amagaeru: {
    id: 'amagaeru',
    name: 'ニホンアマガエル',
    kana: 'にほんあまがえる',
    scientific: 'Dryophytes japonicus',
    where: 'ground',
    react: 'hop',
    flier: false,
    time: 'any',
    call: 'croak',
    facts: [
      'ゆびの さきに まるい きゅうばんが あるよ。はっぱや ガラスにも ぴたっと くっつけるんだ',
      'まわりに あわせて、からだの いろを みどりや ちゃいろに かえられるよ',
      'あめが ふりそうに なると、オスが のどを ふくらませて「グエッ グエッ」と なくよ',
      'からだの ぬるぬるには よわい どくが あるよ。さわったら めを こすらないで、てを あらおうね',
    ],
    notInsect: 'こんちゅうでは なくて、カエルの なかま（{両生類|りょうせいるい}）だよ。こどもの ころは みずの なかの オタマジャクシなんだ',
    caution:
      '皮膚から弱い毒を出します。さわるだけなら問題ありませんが、さわった手で目や口をこすったり、傷口にふれたりすると強く痛み、目に入ると炎症を起こすことがあります。さわったら必ず石けんで手を洗ってください。カエルは乾燥や人の体温に弱いので、長くにぎらず、観察したら元の場所に戻しましょう。なお2025年、東日本の集団は別種「ヒガシニホンアマガエル（Dryophytes leopardus）」として記載されました（旧学名は Hyla japonica）。',
    color: '#8cc63f',
    scale: 2.4,
    sources: [
      'https://ja.wikipedia.org/wiki/%E3%83%8B%E3%83%9B%E3%83%B3%E3%82%A2%E3%83%9E%E3%82%AC%E3%82%A8%E3%83%AB',
      'https://www.honda.co.jp/outdoor/adventure/nihonamagaeru.html',
      'https://amphibiansoftheworld.amnh.org/Amphibia/Anura/Hylidae/Dryophytes/Dryophytes-leopardus',
      'https://amphibiansoftheworld.amnh.org/Amphibia/Anura/Hylidae/Dryophytes/Dryophytes-japonicus',
      'https://www.pref.kagoshima.jp/bc05/hakubutsukan/iimono/documents/98090_20220828185146-1.pdf',
    ],
  },

  miyamakuwagata: {
    id: 'miyamakuwagata',
    name: 'ミヤマクワガタ',
    kana: 'みやまくわがた',
    scientific: 'Lucanus maculifemoratus',
    where: 'post',
    react: 'warn',
    warnSfx: 'whoosh',
    flier: true,
    time: 'any',
    facts: [
      'オスの あたまの うしろには、みみの ように はりだした でっぱりが あるよ',
      'オスの からだには きんいろの こまかい けが はえて いるよ。うごきまわる うちに だんだん ぬけて いくんだ',
      'なまえの「みやま」は ふかい やまの こと。すずしい やまの もりが すきで、あつさは にがてなんだ',
      'すずしい やまでは ひるも うごくよ。よるも ひるも、クヌギや コナラの じゅえきに あつまるんだ',
    ],
    caution:
      '北海道から九州の山地の広葉樹林にすむクワガタで、高温と乾燥に弱いのが特徴です。大あごではさまれると痛いので、子どもが持つときは大人が手伝ってください。採集は必要な数だけにし、幼虫が育つ朽ち木や腐葉土をこわさないようにしましょう。外国産のミヤマクワガタのなかまを飼ったときは、決して野外に放さないでください。',
    color: '#5a3a22',
    scale: 0.95,
    sources: [
      'https://ja.wikipedia.org/wiki/%E3%83%9F%E3%83%A4%E3%83%9E%E3%82%AF%E3%83%AF%E3%82%AC%E3%82%BF',
      'https://www.honda.co.jp/outdoor/knowledge/adventure/picture-book/miyamakuwagata/',
      'https://www2.city.fuji.shizuoka.jp/kankyomap/image/pdf/kouchuu/miyamakuwagata.pdf',
    ],
  },

  minminzemi: {
    id: 'minminzemi',
    name: 'ミンミンゼミ',
    kana: 'みんみんぜみ',
    scientific: 'Hyalessa maculaticollis',
    where: 'post',
    react: 'fly',
    flier: true,
    time: 'day',
    call: 'minmin',
    facts: [
      'オスが あさの うちに「ミーン ミンミンミン ミー」と おおきな こえで なくよ',
      'はねが すきとおって いるよ。からだは くろに みどりの もようだよ',
      'ひがしの ほうでは まちの こうえんにも いるけど、にしの ほうでは やまに おおいよ',
      'たまごは 1ねん ちかく たってから かえるよ。{幼虫|ようちゅう}は つちの なかで {木|き}の しるを すって、なんねんも くらすんだ',
    ],
    color: '#3f7a5a',
    scale: 1.7,
    sources: [
      'https://kotobank.jp/word/%E3%81%BF%E3%82%93%E3%81%BF%E3%82%93%E3%81%9C%E3%81%BF-3172540',
      'https://www.honda.co.jp/outdoor/adventure/minminzemi.html',
      'https://ja.wikipedia.org/wiki/%E3%83%9F%E3%83%B3%E3%83%9F%E3%83%B3%E3%82%BC%E3%83%9F',
      'https://www.city.meguro.tokyo.jp/midori/kurashi/kankyou/semi.html',
    ],
  },

  mitsubachi: {
    id: 'mitsubachi',
    name: 'ニホンミツバチ',
    kana: 'にほんみつばち',
    scientific: 'Apis cerana japonica',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'おしりに はりが あるよ。すに ちかづいたり、つかまえたり しないで、そっと みてね',
      'はなの みつと かふんを あつめて、はちみつを つくる にほんの ミツバチだよ',
      'とおくの はなを みつけると、すの なかで「8」の じを かくように おしりを ふって おどり、なかまに ばしょを おしえるよ',
      'おおきな スズメバチが すに はいって くると、みんなで かこんで ボールに なり、からだを あつく して やっつけるよ',
    ],
    safety: true,
    caution:
      '日本在来のミツバチで、木のうろや床下・戸袋などのすき間に巣を作ります。ふだんは花で蜜や花粉を集めていて人をおそうことは少ないですが、巣を刺激すると集団で刺すことがあります。刺されたら皮膚に残った針を取り除き、流水で洗って冷やしてください。じんましん・息苦しさ・めまいなど全身の症状が出たら、すぐに救急車を呼んでください。巣を見つけても自分でこわさず、自治体の窓口に相談しましょう。',
    color: '#5a4a32',
    scale: 2.8,
    sources: [
      'https://kotobank.jp/word/%E3%81%BF%E3%81%A4%E3%81%B0%E3%81%A1-3172224',
      'https://ja.wikipedia.org/wiki/%E3%83%8B%E3%83%9B%E3%83%B3%E3%83%9F%E3%83%84%E3%83%90%E3%83%81',
      'https://en.wikipedia.org/wiki/Japanese_honey_bee',
      'https://www.u-tokyo.ac.jp/focus/ja/articles/a_00024.html',
      'https://www.city.nagoya.jp/kenkofukushi/eisei/1015269/1034848/1015298/1034489/1034408/1015369.html',
      'https://www.city.niigata.lg.jp/kurashi/kankyo/kankyoeisei/top_newx/hachi.files/06_hachi.pdf',
    ],
  },

  afurikamitsubachi: {
    id: 'afurikamitsubachi',
    name: 'アフリカナイズドミツバチ',
    kana: 'あふりかないずどみつばち',
    scientific: 'Apis mellifera scutellata (hybrid)',
    where: 'air',
    react: 'warn',
    warnSfx: 'buzz',
    flier: true,
    time: 'day',
    facts: [
      'すを まもる ちからが とても つよい ミツバチだよ。みつけたら ちかづかないで、そっと はなれて おとなに しらせてね',
      '「キラービー」とも よばれるよ。でも、はりの どくの つよさは ふつうの ミツバチと おなじなんだ',
      'アフリカの ミツバチと ヨーロッパの ミツバチから うまれた なかまだよ。{見|み}た{目|め}は ふつうの ミツバチと ほとんど おなじなんだ',
      'よく みんなで ひっこしを するよ。ちいさな すきまや つちの あなにも すを つくるんだ',
    ],
    safety: true,
    abroad: 'アフリカナイズドミツバチは にほんには いないよ。みなみアメリカや なかアメリカ、アメリカの みなみの ほうに すんで いるんだ。にほんに もちこまれた ことも ないよ',
    caution:
      'アフリカのミツバチとヨーロッパ系ミツバチの交雑から生まれた集団で、俗に「キラービー」と呼ばれます。1957年にブラジルの研究用の巣から逃げ出して中南米に広がり、1990年に米国テキサス州に達しました。日本には定着しておらず、持ちこまれた記録もありません。1匹の毒の強さはふつうのミツバチと同じですが、巣に近づくと多くのハチがすばやく出てきて、数百メートル追いかけてくることがあります。襲われたら手で払わず、顔と頭を守りながら建物や車の中へ走って逃げてください。水の中ややぶに隠れるのは危険です。刺されたら針を爪やカードのふちでこそげ落とし、たくさん刺されたときや、じんましん・息苦しさなど全身の症状が出たときは、すぐに救急車を呼んでください。',
    color: '#c48a2c',
    scale: 2.6,
    sources: [
      'https://www.nies.go.jp/biodiversity/invasive/DB/detail/60250.html',
      'https://agresearchmag.ars.usda.gov/1996/mar/forum',
      'https://ars.usda.gov/pacific-west-area/tucson-az/carl-hayden-bee-research-center/docs/africanized-honey-bees/africanized-honey-bees-overview',
      'https://www.ars.usda.gov/pacific-west-area/Tucson-az/carl-hayden-bee-research-center/docs/africanized-honey-bees/safety-precautions-for-school/',
      'https://hgic.clemson.edu/factsheet/africanized-honey-bees-and-south-carolina-apiculture/',
      'https://fieldreport.caes.uga.edu/publications/B1290/',
      'https://txbeeinspection.tamu.edu/public/africanized-bees/',
      'https://sfyl.ifas.ufl.edu/sarasota/natural-resources/chemicals-in-the-environment/integrated-pest-management/africanized-honey-bees/',
      'https://en.wikipedia.org/wiki/Africanized_bee',
      'https://ja.wikipedia.org/wiki/%E3%82%A2%E3%83%95%E3%83%AA%E3%82%AB%E3%83%8A%E3%82%A4%E3%82%BA%E3%83%89%E3%83%9F%E3%83%84%E3%83%90%E3%83%81',
    ],
  },

  gohonzuno: {
    id: 'gohonzuno',
    name: 'ゴホンヅノカブト',
    kana: 'ごほんづのかぶと',
    scientific: 'Eupatorus gracilicornis',
    where: 'post',
    react: 'fly',
    flier: true,
    time: 'night',
    facts: [
      'あたまに ながい つのが 1ぽん、むねに 4ほん。あわせて 5ほんの つのが ある カブトムシだよ',
      'タケの はえて いる もりに すんで、のびはじめた わかい タケから しるを すうよ',
      'いきて いる ときの まえの はねは クリームいろ。ひょうほんに すると ちゃいろに かわって しまうんだ',
      'ながい あしで、ほそい タケにも しっかり つかまれるよ。つのは りっぱだけど、おとなしい せいかくなんだ',
    ],
    abroad: 'ゴホンヅノカブトは にほんには いないよ。タイや ベトナム、ミャンマーなど、アジアの あたたかい くにの タケの もりに すんで いるんだ',
    caution:
      'インド北東部からインドシナ半島（タイ・ミャンマー・ラオス・ベトナムなど）と中国南部の竹林にすむカブトムシで、日本の野外にはいません。成虫はタケの新芽の汁を吸います。外国産のカブトムシ・クワガタは、植物防疫法で輸入が認められた種だけが、外来生物法にもとづく種類名証明書をつけて輸入されています。野外に放すと、在来種のえさやすみかをうばったり、ダニや病気を広げたりするおそれがあるので、飼ったら最後まで飼い、決して外に放さないでください。',
    color: '#d8c48c',
    scale: 1.3,
    sources: [
      'https://ja.wikipedia.org/wiki/%E3%82%B4%E3%83%9B%E3%83%B3%E3%83%85%E3%83%8E%E3%82%AB%E3%83%96%E3%83%88',
      'https://en.wikipedia.org/wiki/Eupatorus_gracilicornis',
      'https://nh.kanagawa-museum.jp/assets/icp/contents/1599810351554/simple/tobira18_1karube.pdf',
      'https://www.env.go.jp/nature/intro/1law/shiyou/kogane.html',
      'https://www.maff.go.jp/pps/j/trip/memo/live_insect.html',
      'https://www.env.go.jp/nature/intro/4document/files/p_kabukuwa2008.pdf',
    ],
  },


  oosukashiba: {
    id: 'oosukashiba',
    name: 'オオスカシバ',
    kana: 'おおすかしば',
    scientific: 'Cephonodes hylas',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'はなの まえで ブーンと うかんだまま とまって、ながい くちで みつを すうよ。ひるまに とぶ ガなんだ',
      'うまれた ときは はねに こなが ついて いるけど、とびはじめると おちて、とうめいな はねに なるんだ',
      'きみどりの からだに あかと くろの おびが あって、ハチに よく まちがえられるよ。でも ガだから、さす はりは ないんだ',
    ],
    larvaFacts: [
      '{幼虫|ようちゅう}は クチナシの はを たべる みどりいろの イモムシ。おしりに 1ぽん、ちいさな つのが あるよ',
      'おおきく なった {幼虫|ようちゅう}は じめんに おりて、おちばの なかで さなぎに なって ふゆを こすよ',
    ],
    caution:
      'スズメガ科の昼に飛ぶガで、本州から南西諸島と、アフリカからアジア・オーストラリアの熱帯・亜熱帯に広く分布します。ハチに似ていますが刺しません。幼虫は庭木のクチナシの葉を食べ、数が多いと木が丸坊主になることがありますが、毒の毛やとげはありません。見つけたら手で取りのぞけば十分です。',
    color: '#a6ad52',
    scale: 2.4,
    sources: [
      'https://kotobank.jp/word/%E3%81%8A%E3%81%8A%E3%81%99%E3%81%8B%E3%81%97%E3%81%B0-3146055',
      'https://kotobank.jp/word/%E5%A4%A7%E9%80%8F%E7%BF%85%E8%9B%BE-450055',
      'https://ja.wikipedia.org/wiki/%E3%82%AA%E3%82%AA%E3%82%B9%E3%82%AB%E3%82%B7%E3%83%90',
      'https://en.wikipedia.org/wiki/Cephonodes_hylas',
    ],
  },


  yonagunisan: {
    id: 'yonagunisan',
    name: 'ヨナグニサン',
    kana: 'よなぐにさん',
    scientific: 'Attacus atlas',
    where: 'post',
    react: 'stay',
    flier: true,
    time: 'night',
    facts: [
      'にほんで いちばん おおきな ガだよ。はねを ひろげると、おとなの てのひらより ずっと おおきいんだ',
      'まえの はねの さきは くるんと まがって、ヘビの あたまの ような かたちと もようを して いるよ',
      'おとなに なると くちが なくて、なにも たべないよ。{幼虫|ようちゅう}の ときに たくわえた えいようで いきるんだ',
      'いしがきじま・いりおもてじま・よなぐにじまの もりに すむ、{天然記念物|てんねんきねんぶつ}だよ。みつけても つかまえないで、そっと みてね',
    ],
    larvaFacts: [
      '{幼虫|ようちゅう}は うすい みどりいろで、しろい こなを まぶした ような からだに、とげの ような でっぱりが ならぶよ。アカギなどの はを たべるんだ',
    ],
    caution:
      '八重山諸島（石垣島・西表島・与那国島）にすむ日本最大のガで、はねの面積は世界でも最大級です。沖縄県の天然記念物に指定されていて、許可なく捕まえたり持ち帰ったりすることはできません。環境省のレッドリストでは準絶滅危惧に選ばれています。成虫は口がはたらかず何も食べないため、1週間ほどしか生きません。見つけても捕まえずに、そっと観察してください。与那国町の「アヤミハビル館」では、県の許可を得て保護増殖と展示が行われています。',
    color: '#8a3a1c',
    // はねの 大きさは おきゃくさんで いちばん。棚の ケースを かくしすぎない 大きさ
    scale: 1.8,
    sources: [
      'https://kotobank.jp/word/%E4%B8%8E%E9%82%A3%E5%9B%BD%E8%9A%95-654686',
      'https://ja.wikipedia.org/wiki/%E3%83%A8%E3%83%8A%E3%82%B0%E3%83%8B%E3%82%B5%E3%83%B3',
      'https://animaldiversity.org/accounts/Attacus_atlas/',
      'https://www.nhm.ac.uk/discover/spotlight-the-atlas-moth.html',
      'https://ryukyushimpo.jp/region/entry-3029261.html',
      'https://www.pref.okinawa.jp/bunkakoryu/bunkageijutsu/1009556/1039231.html',
    ],
  },


  iraga: {
    id: 'iraga',
    name: 'イラガ',
    kana: 'いらが',
    scientific: 'Monema flavescens',
    where: 'post',
    react: 'fly',
    flier: true,
    time: 'night',
    facts: [
      'イラガの {幼虫|ようちゅう}は、せなかの とげに どくが あるよ。カキや サクラの はで みつけても、さわらないで おとなに しらせてね',
      'おとなの イラガは きいろと ちゃいろの ちいさな ガ。よるに とんで、あかりに あつまるよ。おとなには どくは ないんだ',
      'ふゆの {木|き}の えだに、しろと ちゃいろの しまもようの かたい まゆが つくよ。「すずめの しょうべんたご」と よばれるんだ',
    ],
    larvaFacts: [
      'イラガの {幼虫|ようちゅう}は、せなかの とげに どくが あるよ。カキや サクラの はで みつけても、さわらないで おとなに しらせてね',
      '{幼虫|ようちゅう}は きみどりいろで、せなかに むらさきがかった ちゃいろの もようが あるよ。さわると でんきが はしった ように いたいので「デンキムシ」とも よばれるんだ',
    ],
    safety: 'larva',
    caution:
      'イラガの幼虫は夏から秋に、カキ・サクラ・ウメ・ケヤキなどの葉の裏にいて、背中のとげに毒があります。触れると電気が走ったような鋭い痛みが出て、赤く腫れることがあります（死んだ幼虫でも刺されます）。刺されたら、こすらずに粘着テープを何度か貼ってはがし、残ったとげを取り除いてから流水でよく洗い流してください。痛みやかゆみには抗ヒスタミン剤やステロイドの塗り薬が使われます。症状が強いとき、腫れが広がるとき、目に入ったときは医療機関を受診してください。成虫には毒はありません。冬に枝につく白い卵形の繭を取り除くと、翌年の発生を減らせます。',
    color: '#e2b640',
    scale: 2.2,
    sources: [
      'https://www.city.nagoya.jp/kenkofukushi/eisei/1015269/1034848/1015298/1034489/1034407/1015306.html',
      'https://www.pref.kanagawa.jp/sys/eiken/008_topics/files/topics_040311_02.htm',
      'https://www.pref.shimane.lg.jp/industry/norin/gijutsu/nougyo_tech/byougaityuu/byougaityuu-index/kaki/ka157.html',
      'https://www.city.kawasaki.jp/350/cmsfiles/contents/0000006/6005/iraga.pdf',
      'https://kotobank.jp/word/%E5%88%BA%E8%9B%BE-436292',
      'https://ja.wikipedia.org/wiki/%E3%82%A4%E3%83%A9%E3%82%AC',
    ],
  },


  hitosujishimaka: {
    id: 'hitosujishimaka',
    name: 'ヒトスジシマカ',
    kana: 'ひとすじしまか',
    scientific: 'Aedes albopictus',
    where: 'air',
    react: 'fly',
    flier: true,
    time: 'day',
    call: 'whine',
    facts: [
      'ちを すうのは メスだけ。たまごを そだてる えいように するんだ。ふだんは オスも メスも はなの みつを すって いるよ',
      'くろい からだに しろい しまもよう。せなかに しろい すじが 1ぽん あるから「ヒトスジシマカ」って いうんだよ',
      '「ぷーん」は はねの おと。1びょうに なんびゃっかいも はばたいて いるんだ',
      'オスの しょっかくは ふさふさ。メスの はねの おとを きいて みつけるんだよ',
    ],
    larvaFacts: [
      '{幼虫|ようちゅう}は ボウフラ。みずの なかで くらして、おしりの くだを みずの うえに だして いきを するよ',
      'からだを ぼうの ように ふって およぐから「ぼうふり」、それが「ボウフラ」に なったんだ',
      'バケツや うえきばちの おさらに たまった、ちいさな みずで そだつよ。10にちくらいで かに なるんだ',
      'さなぎは「オニボウフラ」。さなぎなのに、すいすい およぐんだよ',
    ],
    caution:
      '昼に活動し、特に朝夕によく血を吸う蚊で、5〜11月ごろに見られます。血を吸うのはメスだけです。デング熱やチクングニア熱などの感染症を媒介することがあるので、長そで・長ズボンや虫よけ剤で刺されないようにしましょう。幼虫（ボウフラ）は植木鉢の受け皿・バケツ・空き缶・古タイヤなどにたまったわずかな水で育ち、10日ほどで成虫になります。水たまりをこまめに捨てることが、いちばんの発生予防です。',
    color: '#2a2a30',
    // ほんとうは 4.5mm ほど。子どもが 見つけて タップ できる 大きさに する
    scale: 2.6,
    sources: [
      'https://ja.wikipedia.org/wiki/%E3%83%92%E3%83%88%E3%82%B9%E3%82%B8%E3%82%B7%E3%83%9E%E3%82%AB',
      'https://ja.wikipedia.org/wiki/%E3%82%AB',
      'https://animaldiversity.org/accounts/Aedes_albopictus/',
      'https://en.wikipedia.org/wiki/Aedes_albopictus',
      'https://en.wikipedia.org/wiki/Mosquito',
      'https://www.pref.okayama.jp/uploaded/life/913861_8737518_misc.pdf',
    ],
  },

  hirozukinbae: {
    id: 'hirozukinbae',
    name: 'ヒロズキンバエ',
    kana: 'ひろずきんばえ',
    scientific: 'Lucilia sericata',
    where: 'ground',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'ぴかぴか ひかる みどりいろの ハエだよ。キンバエの なかまで、めは あかちゃいろなんだ',
      'まえあしを すりすり するのは、からだの おそうじ。ハエの なかまは あしで あじも わかるんだよ',
      'はねは 2まい。うしろの はねは ちいさな こんぼうに かわって、とぶ ときに からだの バランスを とるよ',
      'はなの みつや かふんも たべるよ。ハウスの イチゴの はなに かふんを はこぶ おてつだいも して いるんだ',
    ],
    larvaFacts: [
      '{幼虫|ようちゅう}は ウジ。あしが なくて、しろくて まえが とがった かたちだよ',
      'しんだ いきものや ふんを たべて、つちに かえす おそうじやさんだよ',
      'おおきく なると つちに もぐって さなぎに なるよ',
      'なおりにくい きずを きれいに する おくすりとして、びょういんで つかわれる ことも あるんだ',
    ],
    caution:
      '金属光沢のある緑色のクロバエ科のハエで、春から秋の昼に見られます。成虫は花の蜜や花粉のほか、動物の死がいやふんにも集まるので、食べ物にはふたをしましょう。幼虫（ウジ）は死がいなどを食べて分解する役目があり、医療では治りにくい傷を清める「マゴットセラピー」にも使われます。日本ではイチゴの施設栽培で、ミツバチを補う花粉媒介昆虫（商品名「ビーフライ」）としても利用されています。',
    color: '#3c8a4a',
    // ほんとうは 1cm ほど。上の 段で 見つけやすい 大きさに する
    scale: 3.0,
    sources: [
      'https://animaldiversity.org/accounts/Lucilia_sericata/',
      'https://en.wikipedia.org/wiki/Lucilia_sericata',
      'https://www.maff.go.jp/j/kanbo/kihyo03/gityo/new_tech_cultivar/2020/2020seika-07.html',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC4107972/',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC4028494/',
      'https://en.wikipedia.org/wiki/Halteres',
    ],
  },

  kirigirisu: {
    id: 'kirigirisu',
    name: 'キリギリス',
    kana: 'きりぎりす',
    scientific: 'Gampsocleis mikado',
    where: 'ground',
    react: 'hop',
    flier: false,
    time: 'day',
    call: 'gichon',
    facts: [
      'オスは はねを こすりあわせて「ギーッ チョン」と なくよ。はれた ひの ひるまに よく なくんだ',
      'くさも たべるけど、ほかの むしを つかまえて たべるのが だいすきだよ',
      'あごが じょうぶで、つかむと かむ ことが あるよ。そっと みてね',
      'メスは おしりの ながい くだで、つちの なかに たまごを うむよ。たまごの まま ふゆを こすんだ',
    ],
    caution:
      '大あごが強く、つかむとかみつくことがあり、かまれると痛みます。肉食の傾向が強く共食いするので、飼うときは1匹ずつ別の容器にしてください。日本のキリギリスは現在、青森〜岡山にすむヒガシキリギリス（Gampsocleis mikado）と、近畿〜九州・奄美以北にすむニシキリギリス（G. buergeri）の2種に分けられています。ゲームの姿は、はねが短く黒い点の多いヒガシキリギリスのオスです。',
    color: '#6a9a3a',
    scale: 2.0,
    sources: [
      'https://kotobank.jp/word/%E3%81%8D%E3%82%8A%E3%81%8E%E3%82%8A%E3%81%99-3149217',
      'https://ja.wikipedia.org/wiki/%E3%82%AD%E3%83%AA%E3%82%AE%E3%83%AA%E3%82%B9',
      'https://www.pref.kyoto.jp/biodic/news/documents/nakumushi_a5.pdf',
      'https://global.honda/jp/philanthropy/hondawoods/forest/activity/032/',
    ],
  },

  saddleback: {
    id: 'saddleback',
    name: 'サドルバックキャタピラー',
    kana: 'さどるばっく きゃたぴらー',
    scientific: 'Acharia stimulea',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'any',
    facts: [
      'せなかや つのの とげに、つよい どくが あるよ。にた イモムシを みつけても、さわらないで おとなに しらせてね',
      'みどりの せなかに、しろい ふちどりの ちゃいろい まる。うまに のせる「くら（サドル）」みたいだから、サドルバックって いうんだよ',
      'あしが とても みじかくて、ナメクジの ように すーっと すべって すすむよ。にほんの イラガと おなじ なかまだよ',
      'おしりの もようは、おおきな めの ある かおみたい。てきを びっくり させるのかも しれないね',
    ],
    adultFacts: [
      'おとなは こげちゃいろの ふわふわした ガ。まえの はねに ちいさな しろい てんが あるよ',
      'はねを ひろげると 3センチくらい。おとなで いられるのは 10にちくらいなんだ',
      '{幼虫|ようちゅう}は まるくて かたい まゆを つくって、その なかで ふゆを こすよ。まゆには とげも あみこんで あるんだ',
      'たまごは はっぱの うらに、30〜50こ まとめて うむよ',
    ],
    safety: true,
    abroad: 'きたアメリカに すむ ガの {幼虫|ようちゅう}だよ。にほんには いないんだ',
    caution:
      '北アメリカ東部〜中米にすむイラガ科のガの幼虫で、日本には分布しません。背中と体の前後の突起にある毒のとげは北米の毛虫でもっとも強い部類とされ、触れると強い痛み・はれ・発疹が起こり、まれに吐き気や頭痛、重いアレルギー反応が出ることもあります。刺されたら、こすらずに粘着テープを何度か貼ってはがしてとげを取り、流水で洗って冷やしてください。症状が強いとき・広がるときは医療機関を受診してください。とげは折れやすく、まゆにも編みこまれて残ります。日本では近い仲間のイラガの幼虫が、同じように毒のとげを持っています。',
    color: '#6fb83a',
    // ほんとうは 2cm ほど。上の 段で 見つけやすい 大きさに する
    scale: 2.8,
    sources: [
      'https://en.wikipedia.org/wiki/Saddleback_caterpillar',
      'https://content.ces.ncsu.edu/saddleback-caterpillar',
      'https://uwm.edu/field-station/bug-of-the-week/saddleback-caterpillar-a-snowbird-special/',
    ],
  },

  yakeyasude: {
    id: 'yakeyasude',
    name: 'ヤケヤスデ',
    kana: 'やけやすで',
    scientific: 'Oxidus gracilis',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'any',
    facts: [
      'さわると くるくるっと うずまきの ように まるく なるよ。くさい においの しるを だして、みを まもるんだ',
      'ひとつの ふしに、あしが 2くみずつ ついて いるよ。ムカデは 1くみずつ。くらべて みてね',
      'おちばや くさった はっぱを たべて、つちを ゆたかに して くれるよ',
      'だっぴを する たびに、ふしと あしが ふえて いくんだよ',
      'ムカデと ちがって、かんだり しないよ。あめが つづくと たくさん でて くる ことが あるんだ',
    ],
    notInsect: 'こんちゅうでは なくて、ムカデと おなじ あしの おおい なかま（{多足類|たそくるい}）の ヤスデだよ',
    irritant: true,
    caution:
      '庭の落ち葉の下や植木鉢のまわりなど湿った場所にすむ体長2cmほどのヤスデで、日本全国にふつうに見られます。毒のあごはなく人をかみませんが、刺激すると体をうずまき状に丸め、臭腺からにおいの強い液を出します（シアン化水素を出すことが知られています）。さわったあとは手を洗いましょう。梅雨や秋雨のころ大発生して壁をのぼり、家に入りこむことがあります。落ち葉や腐った木を片づけて乾かすと減らせます。落ち葉を分解して土をよくする生きものなので、建物のまわり以外は駆除しすぎなくてかまいません。',
    color: '#4a3022',
    // ほんとうは 2cm ほど。細長いので ダンゴムシより すこし 大きく して 見つけやすく する
    scale: 4.6,
    sources: [
      'https://ja.wikipedia.org/wiki/%E3%83%A4%E3%82%B9%E3%83%87',
      'https://en.wikipedia.org/wiki/Oxidus_gracilis',
      'https://www.jp.envu.com/pest-management/what-to-control/oxidus-gracilis',
      'https://www.e-c-c.co.jp/gaichu/hokougaichu/yakeyasude.html',
      'https://www.kincho-engei.co.jp/resolution/pestanddisease/photolist/details/1782.html',
    ],
  },

  yamabiru: {
    id: 'yamabiru',
    name: 'ヤマビル',
    kana: 'やまびる',
    scientific: 'Haemadipsa zeylanica japonica',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'any',
    facts: [
      'ひとや シカの ちを すう ヒルだよ。みつけても さわらないで、おとなに しらせてね',
      'からだの まえと うしろに すいばんが あるよ。シャクトリムシの ように のびたり ちぢんだり して すすむんだ',
      'どうぶつが ちかづくと、からだを ぴんと たてて、さきを ゆらゆら させるよ。いきや からだの あたたかさを かんじるのかも しれないね',
      'めは 10こ も あるんだよ',
      'あめの ひや あめあがりに よく うごくよ。かわいた ところは にがてなんだ',
      'きの うえから おちて くるって いわれるけど、ほんとうは じめんから あしを のぼって くるんだ',
    ],
    fedFacts: [
      'ちを すうと、じぶんの おもさの 10ばいくらいも のんで、まるまると ふくらむよ',
      '1じかんくらい ちを すうと、ぽろっと おちて おちばの したに かくれるよ',
      'すわれても ほとんど いたくないよ。ちが とまりにくく なる ものを だすから、はなれた あとも しばらく ちが でるんだ',
      'いちど おなか いっぱいに なると、1ねん いじょう なにも たべなくても いきられるよ',
    ],
    notInsect: 'こんちゅうでは なくて、ミミズと おなじ なかま（{環形動物|かんけいどうぶつ}）だよ',
    safety: true,
    caution:
      '湿った山林や沢沿い・けもの道にすむ陸生のヒルで、4〜11月の雨の日や雨上がりに活発になります。シカやイノシシに運ばれて分布が広がっています。かまれてもほとんど痛みはなく、知られている病原体の媒介もありませんが、唾液のヒルジンで血が止まりにくく、離れたあとも出血が続きます。山に入るときは長袖・長ズボンでズボンのすそを靴下に入れ、ヤマビル用の忌避剤を使い、ときどき足元を確かめましょう。吸いついたヒルは塩・アルコール・忌避剤をかけると離れます。かまれたら傷口から血を押し出すように洗って絆創膏で止血し、かゆみには抗ヒスタミン剤の軟膏を使ってください（アンモニアを含む薬はかゆみを強めることがあります）。',
    color: '#8a5230',
    // ほんとうは 3cm ほど。上の 段で 見つけやすい 大きさに する
    scale: 4.4,
    sources: [
      'https://www.pref.chiba.lg.jp/shizen/yamabiru.html',
      'https://www.city.akita.lg.jp/kurashi/pet/1006831.html',
      'https://ja.wikipedia.org/wiki/%E3%83%A4%E3%83%9E%E3%83%93%E3%83%AB',
    ],
  },

  madani: {
    id: 'madani',
    name: 'フタトゲチマダニ',
    kana: 'ふたとげちまだに',
    scientific: 'Haemaphysalis longicornis',
    where: 'ground',
    react: 'walk',
    flier: false,
    time: 'any',
    facts: [
      'ちいさな マダニだけど、ひとや どうぶつに くっついて ちを すうよ。みつけても さわらないで、おとなに しらせてね',
      'くさの はっぱの うえで、どうぶつが とおるのを まって いるよ。まえあしを しょっかくの ように うごかして、においを さぐるんだ',
      '{幼虫|ようちゅう}の ときは あしが 6ぽん。おおきく なると 8ぽんに なるよ',
      'いえの ふとんに いる ダニとは ちがう しゅるいだよ。かたい からだの おおきめの ダニなんだ',
      'そとで あそんだ あとは おふろで からだを みてね。くびや わきの したに くっついて いる ことが あるよ',
    ],
    fedFacts: [
      'ちを すうと からだが ふうせんの ように ふくらんで、3ミリが 1センチくらいに なるよ',
      'くちを ひふに しっかり さして、なんにちも はなれずに ちを すうんだ',
      'おなか いっぱいに なると、じぶんで はなれて おちるよ',
      'おかあさんは ちを すった あと、たまごを 2000こ いじょうも うむんだ',
    ],
    notInsect: 'こんちゅうでは なくて、クモと おなじ なかまの ダニだよ。おとなの あしは 8ぽん',
    safety: true,
    caution:
      '草むらや山林、やぶのほか郊外の公園や河川敷にもすむ大型のダニで、春から秋に活発です。フタトゲチマダニは日本でSFTS（重症熱性血小板減少症候群）の感染にかかわり、日本紅斑熱などの病原体も運びます（ウイルスを持つのは一部のダニです）。家の中のダニとは種類が違います。草むらに入るときは長袖・長ズボン（すそは靴下に入れる）、明るい色の服、帽子・手袋を身につけ、DEETやイカリジンの虫よけを補助に使いましょう。帰ったら入浴して、首・耳・わきの下・足の付け根・手首・ひざの裏を確かめてください。吸血中のマダニは無理に引き抜かず（口が皮膚に残ったり病原体が入りやすくなったりします）、皮膚科などで取ってもらってください。刺されてから数週間は体調に気をつけ、熱が出たらマダニに刺されたことを伝えて受診してください。ペットのマダニ対策は獣医師に相談しましょう。',
    color: '#8a4a26',
    // ほんとうは 3mm ほど。上の 段で 見つけやすいよう うんと 大きく する
    scale: 5.8,
    sources: [
      'https://www.mhlw.go.jp/content/10900000/001757359.pdf',
      'https://www.hokeniryo.metro.tokyo.lg.jp/kankyo/eisei/yomimono/nezukon/madani.html',
      'https://www.pref.kanagawa.jp/sys/eiken/008_topics/files/topics_130404.pdf',
      'https://ja.wikipedia.org/wiki/%E3%83%95%E3%82%BF%E3%83%88%E3%82%B2%E3%83%81%E3%83%9E%E3%83%80%E3%83%8B',
      'https://en.wikipedia.org/wiki/Haemaphysalis_longicornis',
      'https://www.pref.aichi.jp/eiseiken/gijyutu/20224601.pdf',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC5536051/',
    ],
  },

  tsetsebae: {
    id: 'tsetsebae',
    name: 'ツェツェバエ',
    kana: 'つぇつぇばえ',
    scientific: 'Glossina morsitans',
    where: 'ground',
    react: 'fly',
    flier: true,
    time: 'day',
    facts: [
      'ひとや どうぶつの ちを すう ハエだよ。びょうきを うつす ことも あるから、がいこくで みつけても さわらないで、おとなに しらせてね',
      'とまると、2まいの はねを ハサミの ように ぴったり かさねるよ。ほかの ハエと みわける めじるしなんだ',
      'かは メスだけが ちを すうけど、ツェツェバエは オスも メスも ちだけを のんで いきて いるよ',
      'しまもようの ところには とまりにくいんだって。シマウマの しましまは、ハエよけに なって いるのかも しれないね',
    ],
    larvaFacts: [
      '{幼虫|ようちゅう}は おかあさんの おなかの なかで、おちちの ような えいようを もらって そだつよ。ハエなのに めずらしいんだ',
      '1かいに うまれるのは 1ぴきだけ。おかあさんと おなじくらい おおきく なってから うまれて くるよ',
      'うまれると すぐに つちに もぐって、かたい からの さなぎに なるよ。1かげつくらいで ハエに なるんだ',
      'おしりの くろい 2つの こぶは、いきを する ための ところだよ',
    ],
    safety: true,
    abroad: 'アフリカなどの あつい くにに すむ ハエだよ。にほんには いないんだ',
    caution:
      'おもにサハラ以南のアフリカにすむ吸血性のハエで、日本には分布しません。雌雄とも昼に血を吸い、「アフリカ睡眠病」（アフリカトリパノソーマ症）の病原体を運ぶことがあります。対策が進み、この20年ほどで新しい患者は約97%減りました（WHO、2023年）。予防のワクチンや薬はなく、流行地域へ旅行するときは、中くらいの厚さの生地の長袖・長ズボンを着ること、明るい色やとても濃い色を避けて中間色の服を選ぶこと、茂みに近づかないこと、車に乗る前に中を確かめることがすすめられています。虫よけ剤はあまり効きません。渡航後に発熱などがあれば、渡航先を伝えて医療機関を受診してください。',
    color: '#8a7458',
    // ほんとうは 7.5〜14mm。上の 段で 見つけやすい 大きさに する
    scale: 3.0,
    sources: [
      'https://www.fao.org/4/i0535e/i0535e01.pdf',
      'https://www.fao.org/4/i0535e/i0535e02.pdf',
      'https://animaldiversity.org/accounts/Glossina_morsitans/',
      'https://ja.wikipedia.org/wiki/%E3%83%84%E3%82%A7%E3%83%84%E3%82%A7%E3%83%90%E3%82%A8',
      'https://en.wikipedia.org/wiki/Tsetse_fly',
      'https://www.nature.com/articles/ncomms4535',
      'https://www.cdc.gov/sleeping-sickness/prevention/index.html',
      'https://www.who.int/news-room/fact-sheets/detail/trypanosomiasis-human-african-(sleeping-sickness)',
    ],
  },

  kuwaedashaku: {
    id: 'kuwaedashaku',
    name: 'クワエダシャク',
    kana: 'くわえだしゃく',
    scientific: 'Phthonandria atrilineata',
    where: 'ground',
    react: 'curl',
    flier: false,
    time: 'any',
    facts: [
      'シャクトリムシの なかまだよ。からだを まげて のばして、ゆびで ながさを はかる ように あるくんだ',
      'クワの えだに そっくり！ おしりの あしで つかまって、からだを ぴんと のばして えだの まねを するよ',
      'むかし、えだと まちがえて「どびん」を かけたら、おちて われちゃった。だから「どびんわり」とも よばれるんだって',
      'おなかの あしが すくなくて、うしろに 2くみだけ。だから まんなかを もちあげて あるくんだよ',
      'クワの はっぱを たべるよ。ふゆは {幼虫|ようちゅう}の まま、えだの さきで じっと して いるんだ',
    ],
    adultFacts: [
      'おとなは ガに なるよ。はねは ちゃいろの まだらで、きの かわに そっくりなんだ',
      'はねを ひろげると 4〜5センチくらい。なつから あきに みられるよ',
      '{幼虫|ようちゅう}は じめんで おちばを つづって まゆを つくり、その なかで さなぎに なるよ',
    ],
    touchUnsure: true,
    caution:
      'シャクガ科のガの幼虫で、いわゆるシャクトリムシです。北海道から九州までの平地や丘陵のクワの木で見られ、養蚕がさかんだった時代にはクワ畑の害虫とされました。年に2回発生し、幼虫で冬を越します。終齢幼虫は6.5cmほどになります。「土瓶割り」は、枝に化けたシャクトリムシに土瓶を掛けて割ったという言い伝えによる呼び名です。種類のわからないイモムシ・ケムシには毒を持つものもいるので、お子さまには素手でさわらないよう伝えてください。',
    color: '#8a7058',
    scale: 2.1,
    sources: [
      'https://www.insects.jp/kon-gakuwaeda.htm',
      'https://www.imokatsu.com/imo-kuwaedashaku.htm',
      'https://www.kawaranbe.net/series/tenryu/topic022/',
      'https://www.forest-akita.jp/data/konchu/56-ga3/ga3.html',
      'https://ja.wikipedia.org/wiki/%E3%82%B7%E3%83%A3%E3%82%AF%E3%82%AC',
      'https://en.wikipedia.org/wiki/Geometer_moth',
    ],
  },
};

export const VISITOR_ORDER: VisitorId[] = [
  'monshiro',
  'oosukashiba',
  'yonagunisan',
  'iraga',
  'saddleback',
  'kuwaedashaku',
  'shiokara',
  'akiakane',
  'oniyanma',
  'tonosama',
  'shouryou',
  'aburazemi',
  'minminzemi',
  'kirigirisu',
  'kanabun',
  'tamamushi',
  'miyamakuwagata',
  'herakuresu',
  'gohonzuno',
  'ooenmahanmyou',
  'mitsubachi',
  'afurikamitsubachi',
  'oosuzumebachi',
  'hirozukinbae',
  'tsetsebae',
  'hitosujishimaka',
  'kurooari',
  'hiari',
  'hakiriari',
  'guntaiari',
  'sashihariari',
  'burudogguari',
  'hotaru',
  'enmakorogi',
  'dangomushi',
  'yakeyasude',
  'mimizu',
  'yamabiru',
  'madani',
  'jorougumo',
  'ashidakagumo',
  'seakagokegumo',
  'kabakikomachigumo',
  'kurodokushibogumo',
  'tarantula',
  'ruburon',
  'oomukade',
  'konohamushi',
  'amagaeru',
  'katatsumuri',
];

/** 見つけた ときに 出して 読む ひとこと（危ない 子は まず「さわらない」） */
export function discoveryFact(v: VisitorDef): string {
  return v.safety ? v.facts[0]! : (v.notInsect ?? v.facts[0]!);
}

/** その 時間に 来られる おきゃくさん */
export function visitorsAt(night: boolean): VisitorId[] {
  return VISITOR_ORDER.filter((id) => (night ? VISITORS[id].time !== 'day' : VISITORS[id].time !== 'night'));
}
