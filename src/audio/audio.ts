/**
 * 音はすべて Web Audio で合成する（外部音源ファイルなし＝ライセンス問題なし、ロードも軽い）。
 * iOS Safari は最初のユーザー操作の中で AudioContext を resume しないと鳴らないため、
 * unlock() をタップハンドラから呼ぶ。
 */

export type SfxName =
  | 'knock'
  | 'plop'
  | 'tap'
  | 'pop'
  | 'sparkle'
  | 'mist'
  | 'munch'
  | 'scoop'
  | 'bounce'
  | 'whoosh'
  | 'chirp'
  | 'puff'
  | 'grow'
  | 'flap'
  | 'farewell'
  | 'pickup'
  | 'drop'
  | 'nope'
  | 'squeak'
  | 'cicada'
  | 'minmin'
  | 'croak'
  | 'gichon'
  | 'shutter'
  | 'correct'
  | 'clack'
  | 'buzz'
  | 'whine'
  | 'drip'
  | 'taiko'
  | 'clash'
  | 'cheer'
  | 'whistle'
  | 'splash'
  | 'gust'
  | 'hawk';

import { BGM_STYLES, FORM, makeMotif, noteOf, varyMotif, type BgmMood, type BgmVoice, type DrumName, type Motif } from './bgm';

export type { BgmMood } from './bgm';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * 読み上げの 声の 大きさ。chibi-tts の 音は ほぼ めいっぱい（平均 -16dB・ピーク -0.4dB）で 出て くるので しぼる。
 * 効果音（平均 -31dB・大きい ところで -26dB）より すこし 大きい くらいに そろえる。
 */
const VOICE_GAIN = 0.35;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bgmGain!: GainNode;
  private sfxGain!: GainNode;
  private noise!: AudioBuffer;
  private bgmVol = 0.5;
  private sfxVol = 0.8;
  /** 読み上げの 声の 出口（はじめて 使う ときに 作る） */
  private voiceGain: GainNode | null = null;
  /** 読み上げの 間は BGM を 小さく する */
  private ducked = false;
  private bgmMood: BgmMood | null = null;
  private bgmTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  /** 今の 曲の 出口。曲を かえる ときは 古い 出口を しぼって 新しい 出口を 作る（クロスフェード） */
  private songOut: GainNode | null = null;
  /** 今の 曲の モチーフ（A・B） */
  private motifs: Motif[] = [];

  /** 今 鳴らして いる 曲（E2E の 確認用） */
  get mood() {
    return this.bgmMood;
  }

  get unlocked() {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** 最初のタップで呼ぶ */
  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.applyVolumes();
      this.noise = this.makeNoise();
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend();
        else void this.ctx.resume();
      });
    }
    // iOS: 無音バッファを鳴らしてオーディオ経路を開く
    const src = this.ctx.createBufferSource();
    src.buffer = this.ctx.createBuffer(1, 1, 22050);
    src.connect(this.ctx.destination);
    src.start(0);
    void this.ctx.resume();
  }

  setVolumes(bgm: number, sfx: number) {
    this.bgmVol = bgm;
    this.sfxVol = sfx;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // 人の耳に合わせて二乗カーブ
    this.bgmGain.gain.setTargetAtTime(this.bgmVol * this.bgmVol * 0.35 * (this.ducked ? 0.4 : 1), t, this.ducked ? 0.05 : 0.3);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * this.sfxVol, t, 0.02);
  }

  /** 読み上げの 声を 鳴らす 先。音が まだ アンロックされて いない ときは null */
  voiceOut(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.ctx || this.ctx.state !== 'running') return null;
    if (!this.voiceGain) {
      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = VOICE_GAIN;
      this.voiceGain.connect(this.master);
    }
    return { ctx: this.ctx, out: this.voiceGain };
  }

  /** 読み上げの 間 BGM を しぼる */
  duck(on: boolean) {
    if (this.ducked === on) return;
    this.ducked = on;
    this.applyVolumes();
  }

  private makeNoise() {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private tone(
    freq: number,
    t0: number,
    dur: number,
    opts: { type?: OscillatorType; gain?: number; slideTo?: number; attack?: number; out?: AudioNode } = {},
  ) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
    const peak = opts.gain ?? 0.3;
    const a = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(opts.out ?? this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noiseBurst(
    t0: number,
    dur: number,
    opts: { type?: BiquadFilterType; freq?: number; q?: number; gain?: number; freqTo?: number; out?: AudioNode } = {},
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.setValueAtTime(opts.freq ?? 2000, t0);
    if (opts.freqTo) f.frequency.exponentialRampToValueAtTime(opts.freqTo, t0 + dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.3, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(opts.out ?? this.sfxGain);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  play(name: SfxName) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005;
    switch (name) {
      case 'tap':
        this.tone(880, t, 0.08, { type: 'triangle', gain: 0.18 });
        break;
      case 'pop':
        this.tone(420, t, 0.12, { type: 'sine', gain: 0.35, slideTo: 900 });
        break;
      case 'pickup':
        this.tone(520, t, 0.1, { type: 'triangle', gain: 0.2, slideTo: 780 });
        break;
      case 'drop':
        this.tone(600, t, 0.14, { type: 'sine', gain: 0.25, slideTo: 300 });
        break;
      case 'bounce':
        this.tone(300, t, 0.18, { type: 'sine', gain: 0.3, slideTo: 620 });
        this.tone(620, t + 0.08, 0.14, { type: 'sine', gain: 0.18, slideTo: 450 });
        break;
      case 'sparkle':
        [0, 4, 7, 12, 16].forEach((n, i) =>
          this.tone(midi(84 + n), t + i * 0.05, 0.35, { type: 'triangle', gain: 0.12 }),
        );
        break;
      case 'grow':
        [0, 4, 7, 12].forEach((n, i) => this.tone(midi(72 + n), t + i * 0.12, 0.6, { type: 'triangle', gain: 0.2 }));
        this.tone(midi(84), t + 0.5, 1.2, { type: 'sine', gain: 0.15 });
        break;
      case 'mist':
        this.noiseBurst(t, 0.25, { type: 'highpass', freq: 3500, gain: 0.18 });
        break;
      case 'munch':
        for (let i = 0; i < 3; i++) this.noiseBurst(t + i * 0.11, 0.06, { freq: 900 + i * 200, q: 3, gain: 0.25 });
        break;
      case 'scoop':
        this.noiseBurst(t, 0.22, { type: 'lowpass', freq: 1200, freqTo: 300, gain: 0.3 });
        break;
      case 'whoosh':
        this.noiseBurst(t, 0.4, { type: 'bandpass', freq: 400, freqTo: 2400, q: 0.8, gain: 0.2 });
        break;
      case 'flap':
        for (let i = 0; i < 2; i++) this.noiseBurst(t + i * 0.09, 0.07, { type: 'lowpass', freq: 700, gain: 0.2 });
        break;
      case 'chirp': {
        // スズムシ風「リーン」：約 4.5kHz の短いパルスの連なり
        for (let i = 0; i < 8; i++) this.tone(4500, t + i * 0.045, 0.04, { type: 'sine', gain: 0.06, attack: 0.004 });
        break;
      }
      case 'puff':
        // ミイデラゴミムシの「ぷっ」
        this.tone(160, t, 0.08, { type: 'square', gain: 0.12, slideTo: 90 });
        this.noiseBurst(t, 0.3, { type: 'lowpass', freq: 1800, freqTo: 400, gain: 0.35 });
        break;
      case 'farewell':
        [7, 4, 2, 0, -5].forEach((n, i) => this.tone(midi(76 + n), t + i * 0.18, 0.7, { type: 'triangle', gain: 0.15 }));
        break;
      case 'squeak':
        // カミキリムシの「キィキィ」（むねを こする 音）
        for (let i = 0; i < 5; i++) this.noiseBurst(t + i * 0.11, 0.07, { type: 'bandpass', freq: 3200, q: 6, gain: 0.25 });
        break;
      case 'cicada':
        // アブラゼミの「ジジジ…」（ざらついた 連続音）
        for (let i = 0; i < 14; i++) this.noiseBurst(t + i * 0.05, 0.05, { type: 'bandpass', freq: 4200 + (i % 3) * 300, q: 4, gain: 0.12 });
        break;
      case 'minmin': {
        // ミンミンゼミの「ミーン ミンミンミン ミー」：高い 音の うなりを 強弱で くりかえす
        const beats = [0.5, 0.22, 0.22, 0.22, 0.45];
        let at = t;
        beats.forEach((d, i) => {
          this.tone(3900 - i * 60, at, d, { type: 'sawtooth', gain: 0.035, attack: 0.06, slideTo: 3500 });
          this.noiseBurst(at, d, { type: 'bandpass', freq: 4200, q: 8, gain: 0.08 });
          at += d + 0.04;
        });
        break;
      }
      case 'croak':
        // アマガエルの「グエッ グエッ」：ざらついた みじかい 声の 連なり
        for (let i = 0; i < 4; i++) {
          this.tone(560, t + i * 0.2, 0.12, { type: 'square', gain: 0.07, slideTo: 380 });
          this.noiseBurst(t + i * 0.2, 0.1, { type: 'bandpass', freq: 1200, q: 3, gain: 0.12 });
        }
        break;
      case 'gichon':
        // キリギリスの「ギーッ チョン」：ざらついた ギー と、はじける チョン
        for (let i = 0; i < 12; i++) this.noiseBurst(t + i * 0.028, 0.03, { type: 'bandpass', freq: 6200, q: 5, gain: 0.12 });
        this.noiseBurst(t + 0.5, 0.05, { type: 'bandpass', freq: 5200, q: 3, gain: 0.22 });
        this.tone(3200, t + 0.5, 0.05, { type: 'square', gain: 0.04 });
        break;
      case 'shutter':
        this.noiseBurst(t, 0.05, { type: 'highpass', freq: 2500, gain: 0.35 });
        this.noiseBurst(t + 0.09, 0.06, { type: 'highpass', freq: 1800, gain: 0.3 });
        break;
      case 'correct':
        this.tone(midi(79), t, 0.18, { type: 'triangle', gain: 0.22 });
        this.tone(midi(84), t + 0.12, 0.4, { type: 'triangle', gain: 0.22 });
        break;
      case 'clack':
        // オオスズメバチの 大あごの「カチカチ」（けいかいの 音）
        for (let i = 0; i < 6; i++) {
          this.noiseBurst(t + i * 0.09, 0.018, { type: 'highpass', freq: 2800, gain: 0.32 });
          this.tone(1900, t + i * 0.09, 0.02, { type: 'square', gain: 0.05 });
        }
        break;
      case 'buzz': {
        // ミツバチの 群れの「ブーン」：はおとの うなりが ふくらんで、高く なって しぼむ（おこった あいず）
        const w = 1.3;
        [0, 7, 13].forEach((d, i) => this.tone(230 + d, t + i * 0.03, w, { type: 'sawtooth', gain: 0.05, attack: 0.25, slideTo: 300 + d }));
        this.tone(460, t, w, { type: 'triangle', gain: 0.03, attack: 0.3, slideTo: 600 });
        this.noiseBurst(t, w, { type: 'bandpass', freq: 500, freqTo: 800, q: 2, gain: 0.08 });
        break;
      }
      case 'whine': {
        // 蚊の「ぷーん」：高い はおとが ちかづいて ふくらみ、通りすぎて すこし 低く なる
        const w = 1.5;
        this.tone(640, t, w, { type: 'sawtooth', gain: 0.022, attack: 0.7, slideTo: 560 });
        this.tone(652, t + 0.02, w, { type: 'sawtooth', gain: 0.016, attack: 0.7, slideTo: 571 });
        this.tone(1280, t, w, { type: 'triangle', gain: 0.012, attack: 0.7, slideTo: 1120 });
        break;
      }
      case 'taiko':
        // むしずもうの 太鼓「どん」
        this.tone(120, t, 0.45, { type: 'sine', gain: 0.6, slideTo: 52 });
        this.tone(240, t, 0.08, { type: 'triangle', gain: 0.12, slideTo: 120 });
        this.noiseBurst(t, 0.12, { type: 'lowpass', freq: 400, gain: 0.35 });
        break;
      case 'clash':
        // ぶつかる「どすっ」
        this.tone(190, t, 0.16, { type: 'triangle', gain: 0.35, slideTo: 80 });
        this.noiseBurst(t, 0.09, { type: 'bandpass', freq: 900, q: 0.8, gain: 0.3 });
        break;
      case 'cheer':
        // おきゃくさんの「わーっ」（ざわざわ ふくらんで しぼむ）
        for (let i = 0; i < 10; i++) this.noiseBurst(t + i * 0.07, 0.5, { type: 'bandpass', freq: 700 + (i % 4) * 350, q: 1.4, gain: 0.07 });
        [72, 76, 79].forEach((n, i) => this.tone(midi(n), t + 0.05 + i * 0.04, 0.5, { type: 'triangle', gain: 0.05, attack: 0.08 }));
        break;
      case 'drip':
        // ツチハンミョウの しずくが「ぽた、ぽた」
        for (let i = 0; i < 3; i++) this.tone(1200 - i * 120, t + i * 0.22, 0.09, { type: 'sine', gain: 0.18, slideTo: 500 - i * 40 });
        break;
      case 'whistle':
        // むしレースの「よーい どん」の ふえ（ぴっ・ぴっ・ぴーっ）
        [0, 0.5, 1.0].forEach((d, i) => this.tone(i === 2 ? 2350 : 1980, t + d, i === 2 ? 0.55 : 0.14, { type: 'square', gain: 0.07, attack: 0.01 }));
        this.noiseBurst(t + 1.0, 0.55, { type: 'bandpass', freq: 2400, q: 6, gain: 0.05 });
        break;
      case 'splash':
        // みずたまりに はいる「ぱしゃっ」
        this.noiseBurst(t, 0.22, { type: 'bandpass', freq: 1800, freqTo: 600, q: 1.2, gain: 0.25 });
        this.tone(700, t, 0.08, { type: 'sine', gain: 0.1, slideTo: 1400 });
        break;
      case 'gust':
        // かぜの「ひゅーっ」
        this.noiseBurst(t, 1.6, { type: 'bandpass', freq: 500, freqTo: 1400, q: 3, gain: 0.18 });
        break;
      case 'hawk':
        // 空の 上の とり「ぴーひょろろ」（とおくから）
        this.tone(1700, t, 0.5, { type: 'sine', gain: 0.08, slideTo: 2100, attack: 0.05 });
        for (let i = 0; i < 3; i++) this.tone(1900 - i * 120, t + 0.55 + i * 0.14, 0.12, { type: 'sine', gain: 0.06, slideTo: 1500 - i * 100 });
        break;
      case 'knock':
        // めいろの かべに ころん（木の 小枝に あたる 音）
        this.tone(520, t, 0.06, { type: 'triangle', gain: 0.16, slideTo: 380 });
        this.noiseBurst(t, 0.04, { type: 'bandpass', freq: 1500, q: 2, gain: 0.08 });
        break;
      case 'plop':
        // あなに すとん（ひゅるる… ぽこっ）
        this.tone(900, t, 0.45, { type: 'sine', gain: 0.16, slideTo: 220 });
        this.tone(180, t + 0.45, 0.16, { type: 'sine', gain: 0.25, slideTo: 120 });
        break;
      case 'nope':
        this.tone(330, t, 0.12, { type: 'sine', gain: 0.2 });
        this.tone(262, t + 0.12, 0.16, { type: 'sine', gain: 0.2 });
        break;
    }
  }

  /**
   * 自動生成の BGM。モードごとの 曲調は `BGM_STYLES`（`bgm.ts`）。
   * 同じ 曲の ままなら 何も しない。ちがう 曲なら 前の 曲を しぼりながら 次の 曲を 小節の 頭から はじめる。
   */
  startBgm(mood: BgmMood) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.bgmMood === mood && this.bgmTimer !== null) return;
    const t = ctx.currentTime;
    if (this.songOut) {
      const old = this.songOut;
      old.gain.cancelScheduledValues(t);
      old.gain.setValueAtTime(old.gain.value, t);
      old.gain.linearRampToValueAtTime(0, t + 0.6);
      window.setTimeout(() => old.disconnect(), 4000);
    }
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(1, t + 0.4);
    out.connect(this.bgmGain);
    this.songOut = out;
    this.bgmMood = mood;
    this.step = 0;
    this.motifs = [];
    this.nextNoteTime = t + 0.15;
    if (this.bgmTimer === null) this.bgmTimer = window.setInterval(() => this.schedule(), 100);
  }

  stopBgm() {
    if (this.bgmTimer !== null) window.clearInterval(this.bgmTimer);
    this.bgmTimer = null;
    this.bgmMood = null;
    if (this.songOut && this.ctx) {
      const old = this.songOut;
      old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      window.setTimeout(() => old.disconnect(), 2000);
    }
    this.songOut = null;
  }

  /** BGM の 楽器 1 音 */
  private voice(v: BgmVoice, note: number, t: number, dur: number, gain: number) {
    const out = this.songOut!;
    const f = midi(note);
    switch (v) {
      case 'bell':
        // オルゴール: 澄んだ 音＋高い 倍音が すぐ 消える
        this.tone(f, t, dur, { type: 'sine', gain, out });
        this.tone(f * 4, t, Math.min(dur, 0.25), { type: 'sine', gain: gain * 0.18, out });
        break;
      case 'marimba':
        this.tone(f, t, dur, { type: 'sine', gain, out });
        this.tone(f * 3.9, t, 0.06, { type: 'sine', gain: gain * 0.25, out });
        break;
      case 'pluck':
        this.tone(f, t, Math.min(dur, 0.35), { type: 'triangle', gain, out });
        break;
      case 'flute':
        // しの笛: ふわっと 立ちあがり、少し 息の 音
        this.tone(f, t, dur, { type: 'sine', gain, attack: 0.05, out });
        this.tone(f * 2, t, dur, { type: 'sine', gain: gain * 0.12, attack: 0.05, out });
        this.noiseBurst(t, Math.min(dur, 0.12), { type: 'bandpass', freq: f * 2, q: 4, gain: gain * 0.25, out });
        break;
      case 'square':
        this.tone(f, t, dur, { type: 'square', gain, out });
        break;
      case 'tri':
        this.tone(f, t, dur, { type: 'triangle', gain, out });
        break;
      case 'sine':
        this.tone(f, t, dur, { type: 'sine', gain, attack: 0.05, out });
        break;
    }
  }

  /** BGM の 打楽器 1 打 */
  private drum(d: DrumName, t: number) {
    const out = this.songOut!;
    switch (d) {
      case 'kick':
        this.tone(130, t, 0.18, { type: 'sine', gain: 0.32, slideTo: 50, out });
        break;
      case 'snare':
        this.noiseBurst(t, 0.1, { type: 'bandpass', freq: 1800, q: 0.9, gain: 0.12, out });
        break;
      case 'hat':
        this.noiseBurst(t, 0.03, { type: 'highpass', freq: 7000, gain: 0.07, out });
        break;
      case 'shaker':
        this.noiseBurst(t, 0.05, { type: 'highpass', freq: 5000, gain: 0.035, out });
        break;
      case 'wood':
        // 時計の「こち」
        this.tone(1750, t, 0.03, { type: 'sine', gain: 0.08, out });
        this.noiseBurst(t, 0.02, { type: 'bandpass', freq: 2600, q: 8, gain: 0.08, out });
        break;
      case 'taiko':
        this.tone(105, t, 0.4, { type: 'sine', gain: 0.24, slideTo: 58, out });
        this.noiseBurst(t, 0.06, { type: 'lowpass', freq: 380, gain: 0.12, out });
        break;
      case 'rim':
        // 太鼓の ふちの「カッ」
        this.tone(950, t, 0.03, { type: 'triangle', gain: 0.06, out });
        this.noiseBurst(t, 0.025, { type: 'bandpass', freq: 3000, q: 4, gain: 0.07, out });
        break;
    }
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.bgmMood || !this.songOut) return;
    const st = BGM_STYLES[this.bgmMood];
    const spb = st.stepsPerBar;
    // しばらく 止まって いたら（タブを もどした ときなど）今から 鳴らす
    if (this.nextNoteTime < ctx.currentTime - 0.5) this.nextNoteTime = ctx.currentTime + 0.05;
    while (this.nextNoteTime < ctx.currentTime + 0.3) {
      const s = this.step++;
      const pos = s % spb;
      const bar = Math.floor(s / spb);
      const off = pos % 2 === 1 ? (st.swing ?? 0) * st.beat : 0;
      const t = this.nextNoteTime + off;
      const chord = st.chords[bar % st.chords.length]!;
      // 16 小節ごとに 新しい モチーフ（8 小節の AABA を 2 回）
      if (pos === 0 && (bar % 16 === 0 || this.motifs.length === 0)) {
        const a = makeMotif(st);
        this.motifs = [a, makeMotif(st), varyMotif(st, a)];
      }
      const pair = Math.floor(bar / 2) % FORM.length;
      // AABA の 2 つめの A は うしろ半分だけ かえる
      const motif = pair === 1 ? this.motifs[2]! : this.motifs[FORM[pair]!]!;
      const idx = motif[(bar % 2) * spb + pos];

      // ベース
      for (const [at, semi, len] of st.bass.notes) {
        if (at === pos) this.voice(st.bass.voice, st.root - 24 + chord + semi, t, st.beat * len, st.bass.gain);
      }
      // 和音
      const triad = [0, chordThird(st, chord), 7].map((d) => st.root - 12 + chord + d);
      if (st.comp && st.comp.at.includes(pos)) {
        for (const n of triad) this.voice(st.comp.voice, n, t, st.beat * st.comp.len, st.comp.gain);
      }
      if (st.pad && pos === 0) {
        for (const n of triad) this.tone(midi(n), t, st.beat * spb, { type: 'sine', gain: st.pad.gain, attack: 0.4, out: this.songOut });
      }
      // メロディ
      if (idx !== null && idx !== undefined) {
        let n = noteOf(st, idx, chord, pos === 0);
        if (Math.random() < st.lead.octave) n += 12;
        while (n > 93) n -= 12;
        this.voice(st.lead.voice, n, t, st.beat * st.lead.len, st.lead.gain);
      }
      // 打楽器
      if (st.drums) {
        for (const [d, at] of Object.entries(st.drums) as [DrumName, number[]][]) {
          if (at.includes(pos)) this.drum(d, t);
        }
      }
      // ときどき まぜる 音
      if (st.sprinkle === 'chirp' && s % 16 === 10) {
        for (let i = 0; i < 6; i++) this.tone(4500, t + i * 0.045, 0.04, { type: 'sine', gain: 0.025, out: this.songOut });
      }
      if (st.sprinkle === 'drip' && pos === 3 && bar % 3 === 2) {
        this.tone(1500 + Math.random() * 300, t, 0.1, { type: 'sine', gain: 0.05, slideTo: 600, out: this.songOut });
      }
      this.nextNoteTime += st.beat;
    }
  }
}

/** 和音の 3 度（音階に 長 3 度が あれば 長、なければ 短） */
function chordThird(st: { scale: number[] }, chord: number) {
  const pcs = st.scale.map((x) => x % 12);
  return pcs.includes((chord + 4) % 12) ? 4 : 3;
}

export const audio = new AudioEngine();
