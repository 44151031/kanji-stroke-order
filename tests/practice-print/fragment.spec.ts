import { describe, expect, test } from "vitest";
import { getPracticePrintGradeHref, getPracticePrintHref, parseFragment } from "@/lib/practice-print/fragment";
import { joyo, joyoSet } from "./helpers";

const parse = (hash: string) => parseFragment(hash, joyoSet);

describe("URL フラグメント", () => {
  test("漢字を受け取る", () => {
    expect(parse("#k=5c71")).toEqual({ type: "kanji", kanji: ["山"] });
    expect(parse("#k=5C71-53e3-5c71")).toEqual({ type: "kanji", kanji: ["山", "口"] });
  });

  test("詳細ページからのリンクは、常用漢字の全字で同じ漢字を引き継ぐ", () => {
    expect(getPracticePrintHref("山")).toBe("/practice-print#k=5c71");
    for (const kanji of joyo) {
      expect(parse(new URL(getPracticePrintHref(kanji), "https://example.com").hash)).toEqual({ type: "kanji", kanji: [kanji] });
    }
  });

  test("学年別ページからのリンクは、全7学年で同じ学年を引き継ぐ", () => {
    expect(getPracticePrintGradeHref(4)).toBe("/practice-print#grade=4");
    for (const grade of [1, 2, 3, 4, 5, 6, 8] as const) {
      const url = new URL(getPracticePrintGradeHref(grade), "https://example.com");
      expect(url.pathname + url.search).toBe("/practice-print");
      expect(parse(url.hash)).toEqual({ type: "grade", grade });
    }
  });

  test.each(["", "#", "#k=", "#k=zzzz", "#k=3042", "#k=ffffff", "#k=5c71-", "#grade=0", "#grade=7", "#grade=33", "#grade=", "#grade=04", "#grade=-1", "#grade=4.5", "#grade=４", "#grade=4-5", "#grade=4&grade=4", "#grade=4&k=5c71", "#k=5c71&grade=4", "#GRADE=4", "#<script>"])(
    "不正な値を無視する: %s",
    (hash) => expect(parse(hash)).toBeNull()
  );

  test("上限を超える指定は202字まで", () => {
    const hash = `#k=${joyo.slice(0, 300).map((k) => k.codePointAt(0)!.toString(16)).join("-")}`;
    expect(parse(hash)).toMatchObject({ kanji: joyo.slice(0, 202) });
  });
});
