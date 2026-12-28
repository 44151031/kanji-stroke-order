import { notFound } from "next/navigation";
import { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getKanjiLink } from "@/lib/linkUtils";
import Breadcrumb from "@/components/common/Breadcrumb";
import { generatePageMetadata } from "@/lib/metadata";
import { getExtraKanji } from "@/lib/kanji/getExtraKanji";
import { type KanjiDetail } from "@/lib/getKanjiWithMeta";

// ISR設定：7日間キャッシュ（その他表外漢字は静的）
export const revalidate = 604800; // 7日

export const metadata: Metadata = generatePageMetadata({
  title: "その他表外漢字一覧",
  description: "その他の常用漢字外の表外漢字一覧。難読・稀少、人名、古典・文語以外の表外漢字の書き順・読み方・意味を学習できます。",
  path: "/kanji/extra/other",
});

// リンクが多い一覧なので、漢字リンクは prefetch={false} にして、押したときだけ読み込む
export default async function OtherExtraKanjiPage() {
  // 書き順SVGが存在する表外漢字のみを取得
  const allExtraKanji = getExtraKanji();
  
  // その他表外漢字をフィルタ（難読・稀少、人名、古典・文語以外）
  const otherKanji = allExtraKanji.filter((k) => {
    return !k.isRare && !k.isName && !k.isClassical;
  });

  // 画数順にソート
  otherKanji.sort((a, b) => a.strokes - b.strokes);

  if (otherKanji.length === 0) notFound();

  return (
    <main className="flex flex-col items-center gap-8 w-full max-w-4xl mx-auto">
      <Breadcrumb
        items={[
          { label: "トップ", href: "/" },
          { label: "表外漢字一覧", href: "/kanji/extra" },
          { label: "その他表外漢字一覧" },
        ]}
      />

      <header className="text-center">
        <h1 className="text-4xl font-bold mb-2">📚 その他表外漢字一覧</h1>
        <p className="text-muted-foreground max-w-xl">
          その他の常用漢字外の表外漢字一覧です。難読・稀少、人名、古典・文語以外の表外漢字の書き順・読み方・意味を学習できます。
        </p>
        <p className="text-sm text-muted-foreground mt-2">{otherKanji.length}字</p>
      </header>

      {/* 漢字カードグリッド（既存UIを流用） */}
      <Card className="w-full max-w-6xl rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">漢字一覧</CardTitle>
        </CardHeader>
        <CardContent>
          {otherKanji.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              その他表外漢字のデータがまだ登録されていません。
            </p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-3">
              {otherKanji.map((k) => (
                <Link
                  key={k.kanji}
                  href={getKanjiLink(k.kanji)}
                  prefetch={false}
                  className="flex flex-col items-center p-3 border border-border rounded-xl hover:bg-secondary hover:shadow-md transition-all group"
                >
                  <span className="text-3xl font-bold group-hover:scale-110 transition-transform">
                    {k.kanji}
                  </span>
                  <div className="mt-1 text-xs text-muted-foreground text-center space-y-0.5">
                    <span className="block">{k.strokes}画</span>
                    <span className="block px-1 py-0.5 bg-gray-100 text-gray-700 rounded text-[10px]">
                      表外
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 関連リンク */}
      <Card className="w-full max-w-2xl rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">関連ページ</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 text-sm">
            <Link href="/kanji/extra" className="text-muted-foreground hover:text-foreground transition-colors">
              表外漢字一覧へ →
            </Link>
            <Link href="/kanji/rare" className="text-muted-foreground hover:text-foreground transition-colors">
              難読・稀少漢字一覧 →
            </Link>
            <Link href="/kanji/name" className="text-muted-foreground hover:text-foreground transition-colors">
              人名漢字一覧 →
            </Link>
            <Link href="/kanji/classical" className="text-muted-foreground hover:text-foreground transition-colors">
              古典・文語漢字一覧 →
            </Link>
            <Link href="/" className="text-muted-foreground hover:text-foreground transition-colors">
              トップページ →
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

