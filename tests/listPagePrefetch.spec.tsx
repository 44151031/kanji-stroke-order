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
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), notFound: () => { throw new Error("notFound"); } }));

// ランキングは表示後にAPIから取得するため、取得が済んだ状態の初期値に差し替えて描画する
const RANKING = ["日", "一", "人"].map((kanji, i) => ({ kanji, rank: i + 1, view_count: 10 - i }));
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  const useState = (init: unknown) =>
    react.useState(init === true ? false : Array.isArray(init) && init.length === 0 ? RANKING : init);
  return { ...react, useState };
});

import ConfusedKanjiPage from "@/app/confused-kanji/page";
import ExamKanjiPage from "@/app/exam-kanji/page";
import StrokesPage, { generateStaticParams } from "@/app/strokes/[n]/page";
import RankingWithTabs from "@/components/ranking/RankingWithTabs";
import dictionary from "../data/kanji-dictionary.json";
import pairs from "../data/confused_kanji_pairs.json";
import exam from "../data/kanji_exam.json";

function linksOf(element: ReactElement, prefix: string) {
  const html = renderToStaticMarkup(element);
  return [...html.matchAll(/<a href="([^"]+)" data-prefetch="([^"]+)"/g)]
    .map(([, href, prefetch]) => ({ href, prefetch }))
    .filter((l) => l.href.startsWith(prefix));
}

function expectNoPrefetch(links: { prefetch: string }[], count: number) {
  expect(links).toHaveLength(count);
  expect(links.filter((l) => l.prefetch !== "false")).toEqual([]);
}

describe("一覧ページの漢字リンクは全件残り、先読みしない", () => {
  it("画数別（全ページ）", async () => {
    const pages = await generateStaticParams();
    expect(pages.length).toBeGreaterThan(20);
    for (const { n } of pages) {
      const count = dictionary.filter((k) => k.strokes === Number(n)).length;
      const page = await StrokesPage({ params: Promise.resolve({ n }) });
      expectNoPrefetch(linksOf(page, "/kanji/"), count + (count > 20 ? Math.min(count, 30) : 0));
      expectNoPrefetch(linksOf(page, "/strokes/"), pages.length);
    }
  });

  it("入試頻出", () => {
    expectNoPrefetch(linksOf(<ExamKanjiPage />, "/kanji/"), exam.length);
  });

  it("似ている漢字（表・カード・理由別の3か所）", () => {
    expectNoPrefetch(linksOf(<ConfusedKanjiPage />, "/kanji/"), pairs.length * 6);
  });

  it("ランキング", () => {
    expectNoPrefetch(linksOf(<RankingWithTabs />, "/kanji/"), RANKING.length);
  });
});
