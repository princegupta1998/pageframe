"use client";
/**
 * Google AdSense. Nothing renders until NEXT_PUBLIC_ADSENSE_CLIENT is set, so there are
 * never empty ad boxes. The script loads after the page has finished loading, so ads
 * never slow the tool down, and each slot reserves its space so the page doesn't jump.
 */
import Script from "next/script";
import { useEffect } from "react";
import { ADSENSE } from "@/lib/site";

export function AdSenseScript() {
  if (!ADSENSE.client) return null;
  return (
    <Script
      id="adsense"
      strategy="lazyOnload"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE.client}`}
    />
  );
}

export function AdSlot({ slot, className = "" }: { slot: string; className?: string }) {
  useEffect(() => {
    if (!ADSENSE.client || !slot) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {}
  }, [slot]);
  if (!ADSENSE.client || !slot) return null;
  return (
    // Clearly labelled and kept away from the tool's buttons (AdSense placement policy)
    <aside aria-label="Advertisement" className={`mx-auto my-10 max-w-6xl px-5 ${className}`}>
      <p className="mb-1 text-center text-[0.7rem] uppercase tracking-wider text-muted">Advertisement</p>
      <ins
        className="adsbygoogle block min-h-[120px] w-full"
        data-ad-client={ADSENSE.client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
