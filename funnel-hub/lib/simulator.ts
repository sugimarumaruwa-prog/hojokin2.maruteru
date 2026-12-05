/**
 * 広告費の逆算シミュレーター（純粋関数）。
 *
 *   目標売上 ÷ 平均単価                = 必要な成約数
 *   必要な成約数 ÷ 成約率(相談→契約)   = 必要な相談実施数
 *   必要な相談実施数 ÷ 実施率(予約→当日実施) = 必要な予約数（＝広告で取るべき件数）
 *   予約数 × チャネル配分 → チャネルごとに クリック数 → 表示回数 → 費用 を逆算
 *
 * 数字の初期値はすべて「仮説」。実績が出たら PDCA ツールの数字で上書きしていく。
 */

export type ChannelKind = "search" | "social" | "flyer" | "pr" | "event";

export interface ChannelInput {
  id: string;
  name: string;
  kind: ChannelKind;
  /** 予約数のうち、このチャネルで取る割合（%） */
  share: number;
  /** search: クリック単価(円) */
  cpc?: number;
  /** social: 1000回表示あたりの費用(円) */
  cpm?: number;
  /** search/social/pr: クリック率(%) */
  ctr?: number;
  /** search/social/pr: LPに来た人のうち予約する割合(%) */
  cvr?: number;
  /** flyer: 1枚あたりの費用（印刷＋配布, 円） */
  unitCost?: number;
  /** flyer: 配布枚数のうち予約する割合(%) */
  responseRate?: number;
  /** pr/event: 1回あたりの費用(円) */
  costPerUnit?: number;
  /** pr: 1回あたりの閲覧数（インプレッション） */
  reach?: number;
  /** event: 1回あたりの予約数 */
  leadsPerUnit?: number;
}

export interface PlanInput {
  targetRevenue: number;
  avgOrderValue: number;
  /** 予約→当日実施率(%) */
  showRate: number;
  /** 相談→成約率(%) */
  closeRate: number;
  /** 粗利率(%)：損益分岐の計算用 */
  grossMargin: number;
  channels: ChannelInput[];
}

export interface ChannelResult {
  id: string;
  name: string;
  kind: ChannelKind;
  leads: number;
  clicks: number | null;
  impressions: number | null;
  units: number | null;
  unitLabel: string | null;
  cost: number;
  cpa: number | null;
}

export interface PlanResult {
  contracts: number;
  consults: number;
  leads: number;
  revenue: number;
  totalCost: number;
  cpa: number | null;
  cpo: number | null;
  roas: number | null;
  grossProfitAfterAds: number;
  /** 1件の予約にかけてよい広告費の上限（これを超えると赤字） */
  breakEvenCpa: number;
  shareTotal: number;
  channels: ChannelResult[];
  warnings: string[];
}

const pct = (v: number | undefined) => (v ?? 0) / 100;
const safeDiv = (a: number, b: number) => (b > 0 ? a / b : 0);

export function simulateChannel(c: ChannelInput, leads: number): ChannelResult {
  const base = { id: c.id, name: c.name, kind: c.kind, leads };
  switch (c.kind) {
    case "search": {
      const clicks = Math.ceil(safeDiv(leads, pct(c.cvr)));
      const impressions = c.ctr ? Math.ceil(safeDiv(clicks, pct(c.ctr))) : null;
      const cost = Math.round(clicks * (c.cpc ?? 0));
      return { ...base, clicks, impressions, units: null, unitLabel: null, cost, cpa: leads > 0 ? cost / leads : null };
    }
    case "social": {
      const clicks = Math.ceil(safeDiv(leads, pct(c.cvr)));
      const impressions = Math.ceil(safeDiv(clicks, pct(c.ctr)));
      const cost = Math.round((impressions / 1000) * (c.cpm ?? 0));
      return { ...base, clicks, impressions, units: null, unitLabel: null, cost, cpa: leads > 0 ? cost / leads : null };
    }
    case "flyer": {
      const pieces = Math.ceil(safeDiv(leads, pct(c.responseRate)));
      const cost = Math.round(pieces * (c.unitCost ?? 0));
      return { ...base, clicks: null, impressions: pieces, units: pieces, unitLabel: "枚", cost, cpa: leads > 0 ? cost / leads : null };
    }
    case "pr": {
      const leadsPerRelease = (c.reach ?? 0) * pct(c.ctr) * pct(c.cvr);
      const releases = leads > 0 ? Math.ceil(safeDiv(leads, leadsPerRelease)) : 0;
      const cost = Math.round(releases * (c.costPerUnit ?? 0));
      return {
        ...base,
        clicks: Math.ceil(releases * (c.reach ?? 0) * pct(c.ctr)),
        impressions: releases * (c.reach ?? 0),
        units: releases,
        unitLabel: "本",
        cost,
        cpa: leads > 0 ? cost / leads : null,
      };
    }
    case "event": {
      const units = leads > 0 ? Math.ceil(safeDiv(leads, c.leadsPerUnit ?? 0)) : 0;
      const cost = Math.round(units * (c.costPerUnit ?? 0));
      return { ...base, clicks: null, impressions: null, units, unitLabel: "回", cost, cpa: leads > 0 ? cost / leads : null };
    }
  }
}

export function simulatePlan(input: PlanInput): PlanResult {
  const warnings: string[] = [];
  const contracts = Math.ceil(safeDiv(input.targetRevenue, input.avgOrderValue));
  const consults = Math.ceil(safeDiv(contracts, pct(input.closeRate)));
  const leads = Math.ceil(safeDiv(consults, pct(input.showRate)));
  const shareTotal = input.channels.reduce((s, c) => s + (c.share || 0), 0);
  if (Math.round(shareTotal) !== 100) warnings.push(`チャネル配分の合計が ${shareTotal}% です（100%にしてください）`);

  const channels = input.channels.map((c) => simulateChannel(c, (leads * (c.share || 0)) / 100));
  for (const ch of channels) {
    if (ch.kind === "pr" && ch.units !== null && ch.units > 4) {
      warnings.push(`${ch.name}：月${ch.units}本は現実的ではありません。配分を下げるか、閲覧数の前提を見直してください`);
    }
  }

  const totalCost = channels.reduce((s, c) => s + c.cost, 0);
  const revenue = contracts * input.avgOrderValue;
  const breakEvenCpa = input.avgOrderValue * pct(input.grossMargin) * pct(input.closeRate) * pct(input.showRate);
  const cpa = leads > 0 ? totalCost / leads : null;
  if (cpa !== null && cpa > breakEvenCpa) warnings.push("平均CPA（1予約あたりの費用）が損益分岐を超えています。単価・成約率・チャネル配分を見直してください");

  return {
    contracts,
    consults,
    leads,
    revenue,
    totalCost,
    cpa,
    cpo: contracts > 0 ? totalCost / contracts : null,
    roas: totalCost > 0 ? revenue / totalCost : null,
    grossProfitAfterAds: Math.round(revenue * pct(input.grossMargin) - totalCost),
    breakEvenCpa: Math.round(breakEvenCpa),
    shareTotal,
    channels,
    warnings,
  };
}

/** 初期値（仮説）。実績が出たら上書きする */
export const presets: Record<string, { label: string; note: string; plan: PlanInput }> = {
  umimaru: {
    label: "海丸海事代理士事務所（月50万円）",
    note:
      "「10件呼んだら50万」は、相談した人がほぼ全員契約する前提です。成約率60%・実施率90%なら、必要な予約は約19件。最初はこの差を埋める広告費を見込んでおきます。",
    plan: {
      targetRevenue: 500000,
      avgOrderValue: 50000,
      showRate: 90,
      closeRate: 60,
      grossMargin: 85,
      channels: [
        { id: "google", name: "リスティング広告（Google/Yahoo!）", kind: "search", share: 50, cpc: 200, ctr: 5, cvr: 6 },
        { id: "meta", name: "Meta広告（Instagram/Facebook）", kind: "social", share: 30, cpm: 900, ctr: 1.0, cvr: 3 },
        { id: "flyer", name: "チラシ（マリーナ・ボート店設置）", kind: "flyer", share: 10, unitCost: 12, responseRate: 0.15 },
        { id: "pr", name: "プレスリリース（PR TIMES等）", kind: "pr", share: 10, costPerUnit: 33000, reach: 2000, ctr: 2, cvr: 5 },
      ],
    },
  },
  maruteru: {
    label: "マールテル（仕組み化パック 月3件）",
    note: "高単価・検討期間が長い商品。無料診断→提案の2段階で、成約率30%を初期仮説にしています。",
    plan: {
      targetRevenue: 990000,
      avgOrderValue: 330000,
      showRate: 85,
      closeRate: 30,
      grossMargin: 70,
      channels: [
        { id: "meta", name: "Meta広告（8コマ漫画広告）", kind: "social", share: 50, cpm: 1200, ctr: 0.9, cvr: 2.5 },
        { id: "google", name: "リスティング広告", kind: "search", share: 30, cpc: 400, ctr: 4, cvr: 4 },
        { id: "pr", name: "プレスリリース", kind: "pr", share: 10, costPerUnit: 33000, reach: 3000, ctr: 2, cvr: 4 },
        { id: "event", name: "セミナー・交流会・紹介", kind: "event", share: 10, costPerUnit: 10000, leadsPerUnit: 2 },
      ],
    },
  },
  school: {
    label: "AI集客実装スクール（月10名）",
    note: "説明会→申込の成約率25%を仮説に。まずはモニター5名で実数を取ってから広告費を増やすのが安全です。",
    plan: {
      targetRevenue: 1980000,
      avgOrderValue: 198000,
      showRate: 80,
      closeRate: 25,
      grossMargin: 75,
      channels: [
        { id: "meta", name: "Meta広告（リール・ストーリーズ）", kind: "social", share: 60, cpm: 800, ctr: 1.2, cvr: 4 },
        { id: "google", name: "リスティング広告", kind: "search", share: 15, cpc: 300, ctr: 4, cvr: 5 },
        { id: "event", name: "無料体験会・セミナー登壇", kind: "event", share: 20, costPerUnit: 15000, leadsPerUnit: 4 },
        { id: "pr", name: "プレスリリース", kind: "pr", share: 5, costPerUnit: 33000, reach: 3000, ctr: 2, cvr: 5 },
      ],
    },
  },
};
