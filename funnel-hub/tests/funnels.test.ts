import { describe, expect, it } from "vitest";
import { describeAnswers, funnels, getFunnel, validateAnswers } from "@/lib/funnels";
import { lps } from "@/lib/lps";

const valid = {
  topic: "meigi", vessel: "pwc", timing: "asap",
  name: "山田 太郎", email: "taro@example.com", tel: "090-1234-5678", method: "online", message: "",
};

describe("funnels", () => {
  it("every funnel has 3 question steps (+ schedule = 4)", () => {
    for (const f of funnels) expect(f.steps).toHaveLength(3);
  });
  it("every LP points to an existing funnel and a valid preselect topic", () => {
    for (const lp of lps) {
      const f = getFunnel(lp.funnel);
      expect(f, lp.slug).toBeDefined();
      if (lp.preselectTopic) {
        const first = f!.steps[0].fields[0];
        expect(first.type).toBe("choice");
        if (first.type === "choice") expect(first.options.map((o) => o.value)).toContain(lp.preselectTopic);
      }
    }
  });
  it("validates good input", () => {
    expect(validateAnswers(getFunnel("umimaru")!, valid)).toEqual([]);
  });
  it("rejects bad input", () => {
    const errs = validateAnswers(getFunnel("umimaru")!, { ...valid, email: "bad", topic: "hack", tel: "12" });
    expect(errs.length).toBe(3);
    expect(validateAnswers(getFunnel("umimaru")!, { ...valid, name: { $ne: 1 } }).length).toBeGreaterThan(0);
  });
  it("requires company for B2B funnels", () => {
    const f = getFunnel("maruteru")!;
    const errs = validateAnswers(f, { topic: "few-leads", industry: "shigyo", budget: "0", name: "a", email: "a@b.co", tel: "0612345678", method: "phone" });
    expect(errs.some((e) => e.includes("会社名"))).toBe(true);
  });
  it("describes answers with human-readable labels", () => {
    const rows = describeAnswers(getFunnel("umimaru")!, valid);
    expect(rows.find((r) => r.label === "ご相談の内容")?.value).toBe("船の名義変更（売買・譲渡）");
    expect(rows.find((r) => r.label === "船の種類")?.value).toBe("水上オートバイ");
  });
});

import { prefillFromParams } from "@/lib/funnels";

describe("prefillFromParams", () => {
  it("starts at step 2 when topic is preselected", () => {
    const r = prefillFromParams(getFunnel("umimaru")!, { topic: "meigi" });
    expect(r.startStep).toBe(1);
    expect(r.answers.topic).toBe("meigi");
  });
  it("skips both choice steps when all are prefilled (diagnosis app → 3/4)", () => {
    const r = prefillFromParams(getFunnel("hojokin")!, { topic: "kankocho", diagnosis: "S", timing: "next" });
    expect(r.startStep).toBe(2);
  });
  it("never skips the contact step and ignores invalid values", () => {
    const r = prefillFromParams(getFunnel("umimaru")!, { topic: "evil", method: "online" });
    expect(r.startStep).toBe(0);
    expect(r.answers.topic).toBeUndefined();
  });
});
