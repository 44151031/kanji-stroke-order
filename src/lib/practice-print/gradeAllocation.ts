import allocation from "@/data/practice-print/grade-allocation-2017.json";

/** 小学校は 1〜6、中学校はサイト内の既存 URL に合わせて 8 */
export type Grade = 1 | 2 | 3 | 4 | 5 | 6 | 8;
export const ELEMENTARY_GRADES = [1, 2, 3, 4, 5, 6] as const;
export const SECONDARY_GRADE = 8;

export const ALLOCATION_SOURCE = {
  name: allocation.source,
  url: allocation.sourceUrl,
};

/** 小学校の配当漢字（公式の配当表の順） */
export function getElementaryKanji(grade: (typeof ELEMENTARY_GRADES)[number]): string[] {
  return [...allocation.grades[grade]];
}

/** 中学校は「常用漢字 − 小学校配当」で求め、一覧を二重に管理しない */
export function getSecondaryKanji(joyo: readonly string[]): string[] {
  const elementary = new Set(ELEMENTARY_GRADES.flatMap(getElementaryKanji));
  return joyo.filter((kanji) => !elementary.has(kanji));
}

export function getGradeKanji(grade: Grade, joyo: readonly string[]): string[] {
  return grade === SECONDARY_GRADE ? getSecondaryKanji(joyo) : getElementaryKanji(grade);
}

/** 中学校は 1,110 字あるため一括選択の対象にしない */
export function canSelectWholeGrade(grade: Grade): boolean {
  return grade !== SECONDARY_GRADE;
}
