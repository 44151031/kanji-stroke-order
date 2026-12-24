"use client";

import { useEffect, useRef } from "react";
import type { PaperSaving } from "@/lib/practice-print/layout";
import type { PrintSettings } from "@/lib/practice-print/types";
import styles from "./practice-print.module.css";

function describe(plan: PaperSaving, settings: PrintSettings): string {
  if (plan.orientation !== settings.orientation) return plan.orientation === "portrait" ? "用紙を縦にする" : "用紙を横にする";
  if (plan.columns !== settings.columns) return `1行を${plan.columns}マスにする`;
  return `1字${plan.rowsPerKanji}行にする`;
}

interface PrintDialogProps {
  open: boolean;
  totalPages: number;
  savings: readonly PaperSaving[];
  settings: PrintSettings;
  canPrint: boolean;
  onApply: (plan: PaperSaving) => void;
  onPrint: () => void;
  onClose: () => void;
}

/** 枚数が多いときだけ開く確認。節約できる設定をその場で選べる。 */
export default function PrintDialog({
  open,
  totalPages,
  savings,
  settings,
  canPrint,
  onApply,
  onPrint,
  onClose,
}: PrintDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open === open) return;
    if (open) dialog.showModal();
    else dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="practice-print-dialog" onClose={onClose}>
      <h2 id="practice-print-dialog">A4用紙を{totalPages}枚使います</h2>
      {savings.length > 0 && (
        <>
          <p>次の設定に変えると、枚数を減らせます。</p>
          <ul>
            {savings.slice(0, 3).map((plan) => (
              <li key={`${plan.orientation}-${plan.columns}-${plan.rowsPerKanji}`}>
                <button type="button" className={styles.button} onClick={() => onApply(plan)}>
                  {describe(plan, settings)}（{plan.pages}枚）
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className={styles.toolbar}>
        <button type="button" className={styles.primary} disabled={!canPrint} onClick={onPrint}>
          {canPrint ? `${totalPages}枚を印刷する` : "準備中…"}
        </button>
        <button type="button" className={styles.button} onClick={onClose}>
          やめる
        </button>
      </div>
    </dialog>
  );
}
