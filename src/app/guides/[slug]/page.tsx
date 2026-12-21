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
        <div className="not-prose pf-crop pf-crop-on mt-12 rounded-[14px] border border-ink bg-surface p-6">
          <p className="text-[1.2rem] font-bold">Try it on your own site</p>
          <p className="mt-1 text-muted">Full-page screenshots of any website on desktop, tablet and phone, free.</p>
          <Link href="/#tool" className="pf-btn mt-4 px-5 py-2.5 no-underline">Open the screenshot tool</Link>
        </div>
      </PageShell>
    </>
  );
}
