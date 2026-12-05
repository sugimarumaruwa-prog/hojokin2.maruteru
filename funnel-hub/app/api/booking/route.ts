import { NextResponse } from "next/server";
import { describeAnswers, getFunnel, validateAnswers } from "@/lib/funnels";
import { formatSlotLabel, isBookableSlot, jstDate, toJstParts, type BusyInterval } from "@/lib/slots";
import { slotConfigFor } from "@/lib/slot-config";
import { bookingMode, createBooking, fetchBusy, notify, rateLimited, type BookingRecord } from "@/lib/booking";
import { brands } from "@/lib/site";

export const dynamic = "force-dynamic";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "yclid"];

function clean(v: unknown, max = 500): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: "too_many_requests", message: "短時間に送信が集中しています。時間をおいてお試しください。" }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  // ハニーポット（人間には見えない入力欄。ボットが埋めたら成功を装って破棄）
  if (clean(body.website)) return NextResponse.json({ ok: true, mode: "demo" });

  const funnel = getFunnel(clean(body.funnel, 50));
  if (!funnel) return NextResponse.json({ ok: false, error: "unknown_funnel" }, { status: 404 });

  const mode = bookingMode();
  if (mode === "disabled") {
    return NextResponse.json(
      { ok: false, error: "booking_disabled", message: "現在オンライン予約を停止しています。お電話またはお問い合わせフォームからご連絡ください。" },
      { status: 503 },
    );
  }

  const answersRaw = (body.answers ?? {}) as Record<string, unknown>;
  const errors = validateAnswers(funnel, answersRaw);
  if (errors.length) return NextResponse.json({ ok: false, error: "validation", message: errors.join(" / ") }, { status: 400 });
  const answers = Object.fromEntries(Object.entries(answersRaw).map(([k, v]) => [k, clean(v, 2000)]));

  const slot = { start: clean(body.slotStart, 40), end: clean(body.slotEnd, 40) };
  const cfg = slotConfigFor(funnel);
  const now = new Date();
  let busy: BusyInterval[] = [];
  if (mode === "live") {
    const t = toJstParts(now);
    try {
      busy = await fetchBusy(now, jstDate(t.y, t.m, t.d + cfg.days + 1));
    } catch {
      busy = []; // GAS側でロック付き再チェックをするので続行
    }
  }
  if (!isBookableSlot(slot, now, cfg, busy)) {
    return NextResponse.json({ ok: false, error: "slot_taken", message: "選択された枠は予約できなくなりました。別の日時をお選びください。" }, { status: 409 });
  }

  const utmRaw = (body.utm ?? {}) as Record<string, unknown>;
  const utm = Object.fromEntries(UTM_KEYS.map((k) => [k, clean(utmRaw[k], 200)]).filter(([, v]) => v));
  const brand = brands[funnel.brand];

  const record: BookingRecord = {
    funnel: funnel.slug,
    meetingLabel: funnel.meetingLabel,
    meetingNote: funnel.meetingNote,
    brandName: brand.name,
    brandEmail: brand.email,
    brandTel: brand.tel,
    slotStart: slot.start,
    slotEnd: slot.end,
    slotLabel: formatSlotLabel(slot),
    name: answers.name,
    email: answers.email,
    tel: answers.tel,
    method: describeAnswers(funnel, { method: answers.method }).find((r) => r.label === "ご希望の相談方法")?.value ?? answers.method,
    answers: describeAnswers(funnel, answers),
    utm,
    landing: clean(body.landing, 500),
    referrer: clean(body.referrer, 500),
    createdAt: now.toISOString(),
  };

  if (mode === "live") {
    try {
      const result = await createBooking(record);
      if (!result.ok && result.error === "slot_taken") {
        return NextResponse.json({ ok: false, error: "slot_taken", message: "タッチの差で予約が埋まりました。別の日時をお選びください。" }, { status: 409 });
      }
      if (!result.ok) throw new Error("upstream");
    } catch (e) {
      console.error("[booking] create failed", e);
      return NextResponse.json(
        { ok: false, error: "upstream", message: `予約処理に失敗しました。お手数ですが ${brand.tel} までお電話ください。` },
        { status: 502 },
      );
    }
  } else {
    console.log("[booking:demo]", JSON.stringify(record));
  }

  await notify(
    `📅 新しい予約（${brand.name}）\n${record.slotLabel}\n${record.meetingLabel} / ${record.method}\n${record.name} 様\n` +
      record.answers.filter((a) => !["お名前", "メールアドレス", "電話番号"].includes(a.label)).map((a) => `・${a.label}: ${a.value}`).join("\n") +
      (Object.keys(utm).length ? `\n流入: ${Object.entries(utm).map(([k, v]) => `${k}=${v}`).join(" ")}` : "") +
      (mode === "demo" ? "\n※デモモード（カレンダー未登録）" : ""),
  );

  return NextResponse.json({ ok: true, mode, slotLabel: record.slotLabel });
}
