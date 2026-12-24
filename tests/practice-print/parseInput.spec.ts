import { describe, expect, test } from "vitest";
import { GLYPH_VARIANTS, parseInput } from "@/lib/practice-print/parseInput";
import { joyo, joyoSet } from "./helpers";

describe("parseInput", () => {
  test("常用漢字を入力順に追加し、区切り文字を無視する", () => {
    const result = parseInput("山 川、\n口。", joyoSet);
    expect(result.selected).toEqual(["山", "川", "口"]);
    expect(result.ignored).toEqual([]);
  });

  test("かな・英数字、未対応漢字、重複を分ける", () => {
    const result = parseInput("山ぬA1鷗々山", joyoSet, ["口"]);
    expect(result).toMatchObject({
      selected: ["口", "山"],
      added: ["山"],
      ignored: ["ぬ", "A", "1"],
      unsupported: ["鷗", "々"],
      duplicates: ["山"],
    });
  });

  test("字体違いは候補を示すだけで、自動では置き換えない", () => {
    const result = parseInput("頬填\u{20B9F}剝", joyoSet);
    expect(result.selected).toEqual([]);
    expect(result.variants.map((v) => v.suggestion)).toEqual(["頰", "塡", "叱", "剥"]);
    for (const [input, suggestion] of Object.entries(GLYPH_VARIANTS)) {
      expect(joyoSet.has(input)).toBe(false);
      expect(joyoSet.has(suggestion)).toBe(true);
    }
  });

  test("異体字セレクタと互換漢字を正しく扱う", () => {
    expect(parseInput("葛\u{E0100}", joyoSet).selected).toEqual(["葛"]);
    expect(parseInput("\u{FA19}", joyoSet).selected).toEqual(["神"]);
  });

  test("202字まで追加し、超えた字を知らせる", () => {
    const result = parseInput(joyo.slice(0, 205).join(""), joyoSet);
    expect(result.selected).toHaveLength(202);
    expect(result.overflow).toEqual(joyo.slice(202, 205));
  });

  test("<script> などの文字列も、ただの文字として扱う", () => {
    expect(parseInput("<script>山</script>", joyoSet).selected).toEqual(["山"]);
  });
});
