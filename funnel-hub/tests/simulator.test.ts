import { describe, expect, it } from "vitest";
import { presets, simulateChannel, simulatePlan } from "@/lib/simulator";

describe("simulatePlan", () => {
  it("back-calculates leads from revenue (umimaru preset)", () => {
    const r = simulatePlan(presets.umimaru.plan);
    expect(r.contracts).toBe(10); // 500,000 / 50,000
    expect(r.consults).toBe(17); // 10 / 60%
    expect(r.leads).toBe(19); // 17 / 90%
    expect(r.shareTotal).toBe(100);
    expect(r.totalCost).toBeGreaterThan(0);
    expect(r.breakEvenCpa).toBe(Math.round(50000 * 0.85 * 0.6 * 0.9));
  });

  it("warns when shares do not add up to 100", () => {
    const plan = structuredClone(presets.umimaru.plan);
    plan.channels[0].share = 10;
    expect(simulatePlan(plan).warnings.some((w) => w.includes("合計"))).toBe(true);
  });

  it("all presets produce finite numbers", () => {
    for (const p of Object.values(presets)) {
      const r = simulatePlan(p.plan);
      expect(Number.isFinite(r.totalCost)).toBe(true);
      for (const c of r.channels) expect(Number.isFinite(c.cost)).toBe(true);
    }
  });
});

describe("simulateChannel", () => {
  it("search: clicks = leads / cvr, cost = clicks * cpc", () => {
    const r = simulateChannel({ id: "g", name: "g", kind: "search", share: 100, cpc: 200, ctr: 5, cvr: 5 }, 10);
    expect(r.clicks).toBe(200);
    expect(r.impressions).toBe(4000);
    expect(r.cost).toBe(40000);
    expect(r.cpa).toBe(4000);
  });
  it("social: impressions from CTR and cost from CPM", () => {
    const r = simulateChannel({ id: "m", name: "m", kind: "social", share: 100, cpm: 1000, ctr: 1, cvr: 2 }, 10);
    expect(r.clicks).toBe(500);
    expect(r.impressions).toBe(50000);
    expect(r.cost).toBe(50000);
  });
  it("flyer and pr and event", () => {
    expect(simulateChannel({ id: "f", name: "f", kind: "flyer", share: 0, unitCost: 10, responseRate: 0.1 }, 2).cost).toBe(20000);
    const pr = simulateChannel({ id: "p", name: "p", kind: "pr", share: 0, costPerUnit: 33000, reach: 2000, ctr: 2, cvr: 5 }, 3);
    expect(pr.units).toBe(2); // 2 leads per release → 2 releases
    expect(pr.cost).toBe(66000);
    expect(simulateChannel({ id: "e", name: "e", kind: "event", share: 0, costPerUnit: 10000, leadsPerUnit: 2 }, 3).units).toBe(2);
  });
  it("zero rates do not produce Infinity", () => {
    const r = simulateChannel({ id: "g", name: "g", kind: "search", share: 100, cpc: 200, ctr: 0, cvr: 0 }, 10);
    expect(Number.isFinite(r.cost)).toBe(true);
  });
});
