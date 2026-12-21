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
      <ul className="not-prose space-y-4">
        {GUIDES.map((g) => (
          <li key={g.slug} className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-lg font-semibold"><Link href={`/guides/${g.slug}`} className="text-ink hover:text-accent">{g.title}</Link></h2>
            <p className="mt-1 text-sm text-muted">{g.description}</p>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
