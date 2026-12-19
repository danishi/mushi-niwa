import { toReading } from './ruby';

/**
 * 読み上げの 声（chibi-tts）に 渡す 文に する。
 * - ルビは 読み（ひらがな）に する。chibi-yomi は「コウチュウ{目|もく}」の 目を め、{多足類|たそくるい}を たあしるい と
 *   読みまちがえる ので、書いた 読みを 使う。
 * - 文の 区切りの 空白は のこす（ひらがなの 文では 区切りが ある ほうが アクセントが 正しい）。
 * - 数字は ひらがなに する。chibi-yomi は「10かげつ」「3もん」「1〜3ねん」を 読みまちがえる ので、
 *   数と 助数詞の 音の かわりかた（いっかげつ・さんびき・ふたつ など）を ここで きめる。
 */
export function voiceText(text: string): string {
  return toReading(text)
    .normalize('NFKC')
    .replace(/(\d)\s*[〜~]\s*(?=\d)/g, '$1から ')
    .replace(NUMBER, (_m, digits: string, counter: string | undefined) => withCounter(Number(digits), counter ?? ''));
}

const DIGIT = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];

function under10000(n: number): string {
  const th = Math.floor(n / 1000);
  const hu = Math.floor(n / 100) % 10;
  const te = Math.floor(n / 10) % 10;
  const on = n % 10;
  let s = '';
  if (th) s += th === 1 ? 'せん' : th === 3 ? 'さんぜん' : th === 8 ? 'はっせん' : DIGIT[th] + 'せん';
  if (hu) s += hu === 1 ? 'ひゃく' : hu === 3 ? 'さんびゃく' : hu === 6 ? 'ろっぴゃく' : hu === 8 ? 'はっぴゃく' : DIGIT[hu] + 'ひゃく';
  if (te) s += (te === 1 ? '' : DIGIT[te]) + 'じゅう';
  return s + DIGIT[on];
}

/** 数の 読み（0〜9999 まん 9999） */
export function numberKana(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n >= 1e8) return String(n);
  if (n === 0) return 'ゼロ';
  const man = Math.floor(n / 10000);
  const rest = n % 10000;
  return (man ? under10000(man) + 'まん' : '') + (rest ? under10000(rest) : '');
}

/** 読みの おわりを つまる 音に する（いち→いっ など）。`six` は ろく→ろっ も する（か行・は行の 助数詞） */
function geminate(reading: string, six: boolean): string {
  for (const [from, to] of [
    ['いち', 'いっ'],
    ['はち', 'はっ'],
    ['じゅう', 'じゅっ'],
    ['ひゃく', 'ひゃっ'],
    ...(six ? [['ろく', 'ろっ']] : []),
  ] as const) {
    if (reading.endsWith(from)) return reading.slice(0, -from.length) + to;
  }
  return reading;
}

const NATIVE = ['', 'ひとつ', 'ふたつ', 'みっつ', 'よっつ', 'いつつ', 'むっつ', 'ななつ', 'やっつ', 'ここのつ', 'とお'];
const DAYS: Record<number, string> = {
  2: 'ふつか', 3: 'みっか', 4: 'よっか', 5: 'いつか', 6: 'むいか', 7: 'なのか', 8: 'ようか', 9: 'ここのか', 10: 'とおか',
  14: 'じゅうよっか', 20: 'はつか', 24: 'にじゅうよっか',
};
/** は行の 助数詞（本・匹・杯・分）: はの 音の 字、ぱ・ばの 音の 字 */
const H_ROW: Record<string, [string, string, string]> = {
  ほん: ['ほん', 'ぽん', 'ぼん'], ぽん: ['ほん', 'ぽん', 'ぼん'], ぼん: ['ほん', 'ぽん', 'ぼん'],
  ひき: ['ひき', 'ぴき', 'びき'], ぴき: ['ひき', 'ぴき', 'びき'], びき: ['ひき', 'ぴき', 'びき'],
  ふん: ['ふん', 'ぷん', 'ぷん'], ぷん: ['ふん', 'ぷん', 'ぷん'],
};
/** つまる 音に なる 助数詞（か行は ろく も つまる） */
const K_COUNTERS = ['かげつ', 'かい', 'かしょ', 'こ'];
const ST_COUNTERS = ['しゅるい', 'しゅうかん', 'しゅう', 'センチ', 'さい', 'とう'];

const COUNTERS = ['つ(?!い)', 'にち', 'がつ', 'ねん', 'じかん', 'くみ', ...Object.keys(H_ROW), ...K_COUNTERS, ...ST_COUNTERS];
const NUMBER = new RegExp(`(?<![\\d.])(\\d+)(?![\\d.])(?: ?(${COUNTERS.join('|')}))?`, 'g');

function withCounter(n: number, counter: string): string {
  const base = numberKana(n);
  if (!counter) return base;
  if (counter === 'つ' && n >= 1 && n <= 10) return NATIVE[n]!;
  if (counter === 'くみ' && (n === 1 || n === 2)) return (n === 1 ? 'ひと' : 'ふた') + counter;
  if (counter === 'にち' && DAYS[n]) return DAYS[n]!;
  if (counter === 'がつ') return ({ 4: 'し', 7: 'しち', 9: 'く' }[n] ?? base) + counter;
  if (counter === 'ねん' && n % 10 === 4) return base.slice(0, -2) + 'よ' + counter;
  if (counter === 'じかん' && n % 10 === 4) return base.slice(0, -2) + 'よ' + counter;
  if (counter === 'じかん' && n % 10 === 9) return base.slice(0, -3) + 'く' + counter;
  const h = H_ROW[counter];
  if (h) {
    const g = geminate(base, true);
    if (g !== base) return g + h[1];
    return base + (base.endsWith('さん') ? h[2] : h[0]);
  }
  if (K_COUNTERS.includes(counter)) return geminate(base, true) + counter;
  if (ST_COUNTERS.includes(counter)) return geminate(base, false) + counter;
  return base + counter;
}
