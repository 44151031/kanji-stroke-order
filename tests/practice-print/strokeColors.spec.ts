import { describe, expect, test } from "vitest";
import { getStrokePaint, STROKE_COLORS } from "@/lib/practice-print/strokeColors";

function contrastOnWhite(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe("配色", () => {
  test("カラーでは最大画数まで、筆画と番号が必ず同じ色になる", () => {
    for (let i = 0; i < 40; i++) {
      const { stroke, number } = getStrokePaint(i, "color");
      expect(number).toBe(stroke);
      expect(getStrokePaint(i + 1, "color").stroke).not.toBe(stroke);
    }
  });

  test("白地でのコントラスト比が4.5以上", () => {
    expect(STROKE_COLORS.filter((color) => contrastOnWhite(color) < 4.5)).toEqual([]);
  });

  test("モノクロは黒い番号、番号なしは番号を描かない", () => {
    expect(getStrokePaint(3, "mono").number).toBe("#000000");
    expect(getStrokePaint(3, "plain").number).toBeNull();
  });
});
