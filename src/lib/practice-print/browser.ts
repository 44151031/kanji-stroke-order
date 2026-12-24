/**
 * CSS で用紙を横向きにできないブラウザ（Safari と、iPhone・iPad の全ブラウザ）かどうか。
 * 該当する場合は、印刷画面で横向きを選ぶよう案内する（実機確認の結果で方式を決める暫定の対応）。
 */
export function needsManualLandscape(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  if (!/Macintosh/.test(userAgent)) return false;
  return maxTouchPoints > 1 || (/Safari\//.test(userAgent) && !/Chrom(e|ium)\/|Edg\/|Firefox\//.test(userAgent));
}
