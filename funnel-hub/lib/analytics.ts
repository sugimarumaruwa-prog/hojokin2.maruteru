/**
 * 計測（GA4 + Metaピクセル）と流入元（UTM）の保存。
 *
 * 計測イベントの設計（広告の最適化に使う順）:
 *   lp_view        … LP表示                 Meta: ViewContent
 *   cta_click      … LPの予約ボタン押下     Meta: Contact
 *   form_start     … 予約フォーム1問目回答  （GA4のみ）
 *   generate_lead  … 連絡先入力完了(3/4)    Meta: Lead      ← 広告の「最適化イベント」はまずこれ（件数が出やすい）
 *   booking_complete … 予約確定(4/4)        Meta: Schedule  ← 週50件以上出るようになったらこちらで最適化
 */
"use client";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

export function gtagEvent(name: string, params: Record<string, unknown> = {}) {
  if (typeof window !== "undefined" && typeof window.gtag === "function") window.gtag("event", name, params);
}

/** 指定ピクセルだけにイベントを送る（ブランドごとに広告アカウントを分けるため） */
export function fbqTrack(pixelId: string, event: string, params: Record<string, unknown> = {}) {
  if (!pixelId || typeof window === "undefined" || typeof window.fbq !== "function") return;
  window.fbq("trackSingle", pixelId, event, params);
}

const initialized = new Set<string>();
export function initPixel(pixelId: string) {
  if (!pixelId || typeof window === "undefined" || typeof window.fbq !== "function") return;
  if (initialized.has(pixelId)) return;
  window.fbq("init", pixelId);
  initialized.add(pixelId);
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "yclid"] as const;
const STORAGE_KEY = "fh_attribution";

export interface Attribution {
  utm: Record<string, string>;
  landing: string;
  referrer: string;
}

/** 最初に来た時の流入元を保存（ファーストタッチ）。URLに新しいUTMがあれば上書き（ラストタッチ優先） */
export function captureAttribution() {
  if (typeof window === "undefined") return;
  try {
    const params = new URLSearchParams(window.location.search);
    const utm: Record<string, string> = {};
    for (const k of UTM_KEYS) {
      const v = params.get(k);
      if (v) utm[k] = v.slice(0, 200);
    }
    const existing = readAttribution();
    if (Object.keys(utm).length > 0 || !existing) {
      const data: Attribution = {
        utm,
        landing: window.location.pathname + window.location.search,
        referrer: document.referrer.slice(0, 500),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    /* localStorage不可の環境では何もしない */
  }
}

export function readAttribution(): Attribution | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Attribution) : null;
  } catch {
    return null;
  }
}
