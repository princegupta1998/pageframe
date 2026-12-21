import type { ReactNode } from "react";
import { AdSlot } from "@/components/ads";
import { ADSENSE } from "@/lib/site";

/** Layout for text pages: readable width, article typography, optional ad after the text. */
export function PageShell({ title, intro, updated, children, ad = false }: {
  title: string; intro?: string; updated?: string; children: ReactNode; ad?: boolean;
}) {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-10">
      <h1 className="text-balance text-[2rem] font-bold leading-tight tracking-tight">{title}</h1>
      {intro && <p className="mt-2 text-[1.05rem] text-muted">{intro}</p>}
      {updated && <p className="mt-2 text-sm text-muted">Last updated: {updated}</p>}
      <div className="prose-pf mt-8">{children}</div>
      {ad && <AdSlot slot={ADSENSE.slots.article} className="!px-0" />}
    </main>
  );
}
