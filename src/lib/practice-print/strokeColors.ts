import type { StrokeStyle } from "./types";

/** 白地とのコントラスト比はすべて 5 以上。隣り合う筆順が似た色にならない並び。 */
export const STROKE_COLORS = [
  "#C62828",
  "#1565C0",
  "#2E7D32",
  "#6A1B9A",
  "#B34700",
  "#00696E",
  "#AD1457",
  "#5D4037",
] as const;

export interface StrokePaint {
  stroke: string;
  /** null のときは番号を描かない */
  number: string | null;
}

/** 筆画と番号の色は必ずここから一緒に取り出す。 */
export function getStrokePaint(index: number, style: StrokeStyle): StrokePaint {
  if (style === "mono") return { stroke: "#8A8A8A", number: "#000000" };
  const color = STROKE_COLORS[index % STROKE_COLORS.length];
  return { stroke: color, number: style === "plain" ? null : color };
}
