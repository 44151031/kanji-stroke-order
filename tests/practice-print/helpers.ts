import fs from "fs";
import path from "path";
import { parseKanjiVg, toKanjiVgCode } from "@/lib/practice-print/parseKanjiVg";

const root = process.cwd();

export const joyoEntries: { kanji: string; grade: number; strokes: number }[] = JSON.parse(
  fs.readFileSync(path.join(root, "data", "kanji-joyo.json"), "utf-8")
);
export const joyo = joyoEntries.map(({ kanji }) => kanji);
export const joyoSet: ReadonlySet<string> = new Set(joyo);

export function readSvg(kanji: string): string {
  return fs.readFileSync(path.join(root, "public", "kanjivg", `${toKanjiVgCode(kanji)}.svg`), "utf-8");
}

export const readStrokes = (kanji: string) => parseKanjiVg(readSvg(kanji), kanji);
