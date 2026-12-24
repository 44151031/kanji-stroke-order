import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { GlyphStore } from "@/lib/practice-print/glyphStore";
import { StrokeLoader } from "@/lib/practice-print/loadStrokes";
import { getPrintReadiness } from "@/lib/practice-print/printReadiness";
import { readSvg } from "./helpers";

describe("筆順データの準備", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = (broken = new Set<string>()) => {
    const fetcher = vi.fn(async (url: string) => {
      const kanji = String.fromCodePoint(parseInt(url.match(/([0-9a-f]+)\.svg$/)![1], 16));
      return broken.has(kanji)
        ? { ok: false, status: 404, text: async () => "" }
        : { ok: true, status: 200, text: async () => readSvg(kanji) };
    });
    return { fetcher, broken, store: new GlyphStore(new StrokeLoader({ fetcher })) };
  };

  test("全字がそろうまで印刷できず、選び直しても取得し直さない", async () => {
    const { fetcher, store } = setup();
    const onChange = vi.fn();
    store.subscribe(onChange);
    store.setWanted(["山", "川"]);
    expect(getPrintReadiness(["山", "川"], store.getResult, 1, 1).canPrint).toBe(false);
    await vi.runAllTimersAsync();
    expect(getPrintReadiness(["山", "川"], store.getResult, 1, 1).canPrint).toBe(true);
    expect(getPrintReadiness(["山", "川"], store.getResult, 0, 1).canPrint).toBe(false);
    expect(onChange).toHaveBeenCalled();
    store.setWanted([]);
    store.setWanted(["川", "山"]);
    await vi.runAllTimersAsync();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test("失敗した字を知らせ、もう一度読み込める", async () => {
    const { store, broken } = setup(new Set(["川"]));
    store.setWanted(["山", "川"]);
    await vi.runAllTimersAsync();
    expect(getPrintReadiness(["山", "川"], store.getResult, 1, 1).failed).toEqual(["川"]);
    broken.clear();
    store.retry();
    await vi.runAllTimersAsync();
    expect(getPrintReadiness(["山", "川"], store.getResult, 1, 1).canPrint).toBe(true);
  });

  test("失敗した字を除いて選び直すと、自動で読み込み直す", async () => {
    const { store, broken } = setup(new Set(["川"]));
    store.setWanted(["山", "川"]);
    await vi.runAllTimersAsync();
    store.setWanted(["山"]);
    broken.clear();
    store.setWanted(["山", "川"]);
    await vi.runAllTimersAsync();
    expect(getPrintReadiness(["山", "川"], store.getResult, 1, 1)).toMatchObject({ canPrint: true, failed: [] });
  });

  test("取り消しの直後に選び直しても、失敗扱いにならない", async () => {
    const { store } = setup();
    const many = [..."一二三四五六七八九十"];
    store.setWanted(many);
    store.setWanted([]);
    await vi.advanceTimersByTimeAsync(1); // 取り消しの結果がまだ処理しきれていない
    store.setWanted(many);
    await vi.runAllTimersAsync();
    expect(getPrintReadiness(many, store.getResult, 1, 1)).toMatchObject({ canPrint: true, failed: [] });
  });

  test("途中で外した字は失敗として扱わず、選び直せば読み込む", async () => {
    const { store } = setup();
    const many = [..."一二三四五六七八九十"];
    store.setWanted(many);
    store.setWanted(["一"]);
    await vi.runAllTimersAsync();
    store.setWanted(many);
    await vi.runAllTimersAsync();
    expect(getPrintReadiness(many, store.getResult, 1, 1).canPrint).toBe(true);
  });

  test("計算の前に外した字は計算を省き、選び直しても取得し直さない", async () => {
    const { store, fetcher } = setup();
    store.setWanted(["山", "川"]);
    store.setWanted(["山"]);
    await vi.runAllTimersAsync();
    expect(store.get("川")).toBeUndefined();
    expect(store.getResult("川")).toBeUndefined();
    store.setWanted(["山", "川"]);
    await vi.runAllTimersAsync();
    expect(store.get("川")).toBeDefined();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
