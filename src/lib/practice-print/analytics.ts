import type { Grade } from "./gradeAllocation";
import type { Orientation } from "./types";

/**
 * GA4 へ送る利用状況。送れるのは、ここに挙げた件数・枚数・用紙の向き・学年だけ。
 * 漢字、タイトル、氏名、入力した文字、URL は渡さない。
 */
interface PracticePrintEvents {
  /** 「印刷する」を押した */
  practice_print_click: { kanji_count: number; page_count: number; paper_orientation: Orientation };
  /** 印刷画面を呼び出した。紙への印刷や PDF 保存が終わったことは分からない */
  practice_print_request: Record<string, never>;
  /** 学年別ページのリンクから開いた（8 は中学校） */
  practice_print_grade_handoff: { grade: Grade };
}

/** 開発中やプレビューの操作を、本番のアクセス解析に混ぜない */
const HOSTS = ["kanji-stroke-order.com", "www.kanji-stroke-order.com"];

/** 計測できなくても、印刷などの操作は止めない */
export function trackPracticePrint<Name extends keyof PracticePrintEvents>(
  name: Name,
  params: PracticePrintEvents[Name]
): void {
  try {
    if (!HOSTS.includes(window.location.hostname)) return;
    (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.("event", name, params);
  } catch {
    // 計測の失敗は無視する
  }
}

/** 学年別ページのリンクを押してから、練習プリントが開くまでの間だけ入っている */
let pendingGrade: Grade | null = null;
let entryChecked = false;

export function markGradeLink(grade: Grade): void {
  pendingGrade = grade;
}

/** 新しいタブなど、ページの読み込みを伴って学年別ページから開いたか。再読み込みと戻る・進むは含めない */
function isOpenedFromGradePage(grade: Grade): boolean {
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (entry?.type !== "navigate" || new URL(entry.name).pathname !== "/practice-print" || !document.referrer) return false;
  const from = new URL(document.referrer);
  return from.origin === window.location.origin && from.pathname === `/grade/${grade}`;
}

/** 学年別ページから開いたときだけ、1回送る。grade は URL から受け取った学年（なければ null） */
export function trackGradeHandoff(grade: Grade | null): void {
  try {
    const clicked = pendingGrade;
    const firstTime = !entryChecked;
    pendingGrade = null;
    entryChecked = true;
    if (grade === null) return;
    if (clicked === grade || (firstTime && isOpenedFromGradePage(grade))) {
      trackPracticePrint("practice_print_grade_handoff", { grade });
    }
  } catch {
    // 計測の失敗は無視する
  }
}
