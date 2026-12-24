"use client";

import { memo, useMemo } from "react";
import {
  canSelectWholeGrade,
  ELEMENTARY_GRADES,
  getGradeKanji,
  SECONDARY_GRADE,
  type Grade,
} from "@/lib/practice-print/gradeAllocation";
import styles from "./practice-print.module.css";

const GRADES: readonly Grade[] = [...ELEMENTARY_GRADES, SECONDARY_GRADE];
const gradeLabel = (grade: Grade) => (grade === SECONDARY_GRADE ? "中学校" : `小${grade}`);

interface GradePickerProps {
  joyo: readonly string[];
  open: Grade | null;
  selected: ReadonlySet<string>;
  onOpen: (grade: Grade | null) => void;
  onToggle: (kanji: string) => void;
  onAddAll: (kanji: readonly string[]) => void;
  onRemoveAll: (kanji: readonly string[]) => void;
}

/** 学年の一覧。開くだけでは何も選ばず、1字ずつ、または「すべて選ぶ」で加える。 */
export default memo(function GradePicker({
  joyo,
  open,
  selected,
  onOpen,
  onToggle,
  onAddAll,
  onRemoveAll,
}: GradePickerProps) {
  const kanji = useMemo(() => (open ? getGradeKanji(open, joyo) : []), [open, joyo]);
  const chosen = kanji.reduce((sum, char) => sum + (selected.has(char) ? 1 : 0), 0);
  return (
    <div>
      <div className={styles.grades}>
        {GRADES.map((grade) => (
          <button
            key={grade}
            type="button"
            className={styles.choice}
            aria-expanded={open === grade}
            aria-controls="practice-print-grade"
            data-on={open === grade}
            onClick={() => onOpen(open === grade ? null : grade)}
          >
            {gradeLabel(grade)}
          </button>
        ))}
      </div>
      <div id="practice-print-grade">
        {open && (
          <>
            <div className={styles.toolbar}>
              <span>
                {gradeLabel(open)}：全{kanji.length}字中 {chosen}字を選択中
              </span>
              {canSelectWholeGrade(open) && (
                <button
                  type="button"
                  className={styles.button}
                  disabled={chosen === kanji.length}
                  onClick={() => onAddAll(kanji)}
                >
                  すべて選ぶ
                </button>
              )}
              <button
                type="button"
                className={styles.button}
                disabled={chosen === 0}
                onClick={() => onRemoveAll(kanji)}
              >
                すべて外す
              </button>
            </div>
            <div className={styles.kanjiGrid} role="group" aria-label={`${gradeLabel(open)}の漢字`}>
              {kanji.map((char) => (
                <KanjiToggle key={char} kanji={char} on={selected.has(char)} onToggle={onToggle} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
});

const KanjiToggle = memo(function KanjiToggle({
  kanji,
  on,
  onToggle,
}: {
  kanji: string;
  on: boolean;
  onToggle: (kanji: string) => void;
}) {
  return (
    <button type="button" className={styles.kanji} aria-pressed={on} onClick={() => onToggle(kanji)}>
      {kanji}
    </button>
  );
});
