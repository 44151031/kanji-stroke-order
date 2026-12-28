import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

// next/link に渡された prefetch を data 属性に写し、描画結果から確かめる
vi.mock("next/link", () => ({
  default: (props: { href: string; prefetch?: boolean; children: ReactNode }) => (
    <a href={props.href} data-prefetch={String(props.prefetch)}>{props.children}</a>
  ),
}));

import MisorderKanjiPage from "@/app/lists/misorder/page";
import QuizPage from "@/app/quiz/page";
import misorder from "@/data/misorder-kanji.json";
import { misorderItems } from "@/lib/commonMisorderKanji";
import { toUnicodeSlug } from "@/lib/slugHelpers";

const html = renderToStaticMarkup(<MisorderKanjiPage />).replace(/<!-- -->/g, "");
const article = misorderItems.map(({ kanji }) => kanji);
const classic = [...new Set(misorder.common_misorder_kanji)];
const all = [...new Set([...article, ...classic])];

describe("書き順を間違えやすい漢字クイズ", () => {
  test("対象は50選の50字と従来の45字で、合わせて73字", () => {
    expect([article.length, classic.length, all.length]).toEqual([50, 45, 73]);
    for (const label of ["50選（50字）", "従来の45字", "すべて（73字）"]) expect(html).toContain(label);
  });

  test("一覧に全73字の詳細ページへのリンクが1つずつあり、先読みしない", () => {
    const links = [...html.matchAll(/href="(\/kanji\/[^"]+)" data-prefetch="([^"]+)"/g)];
    expect(links.map((m) => m[1])).toEqual(all.map((k) => `/kanji/${toUnicodeSlug(k)}`));
    expect(links.every((m) => m[2] === "false")).toBe(true);
  });

  test("2つのクイズから50選の記事へ移動でき、大きな記事を先読みしない", () => {
    const link = /href="\/articles\/common-misorder-kanji" data-prefetch="([^"]+)"/g;
    expect([...html.matchAll(link)].map((m) => m[1])).toEqual(["false", "false"]);
    expect([...renderToStaticMarkup(<QuizPage />).matchAll(link)].map((m) => m[1])).toEqual(["false"]);
  });
});
