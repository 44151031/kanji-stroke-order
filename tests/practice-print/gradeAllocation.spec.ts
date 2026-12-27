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

  test("サイト全体の学年データとすべて一致する", () => {
    const official = new Map(ELEMENTARY_GRADES.flatMap((g) => getElementaryKanji(g).map((k) => [k, g] as const)));
    expect(joyoEntries.filter(({ kanji, grade }) => grade !== (official.get(kanji) ?? 8))).toEqual([]);
  });

  test("4年生は一括選択でき、中学校はできない", () => {
    expect(getGradeKanji(4, joyo).length).toBeLessThanOrEqual(MAX_KANJI);
    expect(canSelectWholeGrade(4)).toBe(true);
    expect(canSelectWholeGrade(8)).toBe(false);
  });
});
