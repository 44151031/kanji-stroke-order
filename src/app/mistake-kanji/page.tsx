import { Metadata } from "next";
import fs from "fs";
import path from "path";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getKanjiLink } from "@/lib/linkUtils";
import Breadcrumb from "@/components/common/Breadcrumb";
import RelatedLinks from "@/components/common/RelatedLinks";
import { generatePageMetadata } from "@/lib/metadata";

// ISR設定：7日間キャッシュ（間違えやすい漢字リストは静的）
export const revalidate = 604800; // 7日

interface MistakePair {
  kanjiA: string;
  kanjiB: string;
  reason: string;
  note: string;
}

function loadMistakePairs(): MistakePair[] {
  const filePath = path.join(process.cwd(), "data", "mistake_kanji_pairs.json");
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

export const metadata: Metadata = generatePageMetadata({
  path: "/mistake-kanji",
});

// リンクが多い一覧なので、漢字リンクは prefetch={false} にして、押したときだけ読み込む
export default function MistakeKanjiPage() {
  const pairs = loadMistakePairs();

  // 読み（理由）別にグループ化
  const groupedByReading = pairs.reduce((acc, pair) => {
    // 「同音（い）」から「い」を抽出
    const match = pair.reason.match(/（(.+?)）/);
    const reading = match ? match[1] : pair.reason;
    if (!acc[reading]) acc[reading] = [];
    acc[reading].push(pair);
    return acc;
  }, {} as Record<string, MistakePair[]>);

  return (
    <main className="flex flex-col items-center gap-8 w-full max-w-4xl mx-auto">
      {/* パンくず */}
      <Breadcrumb
        items={[
          { label: "トップ", href: "/" },
          { label: "間違えやすい漢字" },
        ]}
      />

      <header className="text-center">
        <h1 className="text-4xl font-bold mb-2">⚠️ 間違えやすい漢字一覧</h1>
        <p className="text-muted-foreground max-w-xl">
          同音異義語で間違えやすい漢字をペアで紹介。正しい使い分けを確認できます。
        </p>
        <p className="text-sm text-muted-foreground mt-2">
          全{pairs.length}ペア収録
        </p>
      </header>

      {/* テーブル表示（PC）・カード表示（スマホ） */}
      <Card className="w-full max-w-5xl rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">同音異義語ペア一覧</CardTitle>
        </CardHeader>
        <CardContent>
          {/* PC表示: テーブル */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted/50">
                  <th className="border border-border p-3 text-center w-20">漢字A</th>
                  <th className="border border-border p-3 text-center w-20">漢字B</th>
                  <th className="border border-border p-3 text-center w-32">読み</th>
                  <th className="border border-border p-3 text-left">使い分けの例</th>
                </tr>
              </thead>
              <tbody>
                {pairs.map((pair, i) => (
                  <tr key={i} className="hover:bg-muted/30 transition-colors">
                    <td className="border border-border p-3 text-center">
                      <Link 
                        href={getKanjiLink(pair.kanjiA)}
                        prefetch={false}
                        className="text-3xl hover:text-primary transition-colors"
                      >
                        {pair.kanjiA}
                      </Link>
                    </td>
                    <td className="border border-border p-3 text-center">
                      <Link 
                        href={getKanjiLink(pair.kanjiB)}
                        prefetch={false}
                        className="text-3xl hover:text-primary transition-colors"
                      >
                        {pair.kanjiB}
                      </Link>
                    </td>
                    <td className="border border-border p-3 text-center">
                      <span className="inline-block px-2 py-1 bg-amber-100 text-amber-700 rounded text-xs">
                        {pair.reason}
                      </span>
                    </td>
                    <td className="border border-border p-3 text-muted-foreground">
                      {pair.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* スマホ表示: カード */}
          <div className="md:hidden space-y-4">
            {pairs.map((pair, i) => (
              <div
                key={i}
                className="border border-border rounded-lg p-4 bg-white hover:bg-muted/30 transition-colors"
              >
                {/* 漢字ペア */}
                <div className="flex items-center justify-center gap-4 mb-3">
                  <Link 
                    href={getKanjiLink(pair.kanjiA)}
                    prefetch={false}
                    className="text-4xl font-bold hover:text-primary transition-colors"
                  >
                    {pair.kanjiA}
                  </Link>
                  <span className="text-2xl text-muted-foreground">↔</span>
                  <Link 
                    href={getKanjiLink(pair.kanjiB)}
                    prefetch={false}
                    className="text-4xl font-bold hover:text-primary transition-colors"
                  >
                    {pair.kanjiB}
                  </Link>
                </div>

                {/* 読み */}
                <div className="text-center mb-3">
                  <span className="inline-block px-3 py-1.5 bg-amber-100 text-amber-700 rounded-full text-sm font-medium">
                    {pair.reason}
                  </span>
                </div>

                {/* 使い分けの例 */}
                <div className="text-sm text-muted-foreground leading-relaxed text-center">
                  {pair.note}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 読み別グループ表示 */}
      <section className="w-full max-w-5xl">
        <h2 className="text-xl font-bold mb-4 text-center">読み別グループ</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Object.entries(groupedByReading)
            .sort((a, b) => b[1].length - a[1].length) // 多い順
            .map(([reading, pairList]) => (
            <Card key={reading} className="rounded-xl">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <span className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full font-bold">
                    {reading}
                  </span>
                  <span className="text-muted-foreground text-xs">({pairList.length}組)</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {pairList.map((pair, i) => (
                    <div key={i} className="flex items-center gap-1 text-xl">
                      <Link 
                        href={getKanjiLink(pair.kanjiA)}
                        prefetch={false}
                        className="hover:text-primary"
                      >
                        {pair.kanjiA}
                      </Link>
                      <span className="text-muted-foreground text-sm">·</span>
                      <Link 
                        href={getKanjiLink(pair.kanjiB)}
                        prefetch={false}
                        className="hover:text-primary"
                      >
                        {pair.kanjiB}
                      </Link>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 関連リンク */}
      <RelatedLinks
        links={[
          { label: "似ている漢字（形が似ている） →", href: "/confused-kanji" },
          { label: "学年別一覧 →", href: "/grade/1" },
        ]}
        className="flex gap-4 text-sm"
      />
    </main>
  );
}
