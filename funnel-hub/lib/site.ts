/**
 * ブランド・事業者情報の一元管理ファイル。
 * 【公開前に必ず確認】と書かれた値は、実際の情報に差し替えてから公開してください。
 * （住所・電話・価格・対応範囲など。ここを直せば全LP・予約画面・プライバシーポリシーに反映されます）
 */

export type BrandId = "umimaru" | "maruteru" | "school";

export interface Brand {
  id: BrandId;
  /** 正式名称 【公開前に必ず確認】 */
  name: string;
  /** ヘッダーに出す短い肩書き */
  tagline: string;
  /** 運営事業者（プライバシーポリシーの事業者名） */
  operator: string;
  address: string;
  tel: string;
  email: string;
  /** 既存のホームページ（LPから戻れるように） */
  homepage: string;
  /** LINE公式アカウントの友だち追加URL */
  lineUrl: string;
  /** Meta ピクセルID（ブランドごとに分けると広告の学習が混ざらない） */
  metaPixelId: string;
  /** テーマカラー */
  theme: { primary: string; accent: string; accentDark: string; soft: string };
}

const env = (key: string, fallback: string) => process.env[key] ?? fallback;

export const brands: Record<BrandId, Brand> = {
  umimaru: {
    id: "umimaru",
    name: env("NEXT_PUBLIC_UMIMARU_NAME", "海丸海事代理士事務所"),
    tagline: "船の手続き・海事の専門家",
    operator: env("NEXT_PUBLIC_UMIMARU_NAME", "海丸海事代理士事務所"),
    address: env("NEXT_PUBLIC_UMIMARU_ADDRESS", "大阪府（住所を記入）"),
    tel: env("NEXT_PUBLIC_UMIMARU_TEL", "06-0000-0000"),
    email: env("NEXT_PUBLIC_UMIMARU_EMAIL", "info@example.com"),
    homepage: env("NEXT_PUBLIC_UMIMARU_HP", "https://example.com"),
    lineUrl: env("NEXT_PUBLIC_UMIMARU_LINE", "https://lin.ee/XXXXXXX"),
    metaPixelId: env("NEXT_PUBLIC_META_PIXEL_UMIMARU", ""),
    theme: { primary: "#0B2A4A", accent: "#1F8FBF", accentDark: "#146B91", soft: "#E6F3F9" },
  },
  maruteru: {
    id: "maruteru",
    name: "マールテル合同会社",
    tagline: "AIで、小さな会社の集客を仕組みに",
    operator: "マールテル合同会社",
    address: env("NEXT_PUBLIC_MARUTERU_ADDRESS", "大阪市天王寺区玉造（番地を記入）"),
    tel: env("NEXT_PUBLIC_MARUTERU_TEL", "06-0000-0000"),
    email: env("NEXT_PUBLIC_MARUTERU_EMAIL", "info@example.com"),
    homepage: env("NEXT_PUBLIC_MARUTERU_HP", "https://example.com"),
    lineUrl: env("NEXT_PUBLIC_MARUTERU_LINE", "https://lin.ee/XXXXXXX"),
    metaPixelId: env("NEXT_PUBLIC_META_PIXEL_MARUTERU", ""),
    theme: { primary: "#0D1F3C", accent: "#C9922A", accentDark: "#A87618", soft: "#F5E6C8" },
  },
  school: {
    id: "school",
    name: "AI集客実装スクール（仮称）",
    tagline: "本で学び、AIで実装する",
    operator: "マールテル合同会社",
    address: env("NEXT_PUBLIC_MARUTERU_ADDRESS", "大阪市天王寺区玉造（番地を記入）"),
    tel: env("NEXT_PUBLIC_MARUTERU_TEL", "06-0000-0000"),
    email: env("NEXT_PUBLIC_MARUTERU_EMAIL", "info@example.com"),
    homepage: env("NEXT_PUBLIC_MARUTERU_HP", "https://example.com"),
    lineUrl: env("NEXT_PUBLIC_SCHOOL_LINE", "https://lin.ee/XXXXXXX"),
    metaPixelId: env("NEXT_PUBLIC_META_PIXEL_SCHOOL", env("NEXT_PUBLIC_META_PIXEL_MARUTERU", "")),
    theme: { primary: "#1B1B2F", accent: "#E4572E", accentDark: "#B83F1C", soft: "#FCE9E2" },
  },
};

export const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID ?? "";

export const COPYRIGHT_YEAR = 2026;
