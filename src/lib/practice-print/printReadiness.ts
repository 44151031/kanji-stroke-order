import type { LoadResult } from "./loadStrokes";

export interface PrintReadiness {
  canPrint: boolean;
  loading: string[];
  failed: string[];
  pagesPrepared: number;
  pagesTotal: number;
}

/**
 * 全漢字の取得と全ページの準備が終わるまで印刷を許可しない。
 * 画面側はこの結果を印刷ボタンと印刷 CSS の両方に使い、Ctrl+P でも
 * 未完成のページの代わりに「準備中」の案内だけが印刷されるようにする。
 */
export function getPrintReadiness(
  selected: readonly string[],
  getResult: (kanji: string) => LoadResult | undefined,
  pagesPrepared: number,
  pagesTotal: number
): PrintReadiness {
  const loading = selected.filter((kanji) => !getResult(kanji));
  const failed = selected.filter((kanji) => getResult(kanji)?.status === "failed");
  return {
    canPrint:
      selected.length > 0 &&
      loading.length === 0 &&
      failed.length === 0 &&
      pagesTotal > 0 &&
      pagesPrepared === pagesTotal,
    loading,
    failed,
    pagesPrepared,
    pagesTotal,
  };
}
