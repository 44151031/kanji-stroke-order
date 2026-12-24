"use client";

import { useState } from "react";
import { getKanjiLink } from "@/lib/linkUtils";
import styles from "./practice-print.module.css";

interface SelectedKanjiProps {
  selected: readonly string[];
  canUndo: boolean;
  onRemove: (kanji: string) => void;
  /** kanji を、to 番目の位置へ動かす */
  onMove: (kanji: string, to: number) => void;
  onSort: () => void;
  onClear: () => void;
  onUndo: () => void;
}

/** 選んだ漢字の一覧。字を押すと並べ替えの操作が開き、PC ではドラッグでも動かせる。 */
export default function SelectedKanji({
  selected,
  canUndo,
  onRemove,
  onMove,
  onSort,
  onClear,
  onUndo,
}: SelectedKanjiProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const index = picked ? selected.indexOf(picked) : -1;

  return (
    <div>
      <div className={styles.toolbar}>
        {selected.length > 1 && (
          <button type="button" className={styles.button} onClick={onSort}>
            学年順に並べる
          </button>
        )}
        {selected.length > 0 && (
          <button type="button" className={styles.button} onClick={onClear}>
            すべて消す
          </button>
        )}
        {canUndo && (
          <button type="button" className={styles.button} onClick={onUndo}>
            元に戻す
          </button>
        )}
      </div>
      {selected.length === 0 ? (
        <p className={styles.note}>まだ選ばれていません。</p>
      ) : (
        <ul className={styles.chips}>
          {selected.map((kanji, i) => (
            <li
              key={kanji}
              className={styles.chip}
              data-on={picked === kanji}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", kanji);
                setDragged(kanji);
              }}
              onDragEnd={() => setDragged(null)}
              onDragOver={(e) => {
                if (dragged) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragged && dragged !== kanji) onMove(dragged, i);
                setDragged(null);
              }}
            >
              <button
                type="button"
                aria-expanded={picked === kanji}
                aria-label={`${kanji}（${i + 1}番目）の操作`}
                onClick={() => setPicked(picked === kanji ? null : kanji)}
              >
                {kanji}
              </button>
              <button type="button" aria-label={`${kanji}を外す`} onClick={() => onRemove(kanji)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked && index >= 0 ? (
        <div className={styles.toolbar} role="group" aria-label={`${picked}の操作`}>
          <strong>「{picked}」</strong>
          <button type="button" className={styles.button} disabled={index === 0} onClick={() => onMove(picked, 0)}>
            先頭へ
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={index === 0}
            onClick={() => onMove(picked, index - 1)}
          >
            前へ
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={index === selected.length - 1}
            onClick={() => onMove(picked, index + 1)}
          >
            後へ
          </button>
          <a href={getKanjiLink(picked)} target="_blank" rel="noopener">
            書き順を見る（新しいタブ）
          </a>
        </div>
      ) : (
        selected.length > 0 && <p className={styles.note}>漢字を押すと、並べ替えや書き順の確認ができます。</p>
      )}
    </div>
  );
}
