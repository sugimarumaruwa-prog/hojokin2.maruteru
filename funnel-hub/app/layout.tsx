import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { GA4_ID } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: "Funnel Hub",
  description: "LP・予約自動化・広告シミュレーター",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B2A4A",
};

// gtag / fbq のスタブを先に定義しておき、各ページのイベントを取りこぼさないようにする。
// Metaピクセルの init はブランドごとにページ側（PixelInit）で行う。
const stubs = `
window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
window.gtag('js', new Date());
${GA4_ID ? `window.gtag('config', '${GA4_ID}');` : ""}
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Script id="tracking-stubs" strategy="beforeInteractive">{stubs}</Script>
        {GA4_ID && <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} strategy="afterInteractive" />}
        {children}
      </body>
    </html>
  );
}
