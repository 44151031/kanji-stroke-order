import { describe, expect, test } from "vitest";
import {
  DIGIT_HEIGHT,
  DIGIT_WIDTH,
  MAX_SHIFT,
  MIN_GAP,
  placeNumbers,
  type NumberPlacement,
} from "@/lib/practice-print/numberPlacement";
import { flattenPath, type Point } from "@/lib/practice-print/pathGeometry";
import type { StrokeData } from "@/lib/practice-print/types";
import { joyo, readStrokes } from "./helpers";

const distance = (p: Point, line: Point[]) => Math.min(...line.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));

/** 実装とは別の計算で、重なり・はみ出し・筆画との対応を確かめる */
function problems({ strokes }: StrokeData, { size, numbers }: NumberPlacement): string[] {
  const found: string[] = [];
  const lines = strokes.map((s) => flattenPath(s.d)!);
  const boxes = numbers.map((n) => {
    const w = (n.label.length * DIGIT_WIDTH * size) / 2;
    const h = (DIGIT_HEIGHT * size) / 2;
    return { left: n.x - w, right: n.x + w, top: n.y - h, bottom: n.y + h };
  });
  numbers.forEach((n, i) => {
    const box = boxes[i];
    if (n.label !== String(i + 1)) found.push(`${i + 1}: 番号`);
    if (box.left < 0 || box.top < 0 || box.right > 109 || box.bottom > 109) found.push(`${n.label}: 枠外`);
    for (let j = i + 1; j < boxes.length; j++) {
      const width = Math.min(box.right, boxes[j].right) - Math.max(box.left, boxes[j].left);
      const height = Math.min(box.bottom, boxes[j].bottom) - Math.max(box.top, boxes[j].top);
      // 横に並ぶ番号は、つながって1つの数に見えない間隔が必要
      if (width > 1e-6 - MIN_GAP * size && height > 1e-6) found.push(`${n.label}と${numbers[j].label}: 重なり・近すぎ`);
    }
    const original = {
      x: strokes[i].numberX + n.label.length * DIGIT_WIDTH * 4,
      y: strokes[i].numberY - DIGIT_HEIGHT * 4,
    };
    const shift = Math.hypot(n.x - original.x, n.y - original.y);
    if (shift > MAX_SHIFT + 1e-6) found.push(`${n.label}: 移動 ${shift}`);
    // 元の位置で最寄りだった筆画が、移動後に別の筆画へ変わっていないこと
    const nearestOf = (p: Point) => {
      const d = lines.map((line) => distance(p, line));
      return d.indexOf(Math.min(...d));
    };
    if (nearestOf(original) === i && nearestOf(n) !== i) found.push(`${n.label}: 最寄りの筆画が変化`);
  });
  return found;
}

export function checkPlacements(part: number, parts: number) {
  describe(`番号の配置 ${part}/${parts}`, () => {
    test("重なり・はみ出し・3単位超の移動・対応の取り違えがない", () => {
      const failures: string[] = [];
      for (let i = part - 1; i < joyo.length; i += parts) {
        const data = readStrokes(joyo[i]);
        const placement = placeNumbers(data);
        if (placement.overlaps.length > 0) failures.push(`${joyo[i]} 未解消`);
        failures.push(...problems(data, placement).map((p) => `${joyo[i]} ${p}`));
      }
      expect(failures).toEqual([]);
    }, 60_000);
  });
}
