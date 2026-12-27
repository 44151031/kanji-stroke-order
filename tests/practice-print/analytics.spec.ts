import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const HOST = "kanji-stroke-order.com";
let gtag: ReturnType<typeof vi.fn>;
let analytics: typeof import("@/lib/practice-print/analytics");

/** 開いたページの状態。type は読み込み方、referrer は直前のページ */
function open({ hostname = HOST, referrer = "", type = "navigate", path = "/practice-print" } = {}) {
  vi.stubGlobal("window", { location: { hostname, origin: `https://${hostname}` }, gtag });
  vi.stubGlobal("document", { referrer });
  vi.stubGlobal("performance", { getEntriesByType: () => [{ type, name: `https://${hostname}${path}` }] });
}

beforeEach(async () => {
  vi.resetModules();
  gtag = vi.fn();
  analytics = await import("@/lib/practice-print/analytics");
});
afterEach(() => vi.unstubAllGlobals());

describe("印刷の計測", () => {
  const params = { kanji_count: 202, page_count: 23, paper_orientation: "landscape" } as const;

  test("名前と件数だけを1回送る", () => {
    open();
    analytics.trackPracticePrint("practice_print_click", params);
    analytics.trackPracticePrint("practice_print_request", {});
    expect(gtag.mock.calls).toEqual([
      ["event", "practice_print_click", params],
      ["event", "practice_print_request", {}],
    ]);
  });

  test.each(["localhost", "kanji-stroke-order-git-x.vercel.app"])("%s からは送らない", (hostname) => {
    open({ hostname });
    analytics.trackPracticePrint("practice_print_click", params);
    expect(gtag).not.toHaveBeenCalled();
  });

  test("GA4 がない、または失敗しても例外を出さない", () => {
    gtag.mockImplementation(() => {
      throw new Error("blocked");
    });
    open();
    expect(() => analytics.trackPracticePrint("practice_print_click", params)).not.toThrow();
    vi.stubGlobal("window", { location: { hostname: HOST } });
    expect(() => analytics.trackPracticePrint("practice_print_click", params)).not.toThrow();
  });
});

describe("学年別ページからの引き継ぎの計測", () => {
  const sent = () => gtag.mock.calls.map(([, name, params]) => [name, params]);
  const handoff = (grade: number) => ["practice_print_grade_handoff", { grade }];

  test("リンクを押して開いたときだけ、1回送る", () => {
    open({ path: "/grade/4" });
    analytics.markGradeLink(4);
    analytics.trackGradeHandoff(4);
    analytics.trackGradeHandoff(4);
    expect(sent()).toEqual([handoff(4)]);
  });

  test("押した学年と開いた学年が違えば送らず、次にも持ち越さない", () => {
    open({ path: "/grade/4" });
    analytics.markGradeLink(4);
    analytics.trackGradeHandoff(null);
    analytics.trackGradeHandoff(4);
    analytics.markGradeLink(4);
    analytics.trackGradeHandoff(5);
    expect(sent()).toEqual([]);
  });

  test("新しいタブで開いたときも、最初の1回だけ送る", () => {
    open({ referrer: `https://${HOST}/grade/8` });
    analytics.trackGradeHandoff(8);
    analytics.trackGradeHandoff(8);
    expect(sent()).toEqual([handoff(8)]);
  });

  test.each([
    ["再読み込み", { referrer: `https://${HOST}/grade/4`, type: "reload" }],
    ["戻る・進む", { referrer: `https://${HOST}/grade/4`, type: "back_forward" }],
    ["URL の直接入力", {}],
    ["別の学年のページ", { referrer: `https://${HOST}/grade/3` }],
    ["ほかのサイト", { referrer: "https://example.com/grade/4" }],
    ["別のページとして開いた後", { referrer: `https://${HOST}/grade/4`, path: "/kanji/u5C71" }],
  ])("%s では送らない", (_, state) => {
    open(state);
    analytics.trackGradeHandoff(4);
    expect(sent()).toEqual([]);
  });
});
