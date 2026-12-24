import { GUIDE_CELL, HEADER_HEIGHT, MARGIN, STEP_CAPTION } from "@/lib/practice-print/config";
import type { StepBlock } from "@/lib/practice-print/document";
import { getGuideCapacity, getStepMetrics, PAPER } from "@/lib/practice-print/layout";
import { KANJIVG_SIZE } from "@/lib/practice-print/parseKanjiVg";
import { flattenPath } from "@/lib/practice-print/pathGeometry";
import { getStrokePaint } from "@/lib/practice-print/strokeColors";
import type { PrintSettings, Stroke } from "@/lib/practice-print/types";
import { Footer, FONT, LINE, StrokeOrder, type GlyphSource } from "./PrintSheet";

interface GuideContentProps {
  settings: PrintSettings;
  glyphs: GlyphSource;
}

/** 番号が小さくなる字の拡大見本 */
function LargeGuides({ kanji, glyphs, settings }: GuideContentProps & { kanji: readonly string[] }) {
  const { width } = PAPER[settings.orientation];
  const { columns } = getGuideCapacity(settings);
  const gap = (width - MARGIN * 2 - columns * GUIDE_CELL) / (columns - 1);
  return (
    <>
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
    </>
  );
}

/** 先頭の m は単独なら絶対座標と同じだが、つなげると直前の画からの相対位置になるため M にそろえる */
export function joinPaths(strokes: readonly Stroke[]): string {
  return strokes.map(({ d }) => d.replace(/^\s*m/, "M")).join("");
}

/**
 * 一画ずつの見本。先頭のコマは完成形、続くコマは「書き終えた画＝グレー、今書く画＝濃い線」。
 * 番号をコマの下に置くので、番号と筆画の対応を位置や色で見分ける必要がない。
 */
function StepGuides({
  blocks,
  largeCount,
  glyphs,
  settings,
}: GuideContentProps & { blocks: readonly StepBlock[]; largeCount: number }) {
  const { cell, rowHeight, framesPerRow, top } = getStepMetrics(settings, largeCount);
  const scale = cell / KANJIVG_SIZE;
  return (
    <>
      <text x={MARGIN} y={top - 5} fontFamily={FONT} fontSize={5} fill="#111">
        一画ずつの書き順（● は書き始め）
      </text>
      {blocks.map(({ kanji, row }) => {
        const strokes = glyphs.get(kanji)?.data.strokes;
        if (!strokes) return null;
        const y = top + row * rowHeight;
        return (
          <g key={kanji}>
            <rect x={MARGIN} y={y} width={cell} height={cell} fill="none" stroke="#222" strokeWidth={0.4} />
            <g transform={`translate(${MARGIN} ${y}) scale(${scale})`} {...LINE} stroke="#111" strokeWidth={4}>
              {strokes.map(({ d }, i) => (
                <path key={i} d={d} />
              ))}
            </g>
            {strokes.map(({ d }, i) => {
              const x = MARGIN + (1 + (i % framesPerRow)) * cell;
              const frameY = y + Math.floor(i / framesPerRow) * rowHeight;
              const color = settings.strokeStyle === "mono" ? "#111" : getStrokePaint(i, settings.strokeStyle).stroke;
              const start = flattenPath(d)?.[0];
              return (
                <g key={i}>
                  <rect x={x} y={frameY} width={cell} height={cell} fill="none" stroke="#999" strokeWidth={0.15} />
                  <g transform={`translate(${x} ${frameY}) scale(${scale})`} {...LINE}>
                    {i > 0 && (
                      <path
                        d={joinPaths(strokes.slice(0, i))}
                        stroke="#BDBDBD"
                        strokeWidth={4}
                      />
                    )}
                    <path d={d} stroke={color} strokeWidth={6} />
                    {start && <circle cx={start.x} cy={start.y} r={5.5} fill={color} />}
                  </g>
                  <text
                    x={x + cell / 2}
                    y={frameY + cell + STEP_CAPTION - 1.2}
                    textAnchor="middle"
                    fontFamily="Arial, Helvetica, sans-serif"
                    fontWeight={700}
                    fontSize={3.2}
                    fill={color}
                  >
                    {i + 1}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </>
  );
}

/** 見本のページ。拡大見本の下に空きがあるときは、一画ずつの見本も同じ大きさのまま続ける。 */
export function GuideSheet({
  large,
  blocks,
  settings,
  glyphs,
  pageNumber,
  totalPages,
}: GuideContentProps & {
  large: readonly string[];
  blocks: readonly StepBlock[];
  pageNumber: number;
  totalPages: number;
}) {
  const { width, height } = PAPER[settings.orientation];
  const label = [
    large.length > 0 && `筆順の拡大見本：${large.join("、")}`,
    blocks.length > 0 && `一画ずつの書き順：${blocks.map(({ kanji }) => kanji).join("、")}`,
  ].filter(Boolean);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={`${width}mm`}
      height={`${height}mm`}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label.join("。")}
      style={{ display: "block" }}
    >
      {large.length > 0 && <LargeGuides kanji={large} settings={settings} glyphs={glyphs} />}
      {blocks.length > 0 && (
        <StepGuides blocks={blocks} largeCount={large.length} settings={settings} glyphs={glyphs} />
      )}
      <Footer width={width} height={height} page={pageNumber} total={totalPages} />
    </svg>
  );
}
