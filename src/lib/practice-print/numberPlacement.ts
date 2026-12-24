import { KANJIVG_SIZE } from "./parseKanjiVg";
import { flattenPath, resample, type Point } from "./pathGeometry";
import type { StrokeData } from "./types";

/** 番号の書体（Arial 系の太字）の、文字サイズに対する数字の幅と高さ */
export const DIGIT_WIDTH = 0.556;
export const DIGIT_HEIGHT = 0.716;

/**
 * 隣の番号との間に空ける幅（文字サイズに対する割合）。
 * 重なっていなくても、近すぎると「18」「19」が「1819」に見えるため。
 */
export const MIN_GAP = 0.25;

const KANJIVG_NUMBER_SIZE = 8;
export const MAX_NUMBER_SIZE = 16;
export const MIN_NUMBER_SIZE = 6;
const SIZE_STEP = 0.5;
/** KanjiVG の位置から動かしてよい距離（暫定） */
export const MAX_SHIFT = 3;
const FRAME_PADDING = 1;
/** 1画のうち番号で隠れてよい長さの割合 */
const MAX_HIDDEN = 0.34;
const SAMPLE_SPACING = 1.5;

/** 紙の上でこれより小さい番号は、拡大見本の対象とする（暫定。試し刷りで決める） */
export const MIN_READABLE_PT = 5;
const PT_PER_MM = 72 / 25.4;

export interface PlacedNumber {
  label: string;
  /** 番号の中心 */
  x: number;
  y: number;
  /** KanjiVG の位置から動かした距離 */
  shift: number;
}

export interface NumberPlacement {
  size: number;
  numbers: PlacedNumber[];
  /** 番号同士が重なる、または近すぎるまま解消できなかった組 */
  overlaps: [number, number][];
}

interface Candidate extends Point {
  shift: number;
  hidden: number[];
  hiddenTotal: number;
}

interface Anchor extends Point {
  label: string;
}

const OFFSETS: (Point & { shift: number })[] = [
  { x: 0, y: 0, shift: 0 },
  ...[1, 2, MAX_SHIFT].flatMap((radius) =>
    Array.from({ length: 12 }, (_, i) => ({
      x: radius * Math.cos((i * Math.PI) / 6),
      y: radius * Math.sin((i * Math.PI) / 6),
      shift: radius,
    }))
  ),
];

const halfWidth = (label: string, size: number) => (label.length * DIGIT_WIDTH * size) / 2;
const halfHeight = (size: number) => (DIGIT_HEIGHT * size) / 2;

/** 重なり、または横に並んで近すぎる部分の面積 */
function overlapArea(a: Point, aLabel: string, b: Point, bLabel: string, size: number): number {
  const width = halfWidth(aLabel, size) + halfWidth(bLabel, size) + MIN_GAP * size - Math.abs(a.x - b.x);
  const height = halfHeight(size) * 2 - Math.abs(a.y - b.y);
  return width > 1e-9 && height > 1e-9 ? width * height : 0;
}

function nearest(point: Point, line: readonly Point[]): number {
  let best = Infinity;
  for (const p of line) best = Math.min(best, Math.hypot(p.x - point.x, p.y - point.y));
  return best;
}

/** 自分の筆画までの距離と、ほかの筆画までの距離の差。大きいほど対応が明確 */
function association(point: Point, index: number, lines: readonly Point[][]) {
  let other = Infinity;
  lines.forEach((line, i) => {
    if (i !== index) other = Math.min(other, nearest(point, line));
  });
  const own = nearest(point, lines[index]);
  return { own, margin: other - own };
}

/**
 * KanjiVG の番号位置を基準に、読みやすい最大の文字サイズを字ごとに決める。
 * 位置を動かすのは MAX_SHIFT 以内で、対応する筆画との関係が保たれる場合だけ。
 */
export function placeNumbers(data: StrokeData): NumberPlacement {
  const lines = data.strokes.map(({ d }) => resample(flattenPath(d) ?? [], SAMPLE_SPACING));
  const anchors: Anchor[] = data.strokes.map(({ numberX, numberY }, index) => {
    const label = String(index + 1);
    return {
      label,
      x: numberX + halfWidth(label, KANJIVG_NUMBER_SIZE),
      y: numberY - halfHeight(KANJIVG_NUMBER_SIZE),
    };
  });

  // 対応関係を損なわない移動先を先に絞り込む（文字サイズによらない）
  const allowed = anchors.map((anchor, index) => {
    const original = association(anchor, index, lines);
    return OFFSETS.map(({ x, y, shift }) => ({ x: anchor.x + x, y: anchor.y + y, shift }))
      .filter((point) => {
        if (point.shift === 0) return true;
        const moved = association(point, index, lines);
        // 元の位置で自分の筆画が最寄り（または僅差）なら、移動後ははっきり最寄りであること
        const required = original.margin > -0.5 ? Math.max(Math.min(original.margin, 2), 0.5) : original.margin;
        return moved.own <= original.own + 1.5 && moved.margin >= required;
      });
  });

  const boxes = lines.map((line) => ({
    left: Math.min(...line.map((p) => p.x)),
    right: Math.max(...line.map((p) => p.x)),
    top: Math.min(...line.map((p) => p.y)),
    bottom: Math.max(...line.map((p) => p.y)),
  }));
  const hiddenBy = (point: Point, label: string, size: number) => {
    const w = halfWidth(label, size) + 0.5;
    const h = halfHeight(size) + 0.5;
    return lines.map((line, i) => {
      const box = boxes[i];
      if (point.x + w <= box.left || point.x - w >= box.right || point.y + h <= box.top || point.y - h >= box.bottom) {
        return 0;
      }
      let count = 0;
      for (const p of line) if (Math.abs(p.x - point.x) < w && Math.abs(p.y - point.y) < h) count++;
      return count;
    });
  };

  const attempt = (size: number) => {
    const candidates: Candidate[][] = allowed.map((points, index) => {
      const { label } = anchors[index];
      const w = halfWidth(label, size) + FRAME_PADDING;
      const h = halfHeight(size) + FRAME_PADDING;
      return points
        .filter((p) => p.x >= w && p.x <= KANJIVG_SIZE - w && p.y >= h && p.y <= KANJIVG_SIZE - h)
        .map((p) => {
          const hidden = hiddenBy(p, label, size);
          return { ...p, hidden, hiddenTotal: hidden.reduce((sum, n) => sum + n, 0) };
        });
    });
    if (candidates.some((list) => list.length === 0)) return null;

    const chosen = candidates.map((list) => list[0]);
    const conflict = (index: number, point: Point) =>
      chosen.reduce(
        (sum, other, i) =>
          i === index ? sum : sum + overlapArea(point, anchors[index].label, other, anchors[i].label, size),
        0
      );
    for (let round = 0; round < 6; round++) {
      let changed = false;
      candidates.forEach((list, index) => {
        let best = chosen[index];
        let bestCost = Infinity;
        for (const candidate of list) {
          const cost = conflict(index, candidate) * 50 + candidate.hiddenTotal * 1.5 + candidate.shift;
          if (cost < bestCost - 1e-9) {
            best = candidate;
            bestCost = cost;
          }
        }
        if (best !== chosen[index]) {
          chosen[index] = best;
          changed = true;
        }
      });
      if (!changed) break;
    }

    const overlaps: [number, number][] = [];
    chosen.forEach((a, i) => {
      for (let j = i + 1; j < chosen.length; j++) {
        if (overlapArea(a, anchors[i].label, chosen[j], anchors[j].label, size) > 0) overlaps.push([i + 1, j + 1]);
      }
    });
    const hiddenRatio = Math.max(
      ...lines.map((line, i) => chosen.reduce((sum, c) => sum + c.hidden[i], 0) / line.length)
    );
    return {
      overlaps,
      hiddenRatio,
      placement: {
        size,
        overlaps,
        numbers: chosen.map(({ x, y, shift }, i) => ({ label: anchors[i].label, x, y, shift })),
      },
    };
  };

  let fallback: NumberPlacement | null = null;
  for (let size = MAX_NUMBER_SIZE; size >= MIN_NUMBER_SIZE; size -= SIZE_STEP) {
    const result = attempt(size);
    if (!result) continue;
    if (result.overlaps.length === 0) {
      if (result.hiddenRatio <= MAX_HIDDEN) return result.placement;
      fallback ??= result.placement;
      // 短い点などが隠れる字は、もう少し小さくして様子を見る
      if (size <= KANJIVG_NUMBER_SIZE) return result.placement;
    } else if (size === MIN_NUMBER_SIZE) return fallback ?? result.placement;
  }
  return fallback ?? {
    size: KANJIVG_NUMBER_SIZE,
    overlaps: [],
    numbers: anchors.map(({ label, x, y }) => ({ label, x, y, shift: 0 })),
  };
}

/** 紙の上での番号の文字サイズ（pt） */
export function numberSizeInPt(size: number, cellMm: number): number {
  return (size / KANJIVG_SIZE) * cellMm * PT_PER_MM;
}

export function needsLargeGuide(placement: NumberPlacement, cellMm: number): boolean {
  return placement.overlaps.length > 0 || numberSizeInPt(placement.size, cellMm) < MIN_READABLE_PT;
}
