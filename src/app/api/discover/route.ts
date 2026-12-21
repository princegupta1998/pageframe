import { normalizeUrl, hostOf } from "@/lib/url";
import { assertSafeUrl, siteLoginFor } from "@/lib/guard";
import { sanitizeLogin, loginStore, type SiteLogin } from "@/lib/auth";
import { friendlyError } from "@/lib/capture";
import { discoverWordPress, WP_PAGES } from "@/lib/discover";
import { discoverKeyPages, discoverSitemap } from "@/lib/discover-any";
import { allow, clientIp } from "@/lib/rate-limit";
import { checkHuman } from "@/lib/human";

export const maxDuration = 60;

const fail = (status: number, error: string) => Response.json({ error }, { status });

/**
 * Finds pages to capture on a site.
 *  mode "key":     key pages. WordPress sites: 8 fixed pages (missing ones reported, useful
 *                  for QA). Any other site: the key pages found in its links and sitemap.
 *  mode "sitemap": every page in the sitemap, up to `limit`.
 */
export async function POST(req: Request) {
  const denied = await checkHuman(req);
  if (denied) return denied;
  let body: { url?: unknown; login?: unknown; mode?: unknown; limit?: unknown };
  try { body = await req.json(); } catch { return fail(400, "Invalid request."); }
  const url = normalizeUrl(body.url);
  if (!url) return fail(400, "That doesn't look like a website address.");
  if (!allow(`d:${clientIp(req)}`, 60, 10 * 60_000)) return fail(429, "Too many requests. Wait a few minutes.");

  try { await assertSafeUrl(url); }
  catch (e) { return fail(400, `${hostOf(url)}: ${(e as Error).message}.`); }

  let login: SiteLogin | null;
  try { login = await siteLoginFor(new URL(url).origin + "/", sanitizeLogin(body.login)); }
  catch (e) { return fail(401, friendlyError(e)); }

  const site = hostOf(url);
  const home = new URL(url).origin + "/";

  // Every fetch inside discovery picks the login up from here (see safeFetch)
  return loginStore.run(login, async () => {
    if (body.mode === "sitemap") {
      const limit = Math.min(500, Math.max(1, Number(body.limit) || 50));
      const r = await discoverSitemap(url, limit).catch(() => ({ pages: [{ key: home, label: "home", url: home }], total: 1, hasSitemap: false }));
      return Response.json({
        site, kind: "sitemap", total: r.total, hasSitemap: r.hasSitemap,
        pages: r.pages.map((p, ord) => ({ label: p.label, ord, url: p.url })),
      });
    }

    const { found, wordpress } = await discoverWordPress(url)
      .catch(() => ({ found: { home } as Record<string, string>, wordpress: false }));
    if (wordpress) {
      return Response.json({
        site, kind: "wordpress",
        pages: WP_PAGES.map(([key, label], ord) => ({ label, ord, url: (found as Record<string, string | undefined>)[key] ?? null })),
      });
    }
    const pages = await discoverKeyPages(url).catch(() => [{ key: "home", label: "home", url: home }]);
    return Response.json({ site, kind: "generic", pages: pages.map((p, ord) => ({ label: p.label, ord, url: p.url })) });
  });
}
