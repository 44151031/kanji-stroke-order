import { parseKanjiVg, toKanjiVgCode } from "./parseKanjiVg";
import type { StrokeData } from "./types";

export type LoadResult = { status: "ready"; data: StrokeData } | { status: "failed" };
/** 始める前に選択から外れ、取得しなかった場合は cancelled になる。読み込みの失敗とは区別する */
export type LoadOutcome = LoadResult | { status: "cancelled" };

interface Options {
  fetcher?: (url: string, init: { signal: AbortSignal }) => Promise<Pick<Response, "ok" | "status" | "text">>;
  concurrency?: number;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

interface Job {
  kanji: string;
  promise: Promise<LoadOutcome>;
  resolve: (result: LoadOutcome) => void;
}

/** 同じサイトの /kanjivg/ だけから SVG を取得し、解析結果をページ表示中だけ再利用する。 */
export class StrokeLoader {
  private readonly cache = new Map<string, LoadResult>();
  private readonly jobs = new Map<string, Job>();
  private readonly queue: Job[] = [];
  private active = 0;
  private readonly options: Required<Options>;

  constructor(options: Options = {}) {
    this.options = {
      fetcher: (url, init) => fetch(url, init),
      concurrency: 6,
      timeoutMs: 10_000,
      retries: 2,
      retryDelayMs: 400,
      ...options,
    };
  }

  peek(kanji: string): LoadResult | undefined {
    return this.cache.get(kanji);
  }

  /** 取得済み・取得中の字は再利用する。失敗した字は、もう一度呼ぶと取得し直す。 */
  load(kanji: string): Promise<LoadOutcome> {
    const cached = this.cache.get(kanji);
    if (cached?.status === "ready") return Promise.resolve(cached);
    const pending = this.jobs.get(kanji);
    if (pending) return pending.promise;

    this.cache.delete(kanji);
    let resolve!: (result: LoadOutcome) => void;
    const promise = new Promise<LoadOutcome>((done) => (resolve = done));
    const job: Job = { kanji, promise, resolve };
    this.jobs.set(kanji, job);
    this.queue.push(job);
    this.pump();
    return promise;
  }

  /** 選択から外れた字のうち、まだ始めていない取得を取り消す。 */
  keepOnly(selected: ReadonlySet<string>): void {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const job = this.queue[i];
      if (selected.has(job.kanji)) continue;
      this.queue.splice(i, 1);
      this.jobs.delete(job.kanji);
      job.resolve({ status: "cancelled" });
    }
  }

  private pump(): void {
    while (this.active < this.options.concurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.active++;
      this.run(job.kanji).then((result) => {
        this.active--;
        this.jobs.delete(job.kanji);
        this.cache.set(job.kanji, result);
        job.resolve(result);
        this.pump();
      });
    }
  }

  private async run(kanji: string): Promise<LoadResult> {
    const { fetcher, retries, retryDelayMs, timeoutMs } = this.options;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) await new Promise((done) => setTimeout(done, retryDelayMs * attempt));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let text: string;
      try {
        const response = await fetcher(`/kanjivg/${toKanjiVgCode(kanji)}.svg`, { signal: controller.signal });
        if (response.status === 404) return { status: "failed" };
        if (!response.ok) continue;
        text = await response.text();
      } catch {
        continue; // 通信エラー・時間切れは再試行する
      } finally {
        clearTimeout(timer);
      }
      try {
        return { status: "ready", data: parseKanjiVg(text, kanji) };
      } catch {
        return { status: "failed" }; // 内容が不正なら再試行しない
      }
    }
    return { status: "failed" };
  }
}
