"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { markGradeLink } from "@/lib/practice-print/analytics";
import type { Grade } from "@/lib/practice-print/gradeAllocation";

interface GradePrintLinkProps {
  grade: Grade;
  href: string;
  className: string;
  children: ReactNode;
}

/** 学年別ページから練習プリントを開くリンク。押して移動したことを、開いた先での計測に引き継ぐ */
export default function GradePrintLink({ grade, href, className, children }: GradePrintLinkProps) {
  return (
    <Link href={href} prefetch={false} className={className} onNavigate={() => markGradeLink(grade)}>
      {children}
    </Link>
  );
}
