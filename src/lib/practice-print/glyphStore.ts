import { createGlyph, type Glyph } from "./glyph";
import { StrokeLoader, type LoadOutcome, type LoadResult } from "./loadStrokes";

/** 画面への通知の最短間隔。続けて届くときに描き直しすぎないようにする */
const NOTIFY_INTERVAL_MS = 250;
/** 計算を続けてよい時間。これを過ぎたら、いったん画面の操作に譲る */
const COMPUTE_SLICE_MS = 8;

/**
 * 選択中の字の取得と番号配置の計算を受け持つ。
 * 計算は短い時間ごとに区切り、202字を選んでも画面の操作を止めない。
 */
export class GlyphStore {
  private readonly glyphs = new Map<string, Glyph>();
  private readonly failed = new Set<string>();
  private readonly requested = new Set<string>();
  private readonly waiting: { kanji: string; result: LoadOutcome }[] = [];
  private readonly listeners = new Set<() => void>();
  private wanted: ReadonlySet<string> = new Set();
  private computing = false;
  private notifying = false;
  private lastNotified = -Infinity;
  private version = 0;

  constructor(private readonly loader: Pick<StrokeLoader, "load" | "keepOnly"> = new StrokeLoader()) {}

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getVersion = () => this.version;

  readonly get = (kanji: string): Glyph | undefined => this.glyphs.get(kanji);

  /** 番号配置まで終わった字だけを ready とする */
  readonly getResult = (kanji: string): LoadResult | undefined => {
    const glyph = this.glyphs.get(kanji);
    if (glyph) return { status: "ready", data: glyph.data };
    return this.failed.has(kanji) ? { status: "failed" } : undefined;
  };

  /** 選択中の字をそろえる。外された字の未着手の取得は取り消す。失敗した字は、retry か選び直しまで取得しない。 */
  setWanted(kanji: readonly string[]): void {
    this.wanted = new Set(kanji);
    this.loader.keepOnly(this.wanted);
    this.failed.forEach((char) => {
      if (!this.wanted.has(char)) this.failed.delete(char);
    });
    for (const char of kanji) {
      if (!this.glyphs.has(char) && !this.failed.has(char) && !this.requested.has(char)) this.request(char);
    }
  }

  retry(): void {
    const again = [...this.failed].filter((kanji) => this.wanted.has(kanji));
    this.failed.clear();
    again.forEach((kanji) => this.request(kanji));
    this.notify();
  }

  private request(kanji: string): void {
    this.requested.add(kanji);
    this.loader.load(kanji).then((result) => {
      this.waiting.push({ kanji, result });
      this.compute();
    });
  }

  private compute(): void {
    if (this.computing) return;
    this.computing = true;
    setTimeout(() => {
      this.computing = false;
      const deadline = performance.now() + COMPUTE_SLICE_MS;
      do {
        const next = this.waiting.shift();
        if (next) this.settle(next.kanji, next.result);
      } while (this.waiting.length > 0 && performance.now() < deadline);
      this.notify();
      if (this.waiting.length > 0) this.compute();
    }, 0);
  }

  private settle(kanji: string, result: LoadOutcome): void {
    this.requested.delete(kanji);
    // 選択から外れた字の計算は省く。取得したデータは残るので、選び直しても通信しない
    if (!this.wanted.has(kanji)) return;
    if (result.status === "failed") this.failed.add(kanji);
    else if (result.status === "ready") this.glyphs.set(kanji, createGlyph(result.data));
    // 取り消した後、結果が届く前に選び直された字は、改めて取得する
    else this.request(kanji);
  }

  private notify(): void {
    if (this.notifying) return;
    this.notifying = true;
    setTimeout(() => {
      this.notifying = false;
      this.lastNotified = Date.now();
      this.version++;
      this.listeners.forEach((listener) => listener());
    }, Math.max(0, this.lastNotified + NOTIFY_INTERVAL_MS - Date.now()));
  }
}
