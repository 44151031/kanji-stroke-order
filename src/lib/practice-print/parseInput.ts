import { MAX_KANJI } from "./types";

/** 入力されやすい字体 → サイトに SVG がある字体。候補の案内だけに使い、自動では置き換えない。 */
export const GLYPH_VARIANTS: Readonly<Record<string, string>> = {
  "頬": "頰",
  "填": "塡",
  "\u{20B9F}": "叱",
  "剝": "剥",
};

export interface InputResult {
  /** 選択済みの字に、今回追加できた字を加えたもの */
  selected: string[];
  added: string[];
  duplicates: string[];
  /** 常用漢字 2,136 字にない漢字。筆順は推測しない */
  unsupported: string[];
  variants: { input: string; suggestion: string }[];
  /** かな・英数字など、漢字ではない文字 */
  ignored: string[];
  /** 上限を超えたため追加しなかった字 */
  overflow: string[];
}

const SEPARATOR = /[\s\p{P}\p{Z}\p{C}]/u;
const VARIATION_SELECTOR = /[\u{FE00}-\u{FE0F}\u{E0100}-\u{E01EF}]/gu;
const HAN = /\p{Script=Han}/u;

export function parseInput(
  text: string,
  joyo: ReadonlySet<string>,
  current: readonly string[] = [],
  max: number = MAX_KANJI
): InputResult {
  const selected = [...current];
  const seen = new Set(selected);
  const added: string[] = [];
  const duplicates = new Set<string>();
  const unsupported = new Set<string>();
  const ignored = new Set<string>();
  const overflow = new Set<string>();
  const variants = new Map<string, string>();

  // 互換漢字は NFC で通常の漢字になる。異体字セレクタは判定前に取り除く。
  for (const char of text.replace(VARIATION_SELECTOR, "").normalize("NFC")) {
    if (joyo.has(char)) {
      if (seen.has(char)) duplicates.add(char);
      else if (selected.length >= max) overflow.add(char);
      else {
        seen.add(char);
        selected.push(char);
        added.push(char);
      }
    } else if (GLYPH_VARIANTS[char]) variants.set(char, GLYPH_VARIANTS[char]);
    else if (HAN.test(char)) unsupported.add(char);
    else if (!SEPARATOR.test(char)) ignored.add(char);
  }

  return {
    selected,
    added,
    duplicates: [...duplicates],
    unsupported: [...unsupported],
    variants: [...variants].map(([input, suggestion]) => ({ input, suggestion })),
    ignored: [...ignored],
    overflow: [...overflow],
  };
}
