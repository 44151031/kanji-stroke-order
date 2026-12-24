import type { Columns, Orientation, PrintSettings, RowsPerKanji } from "./types";

/** 単位はすべて mm */
export const PAPER = {
  landscape: { width: 297, height: 210 },
  portrait: { width: 210, height: 297 },
} as const;
export const MARGIN = 10;
export const HEADER_HEIGHT = 13;
export const FOOTER_HEIGHT = 9;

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
  /** 1字分に満たない余りの行。練習用の空欄として印刷する */
  extraRows: number;
}

type LayoutSettings = Pick<PrintSettings, "orientation" | "columns" | "rowsPerKanji" | "title" | "showNameDate">;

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
    const full = blocks.length === kanjiPerPage;
    pages.push({ blocks, extraRows: full ? rowsPerPage - kanjiPerPage * settings.rowsPerKanji : 0 });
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

export const PAPER_SAVING_THRESHOLD = 30;

export interface PaperSaving {
  orientation: Orientation;
  columns: Columns;
  rowsPerKanji: RowsPerKanji;
  pages: number;
}

/** 枚数が多いとき、設定を1項目だけ変えて減らせる案を少ない順に返す。 */
export function suggestPaperSaving(kanjiCount: number, settings: LayoutSettings): PaperSaving[] {
  const current = countPages(kanjiCount, settings);
  if (current <= PAPER_SAVING_THRESHOLD) return [];
  const { orientation, columns, rowsPerKanji } = settings;
  const candidates = [
    ...(orientation === "landscape" ? [{ orientation: "portrait" as const, columns, rowsPerKanji }] : []),
    ...([12, 15] as const).filter((c) => c > columns).map((c) => ({ orientation, columns: c, rowsPerKanji })),
    ...([1, 2, 3] as const).filter((r) => r < rowsPerKanji).map((r) => ({ orientation, columns, rowsPerKanji: r })),
  ];
  return candidates
    .map((candidate) => ({ ...candidate, pages: countPages(kanjiCount, { ...settings, ...candidate }) }))
    .filter(({ pages }) => pages < current)
    .sort((a, b) => a.pages - b.pages);
}
