import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use", description: `The terms for using ${SITE.name}.`, alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <PageShell title="Terms of use" updated={SITE.legalUpdated}>
      <p>By using {SITE.name} ({SITE.url}) you agree to these terms. If you don&apos;t agree, please don&apos;t use the service.</p>
      <h2>Using the service</h2>
      <ul>
        <li>Only capture websites you are allowed to access. Only use logins for password-protected sites if you are authorised to use them.</li>
        <li>Don&apos;t use the service to break the law, infringe anyone&apos;s rights, or capture content you have no right to use.</li>
        <li>Don&apos;t try to overload, disrupt or get around the limits of the service, or use it to reach private networks or systems.</li>
        <li>We may limit or block use that harms the service or other visitors.</li>
      </ul>
      <h2>Screenshots and copyright</h2>
      <p>Screenshots show other people&apos;s websites. The content in them belongs to those websites&apos; owners. You are responsible for how you use the screenshots you take.</p>
      <h2>No warranty</h2>
      <p>The service is provided free and &quot;as is&quot;. We work hard to make screenshots accurate, but we don&apos;t guarantee that every website will capture correctly, or that the service will always be available.</p>
      <h2>Limitation of liability</h2>
      <p>To the extent permitted by law, {SITE.owner} is not liable for any loss or damage arising from your use of the service or the screenshots it produces.</p>
      <h2>Changes</h2>
      <p>We may change the service or these terms at any time. Continuing to use the service means you accept the updated terms.</p>
      <h2>Law</h2>
      <p>These terms are governed by the laws of {SITE.jurisdiction}. Questions: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
    </PageShell>
  );
}
