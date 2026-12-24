import {
  FOOTER_HEIGHT,
  HEADER_HEIGHT,
  MARGIN,
  getSheetMetrics,
  type SheetPage,
} from "@/lib/practice-print/layout";
import { DIGIT_HEIGHT, type NumberPlacement } from "@/lib/practice-print/numberPlacement";
import { KANJIVG_SIZE, toKanjiVgCode } from "@/lib/practice-print/parseKanjiVg";
import { getStrokePaint } from "@/lib/practice-print/strokeColors";
import type { PrintSettings, StrokeData, StrokeStyle } from "@/lib/practice-print/types";

export interface Glyph {
  data: StrokeData;
  placement: NumberPlacement;
}

const FONT = "Arial, Helvetica, 'Hiragino Sans', 'Yu Gothic', Meiryo, sans-serif";
const LINE = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** 色付きの筆画と筆順番号。筆画と番号の色は getStrokePaint から一緒に受け取る。 */
function StrokeOrder({ glyph, style }: { glyph: Glyph; style: StrokeStyle }) {
  const { data, placement } = glyph;
  return (
    <>
      {data.strokes.map(({ d }, i) => (
        <path key={i} d={d} {...LINE} stroke={getStrokePaint(i, style).stroke} strokeWidth={3} />
      ))}
      {placement.numbers.map(({ label, x, y }, i) => {
        const color = getStrokePaint(i, style).number;
        return color ? (
          <text
            key={i}
            x={x}
            y={y + (DIGIT_HEIGHT * placement.size) / 2}
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight={700}
            fontSize={placement.size}
            textAnchor="middle"
            fill={color}
            stroke="#fff"
            strokeWidth={2}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {label}
          </text>
        ) : null;
      })}
    </>
  );
}

function Footer({ width, height, page, total }: { width: number; height: number; page: number; total: number }) {
  const y = height - MARGIN - FOOTER_HEIGHT;
  return (
    <g fontFamily={FONT} fontSize={2.5} fill="#444">
      <text x={MARGIN} y={y + 5}>
        漢字書き順ナビ　https://kanji-stroke-order.com/
      </text>
      <text x={MARGIN} y={y + 8.5}>
        書き順データ：KanjiVG © Ulrich Apel（CC BY-SA 3.0）を加工して作成　https://kanjivg.tagaini.net/
      </text>
      <text x={width - MARGIN} y={y + 5} textAnchor="end" fontSize={3}>
        {page} / {total}
      </text>
    </g>
  );
}

function Header({ width, title, showNameDate }: { width: number; title: string; showNameDate: boolean }) {
  const y = MARGIN + HEADER_HEIGHT - 5;
  const right = width - MARGIN;
  const available = width - MARGIN * 2 - (showNameDate ? 98 : 0);
  const size = Math.min(5, available / Math.max(1, [...title].length));
  return (
    <g fontFamily={FONT} fill="#111">
      <text x={MARGIN} y={y} fontSize={size}>
        {title}
      </text>
      {showNameDate && (
        <>
          <text x={right - 94} y={y} fontSize={3.5}>
            月　　　日
          </text>
          <text x={right - 66} y={y} fontSize={3.5}>
            名前
          </text>
          <path d={`M${right - 57} ${y + 1.5}H${right}`} stroke="#333" strokeWidth={0.25} />
        </>
      )}
    </g>
  );
}

interface PrintSheetProps {
  page: SheetPage;
  settings: PrintSettings;
  glyphs: ReadonlyMap<string, Glyph>;
  pageNumber: number;
  totalPages: number;
  /**
   * 用紙の向きを CSS で指定できないブラウザ向けの案。
   * A4 横の内容を 90 度回転し、A4 縦の用紙に収める（実機確認前のため未確定）。
   */
  rotateToPortrait?: boolean;
}

/**
 * 用紙1ページ分の SVG。寸法はすべて mm で決まり、画面のプレビューと印刷で同じものを使う。
 * 文字と数値は React が属性・テキストとして出力し、取得した SVG を HTML として挿入しない。
 */
export default function PrintSheet({
  page,
  settings,
  glyphs,
  pageNumber,
  totalPages,
  rotateToPortrait = false,
}: PrintSheetProps) {
  const { width, height, cell, gridTop, rowsPerPage } = getSheetMetrics(settings);
  const { columns, rowsPerKanji, traceCells, strokeStyle, showGuides } = settings;
  const scale = cell / KANJIVG_SIZE;
  const blockRows = page.blocks.length * rowsPerKanji;
  const rows = Math.min(rowsPerPage, blockRows + page.extraRows);
  const right = MARGIN + columns * cell;
  const bottom = gridTop + rows * cell;
  const at = (column: number, row: number) =>
    `translate(${MARGIN + column * cell} ${gridTop + row * cell}) scale(${scale})`;

  // 罫線は行数が増えても要素が増えないよう、種類ごとに1本のパスにまとめる
  let grid = "";
  let guides = "";
  for (let r = 0; r <= rows; r++) grid += `M${MARGIN} ${gridTop + r * cell}H${right}`;
  for (let c = 0; c <= columns; c++) grid += `M${MARGIN + c * cell} ${gridTop}V${bottom}`;
  for (let r = 0; r < rows; r++) guides += `M${MARGIN} ${gridTop + (r + 0.5) * cell}H${right}`;
  for (let c = 0; c < columns; c++) guides += `M${MARGIN + (c + 0.5) * cell} ${gridTop}V${bottom}`;
  let separators = "";
  for (let b = 0; b <= page.blocks.length; b++) {
    separators += `M${MARGIN} ${gridTop + b * rowsPerKanji * cell}H${right}`;
  }

  const shapeId = (kanji: string) => `sheet${pageNumber}-${toKanjiVgCode(kanji)}`;
  const content = (
    <>
      <defs>
        {page.blocks.map(({ kanji }) => (
          <g key={kanji} id={shapeId(kanji)} {...LINE}>
            {glyphs.get(kanji)?.data.strokes.map(({ d }, i) => <path key={i} d={d} />)}
          </g>
        ))}
      </defs>
      {(settings.title.trim() || settings.showNameDate) && (
        <Header width={width} title={settings.title.trim()} showNameDate={settings.showNameDate} />
      )}
      {showGuides && <path d={guides} fill="none" stroke="#B5B5B5" strokeWidth={0.12} strokeDasharray="0.8 0.8" />}
      <path d={grid} fill="none" stroke="#666" strokeWidth={0.2} />
      <path d={separators} fill="none" stroke="#222" strokeWidth={0.4} />
      {page.blocks.map(({ kanji, row }) => {
        const glyph = glyphs.get(kanji);
        if (!glyph) return null;
        const href = `#${shapeId(kanji)}`;
        return (
          <g key={kanji}>
            <use href={href} transform={at(0, row)} stroke="#111" strokeWidth={4} />
            <g transform={at(1, row)}>
              <StrokeOrder glyph={glyph} style={strokeStyle} />
            </g>
            {Array.from({ length: traceCells }, (_, i) => (
              <use key={i} href={href} transform={at(2 + i, row)} stroke="#CFCFCF" strokeWidth={4} />
            ))}
          </g>
        );
      })}
      <Footer width={width} height={height} page={pageNumber} total={totalPages} />
    </>
  );

  const rotated = rotateToPortrait && width > height;
  const paperWidth = rotated ? height : width;
  const paperHeight = rotated ? width : height;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={`${paperWidth}mm`}
      height={`${paperHeight}mm`}
      viewBox={`0 0 ${paperWidth} ${paperHeight}`}
      role="img"
      aria-label={`練習プリント ${pageNumber}ページ目：${page.blocks.map((b) => b.kanji).join("、")}`}
      style={{ display: "block" }}
    >
      {rotated ? <g transform={`translate(${paperWidth} 0) rotate(90)`}>{content}</g> : content}
    </svg>
  );
}

export const GUIDE_CELL = 44;

/** 1ページに並べられる拡大見本の数 */
export function getGuideCapacity(settings: PrintSettings) {
  const { width, height } = getSheetMetrics(settings);
  const columns = Math.floor((width - MARGIN * 2) / (GUIDE_CELL + 1));
  const rows = Math.floor((height - MARGIN * 2 - HEADER_HEIGHT - FOOTER_HEIGHT) / (GUIDE_CELL + 1));
  return { columns, rows, perPage: columns * rows };
}

/** 番号が小さくなる字をまとめた拡大見本のページ（試作） */
export function LargeGuideSheet({
  kanji,
  settings,
  glyphs,
  pageNumber,
  totalPages,
}: {
  kanji: readonly string[];
  settings: PrintSettings;
  glyphs: ReadonlyMap<string, Glyph>;
  pageNumber: number;
  totalPages: number;
}) {
  const { width, height } = getSheetMetrics(settings);
  const { columns } = getGuideCapacity(settings);
  const gap = (width - MARGIN * 2 - columns * GUIDE_CELL) / (columns - 1);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={`${width}mm`}
      height={`${height}mm`}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`筆順の拡大見本：${kanji.join("、")}`}
      style={{ display: "block" }}
    >
      <text x={MARGIN} y={MARGIN + HEADER_HEIGHT - 5} fontFamily={FONT} fontSize={5} fill="#111">
        筆順の拡大見本
      </text>
      {kanji.map((char, i) => {
        const glyph = glyphs.get(char);
        if (!glyph) return null;
        const x = MARGIN + (i % columns) * (GUIDE_CELL + gap);
        const y = MARGIN + HEADER_HEIGHT + Math.floor(i / columns) * (GUIDE_CELL + 1);
        return (
          <g key={char}>
            <rect x={x} y={y} width={GUIDE_CELL} height={GUIDE_CELL} fill="none" stroke="#666" strokeWidth={0.25} />
            <g transform={`translate(${x} ${y}) scale(${GUIDE_CELL / KANJIVG_SIZE})`}>
              <StrokeOrder glyph={glyph} style={settings.strokeStyle} />
            </g>
          </g>
        );
      })}
      <Footer width={width} height={height} page={pageNumber} total={totalPages} />
    </svg>
  );
}
