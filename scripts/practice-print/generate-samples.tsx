/**
 * 試し刷り用の HTML を作る（PDF への変換はブラウザの印刷機能で行う）。
 *   npx tsx scripts/practice-print/generate-samples.tsx <出力フォルダ>
 * 通信はせず、public/kanjivg の SVG だけを読み取る。サイトのビルドには含まれない。
 */
import fs from "fs";
import path from "path";
import { renderToStaticMarkup } from "react-dom/server";
import { LargeGuideSheet, StepGuideSheet } from "@/components/practice-print/GuideSheets";
import PrintSheet from "@/components/practice-print/PrintSheet";
import { DEFAULT_SETTINGS } from "@/lib/practice-print/config";
import { buildDocument } from "@/lib/practice-print/document";
import { createGlyph, getGuideAdvice, type Glyph } from "@/lib/practice-print/glyph";
import { getElementaryKanji } from "@/lib/practice-print/gradeAllocation";
import { getGuideCapacity, getSheetMetrics, paginate } from "@/lib/practice-print/layout";
import { parseKanjiVg, toKanjiVgCode } from "@/lib/practice-print/parseKanjiVg";
import type { PrintSettings } from "@/lib/practice-print/types";

const outDir = process.argv[2];
if (!outDir) throw new Error("出力フォルダを指定してください");
fs.mkdirSync(outDir, { recursive: true });

const FOCUS = [..."口右森酬臓鬱一山璧撲左必嚇暮酪二"];
const STROKE_MISMATCH = [..."牙衷葛僅遡遜餌餅賭稽謎"];
/** KanjiVG の元の位置のまま拡大すると番号が重なりやすい字（計画書 8-3） */
const OVERLAP_PRONE = [..."漢類備富綿敵輸痛権鋼糖厳優難俸峰脇掃偉募嫌滞稚蓄綱嫡摘緩撮趣審蔽凝儒避壁闇醜礁曖襟贈癖繭蹴鐘籍鶴"];

const cache = new Map<string, Glyph>();
function loadGlyphs(kanji: readonly string[]): Map<string, Glyph> {
  return new Map(
    kanji.map((char) => {
      let glyph = cache.get(char);
      if (!glyph) {
        const file = path.join(process.cwd(), "public", "kanjivg", `${toKanjiVgCode(char)}.svg`);
        glyph = createGlyph(parseKanjiVg(fs.readFileSync(file, "utf-8"), char));
        cache.set(char, glyph);
      }
      return [char, glyph];
    })
  );
}

interface Rendered {
  orientation: PrintSettings["orientation"];
  html: string;
}

const STYLE_LABEL = { color: "カラー", mono: "モノクロ", plain: "番号なし" } as const;

function sheets(kanji: readonly string[], change: Partial<PrintSettings>, rotateToPortrait = false): Rendered[] {
  const base = { ...DEFAULT_SETTINGS, ...change };
  const settings: PrintSettings = {
    ...base,
    title:
      change.title ??
      `A4${base.orientation === "landscape" ? "横" : "縦"} ${base.columns}マス ${base.rowsPerKanji}行 ${STYLE_LABEL[base.strokeStyle]}`,
  };
  const pages = paginate(kanji, settings);
  const glyphs = loadGlyphs(kanji);
  return pages.map((page, i) => ({
    orientation: rotateToPortrait ? "portrait" : settings.orientation,
    html: renderToStaticMarkup(
      <PrintSheet
        page={page}
        settings={settings}
        glyphs={glyphs}
        pageNumber={i + 1}
        totalPages={pages.length}
        rotateToPortrait={rotateToPortrait}
      />
    ),
  }));
}

function guides(kanji: readonly string[], change: Partial<PrintSettings>): Rendered[] {
  const settings = { ...DEFAULT_SETTINGS, ...change };
  const { perPage } = getGuideCapacity(settings);
  const glyphs = loadGlyphs(kanji);
  const total = Math.ceil(kanji.length / perPage);
  return Array.from({ length: total }, (_, i) => ({
    orientation: settings.orientation,
    html: renderToStaticMarkup(
      <LargeGuideSheet
        kanji={kanji.slice(i * perPage, (i + 1) * perPage)}
        settings={settings}
        glyphs={glyphs}
        pageNumber={i + 1}
        totalPages={total}
      />
    ),
  }));
}

function steps(kanji: readonly string[], change: Partial<PrintSettings>): Rendered[] {
  const settings = { ...DEFAULT_SETTINGS, ...change };
  const glyphs = loadGlyphs(kanji);
  const pages = buildDocument({
    kanji: [], settings, large: [], steps: kanji, countStrokes: (char) => glyphs.get(char)!.data.strokes.length,
  });
  return pages.flatMap((page, i) =>
    page.type === "steps"
      ? {
          orientation: settings.orientation,
          html: renderToStaticMarkup(
            <StepGuideSheet
              blocks={page.blocks} settings={settings} glyphs={glyphs} pageNumber={i + 1} totalPages={pages.length}
            />
          ),
        }
      : []
  );
}

function checklist(): Rendered {
  const lines = [
    "1. 倍率100%（実際のサイズ）で印刷し、上の線が100mmか定規で測る。",
    "2. 紙を約30cm離し、番号がすべて読めるか確認する。",
    "3. 番号と同じ色の筆画をたどり、対応が分かるか確認する。",
    "4. モノクロ版でも、番号と筆画の対応が分かるか確認する。",
    "5. 用紙の端が切れていないか、余分な白紙がないか確認する。",
    "",
    "プリンター名：＿＿＿＿＿＿＿＿＿＿＿＿　用紙：＿＿＿＿＿＿＿＿＿",
    "読めなかった漢字と番号：＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿",
    "筆画との対応が分かりにくかった漢字：＿＿＿＿＿＿＿＿＿＿＿＿＿",
    "使いやすいマス数：　10 ・ 12 ・ 15 ・ 20　　向き：　横 ・ 縦",
    "拡大見本のページ：　必要 ・ 不要",
  ];
  return {
    orientation: "portrait",
    html: renderToStaticMarkup(
      <svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" style={{ display: "block" }}>
        <g fontFamily="'Yu Gothic', Meiryo, 'Hiragino Sans', sans-serif" fontSize={4.5} fill="#111">
          <text x={20} y={30} fontSize={7}>
            漢字練習プリント 試し刷り確認シート
          </text>
          {lines.map((line, i) => (
            <text key={i} x={20} y={90 + i * 13}>
              {line}
            </text>
          ))}
          <path d="M20 58H120M20 54V62M120 54V62M70 56V60" stroke="#111" strokeWidth={0.3} fill="none" />
          <text x={56} y={51}>
            ← 100mm →
          </text>
        </g>
      </svg>
    ),
  };
}

function write(name: string, title: string, pages: Rendered[]) {
  const body = pages.map(({ orientation, html }) => `<div class="sheet ${orientation}">${html}</div>`).join("\n");
  fs.writeFileSync(
    path.join(outDir, `${name}.html`),
    `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${title}</title>
<style>
@page{margin:0}
@page landscape{size:A4 landscape;margin:0}
@page portrait{size:A4 portrait;margin:0}
html,body{margin:0;padding:0;background:#fff}
.sheet{break-inside:avoid;overflow:hidden}
.sheet+.sheet{break-before:page}
.landscape{page:landscape;width:297mm;height:209.9mm}
.portrait{page:portrait;width:210mm;height:296.9mm}
</style></head><body>
${body}
</body></html>
`
  );
  console.log(`${name}\t${pages.length}`);
}

const all = [...FOCUS, ...STROKE_MISMATCH];
const variations = (["landscape", "portrait"] as const).flatMap((orientation) =>
  ([10, 12, 15, 20] as const).flatMap((columns) =>
    (["color", "mono"] as const).flatMap((strokeStyle) => {
      const settings = { ...DEFAULT_SETTINGS, orientation, columns, strokeStyle, title: "x" };
      return sheets(all.slice(0, getSheetMetrics(settings).kanjiPerPage), { orientation, columns, strokeStyle });
    })
  )
);
const hard = [...FOCUS, ...STROKE_MISMATCH, ...OVERLAP_PRONE].filter((char) =>
  getGuideAdvice(loadGlyphs([char]).get(char)!, "color", getSheetMetrics(DEFAULT_SETTINGS).cell).large
);

write("00-check-sheet", "確認シート", [checklist()]);
write("01-standard-landscape15", "標準設定 重点確認27字", [
  ...sheets(all, {}),
  ...sheets(all, { strokeStyle: "mono" }),
]);
write("02-all-cell-sizes", "用紙の向き・マス数・色の全組み合わせ", variations);
write("03-multiple-rows", "複数行", [
  ...sheets([..."口森鬱璧"], { rowsPerKanji: 2 }),
  ...sheets([..."右酬臓"], { rowsPerKanji: 3 }),
  ...sheets([..."口鬱"], { rowsPerKanji: 4 }),
  ...sheets([..."璧"], { rowsPerKanji: 4, columns: 10 }),
  ...sheets([..."口森鬱璧右"], { rowsPerKanji: 4, orientation: "portrait" }),
  ...sheets([..."口森鬱璧右酬臓"], { rowsPerKanji: 3, orientation: "portrait", columns: 20, traceCells: 5 }),
  ...sheets([..."口森鬱"], { rowsPerKanji: 1, traceCells: 0, strokeStyle: "plain", showGuides: false, showNameDate: false }),
]);
write("04-overlap-prone", "番号が重なりやすい字", sheets(OVERLAP_PRONE, {}));
write("05-large-guide", "拡大見本（試作）", [...guides(hard, {}), ...guides(hard, { strokeStyle: "mono" })]);
write("07-step-guide", "一画ずつの見本（試作）", [
  ...steps([..."葉構亀繭鬱戸"], { strokeStyle: "mono" }),
  ...steps([..."読躍籠鬱森"], {}),
  ...steps([..."鬱読"], { orientation: "portrait" }),
]);
write("06-safari-a-landscape", "Safari確認 A案 横向き指定", sheets(all.slice(0, 18), { title: "A案：印刷画面で横向きを選ぶ" }));
write("06-safari-b-rotated", "Safari確認 B案 90度回転", sheets(all.slice(0, 18), { title: "B案：縦の用紙に90度回転" }, true));

// 印刷せずに枚数だけを確かめる大量印刷の検証用
if (process.argv.includes("--stress")) {
  const grade4 = getElementaryKanji(4);
  write("stress-202-landscape10x4", "stress", sheets(grade4, { columns: 10, rowsPerKanji: 4 }));
  write("stress-202-landscape15x1", "stress", sheets(grade4, {}));
  write("stress-202-portrait15x4", "stress", sheets(grade4, { orientation: "portrait", rowsPerKanji: 4 }));
  write("stress-202-portrait20x1", "stress", sheets(grade4, { orientation: "portrait", columns: 20 }));
}
console.log("拡大見本の対象", hard.join(""));
