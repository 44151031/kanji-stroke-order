import { flattenPath } from "./pathGeometry";
import type { Stroke, StrokeData } from "./types";

export const KANJIVG_SIZE = 109;
const MAX_BYTES = 64 * 1024;
const MAX_STROKES = 40;
const ALLOWED_TAGS = new Set(["svg", "g", "path", "text"]);

export class InvalidKanjiVgError extends Error {
  constructor(reason: string) {
    super(`KanjiVG SVG を利用できません: ${reason}`);
    this.name = "InvalidKanjiVgError";
  }
}

export function toKanjiVgCode(kanji: string): string {
  return (kanji.codePointAt(0) ?? 0).toString(16).padStart(5, "0");
}

function attribute(tag: string, name: string): string | null {
  return tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? null;
}

const inFrame = (value: number) => Number.isFinite(value) && value >= -5 && value <= KANJIVG_SIZE + 5;

/**
 * 筆画のパス・筆順番号・番号位置だけを取り出す。
 * 想定した形と少しでも違えば例外にし、SVG の文字列を HTML として挿入することはしない。
 */
export function parseKanjiVg(svg: string, kanji: string): StrokeData {
  if (svg.length > MAX_BYTES) throw new InvalidKanjiVgError("ファイルが大きすぎる");
  const start = svg.indexOf("<svg");
  if (start < 0) throw new InvalidKanjiVgError("svg 要素がない");
  const body = svg.slice(start);

  for (const [, name] of body.matchAll(/<\/?([^\s>/]+)/g)) {
    if (!ALLOWED_TAGS.has(name)) throw new InvalidKanjiVgError(`想定外の要素 ${name}`);
  }
  if (/\son[a-z]+\s*=|href\s*=|url\(|javascript:/i.test(body)) {
    throw new InvalidKanjiVgError("許可していない属性");
  }
  if (attribute(body.slice(0, body.indexOf(">")), "viewBox") !== `0 0 ${KANJIVG_SIZE} ${KANJIVG_SIZE}`) {
    throw new InvalidKanjiVgError("viewBox が違う");
  }

  const code = toKanjiVgCode(kanji);
  const paths = [...body.matchAll(/<path\b[^>]*>/g)].map(([tag]) => tag);
  const numbers = [...body.matchAll(/(<text\b[^>]*>)([^<]*)<\/text>/g)];
  if (paths.length === 0 || paths.length > MAX_STROKES) throw new InvalidKanjiVgError("筆画の数");
  if (paths.length !== numbers.length) throw new InvalidKanjiVgError("筆画と番号の数が違う");

  const strokes = paths.map((tag, index): Stroke => {
    const order = index + 1;
    if (attribute(tag, "id") !== `kvg:${code}-s${order}`) throw new InvalidKanjiVgError(`${order}画目の筆画番号`);
    if (numbers[index][2].trim() !== String(order)) throw new InvalidKanjiVgError(`${order}画目の番号表示`);

    const d = attribute(tag, "d") ?? "";
    const points = flattenPath(d);
    if (!points || !points.every((p) => inFrame(p.x) && inFrame(p.y))) {
      throw new InvalidKanjiVgError(`${order}画目のパス`);
    }
    const matrix = attribute(numbers[index][1], "transform")?.match(
      /^matrix\(1 0 0 1 (-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)\)$/
    );
    const numberX = Number(matrix?.[1] ?? NaN);
    const numberY = Number(matrix?.[2] ?? NaN);
    if (!inFrame(numberX) || !inFrame(numberY)) throw new InvalidKanjiVgError(`${order}画目の番号位置`);
    return { d, numberX, numberY };
  });

  return { kanji, strokes };
}
