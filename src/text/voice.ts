import { audio } from '../audio/audio';
import type { VoiceReply, VoiceRequest } from './tts.worker';
import { voiceText } from './voiceText';

/**
 * 読み上げの 声（chibi-tts）。Worker で 合成して、Web Audio で 鳴らす（BGM・効果音と 同じ AudioContext）。
 * 用意が できる まで・読めない 文・音が まだ アンロックされて いない ときは、呼んだ がわが 端末の 音声合成で 読む。
 */
export type VoiceState = 'idle' | 'loading' | 'ready' | 'failed';

export const voiceStatus = { state: 'idle' as VoiceState, error: '', spoken: 0 };

let worker: Worker | null = null;
let seq = 0;
let active = 0;
let fallback: (() => void) | null = null;
let playhead = 0;
let finished = true;
const sources = new Set<AudioBufferSourceNode>();

/** 文と 文の 間 */
const GAP = 0.08;

/** モデルの 読みこみを 始める（最初の 画面が 描けた あと。2 回目からは 端末に とっておいた ものを 使う） */
export function initVoice() {
  if (worker || voiceStatus.state === 'failed') return;
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') {
    fail('no worker / wasm');
    return;
  }
  try {
    worker = new Worker(new URL('./tts.worker.ts', import.meta.url), { type: 'module' });
  } catch (err) {
    fail(String(err));
    return;
  }
  voiceStatus.state = 'loading';
  worker.onmessage = (e: MessageEvent<VoiceReply>) => onReply(e.data);
  worker.onerror = (e) => fail(e.message || 'worker error');
  const base = new URL(`${import.meta.env.BASE_URL}voice`, location.href).href;
  send({ type: 'load', base });
}

function send(m: VoiceRequest) {
  worker?.postMessage(m);
}

function fail(message: string) {
  voiceStatus.state = 'failed';
  voiceStatus.error = message;
  worker?.terminate();
  worker = null;
  const f = fallback;
  stopVoice();
  f?.();
}

/**
 * 声で 読む。用意が できて いなければ false（呼んだ がわが 端末の 音声合成で 読む）。
 * `onUnreadable` は 文が 読めなかった ときに 呼ばれる。
 */
export function speakVoice(text: string, onUnreadable: () => void): boolean {
  if (voiceStatus.state !== 'ready' || !audio.voiceOut()) return false;
  stopVoice();
  active = ++seq;
  fallback = onUnreadable;
  finished = false;
  send({ type: 'speak', id: active, text: voiceText(text) });
  return true;
}

export function stopVoice() {
  if (active) send({ type: 'stop' });
  active = 0;
  fallback = null;
  finished = true;
  for (const s of sources) {
    s.onended = null;
    try {
      s.stop();
    } catch {
      // まだ 始まって いない
    }
  }
  sources.clear();
  playhead = 0;
  audio.duck(false);
}

function onReply(m: VoiceReply) {
  if (m.type === 'ready') {
    voiceStatus.state = 'ready';
    return;
  }
  if (m.type === 'error') {
    fail(m.message);
    return;
  }
  if (m.id !== active) return;
  if (m.type === 'done') {
    finished = true;
    if (!m.ok) {
      const f = fallback;
      stopVoice();
      f?.();
    } else if (sources.size === 0) audio.duck(false);
    return;
  }
  play(m.audio, m.sampleRate);
}

function play(samples: Float32Array, sampleRate: number) {
  const out = audio.voiceOut();
  if (!out) return;
  const { ctx } = out;
  const buffer = ctx.createBuffer(1, samples.length, sampleRate);
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(out.out);
  const at = Math.max(ctx.currentTime + 0.02, playhead);
  src.start(at);
  playhead = at + buffer.duration + GAP;
  sources.add(src);
  audio.duck(true);
  voiceStatus.spoken++;
  src.onended = () => {
    sources.delete(src);
    if (sources.size === 0 && finished) audio.duck(false);
  };
}
