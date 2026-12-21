import Link from "next/link";
import ScreenshotApp from "@/components/screenshot-app";
import { AdSlot } from "@/components/ads";
import { SITE, ADSENSE } from "@/lib/site";
import { DEVICES } from "@/lib/devices";
import { GUIDES } from "@/content/guides";
import { ProofVisual } from "@/components/proof-visual";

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
  const steps: [string, string][] = [
    ["Paste one or more addresses", "A domain like example.com or the full link to a page. Up to 20 sites at once."],
    ["Choose pages and devices", "Exact pages, key pages or the whole sitemap, on any mix of screens."],
    ["Download the results", "Preview each screenshot, retake any you like, then download one organised ZIP."],
  ];
  const users: [string, string][] = [
    ["Designers and developers", "Check every breakpoint before launch, and compare before and after a change."],
    ["Agencies", "Send clients complete screenshots of their site on every device."],
    ["SEO and QA teams", "Review a whole site from its sitemap and spot broken images and error pages."],
    ["Marketers and writers", "Grab clean full-page captures for case studies, decks and documentation."],
  ];
  const scale = 0.085; // devices drawn to scale
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-10 pt-12 md:grid-cols-[1fr_minmax(0,0.95fr)] md:pt-16">
          <div>
            <h1 className="max-w-[13ch] text-balance text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[3.4rem] lg:text-[3.9rem]">
              Capture the whole page, not just the screen.
            </h1>
            <p className="mt-5 max-w-[34rem] text-[1.12rem] leading-relaxed text-muted">
              Free full-page website screenshots on desktop, tablet and phone. Lazy images, animations and cookie
              banners are handled for you. Capture one page or a whole site, and download everything as one ZIP.
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem] font-medium">
              {["No sign-up", "Nothing stored", "Works on any website"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <svg viewBox="0 0 12 12" className="size-3 text-accent" aria-hidden="true"><path d="M1 4V1h3M8 1h3v3M11 8v3H8M4 11H1V8" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <ProofVisual className="hidden h-auto w-full md:block" />
        </section>

        <section id="tool" aria-label="Screenshot tool" className="mx-auto max-w-6xl scroll-mt-6 px-5">
          <ScreenshotApp />
        </section>
      </main>

      <AdSlot slot={ADSENSE.slots.home} />

      <div className="mx-auto max-w-6xl px-5">
        <section aria-labelledby="features" className="mt-24 grid gap-10 lg:grid-cols-[19rem_1fr]">
          <div className="lg:sticky lg:top-8 lg:self-start">
            <h2 id="features" className="text-[1.9rem] font-extrabold leading-tight tracking-[-0.025em]">Screenshots that match what visitors see</h2>
            <p className="mt-3 text-muted">Most tools photograph a page the instant it loads. {SITE.name} waits for it to finish, the way a person would.</p>
          </div>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {FEATURES.map(([t, d]) => (
              <li key={t} className="border-t border-line py-5">
                <h3 className="text-[1.05rem] font-bold">{t}</h3>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how" className="mt-24">
          <h2 id="how" className="text-[1.9rem] font-extrabold tracking-[-0.025em]">How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {steps.map(([t, d], i) => (
              <li key={t} className="border-t-2 border-ink pt-4">
                <span className="text-[2.6rem] font-extrabold leading-none tracking-[-0.04em] text-accent tabular-nums">{i + 1}</span>
                <h3 className="mt-3 text-[1.1rem] font-bold">{t}</h3>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="devices" className="mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="devices" className="text-[1.9rem] font-extrabold tracking-[-0.025em]">Devices included, drawn to scale</h2>
              <p className="mt-2 max-w-2xl text-muted">Each device uses its real screen size and browser identity, so mobile menus and layouts look exactly as they do on a phone. Or set any custom width from 320 to 3840 px.</p>
            </div>
          </div>
          <div className="mt-8 overflow-x-auto pb-2">
            <ul className="flex min-w-max">
              {DEVICES.map((d) => (
                <li key={d.id} className="flex flex-col">
                  <span className="flex items-end justify-center border-b-2 border-ink px-4 pb-2" style={{ height: Math.round(1366 * scale) + 12 }}>
                    <span className={`block border-2 border-ink bg-surface ${d.mobile ? "rounded-[6px]" : "rounded-[3px]"}`}
                      style={{ width: Math.round(d.width * scale), height: Math.round(d.height * scale) }} />
                  </span>
                  <span className="mt-3 px-2 text-center">
                    <span className="block text-[0.9rem] font-semibold leading-tight">{d.name}</span>
                    <span className="block text-[0.82rem] tabular-nums text-muted">{d.width} × {d.height}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="uses" className="mt-24">
          <h2 id="uses" className="text-[1.9rem] font-extrabold tracking-[-0.025em]">Who uses it</h2>
          <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {users.map(([t, d]) => (
              <div key={t} className="border-t border-line pt-4">
                <h3 className="font-bold">{t}</h3>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="faq" className="mt-24 grid gap-8 lg:grid-cols-[19rem_1fr]">
          <h2 id="faq" className="text-[1.9rem] font-extrabold leading-tight tracking-[-0.025em]">Questions people ask</h2>
          <div className="border-b border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-t border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.05rem] font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden="true" className="relative size-4 shrink-0">
                    <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-ink" />
                    <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-ink transition-transform group-open:scale-y-0" />
                  </span>
                </summary>
                <p className="max-w-[65ch] pb-5 leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="guides" className="mt-24 grid gap-8 lg:grid-cols-[19rem_1fr]">
          <h2 id="guides" className="text-[1.9rem] font-extrabold leading-tight tracking-[-0.025em]">Guides</h2>
          <ul className="border-b border-line">
            {GUIDES.map((g) => (
              <li key={g.slug} className="border-t border-line">
                <Link href={`/guides/${g.slug}`} className="group block py-4">
                  <span className="block text-[1.05rem] font-semibold underline decoration-transparent decoration-2 underline-offset-4 transition-colors group-hover:decoration-accent">{g.title}</span>
                  <span className="mt-1 block text-[0.95rem] text-muted">{g.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
