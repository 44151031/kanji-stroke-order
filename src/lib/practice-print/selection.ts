import { parseInput, type InputResult } from "./parseInput";
import { MAX_KANJI } from "./types";

export type GuideKind = "large" | "steps";

export interface Selection {
  selected: readonly string[];
  /** 見本を加えると決めた字。元に戻せる間だけ、外した字の分も残す。使う側が selected で絞る */
  guides: Record<GuideKind, ReadonlySet<string>>;
  /** まとめて消した直前の一覧。次に選び直すまで元に戻せる */
  undo: readonly string[] | null;
  /** 直前の入力の分類結果（案内の表示用） */
  result: InputResult | null;
}

export type SelectionAction =
  | { type: "add"; text: string; joyo: ReadonlySet<string> }
  | { type: "replace"; kanji: readonly string[] }
  | { type: "toggle"; kanji: string; joyo: ReadonlySet<string> }
  | { type: "remove"; kanji: readonly string[] }
  | { type: "move"; kanji: string; to: number }
  | { type: "sort"; order: readonly string[] }
  | { type: "clear" }
  | { type: "undo" }
  | { type: "guide"; kind: GuideKind; kanji: readonly string[]; add: boolean };

export const EMPTY_SELECTION: Selection = {
  selected: [],
  guides: { large: new Set(), steps: new Set() },
  undo: null,
  result: null,
};

/** 選択にない字の見本の指定を忘れる。後で選び直したときに、見本の枚数が勝手に増えないようにする */
function keepGuides(guides: Selection["guides"], kanji: readonly string[]): Selection["guides"] {
  const only = (chosen: ReadonlySet<string>) => new Set(kanji.filter((char) => chosen.has(char)));
  return { large: only(guides.large), steps: only(guides.steps) };
}

export function selectionReducer(state: Selection, action: SelectionAction): Selection {
  const { selected } = state;
  switch (action.type) {
    case "add": {
      const result = parseInput(action.text, action.joyo, selected);
      if (result.added.length === 0) return { ...state, result };
      return { selected: result.selected, guides: keepGuides(state.guides, selected), result, undo: null };
    }
    case "replace": {
      // 学年の引き継ぎ用。前の選択と混ざらないように入れ替え、前の一覧は元に戻せるようにする
      const next = [...new Set(action.kanji)].slice(0, MAX_KANJI);
      if (next.join() === selected.join()) return state;
      return { ...EMPTY_SELECTION, selected: next, undo: selected.length > 0 ? selected : null };
    }
    case "toggle": {
      if (selected.includes(action.kanji)) {
        const rest = selected.filter((kanji) => kanji !== action.kanji);
        return { selected: rest, guides: keepGuides(state.guides, rest), undo: null, result: null };
      }
      // 上限に達しているときだけ、加えられない理由を案内する
      const full = selected.length >= MAX_KANJI;
      return {
        guides: keepGuides(state.guides, selected),
        selected: full ? selected : [...selected, action.kanji],
        undo: null,
        result: full ? parseInput(action.kanji, action.joyo, selected) : null,
      };
    }
    case "remove": {
      const removing = new Set(action.kanji);
      const rest = selected.filter((kanji) => !removing.has(kanji));
      const undoable = selected.length - rest.length > 1;
      return {
        selected: rest,
        guides: undoable ? state.guides : keepGuides(state.guides, rest),
        undo: undoable ? selected : null,
        result: null,
      };
    }
    case "move": {
      const from = selected.indexOf(action.kanji);
      if (from < 0) return state;
      const next = selected.filter((kanji) => kanji !== action.kanji);
      next.splice(Math.max(0, Math.min(action.to, next.length)), 0, action.kanji);
      return { ...state, selected: next };
    }
    case "sort": {
      const rank = new Map(action.order.map((kanji, i) => [kanji, i]));
      return { ...state, selected: [...selected].sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0)) };
    }
    case "clear":
      return { ...state, selected: [], undo: selected.length > 0 ? selected : state.undo, result: null };
    case "undo":
      return state.undo ? { ...state, selected: state.undo, undo: null, result: null } : state;
    case "guide": {
      const chosen = new Set(state.guides[action.kind]);
      action.kanji.forEach((kanji) => (action.add ? chosen.add(kanji) : chosen.delete(kanji)));
      return { ...state, guides: { ...state.guides, [action.kind]: chosen } };
    }
  }
}
