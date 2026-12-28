import fs from "fs";
import path from "path";
import { describe, expect, test } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("既存 SEO からの分離", () => {
  test("サイトマップには正規の URL を1件だけ載せ、robots.txt には書かない", () => {
    const urls = sitemap().map(({ url }) => url);
    expect(urls.filter((url) => url.includes("practice-print"))).toEqual(["https://kanji-stroke-order.com/practice-print"]);
    expect(urls).toHaveLength(2614);
    expect(new Set(urls).size).toBe(2614);
    expect(JSON.stringify(robots())).not.toContain("practice-print");
  });

  test("既存のソースからの参照は、承認済みの導線だけ", () => {
    const files = fs
      .readdirSync("src", { recursive: true, encoding: "utf-8" })
      .map((file) => file.split(path.sep).join("/"))
      .filter((file) => /\.(tsx?|css|json)$/.test(file))
      .filter((file) => !/^(lib|components|data|app)\/practice-print\//.test(file))
      .filter((file) => fs.readFileSync(path.join("src", file), "utf-8").includes("practice-print"));
    expect(files.sort()).toEqual([
      "app/articles/common-misorder-kanji/page.tsx",
      "app/grade/[n]/page.tsx",
      "app/kanji/[slug]/page.tsx",
      "app/page.tsx",
      "app/sitemap.ts",
      "components/layout/Footer.tsx",
      "components/layout/Header.tsx",
      "components/lists/MisorderKanjiClient.tsx",
    ]);
  });

  test("共通部品とトップページは、新機能のコードを読み込まない", () => {
    for (const file of ["app/page.tsx", "components/layout/Footer.tsx", "components/layout/Header.tsx"]) {
      expect(fs.readFileSync(path.join("src", file), "utf-8")).not.toMatch(/from "@\/(lib|components)\/practice-print/);
    }
  });
});
