import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// next/link に渡された prefetch を data 属性に写し、描画結果から確かめる
vi.mock("next/link", () => ({
  default: (props: { href: string; prefetch?: boolean; children: ReactNode }) => (
    <a href={props.href} data-prefetch={String(props.prefetch)}>
      {props.children}
    </a>
  ),
}));

import GradePage from "@/app/grade/[n]/page";

const COUNTS: Record<string, number> = { "1": 80, "2": 160, "3": 200, "4": 202, "5": 193, "6": 191, "8": 1110 };

describe.each(Object.entries(COUNTS))("学年別ページ /grade/%s の先読み", (n, count) => {
  let links: { href: string; prefetch: string }[] = [];

  beforeAll(async () => {
    const html = renderToStaticMarkup(await GradePage({ params: Promise.resolve({ n }) }));
    links = [...html.matchAll(/<a href="([^"]+)" data-prefetch="([^"]+)"/g)].map(([, href, prefetch]) => ({ href, prefetch }));
  });

  it("漢字リンクは全件残り、すべて先読みしない", () => {
    const kanji = links.filter((l) => l.href.startsWith("/kanji/"));
    expect(kanji).toHaveLength(count + Math.min(count, 50));
    expect(new Set(kanji.map((l) => l.href)).size).toBe(count);
    expect(kanji.filter((l) => l.prefetch !== "false")).toEqual([]);
  });

  it("学年の切り替えリンク14本は残り、先読みしない", () => {
    const grades = links.filter((l) => l.href.startsWith("/grade/"));
    expect(grades).toHaveLength(14);
    expect(grades.filter((l) => l.prefetch !== "false")).toEqual([]);
  });
});
