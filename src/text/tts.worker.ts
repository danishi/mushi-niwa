/**
 * 読み上げの 声を 作る Worker（chibi-tts。Irodori-TTS v4.1-Small を 先生に した 小さな 音声合成を WebAssembly で 動かす）。
 * モデルは むしにわと いっしょに 配って いる `public/voice/`（`base`）から 読み、chibi-runtime が Cache Storage に とっておく。
 * 文ごとに 作って すぐ 送る（長い 豆知識でも 最初の 文から 鳴らせる）。あたらしい 読み上げが 来たら 前の 文の 続きは 作らない。
 */
import { limitPeak, load, type Speaker } from 'chibi-runtime/tts';

export type VoiceRequest = { type: 'load'; base: string } | { type: 'speak'; id: number; text: string } | { type: 'stop' };
export type VoiceReply =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'chunk'; id: number; audio: Float32Array; sampleRate: number }
  | { type: 'done'; id: number; ok: boolean };

/** 声は mio（ユーザー判断）。すこし ゆっくり */
const VOICE = 'mio';
const SPEED = 0.95;

// tsconfig は DOM の 型なので、Worker で 使う ところだけ 型を 書く
const scope = self as unknown as {
  postMessage(message: VoiceReply, transfer: Transferable[]): void;
  onmessage: ((e: MessageEvent<VoiceRequest>) => void) | null;
};
let speaker: Speaker | null = null;
let current = 0;

const post = (m: VoiceReply, transfer: Transferable[] = []) => scope.postMessage(m, transfer);

scope.onmessage = (e: MessageEvent<VoiceRequest>) => {
  const m = e.data;
  if (m.type === 'load') {
    load('chibi-tts', { base: m.base }).then(
      (s) => {
        speaker = s;
        post({ type: 'ready' });
      },
      (err: unknown) => post({ type: 'error', message: String(err) }),
    );
  } else if (m.type === 'speak') {
    current = m.id;
    void run(m.id, m.text);
  } else {
    current = 0;
  }
};

/** 文の おわり（。！？…）で 区切る */
function sentences(text: string): string[] {
  return (text.match(/[^。．！？!?…\n]+[。．！？!?…]*/g) ?? []).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
}

async function run(id: number, text: string) {
  let ok = false;
  try {
    if (!speaker) throw new Error('not loaded');
    for (const sentence of sentences(text)) {
      for (const utterance of speaker.utterances(sentence)) {
        if (current !== id) return;
        const audio = speaker.synthesize(utterance, { voice: VOICE, speed: SPEED });
        limitPeak(audio);
        post({ type: 'chunk', id, audio, sampleRate: speaker.sampleRate }, [audio.buffer]);
        ok = true;
        // 次の 文を 作る 前に メッセージを 受けとる（とちゅうで あたらしい 読み上げが 来たら やめる）
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  } catch {
    // 読めない 文は 呼んだ がわが 端末の 音声合成で 読む
  }
  if (current === id) post({ type: 'done', id, ok });
}
