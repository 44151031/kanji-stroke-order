"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getPracticePrintHref } from "@/lib/practice-print/fragment";
import { toUnicodeSlug } from "@/lib/slugHelpers";
import SvgAnimator from "@/components/SvgAnimator";
import Breadcrumb from "@/components/common/Breadcrumb";
import RelatedLinks from "@/components/common/RelatedLinks";

// 以前から出題している45字（重複を含む）
import misorderList from "@/data/misorder-kanji.json";

const ARTICLE_PATH = "/articles/common-misorder-kanji";
const classicKanji = [...new Set(misorderList.common_misorder_kanji)];

type Range = "article" | "classic" | "all";

interface MisorderKanjiClientProps {
  /** 記事「書き順を間違えやすい漢字50選」の字と注意点（記事の順） */
  articleItems: { kanji: string; point: string }[];
}

/** 漢字ページから戻ったときのために、このタブの中だけで覚えておく。外部には送らない */
const STORAGE_KEY = "misorder-quiz";

function loadSaved(): { range?: unknown; weak?: unknown } {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function save(range: Range, weak: string[]): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ range, weak }));
  } catch {
    // 保存できなくても、クイズはそのまま使える
  }
}

/**
 * 配列をシャッフル（Fisher-Yates）
 */
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** リンクが多い一覧なので、漢字リンクは prefetch={false} にして、押したときだけ読み込む */
function KanjiGrid({ kanji }: { kanji: string[] }) {
  return (
    <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-2">
      {kanji.map((k) => (
        <Link
          key={k}
          href={`/kanji/${toUnicodeSlug(k)}`}
          prefetch={false}
          className="w-12 h-12 flex items-center justify-center text-2xl border border-border rounded-lg hover:bg-secondary transition-colors"
          title={k}
        >
          {k}
        </Link>
      ))}
    </div>
  );
}

export default function MisorderKanjiClient({ articleItems }: MisorderKanjiClientProps) {
  const points = useMemo(() => new Map(articleItems.map(({ kanji, point }) => [kanji, point])), [articleItems]);
  const pools = useMemo(() => {
    const article = [...points.keys()];
    return { article, classic: classicKanji, all: [...new Set([...article, ...classicKanji])] };
  }, [points]);
  const others = classicKanji.filter((k) => !points.has(k));

  const ranges: { value: Range; label: string; note: string }[] = [
    { value: "article", label: `50選（${pools.article.length}字）`, note: "記事で解説している漢字" },
    { value: "classic", label: `従来の${classicKanji.length}字`, note: "以前からこのクイズにある漢字" },
    { value: "all", label: `すべて（${pools.all.length}字）`, note: "2つを合わせた全対象漢字" },
  ];

  const [range, setRange] = useState<Range>("article");
  // 出題順。サーバーでは空のままにし、表示後にシャッフルする（SSR対策）
  const [shuffledList, setShuffledList] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [weak, setWeak] = useState<string[]>([]);

  useEffect(() => {
    const saved = loadSaved();
    const savedRange = saved.range === "classic" || saved.range === "all" ? saved.range : "article";
    const savedWeak = Array.isArray(saved.weak) ? saved.weak : [];
    setWeak(pools.all.filter((k) => savedWeak.includes(k)));
    setRange(savedRange);
    setShuffledList(shuffleArray(pools[savedRange]));
  }, [pools]);

  const isReady = shuffledList.length > 0;
  const currentKanji = shuffledList[currentIndex] ?? pools.article[0];
  const isWeak = weak.includes(currentKanji);
  const point = points.get(currentKanji);

  // 出題範囲を変える。苦手に入れた漢字はそのまま残す
  const changeRange = (next: Range) => {
    setRange(next);
    setShuffledList(shuffleArray(pools[next]));
    setCurrentIndex(0);
    setShowAnswer(false);
    save(next, weak);
  };

  const updateWeak = (next: string[]) => {
    setWeak(next);
    save(range, next);
  };
  const toggleWeak = (kanji: string) =>
    updateWeak(weak.includes(kanji) ? weak.filter((k) => k !== kanji) : [...weak, kanji]);

  // 次の漢字へ
  const nextKanji = () => {
    setShowAnswer(false); // 答えを隠す
    const next = (currentIndex + 1) % shuffledList.length;
    // 一周したら再シャッフル
    if (next === 0) {
      setShuffledList(shuffleArray(pools[range]));
    }
    setCurrentIndex(next);
  };

  // 前の漢字へ
  const previousKanji = () => {
    setShowAnswer(false); // 答えを隠す
    const prev = currentIndex === 0 ? shuffledList.length - 1 : currentIndex - 1;
    setCurrentIndex(prev);
  };

  // 正しい書き順を表示
  const toggleAnswer = () => {
    setShowAnswer(!showAnswer);
  };

  return (
    <>
      {/* パンくず */}
      <Breadcrumb
        items={[
          { label: "トップ", href: "/" },
          { label: "書き順を間違えやすい漢字" },
        ]}
      />

      {/* ヘッダー */}
      <header className="text-center">
        <h1 className="text-3xl font-bold mb-3">書き順を間違えやすい漢字クイズ</h1>
        <p className="text-muted-foreground max-w-xl mx-auto">
          このページでは、書き順を間違えやすい漢字の一覧と、クイズで練習できる機能を提供しています。
          <Link href={ARTICLE_PATH} prefetch={false} className="text-primary underline">
            書き順を間違えやすい漢字50選
          </Link>
          の{pools.article.length}字と、以前から出題している{classicKanji.length}字を合わせた{pools.all.length}字から選べます。
        </p>
      </header>

      {/* クイズセクション */}
      <Card className="rounded-2xl shadow-sm border w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <span>🎯</span>
            <span>クイズに挑戦！</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* 出題範囲 */}
          <fieldset>
            <legend className="text-sm font-medium mb-2">出題範囲を選ぶ</legend>
            <div className="flex flex-wrap gap-2 sm:grid sm:grid-cols-3">
              {ranges.map(({ value, label, note }) => (
                <label
                  key={value}
                  className="flex items-start gap-2 px-3 py-2 sm:py-3 border border-border rounded-lg cursor-pointer hover:bg-secondary has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <input
                    type="radio"
                    name="quiz-range"
                    value={value}
                    checked={range === value}
                    onChange={() => changeRange(value)}
                    className="mt-1 accent-primary"
                  />
                  <span>
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="hidden sm:block text-xs text-muted-foreground">{note}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col lg:flex-row items-center justify-center gap-8 py-6">
            {/* 左側: 漢字表示 */}
            <div className="flex flex-col items-center space-y-4">
              <div className="text-8xl md:text-9xl font-bold select-none" data-testid="quiz-kanji">
                {isReady ? currentKanji : "？"}
              </div>
              
              {/* 進捗表示 */}
              <p className="text-sm text-muted-foreground">
                {isReady ? `${currentIndex + 1} / ${shuffledList.length}` : "読み込み中..."}
              </p>
            </div>

            {/* 右側: 書き順アニメーション（答え） */}
            {showAnswer && isReady && (
              <div className="flex flex-col items-center space-y-3 animate-in fade-in slide-in-from-right-4 duration-300">
                <p className="text-sm font-medium text-green-600">✓ 正しい書き順</p>
                <div className="w-64 h-64 md:w-72 md:h-72 border-2 border-green-300 rounded-xl flex items-center justify-center bg-white shadow-inner">
                  <SvgAnimator character={currentKanji} size={220} />
                </div>
                {point && <p className="text-sm">ポイント：{point}</p>}
                <div className="flex flex-wrap justify-center gap-x-4 text-sm text-muted-foreground *:py-1 *:hover:text-foreground">
                  <Link href={`/kanji/${toUnicodeSlug(currentKanji)}`} prefetch={false}>
                    詳細ページを見る →
                  </Link>
                  {point && (
                    <Link href={`${ARTICLE_PATH}#kanji-${toUnicodeSlug(currentKanji)}`} prefetch={false}>
                      50選の解説を読む →
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ボタン */}
          <div className="flex gap-4 flex-wrap justify-center">
            <Button 
              onClick={previousKanji} 
              disabled={!isReady}
              variant="outline"
              className="px-6 py-2"
            >
              ← 戻る
            </Button>
            <Button 
              onClick={toggleAnswer} 
              disabled={!isReady}
              variant={showAnswer ? "outline" : "default"}
              className="px-6 py-2"
            >
              {showAnswer ? "答えを隠す" : "正しい書き順を見る"}
            </Button>
            <Button 
              onClick={nextKanji} 
              disabled={!isReady}
              variant="outline"
              className="px-6 py-2"
            >
              次へ →
            </Button>
          </div>
          <div className="flex justify-center mt-4">
            <Button
              onClick={() => toggleWeak(currentKanji)}
              disabled={!isReady}
              aria-pressed={isWeak}
              variant="outline"
              className={isWeak ? "border-amber-500 bg-amber-50 hover:bg-amber-100" : ""}
            >
              {isWeak ? "★ 苦手に入れました" : "☆ この漢字を苦手に入れる"}
            </Button>
          </div>
          
          {/* ヒント */}
          <p className="text-xs text-muted-foreground text-center mt-4">
            「次へ」をクリックするとランダムに次の漢字が出題されます
          </p>

          {/* 苦手な漢字を練習プリントにする */}
          {weak.length > 0 && (
            <section aria-label="苦手な漢字" className="mt-6 pt-4 border-t">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="text-sm font-medium">苦手な漢字（{weak.length}字）</h2>
                <Button onClick={() => updateWeak([])} variant="ghost" size="sm">
                  すべて外す
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {weak.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleWeak(k)}
                    aria-label={`${k}を苦手から外す`}
                    className="inline-flex items-center gap-1 min-h-10 px-3 border border-border rounded-lg bg-white hover:bg-secondary"
                  >
                    <span className="text-xl">{k}</span>
                    <span aria-hidden="true" className="text-xs text-muted-foreground">×</span>
                  </button>
                ))}
              </div>
              <Link
                href={getPracticePrintHref(...weak)}
                prefetch={false}
                className="block mt-4 px-4 py-3 text-center font-medium text-green-700 bg-green-50 border border-green-200 rounded-xl hover:bg-green-100"
              >
                <span aria-hidden="true">🖨️ </span>苦手な{weak.length}字を練習プリントにする
              </Link>
              <p className="text-xs text-muted-foreground mt-2">
                苦手な漢字は、このタブを閉じるまで残ります。
              </p>
            </section>
          )}
        </CardContent>
      </Card>

      {/* 漢字一覧セクション */}
      <section>
        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
          <span>📝</span>
          <span>書き順を間違えやすい漢字（{pools.all.length}字）</span>
        </h2>
        <h3 className="font-medium mb-2">50選で解説している{pools.article.length}字</h3>
        <KanjiGrid kanji={pools.article} />
        <h3 className="font-medium mt-6 mb-2">従来の{classicKanji.length}字のうち、50選にない{others.length}字</h3>
        <KanjiGrid kanji={others} />
      </section>

      {/* 関連リンク */}
      <RelatedLinks
        links={[
          { label: "📖 書き順を間違えやすい漢字50選 →", href: ARTICLE_PATH, prefetch: false },
          { label: "📚 入試頻出漢字 →", href: "/lists/exam" },
          { label: "🔄 混同しやすい漢字 →", href: "/lists/confused" },
          { label: "学年別一覧 →", href: "/grade/1" },
        ]}
        className="flex gap-4 text-sm flex-wrap justify-center pt-6 border-t"
      />
    </>
  );
}
