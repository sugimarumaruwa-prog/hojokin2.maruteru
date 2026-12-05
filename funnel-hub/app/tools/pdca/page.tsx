import type { Metadata } from "next";
import Link from "next/link";
import PdcaBoard from "@/components/PdcaBoard";

export const metadata: Metadata = { title: "週次PDCAボード", robots: { index: false, follow: false } };

export default function PdcaPage() {
  return (
    <div className="tool-page">
      <header className="tool-header">
        <Link href="/">← Funnel Hub</Link>
        <h1>週次PDCAボード</h1>
        <p>毎週月曜15分。先週の数字を入れる → 自動でボトルネックを判定 → AIに相談するプロンプトをコピー → 直すのは1か所だけ。</p>
      </header>
      <PdcaBoard />
    </div>
  );
}
