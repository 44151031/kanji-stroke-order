import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import Breadcrumb from "@/components/common/Breadcrumb";
import PracticePrintClient from "@/components/practice-print/PracticePrintClient";
import styles from "@/components/practice-print/practice-print.module.css";
import { siteMeta } from "@/lib/metadata";
import { createGlyph } from "@/lib/practice-print/glyph";
import { ALLOCATION_SOURCE } from "@/lib/practice-print/gradeAllocation";
import { parseKanjiVg, toKanjiVgCode } from "@/lib/practice-print/parseKanjiVg";
import { MAX_KANJI } from "@/lib/practice-print/types";

const TITLE = "漢字練習プリント無料作成｜書き順付き・A4印刷対応";
const DESCRIPTION =
  "練習したい漢字を入力するか、学年から選ぶだけで、書き順・お手本・なぞり書き付きの漢字練習プリントを無料で作成できます。常用漢字2,136字に対応。登録不要で、A4印刷やPDF保存ができます。";
const URL = `${siteMeta.url}/practice-print`;
const IMAGE = `${siteMeta.url}${siteMeta.image}`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    siteName: siteMeta.siteName,
    type: "website",
    images: [{ url: IMAGE, width: siteMeta.imageWidth, height: siteMeta.imageHeight, alt: TITLE }],
  },
  twitter: {
    card: siteMeta.twitterCard,
    title: TITLE,
    description: DESCRIPTION,
    images: [IMAGE],
    creator: siteMeta.twitterCreator,
  },
  // robots は指定せず、サイト共通の index, follow を使う
};

function loadJoyoKanji(): string {
  const file = path.join(process.cwd(), "data", "kanji-joyo.json");
  const entries: { kanji: string }[] = JSON.parse(fs.readFileSync(file, "utf-8"));
  return entries.map(({ kanji }) => kanji).join("");
}

/** 漢字を選ぶ前の見本。ビルド時に既存の SVG から作り、ページに含める */
function loadSample() {
  return [..."口山森"].map((kanji) => {
    const file = path.join(process.cwd(), "public", "kanjivg", `${toKanjiVgCode(kanji)}.svg`);
    const { data, placement } = createGlyph(parseKanjiVg(fs.readFileSync(file, "utf-8"), kanji));
    return { data, placement };
  });
}

export default function PracticePrintPage() {
  return (
    <div data-practice-print className={styles.page}>
      <div data-screen-only>
        <Breadcrumb items={[{ label: "トップ", href: "/" }, { label: "漢字練習プリント作成" }]} />
        <header className={styles.intro}>
          <h1>漢字練習プリント無料作成｜書き順付き・A4印刷対応</h1>
          <ul aria-label="特長">
            <li>無料</li>
            <li>登録不要</li>
            <li>書き順付き</li>
          </ul>
          <p>漢字を選ぶだけで、すぐに印刷できる練習プリントができます。</p>
        </header>
      </div>

      <PracticePrintClient joyo={loadJoyoKanji()} sample={loadSample()} />

      <div data-screen-only className={styles.help}>
        <section>
          <h2>使い方</h2>
          <ol>
            <li>練習する漢字を入力するか、学年の一覧から選びます。</li>
            <li>用紙の向きやマスの数を選びます。そのままでも印刷できます。</li>
            <li>「印刷する」を押します。PDFにするときは、印刷画面の送信先で「PDFに保存」を選びます。</li>
          </ol>
          <p>
            印刷画面では、用紙サイズをA4、倍率を100%にしてください。1行目にお手本・書き順・なぞり書き、残りのマスに自分で書く欄が並びます。
          </p>
        </section>
        <section>
          <h2>使える漢字</h2>
          <p>
            常用漢字2136字に対応し、一度に{MAX_KANJI}字まで選べます。学年は
            <a href={ALLOCATION_SOURCE.url} target="_blank" rel="noopener noreferrer">
              {ALLOCATION_SOURCE.name}
            </a>
            に基づきます。書き順には複数の書き方が認められている字があります。
          </p>
        </section>
        <section>
          <h2>データの出典</h2>
          <p>
            書き順データは
            <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noopener noreferrer">
              KanjiVG
            </a>
            （© Ulrich Apel）を
            <a href="https://creativecommons.org/licenses/by-sa/3.0/deed.ja" target="_blank" rel="noopener noreferrer">
              CC BY-SA 3.0
            </a>
            のもとで利用し、色付けと番号の大きさ・位置の調整をしています。プリントを配るときは、下部の出典表示を残してください。
          </p>
          <p>入力した文字とタイトルは保存しません。選んだ漢字の書き順データは、このサイトから読み込みます。</p>
        </section>
      </div>
    </div>
  );
}
