"use client";

import { useCallback, useEffect, useMemo, useReducer, useState, useSyncExternalStore } from "react";
import { needsManualLandscape } from "@/lib/practice-print/browser";
import { DEFAULT_SETTINGS, PAPER_SAVING_THRESHOLD } from "@/lib/practice-print/config";
import { buildDocument, pageKanji, type DocumentPage } from "@/lib/practice-print/document";
import { parseFragment } from "@/lib/practice-print/fragment";
import { getGuideAdvice } from "@/lib/practice-print/glyph";
import { GlyphStore } from "@/lib/practice-print/glyphStore";
import { ELEMENTARY_GRADES, getElementaryKanji, getSecondaryKanji, type Grade } from "@/lib/practice-print/gradeAllocation";
import { getSheetMetrics, suggestPaperSaving } from "@/lib/practice-print/layout";
import { getPrintReadiness } from "@/lib/practice-print/printReadiness";
import { EMPTY_SELECTION, selectionReducer } from "@/lib/practice-print/selection";
import { MAX_KANJI, type PrintSettings } from "@/lib/practice-print/types";
import GradePicker from "./GradePicker";
import GuideOptions from "./GuideOptions";
import KanjiInput from "./KanjiInput";
import PageView from "./PageView";
import PrintDialog from "./PrintDialog";
import PrintStyle from "./PrintStyle";
import SelectedKanji from "./SelectedKanji";
import SettingsPanel from "./SettingsPanel";
import styles from "./practice-print.module.css";

/** 一度に用意する印刷ページ数。小さく区切り、枚数が多くても操作を止めない */
const PAGES_PER_STEP = 4;

const noSubscription = () => () => {};

export default function PracticePrintClient({ joyo }: { joyo: string }) {
  const joyoList = useMemo(() => [...joyo], [joyo]);
  const joyoSet = useMemo(() => new Set(joyoList), [joyoList]);

  const [{ selected, guides, undo, result }, dispatch] = useReducer(selectionReducer, EMPTY_SELECTION);
  const [settings, setSettings] = useState<PrintSettings>(DEFAULT_SETTINGS);
  const [openGrade, setOpenGrade] = useState<Grade | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [store] = useState(() => new GlyphStore());
  const version = useSyncExternalStore(store.subscribe, store.getVersion, () => 0);
  const manualLandscape = useSyncExternalStore(
    noSubscription,
    () => needsManualLandscape(navigator.userAgent, navigator.maxTouchPoints),
    () => false
  );

  useEffect(() => store.setWanted(selected), [store, selected]);

  // ほかのページからの引き継ぎ（#k=… は漢字を選択済みに、#grade=… は学年の一覧を開くだけ）
  useEffect(() => {
    const apply = () => {
      const handoff = parseFragment(window.location.hash, joyoSet);
      if (handoff?.type === "kanji") dispatch({ type: "add", text: handoff.kanji.join(""), joyo: joyoSet });
      if (handoff?.type === "grade") setOpenGrade(handoff.grade);
    };
    const timer = setTimeout(apply, 0);
    window.addEventListener("hashchange", apply);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", apply);
    };
  }, [joyoSet]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const advice = useMemo(() => {
    void version; // データが届くたびに調べ直す
    const { cell } = getSheetMetrics(settings);
    const advised = (kind: "large" | "steps") =>
      selected.filter((kanji) => {
        const glyph = store.get(kanji);
        return glyph && getGuideAdvice(glyph, settings.strokeStyle, cell)[kind];
      });
    return { large: advised("large"), steps: advised("steps") };
  }, [selected, settings, store, version]);

  const build = useCallback(
    (next: PrintSettings) => {
      void version;
      return buildDocument({
        kanji: selected,
        settings: next,
        large: selected.filter((kanji) => guides.large.has(kanji)),
        steps: selected.filter((kanji) => guides.steps.has(kanji)),
        countStrokes: (kanji) => store.get(kanji)?.data.strokes.length ?? 1,
      });
    },
    [selected, guides, store, version]
  );
  const pages = useMemo(() => build(settings), [build, settings]);
  const total = pages.length;
  const current = Math.min(pageIndex, Math.max(0, total - 1));

  // 印刷用のページは、全字がそろってから少しずつ用意する。内容が変われば最初からやり直す
  const [prepared, setPrepared] = useState<{ pages: DocumentPage[]; count: number }>({ pages: [], count: 0 });
  const preparedCount = prepared.pages === pages ? prepared.count : 0;
  const readiness = getPrintReadiness(selected, store.getResult, preparedCount, total);
  const { canPrint, loading, failed } = readiness;
  const dataReady = total > 0 && loading.length === 0 && failed.length === 0;
  useEffect(() => {
    if (!dataReady || preparedCount >= total) return;
    const timer = setTimeout(
      () => setPrepared({ pages, count: Math.min(total, preparedCount + PAGES_PER_STEP) }),
      0
    );
    return () => clearTimeout(timer);
  }, [dataReady, pages, preparedCount, total]);

  const savings = useMemo(
    () => (total > PAPER_SAVING_THRESHOLD ? suggestPaperSaving(settings, (next) => build(next).length) : []),
    [build, settings, total]
  );

  const add = useCallback((text: string) => dispatch({ type: "add", text, joyo: joyoSet }), [joyoSet]);
  const toggle = useCallback((kanji: string) => dispatch({ type: "toggle", kanji, joyo: joyoSet }), [joyoSet]);
  const change = useCallback((next: Partial<PrintSettings>) => setSettings((now) => ({ ...now, ...next })), []);
  const print = () => {
    setConfirming(false);
    // 確認の画面が閉じてから印刷画面を開く
    setTimeout(() => window.print(), 0);
  };

  const count = (type: DocumentPage["type"]) => pages.filter((page) => page.type === type).length;
  const breakdown = [
    `練習${count("sheet")}枚`,
    count("large") > 0 && `拡大見本${count("large")}枚`,
    count("steps") > 0 && `一画ずつの見本${count("steps")}枚`,
  ].filter(Boolean);
  const status =
    selected.length === 0
      ? "漢字を選ぶと印刷できます"
      : loading.length > 0
        ? `書き順を準備中 ${selected.length - loading.length}/${selected.length}字`
        : failed.length > 0
          ? "読み込めない漢字があります"
          : !canPrint
            ? `印刷の準備中 ${preparedCount}/${total}枚`
            : breakdown.length > 1
              ? breakdown.join("＋")
              : "印刷できます";

  return (
    <div className={styles.tool}>
      <PrintStyle orientation={settings.orientation} />

      <div data-screen-only className={styles.controls}>
        <section className={styles.card}>
          <h2>
            <label htmlFor="practice-print-input">練習する漢字を入力</label>
          </h2>
          <KanjiInput onAdd={add} result={result} />
          <h3>学年から選ぶ</h3>
          <GradePicker
            joyo={joyoList}
            open={openGrade}
            selected={selectedSet}
            onOpen={setOpenGrade}
            onToggle={toggle}
            onAddAll={(kanji) => add(kanji.join(""))}
            onRemoveAll={(kanji) => dispatch({ type: "remove", kanji })}
          />
        </section>

        <section className={styles.card}>
          <h2>
            選んだ漢字（{selected.length}/{MAX_KANJI}字）
          </h2>
          <SelectedKanji
            selected={selected}
            canUndo={undo !== null}
            onRemove={(kanji) => dispatch({ type: "remove", kanji: [kanji] })}
            onMove={(kanji, to) => dispatch({ type: "move", kanji, to })}
            onSort={() =>
              dispatch({
                type: "sort",
                order: [...ELEMENTARY_GRADES.flatMap(getElementaryKanji), ...getSecondaryKanji(joyoList)],
              })
            }
            onClear={() => dispatch({ type: "clear" })}
            onUndo={() => dispatch({ type: "undo" })}
          />
          {failed.length > 0 && (
            <div role="alert" className={styles.warning}>
              <p>書き順を読み込めませんでした：{failed.join("・")}</p>
              <div className={styles.toolbar}>
                <button type="button" className={styles.button} onClick={() => store.retry()}>
                  もう一度読み込む
                </button>
                <button
                  type="button"
                  className={styles.button}
                  onClick={() => dispatch({ type: "remove", kanji: failed })}
                >
                  この字を除く
                </button>
              </div>
            </div>
          )}
        </section>

        <div className={styles.after}>
          <GuideOptions
            advice={advice}
            chosen={guides}
            selected={selected}
            onChange={(kind, kanji, on) => dispatch({ type: "guide", kind, kanji, add: on })}
          />
        </div>

        <section className={`${styles.card} ${styles.after}`}>
          <h2>プリントの設定</h2>
          <SettingsPanel settings={settings} onChange={change} />
        </section>
      </div>

      <div className={styles.side}>
        <div data-screen-only className={styles.printBar}>
          <div className={styles.summary}>
            <p role="status">
              <strong>
                {selected.length}字・{total}枚
              </strong>
              <span>{status}</span>
            </p>
            {canPrint && manualLandscape && settings.orientation === "landscape" && (
              <p className={styles.warning}>印刷画面で、用紙の向きを「横」にしてください。</p>
            )}
          </div>
          <button
            type="button"
            className={styles.primary}
            disabled={!canPrint}
            onClick={() => (total > PAPER_SAVING_THRESHOLD ? setConfirming(true) : print())}
          >
            印刷する
          </button>
        </div>

        <section className={styles.preview} aria-label="プレビュー">
          <div data-screen-only className={styles.pager}>
            <h2>できあがり</h2>
            {total > 0 && (
              <div className={styles.toolbar}>
                <button
                  type="button"
                  className={styles.button}
                  disabled={current === 0}
                  onClick={() => setPageIndex(current - 1)}
                >
                  前の用紙
                </button>
                <span>
                  {current + 1} / {total}
                </span>
                <button
                  type="button"
                  className={styles.button}
                  disabled={current === total - 1}
                  onClick={() => setPageIndex(current + 1)}
                >
                  次の用紙
                </button>
                <button type="button" className={styles.button} aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
                  {zoomed ? "元の大きさ" : "拡大"}
                </button>
              </div>
            )}
          </div>
          <div className={styles.pages} data-zoomed={zoomed} data-print-ready={canPrint}>
            <p className={styles.printNotice}>
              {selected.length === 0
                ? "漢字が選ばれていません。漢字を選んでから印刷してください。"
                : "プリントを準備中です。「印刷する」ボタンが押せるようになってから、もう一度印刷してください。"}
            </p>
            {total === 0 && (
              <p data-screen-only className={styles.placeholder}>
                漢字を選ぶと、ここにプリントが表示されます
              </p>
            )}
            {pages.map((page, i) => {
              const complete = pageKanji(page).every((kanji) => store.get(kanji));
              return (
                <div key={i} data-sheet data-current={i === current} className={styles.sheet}>
                  {(i === current || i < preparedCount) && (
                    <PageView
                      page={page}
                      settings={settings}
                      glyphs={store}
                      pageNumber={i + 1}
                      totalPages={total}
                      revision={complete ? -1 : version}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div data-screen-only>
        <PrintDialog
          open={confirming}
          totalPages={total}
          savings={savings}
          settings={settings}
          canPrint={canPrint}
          onApply={({ orientation, columns, rowsPerKanji }) => change({ orientation, columns, rowsPerKanji })}
          onPrint={print}
          onClose={() => setConfirming(false)}
        />
      </div>
    </div>
  );
}
