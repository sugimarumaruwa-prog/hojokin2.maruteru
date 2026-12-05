import { describe, expect, it } from "vitest";
import { buildAiPrompt, diagnose, type ChannelActual, type Targets } from "@/lib/pdca";

const t: Targets = { ctrSearch: 5, ctrSocial: 1, cvr: 4, cpa: 6000, showRate: 90, closeRate: 60 };
const base: ChannelActual = { name: "Meta", kind: "social", impressions: 0, clicks: 0, cost: 0, leads: 0, consults: 0, contracts: 0, revenue: 0 };

describe("diagnose", () => {
  it("holds judgement when data is insufficient", () => {
    expect(diagnose({ ...base, impressions: 3000, clicks: 30, cost: 3000 }, t).bottleneck).toBe("data");
  });
  it("stops an ad that spent 3x CPA with zero leads", () => {
    const d = diagnose({ ...base, impressions: 30000, clicks: 150, cost: 20000 }, t);
    expect(d.headline).toContain("停止");
  });
  it("flags low CTR for social", () => {
    expect(diagnose({ ...base, impressions: 50000, clicks: 200, cost: 40000, leads: 8 }, t).bottleneck).toBe("ctr");
  });
  it("uses the search CTR target for search ads", () => {
    // CTR 2% is fine for SNS but low for search
    expect(diagnose({ ...base, kind: "search", impressions: 10000, clicks: 200, cost: 40000, leads: 8 }, t).bottleneck).toBe("ctr");
  });
  it("flags LP when CTR is fine but CVR is low", () => {
    expect(diagnose({ ...base, impressions: 30000, clicks: 400, cost: 30000, leads: 5 }, t).bottleneck).toBe("cvr");
  });
  it("flags cost when CTR/CVR fine but CPA high", () => {
    expect(diagnose({ ...base, impressions: 30000, clicks: 400, cost: 160000, leads: 20 }, t).bottleneck).toBe("cost");
  });
  it("flags show rate and close rate", () => {
    expect(diagnose({ ...base, impressions: 30000, clicks: 400, cost: 60000, leads: 20, consults: 10, contracts: 6 }, t).bottleneck).toBe("show");
    expect(diagnose({ ...base, impressions: 30000, clicks: 400, cost: 60000, leads: 20, consults: 19, contracts: 5 }, t).bottleneck).toBe("close");
  });
  it("detects creative fatigue", () => {
    expect(diagnose({ ...base, impressions: 30000, clicks: 280, cost: 30000, leads: 12, frequency: 3.5 }, t).bottleneck).toBe("fatigue");
  });
  it("returns none when everything is on target", () => {
    expect(diagnose({ ...base, impressions: 30000, clicks: 400, cost: 60000, leads: 20, consults: 19, contracts: 12, revenue: 600000 }, t).bottleneck).toBe("none");
  });
  it("builds a prompt containing the numbers", () => {
    const actual = { ...base, impressions: 30000, clicks: 400, cost: 60000, leads: 20 };
    const p = buildAiPrompt({ business: "海丸", week: "2026-W50", rows: [{ actual, diagnosis: diagnose(actual, t) }], targets: t, memo: "テスト" });
    expect(p).toContain("2026-W50");
    expect(p).toContain("表示30000");
    expect(p).toContain("テスト");
  });
});
