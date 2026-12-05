/**
 * 予約の保存先（サーバー専用）。
 *
 * 本番: Google Apps Script（integrations/google-apps-script/booking.gs）をWebアプリとして公開し、
 *       BOOKING_GAS_URL と BOOKING_GAS_TOKEN を設定する。
 *       → Googleカレンダーの空き確認 / 予定作成 / 確認メール送信 / スプレッドシートへの記録 を無料で自動化。
 * 開発: 未設定なら「デモモード」（予約は保存されず、画面の動作確認のみ）。
 *       本番環境（NODE_ENV=production）で未設定の場合は予約を受け付けない（取りこぼし防止）。
 */
import type { BusyInterval } from "./slots";

export type BookingMode = "live" | "demo" | "disabled";

export function bookingMode(): BookingMode {
  if (process.env.BOOKING_GAS_URL && process.env.BOOKING_GAS_TOKEN) return "live";
  if (process.env.NODE_ENV === "production" && process.env.BOOKING_ALLOW_DEMO !== "true") return "disabled";
  return "demo";
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 10000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store", redirect: "follow" });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBusy(from: Date, to: Date): Promise<BusyInterval[]> {
  const url = new URL(process.env.BOOKING_GAS_URL!);
  url.searchParams.set("action", "busy");
  url.searchParams.set("from", from.toISOString());
  url.searchParams.set("to", to.toISOString());
  url.searchParams.set("token", process.env.BOOKING_GAS_TOKEN!);
  const res = await fetchWithTimeout(url.toString());
  const data = (await res.json()) as { ok: boolean; busy?: BusyInterval[]; error?: string };
  if (!data.ok || !Array.isArray(data.busy)) throw new Error(data.error ?? "busy_fetch_failed");
  return data.busy;
}

export interface BookingRecord {
  funnel: string;
  meetingLabel: string;
  meetingNote: string;
  brandName: string;
  brandEmail: string;
  brandTel: string;
  slotStart: string;
  slotEnd: string;
  slotLabel: string;
  name: string;
  email: string;
  tel: string;
  method: string;
  answers: { label: string; value: string }[];
  utm: Record<string, string>;
  landing: string;
  referrer: string;
  createdAt: string;
}

export type CreateResult = { ok: true; eventId?: string } | { ok: false; error: "slot_taken" | "upstream" };

export async function createBooking(record: BookingRecord): Promise<CreateResult> {
  const res = await fetchWithTimeout(
    process.env.BOOKING_GAS_URL!,
    {
      method: "POST",
      // GASのdoPostはContent-Typeに関わらず postData.contents で受け取れる。text/plainにするとプリフライト不要。
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "book", token: process.env.BOOKING_GAS_TOKEN, booking: record }),
    },
    20000,
  );
  const data = (await res.json()) as { ok: boolean; eventId?: string; error?: string };
  if (data.ok) return { ok: true, eventId: data.eventId };
  if (data.error === "slot_taken") return { ok: false, error: "slot_taken" };
  console.error("[booking] upstream error", data.error);
  return { ok: false, error: "upstream" };
}

/** Slack / Discord の Incoming Webhook に通知（任意・失敗しても予約は成立させる） */
export async function notify(text: string): Promise<void> {
  const url = process.env.NOTIFY_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetchWithTimeout(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, content: text }),
    }, 5000);
  } catch (e) {
    console.error("[booking] notify failed", e);
  }
}

/** ベストエフォートの簡易レート制限（同一IPから10分に5件まで） */
const hits = new Map<string, number[]>();
export function rateLimited(ip: string, limit = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > limit;
}
