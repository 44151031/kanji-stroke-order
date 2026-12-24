import { MIN_READABLE_PT, UNCLEAR_MARGIN } from "./config";
import { numberSizeInPt, placeNumbers, type NumberPlacement } from "./numberPlacement";
import { flattenPath } from "./pathGeometry";
import { STROKE_COLORS } from "./strokeColors";
import type { StrokeData, StrokeStyle } from "./types";

/** 1字を描くために必要なものすべて。字ごとに一度だけ計算し、設定を変えても使い回す。 */
export interface Glyph {
  data: StrokeData;
  placement: NumberPlacement;
  /** 拡大しても、番号と筆画の対応を誤りやすいか */
  unclear: { color: boolean; mono: boolean };
}

/**
 * 番号の近さだけで対応を判断したとき、別の筆画と取り違えやすいかを調べる。
 * 位置関係は拡大しても変わらないため、該当する字には一画ずつの見本を勧める。
 */
function findUnclear(data: StrokeData, placement: NumberPlacement): Glyph["unclear"] {
  const lines = data.strokes.map(({ d }) => flattenPath(d) ?? []);
  let color = false;
  let mono = false;
  placement.numbers.forEach(({ x, y }, index) => {
    const distances = lines.map((line) => Math.min(...line.map((p) => Math.hypot(p.x - x, p.y - y))));
    distances.forEach((distance, other) => {
      if (other === index) return;
      // モノクロは近さだけが手がかり。カラーは、同じ色の筆画が近くにあるときだけ紛らわしい
      if (distance < distances[index] - UNCLEAR_MARGIN) mono = true;
      if (other % STROKE_COLORS.length === index % STROKE_COLORS.length && distance < distances[index] + UNCLEAR_MARGIN) {
        color = true;
      }
    });
  });
  return { color, mono };
}

export function createGlyph(data: StrokeData): Glyph {
  const placement = placeNumbers(data);
  return { data, placement, unclear: findUnclear(data, placement) };
}

export interface GuideAdvice {
  /** 番号が小さく、拡大見本を勧める */
  large: boolean;
  /** 拡大しても対応が分かりにくく、一画ずつの見本を勧める */
  steps: boolean;
}

export function getGuideAdvice(glyph: Glyph, style: StrokeStyle, cellMm: number): GuideAdvice {
  if (style === "plain") return { large: false, steps: false };
  return {
    large:
      glyph.placement.overlaps.length > 0 || numberSizeInPt(glyph.placement.size, cellMm) < MIN_READABLE_PT,
    steps: glyph.unclear[style],
  };
}
