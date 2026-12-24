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

  test("既存のソースから新機能を参照していない", () => {
    const files = fs
      .readdirSync("src", { recursive: true, encoding: "utf-8" })
      .map((file) => file.split(path.sep).join("/"))
      .filter((file) => /\.(tsx?|css|json)$/.test(file))
      .filter((file) => !/^(lib|components|data|app)\/practice-print\//.test(file))
      .filter((file) => fs.readFileSync(path.join("src", file), "utf-8").includes("practice-print"));
    expect(files).toEqual([]);
  });
});
