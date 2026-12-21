import "server-only";
/**
 * Page discovery that works on any website (custom, Webflow, Shopify, Wix, Framer,
 * React apps...), using what every site has: links on its home page and, usually,
 * a sitemap. WordPress sites get extra pages from discover.ts on top of this.
 */
import { safeFetch } from "./guard";
import { slugFromUrl } from "./url";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const HEADERS = { "User-Agent": UA, "Cache-Control": "no-cache", Pragma: "no-cache" };
const MAX_TEXT = 5_000_000; // never read more than 5 MB of one sitemap or page
const FILE_EXT = /\.(jpe?g|png|gif|webp|avif|svg|ico|pdf|zip|rar|gz|mp4|mp3|mov|webm|docx?|xlsx?|pptx?|csv|xml|json|txt|css|js)$/i;

export interface FoundPage { key: string; label: string; url: string }

const bare = (h: string) => h.toLowerCase().replace(/^www\./, "");

async function getText(url: string): Promise<string | null> {
  try {
    const { res } = await safeFetch(url, { headers: HEADERS });
    if (!res.ok) { await res.body?.cancel(); return null; }
    const text = await res.text();
    return text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text;
  } catch {
    return null;
  }
}

/** Same-site page addresses only: no files, no other domains, no #anchors or tracking. */
function cleanUrl(href: string, base: string, host: string): string | null {
  try {
    const u = new URL(href.replace(/&amp;/g, "&"), base);
    if (!/^https?:$/.test(u.protocol) || bare(u.hostname) !== host) return null;
    if (FILE_EXT.test(u.pathname)) return null;
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- sitemap

/**
 * All page addresses in the site's sitemap(s): robots.txt "Sitemap:" lines first, then
 * the usual locations. Sitemap indexes (a sitemap of sitemaps) are followed, up to 12.
 */
export async function sitemapUrls(origin: string): Promise<string[]> {
  const host = bare(new URL(origin).hostname);
  const robots = (await getText(`${origin}/robots.txt`)) ?? "";
  const listed = [...robots.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  const guesses = ["sitemap.xml", "sitemap_index.xml", "wp-sitemap.xml", "sitemap-index.xml"].map((f) => `${origin}/${f}`).filter((g) => !listed.includes(g));
  const queue = [...new Set([...listed, ...guesses])];
  const seenMaps = new Set<string>();
  const pages = new Set<string>();
  let fetched = 0;
  while (queue.length && fetched < 12) {
    const map = queue.shift()!;
    if (seenMaps.has(map)) continue;
    seenMaps.add(map);
    const xml = await getText(map);
    fetched++;
    if (!xml || !/<(urlset|sitemapindex)\b/i.test(xml)) continue;
    const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)\s*(?:\]\]>)?\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
    if (/<sitemapindex\b/i.test(xml)) {
      // Page sitemaps before post/product sitemaps, so key pages come first. ("page" wins:
      // WordPress names its page list wp-sitemap-posts-page-1.xml)
      const rank = (u: string) => (/page/i.test(u) ? 0 : /post|product|tag|categor|author|user/i.test(u) ? 2 : 1);
      locs.sort((a, b) => rank(a) - rank(b));
      queue.unshift(...locs); // read this index's own sitemaps before any other guess
    } else {
      for (const l of locs) { const c = cleanUrl(l, origin, host); if (c) pages.add(c); }
      if (pages.size > 20_000) break;
    }
    // Once one sitemap worked, the other guessed locations are copies or leftovers of old plugins
    if (!listed.length || listed.includes(map)) queue.splice(0, queue.length, ...queue.filter((q) => !guesses.includes(q)));
  }
  return [...pages];
}

/**
 * Sitemap mode: the site's pages in the sitemap's own order (sites list their main pages
 * first, and page sitemaps are read before post and product sitemaps), home page first.
 */
export async function discoverSitemap(siteUrl: string, limit: number) {
  const origin = new URL(siteUrl).origin;
  const all = await sitemapUrls(origin);
  const home = `${origin}/`;
  // Profiles, tags, author pages and pagination go to the back; otherwise the sitemap's order
  const minor = (u: string) => (/^\/(@|tag\/|tags\/|author\/|user\/|users\/|profile\/|page\/\d)|\/page\/\d+\/?$/i.test(new URL(u).pathname) || new URL(u).search ? 1 : 0);
  const rest = all.filter((u) => u.replace(/\/+$/, "") !== origin);
  const list = [home, ...rest.filter((u) => !minor(u)), ...rest.filter((u) => minor(u))];
  const used = new Map<string, number>();
  const pages: FoundPage[] = list.slice(0, Math.max(1, limit)).map((url) => {
    let label = slugFromUrl(url);
    const n = (used.get(label) ?? 0) + 1;
    used.set(label, n);
    if (n > 1) label += `-${n}`;
    return { key: url, label, url };
  });
  return { pages, total: list.length, hasSitemap: all.length > 0 };
}

// ---------------------------------------------------------------- key pages

// [key, label, path pattern, link-text pattern]
const KEY_RULES: [string, string, RegExp, RegExp][] = [
  ["about", "about-us", /^\/(about|about-us|about-me|our-story|who-we-are|company|our-company)\/?$/, /^(about|about us|about me|our story|who we are|company)$/],
  ["services", "services", /^\/(services?|solutions|products?|features|what-we-do|our-work|work|portfolio|shop|store|collections\/all|menu)\/?$/, /^(services|our services|products|solutions|features|what we do|our work|work|portfolio|shop|store|menu)$/],
  ["pricing", "pricing", /^\/(pricing|plans|prices|packages)\/?$/, /^(pricing|plans|prices|packages)$/],
  ["contact", "contact-us", /^\/(contact|contact-us|contacts|get-in-touch|reach-us|support)\/?$/, /^(contact|contact us|get in touch|reach us)$/],
  ["blog", "blog-page", /^\/(blog|blogs|news|articles|insights|journal|resources|stories|posts|updates)\/?$|^\/blogs\/[^/]+\/?$/, /^(blog|news|articles|insights|journal|resources|stories)$/],
  // Shopify blog posts live at /blogs/<blog>/<post>, so "blogs" needs two parts after it
  ["post", "a-blog-post", /^\/(blog|news|articles|insights|journal|stories|posts?)\/[^/]+\/?$|^\/blogs\/[^/]+\/[^/]+\/?$|\/\d{4}\/\d{2}\/[^/]+/, /(?!)/], // (?!) never matches: a post is recognised by its address only
  ["privacy", "privacy-policy", /privacy/, /privacy/],
  ["terms", "terms", /^\/(terms|terms-of-service|terms-of-use|terms-and-conditions|tos|legal)\/?$/, /^(terms|terms of service|terms of use|terms & conditions|terms and conditions|legal)$/],
];
export const GENERIC_ORDER = ["home", ...KEY_RULES.map((r) => r[0])];

/** Key pages of any site, from its home page links, filled in from its sitemap. */
export async function discoverKeyPages(siteUrl: string): Promise<FoundPage[]> {
  const origin = new URL(siteUrl).origin;
  const host = bare(new URL(origin).hostname);
  const html = (await getText(`${origin}/`)) ?? "";
  const links: { url: string; path: string; text: string }[] = [];
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = cleanUrl(m[1], `${origin}/`, host);
    if (!url) continue;
    const text = m[2].replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
    links.push({ url, path: new URL(url).pathname.toLowerCase(), text });
  }

  const found = new Map<string, string>();
  const pick = (candidates: { url: string; path: string }[]) =>
    candidates.sort((a, b) => a.path.length - b.path.length)[0]?.url;
  for (const [key, , pathRe, textRe] of KEY_RULES) {
    const hit = pick(links.filter((l) => pathRe.test(l.path) || textRe.test(l.text)).filter((l) => l.path !== "/"));
    if (hit) found.set(key, hit);
  }

  // Not linked from the home page? The sitemap often has it
  if (found.size < KEY_RULES.length) {
    const fromMap = (await sitemapUrls(origin)).map((url) => ({ url, path: new URL(url).pathname.toLowerCase() }));
    for (const [key, , pathRe] of KEY_RULES) {
      if (found.has(key)) continue;
      const hit = pick(fromMap.filter((l) => pathRe.test(l.path)));
      if (hit) found.set(key, hit);
    }
  }

  const pages: FoundPage[] = [{ key: "home", label: "home", url: `${origin}/` }];
  const seen = new Set([`${origin}/`]);
  for (const [key, label] of KEY_RULES) {
    const url = found.get(key);
    if (!url || seen.has(url.replace(/\/?$/, "/")) || seen.has(url)) continue;
    seen.add(url);
    pages.push({ key, label, url });
  }
  return pages;
}
