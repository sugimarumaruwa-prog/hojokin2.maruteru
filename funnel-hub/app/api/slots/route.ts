import { NextResponse } from "next/server";
import { getFunnel } from "@/lib/funnels";
import { generateSlots, jstDate, toJstParts, type BusyInterval } from "@/lib/slots";
import { slotConfigFor } from "@/lib/slot-config";
import { bookingMode, fetchBusy } from "@/lib/booking";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("funnel") ?? "";
  const funnel = getFunnel(slug);
  if (!funnel) return NextResponse.json({ ok: false, error: "unknown_funnel" }, { status: 404 });

  const mode = bookingMode();
  if (mode === "disabled") return NextResponse.json({ ok: true, mode, slots: [] });

  const cfg = slotConfigFor(funnel);
  const now = new Date();
  let busy: BusyInterval[] = [];
  let degraded = false;

  if (mode === "live") {
    const t = toJstParts(now);
    try {
      busy = await fetchBusy(now, jstDate(t.y, t.m, t.d + cfg.days + 1));
    } catch (e) {
      // 空き確認に失敗しても枠は出す（予約確定時にGAS側で重複を再チェックする）
      console.error("[slots] busy fetch failed", e);
      degraded = true;
    }
  }

  const slots = generateSlots(now, cfg, busy);
  return NextResponse.json(
    { ok: true, mode, degraded, slots },
    { headers: { "Cache-Control": "no-store" } },
  );
}
