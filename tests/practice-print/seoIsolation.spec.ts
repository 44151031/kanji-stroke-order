import fs from "fs";
import path from "path";
import { describe, expect, test } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("既存 SEO からの分離", () => {
  test("公開承認まで、サイトマップと robots.txt に現れない", () => {
    expect(sitemap().filter(({ url }) => url.includes("practice-print"))).toEqual([]);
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
      "app/grade/[n]/page.tsx",
      "app/kanji/[slug]/page.tsx",
      "app/page.tsx",
      "components/layout/Footer.tsx",
      "components/layout/Header.tsx",
    ]);
  });

  test("共通部品とトップページは、新機能のコードを読み込まない", () => {
    for (const file of ["app/page.tsx", "components/layout/Footer.tsx", "components/layout/Header.tsx"]) {
      expect(fs.readFileSync(path.join("src", file), "utf-8")).not.toMatch(/from "@\/(lib|components)\/practice-print/);
    }
  });
});
