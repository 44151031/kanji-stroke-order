import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { GuideSheet, joinPaths } from "@/components/practice-print/GuideSheets";
import { DEFAULT_SETTINGS } from "@/lib/practice-print/config";
import { createGlyph } from "@/lib/practice-print/glyph";
import { joyo, readStrokes } from "./helpers";

describe("一画ずつの見本", () => {
  test("筆画の数だけコマを作り、番号を1から順に付ける", () => {
    const html = renderToStaticMarkup(
      createElement(GuideSheet, {
        large: [],
        blocks: [{ kanji: "鬱", row: 0 }],
        settings: DEFAULT_SETTINGS,
        glyphs: new Map([["鬱", createGlyph(readStrokes("鬱"))]]),
        pageNumber: 1,
        totalPages: 1,
      })
    );
    const labels = [...html.matchAll(/font-weight="700"[^>]*>(\d+)<\/text>/g)].map((m) => Number(m[1]));
    expect(labels).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
    expect(html.match(/<circle /g)).toHaveLength(29);
    expect(html).toContain("CC BY-SA 3.0");
  });

  test("小文字の m で始まる画も、つなげたときに位置がずれない", () => {
    const all = joyo.map((kanji) => readStrokes(kanji).strokes);
    expect(all.flat().some(({ d }) => /^\s*m/.test(d))).toBe(true);
    expect(all.filter((strokes) => joinPaths(strokes).includes("m"))).toEqual([]);
  }, 30_000);
});
