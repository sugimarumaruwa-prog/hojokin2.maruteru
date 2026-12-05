import type { Metadata } from "next";
import Link from "next/link";
import Simulator from "@/components/Simulator";

export const metadata: Metadata = { title: "広告費 逆算シミュレーター", robots: { index: false, follow: false } };

export default function SimulatorPage() {
  return (
    <div className="tool-page">
      <header className="tool-header">
        <Link href="/">← Funnel Hub</Link>
        <h1>広告費 逆算シミュレーター</h1>
        <p>目標売上 → 成約 → 相談 → 予約 → クリック → 表示回数 → 広告費 を、チャネルごとに逆算します。数字はすべて仮説。毎週の実績で上書きしてください。</p>
      </header>
      <Simulator />
    </div>
  );
}
