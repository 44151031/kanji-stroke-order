import { describe, expect, test } from "vitest";
import { createGlyph, getGuideAdvice } from "@/lib/practice-print/glyph";
import { readStrokes } from "./helpers";

const cell15 = 277 / 15;
const cell10 = 277 / 10;
const advice = (kanji: string, style: "color" | "mono" | "plain", cell = cell15) =>
  getGuideAdvice(createGlyph(readStrokes(kanji)), style, cell);

describe("見本の提案", () => {
  test("番号が5pt未満になる字だけに拡大見本を勧め、マスが大きければ勧めない", () => {
    for (const kanji of "臓鬱璧嚇鶴") expect(advice(kanji, "color").large).toBe(true);
    for (const kanji of "一口山森暮") expect(advice(kanji, "color").large).toBe(false);
    expect(advice("臓", "color", cell10).large).toBe(false);
  });

  test("位置だけでは対応を誤りやすい字に、モノクロで一画ずつの見本を勧める", () => {
    expect(advice("葉", "mono").steps).toBe(true);
    expect(advice("葉", "color").steps).toBe(false);
    expect(advice("山", "mono").steps).toBe(false);
  });

  test("カラーでも、同じ色の画が番号のそばにある字には勧める", () => {
    for (const kanji of "鬱躍読") expect(advice(kanji, "color").steps).toBe(true);
  });

  test("番号なしでは何も勧めない", () => {
    expect(advice("鬱", "plain")).toEqual({ large: false, steps: false });
  });
});
