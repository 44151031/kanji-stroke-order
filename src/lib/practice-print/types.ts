/** 漢字練習プリントの型定義。筆画データは既存の KanjiVG SVG から読み取ったものだけを使う。 */

export interface Stroke {
  /** SVG パス（KanjiVG の値そのまま） */
  d: string;
  /** KanjiVG が定義する番号の位置（文字サイズ 8 のときの左端・ベースライン） */
  numberX: number;
  numberY: number;
}

/** 配列の順番が筆順。画数データ（kanji-joyo.json の strokes）は参照しない。 */
export interface StrokeData {
  kanji: string;
  strokes: Stroke[];
}

export type Orientation = "landscape" | "portrait";
export type Columns = 10 | 12 | 15 | 20;
export type RowsPerKanji = 1 | 2 | 3 | 4;
export type TraceCells = 0 | 1 | 2 | 3 | 4 | 5;
export type StrokeStyle = "color" | "mono" | "plain";

export interface PrintSettings {
  orientation: Orientation;
  columns: Columns;
  rowsPerKanji: RowsPerKanji;
  traceCells: TraceCells;
  strokeStyle: StrokeStyle;
  showGuides: boolean;
  title: string;
  showNameDate: boolean;
}

/** 仮の標準設定。実際の印刷物で視認性を確認するまで確定しない。 */
export const DEFAULT_SETTINGS: PrintSettings = {
  orientation: "landscape",
  columns: 15,
  rowsPerKanji: 1,
  traceCells: 2,
  strokeStyle: "color",
  showGuides: true,
  title: "",
  showNameDate: true,
};

/** 小学4年生の配当 202 字を一括選択できる上限 */
export const MAX_KANJI = 202;
