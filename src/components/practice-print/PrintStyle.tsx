import { PAPER } from "@/lib/practice-print/layout";
import type { Orientation } from "@/lib/practice-print/types";

/**
 * 印刷専用の CSS。この部品が画面にある間だけ有効で、別のページへ移動すると消える。
 * 念のため、対象もプリント作成ページを含む body に限る。
 */
export default function PrintStyle({ orientation }: { orientation: Orientation }) {
  const { width, height } = PAPER[orientation];
  const body = "body:has([data-practice-print])";
  return (
    <style>{`
@page{size:A4 ${orientation};margin:0}
@media print{
${body}{background:#fff!important;min-height:0!important}
${body}>header,${body}>footer,${body} [data-screen-only]{display:none!important}
${body}>main{max-width:none!important;margin:0!important;padding:0!important}
${body} [data-sheet]{width:${width}mm!important;height:${height - 0.1}mm!important}
}
`}</style>
  );
}
