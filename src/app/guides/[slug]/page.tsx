import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES, getGuide } from "@/content/guides";
import { PageShell } from "@/components/page-shell";
import { SITE } from "@/lib/site";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = getGuide((await params).slug);
  if (!g) return {};
  return {
    title: g.title, description: g.description,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { type: "article", title: g.title, description: g.description, url: `/guides/${g.slug}` },
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = getGuide((await params).slug);
  if (!g) notFound();
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description,
    author: { "@type": "Organization", name: SITE.name, url: SITE.url },
    publisher: { "@type": "Organization", name: SITE.name, url: SITE.url },
    mainEntityOfPage: `${SITE.url}/guides/${g.slug}`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageShell title={g.title} intro={g.description} updated={g.updated} ad>
        {g.body}
        <div className="not-prose mt-10 rounded-2xl border border-line bg-surface p-5">
          <p className="font-semibold">Try it free</p>
          <p className="mt-1 text-sm text-muted">Full-page screenshots of any website on desktop, tablet and phone, in one click.</p>
          <Link href="/" className="mt-3 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent no-underline hover:brightness-110">Open the screenshot tool</Link>
        </div>
      </PageShell>
    </>
  );
}
