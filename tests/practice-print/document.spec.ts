import { describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS, FOOTER_HEIGHT, MARGIN } from "@/lib/practice-print/config";
import { buildDocument } from "@/lib/practice-print/document";
import { getSheetMetrics, getStepMetrics } from "@/lib/practice-print/layout";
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

  test("拡大見本の下が空いていれば、一画ずつの見本を同じページに続ける", () => {
    const pages = build(["鬱"], ["鬱"], ["鬱"]);
    expect(pages.slice(1)).toEqual([{ type: "guide", large: ["鬱"], blocks: [{ kanji: "鬱", row: 0 }] }]);
  });

  test("202字すべてに見本を付けても、欠落・重複・1字の分割・はみ出しがない", () => {
    const kanji = getElementaryKanji(4);
    for (const orientation of ["landscape", "portrait"] as const) {
      // 拡大見本の数を変え、同じページに入る行数が変わる場合も調べる
      for (const count of [0, 1, 6, 7, 13, 18, 19, 202]) {
        const large = kanji.slice(0, count);
        const pages = build(kanji, large, kanji, { orientation });
        const guides = pages.flatMap((p) => (p.type === "guide" ? p : []));
        expect(pages.flatMap((p) => (p.type === "sheet" ? p.page.blocks.map((b) => b.kanji) : []))).toEqual(kanji);
        expect(guides.flatMap((p) => p.large)).toEqual(large);
        expect(guides.flatMap((p) => p.blocks.map((b) => b.kanji))).toEqual(kanji);
        for (const page of guides) {
          expect(page.large.length + page.blocks.length).toBeGreaterThan(0);
          const { rowsPerPage, framesPerRow, top, rowHeight, height } = getStepMetrics({ orientation }, page.large.length);
          let row = 0;
          for (const block of page.blocks) {
            expect(block.row).toBe(row);
            row += Math.ceil(countStrokes(block.kanji) / framesPerRow);
          }
          expect(row).toBeLessThanOrEqual(rowsPerPage);
          if (row > 0) expect(top + row * rowHeight).toBeLessThanOrEqual(height - MARGIN - FOOTER_HEIGHT + 1e-6);
        }
      }
    }
  });

  test("余りを練習マスで埋めても、枚数と各漢字の行数は変わらない", () => {
    for (const orientation of ["landscape", "portrait"] as const) {
      for (const columns of [10, 12, 15, 20] as const) {
        for (const rowsPerKanji of [1, 2, 3, 4] as const) {
          for (const count of [1, 2, 9, 10, 80]) {
            const change = { orientation, columns, rowsPerKanji };
            const kanji = getElementaryKanji(4).slice(0, count);
            const plain = build(kanji, [], [], change);
            const filled = build(kanji, [], [], { ...change, fillBlank: true });
            const blocks = (pages: typeof plain) => pages.map((p) => (p.type === "sheet" ? p.page.blocks : null));
            expect(blocks(filled)).toEqual(blocks(plain));
            const { rowsPerPage } = getSheetMetrics({ ...DEFAULT_SETTINGS, ...change });
            for (const p of filled) {
              if (p.type === "sheet") expect(p.page.blocks.length * rowsPerKanji + p.page.extraRows).toBe(rowsPerPage);
            }
          }
        }
      }
    }
  });
});
