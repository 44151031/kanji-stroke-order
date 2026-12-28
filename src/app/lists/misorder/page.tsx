import { Metadata } from "next";
import { generatePageMetadata } from "@/lib/metadata";
import { misorderItems } from "@/lib/commonMisorderKanji";
import MisorderKanjiClient from "@/components/lists/MisorderKanjiClient";

export const metadata: Metadata = generatePageMetadata({
  path: "/lists/misorder",
});

export default function MisorderKanjiPage() {
  return (
    <main className="flex flex-col items-center gap-8 w-full max-w-4xl mx-auto">
      {/* 記事の解説文は大きいので、クイズで使う字と注意点だけを渡す */}
      <MisorderKanjiClient articleItems={misorderItems.map(({ kanji, point }) => ({ kanji, point }))} />
    </main>
  );
}
