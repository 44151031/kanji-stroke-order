"use client";

import { memo } from "react";
import type { GuideKind } from "@/lib/practice-print/selection";
import styles from "./practice-print.module.css";

interface GuideOptionsProps {
  /** 見本を勧める字（選択順） */
  advice: Record<GuideKind, readonly string[]>;
  chosen: Record<GuideKind, ReadonlySet<string>>;
  selected: readonly string[];
  onChange: (kind: GuideKind, kanji: readonly string[], add: boolean) => void;
}

const TEXT: Record<GuideKind, { title: string; reason: string }> = {
  large: { title: "拡大見本", reason: "番号が小さくなる字です。大きな書き順をまとめたページを加えられます。" },
  steps: {
    title: "一画ずつの見本",
    reason: "番号と画の対応が分かりにくい字です。一画ずつ順に示したページを加えられます。",
  },
};

/** 読みにくい字があるときだけ現れる提案。初めは何も加えず、枚数が勝手に増えないようにする。 */
export default memo(function GuideOptions({ advice, chosen, selected, onChange }: GuideOptionsProps) {
  return (["large", "steps"] as const).map((kind) => {
    const advised = new Set(advice[kind]);
    // 設定を変えて勧める対象から外れても、加えた字は外せるように表示を続ける
    const kanji = selected.filter((char) => advised.has(char) || chosen[kind].has(char));
    if (kanji.length === 0) return null;
    const count = kanji.filter((char) => chosen[kind].has(char)).length;
    const { title, reason } = TEXT[kind];
    return (
      <section key={kind} className={styles.card} aria-label={title}>
        <h2>
          {title}（{count > 0 ? `${count}字を追加中` : `おすすめ ${kanji.length}字`}）
        </h2>
        <p className={styles.note}>{reason}</p>
        <div className={styles.toolbar}>
          {count < kanji.length && (
            <button type="button" className={styles.button} onClick={() => onChange(kind, kanji, true)}>
              {kanji.length === 1 ? `「${kanji[0]}」の${title}を加える` : `${kanji.length}字の${title}を加える`}
            </button>
          )}
          {count > 0 && (
            <button type="button" className={styles.button} onClick={() => onChange(kind, kanji, false)}>
              {title}を外す
            </button>
          )}
        </div>
        {kanji.length > 1 && (
          <details className={styles.details}>
            <summary>1字ずつ選ぶ</summary>
            <div className={styles.kanjiGrid} role="group" aria-label={`${title}に加える漢字`}>
              {kanji.map((char) => (
                <button
                  key={char}
                  type="button"
                  className={styles.kanji}
                  aria-pressed={chosen[kind].has(char)}
                  onClick={() => onChange(kind, [char], !chosen[kind].has(char))}
                >
                  {char}
                </button>
              ))}
            </div>
          </details>
        )}
      </section>
    );
  });
});
