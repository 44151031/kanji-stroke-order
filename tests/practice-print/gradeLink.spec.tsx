import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import GradePage from "@/app/grade/[n]/page";
import { getElementaryKanji } from "@/lib/practice-print/gradeAllocation";

const LABELS = { 1: "小学1年生", 2: "小学2年生", 3: "小学3年生", 4: "小学4年生", 5: "小学5年生", 6: "小学6年生", 8: "中学校" };

describe("学年別ページから練習プリントへの導線", () => {
  test.each(Object.entries(LABELS))("%s: 同じ学年を引き継ぐリンクが1つだけある", async (n, label) => {
    const html = renderToStaticMarkup(await GradePage({ params: Promise.resolve({ n }) }));
    const links = html.match(/<a [^>]*href="\/practice-print[^"]*"[^>]*>[\s\S]*?<\/a>/g)!;
    expect(links).toHaveLength(1);
    expect(links[0]).toContain(`href="/practice-print#grade=${n}"`);
    const text = links[0].replace(/<[^>]+>/g, "");
    expect(text).toContain(`${label}の漢字練習プリントを作る`);
    if (n === "8") expect(text).not.toMatch(/選んだ状態/);
    else expect(text).toContain(`${getElementaryKanji(Number(n) as 1).length}字を選んだ状態で開きます`);
  });
});
