import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact", description: `How to contact ${SITE.name}.`, alternates: { canonical: "/contact" },
};

export default function Contact() {
  return (
    <PageShell title="Contact">
      <p>Questions, problems with a particular website, or ideas for new features: email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
      <p>If a website didn't capture correctly, please include its address, which device you chose, and what looked wrong. That makes it much quicker to fix.</p>
      <p>For privacy requests, see the <a href="/privacy">privacy policy</a>.</p>
    </PageShell>
  );
}
