"use client";
import { useEffect, useState } from "react";

/** ファーストビューを過ぎたら表示されるスマホ固定CTA */
export default function StickyBar({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 560);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <div className={`lp-sticky${show ? " is-visible" : ""}`}>{children}</div>;
}
