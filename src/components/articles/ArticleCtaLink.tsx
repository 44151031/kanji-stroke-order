"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { trackArticleCta, type ArticleCta } from "@/lib/analytics";

type ArticleCtaLinkProps = Omit<ComponentProps<typeof Link>, "onClick"> & { cta: ArticleCta };

/** 記事から練習プリントやクイズへ進むリンク。見た目と HTML は通常のリンクと同じで、押した回数だけを数える */
export default function ArticleCtaLink({ cta, ...props }: ArticleCtaLinkProps) {
  return <Link {...props} onClick={() => trackArticleCta(cta)} />;
}
