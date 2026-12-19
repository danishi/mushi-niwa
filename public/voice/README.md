# 読み上げの モデル（chibi-tts / chibi-yomi）

むしにわの 読み上げは [chibi-runtime](https://github.com/simulacra-inc/chibi-runtime)（npm `chibi-runtime`）で ブラウザの 中だけで 合成する。
ここの ファイルは 外部に 通信しない よう むしにわと いっしょに 配る（`src/text/tts.worker.ts` が `base` に この フォルダを 渡す）。

| ファイル | 出どころ | ライセンス |
|---|---|---|
| `chibi-tts/chibi-runtime/chibi-tts-int4.gguf` | [simulacra-inc/chibi-tts](https://huggingface.co/simulacra-inc/chibi-tts) revision `dbf18c4be44f3f77beb3187d861aacb60336462f`（Irodori-TTS v4.1-Small を 先生に した 4.5M パラメータの 音声合成） | Apache-2.0 |
| `chibi-yomi/chibi-runtime/chibi-yomi-int4.gguf` | [simulacra-inc/chibi-yomi](https://huggingface.co/simulacra-inc/chibi-yomi) revision `d76d99c3c193db5bdd3086cb1723e80fb70749fd`（読みと アクセント） | Apache-2.0 |
| `chibi-yomi/words.tsv` | 同上（英単語の 読みの 辞書） | Apache-2.0 |

並びは Hugging Face の リポジトリと 同じ。chibi-runtime が 読みこむ ときに catalog の 大きさと SHA-256 で 確かめる ので、
`chibi-runtime` を 上げる ときは catalog（`node_modules/chibi-runtime/js/catalog.mjs`）の revision の ファイルに 入れかえる。
ライセンス全文は `LICENSE`。
