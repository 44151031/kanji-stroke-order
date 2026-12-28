import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import KanjiModeToggle from "@/components/common/KanjiModeToggle";

const nav = vi.hoisted(() => ({ pathname: "/kanji/u5C71" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

const render = (pathname: string) => {
  nav.pathname = pathname;
  return renderToStaticMarkup(<KanjiModeToggle kanji="山" />);
};
const badge = (html: string) => html.match(/<div class="(text-xs[^"]*)"([^>]*)>([^<]*)<\/div>/)!;

describe("KanjiModeToggle", () => {
  beforeEach(() => {
    nav.pathname = "/kanji/u5C71";
  });

  it("URLに合ったモードのボタンとバッジを表示する", () => {
    const dictionary = render("/kanji/u5C71");
    expect(badge(dictionary)[3]).toBe("📘 辞書モードで表示中");
    expect(dictionary.match(/bg-blue-500/g)).toHaveLength(1);
    const practice = render("/kanji/u5C71/practice");
    expect(badge(practice)[3]).toBe("✍ 書き順テストモードで表示中");
    expect(practice.match(/bg-amber-500/g)).toHaveLength(1);
    expect(practice.match(/<button/g)).toHaveLength(2);
  });

  it("バッジはCSSで動かし、動きを減らす設定では止める", () => {
    const [, className, attributes] = badge(render("/kanji/u5C71"));
    expect(className).toContain("animate-in fade-in slide-in-from-bottom-[2px] duration-250");
    expect(className).toContain("motion-reduce:animate-none");
    // JavaScriptが動くまで透明、という状態にしない
    expect(attributes).not.toContain("opacity");
  });

  it("framer-motion に依存しない", () => {
    const { dependencies, devDependencies } = JSON.parse(readFileSync("package.json", "utf8"));
    expect({ ...dependencies, ...devDependencies }).not.toHaveProperty("framer-motion");
  });
});
