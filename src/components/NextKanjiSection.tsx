"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import KanjiLink from "@/components/common/KanjiLink";
import type { NextKanjiCandidate } from "@/lib/kanji/nextKanjiCandidates";

type Props = {
  /** サーバー側で getNextKanjiCandidates を使って抽出した候補 */
  candidates: NextKanjiCandidate[];
  mode?: "dictionary" | "practice";
};

// Fisher-Yates シャッフル
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function NextKanjiSection({ 
  candidates,
  mode = "dictionary"
}: Props) {
  const [nextKanji, setNextKanji] = useState<NextKanjiCandidate[]>([]);

  useEffect(() => {
    // ランダムに3〜6件選択
    const shuffled = shuffleArray(candidates);
    const count = Math.min(Math.max(3, Math.floor(Math.random() * 4) + 3), shuffled.length);
    setNextKanji(shuffled.slice(0, count));
  }, [candidates]);

  if (nextKanji.length === 0) return null;

  return (
    <Card className="w-full max-w-lg rounded-2xl shadow-sm border">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">次に見る漢字</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-3 justify-center">
          {nextKanji.map(([kanji, reading]) => (
            <KanjiLink
              key={kanji}
              kanji={kanji}
              mode={mode}
              className="w-14 h-14 flex items-center justify-center text-2xl border border-border rounded-xl hover:bg-secondary hover:border-primary/30 transition-all"
              title={`${kanji} - ${reading}`}
            >
              {kanji}
            </KanjiLink>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}


