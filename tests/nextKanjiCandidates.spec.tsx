import { describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";

const { captured } = vi.hoisted(() => ({ captured: [] as { candidates: [string, string][]; mode?: string }[] }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), notFound: () => { throw new Error("notFound"); } }));
vi.mock("@/components/NextKanjiSection", () => ({ default: () => null }));

import KanjiPage from "@/app/kanji/[slug]/page";
import PracticePage from "@/app/kanji/[slug]/practice/page";
import NextKanjiSection from "@/components/NextKanjiSection";
import { getNextKanjiCandidates } from "@/lib/kanji/nextKanjiCandidates";
import { toUnicodeSlug } from "@/lib/slugHelpers";
import dictionary from "../data/kanji-dictionary.json";

type Entry = (typeof dictionary)[number];

// 以前クライアント側で全漢字から選んでいたときの条件。変更前のコードをそのまま残し、比較の基準にする
function originalCandidates(currentKanji: string, strokes: number, radicals: string[], allKanji: Entry[]) {
  return allKanji.filter((k) => {
    if (k.kanji === currentKanji) return false;
    const kanjiRadicals = (k as { radicals?: string[] }).radicals || [];
    const hasCommonRadical = radicals.some((r) => kanjiRadicals.includes(r));
    const kanjiStrokes = (k as { strokes?: number }).strokes || 0;
    const similarStrokes = Math.abs(kanjiStrokes - strokes) <= 1;
    return hasCommonRadical || similarStrokes;
  });
}
const expected = (k: Entry) =>
  originalCandidates(k.kanji, k.strokes, k.radicals, dictionary).map((c) => [c.kanji, c.on?.[0] || c.kun?.[0] || ""]);

// ページの出力から NextKanjiSection に渡した props を取り出す
function collect(node: ReactNode) {
  if (Array.isArray(node)) return node.forEach(collect);
  if (!node || typeof node !== "object" || !("props" in node)) return;
  const el = node as ReactElement<{ children?: ReactNode }>;
  if (el.type === NextKanjiSection) captured.push(el.props as never);
  collect(el.props.children);
}

describe("次に見る漢字の候補", () => {
  it("全2,136字で、候補・順序・読みが以前の選び方と一致する", () => {
    expect(dictionary).toHaveLength(2136);
    const different = dictionary.filter(
      (k) => JSON.stringify(getNextKanjiCandidates(k.kanji, k.strokes, k.radicals, dictionary)) !== JSON.stringify(expected(k))
    );
    expect(different.map((k) => k.kanji)).toEqual([]);
  });

  it("渡すデータは、全漢字を渡していたときより平均90%以上小さい", () => {
    const size = (v: unknown) => Buffer.byteLength(JSON.stringify(v));
    const total = dictionary.reduce(
      (sum, k) => sum + size(getNextKanjiCandidates(k.kanji, k.strokes, k.radicals, dictionary)), 0);
    expect(total / dictionary.length).toBeLessThan(size(dictionary) * 0.1);
  });

  it("部首がない漢字は画数だけで選び、辞書が空なら候補も空になる", () => {
    const all = [{ kanji: "一", strokes: 1 }, { kanji: "二", strokes: 2, kun: ["ふた"] }, { kanji: "川", strokes: 3 }];
    expect(getNextKanjiCandidates("一", 1, [], all)).toEqual([["二", "ふた"]]);
    expect(getNextKanjiCandidates("一", 1, [], [])).toEqual([]);
  });

  it("漢字詳細と練習モードの両方が、候補だけを渡す", async () => {
    for (const kanji of ["一", "極", "籠"]) {
      const params = Promise.resolve({ slug: toUnicodeSlug(kanji) });
      captured.length = 0;
      collect(await KanjiPage({ params }));
      collect(await PracticePage({ params }));
      const candidates = expected(dictionary.find((k) => k.kanji === kanji)!);
      expect(captured).toEqual([{ candidates }, { candidates, mode: "practice" }]);
    }
  });
});
