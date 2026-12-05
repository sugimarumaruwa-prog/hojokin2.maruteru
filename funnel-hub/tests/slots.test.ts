import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOLIDAYS,
  DEFAULT_SLOT_CONFIG,
  formatSlotLabel,
  generateSlots,
  groupSlotsByDay,
  isBookableSlot,
  jstDate,
  parseHolidayEnv,
  toJstParts,
  type SlotConfig,
} from "@/lib/slots";

const cfg: SlotConfig = { ...DEFAULT_SLOT_CONFIG, holidays: [], days: 7, leadHours: 0 };

describe("JST conversion", () => {
  it("converts UTC to JST parts", () => {
    // 2026-12-07 15:30 UTC = 2026-12-08 00:30 JST (Tue)
    const p = toJstParts(new Date("2026-12-07T15:30:00Z"));
    expect(p).toMatchObject({ y: 2026, m: 12, d: 8, h: 0, min: 30, dow: 2 });
  });
  it("builds JST dates", () => {
    expect(jstDate(2026, 12, 8, 10).toISOString()).toBe("2026-12-08T01:00:00.000Z");
  });
});

describe("generateSlots", () => {
  // 月曜 2026-12-07 09:00 JST
  const now = jstDate(2026, 12, 7, 9, 0);

  it("creates hourly slots in business hours, skipping lunch and weekends", () => {
    const slots = generateSlots(now, cfg);
    const monday = slots.filter((s) => s.start.startsWith("2026-12-07"));
    expect(monday.map((s) => s.start.slice(11, 16))).toEqual(["10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"]);
    expect(slots.some((s) => s.start.startsWith("2026-12-12"))).toBe(false); // 土
    expect(slots.some((s) => s.start.startsWith("2026-12-13"))).toBe(false); // 日
    expect(slots[0].start).toBe("2026-12-07T10:00:00+09:00");
    expect(slots[0].end).toBe("2026-12-07T11:00:00+09:00");
  });

  it("respects lead time", () => {
    const slots = generateSlots(now, { ...cfg, leadHours: 24 });
    expect(slots[0].start).toBe("2026-12-08T10:00:00+09:00");
  });

  it("excludes busy intervals (partial overlap too)", () => {
    const busy = [{ start: "2026-12-07T10:30:00+09:00", end: "2026-12-07T11:15:00+09:00" }];
    const starts = generateSlots(now, cfg, busy).filter((s) => s.start.startsWith("2026-12-07")).map((s) => s.start.slice(11, 16));
    expect(starts).not.toContain("10:00");
    expect(starts).not.toContain("11:00");
    expect(starts).toContain("13:00");
  });

  it("excludes all-day busy events and holidays", () => {
    const busy = [{ start: "2026-12-08T00:00:00+09:00", end: "2026-12-09T00:00:00+09:00" }];
    const slots = generateSlots(now, { ...cfg, holidays: ["2026-12-09"] }, busy);
    expect(slots.some((s) => s.start.startsWith("2026-12-08"))).toBe(false);
    expect(slots.some((s) => s.start.startsWith("2026-12-09"))).toBe(false);
    expect(slots.some((s) => s.start.startsWith("2026-12-10"))).toBe(true);
  });

  it("supports 30-minute slots", () => {
    const slots = generateSlots(now, { ...cfg, slotMinutes: 30 }).filter((s) => s.start.startsWith("2026-12-07"));
    expect(slots).toHaveLength(14);
    expect(slots[1].start.slice(11, 16)).toBe("10:30");
  });

  it("is independent of server timezone (works from a UTC 'now' late at night)", () => {
    // 2026-12-06 23:00 UTC = 2026-12-07 08:00 JST (Mon)
    const slots = generateSlots(new Date("2026-12-06T23:00:00Z"), cfg);
    expect(slots[0].start).toBe("2026-12-07T10:00:00+09:00");
  });
});

describe("isBookableSlot", () => {
  const now = jstDate(2026, 12, 7, 9, 0);
  it("accepts generated slots and rejects tampered ones", () => {
    expect(isBookableSlot({ start: "2026-12-07T10:00:00+09:00", end: "2026-12-07T11:00:00+09:00" }, now, cfg)).toBe(true);
    expect(isBookableSlot({ start: "2026-12-07T12:00:00+09:00", end: "2026-12-07T13:00:00+09:00" }, now, cfg)).toBe(false);
    expect(isBookableSlot({ start: "2026-12-07T10:00:00+09:00", end: "2026-12-07T12:00:00+09:00" }, now, cfg)).toBe(false);
    expect(isBookableSlot({ start: "garbage", end: "x" }, now, cfg)).toBe(false);
  });
  it("rejects slots that became busy", () => {
    const busy = [{ start: "2026-12-07T10:00:00+09:00", end: "2026-12-07T11:00:00+09:00" }];
    expect(isBookableSlot({ start: "2026-12-07T10:00:00+09:00", end: "2026-12-07T11:00:00+09:00" }, now, cfg, busy)).toBe(false);
  });
});

describe("helpers", () => {
  it("groups by day and formats labels", () => {
    const now = jstDate(2026, 12, 7, 9, 0);
    const days = groupSlotsByDay(generateSlots(now, cfg));
    expect(days[0]).toMatchObject({ key: "2026-12-07", label: "12/7(月)" });
    expect(formatSlotLabel(days[0].slots[0])).toBe("2026年12月7日(月) 10:00〜11:00");
  });
  it("parses holiday env", () => {
    expect(parseHolidayEnv("2027-01-04, bad ,2027-01-05")).toEqual(["2027-01-04", "2027-01-05"]);
    expect(parseHolidayEnv(undefined)).toEqual([]);
  });
  it("default holidays: Monday holidays really are Mondays", () => {
    const mondays = ["2027-01-11", "2027-03-22", "2027-05-03", "2027-07-19", "2027-09-20", "2027-10-11"];
    for (const d of mondays) {
      expect(DEFAULT_HOLIDAYS).toContain(d);
      const [y, m, day] = d.split("-").map(Number);
      expect(toJstParts(jstDate(y, m, day, 12)).dow).toBe(1);
    }
  });
});
