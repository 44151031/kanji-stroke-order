/** KanjiVG のパスを点列にする。検証と番号配置の計算だけに使い、描画には元のパスを使う。 */

export interface Point {
  x: number;
  y: number;
}

const TOKEN = /[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
const CURVE_STEPS = 16;

/** M/m・C/c・S/s だけを受け付ける（KanjiVG の全 2,136 字がこの範囲）。不正なら null */
export function flattenPath(d: string): Point[] | null {
  if (!/^[MmCcSs\d.,\s+-]+$/.test(d)) return null;
  const tokens = d.match(TOKEN);
  if (!tokens || !/^[Mm]$/.test(tokens[0])) return null;

  const points: Point[] = [];
  let position = 0;
  let current: Point = { x: 0, y: 0 };
  let control: Point | null = null;

  while (position < tokens.length) {
    const command = tokens[position++];
    if (!/^[MmCcSs]$/.test(command)) return null;
    const upper = command.toUpperCase();
    if (upper === "M" && points.length > 0) return null; // 1画は1本の連続した線
    const size = upper === "M" ? 2 : upper === "C" ? 6 : 4;
    const values: number[] = [];
    while (position < tokens.length && !/^[A-Za-z]$/.test(tokens[position])) {
      values.push(Number(tokens[position++]));
    }
    if (values.length === 0 || values.length % size !== 0 || !values.every(Number.isFinite)) return null;
    if (upper === "M" && values.length !== 2) return null;

    for (let i = 0; i < values.length; i += size) {
      const base = command === upper ? { x: 0, y: 0 } : current;
      const at = (offset: number): Point => ({
        x: base.x + values[i + offset],
        y: base.y + values[i + offset + 1],
      });
      if (upper === "M") {
        current = at(0);
        points.push(current);
        continue;
      }
      const start = current;
      const c1: Point =
        upper === "C" ? at(0) : control ? { x: 2 * start.x - control.x, y: 2 * start.y - control.y } : start;
      const c2 = upper === "C" ? at(2) : at(0);
      const end = upper === "C" ? at(4) : at(2);
      for (let step = 1; step <= CURVE_STEPS; step++) {
        const t = step / CURVE_STEPS;
        const u = 1 - t;
        points.push({
          x: u ** 3 * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * end.x,
          y: u ** 3 * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * end.y,
        });
      }
      control = c2;
      current = end;
    }
  }
  return points.length > 1 ? points : null;
}

/** 点列をほぼ等間隔にする（隠れた長さの割合を求めるため） */
export function resample(points: readonly Point[], spacing: number): Point[] {
  const result: Point[] = [points[0]];
  let carried = 0;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    let distance = spacing - carried;
    while (distance <= length) {
      const t = distance / length;
      result.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
      distance += spacing;
    }
    carried = length - (distance - spacing);
  }
  // 終端を落とすと、番号と筆画の距離を誤って長く見積もる
  if (carried > 1e-9) result.push(points[points.length - 1]);
  return result;
}
