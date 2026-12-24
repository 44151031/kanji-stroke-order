"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { InputResult } from "@/lib/practice-print/parseInput";
import { MAX_KANJI } from "@/lib/practice-print/types";
import styles from "./practice-print.module.css";

const APPLY_DELAY_MS = 350;
const SHOWN = 12;

const list = (chars: readonly string[]) =>
  chars.slice(0, SHOWN).join("・") + (chars.length > SHOWN ? ` ほか${chars.length - SHOWN}字` : "");

interface KanjiInputProps {
  onAdd: (text: string) => void;
  /** 直前の入力の分類結果 */
  result: InputResult | null;
}

/** 自由入力欄。変換が確定すると自動で一覧に加わり、欄は空に戻る。入力内容は URL にも外部にも出さない。 */
export default memo(function KanjiInput({ onAdd, result }: KanjiInputProps) {
  const [text, setText] = useState("");
  const composing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (value: string) => {
    clearTimeout(timer.current);
    if (composing.current || !value.trim()) return;
    onAdd(value);
    setText("");
  };
  const applyLater = (value: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply(value), APPLY_DELAY_MS);
  };

  return (
    <div>
      {/* action がないと、GA4 の自動計測がフォームの宛先として「#」以降（選んだ漢字）を含む URL を送る */}
      <form
        action="/practice-print"
        className={styles.inputRow}
        onSubmit={(e) => {
          e.preventDefault();
          apply(text);
        }}
      >
        <input
          type="text"
          id="practice-print-input"
          className={styles.textInput}
          value={text}
          placeholder="例：山川森"
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby="practice-print-input-help"
          onChange={(e) => {
            setText(e.target.value);
            if (!composing.current) applyLater(e.target.value);
          }}
          onCompositionStart={() => {
            composing.current = true;
            clearTimeout(timer.current);
          }}
          onCompositionEnd={(e) => {
            composing.current = false;
            applyLater(e.currentTarget.value);
          }}
          onBlur={() => apply(text)}
        />
        <button type="submit" className={styles.button}>
          追加
        </button>
      </form>
      <p id="practice-print-input-help" className={styles.note}>
        文章を貼り付けても、漢字だけを取り出します。
      </p>
      <div role="status" className={styles.notices}>
        {result && <InputNotices result={result} onAdd={onAdd} />}
      </div>
    </div>
  );
});

function InputNotices({ result, onAdd }: { result: InputResult; onAdd: KanjiInputProps["onAdd"] }) {
  const { added, duplicates, unsupported, variants, ignored, overflow } = result;
  return (
    <>
      {added.length > 0 && <p>{added.length}字を追加しました。</p>}
      {variants.map(({ input, suggestion }) => (
        <p key={input} className={styles.warning}>
          「{input}」は、このサイトでは字体の違う「{suggestion}」を用意しています。
          <button type="button" className={styles.linkButton} onClick={() => onAdd(suggestion)}>
            「{suggestion}」を追加
          </button>
        </p>
      ))}
      {unsupported.length > 0 && (
        <p className={styles.warning}>
          対応していない漢字のため追加できませんでした：{list(unsupported)}（常用漢字2136字に対応しています）
        </p>
      )}
      {overflow.length > 0 && (
        <p className={styles.warning}>
          一度に選べるのは{MAX_KANJI}字までです。{overflow.length}字を追加できませんでした：{list(overflow)}
        </p>
      )}
      {duplicates.length > 0 && <p>すでに選ばれています：{list(duplicates)}</p>}
      {ignored.length > 0 && <p>漢字ではない文字は除きました：{list(ignored)}</p>}
    </>
  );
}
