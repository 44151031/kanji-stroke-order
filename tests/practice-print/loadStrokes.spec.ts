import { describe, expect, test, vi } from "vitest";
import { StrokeLoader, type LoadResult } from "@/lib/practice-print/loadStrokes";
import { getPrintReadiness } from "@/lib/practice-print/printReadiness";
import { joyo, readSvg } from "./helpers";

const kanjiOf = (url: string) => String.fromCodePoint(parseInt(url.match(/^\/kanjivg\/([0-9a-f]{5})\.svg$/)![1], 16));
const ok = (text: string) => ({ ok: true, status: 200, text: async () => text });
const tick = () => new Promise((done) => setTimeout(done, 1));

describe("StrokeLoader", () => {
  test("202字を同時6件以内で、同じサイトから1回ずつ取得する", async () => {
    let active = 0;
    let peak = 0;
    const fetcher = vi.fn(async (url: string) => {
      peak = Math.max(peak, ++active);
      await tick();
      active--;
      return ok(readSvg(kanjiOf(url)));
    });
    const loader = new StrokeLoader({ fetcher });
    const target = joyo.slice(0, 202);
    const results = await Promise.all([...target, ...target].map((k) => loader.load(k)));
    await loader.load(target[0]);
    expect(results.every((r) => r.status === "ready")).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(202);
    expect(peak).toBe(6);
  });

  test("通信エラーは2回まで再試行する", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "" })
      .mockResolvedValueOnce(ok(readSvg("山")));
    const result = await new StrokeLoader({ fetcher, retryDelayMs: 0 }).load("山");
    expect(result.status).toBe("ready");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  test("応答がなければ時間切れにし、失敗した字は取得し直せる", async () => {
    let respond = false;
    const fetcher = vi.fn((_: string, { signal }: { signal: AbortSignal }) =>
      respond
        ? Promise.resolve(ok(readSvg("山")))
        : new Promise<never>((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("timeout"))))
    );
    const loader = new StrokeLoader({ fetcher, timeoutMs: 5, retryDelayMs: 0 });
    expect((await loader.load("山")).status).toBe("failed");
    expect(fetcher).toHaveBeenCalledTimes(3);
    respond = true;
    expect((await loader.load("山")).status).toBe("ready");
  });

  test("404 と不正な内容は再試行せず失敗にする", async () => {
    const missing = vi.fn(async () => ({ ok: false, status: 404, text: async () => "" }));
    expect((await new StrokeLoader({ fetcher: missing }).load("山")).status).toBe("failed");
    expect(missing).toHaveBeenCalledTimes(1);
    const broken = vi.fn(async () => ok("<html></html>"));
    expect((await new StrokeLoader({ fetcher: broken }).load("山")).status).toBe("failed");
    expect(broken).toHaveBeenCalledTimes(1);
  });

  test("選択から外れた未開始の取得を取り消す", async () => {
    const fetcher = vi.fn(async (url: string) => {
      await tick();
      return ok(readSvg(kanjiOf(url)));
    });
    const loader = new StrokeLoader({ fetcher, concurrency: 1 });
    const kept = loader.load("山");
    const dropped = loader.load("川");
    loader.keepOnly(new Set(["山"]));
    expect((await kept).status).toBe("ready");
    expect((await dropped).status).toBe("cancelled");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe("印刷できる状態の判定", () => {
  const ready: LoadResult = { status: "ready", data: { kanji: "山", strokes: [] } };
  test("全字の取得と全ページの準備が終わるまで許可しない", () => {
    expect(getPrintReadiness([], () => ready, 0, 0).canPrint).toBe(false);
    expect(getPrintReadiness(["山"], () => undefined, 1, 1)).toMatchObject({ canPrint: false, loading: ["山"] });
    expect(getPrintReadiness(["山"], () => ({ status: "failed" }), 1, 1)).toMatchObject({ canPrint: false, failed: ["山"] });
    expect(getPrintReadiness(["山"], () => ready, 201, 202).canPrint).toBe(false);
    expect(getPrintReadiness(["山"], () => ready, 202, 202).canPrint).toBe(true);
  });
});
