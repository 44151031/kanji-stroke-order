/** 開発中やプレビューの操作を、本番のアクセス解析に混ぜない */
const HOSTS = ["kanji-stroke-order.com", "www.kanji-stroke-order.com"];

/** GA4 へイベントを送る。計測できなくても、利用者の操作は止めない */
export function sendEvent(name: string, params: object): void {
  try {
    if (!HOSTS.includes(window.location.hostname)) return;
    (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.("event", name, params);
  } catch {
    // 計測の失敗は無視する
  }
}

/**
 * 記事の中のリンクを押したことを数える。送るのは、ここに挙げた決まった単語だけ。
 * どの記事かは標準のページ パスで分かるため、送らない。漢字やリンク先の URL も渡さない。
 */
export interface ArticleCta {
  target: "print_all" | "print_grade" | "quiz_misorder" | "quiz_all";
  place: "top" | "toc" | "bottom" | "kanji_links";
}

export function trackArticleCta({ target, place }: ArticleCta): void {
  sendEvent("article_cta_click", { cta_target: target, cta_place: place });
}
