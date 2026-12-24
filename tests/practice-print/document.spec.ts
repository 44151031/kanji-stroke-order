import { describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS } from "@/lib/practice-print/config";
import { buildDocument, pageKanji } from "@/lib/practice-print/document";
import { getStepMetrics } from "@/lib/practice-print/layout";
import type { PrintSettings } from "@/lib/practice-print/types";
import { getElementaryKanji } from "@/lib/practice-print/gradeAllocation";
import { readStrokes } from "./helpers";

const countStrokes = (kanji: string) => readStrokes(kanji).strokes.length;
const build = (kanji: string[], large: string[], steps: string[], change: Partial<PrintSettings> = {}) =>
  buildDocument({ kanji, large, steps, settings: { ...DEFAULT_SETTINGS, ...change }, countStrokes });

describe("印刷する書類", () => {
  test("見本がなければ練習ページだけになり、何も選ばなければ0枚", () => {
    expect(build([], [], [])).toEqual([]);
    expect(build(["山"], [], []).map((p) => p.type)).toEqual(["sheet"]);
  });

  test("練習、拡大見本、一画ずつの見本の順に並ぶ", () => {
    expect(build(["鬱"], ["鬱"], ["鬱"]).map((p) => p.type)).toEqual(["sheet", "large", "steps"]);
  });

  test("202字すべてに見本を付けても、欠落・重複・1字の分割・はみ出しがない", () => {
    const kanji = getElementaryKanji(4);
    for (const orientation of ["landscape", "portrait"] as const) {
      const pages = build(kanji, kanji, kanji, { orientation });
      for (const type of ["sheet", "large", "steps"] as const) {
        expect(pages.filter((p) => p.type === type).flatMap(pageKanji)).toEqual(kanji);
      }
      const { rowsPerPage, framesPerRow } = getStepMetrics({ orientation });
      for (const page of pages) {
        if (page.type !== "steps") continue;
        let row = 0;
        for (const block of page.blocks) {
          expect(block.row).toBe(row);
          row += Math.ceil(countStrokes(block.kanji) / framesPerRow);
        }
        expect(row).toBeLessThanOrEqual(rowsPerPage);
      }
    }
  });
});
