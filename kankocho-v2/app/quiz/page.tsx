"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { questions, calcScore, getResultType, type QuestionId, type Answer } from "@/lib/quiz";
import { trackQuizAnswer, trackQuizComplete } from "@/lib/analytics";

export default function QuizPage() {
  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [selected, setSelected] = useState<Answer | null>(null);
  const [fading, setFading] = useState(false);

  const q = questions[current];
  const total = questions.length;
  const isLast = current === total - 1;

  useEffect(() => {
    setSelected(answers[q.id] ?? null);
  }, [current, answers, q.id]);

  function handleNext() {
    if (!selected || fading) return;
    const newAnswers = { ...answers, [q.id]: selected };
    setAnswers(newAnswers);
    trackQuizAnswer(q.id, selected);

    if (isLast) {
      const fullAnswers = newAnswers as Record<QuestionId, Answer>;
      const score = calcScore(fullAnswers);
      const result = getResultType(score);
      trackQuizComplete(result.id, score);
      router.push("/result?type=" + result.id + "&score=" + score);
      return;
    }
    setFading(true);
    setTimeout(() => { setCurrent((c) => c + 1); setFading(false); }, 200);
  }

  function handleBack() {
    if (current === 0) { router.push("/"); return; }
    setFading(true);
    setTimeout(() => { setCurrent((c) => c - 1); setFading(false); }, 200);
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <span className="site-logo">マールテル合同会社</span>
        <span className="site-badge">採択可能性診断</span>
      </header>

      <div className="progress-wrap">
        <div className="progress-label">
          <span>質問 {current + 1} / {total}</span>
          <span>{Math.round((current / total) * 100)}%</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${(current / total) * 100}%` }} />
        </div>
      </div>

      <div className="main-content">
        <div className="quiz-card" style={{ opacity: fading ? 0 : 1, transition: "opacity 0.2s" }}>
          <div className="quiz-card-header">
            <span className="quiz-category-badge">{q.category}</span>
            <span className="quiz-num">Q{q.id}</span>
          </div>
          <div className="quiz-card-body">
            <p className="quiz-question">{q.text}</p>
            <div className="options-list">
              {q.options.map((opt) => (
                <button
                  key={opt.value}
                  className={"option-btn" + (selected === opt.value ? " selected" : "")}
                  onClick={() => setSelected(opt.value)}
                >
                  <span className="option-letter">{opt.value}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="quiz-nav">
            <button className="btn-ghost" onClick={handleBack}>← 戻る</button>
            <button className="btn-primary" onClick={handleNext} disabled={!selected} style={{ padding: "12px 28px", fontSize: 14 }}>
              {isLast ? "結果を見る" : "次へ →"}
            </button>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 20 }}>
          {questions.map((_, i) => (
            <div key={i} style={{
              width: i === current ? 20 : 8, height: 8, borderRadius: 4,
              background: i < current ? "var(--gold)" : i === current ? "var(--gold-light)" : "var(--gray-300)",
              transition: "all 0.3s ease",
            }} />
          ))}
        </div>
      </div>

      <footer className="site-footer" style={{ marginTop: "auto" }}>
        <p>© 2025 マールテル合同会社</p>
      </footer>
    </div>
  );
}
