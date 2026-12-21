import type { Metadata } from "next";
import Link from "next/link";
import { GUIDES } from "@/content/guides";
import { PageShell } from "@/components/page-shell";

export const metadata: Metadata = {
  title: "Guides: website screenshots and responsive testing",
  description: "Practical guides to full-page screenshots, fixing broken captures and testing websites on every device.",
  alternates: { canonical: "/guides" },
};

export default function GuidesIndex() {
  return (
    <PageShell title="Guides" intro="Practical help with full-page screenshots and testing websites on every device.">
      <ul className="not-prose -mt-8 border-b border-line">
        {GUIDES.map((g) => (
          <li key={g.slug} className="border-t border-line first:border-t-0">
            <Link href={`/guides/${g.slug}`} className="group block py-6">
              <h2 className="text-[1.3rem] font-bold leading-snug tracking-[-0.015em] underline decoration-transparent decoration-2 underline-offset-4 transition-colors group-hover:decoration-accent">{g.title}</h2>
              <p className="mt-1.5 leading-relaxed text-muted">{g.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
