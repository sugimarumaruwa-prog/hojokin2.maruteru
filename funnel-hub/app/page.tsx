import type { Metadata } from "next";
import Link from "next/link";
import { lps } from "@/lib/lps";
import { funnels } from "@/lib/funnels";
import { brands } from "@/lib/site";

export const metadata: Metadata = { title: "Funnel Hub｜LP・予約・広告シミュレーター", robots: { index: false, follow: false } };

export default function Hub() {
  return (
    <div className="tool-page">
      <header className="tool-header">
        <h1>Funnel Hub</h1>
        <p>広告 → LP → 4ステップ予約 → カレンダー登録 → 週次PDCA。すべての導線とツールの入口です（このページは検索エンジンに表示されません）。</p>
      </header>
      <div className="tool">
        <div className="tool-card">
          <h2 className="tool-h2">ランディングページ</h2>
          <ul className="hub-list">
            {lps.map((l) => (
              <li key={l.slug}>
                <Link href={`/lp/${l.slug}`}>{l.meta.title.split("｜")[0]}</Link>
                <span>{brands[l.brand].name} / /lp/{l.slug}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="tool-card">
          <h2 className="tool-h2">予約フォーム（直接リンク用）</h2>
          <ul className="hub-list">
            {funnels.map((f) => (
              <li key={f.slug}>
                <Link href={`/booking/${f.slug}`}>{f.title}</Link>
                <span>{brands[f.brand].name} / /booking/{f.slug}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="tool-card">
          <h2 className="tool-h2">ツール</h2>
          <ul className="hub-list">
            <li><Link href="/tools/simulator">広告費 逆算シミュレーター</Link><span>目標売上から必要な予約数・広告費を逆算</span></li>
            <li><Link href="/tools/pdca">週次PDCAボード</Link><span>実績入力 → ボトルネック判定 → AI相談プロンプト</span></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
