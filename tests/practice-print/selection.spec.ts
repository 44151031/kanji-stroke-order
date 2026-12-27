import { describe, expect, test } from "vitest";
import { getElementaryKanji } from "@/lib/practice-print/gradeAllocation";
import { EMPTY_SELECTION, selectionReducer, type SelectionAction } from "@/lib/practice-print/selection";
import { joyo, joyoSet } from "./helpers";

const run = (...actions: SelectionAction[]) => actions.reduce(selectionReducer, EMPTY_SELECTION);
const add = (text: string): SelectionAction => ({ type: "add", text, joyo: joyoSet });
const chars = (state: { selected: readonly string[] }) => state.selected.join("");

describe("漢字の選択", () => {
  test("追加・切り替え・削除・並べ替えができる", () => {
    expect(chars(run(add("山川森")))).toBe("山川森");
    expect(chars(run(add("山川"), { type: "toggle", kanji: "山", joyo: joyoSet }))).toBe("川");
    expect(chars(run(add("山川森"), { type: "move", kanji: "森", to: 0 }))).toBe("森山川");
    expect(chars(run(add("山川森"), { type: "move", kanji: "山", to: 1 }))).toBe("川山森");
    expect(chars(run(add("森山一"), { type: "sort", order: getElementaryKanji(1) }))).toBe("一山森");
  });

  test("まとめて消した後は元に戻せて、選び直すと戻せなくなる", () => {
    const cleared = run(add("山川"), { type: "clear" });
    expect(chars(cleared)).toBe("");
    expect(chars(selectionReducer(cleared, { type: "undo" }))).toBe("山川");
    expect(selectionReducer(cleared, add("森")).undo).toBeNull();
    expect(chars(run(add("山川森"), { type: "remove", kanji: ["山", "森"] }, { type: "undo" }))).toBe("山川森");
  });

  test("小4の202字は一括で選べ、203字目は追加せず理由を残す", () => {
    const full = run(add(getElementaryKanji(4).join("")));
    expect(full.selected).toHaveLength(202);
    const more = selectionReducer(full, { type: "toggle", kanji: "山", joyo: joyoSet });
    expect(more.selected).toHaveLength(202);
    expect(more.result?.overflow).toEqual(["山"]);
    expect(joyo.length).toBe(2136);
  });

  test("学年の引き継ぎは前の選択と入れ替え、前の選択は元に戻せる", () => {
    const grade = getElementaryKanji(4);
    const replace: SelectionAction = { type: "replace", kanji: grade };
    expect(run(replace)).toMatchObject({ selected: grade, undo: null, result: null });
    const replaced = run(add("山岡"), { type: "guide", kind: "large", kanji: ["岡"], add: true }, replace);
    expect(replaced.selected).toEqual(grade);
    expect(replaced.guides.large.size).toBe(0);
    expect(chars(selectionReducer(replaced, { type: "undo" }))).toBe("山岡");
  });

  test("同じ学年を重ねて引き継いでも変わらず、重複と202字超は受け付けない", () => {
    const replace: SelectionAction = { type: "replace", kanji: getElementaryKanji(6) };
    const once = run(replace);
    expect(selectionReducer(once, replace)).toBe(once);
    expect(chars(run({ type: "replace", kanji: ["山", "山", "川"] }))).toBe("山川");
    expect(run({ type: "replace", kanji: joyo }).selected).toHaveLength(202);
  });

  test("見本の追加と取り消しは、種類ごとに独立している", () => {
    const state = run(
      add("鬱臓"),
      { type: "guide", kind: "large", kanji: ["鬱", "臓"], add: true },
      { type: "guide", kind: "large", kanji: ["臓"], add: false }
    );
    expect([...state.guides.large]).toEqual(["鬱"]);
    expect(state.guides.steps.size).toBe(0);
  });

  test("外した字を選び直しても見本は付かず、元に戻したときだけ見本も戻る", () => {
    const withGuide: SelectionAction[] = [add("森鬱"), { type: "guide", kind: "large", kanji: ["森", "鬱"], add: true }];
    const large = (...actions: SelectionAction[]) => {
      const state = run(...withGuide, ...actions);
      return state.selected.filter((kanji) => state.guides.large.has(kanji)).join("");
    };
    expect(large({ type: "clear" }, { type: "undo" })).toBe("森鬱");
    expect(large({ type: "clear" }, add("森"))).toBe("");
    expect(large({ type: "remove", kanji: ["森"] }, add("森"))).toBe("鬱");
    expect(large({ type: "toggle", kanji: "森", joyo: joyoSet }, { type: "toggle", kanji: "森", joyo: joyoSet })).toBe("鬱");
    expect(large(add("山"))).toBe("森鬱");
  });
});
