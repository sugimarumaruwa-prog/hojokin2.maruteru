"use client";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Funnel, StepField } from "@/lib/funnels";
import type { Brand } from "@/lib/site";
import { formatJstTime, formatSlotLabel, groupSlotsByDay, type Slot } from "@/lib/slots";
import { fbqTrack, gtagEvent, readAttribution } from "@/lib/analytics";

type Answers = Record<string, string>;

function googleCalendarUrl(slot: Slot, title: string, details: string) {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const p = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${fmt(slot.start)}/${fmt(slot.end)}`, details });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

function isStepComplete(fields: StepField[], answers: Answers): boolean {
  return fields.every((f) => {
    const v = (answers[f.name] ?? "").trim();
    if (f.type === "choice") return v !== "";
    if (f.required && !v) return false;
    if (v && f.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (v && f.type === "tel") return /^[0-9０-９+\-‐ー() ]{10,16}$/.test(v);
    return true;
  });
}

export default function BookingFlow({
  funnel,
  brand,
  initialTopic,
  lp,
}: {
  funnel: Funnel;
  brand: Brand;
  initialTopic?: string;
  lp?: string;
}) {
  const firstField = funnel.steps[0].fields[0];
  const preselected =
    initialTopic && firstField.type === "choice" && firstField.options.some((o) => o.value === initialTopic) ? initialTopic : undefined;

  const [step, setStep] = useState(preselected ? 1 : 0);
  const [answers, setAnswers] = useState<Answers>(preselected ? { [firstField.name]: preselected } : {});
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [mode, setMode] = useState<"live" | "demo" | "disabled" | null>(null);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ slotLabel: string; mode: string } | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const totalSteps = funnel.steps.length + 1;
  const isSchedule = step === funnel.steps.length;
  const days = useMemo(() => groupSlotsByDay(slots ?? []), [slots]);
  const activeDay = days.find((d) => d.key === dayKey) ?? days[0];

  const style = {
    "--primary": brand.theme.primary,
    "--accent": brand.theme.accent,
    "--accent-dark": brand.theme.accentDark,
    "--soft": brand.theme.soft,
  } as CSSProperties;

  async function loadSlots() {
    setSlotError(null);
    try {
      const res = await fetch(`/api/slots?funnel=${funnel.slug}`, { cache: "no-store" });
      const data = (await res.json()) as { ok: boolean; mode: "live" | "demo" | "disabled"; slots: Slot[] };
      if (!data.ok) throw new Error();
      setMode(data.mode);
      setSlots(data.slots);
    } catch {
      setSlotError("空き枠の読み込みに失敗しました。再読み込みしてください。");
    }
  }

  // 日程ステップに入る前に先読みしておく
  useEffect(() => {
    if (step >= funnel.steps.length - 1 && slots === null) void loadSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step, done]);

  function setAnswer(name: string, value: string) {
    setAnswers((a) => ({ ...a, [name]: value }));
  }

  function next() {
    const fields = funnel.steps[step]?.fields ?? [];
    if (!isStepComplete(fields, answers)) return;
    if (step === 0) gtagEvent("form_start", { funnel: funnel.slug, topic: answers[firstField.name] });
    if (step === funnel.steps.length - 1) {
      // 連絡先まで入力完了 = リード獲得（Meta広告の最適化イベントに使う）
      gtagEvent("generate_lead", { funnel: funnel.slug });
      fbqTrack(brand.metaPixelId, "Lead", { content_name: funnel.slug });
    }
    setStep((s) => s + 1);
  }

  function onChoice(field: StepField, value: string) {
    setAnswer(field.name, value);
    const stepFields = funnel.steps[step].fields;
    // 1問だけのステップはタップで自動的に次へ
    if (stepFields.length === 1) {
      setTimeout(() => {
        if (step === 0) gtagEvent("form_start", { funnel: funnel.slug, topic: value });
        setStep((s) => s + 1);
      }, 180);
    }
  }

  async function submit() {
    if (!selected || submitting) return;
    setSubmitting(true);
    setError(null);
    const attr = readAttribution();
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          funnel: funnel.slug,
          answers,
          slotStart: selected.start,
          slotEnd: selected.end,
          utm: attr?.utm ?? {},
          landing: attr?.landing ?? (lp ? `/lp/${lp}` : ""),
          referrer: attr?.referrer ?? "",
          website: honeypot,
        }),
      });
      const data = (await res.json()) as { ok: boolean; mode?: string; slotLabel?: string; error?: string; message?: string };
      if (!data.ok) {
        setError(data.message ?? "予約に失敗しました。時間をおいてお試しください。");
        if (data.error === "slot_taken") {
          setSelected(null);
          setSlots(null);
          void loadSlots();
        }
        return;
      }
      gtagEvent("booking_complete", { funnel: funnel.slug, method: answers.method });
      fbqTrack(brand.metaPixelId, "Schedule", { content_name: funnel.slug });
      setDone({ slotLabel: data.slotLabel ?? formatSlotLabel(selected), mode: data.mode ?? "live" });
    } catch {
      setError(`通信に失敗しました。お手数ですが ${brand.tel} までお電話ください。`);
    } finally {
      setSubmitting(false);
    }
  }

  if (done && selected) {
    return (
      <div className="bk" style={style}>
        <BookingHeader brand={brand} />
        <main className="bk-main">
          <div className="bk-card bk-done">
            <div className="bk-done-icon">✓</div>
            <h1 className="bk-title">ご予約が完了しました</h1>
            <p className="bk-done-slot">{done.slotLabel}</p>
            <p className="bk-done-label">{funnel.meetingLabel}</p>
            {done.mode === "demo" ? (
              <p className="bk-demo">デモモードのため、カレンダー登録とメール送信は行われていません。</p>
            ) : (
              <p className="bk-text">ご入力のメールアドレスに確認メールをお送りしました。届かない場合は迷惑メールフォルダもご確認ください。</p>
            )}
            <p className="bk-text">{funnel.meetingNote}</p>
            <a
              className="cta cta--outline"
              href={googleCalendarUrl(selected, `${brand.name} ${funnel.meetingLabel}`, funnel.meetingNote)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Googleカレンダーに追加
            </a>
            {!brand.lineUrl.includes("XXXX") && (
              <a className="cta cta--line" href={brand.lineUrl} target="_blank" rel="noopener noreferrer">
                LINEで友だち追加（当日の連絡がスムーズに）
              </a>
            )}
            <p className="bk-small">日程の変更・キャンセルは、確認メールへの返信または {brand.tel} までご連絡ください。</p>
          </div>
        </main>
      </div>
    );
  }

  const current = funnel.steps[step];

  return (
    <div className="bk" style={style}>
      <BookingHeader brand={brand} />
      <div className="bk-progress">
        <div className="bk-progress-label">
          <span>{funnel.title}</span>
          <span>
            {step + 1} / {totalSteps}
          </span>
        </div>
        <div className="bk-progress-track">
          <div className="bk-progress-fill" style={{ width: `${((step + 1) / totalSteps) * 100}%` }} />
        </div>
        <ol className="bk-steps">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <li key={i} className={i < step ? "is-done" : i === step ? "is-current" : ""}>
              {i < funnel.steps.length ? ["内容", "状況", "連絡先"][i] ?? `質問${i + 1}` : "日時"}
            </li>
          ))}
        </ol>
      </div>

      <main className="bk-main">
        {!isSchedule && current && (
          <div className="bk-card" key={step}>
            <h1 className="bk-title">{current.title}</h1>
            {current.description && <p className="bk-text">{current.description}</p>}
            {current.fields.map((field) => (
              <div className="bk-field" key={field.name}>
                {(current.fields.length > 1 || field.type !== "choice") && (
                  <label className="bk-label" htmlFor={`f-${field.name}`}>
                    {field.label}
                    {field.type !== "choice" && !field.required && <span className="bk-optional">任意</span>}
                    {(field.type === "choice" || field.required) && <span className="bk-required">必須</span>}
                  </label>
                )}
                {field.type === "choice" ? (
                  <div className="bk-options" role="radiogroup" aria-label={field.label}>
                    {field.options.map((o) => (
                      <button
                        type="button"
                        key={o.value}
                        role="radio"
                        aria-checked={answers[field.name] === o.value}
                        className={`bk-option${answers[field.name] === o.value ? " is-selected" : ""}`}
                        onClick={() => onChoice(field, o.value)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                ) : field.type === "textarea" ? (
                  <textarea
                    id={`f-${field.name}`}
                    className="bk-input"
                    rows={3}
                    placeholder={field.placeholder}
                    value={answers[field.name] ?? ""}
                    onChange={(e) => setAnswer(field.name, e.target.value)}
                  />
                ) : (
                  <input
                    id={`f-${field.name}`}
                    className="bk-input"
                    type={field.type}
                    inputMode={field.type === "tel" ? "tel" : field.type === "email" ? "email" : undefined}
                    autoComplete={field.autoComplete}
                    placeholder={field.placeholder}
                    value={answers[field.name] ?? ""}
                    onChange={(e) => setAnswer(field.name, e.target.value)}
                  />
                )}
              </div>
            ))}
            {step === funnel.steps.length - 1 && (
              <div className="bk-hp" aria-hidden="true">
                <label>
                  ウェブサイト
                  <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                </label>
              </div>
            )}
            <div className="bk-nav">
              <button type="button" className="bk-back" onClick={() => (step === 0 ? history.back() : setStep((s) => s - 1))}>
                ← 戻る
              </button>
              {!(current.fields.length === 1 && current.fields[0].type === "choice") && (
                <button type="button" className="cta" disabled={!isStepComplete(current.fields, answers)} onClick={next}>
                  {step === funnel.steps.length - 1 ? "日時を選ぶ →" : "次へ →"}
                </button>
              )}
            </div>
            {step === funnel.steps.length - 1 && (
              <p className="bk-small">
                ご入力の情報は、ご相談の対応のみに利用します（<a href={`/privacy?brand=${brand.id}`} target="_blank">プライバシーポリシー</a>）。
              </p>
            )}
          </div>
        )}

        {isSchedule && (
          <div className="bk-card">
            <h1 className="bk-title">ご希望の日時を選んでください</h1>
            <p className="bk-text">{funnel.meetingLabel}・表示はすべて日本時間です</p>
            {mode === "demo" && <p className="bk-demo">デモモード：予約は保存されません（BOOKING_GAS_URL 未設定）</p>}
            {slotError && <p className="bk-error">{slotError}</p>}
            {slots === null && !slotError && <p className="bk-text">空き枠を読み込み中…</p>}
            {slots !== null && slots.length === 0 && (
              <p className="bk-error">
                現在オンラインで予約できる枠がありません。お手数ですが {brand.tel} までお電話ください。
              </p>
            )}
            {days.length > 0 && activeDay && (
              <>
                <div className="bk-days" role="tablist">
                  {days.map((d) => (
                    <button
                      type="button"
                      key={d.key}
                      role="tab"
                      aria-selected={d.key === activeDay.key}
                      className={`bk-day${d.key === activeDay.key ? " is-active" : ""}`}
                      onClick={() => setDayKey(d.key)}
                    >
                      <span>{d.label}</span>
                      <small>{d.slots.length}枠</small>
                    </button>
                  ))}
                </div>
                <div className="bk-times">
                  {activeDay.slots.map((s) => (
                    <button
                      type="button"
                      key={s.start}
                      className={`bk-time${selected?.start === s.start ? " is-selected" : ""}`}
                      onClick={() => setSelected(s)}
                    >
                      {formatJstTime(new Date(s.start))}〜{formatJstTime(new Date(s.end))}
                      <small>空き</small>
                    </button>
                  ))}
                </div>
              </>
            )}
            {selected && (
              <div className="bk-confirm">
                <p className="bk-confirm-label">この日時で予約します</p>
                <p className="bk-confirm-slot">{formatSlotLabel(selected)}</p>
              </div>
            )}
            {error && <p className="bk-error">{error}</p>}
            <div className="bk-nav">
              <button type="button" className="bk-back" onClick={() => setStep((s) => s - 1)}>
                ← 戻る
              </button>
              <button type="button" className="cta" disabled={!selected || submitting} onClick={submit}>
                {submitting ? "予約中…" : "この日時で予約する"}
              </button>
            </div>
            {funnel.notice && <p className="bk-small">{funnel.notice}</p>}
          </div>
        )}
      </main>
    </div>
  );
}

function BookingHeader({ brand }: { brand: Brand }) {
  return (
    <header className="bk-header">
      <span className="bk-brand">{brand.name}</span>
      <span className="bk-secure">🔒 SSL暗号化通信</span>
    </header>
  );
}
