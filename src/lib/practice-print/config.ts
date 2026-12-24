import type { PrintSettings } from "./types";

/**
 * 試し刷りの結果で調整する値は、すべてこのファイルに集める。
 * 紙での確認が済むまで仮の値とする。
 */

/** 画面を開いたときの設定 */
export const DEFAULT_SETTINGS: PrintSettings = {
  orientation: "landscape",
  columns: 15,
  rowsPerKanji: 1,
  traceCells: 2,
  strokeStyle: "color",
  showGuides: true,
  title: "",
  showNameDate: true,
  fillBlank: false,
};

/** 用紙の余白と、上部（タイトル・名前）・下部（出典）の高さ（mm） */
export const MARGIN = 10;
export const HEADER_HEIGHT = 13;
export const FOOTER_HEIGHT = 9;

/** お手本・筆順・なぞり書きの線の太さ（KanjiVG の座標単位）と濃さ */
export const MODEL_LINE = { color: "#111", width: 4 };
export const TRACE_LINE = { color: "#CFCFCF", width: 4 };
export const ORDER_LINE_WIDTH = 3;

/** 紙の上で番号がこれより小さい字に、拡大見本を提案する（pt） */
export const MIN_READABLE_PT = 5;
/** 番号から見て、別の筆画がこれ以上近い字に、一画ずつの見本を提案する（座標単位） */
export const UNCLEAR_MARGIN = 1;

/** 拡大見本の1字の大きさ（mm） */
export const GUIDE_CELL = 44;
/** 一画ずつの見本の、1行のコマ数（先頭は完成形） */
export const STEP_COLUMNS = { landscape: 16, portrait: 11 } as const;
/** コマの下に入れる番号の高さ（mm） */
export const STEP_CAPTION = 4.5;
/** 拡大見本と同じページに入れるときの、一画ずつの見本の見出しの高さ（mm） */
export const STEP_HEADING = 10;

/** この枚数を超えると、節約案と印刷前の確認を表示する */
export const PAPER_SAVING_THRESHOLD = 30;
/** マスがこれより小さい設定では注意を表示する（mm） */
export const SMALL_CELL_MM = 14;
