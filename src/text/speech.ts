import { useSettings } from '../state/settings';
import { toReading } from './ruby';
import { speakVoice, stopVoice } from './voice';

let jaVoice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (jaVoice !== undefined) return jaVoice;
  const voices = globalThis.speechSynthesis?.getVoices() ?? [];
  jaVoice = voices.find((v) => v.lang === 'ja-JP') ?? voices.find((v) => v.lang.startsWith('ja')) ?? null;
  if (voices.length === 0) jaVoice = undefined; // まだ読み込まれていない
  return jaVoice ?? null;
}

/**
 * 設定で読み上げがオンのとき（`force` は いつでも）話す。声は chibi-tts（`voice.ts`。端末の 中で 合成）。
 * 声の 用意が できる まで・読めない 文は 端末の 音声合成で ひらがなの 読みを 話す。
 */
export function speak(text: string, force = false) {
  if (!force && !useSettings.getState().speech) return;
  globalThis.speechSynthesis?.cancel();
  if (speakVoice(text, () => speakSystem(text))) return;
  speakSystem(text);
}

/** 読み上げを 止める */
export function stopSpeaking() {
  stopVoice();
  globalThis.speechSynthesis?.cancel();
}

function speakSystem(text: string) {
  const synth = globalThis.speechSynthesis;
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(toReading(text));
  u.lang = 'ja-JP';
  u.rate = 0.95;
  u.pitch = 1.15;
  // chibi-tts の 声と 同じく、ほかの 音に くらべて 大きすぎない ように
  u.volume = 0.5;
  const v = pickVoice();
  if (v) u.voice = v;
  synth.speak(u);
}
