import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LandingPage from "@/components/LandingPage";
import { getLp, lps } from "@/lib/lps";

export function generateStaticParams() {
  return lps.map((l) => ({ slug: l.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const lp = getLp(params.slug);
  if (!lp) return {};
  return {
    title: lp.meta.title,
    description: lp.meta.description,
    openGraph: { title: lp.meta.title, description: lp.meta.description, type: "website", locale: "ja_JP" },
  };
}

export default function LpPage({ params }: { params: { slug: string } }) {
  const lp = getLp(params.slug);
  if (!lp) notFound();
  return <LandingPage lp={lp} />;
}
