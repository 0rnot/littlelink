/* 0rnot // sw.js — kill switch. このサイト自身は Service Worker を使わない。
 *
 * 2026-04 まで 0rnot.com を配っていた前のサイト（0rnot/.com、Vite + vite-plugin-pwa）が
 * /sw.js をスコープ / で登録していた。その Workbox は全 URL を CacheFirst
 * （cacheName "ba-cache"、30 日）で持つので、一度開いた端末では前の版が出続ける。
 * 2026-12-10、Instagram 内ブラウザで前の版が時々出ると報告があって分かった。
 *
 * ブラウザは登録済みの SW を同じ URL に取りに来て更新する。ここが 404 だと
 * 古い SW はそのまま残るので、このファイルを置いて「入ったら全部消えて自分も消える」
 * SW に差し替えさせる。消さないこと（古い端末がいつ戻ってくるか分からない）。
 */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
    // 古い SW が出していたページを、ネットワークから読み直させる
    const wins = await self.clients.matchAll({ type: "window" });
    wins.forEach((c) => { try { c.navigate(c.url); } catch (e) {} });
  })());
});
