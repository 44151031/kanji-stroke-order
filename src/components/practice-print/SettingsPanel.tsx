"use client";

import { memo } from "react";
import { SMALL_CELL_MM } from "@/lib/practice-print/config";
import { countPractice, getSheetMetrics } from "@/lib/practice-print/layout";
import type { PrintSettings } from "@/lib/practice-print/types";
import styles from "./practice-print.module.css";

type Change = (change: Partial<PrintSettings>) => void;

function Choices<K extends keyof PrintSettings>({
  name,
  legend,
  options,
  settings,
  onChange,
}: {
  name: K;
  legend: string;
  options: readonly (readonly [PrintSettings[K], string])[];
  settings: PrintSettings;
  onChange: Change;
}) {
  return (
    <fieldset className={styles.field}>
      <legend>{legend}</legend>
      <div className={styles.choices}>
        {options.map(([value, label]) => (
          <label key={label} className={styles.choice} data-on={settings[name] === value}>
            <input
              type="radio"
              name={`practice-print-${name}`}
              checked={settings[name] === value}
              onChange={() => onChange({ [name]: value })}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default memo(function SettingsPanel({ settings, onChange }: { settings: PrintSettings; onChange: Change }) {
  const { cell } = getSheetMetrics(settings);
  const { trace, blank } = countPractice(settings);
  const shared = { settings, onChange };
  return (
    <div>
      <Choices {...shared} name="orientation" legend="用紙（A4）" options={[["landscape", "横"], ["portrait", "縦"]]} />
      <Choices
        {...shared}
        name="columns"
        legend="1行のマス数"
        options={[[10, "10"], [12, "12"], [15, "15"], [20, "20"]]}
      />
      {cell < SMALL_CELL_MM && (
        <p className={styles.warning}>
          1マスが約{cell.toFixed(1)}mmになります。書き順の番号が小さく、読みにくい字があります。
        </p>
      )}
      <Choices
        {...shared}
        name="rowsPerKanji"
        legend="1字あたりの行数"
        options={[[1, "1行"], [2, "2行"], [3, "3行"], [4, "4行"]]}
      />
      <Choices
        {...shared}
        name="strokeStyle"
        legend="書き順の表示"
        options={[["color", "カラー"], ["mono", "モノクロ"], ["plain", "番号なし"]]}
      />
      <p className={styles.note}>
        1字につき、{trace > 0 && `なぞり書き${trace}回と、`}自分で書く欄が{blank}マスあります。
      </p>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={settings.fillBlank}
          onChange={(e) => onChange({ fillBlank: e.target.checked })}
        />
        最後の用紙の余りも練習マスにする（枚数は同じ）
      </label>
      <details className={styles.details}>
        <summary>その他の設定</summary>
        <Choices
          {...shared}
          name="traceCells"
          legend="なぞり書きのマス数"
          options={[[0, "0"], [1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"]]}
        />
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={settings.showGuides}
            onChange={(e) => onChange({ showGuides: e.target.checked })}
          />
          マスに十字の補助線を入れる
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={settings.showNameDate}
            onChange={(e) => onChange({ showNameDate: e.target.checked })}
          />
          日付と名前の欄を入れる
        </label>
        <label className={styles.field}>
          プリントのタイトル（30字まで）
          <input
            type="text"
            className={styles.textInput}
            value={settings.title}
            maxLength={30}
            autoComplete="off"
            placeholder="例：漢字練習プリント"
            onChange={(e) => onChange({ title: e.target.value })}
          />
        </label>
      </details>
    </div>
  );
});
