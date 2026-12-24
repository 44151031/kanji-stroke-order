import {
  FOOTER_HEIGHT,
  GUIDE_CELL,
  HEADER_HEIGHT,
  MARGIN,
  STEP_CAPTION,
  STEP_COLUMNS,
  STEP_HEADING,
} from "./config";
import type { Columns, Orientation, PrintSettings, RowsPerKanji } from "./types";

/** 単位はすべて mm */
export const PAPER = {
  landscape: { width: 297, height: 210 },
  portrait: { width: 210, height: 297 },
} as const;

export interface SheetMetrics {
  width: number;
  height: number;
  cell: number;
  gridTop: number;
  rowsPerPage: number;
  kanjiPerPage: number;
}

export interface SheetBlock {
  kanji: string;
  /** ページ内の開始行（0 始まり） */
  row: number;
}

export interface SheetPage {
  blocks: SheetBlock[];
  /** 漢字を割り当てていない余りの行。練習用の空欄として印刷する */
  extraRows: number;
}

type LayoutSettings = Pick<PrintSettings, "orientation" | "columns" | "rowsPerKanji" | "title" | "showNameDate"> &
  Partial<Pick<PrintSettings, "fillBlank">>;

export function getSheetMetrics(settings: LayoutSettings): SheetMetrics {
  const { width, height } = PAPER[settings.orientation];
  const cell = (width - MARGIN * 2) / settings.columns;
  const header = settings.title.trim() || settings.showNameDate ? HEADER_HEIGHT : 0;
  const rowsPerPage = Math.floor((height - MARGIN * 2 - header - FOOTER_HEIGHT) / cell + 1e-9);
  return {
    width,
    height,
    cell,
    gridTop: MARGIN + header,
    rowsPerPage,
    kanjiPerPage: Math.floor(rowsPerPage / settings.rowsPerKanji),
  };
}

/** 1字の行は必ず同じページに収める。固定の枚数上限は設けない。 */
export function paginate(kanji: readonly string[], settings: LayoutSettings): SheetPage[] {
  const { rowsPerPage, kanjiPerPage } = getSheetMetrics(settings);
  const pages: SheetPage[] = [];
  for (let i = 0; i < kanji.length; i += kanjiPerPage) {
    const blocks = kanji
      .slice(i, i + kanjiPerPage)
      .map((char, index) => ({ kanji: char, row: index * settings.rowsPerKanji }));
    const filled = blocks.length === kanjiPerPage || settings.fillBlank;
    pages.push({ blocks, extraRows: filled ? rowsPerPage - blocks.length * settings.rowsPerKanji : 0 });
  }
  return pages;
}

export function countPages(kanjiCount: number, settings: LayoutSettings): number {
  return Math.ceil(kanjiCount / getSheetMetrics(settings).kanjiPerPage);
}

export function countPractice(settings: Pick<PrintSettings, "columns" | "rowsPerKanji" | "traceCells">) {
  return {
    trace: settings.traceCells,
    blank: settings.columns * settings.rowsPerKanji - 2 - settings.traceCells,
  };
}

/** 拡大見本のページに並べられる数 */
export function getGuideCapacity(settings: Pick<PrintSettings, "orientation">) {
  const { width, height } = PAPER[settings.orientation];
  const columns = Math.floor((width - MARGIN * 2) / (GUIDE_CELL + 1));
  const rows = Math.floor((height - MARGIN * 2 - HEADER_HEIGHT - FOOTER_HEIGHT) / (GUIDE_CELL + 1));
  return { columns, rows, perPage: columns * rows };
}

/**
 * 一画ずつの見本の寸法。先頭の1コマは完成形に使う。
 * 同じページに拡大見本が largeCount 字あるときは、その下の空きに入る行数を返す。コマの大きさは変えない。
 */
export function getStepMetrics(settings: Pick<PrintSettings, "orientation">, largeCount = 0) {
  const { width, height } = PAPER[settings.orientation];
  const columns = STEP_COLUMNS[settings.orientation];
  const cell = (width - MARGIN * 2) / columns;
  const rowHeight = cell + STEP_CAPTION;
  const largeRows = Math.ceil(largeCount / getGuideCapacity(settings).columns);
  const top = MARGIN + HEADER_HEIGHT + (largeRows > 0 ? largeRows * (GUIDE_CELL + 1) + STEP_HEADING : 0);
  const rowsPerPage = Math.max(0, Math.floor((height - MARGIN - FOOTER_HEIGHT - top) / rowHeight));
  return { width, height, cell, rowHeight, top, rowsPerPage, framesPerRow: columns - 1 };
}

export interface PaperSaving {
  orientation: Orientation;
  columns: Columns;
  rowsPerKanji: RowsPerKanji;
  pages: number;
}

/**
 * 設定を1項目だけ変えて枚数を減らせる案を、少ない順に返す。
 * 見本のページを含む総枚数で比べられるよう、数え方は呼び出し側が渡す。
 */
export function suggestPaperSaving<T extends LayoutSettings>(
  settings: T,
  count: (settings: T) => number
): PaperSaving[] {
  const current = count(settings);
  const { orientation, columns, rowsPerKanji } = settings;
  const candidates = [
    ...(orientation === "landscape" ? [{ orientation: "portrait" as const, columns, rowsPerKanji }] : []),
    ...([12, 15] as const).filter((c) => c > columns).map((c) => ({ orientation, columns: c, rowsPerKanji })),
    ...([1, 2, 3] as const).filter((r) => r < rowsPerKanji).map((r) => ({ orientation, columns, rowsPerKanji: r })),
  ];
  return candidates
    .map((candidate) => ({ ...candidate, pages: count({ ...settings, ...candidate }) }))
    .filter(({ pages }) => pages < current)
    .sort((a, b) => a.pages - b.pages);
}
