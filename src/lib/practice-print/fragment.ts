import { MAX_KANJI } from "./types";
import { SECONDARY_GRADE, type Grade } from "./gradeAllocation";

export type Handoff = { type: "kanji"; kanji: string[] } | { type: "grade"; grade: Grade };

/** 漢字を選んだ状態で練習プリントを開くリンク先 */
export function getPracticePrintHref(...kanji: string[]): string {
  return `/practice-print#k=${kanji.map((char) => char.codePointAt(0)!.toString(16)).join("-")}`;
}

/** 学年を引き継いで練習プリントを開くリンク先。小学校は全字を選択済みに、中学校は一覧を開くだけ */
export function getPracticePrintGradeHref(grade: Grade): string {
  return `/practice-print#grade=${grade}`;
}

/**
 * 引き継ぎ用の URL フラグメントを読む。
 *   #k=5c71-6c34  漢字を指定
 *   #grade=3      学年を指定（全字を選ぶかどうかは、受け取る側が学年で決める）
 * 不正な値は無視する。利用者の自由入力をここに書き込むことはしない。
 */
export function parseFragment(hash: string, joyo: ReadonlySet<string>): Handoff | null {
  const value = hash.replace(/^#/, "");
  const grade = value.match(/^grade=([1-68])$/);
  if (grade) return { type: "grade", grade: Number(grade[1]) as Exclude<Grade, 8> | typeof SECONDARY_GRADE };

  const codes = value.match(/^k=([0-9a-f]{4,5}(?:-[0-9a-f]{4,5})*)$/i);
  if (!codes) return null;
  const kanji = [
    ...new Set(codes[1].split("-").map((code) => String.fromCodePoint(parseInt(code, 16)))),
  ].filter((char) => joyo.has(char));
  return kanji.length > 0 ? { type: "kanji", kanji: kanji.slice(0, MAX_KANJI) } : null;
}
