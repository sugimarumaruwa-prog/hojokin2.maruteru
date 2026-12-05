"use client";
import { useEffect, useMemo, useState } from "react";
import { buildAiPrompt, diagnose, type ChannelActual, type Targets } from "@/lib/pdca";

interface WeekEntry {
  week: string;
  business: string;
  targets: Targets;
  rows: ChannelActual[];
  memo: string;
  savedAt: string;
}

const STORAGE_KEY = "fh_pdca_history_v1";

function isoWeekLabel(d = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

const emptyRow = (name: string, kind: ChannelActual["kind"]): ChannelActual => ({
  name, kind, impressions: 0, clicks: 0, cost: 0, leads: 0, consults: 0, contracts: 0, revenue: 0, frequency: kind === "social" ? 0 : undefined,
});

const BUSINESSES: Record<string, { targets: Targets; rows: ChannelActual[] }> = {
  "海丸海事代理士事務所": {
    targets: { ctrSearch: 5, ctrSocial: 1.0, cvr: 4, cpa: 6000, showRate: 90, closeRate: 60 },
    rows: [emptyRow("リスティング広告", "search"), emptyRow("Meta広告", "social"), emptyRow("チラシ", "flyer")],
  },
  "マールテル合同会社": {
    targets: { ctrSearch: 4, ctrSocial: 0.9, cvr: 2.5, cpa: 25000, showRate: 85, closeRate: 30 },
    rows: [emptyRow("Meta広告（漫画）", "social"), emptyRow("リスティング広告", "search"), emptyRow("紹介・セミナー", "event")],
  },
  "AI集客実装スクール": {
    targets: { ctrSearch: 4, ctrSocial: 1.2, cvr: 4, cpa: 8000, showRate: 80, closeRate: 25 },
    rows: [emptyRow("Meta広告（リール）", "social"), emptyRow("体験会", "event")],
  },
};

const FIELDS: { key: keyof ChannelActual; label: string }[] = [
  { key: "impressions", label: "表示回数（チラシは配布枚数）" },
  { key: "clicks", label: "クリック" },
  { key: "cost", label: "費用(円)" },
  { key: "leads", label: "予約" },
  { key: "consults", label: "相談実施" },
  { key: "contracts", label: "成約" },
  { key: "revenue", label: "売上(円)" },
];

const BADGE: Record<string, string> = {
  data: "判断保留", volume: "配信量", ctr: "広告(CTR)", cvr: "LP・フォーム", cost: "単価", show: "実施率", close: "成約率", fatigue: "飽き", none: "好調",
};

export default function PdcaBoard() {
  const [business, setBusiness] = useState("海丸海事代理士事務所");
  const [week, setWeek] = useState(isoWeekLabel());
  const [targets, setTargets] = useState<Targets>(BUSINESSES[business].targets);
  const [rows, setRows] = useState<ChannelActual[]>(BUSINESSES[business].rows);
  const [memo, setMemo] = useState("");
  const [history, setHistory] = useState<WeekEntry[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setHistory(JSON.parse(raw) as WeekEntry[]);
    } catch {
      /* ignore */
    }
  }, []);

  const results = useMemo(() => rows.map((r) => ({ actual: r, diagnosis: diagnose(r, targets) })), [rows, targets]);
  const totals = useMemo(() => {
    const t = rows.reduce(
      (s, r) => ({ cost: s.cost + r.cost, leads: s.leads + r.leads, contracts: s.contracts + r.contracts, revenue: s.revenue + r.revenue }),
      { cost: 0, leads: 0, contracts: 0, revenue: 0 },
    );
    return { ...t, cpa: t.leads ? t.cost / t.leads : null, roas: t.cost ? t.revenue / t.cost : null };
  }, [rows]);

  function switchBusiness(b: string) {
    setBusiness(b);
    setTargets(BUSINESSES[b].targets);
    setRows(BUSINESSES[b].rows.map((r) => ({ ...r })));
  }
  function setRow(i: number, patch: Partial<ChannelActual>) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }
  function save() {
    const entry: WeekEntry = { week, business, targets, rows, memo, savedAt: new Date().toISOString() };
    const next = [entry, ...history.filter((h) => !(h.week === week && h.business === business))].slice(0, 104);
    setHistory(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setCopied("saved");
    setTimeout(() => setCopied(null), 2000);
  }
  function load(h: WeekEntry) {
    setBusiness(h.business);
    setWeek(h.week);
    setTargets(h.targets);
    setRows(h.rows);
    setMemo(h.memo);
  }
  async function copy(kind: "prompt" | "md") {
    const text =
      kind === "prompt"
        ? buildAiPrompt({ business, week, rows: results, targets, memo })
        : [
            `## ${week} ${business} 週次レポート`,
            "",
            `広告費 ${totals.cost.toLocaleString()}円 / 予約 ${totals.leads}件 / 成約 ${totals.contracts}件 / 売上 ${totals.revenue.toLocaleString()}円 / CPA ${totals.cpa ? Math.round(totals.cpa).toLocaleString() + "円" : "-"}`,
            "",
            ...results.map((r) => `- **${r.actual.name}**：${r.diagnosis.headline}\n  - 次の一手：${r.diagnosis.actions[0]}`),
            "",
            `メモ：${memo || "-"}`,
          ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="tool">
      <div className="tool-card">
        <h2 className="tool-h2">1. 今週の基本情報</h2>
        <div className="tool-presets">
          {Object.keys(BUSINESSES).map((b) => (
            <button key={b} type="button" className={`tool-chip${business === b ? " is-active" : ""}`} onClick={() => switchBusiness(b)}>
              {b}
            </button>
          ))}
        </div>
        <div className="tool-grid">
          <label>週<input className="tool-input" value={week} onChange={(e) => setWeek(e.target.value)} /></label>
          <label>目標CTR 検索広告(%)<input className="tool-input" type="number" step={0.1} value={targets.ctrSearch} onChange={(e) => setTargets({ ...targets, ctrSearch: Number(e.target.value) })} /></label>
          <label>目標CTR SNS広告(%)<input className="tool-input" type="number" step={0.1} value={targets.ctrSocial} onChange={(e) => setTargets({ ...targets, ctrSocial: Number(e.target.value) })} /></label>
          <label>目標 予約率(%)<input className="tool-input" type="number" step={0.1} value={targets.cvr} onChange={(e) => setTargets({ ...targets, cvr: Number(e.target.value) })} /></label>
          <label>目標CPA(円)<input className="tool-input" type="number" step={500} value={targets.cpa} onChange={(e) => setTargets({ ...targets, cpa: Number(e.target.value) })} /></label>
          <label>目標 実施率(%)<input className="tool-input" type="number" value={targets.showRate} onChange={(e) => setTargets({ ...targets, showRate: Number(e.target.value) })} /></label>
          <label>目標 成約率(%)<input className="tool-input" type="number" value={targets.closeRate} onChange={(e) => setTargets({ ...targets, closeRate: Number(e.target.value) })} /></label>
        </div>
      </div>

      <div className="tool-card">
        <h2 className="tool-h2">2. チャネル別の実績（広告管理画面・予約シートから転記）</h2>
        {rows.map((r, i) => (
          <div className="tool-channel" key={i}>
            <div className="tool-channel-head">
              <input className="tool-input tool-input--name" value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} />
              <span className={`tool-badge tool-badge--${results[i].diagnosis.bottleneck}`}>{BADGE[results[i].diagnosis.bottleneck]}</span>
              <button type="button" className="tool-remove" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="削除">×</button>
            </div>
            <div className="tool-grid tool-grid--tight">
              {FIELDS.map((f) => (
                <label key={f.key}>
                  {f.label}
                  <input className="tool-input" type="number" value={(r[f.key] as number) ?? 0} onChange={(e) => setRow(i, { [f.key]: Number(e.target.value) })} />
                </label>
              ))}
              {r.kind === "social" && (
                <label>
                  フリークエンシー
                  <input className="tool-input" type="number" step={0.1} value={r.frequency ?? 0} onChange={(e) => setRow(i, { frequency: Number(e.target.value) })} />
                </label>
              )}
            </div>
            <div className="tool-diagnosis">
              <p className="tool-diagnosis-head">{results[i].diagnosis.headline}</p>
              <ol>
                {results[i].diagnosis.actions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ol>
            </div>
          </div>
        ))}
        <div className="tool-add">
          <button type="button" className="tool-chip" onClick={() => setRows([...rows, emptyRow("リスティング広告", "search")])}>＋検索広告</button>
          <button type="button" className="tool-chip" onClick={() => setRows([...rows, emptyRow("Meta広告", "social")])}>＋SNS広告</button>
          <button type="button" className="tool-chip" onClick={() => setRows([...rows, emptyRow("チラシ", "flyer")])}>＋チラシ</button>
          <button type="button" className="tool-chip" onClick={() => setRows([...rows, emptyRow("プレスリリース", "pr")])}>＋PR</button>
        </div>
      </div>

      <div className="tool-card">
        <h2 className="tool-h2">3. まとめとAIへの相談</h2>
        <div className="tool-kpis">
          <div><span>広告費</span><strong>{totals.cost.toLocaleString()}円</strong></div>
          <div><span>予約</span><strong>{totals.leads}件</strong></div>
          <div><span>成約</span><strong>{totals.contracts}件</strong></div>
          <div><span>CPA</span><strong>{totals.cpa ? `${Math.round(totals.cpa).toLocaleString()}円` : "-"}</strong></div>
          <div><span>ROAS</span><strong>{totals.roas ? `${totals.roas.toFixed(1)}倍` : "-"}</strong></div>
        </div>
        <label className="tool-memo">
          今週やったこと・気づき（AIへの相談に含まれます）
          <textarea className="tool-input" rows={3} value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="例：Meta広告の画像を漫画版に差し替え。LPの見出しを「船の免許、期限切れていませんか？」に変更。" />
        </label>
        <div className="tool-actions">
          <button type="button" className="cta" onClick={() => copy("prompt")}>{copied === "prompt" ? "コピーしました" : "AIに相談するプロンプトをコピー"}</button>
          <button type="button" className="cta cta--outline" onClick={() => copy("md")}>{copied === "md" ? "コピーしました" : "週次レポートをコピー"}</button>
          <button type="button" className="cta cta--outline" onClick={save}>{copied === "saved" ? "保存しました" : "この週を保存（この端末）"}</button>
        </div>
      </div>

      {history.length > 0 && (
        <div className="tool-card">
          <h2 className="tool-h2">保存した週</h2>
          <div className="tool-table-wrap">
            <table className="tool-table">
              <thead><tr><th>週</th><th>事業</th><th>広告費</th><th>予約</th><th>成約</th><th>売上</th><th></th></tr></thead>
              <tbody>
                {history.map((h) => {
                  const s = h.rows.reduce((a, r) => ({ cost: a.cost + r.cost, leads: a.leads + r.leads, contracts: a.contracts + r.contracts, revenue: a.revenue + r.revenue }), { cost: 0, leads: 0, contracts: 0, revenue: 0 });
                  return (
                    <tr key={h.week + h.business}>
                      <td>{h.week}</td><td>{h.business}</td><td>{s.cost.toLocaleString()}</td><td>{s.leads}</td><td>{s.contracts}</td><td>{s.revenue.toLocaleString()}</td>
                      <td><button type="button" className="tool-chip" onClick={() => load(h)}>開く</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
