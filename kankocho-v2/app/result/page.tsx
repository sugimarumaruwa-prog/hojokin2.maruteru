"use client";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { resultTypes, getResultType } from "@/lib/quiz";
import { trackLineClick, trackBookingClick, bookingUrl, LINE_URL } from "@/lib/analytics";

function ScoreMeter({ score }: { score: number }) {
  const [w, setW] = useState(0);
  useEffect(() => { const t = setTimeout(() => setW((score / 28) * 100), 300); return () => clearTimeout(t); }, [score]);
  return (
    <div className="score-meter">
      <div className="score-meter-header"><span>スコア</span><span>{score} / 28点</span></div>
      <div className="score-meter-track"><div className="score-meter-fill" style={{ width: w + "%" }} /></div>
    </div>
  );
}

function LineIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M19.365 9.89c.035-.19.053-.385.053-.58C19.418 5.064 16.099 2 12 2S4.582 5.064 4.582 9.31c0 3.718 2.948 6.818 6.84 7.498.266.057.628.176.72.403.082.208.054.534.026.744l-.117.7c-.036.207-.164.812.713.443 2.65-1.115 7.6-4.479 7.601-8.208z" fill="white" />
    </svg>
  );
}

function ResultContent() {
  const router = useRouter();
  const params = useSearchParams();
  const typeId = params.get("type") ?? "C";
  const score = Number(params.get("score") ?? 7);
  const result = resultTypes.find((r) => r.id === typeId) ?? getResultType(score);

  function handleLine() {
    trackLineClick(result.id);
    window.open(LINE_URL, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <span className="site-logo">マールテル合同会社</span>
        <span className="site-badge">診断結果</span>
      </header>

      <section className="result-hero">
        <p className="result-tier">DIAGNOSIS RESULT</p>
        <h1 className="result-label">{result.label}</h1>
        <p className="result-subtitle">{result.subtitle}</p>
        <div className="result-score-badge">
          <span>採択可能性スコア</span>
          <span className="result-score-num" style={{ color: result.scoreColor }}>{score}点</span>
          <span style={{ fontSize: 11, color: "var(--gray-300)" }}>/ 28</span>
        </div>
        <ScoreMeter score={score} />
      </section>

      <div className="main-content">
        <div className="result-section">
          <p className="result-section-title">診断サマリー</p>
          <p className="result-desc">{result.description}</p>
        </div>

        <div className="result-section">
          <p className="result-section-title">注目ポイント</p>
          <ul className="result-list">{result.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>

        <div className="result-section">
          <p className="result-section-title">今すぐやること</p>
          <ul className="result-list">
            {result.actions.map((a, i) => (
              <li key={a}>
                <strong style={{ color: "var(--gold)", marginRight: 4, flexShrink: 0 }}>{i + 1}.</strong>{a}
              </li>
            ))}
          </ul>
        </div>

        <div className="line-cta-block">
          <p className="line-cta-title">無料でプロに相談する</p>
          <p className="line-cta-desc">「{result.label}」と診断されました。<br />LINEで補助金申請のプロが個別にアドバイス。</p>
          <button className="btn-line" onClick={handleLine}><LineIcon />LINEで無料相談する</button>
          <p className="line-cta-notes">※ 返信まで通常1営業日以内 ｜ 無理な営業は一切ありません</p>
          {bookingUrl(result.id) && (
            <a
              className="btn-primary"
              style={{ marginTop: 16, position: "relative" }}
              href={bookingUrl(result.id)}
              onClick={() => trackBookingClick(result.id)}
            >
              日程を選んで相談を予約する →
            </a>
          )}
        </div>

        <div style={{ textAlign: "center", marginTop: 24, display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
          <button className="btn-ghost" onClick={() => router.push("/quiz")}>もう一度診断する</button>
          <button className="btn-ghost" onClick={() => router.push("/")}>トップに戻る</button>
        </div>

        <div className="result-section" style={{ marginTop: 16 }}>
          <p className="result-section-title" style={{ fontSize: 11 }}>診断タイプ一覧</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {resultTypes.map((r) => (
              <div key={r.id} style={{
                display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 8,
                background: r.id === result.id ? "var(--gold-pale)" : "var(--gray-100)",
                border: r.id === result.id ? "1.5px solid var(--gold)" : "1.5px solid transparent",
              }}>
                <span style={{ fontFamily: "'Noto Serif JP', serif", fontWeight: 700, fontSize: 18, color: r.scoreColor, minWidth: 28 }}>{r.id}</span>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 700 }}>{r.label}</p>
                  <p style={{ fontSize: 11, color: "var(--gray-500)" }}>{r.subtitle}</p>
                </div>
                {r.id === result.id && <span style={{ marginLeft: "auto", fontSize: 10, background: "var(--gold)", color: "#fff", padding: "2px 8px", borderRadius: 20, fontWeight: 700 }}>あなた</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <footer className="site-footer" style={{ marginTop: 40 }}>
        <p>© 2025 マールテル合同会社<br />大阪市天王寺区玉造 | 観光庁補助金コンサルティング</p>
      </footer>
    </div>
  );
}

export default function ResultPage() {
  return (
    <Suspense fallback={
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p className="loading-text">結果を集計中...</p>
      </div>
    }>
      <ResultContent />
    </Suspense>
  );
}
