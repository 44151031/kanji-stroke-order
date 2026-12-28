import fs from "fs";
import path from "path";
import type { ReactNode } from "react";
import Link from "next/link";
import ArticleCtaLink from "@/components/articles/ArticleCtaLink";
import ArticleLayout from "@/components/articles/ArticleLayout";
import { generatePageMetadata } from "@/lib/metadata";
import { getArticle } from "@/lib/articles";
import { MISORDER_PATTERNS, misorderItems, type MisorderPattern } from "@/lib/commonMisorderKanji";
import { getPracticePrintHref } from "@/lib/practice-print/fragment";
import { ELEMENTARY_GRADES, getElementaryKanji } from "@/lib/practice-print/gradeAllocation";
import { toUnicodeSlug } from "@/lib/slugHelpers";

const slug = "common-misorder-kanji";
const article = getArticle(slug)!;
export const metadata = generatePageMetadata({
  title: article.metaTitle,
  description: article.description,
  path: "/articles/common-misorder-kanji",
  type: "article",
});

const LINK = "text-blue-600 hover:text-blue-800 underline";
const allKanji = misorderItems.map(({ kanji }) => kanji);
const anchorId = (kanji: string) => `kanji-${toUnicodeSlug(kanji)}`;

const gradeGroups = [
  ...ELEMENTARY_GRADES.map((grade) => ({ label: `小学${grade}年`, kanji: new Set(getElementaryKanji(grade)) })),
  { label: "中学校", kanji: null },
];
const gradeLabel = (kanji: string) => gradeGroups.find((group) => !group.kanji || group.kanji.has(kanji))!.label;

function loadStrokeCounts(): Map<string, number> {
  const file = path.join(process.cwd(), "data", "kanji-joyo.json");
  const entries: { kanji: string; strokes: number }[] = JSON.parse(fs.readFileSync(file, "utf-8"));
  return new Map(entries.map(({ kanji, strokes }) => [kanji, strokes]));
}

/** 目次の1行。ページ内リンクだけなので、JavaScript がなくても使える */
function TocRow({ label, kanji, children }: { label: string; kanji: string[]; children?: ReactNode }) {
  return (
    <li>
      <p className="text-sm font-semibold mb-1">{label}</p>
      {/* 100件並ぶため、見た目は親でまとめて指定し、HTMLを小さく保つ */}
      <div className="flex flex-wrap gap-1 *:inline-flex *:items-center *:justify-center *:w-10 *:h-10 *:text-xl *:bg-white *:border *:border-gray-200 *:rounded-lg *:hover:border-blue-400">
        {kanji.map((k) => (
          <a key={k} href={`#${anchorId(k)}`}>{k}</a>
        ))}
      </div>
      {children}
    </li>
  );
}

export default function CommonMisorderKanjiPage() {
  const strokes = loadStrokeCounts();
  const patterns = Object.keys(MISORDER_PATTERNS) as MisorderPattern[];

  return (
    <ArticleLayout slug={slug} sources={[
      { name: "KanjiVG", url: "https://kanjivg.tagaini.net/", note: "各字のSVGに記録された筆順と照合しています。リンク先の漢字ページも同じデータで描画します。" },
      { name: "大谷俊彦「『学び』のある書写授業の創造」（東京書籍・東書教育賞）", url: "https://ten.tokyo-shoseki.co.jp/contest/tkyoiku/no28/28_jh_p32-41_ooya.pdf", note: "中学1年生への筆順調査と、教科書の指導例" },
      { name: "函館白百合学園中学校 オープン模試 国語（2024年9月実施）", url: "https://www.hakodate-shirayuri.ed.jp/shirayuri/wp-content/themes/official/img/admission-q-jrhigh/jr_hsq2025_op_kokugo.pdf", note: "筆順の問題と解説" },
      { name: "日本漢字能力検定協会 漢検の問題例（2026年度第1回）", url: "https://www.kanken.or.jp/kanken/grades/sample/", note: "5～10級の筆順問題" },
      { name: "日本漢字能力検定協会 漢検チャレンジ「憲」", url: "https://www.kanken.or.jp/kanken/challenge/level01/190602.html" },
      { name: "日本漢字能力検定協会 よくある質問（筆順の採点基準）", url: "https://faq-kanken.dga.jp/faq_detail.html?id=1120011" },
      { name: "国立国語研究所 ことば研究館「書き順」の解説", url: "https://kotoba.ninjal.ac.jp/qa/yokuaru/qa-182/" },
      { name: "文部科学省 小学校学習指導要領（平成29年告示）学年別漢字配当表", url: "https://www.mext.go.jp/content/20230120-mxt_kyoiku02-100002604_01.pdf", note: "学年の表示" },
    ]}>
      <p>「右と左はどちらを先に書く？」「囲みはいつ閉じる？」など、筆順を確認したい50字を選びました。番号は紹介順で、誤答率や出題頻度のランキングではありません。</p>
      <p>ここでは当サイトのアニメーションが示す筆順を説明します。筆順には複数の書き方がある字もあり、ここにない順を一律に誤りとするものではありません。学校の課題では教科書や先生の指導も確認してください。</p>
      <p>まず紙に1回書き、各項目のリンクからアニメーションと比べてみましょう。順が違った部分だけをゆっくり確認して、もう一度書くと、どの画で迷ったかが分かります。</p>

      <nav aria-label="50字の目次" className="bg-gray-50 rounded-lg p-4 space-y-3">
        <details>
          <summary className="cursor-pointer py-1 font-semibold">学年別に探す</summary>
          <ul className="mt-2 space-y-3">
            {gradeGroups.map(({ label }) => {
              const kanji = allKanji.filter((k) => gradeLabel(k) === label);
              return (
                <TocRow key={label} label={`${label}（${kanji.length}字）`} kanji={kanji}>
                  <ArticleCtaLink cta={{ target: "print_grade", place: "toc" }} href={getPracticePrintHref(...kanji)} prefetch={false} className={`${LINK} inline-block text-sm py-1.5`}>
                    {label}の{kanji.length}字をプリントにする
                  </ArticleCtaLink>
                </TocRow>
              );
            })}
          </ul>
        </details>
        <details>
          <summary className="cursor-pointer py-1 font-semibold">迷うところ別に探す</summary>
          <ul className="mt-2 space-y-3">
            {patterns.map((pattern) => (
              <TocRow
                key={pattern}
                label={MISORDER_PATTERNS[pattern]}
                kanji={misorderItems.filter((item) => item.pattern === pattern).map(({ kanji }) => kanji)}
              />
            ))}
          </ul>
        </details>
      </nav>

      <p>
        書いて覚えたいときは、
        <ArticleCtaLink cta={{ target: "print_all", place: "top" }} href={getPracticePrintHref(...allKanji)} prefetch={false} className={LINK}>
          50字まとめて練習プリントを作る
        </ArticleCtaLink>
        （無料・登録不要）。選んだ字は、開いた先で減らせます。
      </p>

      {misorderItems.map(({ kanji, point, explanation, tip }, index) => (
        <section key={kanji} id={anchorId(kanji)} className="scroll-mt-32 border-b border-border py-4">
          <h2 className="text-lg font-bold mb-2">{index + 1}. {kanji}：{point}</h2>
          <p className="text-xs text-muted-foreground mb-2">{gradeLabel(kanji)}・{strokes.get(kanji)}画</p>
          <p>{explanation}</p>
          {tip && <p className="mt-2"><strong>覚え方：</strong>{tip}</p>}
          <Link href={"/kanji/" + toUnicodeSlug(kanji)} prefetch={false} className="inline-block mt-3 text-blue-600 underline">{kanji}の書き順をアニメーションで確認する →</Link>
        </section>
      ))}

      <section className="py-4">
        <h2 className="text-lg font-bold mb-2">50字を復習する</h2>
        <ul className="list-disc list-inside space-y-2 ml-2">
          <li>
            <ArticleCtaLink cta={{ target: "print_all", place: "bottom" }} href={getPracticePrintHref(...allKanji)} prefetch={false} className={LINK}>50字まとめて練習プリントを作る</ArticleCtaLink>
            （A4印刷・PDF保存に対応）
          </li>
          <li>
            <ArticleCtaLink cta={{ target: "quiz_misorder", place: "bottom" }} href="/lists/misorder" prefetch={false} className={LINK}>書き順を間違えやすい漢字クイズで確かめる</ArticleCtaLink>
            （収録している字は、この記事と一部異なります）
          </li>
        </ul>
      </section>

      <section className="py-4">
        <h2 className="text-lg font-bold mb-2">50字の選び方</h2>
        <p>1～20は、この記事で以前から紹介している字です。21～50は、次の資料で筆順の問題や指導例、解説に取り上げられた字から選びました。</p>
        <ul className="list-disc list-inside space-y-2 ml-2 mt-3">
          <li>
            <strong>式・乗・何・馬・性：</strong>63の小学校を卒業した中学1年生240名への調査（2010・2011年）で使われた字です。決められた1画が何画目かを答える設問の正答率は、式44.2%、乗46.7%、何47.5%でした。漢字全体を書けない人の割合ではありません。馬と性は、個別の正答率が示されていません。
          </li>
          <li><strong>皮・長：</strong>同じ論文で、教科書の筆順の指導例として紹介されている字です。</li>
          <li>
            <strong>在・兆・臣・世・博・有・布：</strong>中学校が公開している模試の字です。在は筆順の問題、ほかの6字は解説の例で、入試本番の問題ではありません。
          </li>
          <li>
            <strong>必・上・口・万・病・凸・凹：</strong>国立国語研究所の書き順の解説に出てくる字です。凸と凹には公的に示された筆順がないとされているため、この記事の順は一例です。
          </li>
          <li>
            <strong>女・内・前・緑・旅・望・基・垂・憲：</strong>女から垂までの8字は漢検10～5級（2026年度第1回）の筆順問題、憲は「漢検チャレンジ」に出た字です。今後の出題を示すものではありません。
          </li>
        </ul>
        <p className="mt-3">漢検の筆順問題は、協会が定める筆順で採点されます。受検する人は、協会の『漢検要覧』でも確認してください。</p>
      </section>
    </ArticleLayout>
  );
}
