import fs from "fs";
import path from "path";
import { describe, expect, test } from "vitest";
import { ELEMENTARY_GRADES, SECONDARY_GRADE, getGradeKanji } from "@/lib/practice-print/gradeAllocation";
import { assertOfficialGrades, getOfficialGrade } from "../scripts/lib/officialGrade";

type Entry = { kanji: string; grade?: number };
const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf-8");
const readJson = <T>(file: string): T => JSON.parse(read(file)) as T;
const mismatches = (entries: Entry[]) =>
  entries.filter(({ kanji, grade }) => grade !== getOfficialGrade(kanji)).map(({ kanji, grade }) => `${kanji}${grade}`);

const joyo = readJson<Required<Entry>[]>("data/kanji-joyo.json");
const joyoSet = new Set(joyo.map(({ kanji }) => kanji));
const GRADES = [...ELEMENTARY_GRADES, SECONDARY_GRADE] as const;
const COUNTS = [80, 160, 200, 202, 193, 191, 1110];

describe("サイト全体の学年データ", () => {
  test.each(["data/kanji-joyo.json", "data/kanji-dictionary.json", "data/kanji-meta.json"])(
    "%s は常用漢字2,136字で、重複がなく、学年が配当表と一致する",
    (file) => {
      const entries = readJson<Required<Entry>[]>(file);
      expect(entries).toHaveLength(2136);
      expect(() => assertOfficialGrades(entries)).not.toThrow();
      expect(GRADES.map((g) => entries.filter(({ grade }) => grade === g).length)).toEqual(COUNTS);
    }
  );

  test("漢字ごとの詳細データが配当表と一致する", () => {
    const dir = path.join(process.cwd(), "data", "kanji-details");
    const details = fs.readdirSync(dir).map((name) => readJson<Entry>(`data/kanji-details/${name}`));
    const listed = details.filter(({ kanji }) => joyoSet.has(kanji));
    expect(listed).toHaveLength(2136);
    expect(mismatches(listed)).toEqual([]);
  });

  test("原本の常用漢字の学年が配当表と一致する", () => {
    const source = readJson<Record<string, { grade: number | null }>>("data/kanji-source.json");
    const entries = joyo.map(({ kanji }) => ({ kanji, grade: source[kanji].grade ?? undefined }));
    expect(mismatches(entries)).toEqual([]);
  });

  test.each(["data/kanji_master.json", "data/kanjiMaster_fixed.json"])(
    "%s は収録している常用漢字の範囲で配当表と一致する",
    (file) => {
      const entries = Object.values(readJson<Record<string, Entry>>(file));
      const listed = entries.filter(({ kanji, grade }) => joyoSet.has(kanji) && grade !== undefined);
      expect(listed.length).toBeGreaterThan(0);
      expect(mismatches(listed)).toEqual([]);
    }
  );

  test("配当表と違う学年、欠落、重複があればデータを書き出さない", () => {
    const old = joyo.map((entry) => (entry.kanji === "士" ? { ...entry, grade: 4 } : entry));
    expect(() => assertOfficialGrades(old)).toThrow("学年違い: 士");
    expect(() => assertOfficialGrades(joyo.filter(({ kanji }) => kanji !== "岡"))).toThrow("欠落: 岡");
    expect(() => assertOfficialGrades([...joyo, joyo[0]])).toThrow("重複: 1字");
  });

  test("画面に直接書かれた字数が実際の字数と一致する", () => {
    const home = read("src/app/page.tsx");
    const gradePage = read("src/app/grade/[n]/page.tsx");
    const joyoKanji = joyo.map(({ kanji }) => kanji);
    for (const grade of GRADES) {
      const count = getGradeKanji(grade, joyoKanji).length;
      expect(home).toMatch(new RegExp(`\\{ grade: ${grade}, label: "[^"]+", count: ${count} \\}`));
      expect(gradePage).toMatch(new RegExp(`\\n\\s+${grade}: \\{ label: "[^"]+", description: "[^"]+（${count}字）" \\}`));
    }
  });
});
