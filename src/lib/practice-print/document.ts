import { getGuideCapacity, getStepMetrics, paginate, type SheetPage } from "./layout";
import type { PrintSettings } from "./types";

export interface StepBlock {
  kanji: string;
  row: number;
}

export type DocumentPage =
  | { type: "sheet"; page: SheetPage }
  /** 見本のページ。上に拡大見本、下に一画ずつの見本を置く（どちらか一方だけのこともある） */
  | { type: "guide"; large: string[]; blocks: StepBlock[] };

export interface DocumentInput {
  kanji: readonly string[];
  settings: PrintSettings;
  large: readonly string[];
  steps: readonly string[];
  /** 一画ずつの見本に必要なコマ数（SVG の筆画の数） */
  countStrokes: (kanji: string) => number;
}

/**
 * 印刷する全ページを、練習・見本の順に並べる。
 * 画面の枚数表示・プレビュー・印刷は、すべてこの結果を使う。
 */
export function buildDocument({ kanji, settings, large, steps, countStrokes }: DocumentInput): DocumentPage[] {
  const pages: DocumentPage[] = paginate(kanji, settings).map((page) => ({ type: "sheet", page }));

  const { perPage } = getGuideCapacity(settings);
  let guide = { type: "guide" as const, large: large.slice(0, perPage), blocks: [] as StepBlock[] };
  for (let i = perPage; i < large.length; i += perPage) {
    pages.push(guide);
    guide = { type: "guide", large: large.slice(i, i + perPage), blocks: [] };
  }

  // 最後の拡大見本の下に空きがあれば、そこから一画ずつの見本を入れて用紙を節約する
  let { rowsPerPage } = getStepMetrics(settings, guide.large.length);
  const { framesPerRow } = getStepMetrics(settings);
  let row = 0;
  for (const char of steps) {
    const rows = Math.max(1, Math.ceil(countStrokes(char) / framesPerRow));
    if (row + rows > rowsPerPage) {
      pages.push(guide);
      guide = { type: "guide", large: [], blocks: [] };
      ({ rowsPerPage } = getStepMetrics(settings));
      row = 0;
    }
    guide.blocks.push({ kanji: char, row });
    row += rows;
  }
  if (guide.large.length > 0 || guide.blocks.length > 0) pages.push(guide);
  return pages;
}
