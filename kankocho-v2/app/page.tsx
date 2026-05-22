"use client";
import { useRouter } from "next/navigation";
import { trackQuizStart } from "@/lib/analytics";

export default function HomePage() {
  const router = useRouter();

  function handleStart() {
    trackQuizStart();
    router.push("/quiz");
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <span className="site-logo">マールテル合同会社</span>
        <span className="site-badge">補助金コンサルティング</span>
      </header>

      <section className="hero">
        <p className="hero-eyebrow">FREE DIAGNOSIS — 無料診断</p>
        <h1 className="hero-title">
          観光庁補助金、<br />
          <em>あなたの事業は採択されますか？</em>
        </h1>
        <p className="hero-desc">
          7つの質問に答えるだけで、採択可能性を4段階で診断。
          弱点と対策を明確にして、申請準備を最短でスタート。
        </p>
        <div className="hero-stats">
          <div className="stat-item">
            <div className="stat-num">7</div>
            <div className="stat-label">質問数</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">2分</div>
            <div className="stat-label">所要時間</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">無料</div>
            <div className="stat-label">費用</div>
          </div>
        </div>
        <button className="btn-primary" onClick={handleStart}>
          診断スタート →
        </button>
      </section>

      <div className="main-content">
        <div style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 14 }}>
          {[
            { icon: "🏆", title: "4タイプで採択可能性を判定", body: "S（採択最有力）〜C（準備段階）の4段階で現状を可視化。" },
            { icon: "📋", title: "具体的なアクションプランを提示", body: "タイプ別に「今すぐやること」を3点で提示。申請準備の優先順位が明確に。" },
            { icon: "💬", title: "LINEで専門家に相談", body: "診断後はLINEから無料相談。補助金申請の実績ある行政書士が対応。" },
          ].map((card) => (
            <div key={card.title} style={{ background: "#fff", border: "1px solid rgba(13,31,60,0.08)", borderRadius: 12, padding: "16px 18px", display: "flex", gap: 14, alignItems: "flex-start", boxShadow: "0 2px 12px rgba(13,31,60,0.06)" }}>
              <span style={{ fontSize: 24, lineHeight: 1, flexShrink: 0 }}>{card.icon}</span>
              <div>
                <p style={{ fontFamily: "'Noto Serif JP', serif", fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{card.title}</p>
                <p style={{ fontSize: 13, color: "#5A5550", lineHeight: 1.7 }}>{card.body}</p>
              </div>
            </div>
          ))}
        </div>
        <div style={{ textAlign: "center", marginTop: 32 }}>
          <button className="btn-primary" onClick={handleStart}>今すぐ診断する（無料）</button>
          <p style={{ fontSize: 11, color: "#999", marginTop: 10 }}>※ 個人情報の入力は不要です</p>
        </div>
      </div>

      <footer className="site-footer" style={{ marginTop: 48 }}>
        <p>© 2025 マールテル合同会社<br />大阪市天王寺区玉造 | 行政書士提携事務所</p>
      </footer>
    </div>
  );
}
