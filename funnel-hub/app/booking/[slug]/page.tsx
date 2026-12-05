import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BookingFlow from "@/components/BookingFlow";
import PixelInit from "@/components/PixelInit";
import { funnels, getFunnel } from "@/lib/funnels";
import { brands } from "@/lib/site";

export function generateStaticParams() {
  return funnels.map((f) => ({ slug: f.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const funnel = getFunnel(params.slug);
  if (!funnel) return {};
  return { title: `${funnel.title}｜${brands[funnel.brand].name}`, robots: { index: false, follow: false } };
}

export default function BookingPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { topic?: string; lp?: string };
}) {
  const funnel = getFunnel(params.slug);
  if (!funnel) notFound();
  const brand = brands[funnel.brand];
  return (
    <>
      <PixelInit pixelId={brand.metaPixelId} gaEvent="booking_view" params={{ funnel: funnel.slug }} />
      <BookingFlow funnel={funnel} brand={brand} initialTopic={searchParams.topic} lp={searchParams.lp} />
    </>
  );
}
