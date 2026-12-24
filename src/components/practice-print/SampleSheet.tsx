import type { Glyph } from "@/lib/practice-print/glyph";
import { paginate } from "@/lib/practice-print/layout";
import type { PrintSettings } from "@/lib/practice-print/types";
import PrintSheet from "./PrintSheet";
import styles from "./practice-print.module.css";

interface SampleSheetProps {
  sample: readonly Pick<Glyph, "data" | "placement">[];
  settings: PrintSettings;
}

/**
 * 漢字を選ぶ前に見せる完成見本。設定の変更も反映する。
 * 選んだ漢字・枚数・印刷の対象には含めない（data-screen-only で印刷時は消える）。
 */
export default function SampleSheet({ sample, settings }: SampleSheetProps) {
  const glyphs = new Map(sample.map((glyph) => [glyph.data.kanji, glyph]));
  const [page] = paginate([...glyphs.keys()], settings);
  return (
    <figure data-screen-only data-sample className={styles.sample}>
      <figcaption>
        <strong>見本</strong>
        <span>漢字を選ぶと、ここが実際のプリントに変わります。</span>
      </figcaption>
      <div aria-hidden="true" className={styles.samplePaper}>
        <PrintSheet page={page} settings={settings} glyphs={glyphs} pageNumber={1} totalPages={1} />
      </div>
    </figure>
  );
}
