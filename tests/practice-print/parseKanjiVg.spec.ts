import { describe, expect, test } from "vitest";
import { InvalidKanjiVgError, parseKanjiVg } from "@/lib/practice-print/parseKanjiVg";
import { joyo, joyoEntries, readStrokes, readSvg } from "./helpers";

describe("parseKanjiVg", () => {
  test("常用漢字2,136字のパスと番号位置を、元データのまま取り出せる", () => {
    let total = 0;
    for (const kanji of joyo) {
      const svg = readSvg(kanji);
      const { strokes } = parseKanjiVg(svg, kanji);
      const rawPaths = [...svg.matchAll(/<path[^>]*\sd="([^"]*)"/g)].map((m) => m[1]);
      const rawNumbers = [...svg.matchAll(/matrix\(1 0 0 1 (\S+) (\S+)\)">(\d+)</g)];
      expect(strokes.map((s) => s.d)).toEqual(rawPaths);
      expect(strokes.map((s, i) => [s.numberX, s.numberY, i + 1])).toEqual(
        rawNumbers.map((m) => [Number(m[1]), Number(m[2]), Number(m[3])])
      );
      total += strokes.length;
    }
    expect(total).toBe(22366);
  }, 30_000);

  test("画数データと違う11字も、SVG の筆画数をそのまま使う", () => {
    const different = joyoEntries.filter(({ kanji, strokes }) => readStrokes(kanji).strokes.length !== strokes);
    expect(different.map(({ kanji }) => kanji).sort()).toEqual([..."牙衷葛僅遡遜餌餅賭稽謎"].sort());
  });

  test("「口」は 左の縦 → 上から右への折れ → 下の横", () => {
    expect(readStrokes("口").strokes.map((s) => s.d.slice(0, 12))).toEqual([
      "M22.25,33.25",
      "M25.29,35.67",
      "M30.25,77.75",
    ]);
  });

  const valid = readSvg("口");
  test.each([
    ["スクリプト", valid.replace("</svg>", "<script>alert(1)</script></svg>")],
    ["外部要素", valid.replace("</svg>", "<foreignObject></foreignObject></svg>")],
    ["イベント属性", valid.replace("<path ", '<path onload="alert(1)" ')],
    ["外部参照", valid.replace("<path ", '<path xlink:href="https://example.com" ')],
    ["筆画の欠番", valid.replace("053e3-s2", "053e3-s4")],
    ["番号の欠損", valid.replace(/<text[^>]*>2<\/text>/, "")],
    ["番号の入れ替わり", valid.replace(">2</text>", ">3</text>")],
    ["不正なパス", valid.replace("M22.25,33.25", "M22.25,abc")],
    ["不完全な曲線", valid.replace("M22.25,33.25c1.25,", "M22.25,33.25c")],
    ["枠外の座標", valid.replace("M22.25,33.25", "M9922.25,33.25")],
    ["不正な番号位置", valid.replace("15.50 40.50", "NaN 40.50")],
    ["別の漢字", readSvg("山")],
    ["HTML のエラーページ", "<!DOCTYPE html><html><body>404</body></html>"],
    ["巨大なファイル", valid + " ".repeat(70_000)],
    ["空", ""],
  ])("拒否する: %s", (_, svg) => {
    expect(() => parseKanjiVg(svg, "口")).toThrow(InvalidKanjiVgError);
  });
});
