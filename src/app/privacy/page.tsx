import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy", description: `How ${SITE.name} handles your data, cookies and advertising.`, alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <PageShell title="Privacy policy" updated={SITE.legalUpdated}>
      <p>This policy explains what information {SITE.name} ({SITE.url}) handles when you use it, and your choices. {SITE.name} is operated by {SITE.owner}. Contact: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>

      <h2>Screenshots and the addresses you enter</h2>
      <p>To make a screenshot, the website addresses you enter are sent to our server, where a browser opens them and captures them. The screenshots are sent straight back to your browser and are <strong>not stored</strong> on our servers. Your ZIP file is created on your own device.</p>
      <p>If you enter a login for a password-protected site, it's used only for that capture, sent only to the site that asks for it, and never stored.</p>

      <h2>Information stored in your browser</h2>
      <p>The tool remembers your last settings (such as the addresses and devices you chose) in your browser's local storage so you don't have to enter them again. This stays on your device and you can clear it at any time through your browser settings. Passwords are never saved.</p>

      <h2>Server logs</h2>
      <p>Like most websites, our hosting provider (Vercel) keeps short-lived technical logs, which can include your IP address, the time of a request and error details. We use them only to keep the service running, fix problems and prevent abuse, including limiting how many screenshots one visitor can request in a short time.</p>

      <h2>Bot protection</h2>
      <p>To stop automated abuse, the tool may use Cloudflare Turnstile, which checks that a visitor is human. Cloudflare processes information about your browser for this purpose under its own privacy policy (cloudflare.com/privacypolicy).</p>

      <h2>Advertising and cookies</h2>
      {(
        <>
          <p>{SITE.name} is free because it shows ads served by Google AdSense.</p>
          <ul>
            <li>Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to this website or other websites.</li>
            <li>Google&apos;s use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and/or other sites on the Internet.</li>
            <li>You may opt out of personalised advertising by visiting <a href="https://www.google.com/settings/ads" rel="noopener noreferrer" target="_blank">Google Ads Settings</a>. You can also opt out of some third-party vendors&apos; use of cookies for personalised advertising at <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">www.aboutads.info</a>.</li>
            <li>Learn more about <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer" target="_blank">how Google uses information from sites that use its services</a>.</li>
          </ul>
          <p>If you are in the European Economic Area, the United Kingdom or Switzerland, you will be asked for your consent before personalised ads and their cookies are used, and you can change your choice at any time using the privacy settings link shown with that message.</p>
        </>
      )}

      <h2>Children</h2>
      <p>{SITE.name} is not directed at children under 13, and we don&apos;t knowingly collect information from them.</p>

      <h2>Your rights</h2>
      <p>Because we don&apos;t store screenshots or create accounts, we hold very little information about you. You can ask about, or request deletion of, any information we do hold by emailing <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>

      <h2>Changes</h2>
      <p>We may update this policy as the service changes. The date at the top shows when it was last updated.</p>
    </PageShell>
  );
}
