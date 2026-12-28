/**
 * 「次に見る漢字」の候補。[漢字, 表示用の読み] だけを持つ。
 * 全ページのHTMLとRSCペイロードに含まれるため、表示に使わない項目は足さない。
 */
export type NextKanjiCandidate = [kanji: string, reading: string];

interface KanjiSource {
  kanji: string;
  on?: string[];
  kun?: string[];
  strokes?: number;
  radicals?: string[];
}

/**
 * 同じ部首を持つ漢字、または画数の差が1以内の漢字を、辞書の順ですべて返す（サーバー側で使う）。
 * 辞書全体をクライアントに渡さないためのもので、件数は絞らない。
 */
export function getNextKanjiCandidates(
  currentKanji: string,
  strokes: number,
  radicals: string[],
  allKanji: KanjiSource[]
): NextKanjiCandidate[] {
  return allKanji
    .filter((k) => {
      if (k.kanji === currentKanji) return false;

      // 同じ部首を持つ漢字
      const kanjiRadicals = k.radicals || [];
      const hasCommonRadical = radicals.some((r) => kanjiRadicals.includes(r));

      // 画数が±1の漢字
      const similarStrokes = Math.abs((k.strokes || 0) - strokes) <= 1;

      return hasCommonRadical || similarStrokes;
    })
    .map((k) => [k.kanji, k.on?.[0] || k.kun?.[0] || ""]);
}
