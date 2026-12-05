"use client";
import { useMemo, useState } from "react";
import { presets, simulatePlan, type ChannelInput, type ChannelKind, type PlanInput } from "@/lib/simulator";

const yen = (v: number | null) => (v === null || !Number.isFinite(v) ? "-" : `${Math.round(v).toLocaleString()}円`);
const num = (v: number | null) => (v === null || !Number.isFinite(v) ? "-" : Math.round(v).toLocaleString());

const KIND_LABEL: Record<ChannelKind, string> = {
  search: "検索広告",
  social: "SNS広告",
  flyer: "チラシ",
  pr: "プレスリリース",
  event: "セミナー・紹介",
};

/** チャネル種別ごとに入力する項目 */
const KIND_FIELDS: Record<ChannelKind, { key: keyof ChannelInput; label: string; step?: number }[]> = {
  search: [
    { key: "cpc", label: "クリック単価(円)" },
    { key: "ctr", label: "CTR(%)", step: 0.1 },
    { key: "cvr", label: "予約率(%)", step: 0.1 },
  ],
  social: [
    { key: "cpm", label: "CPM(円)" },
    { key: "ctr", label: "CTR(%)", step: 0.1 },
    { key: "cvr", label: "予約率(%)", step: 0.1 },
  ],
  flyer: [
    { key: "unitCost", label: "1枚の費用(円)" },
    { key: "responseRate", label: "反応率(%)", step: 0.01 },
  ],
  pr: [
    { key: "costPerUnit", label: "1本の費用(円)" },
    { key: "reach", label: "閲覧数/本" },
    { key: "ctr", label: "サイト流入率(%)", step: 0.1 },
    { key: "cvr", label: "予約率(%)", step: 0.1 },
  ],
  event: [
    { key: "costPerUnit", label: "1回の費用(円)" },
    { key: "leadsPerUnit", label: "予約数/回", step: 0.5 },
  ],
};

function NumberInput({ value, onChange, step = 1 }: { value: number | undefined; onChange: (v: number) => void; step?: number }) {
  return (
    <input
      className="tool-input"
      type="number"
      inputMode="decimal"
      step={step}
      value={Number.isFinite(value) ? value : ""}
      onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
    />
  );
}

export default function Simulator() {
  const [presetKey, setPresetKey] = useState<string>("umimaru");
  const [plan, setPlan] = useState<PlanInput>(structuredClone(presets.umimaru.plan));
  const [copied, setCopied] = useState(false);
  const result = useMemo(() => simulatePlan(plan), [plan]);

  function loadPreset(key: string) {
    setPresetKey(key);
    setPlan(structuredClone(presets[key].plan));
  }
  function setField<K extends keyof PlanInput>(k: K, v: PlanInput[K]) {
    setPlan((p) => ({ ...p, [k]: v }));
  }
  function setChannel(i: number, patch: Partial<ChannelInput>) {
    setPlan((p) => ({ ...p, channels: p.channels.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  }
  function addChannel(kind: ChannelKind) {
    const defaults: Record<ChannelKind, Partial<ChannelInput>> = {
      search: { cpc: 250, ctr: 4, cvr: 5 },
      social: { cpm: 1000, ctr: 1, cvr: 3 },
      flyer: { unitCost: 12, responseRate: 0.1 },
      pr: { costPerUnit: 33000, reach: 2000, ctr: 2, cvr: 5 },
      event: { costPerUnit: 10000, leadsPerUnit: 2 },
    };
    setPlan((p) => ({
      ...p,
      channels: [...p.channels, { id: `${kind}-${Date.now()}`, name: KIND_LABEL[kind], kind, share: 0, ...defaults[kind] }],
    }));
  }
  function removeChannel(i: number) {
    setPlan((p) => ({ ...p, channels: p.channels.filter((_, j) => j !== i) }));
  }

  async function copyMarkdown() {
    const md = [
      `# 集客計画（${presets[presetKey]?.label ?? "カスタム"}）`,
      "",
      `- 目標売上: ${yen(plan.targetRevenue)} / 平均単価: ${yen(plan.avgOrderValue)}`,
      `- 必要な成約: ${result.contracts}件 ← 相談実施: ${result.consults}件（成約率${plan.closeRate}%） ← 予約: ${result.leads}件（実施率${plan.showRate}%）`,
      `- 広告費合計: ${yen(result.totalCost)} / 平均CPA: ${yen(result.cpa)} / 損益分岐CPA: ${yen(result.breakEvenCpa)} / ROAS: ${result.roas ? result.roas.toFixed(1) + "倍" : "-"}`,
      "",
      "| チャネル | 予約 | クリック | 表示・配布 | 費用 | CPA |",
      "|---|---|---|---|---|---|",
      ...result.channels.map((c) => `| ${c.name} | ${c.leads.toFixed(1)} | ${num(c.clicks)} | ${num(c.impressions)}${c.unitLabel ? `（${c.units}${c.unitLabel}）` : ""} | ${yen(c.cost)} | ${yen(c.cpa)} |`),
      "",
      ...result.warnings.map((w) => `> ⚠ ${w}`),
    ].join("\n");
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="tool">
      <div className="tool-card">
        <h2 className="tool-h2">1. 目標と前提</h2>
        <div className="tool-presets">
          {Object.entries(presets).map(([k, p]) => (
            <button key={k} type="button" className={`tool-chip${presetKey === k ? " is-active" : ""}`} onClick={() => loadPreset(k)}>
              {p.label}
            </button>
          ))}
        </div>
        {presets[presetKey] && <p className="tool-note">💡 {presets[presetKey].note}</p>}
        <div className="tool-grid">
          <label>目標売上（円/月）<NumberInput value={plan.targetRevenue} onChange={(v) => setField("targetRevenue", v)} step={10000} /></label>
          <label>平均単価（円）<NumberInput value={plan.avgOrderValue} onChange={(v) => setField("avgOrderValue", v)} step={1000} /></label>
          <label>予約→相談 実施率（%）<NumberInput value={plan.showRate} onChange={(v) => setField("showRate", v)} /></label>
          <label>相談→成約率（%）<NumberInput value={plan.closeRate} onChange={(v) => setField("closeRate", v)} /></label>
          <label>粗利率（%）<NumberInput value={plan.grossMargin} onChange={(v) => setField("grossMargin", v)} /></label>
        </div>
      </div>

      <div className="tool-funnel">
        <div><span>成約</span><strong>{result.contracts}件</strong></div>
        <i>←</i>
        <div><span>相談実施</span><strong>{result.consults}件</strong></div>
        <i>←</i>
        <div className="is-key"><span>必要な予約</span><strong>{result.leads}件</strong></div>
      </div>

      <div className="tool-card">
        <h2 className="tool-h2">2. チャネル配分と前提（仮説）</h2>
        <p className="tool-note">配分は「予約のうち何%をそのチャネルで取るか」。合計100%にしてください（現在 {result.shareTotal}%）。</p>
        <div className="tool-channels">
          {plan.channels.map((c, i) => (
            <div className="tool-channel" key={c.id}>
              <div className="tool-channel-head">
                <input className="tool-input tool-input--name" value={c.name} onChange={(e) => setChannel(i, { name: e.target.value })} />
                <span className="tool-kind">{KIND_LABEL[c.kind]}</span>
                <button type="button" className="tool-remove" onClick={() => removeChannel(i)} aria-label="削除">×</button>
              </div>
              <div className="tool-grid tool-grid--tight">
                <label>配分(%)<NumberInput value={c.share} onChange={(v) => setChannel(i, { share: v })} /></label>
                {KIND_FIELDS[c.kind].map((f) => (
                  <label key={f.key}>
                    {f.label}
                    <NumberInput value={c[f.key] as number | undefined} step={f.step} onChange={(v) => setChannel(i, { [f.key]: v })} />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="tool-add">
          {(Object.keys(KIND_LABEL) as ChannelKind[]).map((k) => (
            <button key={k} type="button" className="tool-chip" onClick={() => addChannel(k)}>
              ＋{KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <div className="tool-card">
        <h2 className="tool-h2">3. 結果：必要な広告費</h2>
        <div className="tool-kpis">
          <div><span>広告費合計</span><strong>{yen(result.totalCost)}</strong></div>
          <div><span>平均CPA（1予約）</span><strong>{yen(result.cpa)}</strong></div>
          <div><span>損益分岐CPA</span><strong>{yen(result.breakEvenCpa)}</strong></div>
          <div><span>ROAS（売上÷広告費）</span><strong>{result.roas ? `${result.roas.toFixed(1)}倍` : "-"}</strong></div>
          <div><span>広告費差引後の粗利</span><strong>{yen(result.grossProfitAfterAds)}</strong></div>
          <div><span>1成約あたり広告費</span><strong>{yen(result.cpo)}</strong></div>
        </div>
        {result.warnings.map((w) => (
          <p className="tool-warn" key={w}>⚠ {w}</p>
        ))}
        <div className="tool-table-wrap">
          <table className="tool-table">
            <thead>
              <tr><th>チャネル</th><th>予約</th><th>クリック</th><th>表示・配布</th><th>費用</th><th>CPA</th></tr>
            </thead>
            <tbody>
              {result.channels.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{c.leads.toFixed(1)}</td>
                  <td>{num(c.clicks)}</td>
                  <td>{num(c.impressions)}{c.unitLabel ? `（${c.units}${c.unitLabel}）` : ""}</td>
                  <td>{yen(c.cost)}</td>
                  <td>{yen(c.cpa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" className="cta" onClick={copyMarkdown}>{copied ? "コピーしました" : "計画をMarkdownでコピー（AIに貼れる）"}</button>
      </div>
    </div>
  );
}
