import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import PrintSheet from "@/components/practice-print/PrintSheet";
import { paginate } from "@/lib/practice-print/layout";
import { placeNumbers } from "@/lib/practice-print/numberPlacement";
import { getStrokePaint } from "@/lib/practice-print/strokeColors";
import { DEFAULT_SETTINGS } from "@/lib/practice-print/config";
import type { PrintSettings } from "@/lib/practice-print/types";
import { readStrokes } from "./helpers";

function render(kanji: string[], change: Partial<PrintSettings> = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...change };
  const glyphs = new Map(
    kanji.map((k) => {
      const data = readStrokes(k);
      return [k, { data, placement: placeNumbers(data) }];
    })
  );
  const pages = paginate(kanji, settings);
  return renderToStaticMarkup(
    createElement(PrintSheet, { page: pages[0], settings, glyphs, pageNumber: 1, totalPages: pages.length })
  );
}

describe("PrintSheet", () => {
  test("最大画数の「鬱」も、全画と全番号を同じ色で描く", () => {
    const html = render(["鬱"]);
    const { strokes } = readStrokes("鬱");
    expect(strokes).toHaveLength(29);
    strokes.forEach(({ d }, i) => {
      const { stroke, number } = getStrokePaint(i, "color");
      expect(html).toContain(`<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="${stroke}"`);
      expect(html).toMatch(new RegExp(`fill="${number}"[^>]*>${i + 1}</text>`));
    });
  });

  test("お手本1マスとなぞり書きの数が設定どおりで、2行目以降に字を描かない", () => {
    for (const traceCells of [0, 2, 5] as const) {
      const one = render(["山"], { traceCells });
      const four = render(["山"], { traceCells, rowsPerKanji: 4 });
      expect(one.match(/<use /g)).toHaveLength(1 + traceCells);
      expect(four.match(/<use /g)).toHaveLength(1 + traceCells);
    }
  });

  test("行数を増やしても描画要素が増えない", () => {
    const count = (html: string) => html.match(/<[a-z]/g)!.length;
    expect(count(render(["山"], { rowsPerKanji: 4 }))).toBe(count(render(["山"])));
  });

  test("タイトルの記号を無害な文字として出力する", () => {
    const html = render(["山"], { title: '<img src=x onerror="alert(1)">' });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });

  test("出典とライセンスを表示し、画数は表示しない", () => {
    const html = render(["牙"]);
    expect(html).toContain("KanjiVG © Ulrich Apel（CC BY-SA 3.0）");
    expect(html).toContain("https://kanji-stroke-order.com/");
    expect(html).not.toMatch(/\d画/);
  });
});
