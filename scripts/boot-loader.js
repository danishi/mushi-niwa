// 本番の index.html に そのまま うめこむ 小さな スクリプト（`vite.config.ts` の `bootLoader`）。
// React が 動く 前（スクリプトの ダウンロード中）の 進みぐあいを 起動画面の 輪に 出す。
// 読みこみかたには 手を 出さず、ブラウザの「届いた」記録だけを 見る。fetch で 先に 読んで バイト数を 数える やりかたは、
// WebKit で 同じ ファイルを 2 回 ダウンロードして しまう（測って 確かめた）ので 使わない。
// 1 つの ファイルの とちゅうは 分からないので、届くまでの 間は 時間で すこしずつ 進める（つぎの くぎりは こえない）。
(function (sizes, end) {
  var total = 0;
  for (var url in sizes) total += sizes[url];
  var done = 0;
  var since = performance.now();
  var shown = 0;
  var found = false;

  function show() {
    var guess = (1 - done) * 0.8 * (1 - Math.exp((since - performance.now()) / 4000));
    shown = Math.max(shown, (done + guess) * end);
    window.__bootProgress = shown;
    var ring = document.getElementById('boot-ring');
    if (ring) {
      found = true;
      ring.style.setProperty('--p', String(shown));
      ring.lastElementChild.textContent = Math.floor(shown * 100) + '%';
    } else if (found) {
      // React の 起動画面に 入れかわった
      clearInterval(timer);
      if (observer) observer.disconnect();
    }
  }

  var observer = null;
  try {
    observer = new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) {
        var path = new URL(e.name).pathname;
        if (!sizes[path]) return;
        done = Math.min(1, done + sizes[path] / total);
        delete sizes[path];
        since = performance.now();
      });
      show();
    });
    observer.observe({ type: 'resource', buffered: true });
  } catch (e) {
    // 記録が 使えない ブラウザでは 時間だけで 進める
  }
  var timer = setInterval(show, 100);
})(__SIZES__, __END__);
