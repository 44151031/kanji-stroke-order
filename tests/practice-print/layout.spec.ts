import { describe, expect, test } from "vitest";
import {
  countPages,
  countPractice,
  getSheetMetrics,
  paginate,
  suggestPaperSaving,
} from "@/lib/practice-print/layout";
import { DEFAULT_SETTINGS, FOOTER_HEIGHT, MARGIN } from "@/lib/practice-print/config";
import { MAX_KANJI, type PrintSettings } from "@/lib/practice-print/types";
import { joyo } from "./helpers";

const combinations: PrintSettings[] = (["landscape", "portrait"] as const).flatMap((orientation) =>
  ([10, 12, 15, 20] as const).flatMap((columns) =>
    ([1, 2, 3, 4] as const).flatMap((rowsPerKanji) =>
      ([0, 1, 2, 3, 4, 5] as const).map((traceCells) => ({
        ...DEFAULT_SETTINGS, orientation, columns, rowsPerKanji, traceCells,
      }))
    )
  )
);

describe("用紙のレイアウト", () => {
  test("192通りすべてで、欠落・行の分割・はみ出し・空のページがない", () => {
    expect(combinations).toHaveLength(192);
    for (const settings of combinations) {
      const metrics = getSheetMetrics(settings);
      const bottomLimit = metrics.height - MARGIN - FOOTER_HEIGHT + 1e-6;
      for (const count of [1, 9, 10, 80, MAX_KANJI]) {
        const kanji = joyo.slice(0, count);
        const pages = paginate(kanji, settings);
        expect(pages).toHaveLength(countPages(count, settings));
        expect(pages.flatMap((p) => p.blocks.map((b) => b.kanji))).toEqual(kanji);
        for (const page of pages) {
          expect(page.blocks.length).toBeGreaterThan(0);
          const rows = page.blocks.length * settings.rowsPerKanji + page.extraRows;
          expect(rows).toBeLessThanOrEqual(metrics.rowsPerPage);
          expect(metrics.gridTop + rows * metrics.cell).toBeLessThanOrEqual(bottomLimit);
          page.blocks.forEach((b, i) => expect(b.row).toBe(i * settings.rowsPerKanji));
        }
      }
      expect(settings.columns * metrics.cell).toBeCloseTo(metrics.width - MARGIN * 2);
      expect(countPractice(settings).blank).toBeGreaterThan(0);
    }
  });

  test("最大は 202字・4行・A4横10マスの202枚", () => {
    const pages = combinations.map((s) => countPages(MAX_KANJI, s));
    expect(Math.max(...pages)).toBe(202);
    expect(countPages(202, { ...DEFAULT_SETTINGS, columns: 10, rowsPerKanji: 4 })).toBe(202);
  });

  test("仮の標準設定は1ページ9字で、自分で書く欄は11マス", () => {
    expect(getSheetMetrics(DEFAULT_SETTINGS).kanjiPerPage).toBe(9);
    expect(countPractice(DEFAULT_SETTINGS)).toEqual({ trace: 2, blank: 11 });
    expect(countPractice({ ...DEFAULT_SETTINGS, rowsPerKanji: 4 }).blank).toBe(56);
  });

  test("枚数が減る設定だけを少ない順に案内する", () => {
    const settings = { ...DEFAULT_SETTINGS, columns: 10, rowsPerKanji: 4 } as const;
    const plans = suggestPaperSaving<PrintSettings>(settings, (s) => countPages(202, s));
    expect(plans.length).toBeGreaterThan(0);
    expect(plans.every((p) => p.pages < 202)).toBe(true);
    expect(plans.map((p) => p.pages)).toEqual(plans.map((p) => p.pages).sort((a, b) => a - b));
  });
});
