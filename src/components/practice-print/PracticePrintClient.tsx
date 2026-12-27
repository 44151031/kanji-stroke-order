"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { trackGradeHandoff, trackPracticePrint } from "@/lib/practice-print/analytics";
import { needsManualLandscape } from "@/lib/practice-print/browser";
import { DEFAULT_SETTINGS, PAPER_SAVING_THRESHOLD } from "@/lib/practice-print/config";
import { buildDocument, type DocumentPage } from "@/lib/practice-print/document";
import { parseFragment } from "@/lib/practice-print/fragment";
import { getGuideAdvice, type Glyph } from "@/lib/practice-print/glyph";
import { GlyphStore } from "@/lib/practice-print/glyphStore";
import {
  canSelectWholeGrade,
  ELEMENTARY_GRADES,
  getElementaryKanji,
  getGradeKanji,
  getSecondaryKanji,
  type Grade,
} from "@/lib/practice-print/gradeAllocation";
import { getSheetMetrics, suggestPaperSaving } from "@/lib/practice-print/layout";
import { getPrintReadiness } from "@/lib/practice-print/printReadiness";
import { EMPTY_SELECTION, selectionReducer, type GuideKind } from "@/lib/practice-print/selection";
import { MAX_KANJI, type PrintSettings } from "@/lib/practice-print/types";
import GradePicker from "./GradePicker";
import GuideOptions from "./GuideOptions";
import KanjiInput from "./KanjiInput";
import PageView from "./PageView";
import PrintDialog from "./PrintDialog";
import PrintStyle from "./PrintStyle";
import SampleSheet from "./SampleSheet";
import SelectedKanji from "./SelectedKanji";
import SettingsPanel from "./SettingsPanel";
import styles from "./practice-print.module.css";

/** 一度に用意する印刷ページ数。小さく区切り、枚数が多くても操作を止めない */
const PAGES_PER_STEP = 4;

/** 下部のバーを固定してよい高さ（画面の高さに対する割合） */
const MAX_BAR_RATIO = 0.28;

const noSubscription = () => () => {};

const SECTIONS = {
  kanji: "practice-print-kanji",
  preview: "practice-print-preview",
  settings: "practice-print-settings",
  guides: "practice-print-guides",
} as const;

/** 押したときだけ移動する。URL は変えず、読み上げとキーボードの位置もそろえる */
function jumpTo(section: keyof typeof SECTIONS) {
  const target = document.getElementById(SECTIONS[section]);
  target?.scrollIntoView({ block: "start" });
  target?.focus({ preventScroll: true });
}

interface PracticePrintClientProps {
  joyo: string;
  /** 漢字を選ぶ前に見せる見本。ページと一緒に届くので、追加の通信をしない */
  sample: readonly Pick<Glyph, "data" | "placement">[];
}

export default function PracticePrintClient({ joyo, sample }: PracticePrintClientProps) {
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

  // 横向きの携帯電話や文字の拡大で、バーが画面を大きくふさぐときは固定しない
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = bar.current;
    if (!element) return;
    const update = () => {
      element.dataset.pinned = String(element.offsetHeight <= window.innerHeight * MAX_BAR_RATIO);
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  // ほかのページからの引き継ぎ（#k=… は漢字を、#grade=… は小学校なら学年の全字を選択済みに。中学校は一覧を開くだけ）
  useEffect(() => {
    const apply = () => {
      const handoff = parseFragment(window.location.hash, joyoSet);
      trackGradeHandoff(handoff?.type === "grade" ? handoff.grade : null);
      if (handoff?.type === "kanji") dispatch({ type: "add", text: handoff.kanji.join(""), joyo: joyoSet });
      if (handoff?.type === "grade") {
        setOpenGrade(handoff.grade);
        if (canSelectWholeGrade(handoff.grade)) {
          dispatch({ type: "replace", kanji: getGradeKanji(handoff.grade, joyoList) });
        }
      }
    };
    const timer = setTimeout(apply, 0);
    window.addEventListener("hashchange", apply);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", apply);
    };
  }, [joyoList, joyoSet]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  // 読み込み中は短い間隔で描き直す。結果が同じなら同じ配列を渡し、一覧や全ページの描き直しを避ける
  const { cell } = getSheetMetrics(settings);
  const advised = (kind: GuideKind) =>
    selected
      .filter((kanji) => {
        const glyph = store.get(kanji);
        return glyph && getGuideAdvice(glyph, settings.strokeStyle, cell)[kind];
      })
      .join("");
  const largeAdvice = advised("large");
  const stepAdvice = advised("steps");
  const advice = useMemo(() => ({ large: [...largeAdvice], steps: [...stepAdvice] }), [largeAdvice, stepAdvice]);
  const unadded = new Set([
    ...advice.large.filter((kanji) => !guides.large.has(kanji)),
    ...advice.steps.filter((kanji) => !guides.steps.has(kanji)),
  ]).size;

  const large = useMemo(() => selected.filter((kanji) => guides.large.has(kanji)), [selected, guides]);
  const steps = useMemo(() => selected.filter((kanji) => guides.steps.has(kanji)), [selected, guides]);
  const strokeCounts = steps.map((kanji) => store.get(kanji)?.data.strokes.length ?? 1).join();
  const build = useCallback(
    (next: PrintSettings) => {
      const counts = new Map(strokeCounts.split(",").map((count, i) => [steps[i], Number(count)]));
      return buildDocument({
        kanji: selected,
        settings: next,
        large,
        steps,
        countStrokes: (kanji) => counts.get(kanji) ?? 1,
      });
    },
    [selected, large, steps, strokeCounts]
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
    setTimeout(() => {
      trackPracticePrint("practice_print_request", {});
      window.print();
    }, 0);
  };
  const pressPrint = () => {
    trackPracticePrint("practice_print_click", {
      kanji_count: selected.length,
      page_count: total,
      paper_orientation: settings.orientation,
    });
    if (total > PAPER_SAVING_THRESHOLD) setConfirming(true);
    else print();
  };

  const removeAll = useCallback((kanji: readonly string[]) => dispatch({ type: "remove", kanji }), []);
  const removeOne = useCallback((kanji: string) => dispatch({ type: "remove", kanji: [kanji] }), []);
  const move = useCallback((kanji: string, to: number) => dispatch({ type: "move", kanji, to }), []);
  const sort = useCallback(
    () =>
      dispatch({
        type: "sort",
        order: [...ELEMENTARY_GRADES.flatMap(getElementaryKanji), ...getSecondaryKanji(joyoList)],
      }),
    [joyoList]
  );
  const clear = useCallback(() => dispatch({ type: "clear" }), []);
  const restore = useCallback(() => dispatch({ type: "undo" }), []);
  const addAll = useCallback((kanji: readonly string[]) => add(kanji.join("")), [add]);
  const changeGuide = useCallback(
    (kind: GuideKind, kanji: readonly string[], on: boolean) => dispatch({ type: "guide", kind, kanji, add: on }),
    []
  );

  const guidePages = pages.filter((page) => page.type === "guide").length;
  const preparing = selected.length > 0 && failed.length === 0 && !canPrint;
  /** 読み上げ用。進み具合の数字は入れず、状態が変わったときだけ読まれるようにする */
  const announcement =
    selected.length === 0
      ? "漢字を選ぶと印刷できます"
      : failed.length > 0
        ? "読み込めない漢字があります"
        : preparing
          ? "印刷の準備中です"
          : `${selected.length}字・${total}枚。印刷できます。${unadded > 0 ? `番号が読みにくい字が${unadded}字あり、見本を加えられます。` : ""}`;
  const status =
    selected.length === 0 || failed.length > 0
      ? announcement
      : loading.length > 0
        ? `書き順を準備中 ${selected.length - loading.length}/${selected.length}字`
        : preparing
          ? `印刷の準備中 ${preparedCount}/${total}枚`
          : guidePages > 0
            ? `練習${total - guidePages}枚＋見本${guidePages}枚`
            : unadded > 0
              ? `見本がおすすめの字：${unadded}字`
              : "印刷できます";

  return (
    <div className={styles.tool}>
      <PrintStyle orientation={settings.orientation} />

      <div data-screen-only className={styles.controls}>
        <section id={SECTIONS.kanji} tabIndex={-1} className={styles.card}>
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
            onAddAll={addAll}
            onRemoveAll={removeAll}
          />
        </section>

        <section className={styles.card} hidden={selected.length === 0 && undo === null}>
          <h2>
            選んだ漢字（{selected.length}/{MAX_KANJI}字）
          </h2>
          <SelectedKanji
            selected={selected}
            canUndo={undo !== null}
            onRemove={removeOne}
            onMove={move}
            onSort={sort}
            onClear={clear}
            onUndo={restore}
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
                  onClick={() => removeAll(failed)}
                >
                  この字を除く
                </button>
              </div>
            </div>
          )}
        </section>

        <div id={SECTIONS.guides} tabIndex={-1} className={styles.after}>
          <GuideOptions
            advice={advice}
            chosen={guides}
            selected={selected}
            onChange={changeGuide}
          />
        </div>

        <section id={SECTIONS.settings} tabIndex={-1} className={`${styles.card} ${styles.after}`}>
          <h2>プリントの設定</h2>
          <SettingsPanel settings={settings} onChange={change} />
        </section>
      </div>

      <div className={styles.side}>
        <div ref={bar} data-screen-only className={styles.printBar}>
          <nav className={styles.jumps} aria-label="このページの移動">
            <button type="button" onClick={() => jumpTo("kanji")}>
              漢字
            </button>
            <button type="button" className={styles.narrowOnly} onClick={() => jumpTo("preview")}>
              プレビュー
            </button>
            <button type="button" onClick={() => jumpTo("settings")}>
              設定
            </button>
            {(unadded > 0 || guidePages > 0) && (
              <button
                type="button"
                data-on={unadded > 0}
                aria-label={unadded > 0 ? `おすすめの見本${unadded}字分へ移動` : "加えた見本へ移動"}
                onClick={() => jumpTo("guides")}
              >
                見本{unadded > 0 && `（${unadded}字）`}
              </button>
            )}
          </nav>
          <div className={styles.summary}>
            <p>
              <strong>
                {selected.length}字・{total}枚
              </strong>
              <span>{status}</span>
            </p>
            {preparing && (
              <progress
                aria-hidden="true"
                max={selected.length + total}
                value={selected.length - loading.length + preparedCount}
              />
            )}
            <p role="status" className={styles.readOnly}>
              {announcement}
            </p>
            {canPrint && manualLandscape && settings.orientation === "landscape" && (
              <p className={styles.warning}>印刷画面で、用紙の向きを「横」にしてください。</p>
            )}
          </div>
          <button
            type="button"
            className={styles.primary}
            disabled={!canPrint}
            onClick={pressPrint}
          >
            印刷する
          </button>
        </div>

        <section id={SECTIONS.preview} tabIndex={-1} className={styles.preview} aria-label="プレビュー">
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
            {total === 0 && <SampleSheet sample={sample} settings={settings} />}
            {pages.map((page, i) => (
              <div key={i} data-sheet data-current={i === current} className={styles.sheet}>
                {(i === current || i < preparedCount) && (
                  <PageView
                    page={page}
                    settings={settings}
                    glyphs={store}
                    pageNumber={i + 1}
                    totalPages={total}
                    revision={dataReady ? -1 : version}
                  />
                )}
              </div>
            ))}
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
