import { describe, expect, it } from 'vitest';
import { numberKana, voiceText } from './voiceText';

describe('numberKana', () => {
  it('reads numbers with their sound changes', () => {
    expect(numberKana(0)).toBe('ゼロ');
    expect(numberKana(10)).toBe('じゅう');
    expect(numberKana(21)).toBe('にじゅういち');
    expect(numberKana(300)).toBe('さんびゃく');
    expect(numberKana(600)).toBe('ろっぴゃく');
    expect(numberKana(1000)).toBe('せん');
    expect(numberKana(5000)).toBe('ごせん');
    expect(numberKana(8000)).toBe('はっせん');
    expect(numberKana(12345)).toBe('いちまんにせんさんびゃくよんじゅうご');
  });
});

describe('voiceText', () => {
  it('uses the ruby readings', () => {
    expect(voiceText('コウチュウ{目|もく}')).toBe('コウチュウもく');
    expect(voiceText('{森|もり}に かえそう')).toBe('もりに かえそう');
  });

  it('keeps the word spaces', () => {
    expect(voiceText('どの むしを むかえる？')).toBe('どの むしを むかえる?');
  });

  it('reads ranges as から', () => {
    expect(voiceText('せいちゅうは 4〜10がつ')).toBe('せいちゅうは よんから じゅうがつ');
    expect(voiceText('1〜3ねん')).toBe('いちから さんねん');
  });

  it('applies the counter sound changes', () => {
    expect(voiceText('やく 10かげつで')).toBe('やく じゅっかげつで');
    expect(voiceText('1かげつ')).toBe('いっかげつ');
    expect(voiceText('あしが 6ぽん')).toBe('あしが ろっぽん');
    expect(voiceText('8ほん')).toBe('はっぽん');
    expect(voiceText('3ぼん')).toBe('さんぼん');
    expect(voiceText('2ほん')).toBe('にほん');
    expect(voiceText('10ぴき')).toBe('じゅっぴき');
    expect(voiceText('3びき')).toBe('さんびき');
    expect(voiceText('1 こ')).toBe('いっこ');
    expect(voiceText('6こ')).toBe('ろっこ');
    expect(voiceText('2しゅうかん')).toBe('にしゅうかん');
    expect(voiceText('1しゅうかん')).toBe('いっしゅうかん');
    expect(voiceText('6しゅうかん')).toBe('ろくしゅうかん');
    expect(voiceText('8センチ')).toBe('はっセンチ');
    expect(voiceText('3もん せいかい！')).toBe('さんもん せいかい!');
    expect(voiceText('1ばんに ゴール')).toBe('いちばんに ゴール');
  });

  it('reads native counts, months, years and days', () => {
    expect(voiceText('2 つの')).toBe('ふたつの');
    expect(voiceText('4 つめは')).toBe('よっつめは');
    expect(voiceText('21つい')).toBe('にじゅういちつい');
    expect(voiceText('4がつ')).toBe('しがつ');
    expect(voiceText('9がつ')).toBe('くがつ');
    expect(voiceText('4ねん')).toBe('よねん');
    expect(voiceText('24じかん')).toBe('にじゅうよじかん');
    expect(voiceText('1にちほど')).toBe('いちにちほど');
    expect(voiceText('20にち')).toBe('はつか');
    expect(voiceText('1くみ')).toBe('ひとくみ');
  });

  it('leaves decimals alone', () => {
    expect(voiceText('0.5')).toBe('0.5');
  });
});
