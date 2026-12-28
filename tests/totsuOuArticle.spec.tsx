import fs from "fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import Page, { metadata } from "@/app/articles/totsu-ou-stroke-order/page";

const html = renderToStaticMarkup(<Page />);

describe("凸と凹の記事", () => {
  test("title と本文の最初で、どちらも5画と分かる", () => {
    expect(metadata.title).toBe("凸・凹の画数はどちらも5画｜「凸」「凹」の書き順を1画ずつ解説");
    expect(html.indexOf("画数はどちらも5画です")).toBeGreaterThan(0);
    expect(html.indexOf("画数はどちらも5画です")).toBeLessThan(html.indexOf("<h2"));
    for (const code of ["051f8", "051f9"]) {
      expect(fs.readFileSync(`public/kanjivg/${code}.svg`, "utf-8").match(/<path /g)).toHaveLength(5);
    }
  });

  test("canonical と h1 は変えない", () => {
    expect(metadata.alternates?.canonical).toBe("https://kanji-stroke-order.com/articles/totsu-ou-stroke-order");
    expect(html).toMatch(/<h1[^>]*>「凸」と「凹」の書き順<\/h1>/);
  });
});
