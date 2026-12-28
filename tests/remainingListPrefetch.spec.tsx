import { describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// next/link に渡された prefetch を data 属性に写し、描画結果から確かめる
vi.mock("next/link", () => ({
  default: (props: { href: string; prefetch?: boolean; children: ReactNode }) => (
    <a href={props.href} data-prefetch={String(props.prefetch)}>
      {props.children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
  useSearchParams: () => new URLSearchParams(),
  notFound: () => { throw new Error("notFound"); },
}));

// 検索結果とランキングは表示後に取得するため、取得が済んだ状態の初期値に差し替えて描画する
const ITEMS = ["日", "一", "人"].map((kanji, i) => ({ kanji, rank: i + 1, view_count: 10 - i }));
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  const useState = (init: unknown) =>
    react.useState(init === true ? false : Array.isArray(init) && init.length === 0 ? ITEMS : init);
  return { ...react, useState };
});

// 表外漢字は公開対象がなくページが404になるため、データがある状態を作って確かめる
vi.mock("@/lib/kanji/getExtraKanji", () => ({
  getExtraKanji: () =>
    [{ isName: true }, { isClassical: true }, { isRare: true, rarityScore: 80 }, {}].map((flags, i) => ({
      kanji: "鑫淼焱垚"[i], on: ["きん"], kun: [], meaning: ["x"], jlpt: null, strokes: 24, grade: 0, ucsHex: "09000", isExtra: true, ...flags,
    })),
}));

import CommonMisorderKanjiPage from "@/app/articles/common-misorder-kanji/page";
import ClassicalKanjiPage from "@/app/kanji/classical/page";
import OtherExtraKanjiPage from "@/app/kanji/extra/other/page";
import NameKanjiPage from "@/app/kanji/name/page";
import RareKanjiPage from "@/app/kanji/rare/page";
import ListPage, { generateStaticParams as listParams } from "@/app/lists/[type]/page";
import MistakeKanjiPage from "@/app/mistake-kanji/page";
import RadicalIndexPage from "@/app/radical/page";
import RadicalDetailPage, { generateStaticParams as radicalParams } from "@/app/radical/[slug]/page";
import KanjiLink from "@/components/common/KanjiLink";
import MisorderKanjiClient from "@/components/lists/MisorderKanjiClient";
import ArticleLayout from "@/components/articles/ArticleLayout";
import ExtraRankingWithTabs from "@/components/ranking/ExtraRankingWithTabs";
import SearchContent from "@/components/SearchContent";
import misorder from "@/data/misorder-kanji.json";
import pairs from "../data/mistake_kanji_pairs.json";

function linksOf(element: ReactElement, prefix = "/kanji/u") {
  const html = renderToStaticMarkup(element);
  return [...html.matchAll(/<a href="([^"]+)" data-prefetch="([^"]+)"/g)]
    .map(([, href, prefetch]) => ({ href, prefetch }))
    .filter((l) => l.href.startsWith(prefix));
}

function expectNoPrefetch(links: { prefetch: string }[], count: number) {
  expect(links).toHaveLength(count);
  expect(links.filter((l) => l.prefetch !== "false")).toEqual([]);
}

describe("残りの一覧ページの漢字リンクは全件残り、先読みしない", () => {
  it("間違えやすい漢字（表・カード・理由別の3か所）", () => {
    expectNoPrefetch(linksOf(<MistakeKanjiPage />), pairs.length * 6);
  });

  it("/lists/exam・mistake・confused", async () => {
    for (const params of await listParams()) {
      const links = linksOf(await ListPage({ params: Promise.resolve(params) } as Parameters<typeof ListPage>[0]));
      expect(links.length).toBeGreaterThan(50);
      expectNoPrefetch(links, links.length);
    }
  });

  it("書き順を間違えやすい漢字", () => {
    expectNoPrefetch(linksOf(<MisorderKanjiClient />), new Set(misorder.common_misorder_kanji).size);
  });

  it("部首別（10ページごと）", async () => {
    const pages = await radicalParams();
    expect(pages.length).toBeGreaterThan(400);
    for (const params of pages.filter((_, i) => i % 10 === 0)) {
      const links = linksOf(await RadicalDetailPage({ params: Promise.resolve(params) }));
      expect(links.length).toBeGreaterThan(0);
      expectNoPrefetch(links, links.length);
    }
  });

  it("部首一覧の部首リンク", () => {
    const links = linksOf(<RadicalIndexPage />, "/radical/");
    expect(links.length).toBeGreaterThan(400);
    expectNoPrefetch(links, links.length);
  });

  it("検索結果", () => {
    expectNoPrefetch(linksOf(<SearchContent />), ITEMS.length);
  });

  it("漢字20字の記事（本文と末尾の2か所）。漢字が少ない記事は既定のまま", () => {
    expectNoPrefetch(linksOf(<CommonMisorderKanjiPage />), 100);
    const few = linksOf(<ArticleLayout slug="mi-matsu-difference">本文</ArticleLayout>);
    expect(few.map((l) => l.prefetch)).toEqual(["undefined", "undefined"]);
  });

  it("表外漢字のランキングと分類別", async () => {
    expectNoPrefetch(linksOf(<ExtraRankingWithTabs />), ITEMS.length);
    for (const page of [NameKanjiPage, ClassicalKanjiPage, RareKanjiPage, OtherExtraKanjiPage]) {
      expectNoPrefetch(linksOf(await page()), 1);
    }
  });

  it("KanjiLink は、指定がなければ既定の先読みのまま", () => {
    expect(linksOf(<KanjiLink kanji="山" />)).toEqual([{ href: "/kanji/u5C71", prefetch: "undefined" }]);
    expect(linksOf(<KanjiLink kanji="山" prefetch={false} />)).toEqual([{ href: "/kanji/u5C71", prefetch: "false" }]);
  });
});
