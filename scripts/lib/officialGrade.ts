/**
 * 学年判定の唯一の基準。
 * 学年別漢字配当表（平成29年告示）の src/data/practice-print/grade-allocation-2017.json だけを参照する。
 * 外部データの学年は旧配当を含むことがあるため、データ生成では使わない。
 */

import {
  ELEMENTARY_GRADES,
  SECONDARY_GRADE,
  getElementaryKanji,
  type Grade,
} from "../../src/lib/practice-print/gradeAllocation";

const officialGrades = new Map<string, Grade>(
  ELEMENTARY_GRADES.flatMap((grade) => getElementaryKanji(grade).map((kanji) => [kanji, grade] as const))
);

/** 常用漢字の学年。配当表にない常用漢字は中学校（8） */
export function getOfficialGrade(kanji: string): Grade {
  return officialGrades.get(kanji) ?? SECONDARY_GRADE;
}

/** 学年が配当表と違う字や、配当表にあるのに一覧にない字があれば、書き出す前に止める */
export function assertOfficialGrades(entries: readonly { kanji: string; grade: number }[]): void {
  const listed = new Set(entries.map(({ kanji }) => kanji));
  const wrong = entries.filter(({ kanji, grade }) => grade !== getOfficialGrade(kanji)).map(({ kanji }) => kanji);
  const missing = [...officialGrades.keys()].filter((kanji) => !listed.has(kanji));
  if (wrong.length > 0 || missing.length > 0 || listed.size !== entries.length) {
    throw new Error(
      `学年別漢字配当表と一致しません（学年違い: ${wrong.join("") || "なし"}／欠落: ${missing.join("") || "なし"}／重複: ${entries.length - listed.size}字）`
    );
  }
}
