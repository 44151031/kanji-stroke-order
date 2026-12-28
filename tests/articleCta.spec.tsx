import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";

const links: { href: string; onClick?: () => void }[] = [];
vi.mock("next/link", () => ({
  default: (props: { href: string; onClick?: () => void; children: ReactNode }) => {
    links.push(props);
    return <a href={props.href}>{props.children}</a>;
  },
}));

import CommonMisorderKanjiPage from "@/app/articles/common-misorder-kanji/page";
import { trackArticleCta } from "@/lib/analytics";

afterEach(() => vi.unstubAllGlobals());

describe("記事からプリントとクイズへの計測", () => {
  test("プリントとクイズへのリンク全部が、決まった単語だけを1回ずつ送る", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { location: { hostname: "kanji-stroke-order.com" }, gtag });
    renderToStaticMarkup(<CommonMisorderKanjiPage />);
    const targets = links.filter(({ href }) => /^\/(practice-print|quiz|lists\/misorder)/.test(href));
    targets.forEach(({ onClick }) => onClick!());
    const grade = { cta_target: "print_grade", cta_place: "toc" };
    expect(gtag.mock.calls.map(([type, name, params]) => [type, name, params])).toEqual(
      [
        ...Array(7).fill(grade),
        { cta_target: "print_all", cta_place: "top" },
        { cta_target: "print_all", cta_place: "bottom" },
        { cta_target: "quiz_misorder", cta_place: "bottom" },
        { cta_target: "quiz_all", cta_place: "kanji_links" },
      ].map((params) => ["event", "article_cta_click", params])
    );
    expect(links.filter((l) => l.onClick)).toHaveLength(targets.length);
  });

  test("本番以外からは送らず、失敗しても例外を出さない", () => {
    const gtag = vi.fn(() => { throw new Error("blocked"); });
    const cta = { target: "print_all", place: "top" } as const;
    vi.stubGlobal("window", { location: { hostname: "localhost" }, gtag });
    trackArticleCta(cta);
    expect(gtag).not.toHaveBeenCalled();
    vi.stubGlobal("window", { location: { hostname: "kanji-stroke-order.com" }, gtag });
    expect(() => trackArticleCta(cta)).not.toThrow();
    expect(gtag).toHaveBeenCalledTimes(1);
  });
});
