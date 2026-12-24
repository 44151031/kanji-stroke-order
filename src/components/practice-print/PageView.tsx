"use client";

import { memo } from "react";
import type { DocumentPage } from "@/lib/practice-print/document";
import type { PrintSettings } from "@/lib/practice-print/types";
import { LargeGuideSheet, StepGuideSheet } from "./GuideSheets";
import PrintSheet, { type GlyphSource } from "./PrintSheet";

interface PageViewProps {
  page: DocumentPage;
  settings: PrintSettings;
  glyphs: GlyphSource;
  pageNumber: number;
  totalPages: number;
  /** 読み込み中のページだけ、データが届くたびに描き直すための値 */
  revision: number;
}

/** 書類の1ページ。種類に合った用紙を描く。 */
export default memo(function PageView({ page, settings, glyphs, pageNumber, totalPages }: PageViewProps) {
  const shared = { settings, glyphs, pageNumber, totalPages };
  switch (page.type) {
    case "sheet":
      return <PrintSheet page={page.page} {...shared} />;
    case "large":
      return <LargeGuideSheet kanji={page.kanji} {...shared} />;
    case "steps":
      return <StepGuideSheet blocks={page.blocks} {...shared} />;
  }
});
