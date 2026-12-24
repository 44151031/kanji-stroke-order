import { getGuideCapacity, getStepMetrics, paginate, type SheetPage } from "./layout";
import type { PrintSettings } from "./types";

export interface StepBlock {
  kanji: string;
  row: number;
}

export type DocumentPage =
  | { type: "sheet"; page: SheetPage }
  | { type: "large"; kanji: string[] }
  | { type: "steps"; blocks: StepBlock[] };

export interface DocumentInput {
  kanji: readonly string[];
  settings: PrintSettings;
  large: readonly string[];
  steps: readonly string[];
  /** 一画ずつの見本に必要なコマ数（SVG の筆画の数） */
  countStrokes: (kanji: string) => number;
}

export function pageKanji(page: DocumentPage): string[] {
  return page.type === "sheet"
    ? page.page.blocks.map(({ kanji }) => kanji)
    : page.type === "large"
      ? page.kanji
      : page.blocks.map(({ kanji }) => kanji);
}

/**
 * 印刷する全ページを、練習・拡大見本・一画ずつの見本の順に並べる。
 * 画面の枚数表示・プレビュー・印刷は、すべてこの結果を使う。
 */
export function buildDocument({ kanji, settings, large, steps, countStrokes }: DocumentInput): DocumentPage[] {
  const pages: DocumentPage[] = paginate(kanji, settings).map((page) => ({ type: "sheet", page }));

  const { perPage } = getGuideCapacity(settings);
  for (let i = 0; i < large.length; i += perPage) {
    pages.push({ type: "large", kanji: large.slice(i, i + perPage) });
  }

  const { rowsPerPage, framesPerRow } = getStepMetrics(settings);
  let blocks: StepBlock[] = [];
  let row = 0;
  for (const char of steps) {
    const rows = Math.max(1, Math.ceil(countStrokes(char) / framesPerRow));
    if (row + rows > rowsPerPage) {
      pages.push({ type: "steps", blocks });
      blocks = [];
      row = 0;
    }
    blocks.push({ kanji: char, row });
    row += rows;
  }
  if (blocks.length > 0) pages.push({ type: "steps", blocks });
  return pages;
}
