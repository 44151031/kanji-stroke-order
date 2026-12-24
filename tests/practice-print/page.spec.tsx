import fs from "fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import PracticePrintPage, { metadata } from "@/app/practice-print/page";
import PrintStyle from "@/components/practice-print/PrintStyle";
import { needsManualLandscape } from "@/lib/practice-print/browser";

describe("/practice-print", () => {
  test("公開の承認を得るまで noindex で、canonical は固定の URL", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false, googleBot: { index: false, follow: false } });
    expect(metadata.alternates?.canonical).toBe("https://kanji-stroke-order.com/practice-print");
  });

  test("サーバー側で描画でき、H1 は1つ、初めは印刷できない", () => {
    const html = renderToStaticMarkup(PracticePrintPage());
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('data-print-ready="false"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>印刷する/);
    expect(html).not.toContain("application/ld+json");
  });

  test("フォームの宛先を固定し、引き継いだ漢字を含む URL が自動計測で送られないようにする", () => {
    const forms = renderToStaticMarkup(PracticePrintPage()).match(/<form[^>]*>/g)!;
    forms.forEach((form) => expect(form).toContain('action="/practice-print"'));
  });

  test("#k=… 付きのリンクで移動したとき、ヘッダーの分だけ下にずれない", () => {
    expect(renderToStaticMarkup(PracticePrintPage())).toMatch(/^<div data-practice-print="true" class="[^"]*page[^"]*"/);
    const css = fs.readFileSync("src/components/practice-print/practice-print.module.css", "utf-8");
    expect(css).toMatch(/\.page \{\s*scroll-margin-top: 12rem;/);
  });

  test("選ぶ前の見本は見本と明示し、枚数にも印刷にも含めない", () => {
    const html = renderToStaticMarkup(PracticePrintPage());
    const sample = html.match(/<figure[^>]*>[\s\S]*?<\/figure>/)![0];
    expect(sample).toMatch(/^<figure data-screen-only="true"/);
    expect(sample).toContain("<strong>見本</strong>");
    expect(sample).toContain("口、山、森");
    expect(html).not.toContain("<div data-sheet");
    expect(html).toMatch(/>0<!-- -->字・<!-- -->0<!-- -->枚<|>0字・0枚</);
  });

  test("印刷 CSS の対象はプリント作成ページに限られる", () => {
    const css = renderToStaticMarkup(PrintStyle({ orientation: "portrait" }));
    expect(css).toContain("size:A4 portrait");
    const rules = css.split("@media print{")[1].split("\n").filter((line) => line.includes("{"));
    expect(rules).toHaveLength(4);
    rules.forEach((rule) => rule.split("{")[0].split(",").forEach((s) => expect(s).toMatch(/^body:has\(/)));
  });

  test("用紙の向きを CSS で決められないブラウザだけに案内する", () => {
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
    const macChrome = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
    const edge = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0";
    expect([iphone, mac, macChrome, edge].map((ua) => needsManualLandscape(ua, 0))).toEqual([true, true, false, false]);
    expect(needsManualLandscape(mac, 5)).toBe(true); // iPad は Mac と名乗る
  });
});
