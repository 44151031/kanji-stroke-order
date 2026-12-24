import fs from "fs";
import path from "path";
import { describe, expect, test } from "vitest";
import {
  canSelectWholeGrade,
  ELEMENTARY_GRADES,
  getElementaryKanji,
  getGradeKanji,
  getSecondaryKanji,
} from "@/lib/practice-print/gradeAllocation";
import { toKanjiVgCode } from "@/lib/practice-print/parseKanjiVg";
import { MAX_KANJI } from "@/lib/practice-print/types";
import { joyo, joyoEntries, joyoSet } from "./helpers";

const elementary = ELEMENTARY_GRADES.flatMap(getElementaryKanji);

describe("学年別漢字配当（平成29年告示）", () => {
  test("字数が公式の配当表と一致する", () => {
    expect(ELEMENTARY_GRADES.map((g) => getElementaryKanji(g).length)).toEqual([80, 160, 200, 202, 193, 191]);
    expect(getSecondaryKanji(joyo)).toHaveLength(1110);
  });

  test("重複・常用漢字以外・SVG の欠損がない", () => {
    expect(new Set(elementary).size).toBe(1026);
    expect(elementary.filter((k) => !joyoSet.has(k))).toEqual([]);
    const missing = elementary.filter(
      (k) => !fs.existsSync(path.join(process.cwd(), "public", "kanjivg", `${toKanjiVgCode(k)}.svg`))
    );
    expect(missing).toEqual([]);
  });

  test("既存データから学年が変わるのは確認済みの57字だけ", () => {
    const now = new Map(ELEMENTARY_GRADES.flatMap((g) => getElementaryKanji(g).map((k) => [k, g] as const)));
    const moved: Record<string, string[]> = {};
    for (const { kanji, grade } of joyoEntries) {
      const next = now.get(kanji) ?? 8;
      if (next !== grade) (moved[`${grade}→${next}`] ??= []).push(kanji);
    }
    const sorted = (text: string) => [...text].sort();
    expect(Object.fromEntries(Object.entries(moved).map(([k, v]) => [k, v.sort()]))).toEqual({
      "8→4": sorted("茨媛岡潟岐熊香佐埼崎滋鹿縄井沖栃奈梨阪阜"),
      "5→4": sorted("賀群徳富"),
      "6→4": sorted("城"),
      "4→5": sorted("囲紀喜救型航告殺士史象賞貯停堂得毒費粉脈歴"),
      "4→6": sorted("胃腸"),
      "5→6": sorted("恩券承舌銭退敵俵預"),
    });
    expect(Object.values(moved).flat()).toHaveLength(57);
  });

  test("4年生は一括選択でき、中学校はできない", () => {
    expect(getGradeKanji(4, joyo).length).toBeLessThanOrEqual(MAX_KANJI);
    expect(canSelectWholeGrade(4)).toBe(true);
    expect(canSelectWholeGrade(8)).toBe(false);
  });
});
