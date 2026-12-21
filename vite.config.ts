import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { BOOT_STEPS } from './src/app/bootProgress.ts';

// GitHub Pages のプロジェクトサイトは /<repo>/ 配下で配信される
const base = process.env.BASE_PATH ?? '/mushi-niwa/';

// 設定画面に出す 版の しるし（CI では コミットの 先頭 7 文字）
const appVersion = `${(process.env.APP_VERSION ?? process.env.GITHUB_SHA ?? 'local').slice(0, 7)} (${new Date().toISOString().slice(0, 10)})`;

/**
 * スクリプトの ダウンロード中から 起動画面に 進みぐあいを 出す 小さな スクリプト（`scripts/boot-loader.js`）を
 * 本番の index.html に うめこむ。どの ファイルが どれくらいの 大きさかは ビルドの 結果から わたす。
 */
function bootLoader(): Plugin {
  return {
    name: 'mushi-boot-loader',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return html;
        const sizes: Record<string, number> = {};
        for (const [, url] of html.matchAll(/<(?:script type="module"|link rel="modulepreload")[^>]*(?:src|href)="([^"]+)"/g)) {
          const out = bundle[url!.slice(base.length)];
          if (out?.type === 'chunk') sizes[url!] = Buffer.byteLength(out.code);
        }
        const at = html.indexOf('<script type="module"');
        if (at < 0 || !Object.keys(sizes).length) throw new Error('bootLoader: index.html に 入口の スクリプトが ない');
        const code = readFileSync(new URL('./scripts/boot-loader.js', import.meta.url), 'utf8')
          .replace(/^\s*\/\/.*\n/gm, '')
          .replace('__SIZES__', () => JSON.stringify(sizes))
          .replace('__END__', String(BOOT_STEPS.downloaded));
        // CSS より 前に 置く（CSS の あとの スクリプトは CSS が 届くまで 動かない）
        return `${html.slice(0, at)}<script>\n${code}</script>\n    ${html.slice(at)}`;
      },
    },
  };
}

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [
    react(),
    bootLoader(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'むしにわ',
        short_name: 'むしにわ',
        description: 'いろいろな むしを おせわする 3D ゲーム',
        lang: 'ja',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#fdf6e3',
        theme_color: '#8bc34a',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // index.html は 先に 取りおきしない。ページを 開く・リロードする たびに まず ネットから 最新を 取り、
        // つながらない ときだけ 前に 開いた ページを 使う（オフラインでも 遊べる）。
        // js / css は ファイル名に ハッシュが 入るので 取りおきして よい。
        // 読み上げの wasm も 取りおく（モデルの ファイル public/voice/ は chibi-runtime が 自分で Cache Storage に とっておく）。
        globPatterns: ['**/*.{js,css,svg,png,webmanifest,wasm}'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'mushi-niwa-pages',
              networkTimeoutSeconds: 4,
              // GitHub Pages の HTTP キャッシュ（10 分）も 使わず、毎回 サーバーに 確かめる
              fetchOptions: { cache: 'no-cache' },
              expiration: { maxEntries: 4 },
            },
          },
        ],
      },
    }),
  ],
  // 読み上げの Worker（chibi-runtime）は wasm の 読みこみで 動的 import を 使うので ES モジュールで 出す
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('node_modules/@react-three/') || id.includes('node_modules/postprocessing')) return 'r3f';
          if (id.includes('node_modules/react')) return 'react';
          return undefined;
        },
      },
    },
  },
});
