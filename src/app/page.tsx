import Link from "next/link";
import ScreenshotApp from "@/components/screenshot-app";
import { AdSlot } from "@/components/ads";
import { SITE, ADSENSE } from "@/lib/site";
import { DEVICES } from "@/lib/devices";

const FEATURES: [string, string][] = [
  ["The whole page, every time", "Captured top to bottom with no height limit. Very tall pages are never cut or shrunk."],
  ["Every device at once", "Large desktop, desktop, laptop, tablet, Android and iPhone, or any custom width, side by side."],
  ["Lazy images that actually load", "The page is scrolled like a real visitor, so lazy-loaded images and backgrounds appear."],
  ["Works on any website", "WordPress, Shopify, Webflow, Framer, Wix and custom React sites, including smooth-scroll and scroll-box layouts."],
  ["No cookie banners or popups", "Consent banners, chat bubbles and sign-in popups are hidden, so you see the real design."],
  ["A whole site in one go", "Paste a domain and capture its key pages, or every page in its sitemap."],
  ["Fresh, not cached", "Skips CDN and plugin caches, so you see what's live right now, not an old copy."],
  ["Staging sites too", "Enter the login for password-protected staging sites. It's never stored."],
  ["One tidy ZIP", "Files sorted by site, device and page, with a report that flags broken images and error pages."],
];

const FAQ: [string, string][] = [
  ["Is it really free?", `Yes. ${SITE.name} is free to use with no sign-up. It's supported by ads.`],
  ["Do you store my screenshots?", "No. Each screenshot is made on demand and sent straight to your browser. Nothing is saved on our servers, and the ZIP is built inside your browser."],
  ["Why do other tools miss images or show blank sections?", "Most capture the page the instant it loads, before lazy images, animations and delayed scripts have run. This tool scrolls through the page, waits for images to load and finishes animations before each screen is captured."],
  ["Can it capture every page of a website?", "Yes. Choose \"All pages\" and it reads the site's sitemap and captures each page, or choose \"Key pages\" to get the home, about, contact, blog and other main pages automatically."],
  ["How long is a full-page screenshot allowed to be?", "There's no fixed limit. Pages taller than about 60,000 pixels (the most a single JPEG can hold) are saved as consecutive parts that line up exactly."],
  ["Can I screenshot a password-protected staging site?", "Yes, if it uses the browser's login box (HTTP Basic Auth). Tick \"Password-protected site\" and enter the login. It's only sent to the site that asks for it and is never saved."],
  ["Why did a site fail?", "Some sites block automated browsers with a \"verify you are human\" check, and some pages simply don't load. The tool tells you the reason and lets you retry just that screenshot."],
];

export default function Home() {
  const jsonLd = [
    {
      "@context": "https://schema.org", "@type": "WebApplication", name: SITE.name, url: SITE.url,
      description: SITE.description, applicationCategory: "DeveloperApplication", operatingSystem: "Any (web browser)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main className="mx-auto max-w-6xl px-5 pb-4 pt-10">
        <div className="mb-8 max-w-3xl">
          <h1 className="text-balance text-[2rem] font-bold leading-tight tracking-tight sm:text-[2.5rem]">
            Full-page website screenshots on every device
          </h1>
          <p className="mt-2 max-w-2xl text-[1.05rem] text-muted">
            Paste a link, pick your devices, and get complete screenshots of the whole page, with lazy images,
            animations and cookie banners handled. Capture one page or a whole site, and download everything as one ZIP.
          </p>
        </div>
        <ScreenshotApp />
      </main>

      <AdSlot slot={ADSENSE.slots.home} />

      <div className="mx-auto max-w-6xl px-5">
        <section aria-labelledby="features" className="mt-14">
          <h2 id="features" className="text-2xl font-bold tracking-tight">Screenshots that match what visitors really see</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([t, d]) => (
              <li key={t} className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how" className="mt-16 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 id="how" className="text-2xl font-bold tracking-tight">How it works</h2>
            <ol className="mt-5 space-y-4">
              {[
                ["Paste one or more addresses", "A domain like example.com or the full link to a page. Up to 20 sites at once."],
                ["Choose what and where", "Exact pages, key pages or the whole sitemap, on any mix of devices."],
                ["Download the results", "Preview each screenshot, retake any you like, then download one organised ZIP."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent font-bold text-on-accent">{i + 1}</span>
                  <span><b className="block">{t}</b><span className="text-sm text-muted">{d}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Devices included</h2>
            <p className="mt-2 text-sm text-muted">Each device uses its real screen size and browser identity, so mobile menus and layouts look exactly as they do on a phone.</p>
            <table className="mt-4 w-full text-sm">
              <thead><tr className="text-left text-muted"><th className="pb-2 font-medium">Device</th><th className="pb-2 font-medium">Screen size</th></tr></thead>
              <tbody>
                {DEVICES.map((d) => (
                  <tr key={d.id} className="border-t border-line"><td className="py-2">{d.name}</td><td className="py-2 tabular-nums">{d.width} × {d.height}</td></tr>
                ))}
                <tr className="border-t border-line"><td className="py-2">Custom</td><td className="py-2">Any width from 320 to 3840 px</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="uses" className="mt-16">
          <h2 id="uses" className="text-2xl font-bold tracking-tight">Who uses it</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            {[
              ["Web designers and developers", "Check every breakpoint before launch, and compare before and after a change."],
              ["Agencies", "Send clients complete, professional screenshots of their site on every device."],
              ["SEO and QA teams", "Review a whole site from its sitemap and spot broken images and error pages."],
              ["Marketers and writers", "Grab clean full-page captures for case studies, decks and documentation."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-2xl border border-line bg-surface p-5"><h3 className="font-semibold">{t}</h3><p className="mt-1 text-muted">{d}</p></div>
            ))}
          </div>
        </section>

        <section aria-labelledby="faq" className="mt-16">
          <h2 id="faq" className="text-2xl font-bold tracking-tight">Frequently asked questions</h2>
          <div className="mt-5 divide-y divide-line rounded-2xl border border-line bg-surface">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-5 py-4">
                <summary className="cursor-pointer list-none font-semibold marker:hidden">
                  <span className="mr-2 inline-block text-accent transition-transform group-open:rotate-90">›</span>{q}
                </summary>
                <p className="mt-2 pl-5 text-sm text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-xl font-bold">Guides</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li><Link href="/guides/how-to-take-a-full-page-screenshot" className="text-accent hover:underline">How to take a full-page screenshot in any browser</Link></li>
            <li><Link href="/guides/why-screenshots-come-out-blank" className="text-accent hover:underline">Why full-page screenshots come out blank or broken</Link></li>
            <li><Link href="/guides/responsive-design-testing-checklist" className="text-accent hover:underline">Responsive design testing: a screenshot checklist</Link></li>
          </ul>
        </section>
      </div>
    </>
  );
}
