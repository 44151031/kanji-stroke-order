import fs from "fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import CommonMisorderKanjiPage, { metadata } from "@/app/articles/common-misorder-kanji/page";
import { getArticle } from "@/lib/articles";
import { misorderItems } from "@/lib/commonMisorderKanji";
import { parseFragment } from "@/lib/practice-print/fragment";
import { toUnicodeSlug } from "@/lib/slugHelpers";

const joyo: { kanji: string; strokes: number }[] = JSON.parse(fs.readFileSync("data/kanji-joyo.json", "utf-8"));
const html = renderToStaticMarkup(<CommonMisorderKanjiPage />);
const kanji = misorderItems.map((item) => item.kanji);

describe("書き順を間違えやすい漢字50選", () => {
  test("50字は重複がなく、従来の20字を同じ順で先頭に置き、記事の登録と一致する", () => {
    expect(new Set(kanji).size).toBe(50);
    expect(kanji.slice(0, 20).join("")).toBe("九左右成区武飛非然録券並斜祭料点焼働続感");
    expect(getArticle("common-misorder-kanji")!.kanji).toEqual(kanji);
  });

  test("見出しは番号順に50件で、従来の見出しの書式を保つ", () => {
    misorderItems.forEach(({ kanji: k, point }, i) => {
      const heading = `${i + 1}. ${k}：${point}`;
      expect(html.replace(/<!-- -->/g, "").split(`>${heading}</h2>`)).toHaveLength(2);
    });
  });

  test("目次の全リンクに移動先があり、id は重複しない", () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const targets = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(targets).toHaveLength(100);
    for (const k of kanji) {
      expect(targets.filter((t) => t === `kanji-${toUnicodeSlug(k)}`)).toHaveLength(2);
      expect(ids).toContain(`kanji-${toUnicodeSlug(k)}`);
    }
  });

  test("プリントのリンクは、50字まとめて2件と学年別に分けた50字を引き継ぐ", () => {
    const set = new Set(joyo.map((entry) => entry.kanji));
    const lists = [...html.matchAll(/href="\/practice-print(#[^"]+)"/g)].map((m) => {
      const handoff = parseFragment(m[1], set);
      return handoff?.type === "kanji" ? handoff.kanji : [];
    });
    const all = lists.filter((list) => list.length === 50);
    expect(all).toEqual([kanji, kanji]);
    expect(lists.filter((list) => list.length < 50).flat().sort()).toEqual([...kanji].sort());
  });

  test("画数は、サイトのデータとKanjiVGの筆画の数が一致する", () => {
    for (const k of kanji) {
      const file = `public/kanjivg/${k.codePointAt(0)!.toString(16).padStart(5, "0")}.svg`;
      const paths = fs.readFileSync(file, "utf-8").match(/<path /g)!.length;
      expect(joyo.find((entry) => entry.kanji === k)!.strokes, k).toBe(paths);
    }
  });

  test("canonical は変えず、title に50選を使う", () => {
    expect(metadata.alternates?.canonical).toBe("https://kanji-stroke-order.com/articles/common-misorder-kanji");
    expect(metadata.title).toBe("書き順を間違えやすい漢字50選｜小学生・中学受験・漢検対策");
    expect(html).not.toContain("20選");
  });
});
