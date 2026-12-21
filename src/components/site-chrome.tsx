import Link from "next/link";
import { SITE } from "@/lib/site";

export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="size-7 shrink-0">
    <rect x="2" y="6" width="20" height="14" rx="2" fill="none" stroke="var(--accent)" strokeWidth="2.5" />
    <rect x="20" y="12" width="10" height="17" rx="2" fill="var(--accent)" />
  </svg>
);

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-3.5">
        <Link href="/" className="flex items-center gap-2.5 text-ink no-underline" aria-label={`${SITE.name} home`}>
          <Logo />
          <span className="text-[17px] font-bold">{SITE.name}</span>
        </Link>
        <nav aria-label="Main" className="ml-auto flex items-center gap-5 text-sm font-medium">
          <Link href="/guides" className="text-muted hover:text-ink">Guides</Link>
          <Link href="/about" className="text-muted hover:text-ink">About</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const links: [string, string][] = [
    ["/", "Screenshot tool"], ["/guides", "Guides"], ["/about", "About"],
    ["/contact", "Contact"], ["/privacy", "Privacy policy"], ["/terms", "Terms of use"],
  ];
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-[1fr_auto]">
        <div>
          <div className="flex items-center gap-2.5"><Logo /><span className="font-bold">{SITE.name}</span></div>
          <p className="mt-2 max-w-md text-sm text-muted">
            Free full-page website screenshots on desktop, tablet and phone. Screenshots are made on demand and sent
            straight to your browser; nothing is stored on our servers.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="text-muted hover:text-ink">{label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
