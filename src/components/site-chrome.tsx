import Link from "next/link";
import { SITE } from "@/lib/site";

/**
 * The mark: a tall page (a full-page screenshot) held inside four printer's crop marks.
 * Ink follows the text colour, so it works on light and dark backgrounds.
 */
export const Logo = ({ className = "size-8" }: { className?: string }) => (
  <svg viewBox="0 0 32 32" aria-hidden="true" className={`${className} shrink-0`}>
    <g fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="square">
      <path d="M2.5 9V2.5H9M23 2.5h6.5V9M29.5 23v6.5H23M9 29.5H2.5V23" />
    </g>
    <rect x="9.5" y="6.5" width="13" height="19" rx="2" fill="currentColor" />
    <path d="M12.5 11h7M12.5 14.5h7M12.5 18h4.5" stroke="var(--pf-logo-paper, var(--canvas))" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const Wordmark = () => (
  <span className="text-[1.15rem] font-extrabold tracking-[-0.025em]">{SITE.name}</span>
);

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4">
        <Link href="/" className="flex items-center gap-2.5 text-ink no-underline" aria-label={`${SITE.name} home`}>
          <Logo />
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="ml-auto flex items-center gap-1 text-[0.95rem] font-medium">
          <Link href="/guides" className="rounded-md px-3 py-1.5 text-muted hover:bg-surface hover:text-ink">Guides</Link>
          <Link href="/about" className="rounded-md px-3 py-1.5 text-muted hover:bg-surface hover:text-ink">About</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const groups: [string, [string, string][]][] = [
    ["Tool", [["/", "Screenshot tool"], ["/guides", "Guides"]]],
    ["Site", [["/about", "About"], ["/contact", "Contact"]]],
    ["Legal", [["/privacy", "Privacy policy"], ["/terms", "Terms of use"]]],
  ];
  return (
    <footer className="pf-footer mt-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_2fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 no-underline">
            <Logo />
            <Wordmark />
          </Link>
          <p className="mt-3 max-w-sm text-[0.92rem] leading-relaxed opacity-70">
            Free full-page website screenshots on desktop, tablet and phone. Each screenshot is made on demand and
            sent straight to your browser. Nothing is stored on our servers.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-3 gap-6 text-[0.92rem]">
          {groups.map(([title, links]) => (
            <div key={title}>
              <p className="font-semibold">{title}</p>
              <ul className="mt-2.5 space-y-2">
                {links.map(([href, label]) => (
                  <li key={href}><Link href={href} className="opacity-70 hover:opacity-100 hover:underline">{label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
