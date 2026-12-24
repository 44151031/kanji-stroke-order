import { MAX_KANJI } from "./types";
import { SECONDARY_GRADE, type Grade } from "./gradeAllocation";

export type Handoff = { type: "kanji"; kanji: string[] } | { type: "grade"; grade: Grade };

/** 漢字を選んだ状態で練習プリントを開くリンク先 */
export function getPracticePrintHref(kanji: string): string {
  return `/practice-print#k=${kanji.codePointAt(0)!.toString(16)}`;
}

/**
 * 引き継ぎ用の URL フラグメントを読む。
 *   #k=5c71-6c34  漢字を指定
 *   #grade=3      学年の選択画面を開く（自動で全字を選ばない）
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
