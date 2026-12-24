import { createGlyph, type Glyph } from "./glyph";
import { StrokeLoader, type LoadOutcome, type LoadResult } from "./loadStrokes";

/** 画面への通知の最短間隔。続けて届くときに描き直しすぎないようにする */
const NOTIFY_INTERVAL_MS = 150;

/**
 * 選択中の字の取得と番号配置の計算を受け持つ。
 * 計算は1字ずつ間を空けて行い、202字を選んでも画面の操作を止めない。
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

  /** 選択中の字をそろえる。外された字の未着手の取得は取り消す。失敗した字は retry まで取得しない。 */
  setWanted(kanji: readonly string[]): void {
    this.wanted = new Set(kanji);
    this.loader.keepOnly(this.wanted);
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
      const next = this.waiting.shift();
      if (!next) return;
      this.requested.delete(next.kanji);
      if (next.result.status === "ready") this.glyphs.set(next.kanji, createGlyph(next.result.data));
      else if (next.result.status === "failed") this.failed.add(next.kanji);
      // 取り消した後、結果が届く前に選び直された字は、改めて取得する
      else if (this.wanted.has(next.kanji)) this.request(next.kanji);
      this.notify();
      if (this.waiting.length > 0) this.compute();
    }, 0);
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
