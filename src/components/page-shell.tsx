import type { ReactNode } from "react";
import { AdSlot } from "@/components/ads";
import { ADSENSE } from "@/lib/site";

/** Layout for text pages: readable width, article typography, optional ad after the text. */
export function PageShell({ title, intro, updated, children, ad = false }: {
  title: string; intro?: string; updated?: string; children: ReactNode; ad?: boolean;
}) {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-14">
      <h1 className="text-balance text-[2.3rem] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[2.8rem]">{title}</h1>
      {intro && <p className="mt-4 text-[1.15rem] leading-relaxed text-muted">{intro}</p>}
      {updated && <p className="mt-4 border-l-2 border-accent pl-3 text-sm text-muted">Last updated {updated}</p>}
      <div className="prose-pf mt-10 border-t border-line pt-8">{children}</div>
      {ad && <AdSlot slot={ADSENSE.slots.article} className="!px-0" />}
    </main>
  );
}
