"use client";
import { useEffect } from "react";
import { captureAttribution, fbqTrack, gtagEvent, initPixel } from "@/lib/analytics";

/** ページ表示時: ブランドのピクセルを初期化 → PageView（＋任意のイベント）、流入元(UTM)を保存 */
export default function PixelInit({
  pixelId,
  event,
  gaEvent,
  params = {},
}: {
  pixelId: string;
  event?: string;
  gaEvent?: string;
  params?: Record<string, unknown>;
}) {
  useEffect(() => {
    captureAttribution();
    initPixel(pixelId);
    fbqTrack(pixelId, "PageView");
    if (event) fbqTrack(pixelId, event, params);
    if (gaEvent) gtagEvent(gaEvent, params);
    // 初回表示時のみ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
