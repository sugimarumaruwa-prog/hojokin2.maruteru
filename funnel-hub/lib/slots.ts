/**
 * 予約枠（スロット）の生成ロジック。
 * - すべて日本時間（JST, UTC+9・夏時間なし）で計算する。サーバーがUTCでも結果は同じ。
 * - Googleカレンダーの予定（busy）と重なる枠は除外する。
 * - 純粋関数のみ。テスト: tests/slots.test.ts
 */

export interface SlotConfig {
  /** 何日先まで予約を受け付けるか */
  days: number;
  /** 受付曜日（0=日, 1=月, ... 6=土） */
  weekdays: number[];
  /** 受付開始・終了時刻（時。endHour ちょうどに終わる枠まで） */
  startHour: number;
  endHour: number;
  /** 1枠の長さ（分） */
  slotMinutes: number;
  /** 何時間後以降の枠から表示するか（直前予約を防ぐ） */
  leadHours: number;
  /** 休憩時間（時）。例: [{ start: 12, end: 13 }] */
  breaks: { start: number; end: number }[];
  /** 休業日 YYYY-MM-DD */
  holidays: string[];
}

export interface Slot {
  /** 例: 2026-12-08T10:00:00+09:00 */
  start: string;
  end: string;
}

export interface BusyInterval {
  start: string;
  end: string;
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * 祝日・年末年始（初期値）。Googleカレンダーに終日予定「休み」を入れればそれでも除外されます。
 * 環境変数 BOOKING_HOLIDAYS（カンマ区切り）で追加可能。
 */
export const DEFAULT_HOLIDAYS: string[] = [
  // 年末年始
  "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
  // 2027年 国民の祝日
  "2027-01-11", "2027-02-11", "2027-02-23", "2027-03-21", "2027-03-22", "2027-04-29",
  "2027-05-03", "2027-05-04", "2027-05-05", "2027-07-19", "2027-08-11", "2027-09-20",
  "2027-09-23", "2027-10-11", "2027-11-03", "2027-11-23",
  // 年末年始
  "2027-12-29", "2027-12-30", "2027-12-31",
];

export const DEFAULT_SLOT_CONFIG: SlotConfig = {
  days: 14,
  weekdays: [1, 2, 3, 4, 5],
  startHour: 10,
  endHour: 18,
  slotMinutes: 60,
  leadHours: 24,
  breaks: [{ start: 12, end: 13 }],
  holidays: DEFAULT_HOLIDAYS,
};

export interface JstParts {
  y: number;
  m: number; // 1-12
  d: number;
  h: number;
  min: number;
  dow: number; // 0=日
}

export function toJstParts(date: Date): JstParts {
  const t = new Date(date.getTime() + JST_OFFSET_MS);
  return {
    y: t.getUTCFullYear(),
    m: t.getUTCMonth() + 1,
    d: t.getUTCDate(),
    h: t.getUTCHours(),
    min: t.getUTCMinutes(),
    dow: t.getUTCDay(),
  };
}

/** JSTの年月日時分 → Date */
export function jstDate(y: number, m: number, d: number, h = 0, min = 0): Date {
  return new Date(Date.UTC(y, m - 1, d, h, min) - JST_OFFSET_MS);
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatJstIso(date: Date): string {
  const p = toJstParts(date);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}:00+09:00`;
}

export function jstDateKey(date: Date): string {
  const p = toJstParts(date);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

const WEEKDAY_JA = ["日", "月", "火", "水", "木", "金", "土"];

/** 例: 12/8(火) */
export function formatJstDayLabel(date: Date): string {
  const p = toJstParts(date);
  return `${p.m}/${p.d}(${WEEKDAY_JA[p.dow]})`;
}

/** 例: 10:00 */
export function formatJstTime(date: Date): string {
  const p = toJstParts(date);
  return `${pad(p.h)}:${pad(p.min)}`;
}

/** 例: 2026年12月8日(火) 10:00〜11:00 */
export function formatSlotLabel(slot: Slot): string {
  const s = new Date(slot.start);
  const e = new Date(slot.end);
  const p = toJstParts(s);
  return `${p.y}年${p.m}月${p.d}日(${WEEKDAY_JA[p.dow]}) ${formatJstTime(s)}〜${formatJstTime(e)}`;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function generateSlots(now: Date, cfg: SlotConfig, busy: BusyInterval[] = []): Slot[] {
  const slots: Slot[] = [];
  const earliest = now.getTime() + cfg.leadHours * 60 * 60 * 1000;
  const busyMs = busy
    .map((b) => ({ s: new Date(b.start).getTime(), e: new Date(b.end).getTime() }))
    .filter((b) => Number.isFinite(b.s) && Number.isFinite(b.e));
  const holidays = new Set(cfg.holidays);
  const today = toJstParts(now);

  for (let i = 0; i <= cfg.days; i++) {
    // JSTの「今日」から i 日後の 0:00
    const dayStart = jstDate(today.y, today.m, today.d + i);
    const day = toJstParts(dayStart);
    if (!cfg.weekdays.includes(day.dow)) continue;
    if (holidays.has(jstDateKey(dayStart))) continue;

    const startMin = cfg.startHour * 60;
    const endMin = cfg.endHour * 60;
    for (let m = startMin; m + cfg.slotMinutes <= endMin; m += cfg.slotMinutes) {
      const sMin = m;
      const eMin = m + cfg.slotMinutes;
      const inBreak = cfg.breaks.some((b) => overlaps(sMin, eMin, b.start * 60, b.end * 60));
      if (inBreak) continue;

      const s = jstDate(day.y, day.m, day.d, 0, sMin);
      const e = jstDate(day.y, day.m, day.d, 0, eMin);
      if (s.getTime() < earliest) continue;
      if (busyMs.some((b) => overlaps(s.getTime(), e.getTime(), b.s, b.e))) continue;
      slots.push({ start: formatJstIso(s), end: formatJstIso(e) });
    }
  }
  return slots;
}

/** サーバー側で「本当に予約可能な枠か」を検証する（改ざん・二重予約対策） */
export function isBookableSlot(slot: Slot, now: Date, cfg: SlotConfig, busy: BusyInterval[] = []): boolean {
  const s = new Date(slot.start).getTime();
  const e = new Date(slot.end).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e)) return false;
  return generateSlots(now, cfg, busy).some(
    (x) => new Date(x.start).getTime() === s && new Date(x.end).getTime() === e,
  );
}

export interface SlotDay {
  key: string;
  label: string;
  slots: Slot[];
}

export function groupSlotsByDay(slots: Slot[]): SlotDay[] {
  const map = new Map<string, SlotDay>();
  for (const slot of slots) {
    const d = new Date(slot.start);
    const key = jstDateKey(d);
    if (!map.has(key)) map.set(key, { key, label: formatJstDayLabel(d), slots: [] });
    map.get(key)!.slots.push(slot);
  }
  return Array.from(map.values());
}

export function parseHolidayEnv(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
}
