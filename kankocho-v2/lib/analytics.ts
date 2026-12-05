export const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID ?? "G-XXXXXXXXXX";
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "XXXXXXXXXXXXXXXXXX";
export const LINE_URL = process.env.NEXT_PUBLIC_LINE_URL ?? "https://lin.ee/XXXXXXX";
/** funnel-hub のURL（例: https://lp.example.jp）。設定すると結果画面に「日程を選んで予約」ボタンが出る */
export const BOOKING_BASE_URL = process.env.NEXT_PUBLIC_BOOKING_BASE_URL ?? "";

export function bookingUrl(resultType: string): string {
  if (!BOOKING_BASE_URL) return "";
  const params = new URLSearchParams({
    topic: "kankocho",
    diagnosis: resultType,
    utm_source: "kankocho_shindan",
    utm_medium: "referral",
    utm_campaign: "result_" + resultType,
  });
  return `${BOOKING_BASE_URL.replace(/\/$/, "")}/booking/hojokin?${params.toString()}`;
}

declare global {
  interface Window {
    gtag: (...args: unknown[]) => void;
    fbq: (...args: unknown[]) => void;
  }
}

export function gtagEvent(eventName: string, params?: Record<string, unknown>) {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", eventName, params);
  }
}

export function fbqEvent(eventName: string, params?: Record<string, unknown>) {
  if (typeof window !== "undefined" && typeof window.fbq === "function") {
    window.fbq("track", eventName, params);
  }
}

export function trackQuizStart() {
  gtagEvent("quiz_start", { quiz_name: "kankocho_shindan" });
  fbqEvent("InitiateCheckout", { content_name: "kankocho_shindan" });
}

export function trackQuizAnswer(questionId: number, answer: string) {
  gtagEvent("quiz_answer", { question_id: questionId, answer });
}

export function trackQuizComplete(resultType: string, score: number) {
  gtagEvent("quiz_complete", { result_type: resultType, score });
  fbqEvent("CompleteRegistration", { content_name: resultType, value: score });
}

export function trackLineClick(resultType: string) {
  gtagEvent("line_cta_click", { result_type: resultType });
  fbqEvent("Lead", { content_name: "line_click_" + resultType });
}

export function trackBookingClick(resultType: string) {
  gtagEvent("booking_cta_click", { result_type: resultType });
  fbqEvent("Contact", { content_name: "booking_click_" + resultType });
}
