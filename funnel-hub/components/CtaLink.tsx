"use client";
import Link from "next/link";
import { fbqTrack, gtagEvent } from "@/lib/analytics";

export default function CtaLink({
  href,
  pixelId,
  lp,
  position,
  className = "cta",
  children,
}: {
  href: string;
  pixelId: string;
  lp: string;
  position: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => {
        gtagEvent("cta_click", { lp, position });
        fbqTrack(pixelId, "Contact", { content_name: lp });
      }}
    >
      {children}
    </Link>
  );
}
